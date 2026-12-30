"""
SONORA AI — Serialized AI Job Queue (6 GB VRAM Discipline + Stem Caching)

Ensures at most ONE heavy AI job runs at a time, tracks live progress,
supports cooperative cancellation, reuses cached stems when identical inputs
exist, and unloads models after each job.
"""

from __future__ import annotations

import gc
import json
import os
import queue
import threading
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import soundfile as sf
import torch
from demucs.apply import apply_model
from demucs.pretrained import get_model

from ai_engine.prototype_separate import decode_audio
from app.core.config import MODELS_DIR, STEMS_DIR, ensure_directories
from app.schemas.api import JobResponse, SeparationRequest, StemOutput
from app.services.audio_import import get_imported_file

CACHE_INDEX_FILE = STEMS_DIR / "cache_index.json"

PRESET_SHIFTS = {
    "fast": 0,
    "balanced": 1,
    "high": 2,
}


class JobCancelledError(Exception):
    """Raised when a user cancels an active job."""


def _load_cache_index() -> dict[str, list[dict]]:
    ensure_directories()
    if CACHE_INDEX_FILE.exists():
        try:
            return json.loads(CACHE_INDEX_FILE.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}


def _save_cache_index(index: dict[str, list[dict]]) -> None:
    ensure_directories()
    CACHE_INDEX_FILE.write_text(json.dumps(index, indent=2), encoding="utf-8")


def _cache_key(sha256: str, model_name: str, mode: str, quality_preset: str) -> str:
    return f"{sha256}:{model_name}:{mode}:{quality_preset}"


class AIJobManager:
    def __init__(self) -> None:
        self._jobs: dict[str, JobResponse] = {}
        self._cancel_flags: dict[str, threading.Event] = {}
        self._queue: queue.Queue[tuple[str, SeparationRequest]] = queue.Queue()
        self._lock = threading.Lock()
        self._worker = threading.Thread(target=self._worker_loop, daemon=True)
        self._worker.start()

    def enqueue_separation(self, req: SeparationRequest) -> JobResponse:
        media = get_imported_file(req.file_id)
        if not media:
            raise FileNotFoundError(f"Imported file '{req.file_id}' not found.")

        # Automatically use htdemucs_6s when 6stem mode is requested
        effective_model = "htdemucs_6s" if req.mode == "6stem" else req.model_name
        req = req.model_copy(update={"model_name": effective_model})

        job_id = str(uuid.uuid4())
        now_iso = datetime.now(timezone.utc).isoformat()

        # Check stem cache before queueing heavy GPU work
        if not req.force_rerun:
            key = _cache_key(media["sha256"], effective_model, req.mode, req.quality_preset)
            index = _load_cache_index()
            cached_entries = index.get(key)
            if cached_entries and all(
                (STEMS_DIR / item["rel_path"]).exists() for item in cached_entries
            ):
                outputs = [
                    StemOutput(
                        stem=item["stem"],
                        size_kb=item["size_kb"],
                        stream_url=item["stream_url"],
                    )
                    for item in cached_entries
                ]
                job = JobResponse(
                    job_id=job_id,
                    file_id=req.file_id,
                    job_type="separate",
                    mode=req.mode,
                    model_name=effective_model,
                    quality_preset=req.quality_preset,
                    device_requested=req.device,
                    device_used="cache",
                    status="completed",
                    progress=100.0,
                    message="Reused previously generated stems from local cache",
                    elapsed_sec=0.0,
                    peak_vram_mb=0.0,
                    reused_cache=True,
                    outputs=outputs,
                    created_at=now_iso,
                )
                with self._lock:
                    self._jobs[job_id] = job
                return job

        job = JobResponse(
            job_id=job_id,
            file_id=req.file_id,
            job_type="separate",
            mode=req.mode,
            model_name=effective_model,
            quality_preset=req.quality_preset,
            device_requested=req.device,
            status="queued",
            progress=0.0,
            message="Queued for AI processing",
            created_at=now_iso,
        )
        with self._lock:
            self._jobs[job_id] = job
            self._cancel_flags[job_id] = threading.Event()
        self._queue.put((job_id, req))
        return job

    def get_job(self, job_id: str) -> JobResponse | None:
        with self._lock:
            return self._jobs.get(job_id)

    def list_jobs(self) -> list[JobResponse]:
        with self._lock:
            return sorted(self._jobs.values(), key=lambda j: j.created_at, reverse=True)

    def cancel_job(self, job_id: str) -> JobResponse | None:
        with self._lock:
            job = self._jobs.get(job_id)
            if not job:
                return None
            if job.status in ("completed", "failed", "cancelled"):
                return job
            self._cancel_flags[job_id].set()
            if job.status == "queued":
                job.status = "cancelled"
                job.message = "Cancelled while queued"
            else:
                job.message = "Cancellation requested..."
            return job

    def _update(self, job_id: str, **kwargs) -> None:
        with self._lock:
            job = self._jobs[job_id]
            for k, v in kwargs.items():
                setattr(job, k, v)

    def _check_cancel(self, job_id: str) -> None:
        if self._cancel_flags[job_id].is_set():
            raise JobCancelledError("Cancelled by user.")

    def _worker_loop(self) -> None:
        while True:
            job_id, req = self._queue.get()
            try:
                if self._cancel_flags[job_id].is_set():
                    self._update(job_id, status="cancelled", message="Cancelled before start")
                    continue
                self._run_separation_job(job_id, req)
            except JobCancelledError:
                self._update(job_id, status="cancelled", message="Cancelled by user")
            except Exception as exc:
                self._update(
                    job_id,
                    status="failed",
                    message="Separation failed",
                    error_message=str(exc),
                )
            finally:
                self._queue.task_done()

    def _run_separation_job(self, job_id: str, req: SeparationRequest) -> None:
        ensure_directories()
        os.environ.setdefault("TORCH_HOME", str(MODELS_DIR))

        media = get_imported_file(req.file_id)
        if not media:
            raise FileNotFoundError(f"Source file {req.file_id} missing.")
        input_path = Path(media["stored_path"])

        self._update(
            job_id,
            status="running",
            progress=10.0,
            message=f"Loading {req.model_name}...",
        )
        self._check_cancel(job_id)

        target_device = (
            "cuda"
            if (req.device == "auto" and torch.cuda.is_available()) or req.device == "cuda"
            else "cpu"
        )
        if req.device == "cuda" and not torch.cuda.is_available():
            target_device = "cpu"

        model = get_model(req.model_name)
        model.eval()
        target_sr = model.samplerate
        target_channels = model.audio_channels
        source_names = list(model.sources)
        shifts = PRESET_SHIFTS.get(req.quality_preset, 1)

        self._update(job_id, progress=25.0, message="Decoding audio stream...")
        self._check_cancel(job_id)

        waveform, sr = decode_audio(input_path, target_sr, target_channels)
        ref = waveform.mean(0)
        waveform_norm = (waveform - ref.mean()) / (ref.std() + 1e-8)
        mix = waveform_norm.unsqueeze(0)

        device_used = target_device
        peak_vram_mb = 0.0
        fallback_reason = None
        start_time = time.perf_counter()

        self._update(
            job_id,
            progress=40.0,
            message=f"Separating ({req.mode}, {req.quality_preset}) on {device_used.upper()}...",
        )
        self._check_cancel(job_id)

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
                            shifts=shifts,
                            split=True,
                            overlap=0.25,
                            segment=req.segment_sec,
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
                            shifts=shifts,
                            split=True,
                            overlap=0.25,
                            segment=req.segment_sec,
                            progress=False,
                        )
            else:
                model.to("cpu")
                with torch.no_grad():
                    estimates = apply_model(
                        model,
                        mix.cpu(),
                        device="cpu",
                        shifts=shifts,
                        split=True,
                        overlap=0.25,
                        segment=req.segment_sec,
                        progress=False,
                    )
        finally:
            del model
            gc.collect()
            if torch.cuda.is_available():
                torch.cuda.empty_cache()

        self._check_cancel(job_id)
        self._update(job_id, progress=85.0, message="Writing separated stem WAVs...")

        estimates = estimates[0] * (ref.std() + 1e-8) + ref.mean()
        stem_tensors = {name: estimates[idx] for idx, name in enumerate(source_names)}

        if req.mode == "2stem":
            vocals = stem_tensors["vocals"]
            no_vocals = sum(t for k, t in stem_tensors.items() if k != "vocals")
            outputs_to_write = {"vocals": vocals, "no_vocals": no_vocals}
        else:
            outputs_to_write = stem_tensors

        job_stem_dir = STEMS_DIR / job_id
        job_stem_dir.mkdir(parents=True, exist_ok=True)
        outputs: list[StemOutput] = []
        cache_records: list[dict] = []

        for stem_name, tensor in outputs_to_write.items():
            out_path = job_stem_dir / f"{stem_name}.wav"
            audio_np = np.clip(tensor.numpy().T, -1.0, 1.0)
            sf.write(str(out_path), audio_np, sr, subtype="PCM_16")
            size_kb = round(out_path.stat().st_size / 1024, 1)
            stream_url = f"/api/v1/stems/{job_id}/{stem_name}"
            outputs.append(StemOutput(stem=stem_name, size_kb=size_kb, stream_url=stream_url))
            cache_records.append(
                {
                    "stem": stem_name,
                    "size_kb": size_kb,
                    "stream_url": stream_url,
                    "rel_path": f"{job_id}/{stem_name}.wav",
                }
            )

        # Save to stem cache index
        key = _cache_key(media["sha256"], req.model_name, req.mode, req.quality_preset)
        index = _load_cache_index()
        index[key] = cache_records
        _save_cache_index(index)

        elapsed_sec = round(time.perf_counter() - start_time, 2)
        self._update(
            job_id,
            status="completed",
            progress=100.0,
            message="Separation completed",
            device_used=device_used,
            elapsed_sec=elapsed_sec,
            peak_vram_mb=peak_vram_mb,
            outputs=outputs,
            fallback_reason=fallback_reason,
        )


job_manager = AIJobManager()
