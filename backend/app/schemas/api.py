"""SONORA AI — Pydantic API Schemas."""

from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    status: Literal["ok"]
    python_version: str
    torch_version: str
    cuda_available: bool
    gpu_name: str | None = None
    gpu_vram_gb: float | None = None
    gpu_vram_allocated_mb: float = 0.0
    ram_total_gb: float = 0.0
    ram_available_gb: float = 0.0
    ffmpeg_available: bool


class ModelCatalogItem(BaseModel):
    id: str
    name: str
    description: str
    stems: list[str]
    supports_6stem: bool
    est_vram_gb: float
    est_disk_mb: int
    cached: bool


class ImportedFileResponse(BaseModel):
    file_id: str
    original_filename: str
    stored_filename: str
    format: str
    duration_sec: float
    sample_rate: int
    channels: int
    file_size_bytes: int
    sha256: str
    duplicate: bool = False
    stream_url: str


class SeparationRequest(BaseModel):
    file_id: str
    mode: Literal["2stem", "4stem", "6stem"] = "4stem"
    model_name: str = "htdemucs"
    quality_preset: Literal["fast", "balanced", "high"] = "balanced"
    device: Literal["auto", "cuda", "cpu"] = "auto"
    segment_sec: int = Field(default=7, ge=4, le=15)
    force_rerun: bool = False


class StemOutput(BaseModel):
    stem: str
    size_kb: float
    stream_url: str


class JobResponse(BaseModel):
    job_id: str
    file_id: str
    job_type: Literal["separate"]
    mode: str
    model_name: str
    quality_preset: str = "balanced"
    device_requested: str
    device_used: str | None = None
    status: Literal["queued", "running", "completed", "failed", "cancelled"]
    progress: float = Field(ge=0.0, le=100.0)
    message: str = ""
    elapsed_sec: float | None = None
    peak_vram_mb: float | None = None
    reused_cache: bool = False
    fallback_reason: str | None = None
    error_message: str | None = None
    outputs: list[StemOutput] = Field(default_factory=list)
    created_at: str


class AudioEditRequest(BaseModel):
    file_id: str
    pitch_semitones: int = Field(default=0, ge=-12, le=12)
    tempo_rate: float = Field(default=1.0, ge=0.5, le=2.0)
    trim_start_sec: float = Field(default=0.0, ge=0.0)
    trim_end_sec: float = Field(default=0.0, ge=0.0)
    fade_in_sec: float = Field(default=0.0, ge=0.0, le=10.0)
    fade_out_sec: float = Field(default=0.0, ge=0.0, le=10.0)
    eq_low_db: float = Field(default=0.0, ge=-12.0, le=12.0)
    eq_mid_db: float = Field(default=0.0, ge=-12.0, le=12.0)
    eq_high_db: float = Field(default=0.0, ge=-12.0, le=12.0)
    echo_mix: float = Field(default=0.0, ge=0.0, le=0.8)
    echo_delay_ms: float = Field(default=280.0, ge=80.0, le=800.0)
    reverb_mix: float = Field(default=0.0, ge=0.0, le=0.8)
    normalize: bool = False


class AudioEditRenderResponse(BaseModel):
    render_id: str
    duration_sec: float
    sample_rate: int
    channels: int
    size_kb: float
    stream_url: str


class BeatItem(BaseModel):
    time_sec: float
    is_downbeat: bool


class ChordItem(BaseModel):
    start_sec: float
    end_sec: float
    chord: str
    confidence: float


class SectionItem(BaseModel):
    label: str
    start_sec: float
    end_sec: float


class MusicAnalysisRequest(BaseModel):
    file_id: str


class MusicAnalysisResponse(BaseModel):
    file_id: str
    duration_sec: float
    bpm_estimated: float
    key_estimated: str
    is_estimated: bool = True
    beats: list[BeatItem]
    chords: list[ChordItem]
    sections: list[SectionItem]


class LyricSegment(BaseModel):
    id: str
    start_sec: float
    end_sec: float
    text: str
    verified: bool = False


class TranscriptionRequest(BaseModel):
    file_id: str
    stem_job_id: str | None = None
    stem_name: str | None = None
    model_size: Literal["base", "small", "medium"] = "small"
    device: Literal["auto", "cuda", "cpu"] = "auto"
    language: str | None = None


class TranscriptionResponse(BaseModel):
    file_id: str
    language: str
    language_probability: float
    model_size: str
    device_used: str
    elapsed_sec: float
    segments: list[LyricSegment]


class EnhanceRequest(BaseModel):
    file_id: str
    denoise_strength: float = Field(default=0.6, ge=0.0, le=1.0)
    vocal_enhance: bool = True


class EnhanceResponse(BaseModel):
    enhance_id: str
    duration_sec: float
    sample_rate: int
    channels: int
    size_kb: float
    stream_url: str


class AudioToMidiRequest(BaseModel):
    file_id: str


class AudioToMidiResponse(BaseModel):
    midi_id: str
    note_count: int
    size_kb: float
    download_url: str


class BatchSeparateRequest(BaseModel):
    file_ids: list[str]
    mode: Literal["2stem", "4stem", "6stem"] = "4stem"
    model_name: str = "htdemucs"
    quality_preset: Literal["fast", "balanced", "high"] = "balanced"
    device: Literal["auto", "cuda", "cpu"] = "auto"
    segment_sec: int = Field(default=7, ge=4, le=15)


class ProjectCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    source_file_id: str
    duration_sec: float = 0.0
    mixer_state: list[dict] = Field(default_factory=list)
    edits_state: dict = Field(default_factory=dict)
    stems: list[dict] = Field(default_factory=list)


class ProjectUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    bpm_estimated: float | None = None
    bpm_verified: float | None = None
    key_estimated: str | None = None
    key_verified: str | None = None
    mixer_state: list[dict] | None = None
    edits_state: dict | None = None
    stems: list[dict] | None = None


class ProjectResponse(BaseModel):
    id: str
    name: str
    source_file_id: str
    duration_sec: float
    bpm_estimated: float | None = None
    bpm_verified: float | None = None
    key_estimated: str | None = None
    key_verified: str | None = None
    mixer_state: list[dict]
    edits_state: dict
    stems: list[dict]
    created_at: str
    updated_at: str
    last_opened_at: str


class StorageStatsResponse(BaseModel):
    imports_mb: float
    stems_mb: float
    cache_mb: float
    backups_mb: float
    total_mb: float


class CacheCleanupResponse(BaseModel):
    removed_files: int
    freed_mb: float


class StemMixItem(BaseModel):
    stem: str
    job_id: str
    volume: float = 1.0
    pan: float = 0.0
    muted: bool = False
    solo: bool = False


class ExportRequest(BaseModel):
    file_id: str | None = None
    stems: list[StemMixItem] = Field(default_factory=list)
    filename_base: str = "sonora_mix"
    format: Literal["wav", "mp3", "flac"] = "wav"
    mp3_bitrate: Literal["192k", "256k", "320k"] = "320k"
    master_volume: float = 1.0
    edits: dict | None = None


class ExportResponse(BaseModel):
    export_id: str
    filename: str
    format: str
    size_kb: float
    download_url: str
