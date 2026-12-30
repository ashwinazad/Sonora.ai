export let API_BASE = "http://127.0.0.1:8000/api/v1";
let SESSION_TOKEN = "";

declare global {
  interface Window {
    sonoraDesktop?: {
      isElectron: boolean;
      getBackendConfig: () => Promise<{ apiBase: string; token: string }>;
      openAudioDialog: () => Promise<string | null>;
    };
  }
}

export async function initDesktopApiConfig(): Promise<void> {
  if (window.sonoraDesktop?.isElectron) {
    const cfg = await window.sonoraDesktop.getBackendConfig();
    API_BASE = cfg.apiBase;
    SESSION_TOKEN = cfg.token;
  }
}

const originalFetch = window.fetch.bind(window);
window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
  if (SESSION_TOKEN) {
    const headers = new Headers(init?.headers);
    headers.set("X-Sonora-Token", SESSION_TOKEN);
    return originalFetch(input, { ...init, headers });
  }
  return originalFetch(input, init);
};

export interface HealthInfo {
  status: "ok";
  python_version: string;
  torch_version: string;
  cuda_available: boolean;
  gpu_name: string | null;
  gpu_vram_gb: number | null;
  ffmpeg_available: boolean;
}

export interface BackendImportedFile {
  file_id: string;
  original_filename: string;
  stored_filename: string;
  format: string;
  duration_sec: number;
  sample_rate: number;
  channels: number;
  file_size_bytes: number;
  sha256: string;
  duplicate: boolean;
  stream_url: string;
}

export interface ModelCatalogItem {
  id: string;
  name: string;
  description: string;
  stems: string[];
  supports_6stem: boolean;
  est_vram_gb: number;
  est_disk_mb: number;
  cached: boolean;
}

export interface StemOutput {
  stem: string;
  size_kb: number;
  stream_url: string;
}

export interface SeparationJob {
  job_id: string;
  file_id: string;
  job_type: "separate";
  mode: string;
  model_name: string;
  quality_preset: string;
  device_requested: string;
  device_used: string | null;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  progress: number;
  message: string;
  elapsed_sec: number | null;
  peak_vram_mb: number | null;
  reused_cache: boolean;
  fallback_reason: string | null;
  error_message: string | null;
  outputs: StemOutput[];
  created_at: string;
}

export async function fetchHealth(): Promise<HealthInfo> {
  const res = await fetch(`${API_BASE}/health`);
  if (!res.ok) throw new Error(`Backend health failed (${res.status})`);
  return res.json() as Promise<HealthInfo>;
}

export async function uploadAudioToBackend(
  file: File
): Promise<BackendImportedFile> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${API_BASE}/import`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Backend import failed");
  }
  return res.json() as Promise<BackendImportedFile>;
}

export async function fetchModels(): Promise<ModelCatalogItem[]> {
  const res = await fetch(`${API_BASE}/models`);
  if (!res.ok) throw new Error("Failed to load model catalog");
  return res.json() as Promise<ModelCatalogItem[]>;
}

export async function startSeparationJob(payload: {
  file_id: string;
  mode: "2stem" | "4stem" | "6stem";
  model_name: string;
  quality_preset: "fast" | "balanced" | "high";
  device: "auto" | "cuda" | "cpu";
  segment_sec: number;
  force_rerun?: boolean;
}): Promise<SeparationJob> {
  const res = await fetch(`${API_BASE}/jobs/separate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Failed to start separation job");
  }
  return res.json() as Promise<SeparationJob>;
}

export async function fetchJobs(): Promise<SeparationJob[]> {
  const res = await fetch(`${API_BASE}/jobs`);
  if (!res.ok) throw new Error("Failed to fetch jobs");
  return res.json() as Promise<SeparationJob[]>;
}

export async function fetchJob(jobId: string): Promise<SeparationJob> {
  const res = await fetch(`${API_BASE}/jobs/${jobId}`);
  if (!res.ok) throw new Error("Failed to fetch job status");
  return res.json() as Promise<SeparationJob>;
}

export async function cancelJob(jobId: string): Promise<SeparationJob> {
  const res = await fetch(`${API_BASE}/jobs/${jobId}/cancel`, {
    method: "POST",
  });
  if (!res.ok) throw new Error("Failed to cancel job");
  return res.json() as Promise<SeparationJob>;
}

export function resolveBackendUrl(path: string): string {
  if (path.startsWith("http")) return path;
  const origin = API_BASE.replace(/\/api\/v1$/, "");
  return `${origin}${path}`;
}

export interface AudioEditRenderResponse {
  render_id: string;
  duration_sec: number;
  sample_rate: number;
  channels: number;
  size_kb: number;
  stream_url: string;
}

export async function renderEditedAudio(payload: {
  file_id: string;
  pitch_semitones: number;
  tempo_rate: number;
  trim_start_sec: number;
  trim_end_sec: number;
  fade_in_sec: number;
  fade_out_sec: number;
  eq_low_db: number;
  eq_mid_db: number;
  eq_high_db: number;
  echo_mix: number;
  echo_delay_ms: number;
  reverb_mix: number;
  normalize: boolean;
}): Promise<AudioEditRenderResponse> {
  const res = await fetch(`${API_BASE}/audio/render-edits`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Failed to render edited audio");
  }
  return res.json() as Promise<AudioEditRenderResponse>;
}

export interface BeatItem {
  time_sec: number;
  is_downbeat: boolean;
}

export interface ChordItem {
  start_sec: number;
  end_sec: number;
  chord: string;
  confidence: number;
}

export interface SectionItem {
  label: string;
  start_sec: number;
  end_sec: number;
}

export interface MusicAnalysisResponse {
  file_id: string;
  duration_sec: number;
  bpm_estimated: number;
  key_estimated: string;
  is_estimated: boolean;
  beats: BeatItem[];
  chords: ChordItem[];
  sections: SectionItem[];
}

export async function analyzeTrackMusic(
  fileId: string
): Promise<MusicAnalysisResponse> {
  const res = await fetch(`${API_BASE}/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ file_id: fileId }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Music analysis failed");
  }
  return res.json() as Promise<MusicAnalysisResponse>;
}

export interface LyricSegment {
  id: string;
  start_sec: number;
  end_sec: number;
  text: string;
  verified: boolean;
}

export interface TranscriptionResponse {
  file_id: string;
  language: string;
  language_probability: number;
  model_size: string;
  device_used: string;
  elapsed_sec: number;
  segments: LyricSegment[];
}

export async function transcribeTrackLyrics(payload: {
  file_id: string;
  model_size: "base" | "small" | "medium";
  device: "auto" | "cuda" | "cpu";
  language?: string;
}): Promise<TranscriptionResponse> {
  const res = await fetch(`${API_BASE}/transcribe`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Lyrics transcription failed");
  }
  return res.json() as Promise<TranscriptionResponse>;
}

export interface EnhanceResponse {
  enhance_id: string;
  duration_sec: number;
  sample_rate: number;
  channels: number;
  size_kb: number;
  stream_url: string;
}

export async function enhanceAudioTrack(payload: {
  file_id: string;
  denoise_strength: number;
  vocal_enhance: boolean;
}): Promise<EnhanceResponse> {
  const res = await fetch(`${API_BASE}/tools/enhance`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Audio enhancement failed");
  }
  return res.json() as Promise<EnhanceResponse>;
}

export interface AudioToMidiResponse {
  midi_id: string;
  note_count: number;
  size_kb: number;
  download_url: string;
}

export async function convertTrackToMidi(
  fileId: string
): Promise<AudioToMidiResponse> {
  const res = await fetch(`${API_BASE}/tools/audio-to-midi`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ file_id: fileId }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Audio-to-MIDI failed");
  }
  return res.json() as Promise<AudioToMidiResponse>;
}

export async function startBatchSeparation(payload: {
  file_ids: string[];
  mode: "2stem" | "4stem" | "6stem";
  model_name: string;
  quality_preset: "fast" | "balanced" | "high";
  device: "auto" | "cuda" | "cpu";
  segment_sec: number;
}): Promise<SeparationJob[]> {
  const res = await fetch(`${API_BASE}/jobs/batch-separate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Batch separation failed");
  }
  return res.json() as Promise<SeparationJob[]>;
}

export interface ProjectRecord {
  id: string;
  name: string;
  source_file_id: string;
  duration_sec: number;
  bpm_estimated: number | null;
  bpm_verified: number | null;
  key_estimated: string | null;
  key_verified: string | null;
  mixer_state: Record<string, unknown>[];
  edits_state: Record<string, unknown>;
  stems: { stem: string; streamUrl: string }[];
  created_at: string;
  updated_at: string;
  last_opened_at: string;
}

export interface StorageStats {
  imports_mb: number;
  stems_mb: number;
  cache_mb: number;
  backups_mb: number;
  total_mb: number;
}

export async function fetchProjects(
  search = "",
  sort: "recent" | "name" = "recent"
): Promise<ProjectRecord[]> {
  const qs = new URLSearchParams({ search, sort });
  const res = await fetch(`${API_BASE}/projects?${qs.toString()}`);
  if (!res.ok) throw new Error("Failed to fetch projects");
  return res.json() as Promise<ProjectRecord[]>;
}

export async function createProject(payload: {
  name: string;
  source_file_id: string;
  duration_sec: number;
  mixer_state?: Record<string, unknown>[];
  edits_state?: Record<string, unknown>;
  stems?: { stem: string; streamUrl: string }[];
}): Promise<ProjectRecord> {
  const res = await fetch(`${API_BASE}/projects`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to create project");
  return res.json() as Promise<ProjectRecord>;
}

export async function updateProject(
  id: string,
  payload: Partial<{
    name: string;
    bpm_verified: number | null;
    key_verified: string | null;
    mixer_state: Record<string, unknown>[];
    edits_state: Record<string, unknown>;
    stems: { stem: string; streamUrl: string }[];
  }>
): Promise<ProjectRecord> {
  const res = await fetch(`${API_BASE}/projects/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to update project");
  return res.json() as Promise<ProjectRecord>;
}

export async function deleteProject(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/projects/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to delete project");
}

export async function fetchStorageStats(): Promise<StorageStats> {
  const res = await fetch(`${API_BASE}/storage/stats`);
  if (!res.ok) throw new Error("Failed to fetch storage stats");
  return res.json() as Promise<StorageStats>;
}

export async function cleanupTempCache(): Promise<{
  removed_files: number;
  freed_mb: number;
}> {
  const res = await fetch(`${API_BASE}/storage/cleanup`, { method: "POST" });
  if (!res.ok) throw new Error("Failed to cleanup cache");
  return res.json() as Promise<{ removed_files: number; freed_mb: number }>;
}

export interface ExportResponse {
  export_id: string;
  filename: string;
  format: string;
  size_kb: number;
  download_url: string;
}

export async function exportMixOrEdit(payload: {
  file_id?: string;
  stems: {
    stem: string;
    job_id: string;
    volume: number;
    pan: number;
    muted: boolean;
    solo: boolean;
  }[];
  filename_base: string;
  format: "wav" | "mp3" | "flac";
  mp3_bitrate: "192k" | "256k" | "320k";
  master_volume: number;
  edits?: Record<string, unknown>;
}): Promise<ExportResponse> {
  const res = await fetch(`${API_BASE}/export`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Export failed");
  }
  return res.json() as Promise<ExportResponse>;
}

export async function exportBatchStemsZip(payload: {
  stems: { stem: string; job_id: string }[];
  filename_base: string;
  format: "wav" | "mp3" | "flac";
  mp3_bitrate: "192k" | "256k" | "320k";
}): Promise<ExportResponse> {
  const res = await fetch(`${API_BASE}/export/batch-stems`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Batch stem export failed");
  }
  return res.json() as Promise<ExportResponse>;
}
