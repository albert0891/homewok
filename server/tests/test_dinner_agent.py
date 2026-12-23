import json
from pathlib import Path

import httpx2
import pytest

from app import dinner_agent
from app.dinner import Kitchen
from app.dinner_agent import Trace, suggest_dinner
from app.refusals import Refusal
from tests.fake_gemini import FakeGemini, asks_for, completed, error

KITCHENS = Path(__file__).parent.parent / "made_up_kitchens"

KITCHEN = Kitchen(
    foods=[
        {"name": "Ground pork", "amount": "1 lb", "use_soon": True},
        {"name": "Peanut butter", "amount": "1 jar", "use_soon": True},
        {"name": "Eggs", "amount": "10", "use_soon": False},
        {"name": "Peanuts", "amount": "8 oz", "use_soon": False},
    ],
    staples=[
        {"name": "Soy sauce", "level": "have"},
        {"name": "Peanut oil", "level": "have"},
        {"name": "Rice", "level": "out"},
    ],
    foods_to_avoid=["Peanuts"],
)


def dinner(*ingredients):
    return {
        "name": "Weeknight stir-fry",
        "minutes": 20,
        "ingredients": [{"name": name, "missing": False} for name in ingredients],
    }


GOOD = dinner("Ground pork", "Soy sauce")
WITH_PEANUTS = dinner("Ground pork", "Peanuts")


def suggest(fake, request="something spicy", trace=None):
    return suggest_dinner(request, KITCHEN, fake.gemini, trace)


def tool_results(fake):
    """What the last request told Gemini that its tools found, by tool name."""
    return {
        step["name"]: json.loads(step["result"][0]["text"])
        for step in fake.sent["input"]
        if step["type"] == "function_result"
    }


def test_looks_in_the_kitchen_then_answers():
    fake = FakeGemini(
        asks_for("foods_to_use_soon"), asks_for("staples"), completed(GOOD)
    )

    found = suggest(fake)

    assert found.name == "Weeknight stir-fry"
    assert len(fake.requests) == 3


def test_the_first_request_has_what_was_asked_what_to_avoid_and_the_tools():
    fake = FakeGemini(completed(GOOD))

    suggest(fake, "20 minutes, something spicy")

    [question] = fake.sent["input"]
    assert json.loads(question["content"][0]["text"]) == {
        "request": "20 minutes, something spicy",
        "foods_to_avoid": ["Peanuts"],
    }
    assert [tool["name"] for tool in fake.sent["tools"]] == [
        "foods_to_use_soon",
        "other_foods",
        "staples",
    ]


def test_the_tools_never_show_a_food_to_avoid():
    fake = FakeGemini(
        asks_for("foods_to_use_soon", "other_foods", "staples"), completed(GOOD)
    )

    suggest(fake)

    assert tool_results(fake) == {
        "foods_to_use_soon": [{"name": "Ground pork", "amount": "1 lb"}],
        "other_foods": [{"name": "Eggs", "amount": "10"}],
        "staples": [
            {"name": "Soy sauce", "level": "have"},
            {"name": "Rice", "level": "out"},
        ],
    }


def test_geminis_own_steps_go_back_unchanged_with_each_result_after_them():
    fake = FakeGemini(asks_for("staples"), completed(GOOD))

    suggest(fake)

    _, thought, call, result = fake.sent["input"]
    assert thought == {"type": "thought", "signature": "c2lnbmVk"}
    assert call["id"] == "call-staples"
    assert result["call_id"] == "call-staples"


def test_a_tool_is_not_offered_again_once_it_was_used():
    fake = FakeGemini(
        asks_for("staples"),
        asks_for("foods_to_use_soon", "other_foods"),
        completed(WITH_PEANUTS),
        completed(GOOD),
    )

    suggest(fake)

    offered = [
        [tool["name"] for tool in json.loads(request.content).get("tools", [])]
        for request in fake.requests
    ]
    assert offered == [
        ["foods_to_use_soon", "other_foods", "staples"],
        ["foods_to_use_soon", "other_foods"],
        [],
        [],
    ]


def test_a_tool_that_does_not_exist_is_answered_as_an_error():
    fake = FakeGemini(asks_for("order_pizza"), completed(GOOD))

    suggest(fake)

    result = fake.sent["input"][-1]
    assert result["is_error"] is True
    assert "order_pizza" in result["result"][0]["text"]


# What stops the loop


def test_stops_when_gemini_only_asks_for_tools():
    fake = FakeGemini(*[asks_for("staples")] * 10)

    with pytest.raises(Refusal) as refusal:
        suggest(fake)

    assert refusal.value.detail == "agent_out_of_rounds"
    assert len(fake.requests) == 6


def test_stops_when_time_is_up(monkeypatch):
    monkeypatch.setattr(dinner_agent, "TIME_LIMIT_SECONDS", 0)
    fake = FakeGemini(completed(GOOD))

    with pytest.raises(Refusal) as refusal:
        suggest(fake)

    assert refusal.value.detail == "ai_too_slow"
    assert fake.requests == []


@pytest.mark.parametrize(
    ("answer", "reason"),
    [(error(503), "ai_busy"), (httpx2.ReadTimeout, "ai_too_slow")],
)
def test_a_failed_call_ends_the_run(answer, reason):
    fake = FakeGemini(asks_for("staples"), answer)

    with pytest.raises(Refusal) as refusal:
        suggest(fake)

    assert refusal.value.detail == reason


# What happens to a dinner that fails a check


def test_a_dinner_with_a_food_to_avoid_goes_back_with_the_reason():
    fake = FakeGemini(completed(WITH_PEANUTS), completed(GOOD))

    found = suggest(fake)

    assert "Peanuts" not in [food.name for food in found.ingredients]
    sent_back = fake.sent["input"][-1]["content"][0]["text"]
    assert "Peanuts" in sent_back
    assert "avoid" in sent_back


def test_after_going_back_twice_there_is_no_dinner():
    fake = FakeGemini(*[completed(WITH_PEANUTS)] * 5)

    with pytest.raises(Refusal) as refusal:
        suggest(fake)

    assert refusal.value.detail == "no_dinner_found"
    # The first dinner, and two more after it went back.
    assert len(fake.requests) == 3


# Watching a run


def test_the_trace_shows_each_step_and_adds_up_the_calls():
    lines = []
    trace = Trace(show=lines.append)
    fake = FakeGemini(
        asks_for("foods_to_use_soon"), completed(WITH_PEANUTS), completed(GOOD)
    )

    suggest(fake, trace=trace)

    text = "\n".join(lines)
    assert "foods_to_use_soon" in text
    assert "Ground pork" in text
    assert "avoid" in text
    assert trace.calls == 3
    # Each made-up call: 800 x $0.30 + 100 x $2.50, per million tokens.
    assert trace.dollars == pytest.approx(3 * 0.00049)


def test_the_trace_counts_a_call_that_failed():
    trace = Trace()

    with pytest.raises(Refusal):
        suggest(FakeGemini(error(503)), trace=trace)

    assert trace.calls == 1


@pytest.mark.parametrize("file", sorted(KITCHENS.glob("*.json")), ids=lambda f: f.stem)
def test_the_made_up_kitchens_can_be_read(file):
    kitchen = Kitchen.model_validate_json(file.read_text())

    soon = [food.name for food in kitchen.foods_to_use_soon()]
    expected = {
        "pork_and_tofu": ["Ground pork", "Firm tofu"],
        "nothing_soon": [],
    }
    assert soon == expected[file.stem]
