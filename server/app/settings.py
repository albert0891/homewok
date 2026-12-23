"""The settings the server reads from `server/.env.local`.

An environment variable with the same name wins over the file, which is how the
settings will arrive once the server is not on the Mac.
"""

from functools import lru_cache
from pathlib import Path

from pydantic import HttpUrl, PositiveInt, SecretStr, ValidationError
from pydantic_settings import BaseSettings, SettingsConfigDict

ENV_FILE = Path(__file__).parent.parent / ".env.local"


class Settings(BaseSettings):
    # Each field is the setting of the same name in capitals: SUPABASE_URL.
    model_config = SettingsConfigDict(
        # `SUPABASE_URL=` with nothing after it counts as missing.
        env_ignore_empty=True,
        # The file may hold settings this version does not use.
        extra="ignore",
    )

    supabase_url: HttpUrl
    # SecretStr prints as ********** everywhere, logs and error messages included.
    gemini_api_key: SecretStr
    # A setting, so trying another model needs no change in the code.
    gemini_model: str = "gemini-3.5-flash-lite"
    ai_calls_per_day: PositiveInt = 200

    @property
    def auth_url(self) -> str:
        """The address of the project's sign-in service."""
        return f"{str(self.supabase_url).rstrip('/')}/auth/v1"


class SettingsError(Exception):
    """The server cannot start. The message names every setting to fix."""


def load_settings(env_file: Path = ENV_FILE) -> Settings:
    try:
        return Settings(_env_file=env_file)
    except ValidationError as error:
        message = "\n".join(
            [
                "The AI server cannot start because server/.env.local is not ready:",
                *[_describe(problem) for problem in error.errors()],
                "Fill it in (see docs/setup.md), then start the server again.",
            ]
        )
        # `from None` leaves Pydantic's own error out of the terminal. That one
        # prints the values it was given, and this file holds the Gemini key.
        raise SettingsError(message) from None


def _describe(problem) -> str:
    name = str(problem["loc"][0]).upper()
    if problem["type"] == "missing":
        return f"- {name} is missing"
    return f"- {name} is wrong: {problem['msg']}"


@lru_cache
def get_settings() -> Settings:
    """The settings, read once. Tests put their own in its place."""
    return load_settings()
