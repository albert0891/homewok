"""Ask the dinner agent for a dinner, from the terminal, and watch every step.

    uv run --directory server python suggest_dinner.py "20 minutes, something spicy"
    uv run --directory server python suggest_dinner.py "any dinner" --kitchen nothing_soon

The kitchen is made up: a file in `made_up_kitchens/`, holding what the app will send
once Tonight has its screen (milestone 4). Each run is about 2 to 6 real calls to
Gemini. It skips the sign-in check and the server's daily count, because the agent has
no address yet.
"""

import argparse
import sys
import time
from pathlib import Path

from app.dinner import Dinner, Kitchen
from app.dinner_agent import MAX_ROUNDS, Trace, suggest_dinner
from app.gemini import Gemini, describe_cost
from app.logs import show_logs
from app.refusals import Reason, Refusal
from app.settings import SettingsError, load_settings

KITCHENS = {
    file.stem: file
    for file in sorted((Path(__file__).parent / "made_up_kitchens").glob("*.json"))
}

WHY_NO_DINNER = {
    Reason.AGENT_OUT_OF_ROUNDS: f"it used all {MAX_ROUNDS} rounds without a good one",
    Reason.NO_DINNER_FOUND: "every dinner it suggested failed a check",
    Reason.AI_TOO_SLOW: "it took too long",
}


def print_dinner(dinner: Dinner) -> None:
    print(f"\n{dinner.name}, {dinner.minutes} minutes")
    for ingredient in dinner.ingredients:
        print(f"  {ingredient.name}{' (missing)' if ingredient.missing else ''}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Ask the dinner agent for a dinner.")
    parser.add_argument("request", help='Such as "20 minutes, something spicy"')
    parser.add_argument("--kitchen", choices=KITCHENS, default="pork_and_tofu")
    args = parser.parse_args()

    show_logs()
    # Print each line at once, so the steps and the log's lines stay in order.
    sys.stdout.reconfigure(line_buffering=True)
    try:
        settings = load_settings()
    except SettingsError as error:
        print(error)
        return 1
    kitchen = Kitchen.model_validate_json(KITCHENS[args.kitchen].read_text())
    gemini = Gemini(settings.gemini_api_key.get_secret_value(), settings.gemini_model)

    print(f"Foods to avoid: {', '.join(kitchen.foods_to_avoid)}")
    trace = Trace(show=print)
    started = time.monotonic()
    try:
        print_dinner(suggest_dinner(args.request, kitchen, gemini, trace))
        exit_code = 0
    except Refusal as refusal:
        print(f"\nNo dinner: {WHY_NO_DINNER.get(refusal.detail, refusal.detail)}.")
        exit_code = 1

    seconds = time.monotonic() - started
    cost = describe_cost(trace.dollars)
    print(f"\nGemini calls: {trace.calls}, {seconds:.1f} s in all, {cost}")
    return exit_code


if __name__ == "__main__":
    sys.exit(main())
