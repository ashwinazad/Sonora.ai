"""Phase 6 — Model Catalog, Presets, and Stem Cache Reuse Tests."""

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


def test_models_catalog():
    res = client.get("/api/v1/models")
    assert res.status_code == 200
    models = res.json()
    ids = {m["id"] for m in models}
    assert {"htdemucs", "htdemucs_ft", "htdemucs_6s"}.issubset(ids)
    six_stem = next(m for m in models if m["id"] == "htdemucs_6s")
    assert six_stem["supports_6stem"] is True
    assert "guitar" in six_stem["stems"]
    assert "piano" in six_stem["stems"]


def test_stem_cache_reuse():
    sample_wav = BACKEND_DIR.parent / "storage" / "cache" / "test_mix.wav"
    assert sample_wav.exists()

    with sample_wav.open("rb") as f:
        imp_res = client.post(
            "/api/v1/import",
            files={"file": ("test_mix.wav", f, "audio/wav")},
        )
    assert imp_res.status_code == 200
    file_id = imp_res.json()["file_id"]

    payload = {
        "file_id": file_id,
        "mode": "2stem",
        "model_name": "htdemucs",
        "quality_preset": "fast",
        "device": "auto",
        "segment_sec": 7,
        "force_rerun": False,
    }

    first = client.post("/api/v1/jobs/separate", json=payload)
    assert first.status_code == 200
    job_id = first.json()["job_id"]

    deadline = time.time() + 90
    while time.time() < deadline:
        poll = client.get(f"/api/v1/jobs/{job_id}").json()
        if poll["status"] in ("completed", "failed", "cancelled"):
            assert poll["status"] == "completed", poll
            break
        time.sleep(0.4)

    # Second identical request should hit local stem cache immediately
    second = client.post("/api/v1/jobs/separate", json=payload)
    assert second.status_code == 200
    second_data = second.json()
    assert second_data["status"] == "completed"
    assert second_data["reused_cache"] is True
    assert second_data["device_used"] == "cache"
    assert len(second_data["outputs"]) == 2
