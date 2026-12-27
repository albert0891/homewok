import pytest
from pydantic import ValidationError

from app.dinner import Dinner, Kitchen, find_problems

KITCHEN = Kitchen(
    foods=[
        {"name": "Ground pork", "amount": "1 lb", "use_soon": True},
        {"name": "Firm tofu", "amount": "2 blocks", "use_soon": True},
        {"name": "Eggs", "amount": "10", "use_soon": False},
        {"name": "Eggplant", "amount": "2", "use_soon": False},
        {"name": "Peanut butter", "amount": "1 jar", "use_soon": True},
    ],
    staples=[
        {"name": "Soy sauce", "level": "have"},
        {"name": "Chili oil", "level": "low"},
        {"name": "Rice", "level": "out"},
    ],
    foods_to_avoid=["Peanuts"],
)


def dinner(*ingredients, missing=(), name="Spicy tofu"):
    return Dinner(
        name=name,
        minutes=20,
        ingredients=[
            *[{"name": food, "missing": False} for food in ingredients],
            *[{"name": food, "missing": True} for food in missing],
        ],
    )


def avoiding(*foods):
    return KITCHEN.model_copy(update={"foods_to_avoid": list(foods)})


def test_a_dinner_from_the_kitchen_passes():
    made = dinner("Ground pork", "Firm tofu", "Soy sauce", "Chili oil")

    assert find_problems(made, KITCHEN) == []


def test_capitals_do_not_matter():
    assert find_problems(dinner("ground pork", "soy sauce"), KITCHEN) == []


# Foods to avoid


@pytest.mark.parametrize(
    ("avoid", "ingredient"),
    [
        ("Peanuts", "Peanuts"),
        ("Peanuts", "Roasted peanut oil"),
        ("peanut", "Crushed Peanuts"),
        ("Tomato", "Canned tomatoes"),
        ("Anchovies", "Anchovy paste"),
        ("Eggs", "Egg noodles"),
        ("Cheese", "Blue-cheese dressing"),
        ("Fish sauce", "Thai fish sauce"),
        # Chinese has no spaces between words.
        ("花生", "花生油"),
    ],
)
def test_a_food_to_avoid_is_found_anywhere_in_a_name(avoid, ingredient):
    made = dinner("Ground pork", missing=[ingredient])

    [problem] = find_problems(made, avoiding(avoid))

    assert ingredient in problem


@pytest.mark.parametrize(
    ("avoid", "ingredient"),
    [("Eggs", "Eggplant"), ("Fish sauce", "Soy sauce"), ("Nuts", "Nutmeg")],
)
def test_only_whole_words_count(avoid, ingredient):
    made = dinner("Ground pork", missing=[ingredient])

    problems = find_problems(made, avoiding(avoid))

    assert not [problem for problem in problems if "avoid" in problem]


def test_the_dinners_own_name_is_checked_too():
    [problem] = find_problems(dinner("Ground pork", name="Peanut pork"), KITCHEN)

    assert "Peanut pork" in problem


def test_a_food_to_avoid_is_refused_even_when_it_is_in_the_kitchen():
    problems = find_problems(dinner("Ground pork", "Peanut butter"), KITCHEN)

    assert any("avoid" in problem for problem in problems)


# Foods to use soon


def test_uses_at_least_one_food_to_use_soon():
    [problem] = find_problems(dinner("Eggs", "Soy sauce"), KITCHEN)

    assert "Ground pork" in problem
    assert "Firm tofu" in problem
    # Needs using soon as well, but nobody may eat it.
    assert "Peanut butter" not in problem


def test_a_food_to_use_soon_that_is_marked_missing_is_not_used():
    problems = find_problems(dinner("Eggs", missing=["Ground pork"]), KITCHEN)

    assert any("use soon" in problem for problem in problems)


def test_nothing_to_use_soon_is_fine():
    foods = [food.model_copy(update={"use_soon": False}) for food in KITCHEN.foods]
    calm = KITCHEN.model_copy(update={"foods": foods})

    assert find_problems(dinner("Eggs"), calm) == []


# What is at home, and what is missing


def test_an_ingredient_that_is_not_at_home_has_to_be_marked():
    [problem] = find_problems(dinner("Ground pork", "Basil"), KITCHEN)

    assert "Basil" in problem


def test_a_staple_that_is_out_counts_as_missing():
    [problem] = find_problems(dinner("Ground pork", "Rice"), KITCHEN)

    assert "Rice" in problem
    assert find_problems(dinner("Ground pork", missing=["Rice"]), KITCHEN) == []


def test_something_at_home_is_not_missing():
    [problem] = find_problems(dinner("Ground pork", missing=["Eggs"]), KITCHEN)

    assert "Eggs" in problem


def test_at_most_two_missing():
    two = dinner("Ground pork", missing=["Basil", "Rice"])
    three = dinner("Ground pork", missing=["Basil", "Rice", "Lime"])

    assert find_problems(two, KITCHEN) == []
    [problem] = find_problems(three, KITCHEN)
    assert "2" in problem


def test_every_problem_is_named_at_once():
    problems = find_problems(dinner("Eggs", "Basil", "Peanuts"), KITCHEN)

    assert len(problems) == 4


# The shape


@pytest.mark.parametrize(
    "changes", [{"ingredients": []}, {"minutes": 0}, {"name": " "}]
)
def test_an_empty_dinner_is_not_a_dinner(changes):
    answer = dinner("Eggs").model_dump() | changes

    with pytest.raises(ValidationError):
        Dinner.model_validate(answer)
