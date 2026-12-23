"""Every call to Gemini goes through here.

One place for what each call needs: a time limit, a cap on the answer's length, a
log line with the time and the cost, one reason for each way it can fail, and a
check that the answer has the shape that was asked for. The callers only say what
to ask and which shape to answer in.
"""

import logging
import time
from dataclasses import dataclass
from functools import lru_cache
from typing import Annotated, Any, NoReturn

import httpx2
from fastapi import Depends
from google import genai
from google.genai import types

# The library's own errors. They live in a module whose name starts with "_",
# which the library itself names as the place to import them from.
from google.genai._interactions import APIError, APIStatusError, APITimeoutError
from pydantic import BaseModel, ValidationError

from app.refusals import Reason, Refusal
from app.settings import Settings, get_settings

logger = logging.getLogger(__name__)

# The server waits this long for Gemini to connect, and this long again for the
# answer. Quick add aims at about 3 seconds.
TIME_LIMIT_SECONDS = 10

# Gemini's answers to "busy, try again later". 429 is also a quota used up.
BUSY = {429, 503}


@dataclass(frozen=True)
class Price:
    """US dollars per million tokens on the paid tier."""

    input: float
    output: float


# From Google's pricing page, 2026-12-21. The log shows what each call costs at these
# prices, paid from Developer Program credits first. A model missing here is fine:
# its cost is logged as unknown.
PRICES = {
    "gemini-3.5-flash-lite": Price(input=0.30, output=2.50),
}

# One piece of a conversation with Gemini, as the JSON that Google's API uses: what
# we said, a tool Gemini asked for, what that tool found, or Gemini's answer.
type Step = dict[str, Any]


@dataclass(frozen=True)
class ToolCall:
    """Gemini asking for one of our functions. Only our own code can run it."""

    id: str
    name: str


@dataclass(frozen=True)
class Turn[Shape]:
    """What Gemini did in one call: asked for tools, or answered, never both."""

    # To add to the conversation unchanged, because Gemini remembers nothing between
    # calls. They hold more than the two below, such as a signed "thought".
    steps: list[Step]
    tool_calls: list[ToolCall]
    answer: Shape | None
    # None when the model has no price in PRICES.
    dollars: float | None


def said(text: str) -> Step:
    """Something we tell Gemini."""
    return {"type": "user_input", "content": [{"type": "text", "text": text}]}


def tool_result(call: ToolCall, text: str, *, is_error: bool = False) -> Step:
    """What a tool found. The id tells Gemini which of its calls this answers."""
    return {
        "type": "function_result",
        "call_id": call.id,
        "name": call.name,
        "result": [{"type": "text", "text": text}],
        "is_error": is_error,
    }


def describe_cost(dollars: float | None) -> str:
    return "cost unknown" if dollars is None else f"${dollars:.4f} at paid prices"


class Gemini:
    def __init__(
        self, api_key: str, model: str, http_client: httpx2.Client | None = None
    ):
        self.model = model
        self._client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(
                timeout=TIME_LIMIT_SECONDS * 1000,
                # The library tries a busy Gemini up to five times by default,
                # which could take a minute. The person decides to try again.
                retry_options=types.HttpRetryOptions(attempts=1),
                # Only tests pass one, to put a made-up Gemini behind it.
                httpx_client=http_client,
            ),
        )

    def answer[Shape: BaseModel](
        self,
        *,
        instructions: str,
        input: str,
        shape: type[Shape],
        max_output_tokens: int,
    ) -> Shape:
        """Ask Gemini once, and return its answer in `shape`, or refuse with a reason.

        Gemini is told the shape as a JSON schema, and only writes text that fits
        it (structured output). What the shape cannot say, such as "a food that was
        in the list sent", the caller still checks.
        """
        started = time.monotonic()
        interaction = self._ask(
            started,
            instructions=instructions,
            input=input,
            shape=shape,
            max_output_tokens=max_output_tokens,
            # Reading a list needs no thinking first, and thinking takes time.
            thinking_level="minimal",
        )
        self._log_call(interaction, started)
        return self._read(interaction, shape, started)

    def next_turn[Shape: BaseModel](
        self,
        *,
        instructions: str,
        history: list[Step],
        tools: list[Step],
        shape: type[Shape],
        max_output_tokens: int,
    ) -> Turn[Shape]:
        """Send a conversation so far, and return what Gemini does next.

        Gemini either asks for some of `tools` or answers in `shape`. This only asks
        once: the caller runs the tools, adds what they found, and calls again.
        """
        started = time.monotonic()
        interaction = self._ask(
            started,
            instructions=instructions,
            input=history,
            shape=shape,
            max_output_tokens=max_output_tokens,
            thinking_level="low",
            # Google's library leaves out what is None. No tools left: only an answer.
            tools=tools or None,
        )
        dollars = self._log_call(interaction, started)
        tool_calls = [
            ToolCall(id=step.id, name=step.name)
            for step in interaction.steps or []
            if step.type == "function_call"
        ]
        return Turn(
            steps=[
                step.model_dump(exclude_none=True) for step in interaction.steps or []
            ],
            tool_calls=tool_calls,
            answer=None if tool_calls else self._read(interaction, shape, started),
            dollars=dollars,
        )

    def _ask(
        self,
        started: float,
        *,
        instructions: str,
        input: str | list[Step],
        shape: type[BaseModel],
        max_output_tokens: int,
        thinking_level: str,
        **more,
    ):
        """One call to Gemini, or a refusal that says why it failed."""
        try:
            return self._client.interactions.create(
                model=self.model,
                system_instruction=instructions,
                input=input,
                response_format={
                    "type": "text",
                    "mime_type": "application/json",
                    "schema": shape.model_json_schema(),
                },
                generation_config={
                    "max_output_tokens": max_output_tokens,
                    "thinking_level": thinking_level,
                },
                # Google keeps nothing after it answers.
                store=False,
                **more,
            )
        # The order matters: APIError, the last one, would catch the others too.
        except APITimeoutError:
            self._fail(Reason.AI_TOO_SLOW, started)
        except APIStatusError as error:
            reason = (
                Reason.AI_BUSY if error.status_code in BUSY else Reason.AI_UNAVAILABLE
            )
            self._fail(reason, started, f"{error.status_code} {error.message}")
        # No connection, or an answer that is not Gemini's at all.
        except APIError as error:
            self._fail(Reason.AI_UNAVAILABLE, started, error.message)

    def _read[Shape: BaseModel](
        self, interaction, shape: type[Shape], started: float
    ) -> Shape:
        """Gemini's answer, checked against the shape that was asked for."""
        # "incomplete" is an answer cut off at max_output_tokens.
        if interaction.status != "completed":
            self._fail(Reason.AI_ANSWER_UNREADABLE, started, interaction.status)
        try:
            return shape.model_validate_json(interaction.output_text or "")
        except ValidationError as error:
            # Only where and what broke, never the values: those are the household's.
            problems = error.errors(include_input=False, include_url=False)
            self._fail(Reason.AI_ANSWER_UNREADABLE, started, problems)

    def _log_call(self, interaction, started: float) -> float | None:
        """Log one call's time, tokens, and cost, and return the cost in dollars."""
        usage = interaction.usage
        tokens_in = (usage.total_input_tokens if usage else None) or 0
        # Google charges for thinking at the price of the answer.
        tokens_out = (
            (usage.total_output_tokens or 0) + (usage.total_thought_tokens or 0)
            if usage
            else 0
        )
        dollars = self._dollars(tokens_in, tokens_out)
        logger.info(
            "Gemini %s: %.2f s, %d tokens in, %d out, %s",
            self.model,
            time.monotonic() - started,
            tokens_in,
            tokens_out,
            describe_cost(dollars),
        )
        return dollars

    def _dollars(self, tokens_in: int, tokens_out: int) -> float | None:
        price = PRICES.get(self.model)
        if price is None:
            return None
        return (tokens_in * price.input + tokens_out * price.output) / 1_000_000

    def _fail(self, reason: Reason, started: float, detail: object = "") -> NoReturn:
        logger.warning(
            "Gemini %s failed after %.2f s: %s %s",
            self.model,
            time.monotonic() - started,
            reason,
            detail,
        )
        raise Refusal(reason)


@lru_cache
def _gemini_for(api_key: str, model: str) -> Gemini:
    return Gemini(api_key, model)


def get_gemini(settings: Annotated[Settings, Depends(get_settings)]) -> Gemini:
    """The server's one Gemini client. Tests put a made-up one in its place."""
    return _gemini_for(
        settings.gemini_api_key.get_secret_value(), settings.gemini_model
    )


# An address that asks for a `GeminiClient` gets the server's Gemini.
GeminiClient = Annotated[Gemini, Depends(get_gemini)]
