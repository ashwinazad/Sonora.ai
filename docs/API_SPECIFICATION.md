# API Specification (Draft) — SONORA AI

All endpoints are served locally by FastAPI on `http://127.0.0.1:<port>/api/v1` and require the `X-Sonora-Token` header in packaged mode.

## 1. System & Health
- `GET /health` — Backend status, GPU availability, VRAM free/total, FFmpeg status.
- `GET /settings` / `PUT /settings` — Read/update local preferences (device mode, chunk size, storage paths).

## 2. Projects & Library
- `GET /projects` — List projects (search, sort, recent).
- `POST /projects` — Create project from imported audio/video file.
- `GET /projects/{id}` — Full project metadata, stems, mixer state, edits, chords, lyrics.
- `PATCH /projects/{id}` — Rename, update mixer state, or save non-destructive edits.
- `DELETE /projects/{id}` — Delete project and optionally its generated files.
- `POST /projects/{id}/backup` — Create local backup archive.

## 3. Audio Import & Waveforms
- `POST /import` — Validate and import audio/video file (extracts audio if video, detects duplicate hash).
- `GET /audio/{file_id}/stream` — Range-supported audio streaming for Web Audio / WaveSurfer.
- `GET /audio/{file_id}/peaks` — Precomputed JSON waveform peaks.

## 4. AI Jobs & Processing
- `POST /jobs/separate` — Queue stem separation (`mode`: 2/4/6-stem, `model`, `quality`, `device`).
- `POST /jobs/analyze` — Queue BPM, beat grid, key, and chord detection.
- `POST /jobs/transcribe` — Queue Faster-Whisper lyrics transcription.
- `POST /jobs/enhance` — Queue noise removal, vocal enhancement, or audio-to-MIDI.
- `GET /jobs/{job_id}` — Job status, progress percentage, ETA, and error details.
- `POST /jobs/{job_id}/cancel` — Request cooperative cancellation.
- `WS /ws/jobs` — Real-time progress stream for active jobs.

## 5. Export
- `POST /export` — Render custom mix, individual/selected stems, or edited audio to WAV/MP3/FLAC.
- `POST /export/batch` — Queue batch export across multiple projects/stems.
