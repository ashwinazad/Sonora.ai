"""SONORA AI — Backend Configuration (Loopback-only, local paths)."""

from __future__ import annotations

import os
import shutil
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent.parent
STORAGE_ROOT = Path(os.environ.get("SONORA_STORAGE_DIR", PROJECT_ROOT / "storage"))
IMPORTS_DIR = STORAGE_ROOT / "imports"
STEMS_DIR = STORAGE_ROOT / "stems"
CACHE_DIR = STORAGE_ROOT / "cache"
MODELS_DIR = Path(os.environ.get("SONORA_MODELS_DIR", PROJECT_ROOT / "models"))

API_HOST = "127.0.0.1"
API_PORT = int(os.environ.get("SONORA_API_PORT", "8000"))
SESSION_TOKEN = os.environ.get("SONORA_SESSION_TOKEN", "")

SUPPORTED_EXTENSIONS = {
    ".mp3",
    ".wav",
    ".flac",
    ".m4a",
    ".aac",
    ".ogg",
    ".opus",
    ".webm",
    ".mp4",
    ".mkv",
    ".mov",
}


def ensure_directories() -> None:
    for d in (IMPORTS_DIR, STEMS_DIR, CACHE_DIR, MODELS_DIR):
        d.mkdir(parents=True, exist_ok=True)


def find_binary(name: str) -> str:
    """Locate ffmpeg or ffprobe in backend/bin or system PATH."""
    exe_name = f"{name}.exe" if os.name == "nt" else name
    local_bin = PROJECT_ROOT / "backend" / "bin" / exe_name
    if local_bin.exists():
        return str(local_bin)
    on_path = shutil.which(name)
    if on_path:
        return on_path
    raise FileNotFoundError(f"{name} executable not found in backend/bin or PATH.")
