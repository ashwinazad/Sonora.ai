# Feature Parity Matrix — Moises vs. SONORA AI

*Research Note:* Current Moises features were reviewed via public `moises.ai` documentation. Internal proprietary model architectures and Pro-tier cloud endpoints are not publicly documented. SONORA AI reproduces core workflows using local, free, open-source models and DSP.

| Moises Feature | Proposed SONORA AI Equivalent | Required Technology | Offline Availability | Hardware Compatibility | Difficulty | Expected Quality Limitations | Phase | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 2-stem & 4-stem separation | Vocal/Instrumental & 4-stem split | HTDemucs, MDX-Net | Full | RTX 4050 + CPU fallback | Medium | Minor bleed on dense mixes | Phase 2, 6 | Not started |
| 6-stem separation | Vocals, Drums, Bass, Guitar, Piano, Other | `htdemucs_6s` | Full | RTX 4050 + CPU fallback | Medium | Higher guitar/piano bleed | Phase 6 | Not started |
| Granular stems (lead/back vocals, drum parts) | Lead/backing vocal split & drum sub-stems (where supported) | BS-RoFormer / Mel-Band RoFormer | Full | Tight on 6 GB VRAM | High | Subset of Moises 27-stem Pro catalog | Phase 6, 11 | Not started |
| Multitrack stem mixer | Volume, mute, solo, pan, clipping meters | Web Audio API + WaveSurfer.js | Full | Low CPU/RAM | Medium | Requires strict clock sync | Phase 7 | Not started |
| Speed & pitch changer | Independent tempo & pitch shifting | `pyrubberband` / Web Audio | Full | Fast on CPU | Medium | Artifacts beyond ±6 semitones or <0.6x | Phase 8 | Not started |
| Audio editing (trim, loop, FX) | Trim, crop, A-B loop, EQ, reverb, echo, normalize | `pedalboard`, SciPy, Web Audio | Full | Fast on CPU | Medium | Non-destructive offline render for export | Phase 8 | Not started |
| BPM, beat grid & smart metronome | BPM/beat detection, editable grid, count-in | Librosa + Web Audio click | Full | Fast on CPU | Medium | Live/rubato tracks need manual grid tweak | Phase 9 | Not started |
| Key & real-time chord timeline | Key, chord detection, auto-transpose on pitch change | Librosa chroma + chord matching | Full | Fast on CPU | High | Extended/jazz chords approximate | Phase 9 | Not started |
| AI lyric transcription | Timestamped lyrics, auto-scroll, edit, SRT/LRC/TXT | `faster-whisper` | Full | RTX 4050 + CPU | Medium | Lower accuracy on heavy vibrato/reverb | Phase 10 | Not started |
| Noise removal & vocal enhance | Denoise & vocal clarity | `DeepFilterNet` | Full | Lightweight | Medium | Heavy denoise can sound metallic | Phase 11 | Not started |
| Audio-to-MIDI | Stem-to-MIDI export | `basic-pitch` | Full | Lightweight | Medium | Best on isolated single instruments | Phase 11 | Not started |
| AI Mastering | Rule-based/DSP mastering chain (EQ, comp, limiter, LUFS) | `pedalboard`, `pyloudnorm` | Full | Fast on CPU | Medium | DSP-based rather than generative cloud AI | Phase 8, 13 | Not started |
| Voice Studio (voice swapping) | Out of scope | RVC / So-VITS | N/A | Heavy VRAM & licensing risk | Very High | Deferred | Deferred | Deferred |
| Generative stem creation | Out of scope | MusicGen / Stable Audio | N/A | Exceeds 6 GB VRAM comfort | Very High | Deferred | Deferred | Deferred |
