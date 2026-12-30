# Performance & Optimization Strategy — SONORA AI

Target system: **Lenovo LOQ 15IRX9** (i7-13645HX, 16 GB RAM, RTX 4050 6 GB VRAM).

## 1. GPU & VRAM Guidelines

- **Single Heavy Job Queue:** Only 1 separation or transcription job runs at a time to prevent VRAM contention.
- **Chunked Inference:** Audio is split into overlapping chunks (configurable, e.g., `segment=7` seconds for HTDemucs) so peak VRAM stays safely under 4.5 GB.
- **Mixed Precision (FP16):** Enabled where supported on RTX 4050 (Ada Lovelace Tensor Cores) for faster inference and lower VRAM.
- **Immediate Unloading:** Models are unloaded immediately after job completion (`del model; torch.cuda.empty_cache()`), unless "Keep model warm" is explicitly enabled by the user.
- **Automatic CPU Fallback:** Any CUDA initialization failure or `OutOfMemoryError` triggers automatic retry with smaller chunks or CPU execution.

## 2. System RAM & I/O Guidelines

- **Waveform Peak Caching:** Precompute downsampled peak arrays (`.json`/`.bin`) once on import/separation so WaveSurfer does not decode full WAVs repeatedly.
- **Streaming Decode/Encode:** Use FFmpeg subprocess pipes and SoundFile block reads rather than loading entire long files into Python memory when analyzing or exporting.
- **UI Responsiveness:** All heavy DSP and AI tasks run in worker threads/processes outside the FastAPI event loop and Electron main thread.

## 3. Benchmarking Policy & Observed Results (Phase 14)

- All processing speed and VRAM numbers are **measured on actual audio** via `scripts/benchmark_performance.py`.

### Observed Benchmark (`htdemucs`, `4stem`, `segment=7s`, RTX 4050 6 GB)
- **60s Stereo Track (CUDA Run 1, cold):** `5.58s`, Peak VRAM `684.33 MB`, Post-unload VRAM `8.12 MB`
- **60s Stereo Track (CUDA Run 2, warm):** `2.31s`, Peak VRAM `683.94 MB`, Post-unload VRAM `8.12 MB` (0.0 MB VRAM leak)
- **10s Stereo Track (CPU Fallback):** `4.32s`
- **Process RSS RAM:** `383.9 MB` (start) → `2011.3 MB` (after 3 jobs)
