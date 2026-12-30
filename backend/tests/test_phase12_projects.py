"""Phase 12 — SQLite Project Management & Storage Cleanup Tests."""

from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app  # noqa: E402

client = TestClient(app)


def test_project_crud_backup_and_storage():
    # Create project
    create_res = client.post(
        "/api/v1/projects",
        json={
            "name": "Phase 12 Test Song",
            "source_file_id": "test-file-id",
            "duration_sec": 10.0,
            "mixer_state": [{"id": "vocals", "volume": 0.9, "muted": False}],
            "edits_state": {"pitchSemitones": 2, "tempoRate": 1.0},
        },
    )
    assert create_res.status_code == 200, create_res.text
    proj = create_res.json()
    pid = proj["id"]
    assert proj["name"] == "Phase 12 Test Song"

    # Search & list
    list_res = client.get("/api/v1/projects", params={"search": "Phase 12"})
    assert list_res.status_code == 200
    assert any(p["id"] == pid for p in list_res.json())

    # Rename / autosave update
    patch_res = client.patch(
        f"/api/v1/projects/{pid}",
        json={"name": "Phase 12 Renamed", "bpm_verified": 124.0},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["name"] == "Phase 12 Renamed"
    assert patch_res.json()["bpm_verified"] == 124.0

    # Local ZIP backup
    bak_res = client.post(f"/api/v1/projects/{pid}/backup")
    assert bak_res.status_code == 200
    assert bak_res.content[:2] == b"PK"

    # Storage stats & cleanup
    stats_res = client.get("/api/v1/storage/stats")
    assert stats_res.status_code == 200
    assert "total_mb" in stats_res.json()

    clean_res = client.post("/api/v1/storage/cleanup")
    assert clean_res.status_code == 200

    # Delete project
    del_res = client.delete(f"/api/v1/projects/{pid}")
    assert del_res.status_code == 200
    assert client.get(f"/api/v1/projects/{pid}").status_code == 404
