"""Phase 11 — Advanced AI Tools Tests (Denoise, Audio-to-MIDI, Batch Queue)."""

from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app  # noqa: E402

client = TestClient(app)


def test_enhance_and_audio_to_midi():
    sample_wav = BACKEND_DIR.parent / "storage" / "cache" / "test_mix.wav"
    assert sample_wav.exists()

    with sample_wav.open("rb") as f:
        imp_res = client.post(
            "/api/v1/import",
            files={"file": ("test_mix.wav", f, "audio/wav")},
        )
    assert imp_res.status_code == 200
    file_id = imp_res.json()["file_id"]

    # 1. Noise removal + vocal enhancement
    enh_res = client.post(
        "/api/v1/tools/enhance",
        json={"file_id": file_id, "denoise_strength": 0.6, "vocal_enhance": True},
    )
    assert enh_res.status_code == 200, enh_res.text
    enh_data = enh_res.json()
    assert enh_data["duration_sec"] == 10.0
    assert client.get(enh_data["stream_url"]).status_code == 200

    # 2. Audio-to-MIDI
    midi_res = client.post(
        "/api/v1/tools/audio-to-midi",
        json={"file_id": file_id},
    )
    assert midi_res.status_code == 200, midi_res.text
    midi_data = midi_res.json()
    assert midi_data["note_count"] > 0
    dl = client.get(midi_data["download_url"])
    assert dl.status_code == 200
    assert dl.content.startswith(b"MThd")
