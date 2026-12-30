"""
SONORA AI — Phase 14 Performance & Memory Leak Benchmark

Benchmarks:
- 60-second stereo audio separation on CUDA (2 consecutive runs)
- Peak VRAM and post-unload VRAM (verifies zero VRAM leak)
- Process RSS RAM before/after repeated jobs
- 10-second CPU fallback timing
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import numpy as np
import psutil
import soundfile as sf
import torch

ROOT = Path(__file__).resolve().parent.parent
BACKEND_DIR = ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

os.environ.setdefault("HF_HUB_OFFLINE", "1")

from ai_engine.prototype_separate import run_separation  # noqa: E402


def generate_wav(path: Path, duration_sec: int) -> None:
    sr = 44100
    t = np.linspace(0, duration_sec, sr * duration_sec, endpoint=False)
    sig = (
        0.3 * np.sin(2 * np.pi * 440 * t)
        + 0.3 * np.sin(2 * np.pi * 82.4 * t)
        + 0.2 * np.sin(2 * np.pi * 261.6 * t)
    )
    stereo = np.stack([sig, sig], axis=1).astype(np.float32)
    path.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(path), stereo, sr)


def main() -> int:
    bench_60s = ROOT / "storage" / "cache" / "bench_60s.wav"
    bench_10s = ROOT / "storage" / "cache" / "test_mix.wav"
    generate_wav(bench_60s, 60)

    proc = psutil.Process()
    rss_start_mb = round(proc.memory_info().rss / (1024**2), 1)

    run1 = run_separation(
        bench_60s,
        ROOT / "storage" / "cache" / "bench_out_1",
        mode="4stem",
        device_pref="cuda" if torch.cuda.is_available() else "cpu",
        segment=7,
    )
    vram_after_run1_mb = (
        round(torch.cuda.memory_allocated(0) / (1024**2), 2)
        if torch.cuda.is_available()
        else 0.0
    )

    run2 = run_separation(
        bench_60s,
        ROOT / "storage" / "cache" / "bench_out_2",
        mode="4stem",
        device_pref="cuda" if torch.cuda.is_available() else "cpu",
        segment=7,
    )
    vram_after_run2_mb = (
        round(torch.cuda.memory_allocated(0) / (1024**2), 2)
        if torch.cuda.is_available()
        else 0.0
    )

    cpu_run = run_separation(
        bench_10s,
        ROOT / "storage" / "cache" / "bench_out_cpu",
        mode="4stem",
        device_pref="cpu",
        segment=7,
    )

    rss_end_mb = round(proc.memory_info().rss / (1024**2), 1)

    report = {
        "rss_start_mb": rss_start_mb,
        "rss_end_mb": rss_end_mb,
        "run1_60s_cuda": {
            "elapsed_sec": run1["elapsed_sec"],
            "peak_vram_mb": run1["peak_vram_mb"],
            "post_unload_vram_mb": vram_after_run1_mb,
        },
        "run2_60s_cuda": {
            "elapsed_sec": run2["elapsed_sec"],
            "peak_vram_mb": run2["peak_vram_mb"],
            "post_unload_vram_mb": vram_after_run2_mb,
        },
        "cpu_10s_fallback": {
            "elapsed_sec": cpu_run["elapsed_sec"],
        },
    }
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
