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
from typing import Annotated, NoReturn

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


# From Google's pricing page, 2026-12-21. On the free tier nothing is charged, so the
# log shows what a call would cost once Homewok pays. A model missing here is fine:
# its cost is logged as unknown.
PRICES = {
    "gemini-3.5-flash-lite": Price(input=0.30, output=2.50),
}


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
        try:
            interaction = self._client.interactions.create(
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
                    # Reading a list needs no thinking first, and thinking takes time.
                    "thinking_level": "minimal",
                },
                # Google keeps nothing after it answers.
                store=False,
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

        self._log_call(interaction, started)

        # "incomplete" is an answer cut off at max_output_tokens.
        if interaction.status != "completed":
            self._fail(Reason.AI_ANSWER_UNREADABLE, started, interaction.status)
        try:
            return shape.model_validate_json(interaction.output_text or "")
        except ValidationError as error:
            # Only where and what broke, never the values: those are the household's.
            problems = error.errors(include_input=False, include_url=False)
            self._fail(Reason.AI_ANSWER_UNREADABLE, started, problems)

    def _log_call(self, interaction, started: float) -> None:
        usage = interaction.usage
        tokens_in = (usage.total_input_tokens if usage else None) or 0
        # Google charges for thinking at the price of the answer.
        tokens_out = (
            (usage.total_output_tokens or 0) + (usage.total_thought_tokens or 0)
            if usage
            else 0
        )
        logger.info(
            "Gemini %s: %.2f s, %d tokens in, %d out, %s",
            self.model,
            time.monotonic() - started,
            tokens_in,
            tokens_out,
            self._cost(tokens_in, tokens_out),
        )

    def _cost(self, tokens_in: int, tokens_out: int) -> str:
        price = PRICES.get(self.model)
        if price is None:
            return "cost unknown"
        dollars = (tokens_in * price.input + tokens_out * price.output) / 1_000_000
        return f"${dollars:.4f} at paid prices"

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
