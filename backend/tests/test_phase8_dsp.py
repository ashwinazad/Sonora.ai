"""Phase 8 — Non-Destructive Audio DSP Tests."""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import soundfile as sf

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from audio_engine.dsp import render_edited_audio  # noqa: E402


def test_non_destructive_dsp_render():
    sample_wav = BACKEND_DIR.parent / "storage" / "cache" / "test_mix.wav"
    assert sample_wav.exists()
    orig_bytes = sample_wav.read_bytes()

    out_wav = BACKEND_DIR.parent / "storage" / "cache" / "test_phase8_edited.wav"
    result = render_edited_audio(
        sample_wav,
        out_wav,
        pitch_semitones=2,
        tempo_rate=1.25,
        trim_start_sec=1.0,
        trim_end_sec=6.0,
        fade_in_sec=0.5,
        fade_out_sec=0.5,
        eq_low_db=3.0,
        eq_high_db=-2.0,
        echo_mix=0.2,
        reverb_mix=0.15,
        normalize=True,
    )

    assert out_wav.exists()
    # 5.0s trimmed / 1.25 tempo = ~4.0s
    assert 3.7 <= result["duration_sec"] <= 4.3
    data, sr = sf.read(str(out_wav), dtype="float32")
    assert sr == 44100
    assert float(np.sqrt(np.mean(data**2))) > 0.01
    # Original file untouched
    assert sample_wav.read_bytes() == orig_bytes
