"""The checks every AI request passes before anything is sent to Gemini.

In this order: a valid sign-in, text that is not too long, and a day's limit that is
not used up. An AI address asks for an `AiGate` and calls `allow` first:

    @app.post("/some-ai-address")
    def some_ai_address(request: SomeRequest, gate: AiGate):
        gate.allow(request.text)
        ...  # only now, Gemini
"""

from collections.abc import Callable
from datetime import UTC, datetime
from functools import lru_cache
from threading import Lock
from typing import Annotated
from zoneinfo import ZoneInfo

from fastapi import Depends

from app.refusals import Reason, Refusal
from app.settings import get_settings
from app.sign_in import SignedIn

# About 40 to 50 foods in one list.
MAX_TEXT_LENGTH = 1000

# Google starts Gemini's day at midnight Pacific time, so ours starts then too.
GEMINI_TIME_ZONE = ZoneInfo("America/Los_Angeles")


def now_in_utc() -> datetime:
    return datetime.now(UTC)


class DailyLimit:
    """Counts the day's AI calls, for the whole server together.

    The count is only in memory, so a restart sets it back to zero.
    """

    def __init__(self, calls_per_day: int, now: Callable[[], datetime] = now_in_utc):
        self._calls_per_day = calls_per_day
        self._now = now
        self._day = None
        self._used = 0
        # FastAPI answers several requests at once. Without the lock, two of them
        # could both take the day's last call.
        self._lock = Lock()

    def use_one(self) -> None:
        with self._lock:
            today = self._now().astimezone(GEMINI_TIME_ZONE).date()
            if today != self._day:
                self._day = today
                self._used = 0
            if self._used >= self._calls_per_day:
                raise Refusal(Reason.DAILY_LIMIT_REACHED)
            self._used += 1


@lru_cache
def get_daily_limit() -> DailyLimit:
    """The server's one count. Tests put their own in its place."""
    return DailyLimit(get_settings().ai_calls_per_day)


class Gate:
    # Asking for the person is the sign-in check: without one, no gate is made and
    # the address never runs.
    def __init__(
        self,
        person: SignedIn,
        daily_limit: Annotated[DailyLimit, Depends(get_daily_limit)],
    ):
        self.person = person
        self._daily_limit = daily_limit

    def allow(self, text: str) -> None:
        """Let the request through and count it, or refuse it with a reason."""
        if len(text) > MAX_TEXT_LENGTH:
            raise Refusal(Reason.TEXT_TOO_LONG)
        # Last, so that a refused request never uses up a call. One that Gemini then
        # fails still counts, because it used up one of Google's too.
        self._daily_limit.use_one()


AiGate = Annotated[Gate, Depends()]
