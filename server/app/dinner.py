"""What the dinner agent works with, and every check on the dinner it suggests.

These checks are the reason a food to avoid can never be suggested. The agent's
instructions ask for the same things, but instructions are only a request: Gemini
may miss one, and this code may not. Nothing here calls Gemini.

The kitchen comes with everything already worked out by the app, such as which foods
need using soon and how an amount is written (`docs/decisions.md`, Where Logic Lives).
"""

import re
from typing import Annotated, Literal

from pydantic import BaseModel, Field

from app.typed_list import Name

MAX_MISSING = 2


class Food(BaseModel):
    name: Name
    # Only shown to Gemini, never calculated with: "1 lb", "2 blocks", "~½".
    amount: str
    use_soon: bool


class Staple(BaseModel):
    name: Name
    level: Literal["have", "low", "out"]


class Kitchen(BaseModel):
    foods: list[Food]
    staples: list[Staple]
    foods_to_avoid: list[Name]

    # The agent's tools read the kitchen through these three, so it is never even
    # shown a food to avoid.
    def foods_to_use_soon(self) -> list[Food]:
        return [food for food in self._allowed(self.foods) if food.use_soon]

    def other_foods(self) -> list[Food]:
        return [food for food in self._allowed(self.foods) if not food.use_soon]

    def allowed_staples(self) -> list[Staple]:
        return self._allowed(self.staples)

    def _allowed[Item: (Food, Staple)](self, items: list[Item]) -> list[Item]:
        return [item for item in items if not self.avoided_in(item.name)]

    def avoided_in(self, name: str) -> str | None:
        """The food to avoid that `name` mentions, if there is one."""
        return next(
            (food for food in self.foods_to_avoid if mentions(name, food)), None
        )


# The descriptions go to Gemini with the shape: they tell it what to write where.
class Ingredient(BaseModel):
    name: Name = Field(
        description="For something at home, its name copied exactly from the tools."
    )
    missing: bool = Field(
        description="True when it is not at home, or is a staple whose level is out."
    )


class Dinner(BaseModel):
    """Gemini's answer. Only a suggestion until `find_problems` finds none."""

    name: Name = Field(description="The dish, in English.")
    minutes: Annotated[int, Field(gt=0, description="From start to table.")]
    ingredients: list[Ingredient] = Field(min_length=1)


def find_problems(dinner: Dinner, kitchen: Kitchen) -> list[str]:
    """Everything wrong with a dinner, in words Gemini can act on. Empty is good."""
    at_home = {
        item.name.casefold()
        for item in [
            *kitchen.foods_to_use_soon(),
            *kitchen.other_foods(),
            *[staple for staple in kitchen.allowed_staples() if staple.level != "out"],
        ]
    }
    used = {food.name.casefold() for food in dinner.ingredients if not food.missing}
    missing = [food.name for food in dinner.ingredients if food.missing]
    use_soon = [food.name for food in kitchen.foods_to_use_soon()]
    problems = []

    for name in [dinner.name, *[food.name for food in dinner.ingredients]]:
        if avoided := kitchen.avoided_in(name):
            problems.append(f'"{name}" has a food to avoid: {avoided}.')

    if use_soon and not any(name.casefold() in used for name in use_soon):
        problems.append(f"It has to use soon at least one of: {', '.join(use_soon)}.")

    for food in dinner.ingredients:
        is_at_home = food.name.casefold() in at_home
        if not food.missing and not is_at_home:
            problems.append(f'"{food.name}" is not at home, so mark it as missing.')
        if food.missing and is_at_home:
            problems.append(f'"{food.name}" is at home, so it is not missing.')

    if len(missing) > MAX_MISSING:
        problems.append(
            f"{len(missing)} ingredients are missing, and at most {MAX_MISSING} may be."
        )
    return problems


def mentions(name: str, food: str) -> bool:
    """Whether `food` stands anywhere in `name` as whole words, singular or plural.

    "Peanuts" is in "Roasted peanut oil", and "Eggs" is in "Egg noodles" but not in
    "Eggplant". When in doubt it says yes: refusing a safe dinner is better than
    suggesting an unsafe one.
    """
    # Chinese has no spaces between words, so there any place in the name counts.
    if not food.isascii():
        return food.casefold() in name.casefold()

    name_words = [_forms(word) for word in _words(name)]
    food_words = [_forms(word) for word in _words(food)]
    # Lay the food's words over the name's, one place further along each time.
    places = range(len(name_words) - len(food_words) + 1)
    return any(
        all(ours & theirs for ours, theirs in zip(food_words, name_words[place:]))
        for place in places
    )


def _words(text: str) -> list[str]:
    return re.findall(r"\w+", text.casefold())


def _forms(word: str) -> set[str]:
    """The word, and what it may be the plural of: tomatoes, tomatoe, tomato.

    Two words match when they share a form. Some forms are not real words, which does
    no harm, because no ingredient has them.
    """
    forms = {word}
    if word.endswith("s"):
        forms.add(word[:-1])
    if word.endswith("es"):
        forms.add(word[:-2])
    if word.endswith("ies"):
        forms.add(word[:-3] + "y")
    return forms
