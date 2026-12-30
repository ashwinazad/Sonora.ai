# Security & Privacy Architecture — SONORA AI

## 1. Privacy Guarantees

- **100% Local Processing:** No audio files, stems, lyrics, or usage telemetry ever leave the user's machine.
- **Offline Operation:** After initial installation and model downloads, no internet connection is required or used during normal operation.
- **No Accounts / Auth:** Zero login walls, cloud databases, or external API keys.

## 2. Local Desktop Hardening

- **Loopback-Only Binding:** FastAPI/Uvicorn binds strictly to `127.0.0.1` (never `0.0.0.0`), preventing network exposure on LAN/Wi-Fi.
- **Per-Session Local Token:** Electron generates a cryptographically random token at startup, passes it to the Python backend via environment variable, and injects it into frontend API requests (`X-Sonora-Token`).
- **Electron Sandboxing:**
  - `contextIsolation: true`
  - `nodeIntegration: false`
  - `sandbox: true`
  - Minimal `preload.js` API exposing only explicit IPC channels (native file/folder dialogs, app version/paths).
- **Path Traversal Protection:** Backend validates all file IDs and relative paths against the configured storage root.
- **No Admin Privileges:** Runs entirely under standard Windows user permissions, storing writable data in `%APPDATA%/SONORA-AI` when packaged.
