# Database Schema (Draft) — SONORA AI

Metadata is stored in a local **SQLite** database (`sonora.db`). Large binary audio files, stems, and waveform caches live on the filesystem and are referenced by relative path.

## Tables

### `projects`
- `id` (TEXT PK, UUID)
- `name` (TEXT NOT NULL)
- `source_file_id` (TEXT FK -> `media_files.id`)
- `duration_sec` (REAL)
- `bpm_estimated` (REAL)
- `bpm_verified` (REAL NULL)
- `key_estimated` (TEXT)
- `key_verified` (TEXT NULL)
- `mixer_state_json` (TEXT) — per-track volume, pan, mute, solo, colors
- `edits_state_json` (TEXT) — non-destructive pitch, tempo, trim, loop, FX chain
- `created_at` (TEXT ISO-8601)
- `updated_at` (TEXT ISO-8601)
- `last_opened_at` (TEXT ISO-8601)

### `media_files`
- `id` (TEXT PK, UUID)
- `original_filename` (TEXT)
- `file_hash_sha256` (TEXT UNIQUE) — duplicate import detection
- `relative_path` (TEXT NOT NULL)
- `format` (TEXT)
- `sample_rate` (INTEGER)
- `channels` (INTEGER)
- `file_size_bytes` (INTEGER)
- `created_at` (TEXT ISO-8601)

### `stems`
- `id` (TEXT PK, UUID)
- `project_id` (TEXT FK -> `projects.id` ON DELETE CASCADE)
- `stem_type` (TEXT) — `vocals`, `drums`, `bass`, `guitar`, `piano`, `other`, `instrumental`, `lead_vocals`, `backing_vocals`
- `model_name` (TEXT)
- `relative_path` (TEXT NOT NULL)
- `peaks_path` (TEXT)
- `created_at` (TEXT ISO-8601)

### `analysis_data`
- `project_id` (TEXT PK FK -> `projects.id` ON DELETE CASCADE)
- `beats_json` (TEXT) — beat timestamps + downbeats
- `chords_json` (TEXT) — timestamped chord segments
- `sections_json` (TEXT) — verse/chorus/bridge markers
- `lyrics_json` (TEXT) — timestamped lines/words + language + verified flag

### `jobs`
- `id` (TEXT PK, UUID)
- `project_id` (TEXT FK -> `projects.id`)
- `job_type` (TEXT) — `separate`, `analyze`, `transcribe`, `enhance`, `export`
- `model_name` (TEXT)
- `device_used` (TEXT) — `cuda` or `cpu`
- `status` (TEXT) — `queued`, `running`, `completed`, `failed`, `cancelled`
- `progress` (REAL)
- `duration_sec` (REAL) — observed processing time for ETA calibration
- `error_message` (TEXT NULL)
- `created_at` (TEXT ISO-8601)
