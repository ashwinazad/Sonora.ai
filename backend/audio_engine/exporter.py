"""
SONORA AI — Phase 13 Export Engine

Supports:
- Custom multitrack mixdown (honoring volume, pan, mute, solo, master volume)
- Instrumental / isolated vocal export
- Edited audio export (applies non-destructive DSP settings)
- Encoding to WAV (PCM 16/24), MP3 (192/256/320 kbps), and FLAC
- Batch ZIP export of selected or all stems
"""

from __future__ import annotations

import subprocess
import tempfile
import zipfile
from pathlib import Path

import numpy as np
import soundfile as sf

from audio_engine.dsp import render_edited_audio
from app.core.config import find_binary


def encode_audio_file(
    wav_input: Path,
    output_path: Path,
    fmt: str = "wav",
    mp3_bitrate: str = "320k",
) -> Path:
    """Encode a WAV file to WAV, MP3, or FLAC using FFmpeg."""
    ffmpeg = find_binary("ffmpeg")
    output_path.parent.mkdir(parents=True, exist_ok=True)
    fmt = fmt.lower()

    if fmt == "wav":
        if wav_input.resolve() != output_path.resolve():
            output_path.write_bytes(wav_input.read_bytes())
        return output_path

    cmd = [ffmpeg, "-y", "-i", str(wav_input)]
    if fmt == "mp3":
        cmd.extend(["-codec:a", "libmp3lame", "-b:a", mp3_bitrate])
    elif fmt == "flac":
        cmd.extend(["-codec:a", "flac"])
    else:
        raise ValueError(f"Unsupported export format: {fmt}")
    cmd.append(str(output_path))

    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg encode ({fmt}) failed: {proc.stderr.strip()}")
    return output_path


def mix_stems_to_wav(
    stem_items: list[dict],
    out_wav: Path,
    master_volume: float = 1.0,
) -> Path:
    """Mix stem WAVs honoring volume, stereo pan, mute, and solo."""
    if not stem_items:
        raise ValueError("No stems provided for mixdown.")

    any_solo = any(bool(s.get("solo", False)) for s in stem_items)
    active_items = [
        s
        for s in stem_items
        if (
            (bool(s.get("solo", False)) and not bool(s.get("muted", False)))
            if any_solo
            else (not bool(s.get("muted", False)))
        )
    ]

    if not active_items:
        # All muted: produce 1 second of silence matching first stem
        info = sf.info(str(stem_items[0]["path"]))
        silence = np.zeros((info.frames, 2), dtype=np.float32)
        out_wav.parent.mkdir(parents=True, exist_ok=True)
        sf.write(str(out_wav), silence, info.samplerate, subtype="PCM_16")
        return out_wav

    mix_buf: np.ndarray | None = None
    target_sr = 44100

    for item in active_items:
        data, sr = sf.read(str(item["path"]), dtype="float32", always_2d=True)
        target_sr = sr
        if data.shape[1] == 1:
            data = np.repeat(data, 2, axis=1)

        vol = float(item.get("volume", 1.0))
        pan = float(np.clip(item.get("pan", 0.0), -1.0, 1.0))
        # Equal-power-like linear stereo balance
        left_gain = vol * min(1.0, 1.0 - pan)
        right_gain = vol * min(1.0, 1.0 + pan)

        scaled = np.empty_like(data)
        scaled[:, 0] = data[:, 0] * left_gain
        scaled[:, 1] = data[:, 1] * right_gain

        if mix_buf is None:
            mix_buf = scaled
        else:
            max_len = max(len(mix_buf), len(scaled))
            if len(mix_buf) < max_len:
                mix_buf = np.pad(mix_buf, ((0, max_len - len(mix_buf)), (0, 0)))
            if len(scaled) < max_len:
                scaled = np.pad(scaled, ((0, max_len - len(scaled)), (0, 0)))
            mix_buf += scaled

    assert mix_buf is not None
    mix_buf *= float(master_volume)
    mix_buf = np.clip(mix_buf, -1.0, 1.0)
    out_wav.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(out_wav), mix_buf, target_sr, subtype="PCM_16")
    return out_wav


def export_mix_or_edit(
    source_path: Path | None,
    stem_items: list[dict],
    output_dir: Path,
    *,
    filename_base: str = "sonora_export",
    fmt: str = "wav",
    mp3_bitrate: str = "320k",
    master_volume: float = 1.0,
    edits: dict | None = None,
) -> Path:
    """Create a custom mix (from stems) or edited render (from source) and encode it."""
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        raw_wav = Path(tmp.name)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp2:
        edited_wav = Path(tmp2.name)

    try:
        if stem_items:
            mix_stems_to_wav(stem_items, raw_wav, master_volume=master_volume)
        elif source_path is not None:
            if source_path.suffix.lower() == ".wav":
                raw_wav.write_bytes(source_path.read_bytes())
            else:
                encode_audio_file(source_path, raw_wav, fmt="wav")
        else:
            raise ValueError("Either stems or a source file must be provided.")

        final_wav = raw_wav
        if edits:
            render_edited_audio(
                raw_wav,
                edited_wav,
                pitch_semitones=int(edits.get("pitchSemitones", 0)),
                tempo_rate=float(edits.get("tempoRate", 1.0)),
                trim_start_sec=float(edits.get("trimStartSec", 0.0)),
                trim_end_sec=float(edits.get("trimEndSec", 0.0)),
                fade_in_sec=float(edits.get("fadeInSec", 0.0)),
                fade_out_sec=float(edits.get("fadeOutSec", 0.0)),
                eq_low_db=float(edits.get("eqLowDb", 0.0)),
                eq_mid_db=float(edits.get("eqMidDb", 0.0)),
                eq_high_db=float(edits.get("eqHighDb", 0.0)),
                echo_mix=float(edits.get("echoMix", 0.0)),
                echo_delay_ms=float(edits.get("echoDelayMs", 280.0)),
                reverb_mix=float(edits.get("reverbMix", 0.0)),
                normalize=bool(edits.get("normalize", False)),
            )
            final_wav = edited_wav

        safe_base = "".join(c if c.isalnum() or c in "-_" else "_" for c in filename_base)
        out_path = output_dir / f"{safe_base}.{fmt.lower()}"
        return encode_audio_file(final_wav, out_path, fmt=fmt, mp3_bitrate=mp3_bitrate)
    finally:
        raw_wav.unlink(missing_ok=True)
        edited_wav.unlink(missing_ok=True)


def export_stems_bundle_zip(
    stem_items: list[dict],
    output_zip: Path,
    *,
    fmt: str = "wav",
    mp3_bitrate: str = "320k",
) -> Path:
    """Encode each selected stem to the target format and bundle into a ZIP."""
    if not stem_items:
        raise ValueError("No stems selected for batch export.")

    output_zip.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmpdir:
        tmp_root = Path(tmpdir)
        with zipfile.ZipFile(output_zip, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            for item in stem_items:
                stem_name = item["stem"]
                encoded = encode_audio_file(
                    Path(item["path"]),
                    tmp_root / f"{stem_name}.{fmt.lower()}",
                    fmt=fmt,
                    mp3_bitrate=mp3_bitrate,
                )
                zf.write(encoded, arcname=encoded.name)
    return output_zip
