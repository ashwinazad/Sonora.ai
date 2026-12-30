"""
SONORA AI — Phase 12 SQLite Project Persistence & Storage Management

Stores project metadata, mixer configurations, non-destructive edits,
and stem references in a local SQLite database (storage/sonora.db).
"""

from __future__ import annotations

import json
import shutil
import sqlite3
import uuid
import zipfile
from datetime import datetime, timezone
from pathlib import Path

from app.core.config import CACHE_DIR, IMPORTS_DIR, STEMS_DIR, STORAGE_ROOT, ensure_directories

DB_PATH = STORAGE_ROOT / "sonora.db"
PROJECTS_DIR = STORAGE_ROOT / "projects"
BACKUPS_DIR = STORAGE_ROOT / "backups"


def _connect() -> sqlite3.Connection:
    ensure_directories()
    PROJECTS_DIR.mkdir(parents=True, exist_ok=True)
    BACKUPS_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with _connect() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS projects (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                source_file_id TEXT NOT NULL,
                duration_sec REAL DEFAULT 0.0,
                bpm_estimated REAL,
                bpm_verified REAL,
                key_estimated TEXT,
                key_verified TEXT,
                mixer_state_json TEXT DEFAULT '[]',
                edits_state_json TEXT DEFAULT '{}',
                stems_json TEXT DEFAULT '[]',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                last_opened_at TEXT NOT NULL
            )
            """
        )
        conn.commit()


def _row_to_dict(row: sqlite3.Row) -> dict:
    return {
        "id": row["id"],
        "name": row["name"],
        "source_file_id": row["source_file_id"],
        "duration_sec": row["duration_sec"],
        "bpm_estimated": row["bpm_estimated"],
        "bpm_verified": row["bpm_verified"],
        "key_estimated": row["key_estimated"],
        "key_verified": row["key_verified"],
        "mixer_state": json.loads(row["mixer_state_json"] or "[]"),
        "edits_state": json.loads(row["edits_state_json"] or "{}"),
        "stems": json.loads(row["stems_json"] or "[]"),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
        "last_opened_at": row["last_opened_at"],
    }


def create_project(
    name: str,
    source_file_id: str,
    duration_sec: float = 0.0,
    mixer_state: list | None = None,
    edits_state: dict | None = None,
    stems: list | None = None,
) -> dict:
    init_db()
    pid = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    with _connect() as conn:
        conn.execute(
            """
            INSERT INTO projects (
                id, name, source_file_id, duration_sec,
                mixer_state_json, edits_state_json, stems_json,
                created_at, updated_at, last_opened_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                pid,
                name,
                source_file_id,
                duration_sec,
                json.dumps(mixer_state or []),
                json.dumps(edits_state or {}),
                json.dumps(stems or []),
                now,
                now,
                now,
            ),
        )
        conn.commit()
    return get_project(pid)  # type: ignore[return-value]


def list_projects(search: str = "", sort: str = "recent") -> list[dict]:
    init_db()
    order_clause = (
        "name COLLATE NOCASE ASC" if sort == "name" else "updated_at DESC"
    )
    query = f"SELECT * FROM projects"
    params: list = []
    if search.strip():
        query += " WHERE name LIKE ?"
        params.append(f"%{search.strip()}%")
    query += f" ORDER BY {order_clause}"

    with _connect() as conn:
        rows = conn.execute(query, params).fetchall()
    return [_row_to_dict(r) for r in rows]


def get_project(project_id: str) -> dict | None:
    init_db()
    with _connect() as conn:
        row = conn.execute(
            "SELECT * FROM projects WHERE id = ?", (project_id,)
        ).fetchone()
    return _row_to_dict(row) if row else None


def update_project(project_id: str, updates: dict) -> dict | None:
    init_db()
    existing = get_project(project_id)
    if not existing:
        return None

    now = datetime.now(timezone.utc).isoformat()
    fields: list[str] = ["updated_at = ?"]
    values: list = [now]

    mapping = {
        "name": ("name", lambda v: v),
        "bpm_estimated": ("bpm_estimated", lambda v: v),
        "bpm_verified": ("bpm_verified", lambda v: v),
        "key_estimated": ("key_estimated", lambda v: v),
        "key_verified": ("key_verified", lambda v: v),
        "mixer_state": ("mixer_state_json", json.dumps),
        "edits_state": ("edits_state_json", json.dumps),
        "stems": ("stems_json", json.dumps),
        "last_opened_at": ("last_opened_at", lambda v: v),
    }

    for key, (col, transform) in mapping.items():
        if key in updates and updates[key] is not None:
            fields.append(f"{col} = ?")
            values.append(transform(updates[key]))

    values.append(project_id)
    with _connect() as conn:
        conn.execute(
            f"UPDATE projects SET {', '.join(fields)} WHERE id = ?",
            values,
        )
        conn.commit()
    return get_project(project_id)


def delete_project(project_id: str) -> bool:
    init_db()
    with _connect() as conn:
        cur = conn.execute("DELETE FROM projects WHERE id = ?", (project_id,))
        conn.commit()
        return cur.rowcount > 0


def create_project_backup(project_id: str) -> Path | None:
    project = get_project(project_id)
    if not project:
        return None
    BACKUPS_DIR.mkdir(parents=True, exist_ok=True)
    safe_name = "".join(c if c.isalnum() or c in "-_" else "_" for c in project["name"])
    zip_path = BACKUPS_DIR / f"{safe_name}_{project_id[:8]}.zip"
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("project.json", json.dumps(project, indent=2))
    return zip_path


def _dir_size_bytes(path: Path) -> int:
    if not path.exists():
        return 0
    return sum(p.stat().st_size for p in path.rglob("*") if p.is_file())


def get_storage_stats() -> dict:
    ensure_directories()
    imports_mb = round(_dir_size_bytes(IMPORTS_DIR) / (1024**2), 2)
    stems_mb = round(_dir_size_bytes(STEMS_DIR) / (1024**2), 2)
    cache_mb = round(_dir_size_bytes(CACHE_DIR) / (1024**2), 2)
    backups_mb = round(_dir_size_bytes(BACKUPS_DIR) / (1024**2), 2)
    return {
        "imports_mb": imports_mb,
        "stems_mb": stems_mb,
        "cache_mb": cache_mb,
        "backups_mb": backups_mb,
        "total_mb": round(imports_mb + stems_mb + cache_mb + backups_mb, 2),
    }


def cleanup_temp_cache() -> dict:
    """Remove temporary rendered/enhanced/midi cache files while keeping user imports & stems."""
    removed_files = 0
    freed_bytes = 0
    for sub in ("rendered", "enhanced", "midi"):
        target = CACHE_DIR / sub
        if target.exists():
            for p in target.rglob("*"):
                if p.is_file():
                    freed_bytes += p.stat().st_size
                    removed_files += 1
            shutil.rmtree(target, ignore_errors=True)
    return {
        "removed_files": removed_files,
        "freed_mb": round(freed_bytes / (1024**2), 2),
    }
