import logging

import httpx2
import pytest
from fastapi import HTTPException
from pydantic import BaseModel

from app.gemini import ToolCall, said
from tests.fake_gemini import FakeGemini, asks_for, completed, error


class Answer(BaseModel):
    word: str


def ask(fake):
    return fake.gemini.answer(
        instructions="Answer with one word.",
        input="Say hello.",
        shape=Answer,
        max_output_tokens=50,
    )


def assert_refused(call, status, reason):
    with pytest.raises(HTTPException) as refusal:
        call()
    assert refusal.value.status_code == status
    assert refusal.value.detail == reason


def test_reads_the_answer_in_the_shape_asked_for():
    fake = FakeGemini(completed({"word": "hello"}))

    assert ask(fake) == Answer(word="hello")


def test_what_is_sent():
    fake = FakeGemini(completed({"word": "hello"}))

    ask(fake)

    sent = fake.sent
    assert sent["model"] == "gemini-3.5-flash-lite"
    assert sent["system_instruction"] == "Answer with one word."
    assert sent["input"] == "Say hello."
    assert sent["response_format"]["mime_type"] == "application/json"
    assert sent["response_format"]["schema"] == Answer.model_json_schema()
    assert sent["generation_config"]["max_output_tokens"] == 50
    assert sent["generation_config"]["thinking_level"] == "minimal"
    # Google keeps nothing after it answers.
    assert sent["store"] is False


def test_waits_at_most_ten_seconds():
    fake = FakeGemini(completed({"word": "hello"}))

    ask(fake)

    timeout = fake.requests[-1].extensions["timeout"]
    assert timeout["connect"] == 10
    assert timeout["read"] == 10


def test_one_log_line_with_the_model_the_time_the_tokens_and_the_cost(caplog):
    fake = FakeGemini(
        completed({"word": "hi"}, tokens_in=1000, tokens_out=150, thought=50)
    )

    with caplog.at_level(logging.INFO, logger="app"):
        ask(fake)

    [line] = caplog.messages
    assert line.startswith("Gemini gemini-3.5-flash-lite: ")
    assert " s, 1000 tokens in, 200 out" in line
    # 1000 x $0.30 + 200 x $2.50, per million tokens.
    assert line.endswith("$0.0008 at paid prices")


def test_a_model_without_a_price_still_logs(caplog):
    fake = FakeGemini(completed({"word": "hi"}), model="gemini-next")

    with caplog.at_level(logging.INFO, logger="app"):
        ask(fake)

    assert caplog.messages[0].endswith("cost unknown")


def test_too_slow():
    fake = FakeGemini(httpx2.ReadTimeout)

    assert_refused(lambda: ask(fake), 504, "ai_too_slow")


@pytest.mark.parametrize("status", [503, 429])
def test_busy_or_out_of_quota(status):
    fake = FakeGemini(error(status))

    assert_refused(lambda: ask(fake), 503, "ai_busy")


def test_never_tries_again_by_itself():
    fake = FakeGemini(error(503), completed({"word": "hello"}))

    assert_refused(lambda: ask(fake), 503, "ai_busy")
    assert len(fake.requests) == 1


@pytest.mark.parametrize(
    "answer",
    [
        error(400),
        error(403),
        error(500),
        httpx2.ConnectError,
        # Not Gemini at all, such as a Wi-Fi sign-in page.
        httpx2.Response(200, text="<html>Sign in to the Wi-Fi</html>"),
    ],
)
def test_down_or_refusing_us(answer):
    fake = FakeGemini(answer)

    assert_refused(lambda: ask(fake), 502, "ai_unavailable")


def test_a_failure_is_logged_with_its_reason(caplog):
    fake = FakeGemini(error(403, "API key not valid"))

    with caplog.at_level(logging.INFO, logger="app"):
        assert_refused(lambda: ask(fake), 502, "ai_unavailable")

    assert "ai_unavailable" in caplog.text
    assert "API key not valid" in caplog.text


@pytest.mark.parametrize(
    "answer",
    [
        completed('{"word": "hel'),  # cut off
        completed("Hello!"),  # not JSON
        completed({"words": ["hello"]}),  # another shape
        completed({"word": 7}),  # right name, wrong type
        completed({"word": "hello"}, status="incomplete"),  # stopped at the cap
    ],
)
def test_an_answer_that_cannot_be_read(answer):
    fake = FakeGemini(answer)

    assert_refused(lambda: ask(fake), 502, "ai_answer_unreadable")


def test_the_log_never_shows_what_the_model_wrote(caplog):
    fake = FakeGemini(completed({"word": 12345678}))

    with caplog.at_level(logging.INFO, logger="app"):
        assert_refused(lambda: ask(fake), 502, "ai_answer_unreadable")

    assert "12345678" not in caplog.text


# One round of a conversation with tools

TOOL = {
    "type": "function",
    "name": "staples",
    "description": "What is always at home.",
    "parameters": {"type": "object", "properties": {}},
}


def next_turn(fake, history=()):
    return fake.gemini.next_turn(
        instructions="Look first.",
        history=list(history) or [said("Hello.")],
        tools=[TOOL],
        shape=Answer,
        max_output_tokens=50,
    )


def test_a_turn_that_asks_for_a_tool():
    fake = FakeGemini(asks_for("staples"))

    turn = next_turn(fake)

    assert turn.tool_calls == [ToolCall(id="call-staples", name="staples")]
    assert turn.answer is None
    assert [step["type"] for step in turn.steps] == ["thought", "function_call"]


def test_a_turn_that_answers():
    turn = next_turn(FakeGemini(completed({"word": "hello"})))

    assert turn.tool_calls == []
    assert turn.answer == Answer(word="hello")
    assert turn.dollars == pytest.approx(0.00049)


def test_a_turn_sends_the_whole_history_and_the_tools():
    fake = FakeGemini(completed({"word": "hello"}))

    next_turn(fake, [said("One."), said("Two.")])

    assert fake.sent["input"] == [said("One."), said("Two.")]
    assert fake.sent["tools"] == [TOOL]
    assert fake.sent["generation_config"]["max_output_tokens"] == 50
    assert fake.sent["store"] is False


@pytest.mark.parametrize(
    "answer", [completed("Hello!"), completed({"word": "hi"}, status="incomplete")]
)
def test_a_turn_that_cannot_be_read(answer):
    assert_refused(lambda: next_turn(FakeGemini(answer)), 502, "ai_answer_unreadable")
