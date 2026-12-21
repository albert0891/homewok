from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.settings import get_settings
from app.sign_in import Person, SignedIn


@asynccontextmanager
async def check_settings_first(_app: FastAPI):
    """Runs once, when the server starts. A missing setting stops it here."""
    get_settings()
    yield


app = FastAPI(title="Homewok AI server", lifespan=check_settings_first)


@app.get("/health")
def health() -> dict[str, str]:
    """Say that the server is running."""
    return {"status": "ok"}


@app.get("/me")
def me(person: SignedIn) -> Person:
    """Say who is signed in. It is here to try the sign-in check on."""
    return person
