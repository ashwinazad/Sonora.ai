"""SONORA AI — FastAPI v1 Routes."""

from __future__ import annotations

import sys
import uuid
from pathlib import Path

import psutil
import torch
from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import FileResponse

from ai_engine.analysis.audio_to_midi import convert_audio_to_midi
from ai_engine.analysis.music_intel import analyze_music_intelligence
from ai_engine.enhancement.denoise import enhance_audio
from ai_engine.model_manager import list_models
from ai_engine.transcription.lyrics_engine import transcribe_audio_lyrics
from audio_engine.dsp import render_edited_audio
from audio_engine.exporter import export_mix_or_edit, export_stems_bundle_zip
from app.core.config import CACHE_DIR, MODELS_DIR, STEMS_DIR, STORAGE_ROOT, find_binary
from app.database.db import (
    cleanup_temp_cache,
    create_project,
    create_project_backup,
    delete_project,
    get_project,
    get_storage_stats,
    list_projects,
    update_project,
)
from app.schemas.api import (
    AudioEditRenderResponse,
    AudioEditRequest,
    AudioToMidiRequest,
    AudioToMidiResponse,
    BatchSeparateRequest,
    CacheCleanupResponse,
    EnhanceRequest,
    EnhanceResponse,
    ExportRequest,
    ExportResponse,
    HealthResponse,
    ImportedFileResponse,
    JobResponse,
    ModelCatalogItem,
    MusicAnalysisRequest,
    MusicAnalysisResponse,
    ProjectCreateRequest,
    ProjectResponse,
    ProjectUpdateRequest,
    SeparationRequest,
    StorageStatsResponse,
    TranscriptionRequest,
    TranscriptionResponse,
)
from app.services.audio_import import get_imported_file, save_uploaded_media
from app.workers.job_queue import job_manager

router = APIRouter(prefix="/api/v1")


@router.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    cuda_ok = torch.cuda.is_available()
    gpu_name = None
    gpu_vram_gb = None
    gpu_vram_alloc_mb = 0.0
    if cuda_ok:
        props = torch.cuda.get_device_properties(0)
        gpu_name = props.name
        gpu_vram_gb = round(props.total_memory / (1024**3), 2)
        gpu_vram_alloc_mb = round(torch.cuda.memory_allocated(0) / (1024**2), 2)

    vm = psutil.virtual_memory()
    try:
        find_binary("ffmpeg")
        ffmpeg_ok = True
    except FileNotFoundError:
        ffmpeg_ok = False

    return HealthResponse(
        status="ok",
        python_version=sys.version.split()[0],
        torch_version=torch.__version__,
        cuda_available=cuda_ok,
        gpu_name=gpu_name,
        gpu_vram_gb=gpu_vram_gb,
        gpu_vram_allocated_mb=gpu_vram_alloc_mb,
        ram_total_gb=round(vm.total / (1024**3), 2),
        ram_available_gb=round(vm.available / (1024**3), 2),
        ffmpeg_available=ffmpeg_ok,
    )


@router.get("/models", response_model=list[ModelCatalogItem])
def get_models() -> list[ModelCatalogItem]:
    return [ModelCatalogItem(**m) for m in list_models(MODELS_DIR)]


@router.post("/import", response_model=ImportedFileResponse)
async def import_audio(file: UploadFile = File(...)) -> ImportedFileResponse:
    try:
        return await save_uploaded_media(file)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/audio/{file_id}/stream")
def stream_imported_audio(file_id: str) -> FileResponse:
    media = get_imported_file(file_id)
    if not media:
        raise HTTPException(status_code=404, detail="Audio file not found.")
    path = Path(media["stored_path"])
    if not path.exists():
        raise HTTPException(status_code=404, detail="Stored audio file missing on disk.")
    return FileResponse(path, filename=media["stored_filename"])


@router.post("/jobs/separate", response_model=JobResponse)
def start_separation(req: SeparationRequest) -> JobResponse:
    try:
        return job_manager.enqueue_separation(req)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/jobs", response_model=list[JobResponse])
def list_jobs() -> list[JobResponse]:
    return job_manager.list_jobs()


@router.get("/jobs/{job_id}", response_model=JobResponse)
def get_job(job_id: str) -> JobResponse:
    job = job_manager.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    return job


@router.post("/jobs/{job_id}/cancel", response_model=JobResponse)
def cancel_job(job_id: str) -> JobResponse:
    job = job_manager.cancel_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    return job


@router.get("/stems/{job_id}/{stem_name}")
def stream_stem(job_id: str, stem_name: str) -> FileResponse:
    safe_stem = Path(stem_name).name
    stem_path = (STEMS_DIR / job_id / f"{safe_stem}.wav").resolve()
    if not str(stem_path).startswith(str(STEMS_DIR.resolve())) or not stem_path.exists():
        raise HTTPException(status_code=404, detail="Stem file not found.")
    return FileResponse(stem_path, media_type="audio/wav", filename=f"{safe_stem}.wav")


@router.post("/audio/render-edits", response_model=AudioEditRenderResponse)
def render_edits(req: AudioEditRequest) -> AudioEditRenderResponse:
    media = get_imported_file(req.file_id)
    if not media:
        raise HTTPException(status_code=404, detail="Source audio file not found.")
    render_id = str(uuid.uuid4())
    out_path = CACHE_DIR / "rendered" / f"{render_id}.wav"
    meta = render_edited_audio(
        Path(media["stored_path"]),
        out_path,
        pitch_semitones=req.pitch_semitones,
        tempo_rate=req.tempo_rate,
        trim_start_sec=req.trim_start_sec,
        trim_end_sec=req.trim_end_sec,
        fade_in_sec=req.fade_in_sec,
        fade_out_sec=req.fade_out_sec,
        eq_low_db=req.eq_low_db,
        eq_mid_db=req.eq_mid_db,
        eq_high_db=req.eq_high_db,
        echo_mix=req.echo_mix,
        echo_delay_ms=req.echo_delay_ms,
        reverb_mix=req.reverb_mix,
        normalize=req.normalize,
    )
    return AudioEditRenderResponse(
        render_id=render_id,
        duration_sec=meta["duration_sec"],
        sample_rate=meta["sample_rate"],
        channels=meta["channels"],
        size_kb=meta["size_kb"],
        stream_url=f"/api/v1/audio/rendered/{render_id}",
    )


@router.get("/audio/rendered/{render_id}")
def stream_rendered_audio(render_id: str) -> FileResponse:
    safe_id = Path(render_id).name
    out_path = (CACHE_DIR / "rendered" / f"{safe_id}.wav").resolve()
    rendered_root = (CACHE_DIR / "rendered").resolve()
    if not str(out_path).startswith(str(rendered_root)) or not out_path.exists():
        raise HTTPException(status_code=404, detail="Rendered audio not found.")
    return FileResponse(out_path, media_type="audio/wav", filename=f"{safe_id}.wav")


@router.post("/analyze", response_model=MusicAnalysisResponse)
def analyze_track(req: MusicAnalysisRequest) -> MusicAnalysisResponse:
    media = get_imported_file(req.file_id)
    if not media:
        raise HTTPException(status_code=404, detail="Source audio file not found.")
    result = analyze_music_intelligence(Path(media["stored_path"]))
    return MusicAnalysisResponse(file_id=req.file_id, **result)


@router.post("/transcribe", response_model=TranscriptionResponse)
def transcribe_lyrics(req: TranscriptionRequest) -> TranscriptionResponse:
    target_path: Path | None = None
    if req.stem_job_id and req.stem_name:
        safe_stem = Path(req.stem_name).name
        candidate = (STEMS_DIR / req.stem_job_id / f"{safe_stem}.wav").resolve()
        if str(candidate).startswith(str(STEMS_DIR.resolve())) and candidate.exists():
            target_path = candidate

    if target_path is None:
        media = get_imported_file(req.file_id)
        if not media:
            raise HTTPException(status_code=404, detail="Source audio file not found.")
        target_path = Path(media["stored_path"])

    result = transcribe_audio_lyrics(
        target_path,
        model_size=req.model_size,
        device_pref=req.device,
        language=req.language,
    )
    return TranscriptionResponse(file_id=req.file_id, **result)


@router.post("/tools/enhance", response_model=EnhanceResponse)
def run_enhance_audio(req: EnhanceRequest) -> EnhanceResponse:
    media = get_imported_file(req.file_id)
    if not media:
        raise HTTPException(status_code=404, detail="Source audio file not found.")
    enhance_id = str(uuid.uuid4())
    out_path = CACHE_DIR / "enhanced" / f"{enhance_id}.wav"
    meta = enhance_audio(
        Path(media["stored_path"]),
        out_path,
        denoise_strength=req.denoise_strength,
        vocal_enhance=req.vocal_enhance,
    )
    return EnhanceResponse(
        enhance_id=enhance_id,
        stream_url=f"/api/v1/tools/enhanced/{enhance_id}",
        **meta,
    )


@router.get("/tools/enhanced/{enhance_id}")
def stream_enhanced(enhance_id: str) -> FileResponse:
    safe_id = Path(enhance_id).name
    out_path = (CACHE_DIR / "enhanced" / f"{safe_id}.wav").resolve()
    root = (CACHE_DIR / "enhanced").resolve()
    if not str(out_path).startswith(str(root)) or not out_path.exists():
        raise HTTPException(status_code=404, detail="Enhanced audio not found.")
    return FileResponse(out_path, media_type="audio/wav", filename=f"enhanced_{safe_id}.wav")


@router.post("/tools/audio-to-midi", response_model=AudioToMidiResponse)
def run_audio_to_midi(req: AudioToMidiRequest) -> AudioToMidiResponse:
    media = get_imported_file(req.file_id)
    if not media:
        raise HTTPException(status_code=404, detail="Source audio file not found.")
    midi_id = str(uuid.uuid4())
    out_path = CACHE_DIR / "midi" / f"{midi_id}.mid"
    res = convert_audio_to_midi(Path(media["stored_path"]), out_path)
    return AudioToMidiResponse(
        midi_id=midi_id,
        note_count=res["note_count"],
        size_kb=res["size_kb"],
        download_url=f"/api/v1/tools/midi/{midi_id}",
    )


@router.get("/tools/midi/{midi_id}")
def download_midi(midi_id: str) -> FileResponse:
    safe_id = Path(midi_id).name
    out_path = (CACHE_DIR / "midi" / f"{safe_id}.mid").resolve()
    root = (CACHE_DIR / "midi").resolve()
    if not str(out_path).startswith(str(root)) or not out_path.exists():
        raise HTTPException(status_code=404, detail="MIDI file not found.")
    return FileResponse(out_path, media_type="audio/midi", filename=f"sonora_{safe_id}.mid")


@router.post("/jobs/batch-separate", response_model=list[JobResponse])
def batch_separate(req: BatchSeparateRequest) -> list[JobResponse]:
    jobs: list[JobResponse] = []
    for fid in req.file_ids:
        try:
            job = job_manager.enqueue_separation(
                SeparationRequest(
                    file_id=fid,
                    mode=req.mode,
                    model_name=req.model_name,
                    quality_preset=req.quality_preset,
                    device=req.device,
                    segment_sec=req.segment_sec,
                )
            )
            jobs.append(job)
        except FileNotFoundError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
    return jobs


@router.get("/projects", response_model=list[ProjectResponse])
def api_list_projects(search: str = "", sort: str = "recent") -> list[ProjectResponse]:
    return [ProjectResponse(**p) for p in list_projects(search=search, sort=sort)]


@router.post("/projects", response_model=ProjectResponse)
def api_create_project(req: ProjectCreateRequest) -> ProjectResponse:
    proj = create_project(
        name=req.name,
        source_file_id=req.source_file_id,
        duration_sec=req.duration_sec,
        mixer_state=req.mixer_state,
        edits_state=req.edits_state,
        stems=req.stems,
    )
    return ProjectResponse(**proj)


@router.get("/projects/{project_id}", response_model=ProjectResponse)
def api_get_project(project_id: str) -> ProjectResponse:
    proj = get_project(project_id)
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")
    return ProjectResponse(**proj)


@router.patch("/projects/{project_id}", response_model=ProjectResponse)
def api_update_project(project_id: str, req: ProjectUpdateRequest) -> ProjectResponse:
    proj = update_project(project_id, req.model_dump(exclude_unset=True))
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")
    return ProjectResponse(**proj)


@router.delete("/projects/{project_id}")
def api_delete_project(project_id: str) -> dict:
    if not delete_project(project_id):
        raise HTTPException(status_code=404, detail="Project not found.")
    return {"deleted": True, "project_id": project_id}


@router.post("/projects/{project_id}/backup")
def api_backup_project(project_id: str) -> FileResponse:
    zip_path = create_project_backup(project_id)
    if not zip_path or not zip_path.exists():
        raise HTTPException(status_code=404, detail="Project not found.")
    return FileResponse(zip_path, media_type="application/zip", filename=zip_path.name)


@router.get("/storage/stats", response_model=StorageStatsResponse)
def api_storage_stats() -> StorageStatsResponse:
    return StorageStatsResponse(**get_storage_stats())


@router.post("/storage/cleanup", response_model=CacheCleanupResponse)
def api_storage_cleanup() -> CacheCleanupResponse:
    return CacheCleanupResponse(**cleanup_temp_cache())


@router.post("/export", response_model=ExportResponse)
def api_export_audio(req: ExportRequest) -> ExportResponse:
    source_path: Path | None = None
    if req.file_id:
        media = get_imported_file(req.file_id)
        if media:
            source_path = Path(media["stored_path"])

    stem_items: list[dict] = []
    for s in req.stems:
        safe_stem = Path(s.stem).name
        stem_path = (STEMS_DIR / s.job_id / f"{safe_stem}.wav").resolve()
        if str(stem_path).startswith(str(STEMS_DIR.resolve())) and stem_path.exists():
            stem_items.append(
                {
                    "stem": safe_stem,
                    "path": stem_path,
                    "volume": s.volume,
                    "pan": s.pan,
                    "muted": s.muted,
                    "solo": s.solo,
                }
            )

    export_id = str(uuid.uuid4())
    out_dir = STORAGE_ROOT / "exports" / export_id
    out_file = export_mix_or_edit(
        source_path,
        stem_items,
        out_dir,
        filename_base=req.filename_base,
        fmt=req.format,
        mp3_bitrate=req.mp3_bitrate,
        master_volume=req.master_volume,
        edits=req.edits,
    )
    return ExportResponse(
        export_id=export_id,
        filename=out_file.name,
        format=req.format,
        size_kb=round(out_file.stat().st_size / 1024, 1),
        download_url=f"/api/v1/exports/{export_id}/{out_file.name}",
    )


@router.post("/export/batch-stems", response_model=ExportResponse)
def api_export_batch_stems(req: ExportRequest) -> ExportResponse:
    stem_items: list[dict] = []
    for s in req.stems:
        safe_stem = Path(s.stem).name
        stem_path = (STEMS_DIR / s.job_id / f"{safe_stem}.wav").resolve()
        if str(stem_path).startswith(str(STEMS_DIR.resolve())) and stem_path.exists():
            stem_items.append({"stem": safe_stem, "path": stem_path})

    if not stem_items:
        raise HTTPException(status_code=400, detail="No valid stems selected for batch export.")

    export_id = str(uuid.uuid4())
    out_zip = STORAGE_ROOT / "exports" / export_id / f"{req.filename_base}_stems.zip"
    export_stems_bundle_zip(
        stem_items,
        out_zip,
        fmt=req.format,
        mp3_bitrate=req.mp3_bitrate,
    )
    return ExportResponse(
        export_id=export_id,
        filename=out_zip.name,
        format="zip",
        size_kb=round(out_zip.stat().st_size / 1024, 1),
        download_url=f"/api/v1/exports/{export_id}/{out_zip.name}",
    )


@router.get("/exports/{export_id}/{filename}")
def api_download_export(export_id: str, filename: str) -> FileResponse:
    safe_name = Path(filename).name
    exports_root = (STORAGE_ROOT / "exports").resolve()
    target = (exports_root / export_id / safe_name).resolve()
    if not str(target).startswith(str(exports_root)) or not target.exists():
        raise HTTPException(status_code=404, detail="Export file not found.")
    return FileResponse(target, filename=safe_name)
