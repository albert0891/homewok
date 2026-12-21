from fastapi import FastAPI

app = FastAPI(title="Homewok AI server")


@app.get("/health")
def health() -> dict[str, str]:
    """Say that the server is running."""
    return {"status": "ok"}
