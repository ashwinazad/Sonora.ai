# Installation & Environment Guide — SONORA AI

> **Status:** Planning (Phase 0). Actual environment setup begins in **Phase 1**.

## Prerequisites (Target Setup for Phase 1)

1. **Windows 10/11 64-bit** with updated NVIDIA drivers (verified: `617.71` for RTX 4050).
2. **Python 3.11 (64-bit)** installed and accessible (with `venv` module).
3. **Node.js LTS / Current** (verified: `v26.15.0`) + `npm`.
4. **Git** (verified: `2.56.1.windows.2`).
5. **FFmpeg** (64-bit Windows build added to `PATH` or bundled in `scripts/bin/`).

## Planned Setup Steps (To Be Executed in Phase 1)

1. Verify/install Python 3.11 and FFmpeg.
2. Create isolated Python virtual environment (`backend/.venv`).
3. Install CUDA-enabled PyTorch matching your NVIDIA driver.
4. Run `scripts/hardware_diagnostics.py` to confirm CUDA, VRAM, RAM, and FFmpeg availability.
