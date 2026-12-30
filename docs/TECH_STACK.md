# Technology Stack — SONORA AI

All technologies are free, open-source, and verified for Windows 64-bit compatibility.

## 1. Frontend

| Layer | Choice | Purpose |
| :--- | :--- | :--- |
| Framework | React 18 + TypeScript | Component UI & type-safe studio state |
| Build Tool | Vite | Fast dev server & optimized production bundle |
| Styling | Tailwind CSS | Utility-first dark DAW theme |
| Icons | Lucide React | Crisp vector icons |
| State | Zustand | Lightweight store for mixer, transport & history |
| Audio Playback | Web Audio API + AudioWorklets | Synchronized multitrack playback & real-time DSP |
| Waveforms | WaveSurfer.js | Interactive waveform & timeline scrubbing |
| Fonts | `@fontsource/inter`, `@fontsource/jetbrains-mono` | Locally bundled fonts (offline-safe) |

## 2. Backend & API

| Layer | Choice | Purpose |
| :--- | :--- | :--- |
| Runtime | Python 3.11 (64-bit) | Best Windows wheel support for PyTorch/Audio AI |
| Web Framework | FastAPI + Uvicorn | Async REST API + SSE/WebSocket progress |
| Validation | Pydantic v2 | Strict request/response schemas |
| Database | SQLite (`sqlite3` / SQLAlchemy) | Local project, track, and job persistence |

## 3. AI & Machine Learning

| Capability | Choice | Notes |
| :--- | :--- | :--- |
| Deep Learning | PyTorch (CUDA 12.x) + ONNX Runtime | GPU acceleration on RTX 4050 + CPU fallback |
| Stem Separation | `demucs`, `audio-separator` (MDX-Net, BS-RoFormer) | 2/4/6-stem & high-quality vocal models |
| Lyrics Transcription | `faster-whisper` (CTranslate2) | Fast, low-VRAM timestamped speech/vocal recognition |
| Noise Removal | `deepfilternet` | Real-time-capable background noise suppression |
| Audio-to-MIDI | `basic-pitch` (Spotify) | Polyphonic note transcription |
| Music Analysis | `librosa`, `scipy`, `numpy` | BPM, beat tracking, chroma/key/chord analysis |

## 4. Audio Processing & Packaging

| Capability | Choice | Notes |
| :--- | :--- | :--- |
| Transcoding | FFmpeg | Import/export MP3, WAV, FLAC, M4A, AAC, OGG, MP4 |
| Pitch / Time | `pyrubberband` (or SoundTouch) | Independent pitch & tempo shifting |
| Mastering / FX | `pedalboard` (Spotify), `pyloudnorm` | Studio EQ, reverb, limiter, LUFS normalization |
| Desktop Shell | Electron + Electron Builder (NSIS) | Standalone Windows `.exe` and installer |
