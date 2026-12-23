"""Read a typed list with Gemini, from the terminal, before the app has its screen.

    uv run --directory server python read_list.py "ground pork 1 lb, 10 eggs"
    uv run --directory server python read_list.py "豬絞肉 1 lb" --known "Ground pork"

Each run is one real call to Gemini, so it uses up one of the day's free calls. It
skips the sign-in check and the server's own daily count, which belong to the
server's address, and does everything else the address does. The amounts are
printed as Gemini wrote them: "0.5 gal" and "2 block" become "½ gal" and
"2 blocks" in the app, which owns how amounts look.
"""

import argparse
import sys
from datetime import date

from pydantic import ValidationError

from app.gemini import Gemini
from app.logs import show_logs
from app.refusals import Refusal
from app.settings import SettingsError, load_settings
from app.typed_list import FoodRow, TypedList, read_typed_list


def describe(food: FoodRow) -> str:
    if food.is_staple:
        amount = "staple"
    else:
        unit = food.label or ("" if food.unit == "count" else food.unit)
        amount = f"{'~' if food.amount_is_guess else ''}{food.amount:g} {unit}".strip()
    storage = food.storage + (" (guess)" if food.storage_is_guess else "")
    parts = [f"{food.name:<16}", f"{amount:<14}", f"{storage:<16}"]
    if food.known_food:
        parts.append(f"matches {food.known_food}")
    if food.use_by:
        parts.append(f"use by {food.use_by:%a %b %-d}")
    return "  ".join(parts).rstrip()


def main() -> int:
    parser = argparse.ArgumentParser(description="Read a typed list with Gemini.")
    parser.add_argument("text", help='What was bought, such as "10 eggs, soy sauce"')
    parser.add_argument(
        "--known",
        action="append",
        default=[],
        metavar="FOOD",
        help="A food the household already has. Repeat it for more than one.",
    )
    args = parser.parse_args()

    show_logs()
    try:
        settings = load_settings()
        request = TypedList(text=args.text, today=date.today(), known_foods=args.known)
    except SettingsError as error:
        print(error)
        return 1
    except ValidationError:
        print("Type a list first, and food names of at most 80 characters.")
        return 1

    gemini = Gemini(settings.gemini_api_key.get_secret_value(), settings.gemini_model)
    try:
        found = read_typed_list(request, gemini)
    except Refusal as refusal:
        print(f"No rows: {refusal.detail}")
        return 1

    for food in found.foods:
        print(describe(food))
    if found.unread:
        print(f"Not read: {', '.join(found.unread)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
