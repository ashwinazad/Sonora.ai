# Development Roadmap — SONORA AI

Development follows a strict 17-phase gated sequence (Phases 0–16). Each phase requires verification and user approval before advancing.

| Phase | Name | Primary Deliverable |
| :--- | :--- | :--- |
| **Phase 0** | Planning and Documentation | Architecture, specs, feature parity, and tracking docs |
| **Phase 1** | Environment Setup | Python 3.11 venv, PyTorch CUDA, FFmpeg, Node/npm, diagnostics script |
| **Phase 2** | AI Engine Prototype | Standalone CLI prototype producing real 2-stem & 4-stem outputs + benchmarks |
| **Phase 3** | Frontend Foundation | React + Tailwind + Design System, layout shell, navigation, settings UI |
| **Phase 4** | Audio Import & Playback | Drag-and-drop import, FFmpeg metadata, WaveSurfer waveform, single-track playback |
| **Phase 5** | Backend Integration | FastAPI server, job queue, SSE/WS progress, cancellation, error handling |
| **Phase 6** | Advanced Stem Separation | 2/4/6-stem modes, presets, model manager, stem caching/reuse |
| **Phase 7** | Multitrack Mixer | Shared Web Audio clock, volume/mute/solo/pan, clipping meters, master controls |
| **Phase 8** | Audio Editing | Pitch shift, tempo stretch, trim/crop, A-B loop, EQ/reverb/echo, undo/redo |
| **Phase 9** | Music Intelligence | BPM, beat grid, key, chord timeline + transposition, smart metronome |
| **Phase 10** | AI Lyrics | Local Faster-Whisper transcription, synced scroll, manual edit, SRT/LRC/TXT export |
| **Phase 11** | Advanced AI Tools | DeepFilterNet denoise, vocal enhance, lead/back split, Basic Pitch MIDI, batch |
| **Phase 12** | Project Management | SQLite persistence, library search/sort, autosave, recovery, backups |
| **Phase 13** | Export Engine | Stem/mix/edited export in WAV/MP3/FLAC, quality presets, batch export |
| **Phase 14** | Performance Optimization | VRAM/RAM profiling, long-audio stress tests, leak fixes, storage cleanup |
| **Phase 15** | Windows Desktop Packaging | Electron shell, auto-start/stop backend, native dialogs, `.exe` / NSIS installer |
| **Phase 16** | Final Testing | Unit, integration, E2E, offline, sync, recovery, and packaging validation |
