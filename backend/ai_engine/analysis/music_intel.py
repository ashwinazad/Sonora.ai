"""
SONORA AI — Phase 9 Music Intelligence Engine

Provides local BPM detection, beat grid extraction, musical key detection,
chord timeline recognition, and structural section markers using Librosa.
All outputs are marked as estimated until verified by the user.
"""

from __future__ import annotations

import subprocess
import tempfile
from pathlib import Path

import librosa
import numpy as np

from app.core.config import find_binary

PITCH_CLASSES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]

# Krumhansl-Schmuckler key profiles
MAJOR_PROFILE = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
MINOR_PROFILE = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])


def _build_chord_templates() -> tuple[list[str], np.ndarray]:
    names: list[str] = []
    templates: list[np.ndarray] = []
    for root_idx, root in enumerate(PITCH_CLASSES):
        maj = np.zeros(12, dtype=np.float32)
        maj[[root_idx, (root_idx + 4) % 12, (root_idx + 7) % 12]] = 1.0
        maj /= np.linalg.norm(maj)
        names.append(root)
        templates.append(maj)

        min_t = np.zeros(12, dtype=np.float32)
        min_t[[root_idx, (root_idx + 3) % 12, (root_idx + 7) % 12]] = 1.0
        min_t /= np.linalg.norm(min_t)
        names.append(f"{root}m")
        templates.append(min_t)
    return names, np.vstack(templates)


CHORD_NAMES, CHORD_TEMPLATES = _build_chord_templates()


def _load_mono_22k(input_path: Path) -> tuple[np.ndarray, int]:
    """Decode any audio file to 22050 Hz mono float32 using FFmpeg."""
    ffmpeg = find_binary("ffmpeg")
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        tmp_wav = Path(tmp.name)
    try:
        proc = subprocess.run(
            [
                ffmpeg,
                "-y",
                "-i",
                str(input_path),
                "-ar",
                "22050",
                "-ac",
                "1",
                "-f",
                "wav",
                str(tmp_wav),
            ],
            capture_output=True,
            text=True,
            check=False,
        )
        if proc.returncode != 0:
            raise RuntimeError(f"FFmpeg decode failed: {proc.stderr.strip()}")
        y, sr = librosa.load(str(tmp_wav), sr=22050, mono=True)
        return y, sr
    finally:
        tmp_wav.unlink(missing_ok=True)


def _detect_key(chroma_mean: np.ndarray) -> str:
    best_score = -1e9
    best_key = "C Major"
    for i, root in enumerate(PITCH_CLASSES):
        maj_corr = float(np.corrcoef(chroma_mean, np.roll(MAJOR_PROFILE, i))[0, 1])
        if maj_corr > best_score:
            best_score = maj_corr
            best_key = f"{root} Major"
        min_corr = float(np.corrcoef(chroma_mean, np.roll(MINOR_PROFILE, i))[0, 1])
        if min_corr > best_score:
            best_score = min_corr
            best_key = f"{root} Minor"
    return best_key


def analyze_music_intelligence(input_path: Path) -> dict:
    """Analyze BPM, beats, musical key, chord timeline, and section markers."""
    y, sr = _load_mono_22k(input_path)
    duration_sec = round(float(len(y) / sr), 3)

    # 1. BPM & Beat Grid
    tempo, beat_frames = librosa.beat.beat_track(y=y, sr=sr)
    bpm_val = float(np.atleast_1d(tempo)[0]) if np.size(tempo) > 0 else 120.0
    beat_times = librosa.frames_to_time(beat_frames, sr=sr).tolist()
    beats = [
        {
            "time_sec": round(float(t), 3),
            "is_downbeat": (idx % 4 == 0),
        }
        for idx, t in enumerate(beat_times)
    ]

    # 2. Chroma for Key & Chords
    hop_length = 2048
    chroma = librosa.feature.chroma_cqt(y=y, sr=sr, hop_length=hop_length)
    chroma_mean = np.mean(chroma, axis=1)
    estimated_key = _detect_key(chroma_mean)

    # 3. Chord Timeline (0.5s windows merged into contiguous segments)
    frame_times = librosa.frames_to_time(
        np.arange(chroma.shape[1]), sr=sr, hop_length=hop_length
    )
    step_sec = 0.5
    raw_chords: list[tuple[float, float, str, float]] = []
    t = 0.0
    while t < duration_sec:
        t_end = min(duration_sec, t + step_sec)
        mask = (frame_times >= t) & (frame_times < t_end)
        if np.any(mask):
            vec = np.mean(chroma[:, mask], axis=1)
            norm = np.linalg.norm(vec)
            if norm > 1e-6:
                vec_n = vec / norm
                sims = CHORD_TEMPLATES @ vec_n
                best_idx = int(np.argmax(sims))
                chord_label = CHORD_NAMES[best_idx]
                conf = round(float(sims[best_idx]), 3)
            else:
                chord_label = "N"
                conf = 0.0
            raw_chords.append((t, t_end, chord_label, conf))
        t += step_sec

    chords: list[dict] = []
    for start_s, end_s, label, conf in raw_chords:
        if chords and chords[-1]["chord"] == label:
            chords[-1]["end_sec"] = round(end_s, 3)
            chords[-1]["confidence"] = round(
                (chords[-1]["confidence"] + conf) / 2.0, 3
            )
        else:
            chords.append(
                {
                    "start_sec": round(start_s, 3),
                    "end_sec": round(end_s, 3),
                    "chord": label,
                    "confidence": conf,
                }
            )

    # 4. Structural Section Markers
    n_frames = chroma.shape[1]
    k_sections = max(2, min(6, int(duration_sec // 15) + 2))
    sections: list[dict] = []
    if n_frames >= k_sections * 2:
        bounds = librosa.segment.agglomerative(chroma, k_sections)
        bound_times = sorted(
            set([0.0] + [round(float(librosa.frames_to_time(b, sr=sr, hop_length=hop_length)), 2) for b in bounds])
        )
        for idx, start_t in enumerate(bound_times):
            end_t = bound_times[idx + 1] if idx + 1 < len(bound_times) else duration_sec
            if end_t > start_t:
                sections.append(
                    {
                        "label": f"Section {idx + 1}",
                        "start_sec": start_t,
                        "end_sec": round(end_t, 2),
                    }
                )
    else:
        sections.append({"label": "Section 1", "start_sec": 0.0, "end_sec": duration_sec})

    return {
        "duration_sec": duration_sec,
        "bpm_estimated": round(bpm_val, 1),
        "key_estimated": estimated_key,
        "is_estimated": True,
        "beats": beats,
        "chords": chords,
        "sections": sections,
    }
