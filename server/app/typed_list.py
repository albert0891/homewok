"""Reading a typed list: "ground pork 1 lb, 10 eggs" goes in, one row per food out.

This is one call to Gemini whose steps this code fixes, not an agent: Gemini reads
the text, and code checks what it wrote. Each row is only a suggestion. The app
shows the rows to confirm, turns the units into its own, and saves what the person
keeps. Rules about amounts, units, and dates stay in the app (`docs/decisions.md`,
Where Logic Lives), so the server passes on what was typed.
"""

import json
import logging
from datetime import date, timedelta
from typing import Annotated, Literal, Self

from pydantic import (
    AfterValidator,
    BaseModel,
    Field,
    StringConstraints,
    model_validator,
)

from app.gemini import Gemini
from app.refusals import Reason, Refusal

logger = logging.getLogger(__name__)

# The units a person may type, passed on as typed: "500 g" stays 500 g. The app has
# lb, oz, gal, cup, fl oz, and count, and turns the others into those. Jin (斤) and
# liang (兩) are left out on purpose: nobody in the household types them.
Unit = Literal[
    "lb", "oz", "kg", "g",
    "gal", "qt", "pt", "cup", "fl oz", "l", "ml",
    "count",
]  # fmt: skip

Storage = Literal["fridge", "freezer", "pantry"]

# The database's own limits on a food's name and a counted food's word.
Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)
]


def capital_first(name: str) -> str:
    """Turns "ground pork" into "Ground pork". Gemini does not always do it."""
    return name[:1].upper() + name[1:]


Label = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20)
]

# Gemini sometimes answers with one of these as a counted food's word.
NOT_LABELS = {"count", "dozen"}

# Enough for a household's every food, and a bound on what one request sends Gemini.
MAX_KNOWN_FOODS = 1000

# About 100 tokens a row (measured on 2026-12-21), so about 40 foods. A longer
# answer is cut off, and refused as unreadable.
MAX_OUTPUT_TOKENS = 4096


class TypedList(BaseModel):
    """What the app sends: the text, the phone's date, and the foods it knows."""

    # Its length is checked by the AI gate, which has a reason of its own for it.
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
    today: date
    known_foods: list[Name] = Field(default=[], max_length=MAX_KNOWN_FOODS)


# The descriptions go to Gemini with the shape: they tell it what to write where.
class FoodRow(BaseModel):
    name: Annotated[Name, AfterValidator(capital_first)] = Field(
        description="The food as typed, in the language typed, with a capital "
        "first letter and no amount, unit, or storage words."
    )
    known_food: Name | None = Field(
        description="The name from known_foods, copied exactly, when this is one of "
        "them, even if it was typed in another language. Otherwise null."
    )
    amount: float = Field(gt=0, description="The amount as a number, in `unit`.")
    unit: Unit = Field(
        description="The unit as typed, never converted. 'count' for food counted "
        "in pieces or packs."
    )
    label: Label | None = Field(
        description="For 'count' only: the food's own word in the singular, such as "
        "'block' or 'bunch'. Null for a plain count, and for weight and volume."
    )
    label_is_guess: bool = Field(
        description="True when `label` is a word the text does not give for this "
        "food, in any language. False when the text gives it, and when label is null."
    )
    amount_is_guess: bool = Field(
        description="True when the text gives no amount and this is a guess."
    )
    is_staple: bool = Field(
        description="True for seasonings, sauces, oils, spices, and other pantry "
        "basics a household keeps on hand."
    )
    storage: Storage
    storage_is_guess: bool = Field(
        description="True unless the text says where the food is kept."
    )
    use_by: date | None = Field(
        description="A date the text names for this food. Null when it names none."
    )

    @model_validator(mode="after")
    def drop_empty_label(self) -> Self:
        """Drops a label that only repeats the name or the number: "Limes, 4 limes"."""
        label = (self.label or "").casefold()
        if label in NOT_LABELS or label in self.name.casefold():
            self.label = None
        return self


class FoodsFound(BaseModel):
    """Gemini's answer, and, once checked, the server's answer to the app."""

    foods: list[FoodRow]
    unread: list[str] = Field(
        description="Each part of the text that is not food or cannot be read, "
        "as typed."
    )


INSTRUCTIONS = """\
You read a list of food that someone in a US household typed after shopping, and
answer with one row per food.

The input is JSON:
- text: what they typed, in any language.
- coming_days: today and the six days after it, with their weekdays.
- known_foods: the foods the household already keeps track of.

For each food in the text:
- known_food: if the food is one of known_foods, even typed in another language or
  spelled differently, copy that name exactly. "豬絞肉" is "Ground pork".
- amount and unit: as typed. Turn words into numbers: "half a gallon" is 0.5 gal,
  "a dozen" is 12 count. Never convert one unit into another: "500 g" is 500 g. If
  the unit typed is not one you may answer with, guess the amount in one that is and
  set amount_is_guess. Use "count" for food counted in pieces or packs, with its own word
  in label when it has one: "2 blocks of tofu" is 2 count with the label "block". When
  the text gives only a number, as in "tofu 2", any label is a guess: set
  label_is_guess.
- When the text gives no amount, guess a typical pack size from a US grocery store
  and set amount_is_guess. Give an amount for staples too.
- storage: where it is usually kept, unless the text says, such as "frozen".
- use_by: only a date the text names, such as "expires Friday" or "best by 12/28".
  Find weekdays in coming_days. Never guess a date.

Put in unread every part of the text that is not food or cannot be read, as typed,
such as "paper towels" or "asdf". Leave out words that only join items, like "and".
If the text holds no food, answer with no foods.
"""


def coming_days(today: date) -> list[str]:
    """Today and the next six days, so Gemini never works out a weekday itself."""
    days = [today + timedelta(days=offset) for offset in range(7)]
    names = [f"{day:%A} {day.isoformat()}" for day in days]
    names[0] += " (today)"
    return names


def read_typed_list(request: TypedList, gemini: Gemini) -> FoodsFound:
    question = {
        "text": request.text,
        "coming_days": coming_days(request.today),
        "known_foods": request.known_foods,
    }
    found = gemini.answer(
        instructions=INSTRUCTIONS,
        input=json.dumps(question, ensure_ascii=False),
        shape=FoodsFound,
        max_output_tokens=MAX_OUTPUT_TOKENS,
    )

    # The one rule the shape cannot carry: the app would look for a food that the
    # household does not have.
    known = set(request.known_foods)
    if any(food.known_food not in known for food in found.foods if food.known_food):
        logger.warning("Gemini matched a food that was not in known_foods")
        raise Refusal(Reason.AI_ANSWER_UNREADABLE)
    # A failure, never a made-up row.
    if not found.foods:
        raise Refusal(Reason.NO_FOOD_FOUND)
    return found
