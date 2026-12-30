# Testing Strategy — SONORA AI

## 1. Core Testing Principles

- **Real Audio Validation:** AI separation, analysis, and transcription are never marked `Tested` without running against real audio files and verifying non-empty, valid outputs.
- **No Fabricated Results:** Report exact commands run, pass/fail counts, observed timings, and known limitations.

## 2. Test Layers

1. **Unit Tests (Backend `pytest` / Frontend `vitest`):**
   - File validation, SHA-256 duplicate detection, SQLite CRUD, chord transposition math, undo/redo state stack.
2. **AI Engine & DSP Tests:**
   - GPU inference vs. CPU fallback, chunked inference on short and long (>5 min) tracks, job cancellation, VRAM cleanup after unload.
3. **Synchronization & Audio Engine Tests:**
   - Multitrack stem alignment during play, pause, seek, loop, and tempo changes.
   - Exported WAV/MP3/FLAC validation (duration, sample rate, non-silent output, mixer gain/mute/solo fidelity).
4. **Desktop & Offline Tests (Phase 15–16):**
   - App launch without terminals, clean backend shutdown on window close, offline mode (network disabled), and project recovery after restart.
