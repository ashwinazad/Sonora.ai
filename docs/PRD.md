# Product Requirements Document (PRD) — SONORA AI

## 1. Overview

**SONORA AI** is a standalone Windows desktop application providing local, offline-capable AI stem separation, multitrack mixing, non-destructive audio editing, music intelligence, and lyric transcription for personal music practice and production.

## 2. Target Hardware & Environment

- **OS:** Windows 11 64-bit
- **CPU:** Intel Core i7-13645HX (14 cores / 20 threads)
- **RAM:** 16 GB DDR5
- **GPU:** NVIDIA GeForce RTX 4050 Laptop GPU (6 GB VRAM)
- **Storage:** ~317 GB available

## 3. Non-Negotiable Constraints

- Zero paid software dependencies or AI APIs.
- No user accounts, subscriptions, telemetry, or artificial song limits.
- 100% local file storage and offline operation after setup/model download.
- Original UI/UX and branding (no proprietary Moises code or assets).
- Launchable as a standalone Windows app without opening terminals.

## 4. Functional Modules

- **Module A — AI Audio Separation:** 2/4/6-stem separation, lead/backing vocal split, model & quality presets, GPU/CPU selection, progress, cancellation, stem reuse.
- **Module B — Multitrack Mixer:** Synchronized stem playback, volume, mute, solo, pan, master controls, waveforms, clipping meters, saved mixer states.
- **Module C — Audio Editing:** Non-destructive pitch shift, tempo/speed control, trim/crop, A-B & section looping, fade in/out, EQ, reverb, echo, normalization, undo/redo.
- **Module D — Music Intelligence:** BPM, beat grid (auto + manual), key detection, chord timeline with auto-transposition, smart metronome with count-in, section markers.
- **Module E — AI Lyrics:** Local timestamped transcription, synced auto-scroll, manual correction, language detection, search, SRT/LRC/TXT export.
- **Module F — Advanced AI Tools:** Background noise removal, vocal enhancement, audio-to-MIDI, spectrum visualization, batch processing, model comparison.
- **Module G — Audio Import:** Drag-and-drop & file dialog, MP3/WAV/FLAC/M4A/AAC/OGG + video audio extraction via FFmpeg, metadata & duplicate detection.
- **Module H — Export:** Individual/selected/all stems, custom mixes, edited audio in WAV/MP3/FLAC with quality presets and batch export.
- **Module I — Project Management:** SQLite library, search/sort, autosave, session recovery, storage usage & cache cleanup, local backup/restore.

## 5. Out of Scope / Deferred

- AI Voice Studio (voice-skin swapping) — deferred due to VRAM/licensing complexity.
- Generative stem creation (text/audio-to-music) — deferred due to 6 GB VRAM limits.
- Cloud sync, collaborative multi-user editing, and mobile apps.
