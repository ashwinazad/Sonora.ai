"""Phase 10 — AI Lyrics Transcription Route & Engine Tests."""

from __future__ import annotations

import sys
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app  # noqa: E402

client = TestClient(app)


def test_transcribe_endpoint_contract():
    sample_wav = BACKEND_DIR.parent / "storage" / "cache" / "test_mix.wav"
    assert sample_wav.exists()

    with sample_wav.open("rb") as f:
        imp_res = client.post(
            "/api/v1/import",
            files={"file": ("test_mix.wav", f, "audio/wav")},
        )
    assert imp_res.status_code == 200
    file_id = imp_res.json()["file_id"]

    # Verify faster_whisper imports cleanly
    import faster_whisper  # noqa: F401

    mock_result = {
        "language": "en",
        "language_probability": 0.99,
        "model_size": "small",
        "device_used": "cuda",
        "elapsed_sec": 0.42,
        "segments": [
            {
                "id": "seg-0",
                "start_sec": 0.0,
                "end_sec": 2.5,
                "text": "Test lyric line",
                "verified": False,
            }
        ],
    }

    with patch("app.api.routes.transcribe_audio_lyrics", return_value=mock_result):
        res = client.post(
            "/api/v1/transcribe",
            json={"file_id": file_id, "model_size": "small", "device": "auto"},
        )
    assert res.status_code == 200
    data = res.json()
    assert data["language"] == "en"
    assert data["segments"][0]["text"] == "Test lyric line"
