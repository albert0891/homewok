from datetime import datetime

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import BaseModel

from app.ai_gate import MAX_TEXT_LENGTH, AiGate, DailyLimit, get_daily_limit
from app.settings import Settings, get_settings
from app.sign_in import get_public_keys
from tests.conftest import SUPABASE_URL


class Clock:
    """Says what time it is, so a test can move to the next day."""

    def __init__(self):
        self.now = datetime.fromisoformat("2026-12-21T12:00-08:00")

    def __call__(self):
        return self.now


class TypedText(BaseModel):
    text: str


@pytest.fixture
def clock():
    return Clock()


@pytest.fixture
def reached_ai():
    """The texts that got past every check."""
    return []


@pytest.fixture
def client(public_keys, clock, reached_ai):
    """A small server with one AI address, written the way the real ones will be."""
    server = FastAPI()

    @server.post("/ai")
    def ai(request: TypedText, gate: AiGate):
        gate.allow(request.text)
        reached_ai.append(request.text)

    limit = DailyLimit(calls_per_day=2, now=clock)
    server.dependency_overrides[get_settings] = lambda: Settings(
        _env_file=None, supabase_url=SUPABASE_URL, gemini_api_key="test-key"
    )
    server.dependency_overrides[get_public_keys] = lambda: public_keys
    server.dependency_overrides[get_daily_limit] = lambda: limit
    return TestClient(server)


@pytest.fixture
def send(client, make_token):
    def send_text(text="eggs", signed_in=True):
        headers = {"Authorization": f"Bearer {make_token()}"} if signed_in else {}
        return client.post("/ai", json={"text": text}, headers=headers)

    return send_text


def assert_refused(response, status, reason):
    assert response.status_code == status
    assert response.json() == {"detail": reason}


def test_a_good_request_gets_through(send, reached_ai):
    assert send("ground pork 1 lb").status_code == 200
    assert reached_ai == ["ground pork 1 lb"]


def test_without_a_sign_in_nothing_else_is_looked_at(send, reached_ai):
    response = send("x" * (MAX_TEXT_LENGTH + 1), signed_in=False)

    assert_refused(response, 401, "not_signed_in")
    assert reached_ai == []


def test_the_longest_text_allowed_gets_through(send):
    assert send("x" * MAX_TEXT_LENGTH).status_code == 200


def test_text_that_is_too_long(send, reached_ai):
    assert_refused(send("x" * (MAX_TEXT_LENGTH + 1)), 413, "text_too_long")
    assert reached_ai == []


def test_the_days_limit(send, reached_ai):
    send()
    send()

    assert_refused(send(), 429, "daily_limit_reached")
    assert len(reached_ai) == 2


def test_the_next_day_starts_at_zero_at_midnight_pacific_time(send, clock):
    send()
    send()
    clock.now = datetime.fromisoformat("2026-12-22T02:59-05:00")  # New York
    assert send().status_code == 429

    clock.now = datetime.fromisoformat("2026-12-22T03:00-05:00")

    assert send().status_code == 200
    assert send().status_code == 200
    assert send().status_code == 429


def test_refused_requests_do_not_count(send):
    send(signed_in=False)
    send("x" * (MAX_TEXT_LENGTH + 1))

    assert send().status_code == 200
    assert send().status_code == 200


def test_text_that_is_too_long_says_so_even_when_the_day_is_used_up(send):
    send()
    send()

    assert_refused(send("x" * (MAX_TEXT_LENGTH + 1)), 413, "text_too_long")
