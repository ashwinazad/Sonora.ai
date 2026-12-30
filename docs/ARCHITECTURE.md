# System Architecture — SONORA AI

## 1. High-Level Design

SONORA AI uses a **modular three-tier desktop architecture** running entirely on the user's Windows machine:

```text
+-------------------------------------------------------------------+
|                   Electron Desktop Shell (Windows)                |
|  - Context Isolation: ON | NodeIntegration: OFF                   |
|  - Lifecycle: Spawns/stops local FastAPI server on 127.0.0.1      |
|  - IPC: Native file/folder dialogs & app settings                 |
+---------------------------------+---------------------------------+
                                  | HTTP / WebSocket (loopback + token)
                                  v
+---------------------------------+---------------------------------+
|               React + TypeScript + Web Audio Frontend             |
|  - Shared AudioContext Master Clock (sample-accurate stem sync)   |
|  - WaveSurfer.js waveforms, Mixer UI, Chord & Lyrics timelines    |
|  - Zustand state store with Undo/Redo command history             |
+---------------------------------+---------------------------------+
                                  | REST + SSE/WebSocket
                                  v
+---------------------------------+---------------------------------+
|                   FastAPI Backend (127.0.0.1)                     |
|  - Serialized AI Job Queue (1 heavy GPU job at a time)            |
|  - SQLite Metadata Store + Local Filesystem Manager               |
+----------------+--------------------------------+-----------------+
                 |                                |
                 v                                v
+----------------+----------------+ +-------------+-----------------+
|           AI Engine             | |         Audio Engine          |
| - CUDA / CPU Auto-Detection     | | - FFmpeg Decode/Encode        |
| - Chunked Inference + Unloading | | - DSP Effects / Pitch / Tempo |
| - Demucs / RoFormer / Whisper   | | - Offline Mixdown & Export    |
+---------------------------------+ +-------------------------------+
```

## 2. Responsibility Boundaries

- **Desktop Shell (`desktop/`):** Window management, native OS dialogs, starting/stopping the Python backend on a dynamically chosen loopback port, and passing a per-session secret token.
- **Frontend (`frontend/`):** UI rendering, real-time multitrack playback via Web Audio API, waveform rendering, and user interaction. Never touches the filesystem directly.
- **Backend (`backend/app/`):** REST/WebSocket API, request validation (Pydantic), SQLite persistence, and job queue orchestration.
- **AI Engine (`backend/ai_engine/`):** Hardware probing, model downloading/caching, chunked GPU inference, explicit VRAM cleanup, and CPU fallback.
- **Audio Engine (`backend/audio_engine/`):** FFmpeg transcoding, peak waveform generation, DSP effects, pitch/tempo offline rendering, and export encoding.

## 3. Key Architectural Decisions

1. **Web Audio Master Clock over `<audio>` elements:** Multiple HTML `<audio>` elements drift out of sync. Using a single `AudioContext` with scheduled `AudioBufferSourceNode`s keeps stems sample-accurate.
2. **Serialized Heavy AI Queue:** With 6 GB VRAM, running two models concurrently causes OOM crashes. A single-worker queue ensures predictable memory usage.
3. **Loopback-Only + Per-Session Token:** FastAPI binds strictly to `127.0.0.1` and requires an `X-Sonora-Token` header generated at launch.
