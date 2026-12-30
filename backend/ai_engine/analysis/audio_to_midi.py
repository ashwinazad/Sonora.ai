"""
SONORA AI — Phase 11 Audio-to-MIDI Converter

Extracts pitched note events using Librosa YIN pitch tracking + onset
segmentation and writes a standard Type-0 MIDI (.mid) file.
"""

from __future__ import annotations

import struct
import subprocess
import tempfile
from pathlib import Path

import librosa
import numpy as np

from app.core.config import find_binary


def _write_vlq(value: int) -> bytes:
    """Encode an integer as a MIDI variable-length quantity."""
    buf = [value & 0x7F]
    value >>= 7
    while value:
        buf.append((value & 0x7F) | 0x80)
        value >>= 7
    return bytes(reversed(buf))


def _write_midi_file(notes: list[dict], out_path: Path, bpm: float = 120.0) -> None:
    """Write a standard single-track MIDI file from note dicts."""
    ticks_per_beat = 480
    us_per_beat = int(60_000_000 / max(40.0, bpm))

    events: list[tuple[int, bytes]] = []
    # Set Tempo meta event
    events.append((0, b"\xFF\x51\x03" + us_per_beat.to_bytes(3, "big")))

    sec_to_tick = (bpm / 60.0) * ticks_per_beat
    for n in notes:
        start_tick = max(0, int(round(n["start_sec"] * sec_to_tick)))
        end_tick = max(start_tick + 20, int(round(n["end_sec"] * sec_to_tick)))
        pitch = max(0, min(127, int(n["midi_note"])))
        vel = max(1, min(127, int(n["velocity"])))
        events.append((start_tick, bytes([0x90, pitch, vel])))
        events.append((end_tick, bytes([0x80, pitch, 0])))

    events.sort(key=lambda e: e[0])

    track_data = bytearray()
    last_tick = 0
    for tick, msg in events:
        delta = max(0, tick - last_tick)
        track_data.extend(_write_vlq(delta))
        track_data.extend(msg)
        last_tick = tick
    # End of track
    track_data.extend(b"\x00\xFF\x2F\x00")

    header = b"MThd" + struct.pack(">IHHH", 6, 0, 1, ticks_per_beat)
    track_chunk = b"MTrk" + struct.pack(">I", len(track_data)) + bytes(track_data)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(header + track_chunk)


def convert_audio_to_midi(input_path: Path, out_midi_path: Path) -> dict:
    """Convert monophonic or isolated melodic audio into a MIDI file."""
    ffmpeg = find_binary("ffmpeg")
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        tmp_wav = Path(tmp.name)

    try:
        proc = subprocess.run(
            [ffmpeg, "-y", "-i", str(input_path), "-ar", "22050", "-ac", "1", "-f", "wav", str(tmp_wav)],
            capture_output=True,
            text=True,
            check=False,
        )
        if proc.returncode != 0:
            raise RuntimeError(f"FFmpeg decode failed: {proc.stderr.strip()}")
        y, sr = librosa.load(str(tmp_wav), sr=22050, mono=True)
    finally:
        tmp_wav.unlink(missing_ok=True)

    hop_length = 512
    f0 = librosa.yin(y, fmin=librosa.note_to_hz("C2"), fmax=librosa.note_to_hz("C7"), sr=sr, hop_length=hop_length)
    rms = librosa.feature.rms(y=y, hop_length=hop_length)[0]
    times = librosa.frames_to_time(np.arange(len(f0)), sr=sr, hop_length=hop_length)

    rms_thresh = max(0.015, float(np.percentile(rms, 30)))
    notes: list[dict] = []
    cur_note: dict | None = None

    for i, freq in enumerate(f0):
        t = float(times[i])
        amp = float(rms[i]) if i < len(rms) else 0.0
        if amp < rms_thresh or not np.isfinite(freq) or freq <= 0:
            if cur_note is not None:
                if t - cur_note["start_sec"] >= 0.08:
                    cur_note["end_sec"] = round(t, 3)
                    notes.append(cur_note)
                cur_note = None
            continue

        midi_num = int(round(librosa.hz_to_midi(freq)))
        vel = int(np.clip(amp * 350, 40, 115))
        if cur_note is None:
            cur_note = {"midi_note": midi_num, "start_sec": round(t, 3), "end_sec": round(t + 0.1, 3), "velocity": vel}
        elif abs(cur_note["midi_note"] - midi_num) <= 1:
            cur_note["end_sec"] = round(t + 0.03, 3)
        else:
            if t - cur_note["start_sec"] >= 0.08:
                cur_note["end_sec"] = round(t, 3)
                notes.append(cur_note)
            cur_note = {"midi_note": midi_num, "start_sec": round(t, 3), "end_sec": round(t + 0.1, 3), "velocity": vel}

    if cur_note is not None and (cur_note["end_sec"] - cur_note["start_sec"]) >= 0.08:
        notes.append(cur_note)

    _write_midi_file(notes, out_midi_path)
    return {
        "note_count": len(notes),
        "size_kb": round(out_midi_path.stat().st_size / 1024, 2),
        "notes_preview": notes[:24],
    }
