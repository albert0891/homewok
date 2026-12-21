"""Every reason the server has for saying no.

The app reads the reason and turns it into words for the person, so a reason
never changes its spelling.
"""

from enum import StrEnum

from fastapi import HTTPException


class Reason(StrEnum):
    NOT_SIGNED_IN = "not_signed_in"
    SIGN_IN_EXPIRED = "sign_in_expired"
    SIGN_IN_INVALID = "sign_in_invalid"
    SIGN_IN_CHECK_UNAVAILABLE = "sign_in_check_unavailable"
    TEXT_TOO_LONG = "text_too_long"
    DAILY_LIMIT_REACHED = "daily_limit_reached"


STATUS_CODES = {
    Reason.NOT_SIGNED_IN: 401,
    Reason.SIGN_IN_EXPIRED: 401,
    Reason.SIGN_IN_INVALID: 401,
    Reason.SIGN_IN_CHECK_UNAVAILABLE: 503,
    Reason.TEXT_TOO_LONG: 413,
    Reason.DAILY_LIMIT_REACHED: 429,
}


class Refusal(HTTPException):
    """Raise it anywhere in a request, and the answer is `{"detail": reason}`."""

    def __init__(self, reason: Reason):
        super().__init__(status_code=STATUS_CODES[reason], detail=reason)
