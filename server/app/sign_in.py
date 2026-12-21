"""Who is asking? Checks the access token Supabase gave the app at sign-in.

The token is signed with a private key that only Supabase has. The matching public
key can check the signature but not make one, so anyone may download it, and this
server needs no secret to know that a token is real.
"""

import logging
import ssl
from functools import lru_cache
from typing import Annotated

import jwt
import truststore
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient
from pydantic import BaseModel

from app.refusals import Reason, Refusal
from app.settings import Settings, get_settings

logger = logging.getLogger(__name__)

# How this project signs. Never taken from the token itself: whoever made the token
# wrote that part, and could ask for a weaker check.
ALGORITHM = "ES256"
# What Supabase writes in the token of a person who has signed in.
AUDIENCE = "authenticated"
# Two computers' clocks are never exactly the same.
CLOCK_DIFFERENCE_SECONDS = 10
DOWNLOAD_TIMEOUT_SECONDS = 5


class Person(BaseModel):
    """The person whose token passed. The id is the one Supabase gave them."""

    id: str


@lru_cache
def _public_keys_at(address: str) -> PyJWKClient:
    # Downloads the keys on the first request, and again after five minutes.
    # truststore uses the computer's own list of trusted certificates. Python from
    # python.org comes without one, and could not tell that Supabase is Supabase.
    return PyJWKClient(
        address,
        timeout=DOWNLOAD_TIMEOUT_SECONDS,
        ssl_context=truststore.SSLContext(ssl.PROTOCOL_TLS_CLIENT),
    )


def get_public_keys(
    settings: Annotated[Settings, Depends(get_settings)],
) -> PyJWKClient:
    return _public_keys_at(f"{settings.auth_url}/.well-known/jwks.json")


# Reads the `Authorization: Bearer <token>` header, and puts the Authorize button on
# the /docs page. Without auto_error=False it would answer with its own reasons.
read_token = HTTPBearer(auto_error=False, description="A Supabase access token")


def get_signed_in_person(
    header: Annotated[HTTPAuthorizationCredentials | None, Depends(read_token)],
    public_keys: Annotated[PyJWKClient, Depends(get_public_keys)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> Person:
    if header is None:
        raise Refusal(Reason.NOT_SIGNED_IN)

    token = header.credentials
    try:
        # The token names the key it was signed with, and that key has to be one of
        # the project's own.
        key = public_keys.get_signing_key_from_jwt(token)
        claims = jwt.decode(
            token,
            key,
            algorithms=[ALGORITHM],
            audience=AUDIENCE,
            issuer=settings.auth_url,
            leeway=CLOCK_DIFFERENCE_SECONDS,
            options={"require": ["exp", "iss", "aud", "sub"]},
        )
    # The order matters: PyJWTError, the last one, would catch the others too.
    except jwt.ExpiredSignatureError:
        raise Refusal(Reason.SIGN_IN_EXPIRED)
    # The keys could not be downloaded, or what came back was not a list of keys.
    except (jwt.PyJWKClientConnectionError, jwt.PyJWKSetError, ValueError) as error:
        logger.warning("Could not get Supabase's public keys: %s", error)
        raise Refusal(Reason.SIGN_IN_CHECK_UNAVAILABLE)
    except jwt.PyJWTError:
        raise Refusal(Reason.SIGN_IN_INVALID)

    return Person(id=claims["sub"])


# An address that asks for a `SignedIn` only runs when someone is.
SignedIn = Annotated[Person, Depends(get_signed_in_person)]
