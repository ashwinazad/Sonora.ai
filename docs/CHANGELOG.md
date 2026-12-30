# Changelog — SONORA AI

All notable changes to this project will be documented in this file.

## [1.0.0] — 2026-12-30 (Phase 16 — Final Testing & Personal Release)

### Verified
- Executed full offline backend test suite (`HF_HUB_OFFLINE=1 pytest backend/tests -v`): **10 passed in 43.60s**.
- Fixed `verify_local_token` middleware in `backend/app/main.py` to return a clean `401 JSONResponse` when `X-Sonora-Token` is missing/invalid; verified `401` (no token) and `200` (valid token).
- Verified clean TypeScript + Vite production build (`frontend/dist/`) and standalone Windows executable (`desktop/release/win-unpacked/SONORA AI.exe`).

## [0.15.0] — 2026-12-30 (Phase 15 — Windows Desktop Packaging)

### Added
- Created Electron desktop shell (`desktop/src/main.js`, `desktop/src/preload.js`, `desktop/package.json`) with `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`.
- Implemented automatic FastAPI backend startup on a free `127.0.0.1` port with a per-session random `X-Sonora-Token`, `%APPDATA%/SONORA-AI/storage` user-data redirection, native audio file dialog IPC, and clean backend shutdown on exit.
- Packaged standalone Windows executable via `electron-builder --win dir` (`desktop/release/win-unpacked/SONORA AI.exe`).

## [0.14.0] — 2026-12-30 (Phase 14 — Performance Optimization)

### Added
- Added live system RAM and CUDA allocated VRAM telemetry to `GET /api/v1/health`.
- Created `scripts/benchmark_performance.py` and benchmarked 60s stereo separation on RTX 4050 (`5.58s` cold / `2.31s` warm, `684 MB` peak VRAM, `8.12 MB` post-unload VRAM) and 10s CPU fallback (`4.32s`).

## [0.13.0] — 2026-12-30 (Phase 13 — Export Engine)

### Added
- Built `backend/audio_engine/exporter.py` supporting custom multitrack mixdowns (volume, pan, mute, solo, master volume), non-destructive edit rendering, WAV/MP3/FLAC encoding, and batch stem `.zip` bundles.
- Added `POST /api/v1/export`, `POST /api/v1/export/batch-stems`, and `GET /api/v1/exports/{export_id}/{filename}`.
- Implemented `ExportPanel.tsx` in the Right Inspector (`Export` tab).
- Verified with `pytest backend/tests/test_phase13_export.py -v` (`1 passed`) and `npm.cmd run build`.

## [0.12.0] — 2026-12-30 (Phase 12 — Project Management)

### Added
- Built SQLite persistence (`backend/app/database/db.py`, `storage/sonora.db`) for projects, mixer state, non-destructive edits, stems, and verified BPM/key.
- Added `/api/v1/projects` CRUD + search/sort + `/backup` ZIP export, plus `/api/v1/storage/stats` and `/api/v1/storage/cleanup`.
- Updated `LibraryPage.tsx` and `DashboardPage.tsx` with project saving, resuming, renaming, deletion confirmation, local backups, and cache cleanup.
- Verified with `pytest backend/tests/test_phase12_projects.py -v` (`1 passed`) and `npm.cmd run build`.

## [0.11.0] — 2026-12-30 (Phase 11 — Advanced AI Features)

### Added
- Built `backend/ai_engine/enhancement/denoise.py` (`POST /api/v1/tools/enhance`) for STFT spectral noise removal and vocal clarity enhancement.
- Built `backend/ai_engine/analysis/audio_to_midi.py` (`POST /api/v1/tools/audio-to-midi`) for YIN pitch-tracked `.mid` export.
- Added `POST /api/v1/jobs/batch-separate` to queue multiple tracks sequentially through `AIJobManager`.
- Implemented `AIToolsPage.tsx` and verified with `pytest backend/tests/test_phase11_tools.py -v` and `npm.cmd run build`.

## [0.10.0] — 2026-12-30 (Phase 10 — AI Lyrics)

### Added
- Installed `faster-whisper==1.1.0` in `backend/.venv`.
- Built `backend/ai_engine/transcription/lyrics_engine.py` and `POST /api/v1/transcribe` with CUDA/CPU fallback, VAD filtering, language detection, and VRAM cleanup.
- Implemented `LyricsPanel.tsx` and `lyricsExport.ts` with synced auto-scrolling, inline manual lyric editing, search filtering, and `.srt` / `.lrc` / `.txt` export.
- Verified with `pytest backend/tests/test_phase10_lyrics.py -v` and `npm.cmd run build`.

## [0.9.0] — 2026-12-30 (Phase 9 — Music Intelligence)

### Added
- Installed `librosa==0.10.2.post1` in `backend/.venv`.
- Built `backend/ai_engine/analysis/music_intel.py` and `POST /api/v1/analyze` for BPM, beat grid, musical key, chord timeline, and structural section markers (marked `is_estimated: true`).
- Implemented Web Audio `SmartMetronome` (`frontend/src/audio/Metronome.ts`) with adjustable volume, beat-grid offset, and 4-beat count-in.
- Implemented `chords.ts` transposition and `IntelligencePage.tsx` with Estimated vs. Verified badges, clickable chord/section seek, practice A-B loops, and live `TransportBar` BPM/Key display.
- Verified with `pytest backend/tests/test_phase9_intelligence.py -v` and `npm.cmd run build`.

## [0.8.0] — 2026-12-30 (Phase 8 — Audio Editing)

### Added
- Built non-destructive offline DSP engine (`backend/audio_engine/dsp.py`) and `POST /api/v1/audio/render-edits` supporting independent pitch shifting, tempo stretching, trimming, fade in/out, 3-band EQ, echo, reverb, and peak normalization.
- Added real-time Web Audio FX chain (3-band EQ, Echo, Reverb, Tempo `playbackRate`, A-B looping, and Trim bounds) in `MultitrackEngine.ts`.
- Implemented `AudioEffectsRack.tsx` in the Right Inspector (`Effects` tab) with Undo/Redo (`Ctrl+Z` / `Ctrl+Y`), Reset to Original, and offline preview rendering.
- Verified with `pytest backend/tests/test_phase8_dsp.py -v` (`1 passed`) and `npm.cmd run build`.

## [0.7.0] — 2026-12-30 (Phase 7 — Multitrack Mixer)

### Added
- Built `MultitrackEngine` (`frontend/src/audio/MultitrackEngine.ts`) using a single shared Web Audio `AudioContext` master clock for sample-accurate synchronized stem playback, seeking, pausing, and looping.
- Implemented `MultitrackMixer.tsx` with per-stem volume, mute, solo, stereo panning, track colors, interactive stem waveforms with synchronized playhead, live peak meters, clipping indicators, and `"Reset Mixer"`.
- Added `"Open Stems in Studio Mixer"` button in `SeparationPage.tsx` and integrated multitrack mode into `StudioPage.tsx`.
- Verified clean TypeScript (`tsc -b`) and Vite production build.

## [0.6.0] — 2026-12-30 (Phase 6 — Advanced Stem Separation)

### Added
- Created `backend/ai_engine/model_manager.py` and `GET /api/v1/models` endpoint reporting local offline cache status for `htdemucs`, `htdemucs_ft`, and `htdemucs_6s`.
- Added 6-stem mode (`htdemucs_6s`), quality presets (`fast`, `balanced`, `high`), and deterministic stem caching (`storage/stems/cache_index.json`) with `force_rerun` override.
- Updated `SeparationPage.tsx` with model selector, cache status badges, quality presets, and instant cache-reuse feedback.
- Verified with `pytest backend/tests/test_phase6_separation.py -v` and `npm.cmd run build`.

## [0.5.0] — 2026-12-30 (Phase 5 — Backend Integration)

### Added
- Installed `fastapi==0.115.6`, `uvicorn[standard]==0.34.0`, `python-multipart==0.0.20`, `pydantic==2.10.4`, `httpx==0.28.1`, and `pytest==8.3.4` in `backend/.venv`.
- Built loopback-only FastAPI server (`backend/app/main.py`, `routes.py`, `config.py`, `schemas/api.py`) with `/health`, `/import` (FFprobe metadata + video audio extraction), `/audio/{id}/stream`, `/jobs/separate`, `/jobs`, `/jobs/{id}/cancel`, and `/stems/{job_id}/{stem}`.
- Implemented serialized `AIJobManager` worker queue (`backend/app/workers/job_queue.py`) enforcing 1 heavy AI job at a time with progress tracking, cooperative cancellation, and VRAM cleanup.
- Connected frontend (`services/api.ts`, `SeparationPage.tsx`, `HistoryPage.tsx`, `AudioDropzone.tsx`) to the FastAPI backend.
- Verified with `pytest` (`2 passed in 44.65s`, including real Demucs separation) and `npm.cmd run build`.

## [0.4.0] — 2026-12-30 (Phase 4 — Audio Import and Playback)

### Added
- Installed `wavesurfer.js` (`^7.8.11`) in `frontend/`.
- Implemented drag-and-drop & file picker audio/video import (`AudioDropzone.tsx`) with format/size validation, SHA-256 duplicate detection, and Web Audio metadata extraction (duration, sample rate, channels).
- Implemented interactive `WaveformPlayer.tsx` synced with `TransportBar.tsx`, `RightPanel.tsx`, `LibraryPage.tsx`, `StudioPage.tsx`, and global `Space`/`L` keyboard shortcuts.
- Verified clean TypeScript (`tsc -b`) and Vite production build.

## [0.3.0] — 2026-12-30 (Phase 3 — Frontend Foundation)

### Added
- Scaffolded React 18 + TypeScript + Vite + Tailwind CSS application in `frontend/`.
- Configured local `@fontsource/inter` and `@fontsource/jetbrains-mono` fonts and the SONORA AI dark DAW color palette (`#0B0D12`, `#12151C`, `#191D27`, `#292E3A`, `#8B5CF6`, `#22D3EE`).
- Implemented Zustand store (`useAppStore.ts`), 8-section `Sidebar`, collapsible `RightPanel` inspector, `TransportBar`, `DashboardPage`, `SettingsPage`, and reusable UI primitives (`PanelCard`, `EmptyState`, `StatusBadge`).
- Verified clean TypeScript (`tsc -b`) and Vite production build (`frontend/dist/`).

## [0.2.0] — 2026-12-30 (Phase 2 — AI Engine Prototype)

### Added
- Installed `demucs==4.1.0` into `backend/.venv` and cached `htdemucs` weights locally.
- Created standalone prototype `backend/ai_engine/prototype_separate.py` supporting FFmpeg decoding, 2-stem and 4-stem separation, chunked inference (`segment=7`), explicit VRAM cleanup, and automatic CPU fallback.
- Benchmarked 10.0s test audio (`storage/cache/test_mix.wav`):
  - 4-stem CUDA (`htdemucs`): `6.63s`, peak VRAM `574.71 MB`
  - 2-stem CUDA (`htdemucs`): `5.58s`, peak VRAM `574.71 MB`
  - 4-stem CPU (`htdemucs`): `9.84s`, peak VRAM `0.0 MB`

## [0.1.0] — 2026-12-29 (Phase 1 — Environment Setup)

### Added
- Installed Python 3.11.9 (per-user) and created isolated virtual environment at `backend/.venv`.
- Installed FFmpeg 9.1 (`ffmpeg.exe`, `ffprobe.exe`) into `backend/bin/` (gitignored).
- Installed core dependencies (`psutil==6.1.1`, `numpy==1.26.4`, `scipy==1.14.1`, `soundfile==0.12.1`) and CUDA PyTorch (`torch==2.6.0+cu124`, `torchaudio==2.6.0+cu124`).
- Created `.gitignore`, `backend/requirements.txt`, and `scripts/hardware_diagnostics.py`.
- Verified RTX 4050 (6.0 GB VRAM, CUDA 12.4, FP16 supported), 20 logical CPU cores, 15.71 GB RAM, Node v26.15.0, npm 11.21.3, and Git 2.56.1.

## [0.0.1] — 2026-12-29 (Phase 0 — Planning and Documentation)

### Added
- Inspected workspace and baseline system environment (`Node v26.15.0`, `Git 2.56.1`, `RTX 4050 6141 MiB` driver `617.71`; noted Python & FFmpeg setup needed in Phase 1).
- Researched current Moises feature set and documented feature parity matrix.
- Created all 18 Phase 0 planning and architecture documents (`README.md`, `AGENTS.md`, and `docs/*`).
