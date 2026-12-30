"""
SONORA AI — Phase 11 Background Noise Removal & Vocal Enhancement

Uses STFT spectral gating (noise floor estimation + soft masking) and
vocal presence shaping (high-pass de-rumble + presence boost) without
modifying the original imported audio file.
"""

from __future__ import annotations

import subprocess
import tempfile
from pathlib import Path

import librosa
import numpy as np
import soundfile as sf
from scipy import signal

from app.core.config import find_binary


def _decode_stereo_44k(input_path: Path) -> tuple[np.ndarray, int]:
    ffmpeg = find_binary("ffmpeg")
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        tmp_wav = Path(tmp.name)
    try:
        proc = subprocess.run(
            [ffmpeg, "-y", "-i", str(input_path), "-ar", "44100", "-ac", "2", "-f", "wav", str(tmp_wav)],
            capture_output=True,
            text=True,
            check=False,
        )
        if proc.returncode != 0:
            raise RuntimeError(f"FFmpeg decode failed: {proc.stderr.strip()}")
        data, sr = sf.read(str(tmp_wav), dtype="float32", always_2d=True)
        return data, sr
    finally:
        tmp_wav.unlink(missing_ok=True)


def enhance_audio(
    input_path: Path,
    output_path: Path,
    *,
    denoise_strength: float = 0.6,
    vocal_enhance: bool = True,
) -> dict:
    """Apply spectral noise reduction and optional vocal clarity shaping."""
    data, sr = _decode_stereo_44k(input_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    processed = np.zeros_like(data)
    n_fft = 2048
    hop = 512

    for ch in range(data.shape[1]):
        y = data[:, ch]
        stft = librosa.stft(y, n_fft=n_fft, hop_length=hop)
        mag = np.abs(stft)
        phase = np.angle(stft)

        # Estimate stationary noise floor from lowest-energy 15% frames per frequency bin
        noise_floor = np.percentile(mag, 15, axis=1, keepdims=True)
        threshold = noise_floor * (1.0 + 2.2 * denoise_strength)

        # Smooth soft mask to avoid musical noise artifacts
        mask = np.clip((mag - threshold) / (mag + 1e-8), 0.08, 1.0)
        mask = librosa.decompose.nn_filter(mask, aggregate=np.median, metric="cosine") if mag.shape[1] > 8 else mask
        clean_stft = (mag * mask) * np.exp(1j * phase)
        y_clean = librosa.istft(clean_stft, hop_length=hop, length=len(y))

        if vocal_enhance:
            # High-pass filter at 85 Hz to remove rumble
            sos_hp = signal.butter(2, 85.0, btype="highpass", fs=sr, output="sos")
            y_clean = signal.sosfilt(sos_hp, y_clean)
            # Gentle 3.5 kHz presence boost (+2.5 dB)
            sos_bp = signal.butter(2, [2200.0, 5000.0], btype="bandpass", fs=sr, output="sos")
            presence = signal.sosfilt(sos_bp, y_clean)
            y_clean = y_clean + 0.25 * presence

        processed[:, ch] = y_clean.astype(np.float32)

    peak = float(np.max(np.abs(processed)))
    if peak > 0.98:
        processed = processed * (0.95 / peak)

    sf.write(str(output_path), np.clip(processed, -1.0, 1.0), sr, subtype="PCM_16")
    return {
        "duration_sec": round(len(processed) / sr, 3),
        "sample_rate": sr,
        "channels": processed.shape[1],
        "size_kb": round(output_path.stat().st_size / 1024, 1),
    }
