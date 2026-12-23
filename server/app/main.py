from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.ai_gate import AiGate
from app.gemini import GeminiClient
from app.logs import show_logs
from app.settings import get_settings
from app.sign_in import Person, SignedIn
from app.typed_list import FoodsFound, TypedList, read_typed_list


@asynccontextmanager
async def check_settings_first(_app: FastAPI):
    """Runs once, when the server starts. A missing setting stops it here."""
    get_settings()
    show_logs()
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


@app.post("/read-list")
def read_list(request: TypedList, gate: AiGate, gemini: GeminiClient) -> FoodsFound:
    """Turn a typed list into rows to confirm, with one Gemini call."""
    gate.allow(request.text)
    return read_typed_list(request, gemini)
