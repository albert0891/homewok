import pytest
from fastapi.testclient import TestClient

from app.ai_gate import DailyLimit, get_daily_limit
from app.gemini import get_gemini
from app.main import app
from app.settings import Settings, get_settings
from app.sign_in import get_public_keys
from tests.conftest import SUPABASE_URL
from tests.fake_gemini import FakeGemini, completed

EGGS = {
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
}


@pytest.fixture
def fake():
    return FakeGemini(completed({"foods": [EGGS], "unread": []}))


@pytest.fixture
def client(public_keys, fake):
    app.dependency_overrides[get_settings] = lambda: Settings(
        _env_file=None, supabase_url=SUPABASE_URL, gemini_api_key="test-key"
    )
    app.dependency_overrides[get_public_keys] = lambda: public_keys
    app.dependency_overrides[get_daily_limit] = lambda: DailyLimit(calls_per_day=5)
    app.dependency_overrides[get_gemini] = lambda: fake.gemini
    yield TestClient(app)
    app.dependency_overrides.clear()


def post(client, headers, text="10 eggs"):
    body = {"text": text, "today": "2026-12-21", "known_foods": ["Ground pork"]}
    return client.post("/read-list", json=body, headers=headers)


@pytest.fixture
def signed_in(make_token):
    return {"Authorization": f"Bearer {make_token()}"}


def test_answers_with_the_rows(client, signed_in):
    response = post(client, signed_in)

    assert response.status_code == 200
    assert response.json() == {"foods": [EGGS], "unread": []}


def test_without_a_sign_in_gemini_is_never_called(client, fake):
    response = post(client, headers={})

    assert response.status_code == 401
    assert response.json() == {"detail": "not_signed_in"}
    assert fake.requests == []


def test_a_blank_list_never_reaches_gemini(client, fake, signed_in):
    assert post(client, signed_in, text="  ").status_code == 422
    assert fake.requests == []


def test_a_list_that_is_too_long_never_reaches_gemini(client, fake, signed_in):
    response = post(client, signed_in, text="eggs, " * 200)

    assert response.json() == {"detail": "text_too_long"}
    assert fake.requests == []
