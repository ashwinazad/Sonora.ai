"""
SONORA AI — Phase 8 Non-Destructive Audio DSP Engine

Applies pitch shifting, tempo/speed stretching, trimming, fades, 3-band EQ,
echo, reverb, and normalization to a copy of the audio without modifying
the original imported file.
"""

from __future__ import annotations

import subprocess
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

from app.core.config import find_binary


def _biquad_shelf_or_peak(
    data: np.ndarray,
    sr: int,
    filter_type: str,
    freq: float,
    gain_db: float,
    q: float = 0.707,
) -> np.ndarray:
    """Apply a simple 2nd-order IIR EQ filter across all channels."""
    if abs(gain_db) < 0.05:
        return data

    a_lin = 10 ** (gain_db / 40.0)
    w0 = 2.0 * np.pi * freq / sr
    cos_w0 = np.cos(w0)
    sin_w0 = np.sin(w0)
    alpha = sin_w0 / (2.0 * q)

    if filter_type == "lowshelf":
        sq = 2.0 * np.sqrt(a_lin) * alpha
        b0 = a_lin * ((a_lin + 1) - (a_lin - 1) * cos_w0 + sq)
        b1 = 2 * a_lin * ((a_lin - 1) - (a_lin + 1) * cos_w0)
        b2 = a_lin * ((a_lin + 1) - (a_lin - 1) * cos_w0 - sq)
        a0 = (a_lin + 1) + (a_lin - 1) * cos_w0 + sq
        a1 = -2 * ((a_lin - 1) + (a_lin + 1) * cos_w0)
        a2 = (a_lin + 1) + (a_lin - 1) * cos_w0 - sq
    elif filter_type == "highshelf":
        sq = 2.0 * np.sqrt(a_lin) * alpha
        b0 = a_lin * ((a_lin + 1) + (a_lin - 1) * cos_w0 + sq)
        b1 = -2 * a_lin * ((a_lin - 1) + (a_lin + 1) * cos_w0)
        b2 = a_lin * ((a_lin + 1) + (a_lin - 1) * cos_w0 - sq)
        a0 = (a_lin + 1) - (a_lin - 1) * cos_w0 + sq
        a1 = 2 * ((a_lin - 1) - (a_lin + 1) * cos_w0)
        a2 = (a_lin + 1) - (a_lin - 1) * cos_w0 - sq
    else:  # peaking
        b0 = 1 + alpha * a_lin
        b1 = -2 * cos_w0
        b2 = 1 - alpha * a_lin
        a0 = 1 + alpha / a_lin
        a1 = -2 * cos_w0
        a2 = 1 - alpha / a_lin

    b = np.array([b0 / a0, b1 / a0, b2 / a0], dtype=np.float64)
    a = np.array([1.0, a1 / a0, a2 / a0], dtype=np.float64)
    return signal.lfilter(b, a, data, axis=0).astype(np.float32)


def _apply_echo(data: np.ndarray, sr: int, mix: float, delay_ms: float) -> np.ndarray:
    if mix <= 0.01:
        return data
    delay_samples = max(1, int(sr * delay_ms / 1000.0))
    out = data.copy()
    feedback = 0.35
    wet = np.zeros_like(data)
    if delay_samples < len(data):
        wet[delay_samples:] += data[:-delay_samples]
    if 2 * delay_samples < len(data):
        wet[2 * delay_samples :] += feedback * data[: -2 * delay_samples]
    return ((1.0 - mix * 0.5) * out + mix * wet).astype(np.float32)


def _apply_reverb(data: np.ndarray, sr: int, mix: float) -> np.ndarray:
    if mix <= 0.01:
        return data
    ir_len = int(sr * 0.6)
    rng = np.random.default_rng(7)
    decay = np.exp(-np.linspace(0.0, 6.0, ir_len))
    ir = (rng.normal(0.0, 1.0, ir_len) * decay).astype(np.float32)
    ir /= np.max(np.abs(ir)) * 12.0 + 1e-8

    wet = np.zeros_like(data)
    for ch in range(data.shape[1]):
        conv = signal.fftconvolve(data[:, ch], ir, mode="full")[: len(data)]
        wet[:, ch] = conv
    return ((1.0 - mix * 0.5) * data + mix * wet).astype(np.float32)


def render_edited_audio(
    input_path: Path,
    output_path: Path,
    *,
    pitch_semitones: int = 0,
    tempo_rate: float = 1.0,
    trim_start_sec: float = 0.0,
    trim_end_sec: float = 0.0,
    fade_in_sec: float = 0.0,
    fade_out_sec: float = 0.0,
    eq_low_db: float = 0.0,
    eq_mid_db: float = 0.0,
    eq_high_db: float = 0.0,
    echo_mix: float = 0.0,
    echo_delay_ms: float = 280.0,
    reverb_mix: float = 0.0,
    normalize: bool = False,
) -> dict:
    """Render non-destructive edits to output_path without touching input_path."""
    ffmpeg = find_binary("ffmpeg")
    output_path.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        tmp_wav = Path(tmp.name)

    try:
        # Step 1: Decode + trim + independent pitch/tempo via FFmpeg
        filters: list[str] = []
        if pitch_semitones != 0:
            pitch_factor = 2.0 ** (pitch_semitones / 12.0)
            # Shift pitch by resampling rate, then compensate tempo
            filters.append(f"asetrate=44100*{pitch_factor:.6f},aresample=44100")
            compensated_tempo = tempo_rate / pitch_factor
        else:
            compensated_tempo = tempo_rate

        # Chain atempo filters if outside [0.5, 2.0]
        if abs(compensated_tempo - 1.0) > 1e-4:
            t_rem = compensated_tempo
            while t_rem < 0.5:
                filters.append("atempo=0.5")
                t_rem /= 0.5
            while t_rem > 2.0:
                filters.append("atempo=2.0")
                t_rem /= 2.0
            filters.append(f"atempo={t_rem:.6f}")

        cmd = [ffmpeg, "-y"]
        if trim_start_sec > 0.0:
            cmd.extend(["-ss", f"{trim_start_sec:.3f}"])
        if trim_end_sec > trim_start_sec:
            cmd.extend(["-to", f"{trim_end_sec:.3f}"])
        cmd.extend(["-i", str(input_path), "-ar", "44100", "-ac", "2"])
        if filters:
            cmd.extend(["-af", ",".join(filters)])
        cmd.extend(["-acodec", "pcm_f32le", str(tmp_wav)])

        proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if proc.returncode != 0:
            raise RuntimeError(f"FFmpeg DSP pre-pass failed: {proc.stderr.strip()}")

        data, sr = sf.read(str(tmp_wav), dtype="float32", always_2d=True)
    finally:
        tmp_wav.unlink(missing_ok=True)

    # Step 2: EQ, Echo, Reverb
    data = _biquad_shelf_or_peak(data, sr, "lowshelf", 200.0, eq_low_db)
    data = _biquad_shelf_or_peak(data, sr, "peaking", 1000.0, eq_mid_db, q=1.0)
    data = _biquad_shelf_or_peak(data, sr, "highshelf", 4000.0, eq_high_db)
    data = _apply_echo(data, sr, echo_mix, echo_delay_ms)
    data = _apply_reverb(data, sr, reverb_mix)

    # Step 3: Fades
    n_samples = len(data)
    if fade_in_sec > 0.0 and n_samples > 0:
        fi = min(n_samples, int(fade_in_sec * sr))
        env = np.linspace(0.0, 1.0, fi, dtype=np.float32)[:, None]
        data[:fi] *= env
    if fade_out_sec > 0.0 and n_samples > 0:
        fo = min(n_samples, int(fade_out_sec * sr))
        env = np.linspace(1.0, 0.0, fo, dtype=np.float32)[:, None]
        data[-fo:] *= env

    # Step 4: Peak Normalization (-0.5 dBFS)
    if normalize and n_samples > 0:
        peak = float(np.max(np.abs(data)))
        if peak > 1e-6:
            target_peak = 10 ** (-0.5 / 20.0)
            data = data * (target_peak / peak)

    data = np.clip(data, -1.0, 1.0)
    sf.write(str(output_path), data, sr, subtype="PCM_16")

    return {
        "output_path": str(output_path),
        "duration_sec": round(len(data) / sr, 3),
        "sample_rate": sr,
        "channels": data.shape[1],
        "size_kb": round(output_path.stat().st_size / 1024, 1),
    }
