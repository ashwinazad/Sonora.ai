"""Phase 13 — Export Engine Tests (WAV, MP3, FLAC, Custom Mixdown)."""

from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app  # noqa: E402

client = TestClient(app)


def test_export_wav_mp3_flac():
    sample_wav = BACKEND_DIR.parent / "storage" / "cache" / "test_mix.wav"
    assert sample_wav.exists()

    with sample_wav.open("rb") as f:
        imp_res = client.post(
            "/api/v1/import",
            files={"file": ("test_mix.wav", f, "audio/wav")},
        )
    assert imp_res.status_code == 200
    file_id = imp_res.json()["file_id"]

    for fmt in ("wav", "mp3", "flac"):
        res = client.post(
            "/api/v1/export",
            json={
                "file_id": file_id,
                "filename_base": f"test_export_{fmt}",
                "format": fmt,
                "mp3_bitrate": "192k",
            },
        )
        assert res.status_code == 200, res.text
        data = res.json()
        assert data["format"] == fmt
        assert data["size_kb"] > 10
        dl = client.get(data["download_url"])
        assert dl.status_code == 200
        assert len(dl.content) > 1000
