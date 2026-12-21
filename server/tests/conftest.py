"""What more than one test file needs: a made-up Supabase project, and no network."""

import json
import socket
import time

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from jwt import PyJWKClient
from jwt.algorithms import ECAlgorithm

SUPABASE_URL = "https://test-project.supabase.co"
KEY_ID = "test-key"


@pytest.fixture(autouse=True)
def no_network(monkeypatch):
    """Fail any test that tries to reach Supabase, Gemini, or anything else."""

    def refuse(*_args):
        raise AssertionError("A test tried to use the network.")

    monkeypatch.setattr(socket.socket, "connect", refuse)


@pytest.fixture(scope="session")
def private_key():
    """Signs the test tokens. The real one never leaves Supabase."""
    return ec.generate_private_key(ec.SECP256R1())


@pytest.fixture
def public_keys(private_key):
    """The made-up project's public keys, without the download."""
    public_key = json.loads(ECAlgorithm.to_jwk(private_key.public_key()))
    key_set = {"keys": [{**public_key, "kid": KEY_ID, "alg": "ES256", "use": "sig"}]}

    client = PyJWKClient(f"{SUPABASE_URL}/auth/v1/.well-known/jwks.json")
    client.fetch_data = lambda: key_set
    return client


@pytest.fixture
def make_token(private_key):
    """Make an access token like Supabase's. Each test changes what it is about."""

    def make(*, key=private_key, key_id=KEY_ID, algorithm="ES256", **changes):
        now = int(time.time())
        claims = {
            "iss": f"{SUPABASE_URL}/auth/v1",
            "aud": "authenticated",
            "sub": "person-1",
            "iat": now,
            "exp": now + 3600,
            **changes,
        }
        # A claim set to None is left out.
        claims = {name: value for name, value in claims.items() if value is not None}
        return jwt.encode(claims, key, algorithm=algorithm, headers={"kid": key_id})

    return make
