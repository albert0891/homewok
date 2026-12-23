"""The dinner agent: Gemini looks around the kitchen, then suggests one dinner.

This is an agent, and reading a typed list is not, because here Gemini decides the
next step. It is given three tools and a request, and chooses which tool to ask for,
in which order, and when it knows enough to answer. `suggest_dinner` is the loop:

    1. Send Gemini everything said so far.
    2. If it asks for tools, run them, add what they found, and go back to 1.
    3. If it answers with a dinner, check it. A good one is returned. A bad one is
       added with what is wrong with it, and it is back to 1.

Gemini never runs anything itself. It can only write the name of a tool, and the
tools only read, so nothing it does changes the kitchen. When to stop is decided
here, never by Gemini.
"""

import json
import time
from collections.abc import Callable, Sequence
from dataclasses import dataclass

from pydantic import BaseModel

from app.dinner import MAX_MISSING, Dinner, Kitchen, find_problems
from app.gemini import Gemini, Step, ToolCall, said, tool_result
from app.refusals import Reason, Refusal

# One round is one call to Gemini. Six is enough to ask for the three tools one at a
# time, suggest a dinner, and have it sent back twice.
MAX_ROUNDS = 6
MAX_TIMES_SENT_BACK = 2
# No new round starts after this. The one that is running has Gemini's own limit.
TIME_LIMIT_SECONDS = 30
# For each call. A dinner is about 200 tokens.
MAX_OUTPUT_TOKENS = 1024


@dataclass(frozen=True)
class Tool:
    """A function Gemini may ask for. It decides from the description alone."""

    description: str
    read: Callable[[Kitchen], Sequence[BaseModel]]


TOOLS = {
    "foods_to_use_soon": Tool(
        "The foods that go bad first, with their amounts. May be empty.",
        lambda kitchen: kitchen.foods_to_use_soon(),
    ),
    "other_foods": Tool(
        "The rest of the food at home, with amounts.",
        lambda kitchen: kitchen.other_foods(),
    ),
    "staples": Tool(
        "Seasonings and basics, each with a level: have, low, or out. "
        "One that is out is not at home.",
        lambda kitchen: kitchen.allowed_staples(),
    ),
}

INSTRUCTIONS = f"""\
You suggest one dinner for tonight from what a US household has at home.

The first message is JSON:
- request: what they feel like, in their own words.
- foods_to_avoid: what nobody there may eat, in any form.

Look in the kitchen with the tools before you answer. Ask for several at once when you
need them. Then answer with one real dish that fits the request.

Rules:
- Never use a food to avoid, or anything made from it. If the request asks for one,
  leave it out of the dish and out of the dish's name.
- Use at least one of the foods to use soon, when there are any.
- At most {MAX_MISSING} ingredients may be missing from home. Prefer none.
- List every ingredient, seasonings included, but not water. The dish's name promises
  nothing that is not on the list: no noodles in the name without noodles.

If a dinner is sent back, fix everything that is wrong with it, or suggest another one.
"""


def _ignore(_line: str) -> None:
    pass


@dataclass
class Trace:
    """Watches a run: shows each step as it happens, and adds up the calls.

    It is filled in along the way, so it also tells what a run that failed has cost.
    """

    show: Callable[[str], None] = _ignore
    calls: int = 0
    # None once a call's cost is unknown.
    dollars: float | None = 0

    def add_cost(self, dollars: float | None) -> None:
        known = self.dollars is not None and dollars is not None
        self.dollars = self.dollars + dollars if known else None


def suggest_dinner(
    request: str, kitchen: Kitchen, gemini: Gemini, trace: Trace | None = None
) -> Dinner:
    """A dinner that passed every check, or a refusal that says why there is none."""
    trace = trace or Trace()
    started = time.monotonic()
    times_sent_back = 0
    question = {"request": request, "foods_to_avoid": kitchen.foods_to_avoid}
    # Everything said so far. Gemini remembers nothing, so each round sends it all.
    history = [said(json.dumps(question, ensure_ascii=False))]
    # The kitchen stays the same during a run, so each tool is offered until it is used.
    # Otherwise Gemini looks through everything again when a dinner is sent back, and
    # runs out of rounds. Asking it not to was not enough (2026-12-22).
    unused = dict(TOOLS)

    for _ in range(MAX_ROUNDS):
        if time.monotonic() - started >= TIME_LIMIT_SECONDS:
            raise Refusal(Reason.AI_TOO_SLOW)

        trace.calls += 1
        turn = gemini.next_turn(
            instructions=INSTRUCTIONS,
            history=history,
            tools=[_declare(name, tool) for name, tool in unused.items()],
            shape=Dinner,
            max_output_tokens=MAX_OUTPUT_TOKENS,
        )
        trace.add_cost(turn.dollars)
        history += turn.steps

        if turn.tool_calls:
            for call in turn.tool_calls:
                history.append(_run(call, kitchen, trace))
                unused.pop(call.name, None)
            continue

        dinner = turn.answer
        problems = find_problems(dinner, kitchen)
        if not problems:
            return dinner

        trace.show(f"Refused: {dinner.name}")
        for problem in problems:
            trace.show(f"  - {problem}")
        if times_sent_back == MAX_TIMES_SENT_BACK:
            raise Refusal(Reason.NO_DINNER_FOUND)
        times_sent_back += 1
        history.append(said("\n".join(["That dinner is sent back:", *problems])))

    raise Refusal(Reason.AGENT_OUT_OF_ROUNDS)


def _declare(name: str, tool: Tool) -> Step:
    """What Gemini is told about a tool. None of them takes any arguments."""
    return {
        "type": "function",
        "name": name,
        "description": tool.description,
        "parameters": {"type": "object", "properties": {}},
    }


def _run(call: ToolCall, kitchen: Kitchen, trace: Trace) -> Step:
    """Run the tool Gemini asked for, and wrap what it found for the next round."""
    trace.show(f"Gemini asked for: {call.name}")
    tool = TOOLS.get(call.name)
    if tool is None:
        # Gemini may make up a name. Telling it lets it go on with a real one.
        trace.show("  There is no such tool")
        return tool_result(call, f"There is no tool {call.name}.", is_error=True)

    found = [item.model_dump(exclude={"use_soon"}) for item in tool.read(kitchen)]
    for item in found:
        trace.show(f"  {', '.join(item.values())}")
    if not found:
        trace.show("  Nothing")
    return tool_result(call, json.dumps(found, ensure_ascii=False))
