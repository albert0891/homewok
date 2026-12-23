import time

import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from jwt import PyJWKClientConnectionError

from app.main import app
from app.settings import Settings, get_settings
from app.sign_in import get_public_keys
from tests.conftest import SUPABASE_URL


@pytest.fixture
def client(public_keys):
    app.dependency_overrides[get_settings] = lambda: Settings(
        _env_file=None, supabase_url=SUPABASE_URL, gemini_api_key="test-key"
    )
    app.dependency_overrides[get_public_keys] = lambda: public_keys
    yield TestClient(app)
    app.dependency_overrides.clear()


def get_me(client, token):
    return client.get("/me", headers={"Authorization": f"Bearer {token}"})


def assert_refused(response, status, reason):
    assert response.status_code == status
    assert response.json() == {"detail": reason}


def test_says_who_is_signed_in(client, make_token):
    response = get_me(client, make_token(sub="person-7"))

    assert response.status_code == 200
    assert response.json() == {"id": "person-7"}


def test_no_token(client):
    assert_refused(client.get("/me"), 401, "not_signed_in")


def test_a_token_that_has_run_out(client, make_token):
    token = make_token(exp=int(time.time()) - 60)

    assert_refused(get_me(client, token), 401, "sign_in_expired")


def test_a_clock_a_few_seconds_behind_supabase_is_fine(client, make_token):
    token = make_token(iat=int(time.time()) + 5)

    assert get_me(client, token).status_code == 200


def test_signed_with_another_key(client, make_token):
    another_key = ec.generate_private_key(ec.SECP256R1())

    assert_refused(get_me(client, make_token(key=another_key)), 401, "sign_in_invalid")


def test_from_another_supabase_project(client, make_token):
    token = make_token(iss="https://another-project.supabase.co/auth/v1")

    assert_refused(get_me(client, token), 401, "sign_in_invalid")


def test_signed_with_a_key_the_project_does_not_have(client, make_token):
    token = make_token(key_id="another-key")

    assert_refused(get_me(client, token), 401, "sign_in_invalid")


def test_a_token_for_something_else(client, make_token):
    assert_refused(get_me(client, make_token(aud="anon")), 401, "sign_in_invalid")


@pytest.mark.parametrize("missing", ["exp", "sub", "iss", "aud"])
def test_a_token_that_leaves_something_out(client, make_token, missing):
    token = make_token(**{missing: None})

    assert_refused(get_me(client, token), 401, "sign_in_invalid")


def test_signed_the_easy_way_with_a_shared_secret(client, make_token):
    token = make_token(key="x" * 32, algorithm="HS256")

    assert_refused(get_me(client, token), 401, "sign_in_invalid")


def test_not_signed_at_all(client, make_token):
    token = make_token(key=None, algorithm="none")

    assert_refused(get_me(client, token), 401, "sign_in_invalid")


def test_not_a_token(client):
    assert_refused(get_me(client, "hello"), 401, "sign_in_invalid")


def no_connection():
    raise PyJWKClientConnectionError("no connection")


def not_json():
    raise ValueError("Expecting value: line 1 column 1")


@pytest.mark.parametrize("fetch", [no_connection, not_json, lambda: {"keys": []}])
def test_the_public_keys_cannot_be_downloaded(
    client, public_keys, make_token, caplog, fetch
):
    """Not the person's fault, so it does not say that they are not signed in."""
    public_keys.fetch_data = fetch

    assert_refused(get_me(client, make_token()), 503, "sign_in_check_unavailable")
    assert "Could not get Supabase's public keys" in caplog.text


def test_the_public_keys_are_downloaded_once(client, public_keys, make_token):
    key_set = public_keys.fetch_data()
    downloads = []

    def fetch():
        downloads.append(1)
        return key_set

    public_keys.fetch_data = fetch
    get_me(client, make_token())
    get_me(client, make_token())

    assert len(downloads) == 1
