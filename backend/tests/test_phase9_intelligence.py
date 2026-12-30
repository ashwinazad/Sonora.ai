"""Phase 9 — Music Intelligence Tests (BPM, Key, Beat Grid, Chords, Sections)."""

from __future__ import annotations

import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from ai_engine.analysis.music_intel import analyze_music_intelligence  # noqa: E402


def test_music_intelligence_analysis():
    sample_wav = BACKEND_DIR.parent / "storage" / "cache" / "test_mix.wav"
    assert sample_wav.exists()

    result = analyze_music_intelligence(sample_wav)
    assert result["is_estimated"] is True
    assert result["duration_sec"] == 10.0
    assert result["bpm_estimated"] > 0
    assert "Major" in result["key_estimated"] or "Minor" in result["key_estimated"]
    assert len(result["beats"]) > 0
    assert len(result["chords"]) > 0
    assert len(result["sections"]) >= 1
