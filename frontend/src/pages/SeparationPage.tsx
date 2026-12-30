import {
  AlertCircle,
  AudioLines,
  CheckCircle2,
  Cpu,
  Download,
  Loader2,
  Play,
  Sliders,
  Square,
} from "lucide-react";
import { useEffect, useState } from "react";
import { AudioDropzone } from "../components/AudioDropzone";
import { EmptyState } from "../components/ui/EmptyState";
import { PanelCard } from "../components/ui/PanelCard";
import { StatusBadge } from "../components/ui/StatusBadge";
import {
  cancelJob,
  fetchHealth,
  fetchJob,
  fetchModels,
  resolveBackendUrl,
  startSeparationJob,
  type HealthInfo,
  type ModelCatalogItem,
  type SeparationJob,
} from "../services/api";
import { useAppStore } from "../stores/useAppStore";

export function SeparationPage() {
  const {
    tracks,
    activeTrackId,
    setActiveTrackId,
    settings,
    loadStemSet,
    setActiveNav,
  } = useAppStore();
  const activeTrack = tracks.find((t) => t.id === activeTrackId) ?? null;

  const [mode, setMode] = useState<"2stem" | "4stem" | "6stem">(
    settings.defaultSeparationMode
  );
  const [modelName, setModelName] = useState<string>("htdemucs");
  const [qualityPreset, setQualityPreset] = useState<"fast" | "balanced" | "high">(
    "balanced"
  );
  const [device, setDevice] = useState<"auto" | "cuda" | "cpu">(
    settings.computeDevice
  );
  const [forceRerun, setForceRerun] = useState(false);

  const [models, setModels] = useState<ModelCatalogItem[]>([]);
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [backendError, setBackendError] = useState<string | null>(null);
  const [activeJob, setActiveJob] = useState<SeparationJob | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    Promise.all([fetchHealth(), fetchModels()])
      .then(([h, m]) => {
        setHealth(h);
        setModels(m);
        setBackendError(null);
      })
      .catch(() => {
        setHealth(null);
        setBackendError(
          "FastAPI backend is not reachable on http://127.0.0.1:8000."
        );
      });
  }, []);

  useEffect(() => {
    if (mode === "6stem") {
      setModelName("htdemucs_6s");
    } else if (modelName === "htdemucs_6s") {
      setModelName("htdemucs");
    }
  }, [mode, modelName]);

  useEffect(() => {
    if (
      !activeJob ||
      activeJob.status === "completed" ||
      activeJob.status === "failed" ||
      activeJob.status === "cancelled"
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      fetchJob(activeJob.job_id)
        .then((job) => {
          setActiveJob(job);
          if (job.status === "completed") {
            void fetchModels().then(setModels).catch(() => {});
          }
        })
        .catch(() => {});
    }, 600);

    return () => window.clearInterval(timer);
  }, [activeJob]);

  const handleStart = async () => {
    if (!activeTrack?.backendFileId) return;
    setIsSubmitting(true);
    setBackendError(null);
    try {
      const job = await startSeparationJob({
        file_id: activeTrack.backendFileId,
        mode,
        model_name: modelName,
        quality_preset: qualityPreset,
        device,
        segment_sec: settings.segmentSeconds,
        force_rerun: forceRerun,
      });
      setActiveJob(job);
    } catch (err) {
      setBackendError(
        err instanceof Error ? err.message : "Failed to start separation."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = async () => {
    if (!activeJob) return;
    try {
      const updated = await cancelJob(activeJob.job_id);
      setActiveJob(updated);
    } catch {
      // ignore
    }
  };

  const isRunning =
    activeJob?.status === "queued" || activeJob?.status === "running";
  const selectedModelMeta = models.find((m) => m.id === modelName);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">
            AI Separation
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            2-stem, 4-stem, and 6-stem isolation with quality presets and local stem caching.
          </p>
        </div>

        {health ? (
          <StatusBadge
            label={
              health.cuda_available
                ? `GPU Ready: ${health.gpu_name}`
                : "Backend Ready (CPU)"
            }
            variant="success"
          />
        ) : (
          <StatusBadge label="Backend Offline" variant="error" />
        )}
      </div>

      {backendError && (
        <div className="flex items-start gap-2.5 rounded-lg border border-status-error/40 bg-status-error/10 px-4 py-3 text-xs text-status-error">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{backendError}</span>
        </div>
      )}

      {!activeTrack ? (
        <div className="space-y-4">
          <AudioDropzone />
          <EmptyState
            icon={AudioLines}
            badge="No Track Selected"
            title="Import a Track to Separate"
            description="Drop an audio or video file above to upload it to the local FastAPI backend and run AI stem separation."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <PanelCard
            title="Separation Configuration"
            subtitle={`Selected: ${activeTrack.fileName}`}
            className="lg:col-span-2"
          >
            <div className="space-y-4">
              {tracks.length > 1 && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                    Source Track
                  </label>
                  <select
                    value={activeTrack.id}
                    onChange={(e) => setActiveTrackId(e.target.value)}
                    className="w-full rounded-lg border border-border-subtle bg-bg-secondary px-3 py-2 text-sm text-text-primary focus:border-accent-primary focus:outline-none"
                  >
                    {tracks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.fileName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                    Separation Mode
                  </label>
                  <select
                    value={mode}
                    onChange={(e) =>
                      setMode(e.target.value as "2stem" | "4stem" | "6stem")
                    }
                    disabled={isRunning}
                    className="w-full rounded-lg border border-border-subtle bg-bg-secondary px-3 py-2 text-sm text-text-primary focus:border-accent-primary focus:outline-none"
                  >
                    <option value="2stem">2-Stem (Vocals / Instrumental)</option>
                    <option value="4stem">4-Stem (Vocals / Drums / Bass / Other)</option>
                    <option value="6stem">6-Stem (+ Guitar / Piano)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                    AI Model
                  </label>
                  <select
                    value={modelName}
                    onChange={(e) => setModelName(e.target.value)}
                    disabled={isRunning || mode === "6stem"}
                    className="w-full rounded-lg border border-border-subtle bg-bg-secondary px-3 py-2 text-sm text-text-primary focus:border-accent-primary focus:outline-none disabled:opacity-70"
                  >
                    {models.length > 0 ? (
                      models.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} {m.cached ? "(Cached)" : `(~${m.est_disk_mb} MB)`}
                        </option>
                      ))
                    ) : (
                      <option value="htdemucs">HTDemucs (Balanced)</option>
                    )}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                    Quality Preset
                  </label>
                  <select
                    value={qualityPreset}
                    onChange={(e) =>
                      setQualityPreset(
                        e.target.value as "fast" | "balanced" | "high"
                      )
                    }
                    disabled={isRunning}
                    className="w-full rounded-lg border border-border-subtle bg-bg-secondary px-3 py-2 text-sm text-text-primary focus:border-accent-primary focus:outline-none"
                  >
                    <option value="fast">Fast (shifts=0)</option>
                    <option value="balanced">Balanced (shifts=1)</option>
                    <option value="high">High Quality (shifts=2)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                    Compute Device
                  </label>
                  <select
                    value={device}
                    onChange={(e) =>
                      setDevice(e.target.value as "auto" | "cuda" | "cpu")
                    }
                    disabled={isRunning}
                    className="w-full rounded-lg border border-border-subtle bg-bg-secondary px-3 py-2 text-sm text-text-primary focus:border-accent-primary focus:outline-none"
                  >
                    <option value="auto">Auto (CUDA + CPU Fallback)</option>
                    <option value="cuda">CUDA GPU (RTX 4050)</option>
                    <option value="cpu">CPU Only</option>
                  </select>
                </div>
              </div>

              {selectedModelMeta && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle bg-bg-secondary px-3 py-2 text-xs">
                  <span className="text-text-secondary">
                    {selectedModelMeta.description}
                  </span>
                  <StatusBadge
                    label={
                      selectedModelMeta.cached
                        ? "Cached Offline"
                        : `Downloads ~${selectedModelMeta.est_disk_mb} MB`
                    }
                    variant={selectedModelMeta.cached ? "success" : "secondary"}
                  />
                </div>
              )}

              <label className="flex cursor-pointer items-center gap-2 text-xs text-text-secondary">
                <input
                  type="checkbox"
                  checked={forceRerun}
                  onChange={(e) => setForceRerun(e.target.checked)}
                  className="h-3.5 w-3.5 accent-accent-primary"
                />
                Force re-run (ignore cached stems)
              </label>

              {!activeTrack.backendFileId && (
                <p className="text-xs text-status-error">
                  This track was imported before the backend was running. Re-drop it
                  in Music Library to sync with the AI backend.
                </p>
              )}

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={!health || !activeTrack.backendFileId || isRunning || isSubmitting}
                  onClick={() => void handleStart()}
                  className="inline-flex items-center gap-2 rounded-lg bg-accent-primary px-4 py-2 text-sm font-medium text-text-primary hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {isRunning || isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                  {isRunning ? "Separating..." : "Start Separation"}
                </button>

                {isRunning && (
                  <button
                    type="button"
                    onClick={() => void handleCancel()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-status-error/50 bg-status-error/10 px-3 py-2 text-xs font-medium text-status-error hover:bg-status-error/20"
                  >
                    <Square className="h-3.5 w-3.5" />
                    Cancel
                  </button>
                )}
              </div>
            </div>
          </PanelCard>

          <PanelCard
            title="Job Progress"
            subtitle={activeJob ? `Job ${activeJob.job_id.slice(0, 8)}` : "Idle"}
            action={<Cpu className="h-4 w-4 text-accent-secondary" />}
          >
            {activeJob ? (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-text-secondary">Status</span>
                  <StatusBadge
                    label={
                      activeJob.reused_cache
                        ? "CACHE REUSED"
                        : activeJob.status.toUpperCase()
                    }
                    variant={
                      activeJob.status === "completed"
                        ? "success"
                        : activeJob.status === "failed" ||
                          activeJob.status === "cancelled"
                        ? "error"
                        : "secondary"
                    }
                  />
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-bg-secondary">
                  <div
                    className="h-full bg-accent-primary transition-all duration-300"
                    style={{ width: `${activeJob.progress}%` }}
                  />
                </div>
                <p className="text-text-secondary">{activeJob.message}</p>
                {activeJob.elapsed_sec !== null && (
                  <div className="space-y-1 font-mono text-[11px] text-text-secondary">
                    <div>Device: {activeJob.device_used?.toUpperCase()}</div>
                    <div>Time: {activeJob.elapsed_sec}s</div>
                    <div>Peak VRAM: {activeJob.peak_vram_mb} MB</div>
                  </div>
                )}
                {activeJob.error_message && (
                  <p className="text-status-error">{activeJob.error_message}</p>
                )}
              </div>
            ) : (
              <p className="text-xs text-text-secondary">
                Select a mode, model, and quality preset, then click Start Separation.
              </p>
            )}
          </PanelCard>
        </div>
      )}

      {activeJob?.status === "completed" && activeJob.outputs.length > 0 && (
        <PanelCard
          title="Generated Stems"
          subtitle="Real WAV outputs ready for playback and download"
          action={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  loadStemSet(
                    activeTrack?.name ?? "Separated Stems",
                    activeJob.outputs.map((o) => ({
                      stem: o.stem,
                      streamUrl: resolveBackendUrl(o.stream_url),
                    }))
                  );
                  setActiveNav("studio");
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent-primary px-3 py-1.5 text-xs font-medium text-text-primary hover:opacity-90"
              >
                <Sliders className="h-3.5 w-3.5" />
                Open Stems in Studio Mixer
              </button>
              <CheckCircle2 className="h-4 w-4 text-status-success" />
            </div>
          }
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {activeJob.outputs.map((stem) => {
              const url = resolveBackendUrl(stem.stream_url);
              return (
                <div
                  key={stem.stem}
                  className="flex flex-col gap-2 rounded-lg border border-border-subtle bg-bg-secondary p-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold capitalize text-text-primary">
                      {stem.stem.replace("_", " ")}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-text-secondary">
                        {stem.size_kb} KB
                      </span>
                      <a
                        href={url}
                        download={`${stem.stem}.wav`}
                        className="inline-flex items-center gap-1 rounded-md border border-border-subtle bg-bg-card px-2 py-1 text-[11px] text-text-primary hover:border-accent-primary"
                      >
                        <Download className="h-3 w-3" />
                        WAV
                      </a>
                    </div>
                  </div>
                  <audio controls preload="none" src={url} className="h-8 w-full" />
                </div>
              );
            })}
          </div>
        </PanelCard>
      )}
    </div>
  );
}
