"""Phase 5 — FastAPI Integration Tests (Health, Import, Real Separation Job)."""

from __future__ import annotations

import os
import sys
import time
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

os.environ.setdefault("HF_HUB_OFFLINE", "1")

from app.main import app  # noqa: E402

client = TestClient(app)


def test_health_endpoint():
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["ffmpeg_available"] is True
    assert "torch_version" in data


def test_import_and_real_separation():
    sample_wav = BACKEND_DIR.parent / "storage" / "cache" / "test_mix.wav"
    assert sample_wav.exists(), "storage/cache/test_mix.wav must exist from Phase 2"

    with sample_wav.open("rb") as f:
        imp_res = client.post(
            "/api/v1/import",
            files={"file": ("test_mix.wav", f, "audio/wav")},
        )
    assert imp_res.status_code == 200, imp_res.text
    imp_data = imp_res.json()
    file_id = imp_data["file_id"]
    assert imp_data["sample_rate"] == 44100
    assert imp_data["channels"] == 2
    assert imp_data["duration_sec"] == 10.0

    # Queue real 2-stem separation
    job_res = client.post(
        "/api/v1/jobs/separate",
        json={
            "file_id": file_id,
            "mode": "2stem",
            "model_name": "htdemucs",
            "device": "auto",
            "segment_sec": 7,
        },
    )
    assert job_res.status_code == 200, job_res.text
    job_id = job_res.json()["job_id"]

    # Poll until completed (max 90s)
    deadline = time.time() + 90
    final_job = None
    while time.time() < deadline:
        poll = client.get(f"/api/v1/jobs/{job_id}")
        assert poll.status_code == 200
        final_job = poll.json()
        if final_job["status"] in ("completed", "failed", "cancelled"):
            break
        time.sleep(0.5)

    assert final_job is not None
    assert final_job["status"] == "completed", final_job
    assert final_job["progress"] == 100.0
    assert len(final_job["outputs"]) == 2

    # Verify stem WAV stream
    stem_url = final_job["outputs"][0]["stream_url"]
    stem_res = client.get(stem_url)
    assert stem_res.status_code == 200
    assert len(stem_res.content) > 1000
