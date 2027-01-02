import json
from datetime import date

import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from app.typed_list import FoodsFound, TypedList, coming_days, read_typed_list
from tests.fake_gemini import FakeGemini, completed

TODAY = date(2026, 12, 21)  # A Monday


def row(**changes):
    """One food as Gemini answers it. Each test changes what it is about."""
    return {
        "name": "Eggs",
        "known_food": None,
        "amount": 10,
        "unit": "count",
        "label": None,
        "label_is_guess": False,
        "amount_is_guess": False,
        "is_staple": False,
        "storage": "fridge",
        "storage_is_guess": True,
        "use_by": None,
        **changes,
    }


def typed(text="ground pork 1 lb, 10 eggs", known_foods=()):
    return TypedList(text=text, today=TODAY, known_foods=list(known_foods))


def read(answer, request=None):
    fake = FakeGemini(completed(answer))
    found = read_typed_list(request or typed(), fake.gemini)
    return found, fake


def assert_refused(call, status, reason):
    with pytest.raises(HTTPException) as refusal:
        call()
    assert refusal.value.status_code == status
    assert refusal.value.detail == reason


def test_one_row_per_food():
    pork = row(name="Ground pork", amount=1, unit="lb")
    found, _ = read({"foods": [pork, row()], "unread": []})

    assert [(food.name, food.amount, food.unit) for food in found.foods] == [
        ("Ground pork", 1, "lb"),
        ("Eggs", 10, "count"),
    ]


def test_sends_the_text_the_coming_days_and_the_known_foods():
    request = typed("豬絞肉 1 lb", known_foods=["Ground pork", "Eggs"])
    _, fake = read({"foods": [row()], "unread": []}, request)

    sent = json.loads(fake.sent["input"])
    assert sent == {
        "text": "豬絞肉 1 lb",
        "coming_days": coming_days(TODAY),
        "known_foods": ["Ground pork", "Eggs"],
    }
    assert "known_foods" in fake.sent["system_instruction"]


def test_coming_days_name_their_weekdays():
    days = coming_days(TODAY)

    assert days[0] == "Monday 2026-12-21 (today)"
    assert days[4] == "Friday 2026-12-25"
    assert len(days) == 7


def test_a_known_food_from_the_list():
    pork = row(name="豬絞肉", known_food="Ground pork", amount=1, unit="lb")
    found, _ = read(
        {"foods": [pork], "unread": []}, typed("豬絞肉 1 lb", ["Ground pork"])
    )

    assert found.foods[0].known_food == "Ground pork"


def test_a_known_food_that_was_not_in_the_list_is_refused():
    """Otherwise the app would look for a food the household does not have."""
    pork = row(name="Ground pork", known_food="Ground pork", amount=1, unit="lb")

    assert_refused(
        lambda: read({"foods": [pork], "unread": []}, typed(known_foods=["Eggs"])),
        502,
        "ai_answer_unreadable",
    )


@pytest.mark.parametrize(
    ("written", "shown"),
    [("ground pork", "Ground pork"), ("bok choy", "Bok choy"), ("豬絞肉", "豬絞肉")],
)
def test_a_name_starts_with_a_capital(written, shown):
    """Gemini does not always do it, so code does."""
    found, _ = read({"foods": [row(name=written)], "unread": []})

    assert found.foods[0].name == shown


def test_what_was_not_read_is_passed_on():
    found, _ = read({"foods": [row()], "unread": ["paper towels", "asdf"]})

    assert found.unread == ["paper towels", "asdf"]


@pytest.mark.parametrize("unread", [[], ["asdf", "qwer"]])
def test_no_food_found(unread):
    assert_refused(
        lambda: read({"foods": [], "unread": unread}, typed("asdf qwer")),
        422,
        "no_food_found",
    )


def test_units_and_dates_are_passed_on_as_typed():
    tofu = row(name="Tofu", amount=500, unit="g", use_by="2026-12-25")
    found, _ = read({"foods": [tofu], "unread": []})

    assert found.foods[0].unit == "g"
    assert found.foods[0].use_by == date(2026, 12, 25)


@pytest.mark.parametrize(
    "changes",
    [
        {"amount": 0},
        {"amount": -1},
        {"unit": "lbs"},
        {"unit": "jin"},
        {"unit": "liang"},
        {"unit": None},
        {"storage": "counter"},
        {"name": "  "},
        {"name": "x" * 81},
        {"label": "x" * 21},
        {"label_is_guess": None},
        {"use_by": "Friday"},
    ],
)
def test_a_row_that_breaks_a_rule(changes):
    with pytest.raises(ValidationError):
        FoodsFound.model_validate({"foods": [row(**changes)], "unread": []})


def test_a_food_without_a_label_or_a_date_is_fine():
    found = FoodsFound.model_validate({"foods": [row()], "unread": []})

    assert found.foods[0].label is None
    assert found.foods[0].use_by is None


@pytest.mark.parametrize(
    ("name", "label", "kept"),
    [
        ("Firm tofu", "block", "block"),
        ("Bok choy", "bunch", "bunch"),
        # "Avocados, 3 avocados" says it twice.
        ("Avocados", "avocado", None),
        ("Firm tofu", "Tofu", None),
        # "Eggs, 12 dozens" is twelve times too many.
        ("Eggs", "count", None),
        ("Eggs", "Dozen", None),
    ],
)
def test_drops_a_label_that_is_no_word_of_its_own(name, label, kept):
    answer = {"foods": [row(name=name, label=label)], "unread": []}

    assert FoodsFound.model_validate(answer).foods[0].label == kept


@pytest.mark.parametrize(
    "changes",
    [
        {"text": "   "},
        {"known_foods": ["x" * 81]},
        {"known_foods": ["Eggs"] * 1001},
        {"today": "tomorrow"},
    ],
)
def test_a_request_that_breaks_a_rule(changes):
    request = {"text": "eggs", "today": "2026-12-21", "known_foods": [], **changes}

    with pytest.raises(ValidationError):
        TypedList.model_validate(request)
