"""SONORA AI — FastAPI Application Entrypoint (Loopback-Only)."""

from __future__ import annotations

import sys
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

# Ensure backend/ is on sys.path when launched from repo root or backend/
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.api.routes import router as api_router
from app.core.config import API_HOST, API_PORT, SESSION_TOKEN, ensure_directories
from app.database.db import init_db


@asynccontextmanager
async def lifespan(_app: FastAPI):
    ensure_directories()
    init_db()
    yield


app = FastAPI(
    title="SONORA AI Backend",
    version="0.5.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5173",
        "http://localhost:5173",
        "null",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def verify_local_token(request: Request, call_next):
    if SESSION_TOKEN and request.url.path.startswith("/api/"):
        if request.headers.get("X-Sonora-Token") != SESSION_TOKEN:
            return JSONResponse(status_code=401, content={"detail": "Invalid session token."})
    return await call_next(request)


app.include_router(api_router)

if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app.main:app", host=API_HOST, port=API_PORT, reload=False)
