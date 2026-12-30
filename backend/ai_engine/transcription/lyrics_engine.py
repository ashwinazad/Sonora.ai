"""
SONORA AI — Phase 10 Local AI Lyrics Transcription Engine

Uses Faster-Whisper (CTranslate2) with automatic CUDA/CPU selection,
6 GB VRAM unloading discipline, and VAD filtering.
"""

from __future__ import annotations

import gc
import time
from pathlib import Path

import torch
from faster_whisper import WhisperModel

from app.core.config import MODELS_DIR


def transcribe_audio_lyrics(
    audio_path: Path,
    *,
    model_size: str = "small",
    device_pref: str = "auto",
    language: str | None = None,
) -> dict:
    """Transcribe local audio or isolated vocals into timestamped lyric segments."""
    if not audio_path.exists():
        raise FileNotFoundError(f"Audio file not found: {audio_path}")

    whisper_cache = MODELS_DIR / "whisper"
    whisper_cache.mkdir(parents=True, exist_ok=True)

    use_cuda = (
        (device_pref == "auto" and torch.cuda.is_available())
        or (device_pref == "cuda" and torch.cuda.is_available())
    )
    device_used = "cuda" if use_cuda else "cpu"
    compute_type = "int8_float16" if use_cuda else "int8"

    start_time = time.perf_counter()
    model: WhisperModel | None = None

    try:
        try:
            model = WhisperModel(
                model_size,
                device=device_used,
                compute_type=compute_type,
                download_root=str(whisper_cache),
            )
        except Exception:
            if device_used == "cuda":
                device_used = "cpu"
                compute_type = "int8"
                model = WhisperModel(
                    model_size,
                    device="cpu",
                    compute_type="int8",
                    download_root=str(whisper_cache),
                )
            else:
                raise

        segments_iter, info = model.transcribe(
            str(audio_path),
            language=language or None,
            vad_filter=True,
            word_timestamps=False,
        )

        segments: list[dict] = []
        for idx, seg in enumerate(segments_iter):
            text = seg.text.strip()
            if not text:
                continue
            segments.append(
                {
                    "id": f"seg-{idx}",
                    "start_sec": round(float(seg.start), 2),
                    "end_sec": round(float(seg.end), 2),
                    "text": text,
                    "verified": False,
                }
            )

        elapsed_sec = round(time.perf_counter() - start_time, 2)
        return {
            "language": info.language,
            "language_probability": round(float(info.language_probability), 3),
            "model_size": model_size,
            "device_used": device_used,
            "elapsed_sec": elapsed_sec,
            "segments": segments,
        }
    finally:
        if model is not None:
            del model
        gc.collect()
        if torch.cuda.is_available():
            torch.cuda.empty_cache()
