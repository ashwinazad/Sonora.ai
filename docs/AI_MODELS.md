# AI Models & Hardware Compatibility — SONORA AI

All models are open-source, free for personal use, and tuned for **NVIDIA RTX 4050 (6 GB VRAM)** with automatic CPU fallback.

## 1. Model Catalog

| Model ID | Task | Framework | License | Est. Disk | Est. VRAM (Chunked) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `htdemucs` | 4-Stem Separation (Vocals, Drums, Bass, Other) | PyTorch (Demucs) | MIT | ~80 MB | ~2.0–3.0 GB |
| `htdemucs_ft` | Fine-Tuned 4-Stem Separation (Higher quality, 4x slower) | PyTorch (Demucs) | MIT | ~320 MB | ~2.5–3.5 GB |
| `htdemucs_6s` | 6-Stem Separation (+ Guitar, Piano) | PyTorch (Demucs) | MIT | ~100 MB | ~2.5–3.8 GB |
| `UVR-MDX-NET-Inst_HQ_3` | 2-Stem Vocal / Instrumental | ONNX (`audio-separator`) | MIT | ~60 MB | ~1.5–2.5 GB |
| `BS-RoFormer` / `Mel-Band-RoFormer` | High-Quality Vocal / Instrumental (optional) | PyTorch (`audio-separator`) | MIT | ~600–800 MB | ~3.5–4.8 GB |
| `faster-whisper-small` | Lyrics / Vocal Transcription (Default) | CTranslate2 | MIT | ~480 MB | ~1.0–1.5 GB |
| `faster-whisper-medium` | Lyrics Transcription (High Accuracy) | CTranslate2 | MIT | ~1.5 GB | ~2.2–3.0 GB |
| `DeepFilterNet3` | Background Noise Removal | PyTorch / Rust | MIT / Apache-2.0 | ~15 MB | < 0.5 GB |
| `basic-pitch` | Polyphonic Audio-to-MIDI | ONNX / TF-Lite | Apache-2.0 | ~20 MB | < 0.5 GB |

## 2. 6 GB VRAM Memory Management Rules

1. **Single Active Model:** Only one heavy AI model is loaded in VRAM at a time.
2. **Chunked Processing:** Long tracks are processed in overlapping segments (e.g., 7–10 second chunks for Demucs) to bound peak VRAM.
3. **Explicit Unloading:** After every job, the model reference is deleted, `gc.collect()` is called, and `torch.cuda.empty_cache()` frees VRAM.
4. **OOM Recovery:** If `torch.cuda.OutOfMemoryError` occurs, the engine retries with a smaller chunk size or falls back to CPU automatically.

## 3. Known Quality Limitations

- **6-Stem Guitar/Piano:** `htdemucs_6s` can exhibit bleed between guitar, piano, and synth/other stems.
- **Singing-Voice Transcription:** Whisper is trained primarily on speech; heavy reverb, vibrato, and layered harmonies reduce lyric accuracy compared to spoken audio. Transcribing the isolated vocal stem improves results.
- **Audio-to-MIDI:** `basic-pitch` performs best on clean, isolated monophonic or simple polyphonic stems rather than full mixes.
