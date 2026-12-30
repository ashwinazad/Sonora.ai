"""
SONORA AI — Phase 2 Standalone AI Stem Separation Prototype

Demonstrates:
- Audio decoding via FFmpeg (supports MP3, WAV, FLAC, M4A, OGG, etc.) + SoundFile
- Chunked Demucs (htdemucs) inference tuned for 6 GB VRAM (RTX 4050)
- Automatic CPU fallback when CUDA is unavailable or OOM occurs
- Explicit model unloading and CUDA cache cleanup after inference
- 2-stem (vocals / no_vocals) and 4-stem (vocals, drums, bass, other) output
- Observed processing time and peak GPU memory reporting
"""

from __future__ import annotations

import argparse
import gc
import json
import os
import shutil
import subprocess
import tempfile
import time
from pathlib import Path

import numpy as np
import soundfile as sf
import torch
from demucs.apply import apply_model
from demucs.pretrained import get_model


def find_ffmpeg() -> str:
    """Locate ffmpeg executable in backend/bin or system PATH."""
    project_root = Path(__file__).resolve().parent.parent.parent
    local_ffmpeg = project_root / "backend" / "bin" / "ffmpeg.exe"
    if local_ffmpeg.exists():
        return str(local_ffmpeg)
    on_path = shutil.which("ffmpeg")
    if on_path:
        return on_path
    raise FileNotFoundError("ffmpeg executable not found in backend/bin or PATH.")


def decode_audio(input_path: Path, target_sr: int, target_channels: int) -> tuple[torch.Tensor, int]:
    """Decode any supported audio file to a float32 tensor of shape (channels, samples)."""
    if input_path.suffix.lower() == ".wav":
        audio, sr = sf.read(str(input_path), dtype="float32", always_2d=True)
        if sr == target_sr and audio.shape[1] == target_channels:
            return torch.from_numpy(audio.T.copy()), sr

    ffmpeg_exe = find_ffmpeg()
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        tmp_wav = Path(tmp.name)

    try:
        cmd = [
            ffmpeg_exe,
            "-y",
            "-i",
            str(input_path),
            "-ar",
            str(target_sr),
            "-ac",
            str(target_channels),
            "-f",
            "wav",
            "-acodec",
            "pcm_f32le",
            str(tmp_wav),
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if proc.returncode != 0:
            raise RuntimeError(f"FFmpeg decode failed: {proc.stderr.strip()}")
        audio, sr = sf.read(str(tmp_wav), dtype="float32", always_2d=True)
        return torch.from_numpy(audio.T.copy()), sr
    finally:
        if tmp_wav.exists():
            tmp_wav.unlink(missing_ok=True)


def run_separation(
    input_path: Path,
    output_dir: Path,
    mode: str = "4stem",
    model_name: str = "htdemucs",
    device_pref: str = "auto",
    segment: int = 7,
) -> dict:
    """Run stem separation with chunking, VRAM tracking, and automatic CPU fallback."""
    if not input_path.exists():
        raise FileNotFoundError(f"Input file not found: {input_path}")

    output_dir.mkdir(parents=True, exist_ok=True)
    os.environ.setdefault("TORCH_HOME", str(Path(__file__).resolve().parent.parent.parent / "models"))

    if device_pref == "auto":
        target_device = "cuda" if torch.cuda.is_available() else "cpu"
    else:
        target_device = device_pref

    model = get_model(model_name)
    model.eval()
    target_sr = model.samplerate
    target_channels = model.audio_channels
    source_names = list(model.sources)

    waveform, sr = decode_audio(input_path, target_sr, target_channels)
    audio_duration_sec = waveform.shape[1] / sr

    # Normalize audio as Demucs expects: (batch=1, channels, samples)
    ref = waveform.mean(0)
    waveform_norm = (waveform - ref.mean()) / (ref.std() + 1e-8)
    mix = waveform_norm.unsqueeze(0)

    device_used = target_device
    peak_vram_mb = 0.0
    fallback_reason = None

    start_time = time.perf_counter()
    try:
        if target_device == "cuda":
            torch.cuda.reset_peak_memory_stats()
            try:
                model.to("cuda")
                with torch.no_grad():
                    estimates = apply_model(
                        model,
                        mix.to("cuda"),
                        device="cuda",
                        shifts=1,
                        split=True,
                        overlap=0.25,
                        segment=segment,
                        progress=False,
                    )
                peak_vram_mb = round(torch.cuda.max_memory_allocated() / (1024**2), 2)
                estimates = estimates.cpu()
            except torch.cuda.OutOfMemoryError as oom_err:
                fallback_reason = f"CUDA OOM ({oom_err}); fell back to CPU"
                device_used = "cpu"
                model.to("cpu")
                torch.cuda.empty_cache()
                with torch.no_grad():
                    estimates = apply_model(
                        model,
                        mix.cpu(),
                        device="cpu",
                        shifts=1,
                        split=True,
                        overlap=0.25,
                        segment=segment,
                        progress=False,
                    )
        else:
            model.to("cpu")
            with torch.no_grad():
                estimates = apply_model(
                    model,
                    mix.cpu(),
                    device="cpu",
                    shifts=1,
                    split=True,
                    overlap=0.25,
                    segment=segment,
                    progress=False,
                )
    finally:
        # Explicit VRAM & RAM cleanup after every job
        del model
        gc.collect()
        if torch.cuda.is_available():
            torch.cuda.empty_cache()

    elapsed_sec = round(time.perf_counter() - start_time, 2)

    # Restore original scale: estimates shape is (1, num_sources, channels, samples)
    estimates = estimates[0] * (ref.std() + 1e-8) + ref.mean()

    stem_tensors: dict[str, torch.Tensor] = {}
    for idx, name in enumerate(source_names):
        stem_tensors[name] = estimates[idx]

    saved_files: list[dict] = []
    if mode == "2stem":
        vocals = stem_tensors["vocals"]
        no_vocals = sum(t for k, t in stem_tensors.items() if k != "vocals")
        outputs_to_write = {"vocals": vocals, "no_vocals": no_vocals}
    elif mode == "4stem":
        outputs_to_write = stem_tensors
    else:
        raise ValueError(f"Unsupported mode: {mode}. Use '2stem' or '4stem'.")

    for stem_name, tensor in outputs_to_write.items():
        out_path = output_dir / f"{stem_name}.wav"
        audio_np = np.clip(tensor.numpy().T, -1.0, 1.0)
        sf.write(str(out_path), audio_np, sr, subtype="PCM_16")
        saved_files.append(
            {
                "stem": stem_name,
                "path": str(out_path),
                "size_kb": round(out_path.stat().st_size / 1024, 1),
            }
        )

    return {
        "input_file": str(input_path),
        "audio_duration_sec": round(audio_duration_sec, 2),
        "model": model_name,
        "mode": mode,
        "device_requested": device_pref,
        "device_used": device_used,
        "fallback_reason": fallback_reason,
        "segment_sec": segment,
        "elapsed_sec": elapsed_sec,
        "peak_vram_mb": peak_vram_mb,
        "outputs": saved_files,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="SONORA AI — Phase 2 Separation Prototype")
    parser.add_argument("input", type=Path, help="Path to input audio file")
    parser.add_argument("-o", "--output-dir", type=Path, default=Path("storage/cache/proto_out"))
    parser.add_argument("--mode", choices=["2stem", "4stem"], default="4stem")
    parser.add_argument("--model", default="htdemucs")
    parser.add_argument("--device", choices=["auto", "cuda", "cpu"], default="auto")
    parser.add_argument("--segment", type=int, default=7, help="Chunk size in seconds (6 GB VRAM safe default: 7)")
    args = parser.parse_args()

    result = run_separation(
        input_path=args.input,
        output_dir=args.output_dir,
        mode=args.mode,
        model_name=args.model,
        device_pref=args.device,
        segment=args.segment,
    )
    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
