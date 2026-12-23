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
    # Gemini took longer than the server waits.
    AI_TOO_SLOW = "ai_too_slow"
    # Gemini is busy or out of quota. Trying again later may work.
    AI_BUSY = "ai_busy"
    # Gemini cannot be reached, or refuses the server (a wrong key, say).
    AI_UNAVAILABLE = "ai_unavailable"
    # Gemini answered, but not in the shape asked for, or with a rule broken.
    AI_ANSWER_UNREADABLE = "ai_answer_unreadable"
    # The text was read, and no food was in it.
    NO_FOOD_FOUND = "no_food_found"
    # The dinner agent used all its rounds without a dinner that passes the checks.
    AGENT_OUT_OF_ROUNDS = "agent_out_of_rounds"
    # Every dinner the agent suggested failed a check, such as a food to avoid.
    NO_DINNER_FOUND = "no_dinner_found"


STATUS_CODES = {
    Reason.NOT_SIGNED_IN: 401,
    Reason.SIGN_IN_EXPIRED: 401,
    Reason.SIGN_IN_INVALID: 401,
    Reason.SIGN_IN_CHECK_UNAVAILABLE: 503,
    Reason.TEXT_TOO_LONG: 413,
    Reason.DAILY_LIMIT_REACHED: 429,
    Reason.AI_TOO_SLOW: 504,
    Reason.AI_BUSY: 503,
    Reason.AI_UNAVAILABLE: 502,
    Reason.AI_ANSWER_UNREADABLE: 502,
    Reason.NO_FOOD_FOUND: 422,
    Reason.AGENT_OUT_OF_ROUNDS: 502,
    Reason.NO_DINNER_FOUND: 422,
}


class Refusal(HTTPException):
    """Raise it anywhere in a request, and the answer is `{"detail": reason}`."""

    def __init__(self, reason: Reason):
        super().__init__(status_code=STATUS_CODES[reason], detail=reason)
