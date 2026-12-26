"""Serve the BD1 frontend and existing FastAPI API on one HTTP origin.

This ASGI wrapper is intended for container-based previews.
It does not create accounts, initialize databases, or seed data.
"""

import os
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from backend.main import app as api_app
from backend.demo_routes import router as demo_router


STATIC_ROOT = Path(
    os.getenv("BD1_STATIC_DIR", "/app/frontend/dist")
).resolve()

app = FastAPI(
    title="BD1 Demo Gateway",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)

api_app.include_router(demo_router)
app.mount("/api", api_app)


@app.get("/health", include_in_schema=False)
def health():
    return {"status": "ok"}


# Mounted last, so API requests always reach the protected API.
if not (STATIC_ROOT / "index.html").is_file():
    raise RuntimeError(f"Frontend build missing: {STATIC_ROOT / 'index.html'}")

app.mount(
    "/assets",
    StaticFiles(directory=str(STATIC_ROOT / "assets"), check_dir=True),
    name="assets",
)


@app.get("/{path:path}", include_in_schema=False)
def frontend(path: str):
    # Do not turn missing API paths into the web app.
    if path == "api" or path.startswith("api/"):
        raise HTTPException(status_code=404, detail="Not found")

    candidate = (STATIC_ROOT / path).resolve()

    # Reject directory traversal, including encoded components.
    if candidate.is_relative_to(STATIC_ROOT) and candidate.is_file():
        return FileResponse(candidate)

    # React client-side navigation fallback.
    return FileResponse(STATIC_ROOT / "index.html")
