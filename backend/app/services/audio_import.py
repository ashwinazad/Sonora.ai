"""SONORA AI — Local Audio/Video Import & FFprobe Metadata Service."""

from __future__ import annotations

import hashlib
import json
import subprocess
import uuid
from pathlib import Path

from fastapi import UploadFile

from app.core.config import IMPORTS_DIR, SUPPORTED_EXTENSIONS, ensure_directories, find_binary
from app.schemas.api import ImportedFileResponse

REGISTRY_FILE = IMPORTS_DIR / "registry.json"
VIDEO_EXTENSIONS = {".mp4", ".mkv", ".mov", ".webm"}


def _load_registry() -> dict[str, dict]:
    ensure_directories()
    if REGISTRY_FILE.exists():
        try:
            return json.loads(REGISTRY_FILE.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}


def _save_registry(reg: dict[str, dict]) -> None:
    ensure_directories()
    REGISTRY_FILE.write_text(json.dumps(reg, indent=2), encoding="utf-8")


def get_imported_file(file_id: str) -> dict | None:
    reg = _load_registry()
    return reg.get(file_id)


def list_imported_files() -> list[dict]:
    reg = _load_registry()
    return list(reg.values())


def probe_media(path: Path) -> tuple[float, int, int]:
    """Return (duration_sec, sample_rate, channels) using ffprobe."""
    ffprobe = find_binary("ffprobe")
    cmd = [
        ffprobe,
        "-v",
        "error",
        "-select_streams",
        "a:0",
        "-show_entries",
        "stream=sample_rate,channels:format=duration",
        "-of",
        "json",
        str(path),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if proc.returncode != 0:
        raise ValueError(f"FFprobe could not read audio stream: {proc.stderr.strip()}")
    data = json.loads(proc.stdout)
    streams = data.get("streams") or []
    if not streams:
        raise ValueError("No audio stream found in the uploaded file.")
    stream = streams[0]
    fmt = data.get("format") or {}
    duration = float(fmt.get("duration") or 0.0)
    sample_rate = int(stream.get("sample_rate") or 44100)
    channels = int(stream.get("channels") or 2)
    return round(duration, 3), sample_rate, channels


async def save_uploaded_media(file: UploadFile) -> ImportedFileResponse:
    """Validate, hash, store locally, extract audio if video, and return metadata."""
    ensure_directories()
    original_name = Path(file.filename or "untitled.wav").name
    ext = Path(original_name).suffix.lower()
    if ext not in SUPPORTED_EXTENSIONS:
        raise ValueError(
            f"Unsupported format '{ext}'. Supported: {', '.join(sorted(SUPPORTED_EXTENSIONS))}"
        )

    content = await file.read()
    if not content:
        raise ValueError("Uploaded file is empty (0 bytes).")

    sha256 = hashlib.sha256(content).hexdigest()
    reg = _load_registry()
    for existing in reg.values():
        if existing.get("sha256") == sha256 and Path(existing["stored_path"]).exists():
            return ImportedFileResponse(
                file_id=existing["file_id"],
                original_filename=existing["original_filename"],
                stored_filename=existing["stored_filename"],
                format=existing["format"],
                duration_sec=existing["duration_sec"],
                sample_rate=existing["sample_rate"],
                channels=existing["channels"],
                file_size_bytes=existing["file_size_bytes"],
                sha256=sha256,
                duplicate=True,
                stream_url=f"/api/v1/audio/{existing['file_id']}/stream",
            )

    file_id = str(uuid.uuid4())
    raw_path = IMPORTS_DIR / f"{file_id}{ext}"
    raw_path.write_bytes(content)

    stored_path = raw_path
    stored_ext = ext
    if ext in VIDEO_EXTENSIONS:
        # Extract audio track to WAV for consistent playback & AI separation
        ffmpeg = find_binary("ffmpeg")
        wav_path = IMPORTS_DIR / f"{file_id}.wav"
        proc = subprocess.run(
            [ffmpeg, "-y", "-i", str(raw_path), "-vn", "-acodec", "pcm_s16le", str(wav_path)],
            capture_output=True,
            text=True,
            check=False,
        )
        raw_path.unlink(missing_ok=True)
        if proc.returncode != 0:
            wav_path.unlink(missing_ok=True)
            raise ValueError(f"Failed to extract audio from video: {proc.stderr.strip()}")
        stored_path = wav_path
        stored_ext = ".wav"

    try:
        duration_sec, sample_rate, channels = probe_media(stored_path)
    except Exception:
        stored_path.unlink(missing_ok=True)
        raise

    record = {
        "file_id": file_id,
        "original_filename": original_name,
        "stored_filename": stored_path.name,
        "stored_path": str(stored_path),
        "format": stored_ext.lstrip(".").upper(),
        "duration_sec": duration_sec,
        "sample_rate": sample_rate,
        "channels": channels,
        "file_size_bytes": stored_path.stat().st_size,
        "sha256": sha256,
    }
    reg[file_id] = record
    _save_registry(reg)

    return ImportedFileResponse(
        file_id=file_id,
        original_filename=original_name,
        stored_filename=stored_path.name,
        format=record["format"],
        duration_sec=duration_sec,
        sample_rate=sample_rate,
        channels=channels,
        file_size_bytes=record["file_size_bytes"],
        sha256=sha256,
        duplicate=False,
        stream_url=f"/api/v1/audio/{file_id}/stream",
    )
