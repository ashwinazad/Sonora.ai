import { Download, Layers, Loader2, Music, Sparkles, Wand2 } from "lucide-react";
import { useState } from "react";
import { AudioDropzone } from "../components/AudioDropzone";
import { EmptyState } from "../components/ui/EmptyState";
import { PanelCard } from "../components/ui/PanelCard";
import { StatusBadge } from "../components/ui/StatusBadge";
import {
  convertTrackToMidi,
  enhanceAudioTrack,
  resolveBackendUrl,
  startBatchSeparation,
  type AudioToMidiResponse,
  type EnhanceResponse,
} from "../services/api";
import { useAppStore } from "../stores/useAppStore";

export function AIToolsPage() {
  const { tracks, activeTrackId, settings, setActiveNav } = useAppStore();
  const activeTrack = tracks.find((t) => t.id === activeTrackId) ?? null;

  const [denoiseStrength, setDenoiseStrength] = useState(0.6);
  const [vocalEnhance, setVocalEnhance] = useState(true);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [enhanceRes, setEnhanceRes] = useState<EnhanceResponse | null>(null);

  const [isConvertingMidi, setIsConvertingMidi] = useState(false);
  const [midiRes, setMidiRes] = useState<AudioToMidiResponse | null>(null);

  const [batchSelected, setBatchSelected] = useState<string[]>([]);
  const [isBatchQueuing, setIsBatchQueuing] = useState(false);
  const [batchNotice, setBatchNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleEnhance = async () => {
    if (!activeTrack?.backendFileId) return;
    setIsEnhancing(true);
    setError(null);
    try {
      const res = await enhanceAudioTrack({
        file_id: activeTrack.backendFileId,
        denoise_strength: denoiseStrength,
        vocal_enhance: vocalEnhance,
      });
      setEnhanceRes(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enhancement failed.");
    } finally {
      setIsEnhancing(false);
    }
  };

  const handleMidi = async () => {
    if (!activeTrack?.backendFileId) return;
    setIsConvertingMidi(true);
    setError(null);
    try {
      const res = await convertTrackToMidi(activeTrack.backendFileId);
      setMidiRes(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Audio-to-MIDI failed.");
    } finally {
      setIsConvertingMidi(false);
    }
  };

  const handleBatch = async () => {
    if (batchSelected.length === 0) return;
    setIsBatchQueuing(true);
    setError(null);
    setBatchNotice(null);
    try {
      const jobs = await startBatchSeparation({
        file_ids: batchSelected,
        mode: settings.defaultSeparationMode,
        model_name:
          settings.defaultSeparationMode === "6stem" ? "htdemucs_6s" : "htdemucs",
        quality_preset: "balanced",
        device: settings.computeDevice,
        segment_sec: settings.segmentSeconds,
      });
      setBatchNotice(
        `Queued ${jobs.length} separation job(s) sequentially. View progress in History.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Batch queue failed.");
    } finally {
      setIsBatchQueuing(false);
    }
  };

  const syncedTracks = tracks.filter((t) => Boolean(t.backendFileId));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-text-primary">
          AI Tools
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          Noise removal, vocal enhancement, Audio-to-MIDI conversion, and batch separation.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-status-error/40 bg-status-error/10 px-4 py-3 text-xs text-status-error">
          {error}
        </div>
      )}

      {!activeTrack ? (
        <div className="space-y-4">
          <AudioDropzone />
          <EmptyState
            icon={Wand2}
            badge="No Track Selected"
            title="Import Audio to Use AI Tools"
            description="Drop an audio file above to denoise, enhance vocals, extract MIDI notes, or run batch separation."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Noise Removal & Vocal Enhancement */}
          <PanelCard
            title="Noise Removal &amp; Vocal Enhancement"
            subtitle={`Target: ${activeTrack.fileName}`}
            action={<Sparkles className="h-4 w-4 text-accent-secondary" />}
          >
            <div className="space-y-3 text-xs">
              <div>
                <div className="mb-1 flex justify-between">
                  <span className="text-text-secondary">Denoise Strength</span>
                  <span className="font-mono text-accent-secondary">
                    {Math.round(denoiseStrength * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={denoiseStrength}
                  onChange={(e) => setDenoiseStrength(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-accent-primary"
                />
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-border-subtle bg-bg-secondary px-3 py-2">
                <span className="text-text-primary">
                  Vocal Clarity &amp; De-Rumble (85 Hz HPF + Presence)
                </span>
                <input
                  type="checkbox"
                  checked={vocalEnhance}
                  onChange={(e) => setVocalEnhance(e.target.checked)}
                  className="accent-accent-primary"
                />
              </label>

              <button
                type="button"
                disabled={!activeTrack.backendFileId || isEnhancing}
                onClick={() => void handleEnhance()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent-primary py-2 font-medium text-text-primary hover:opacity-90 disabled:opacity-40"
              >
                {isEnhancing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Wand2 className="h-4 w-4" />
                )}
                {isEnhancing ? "Enhancing..." : "Run Noise Removal & Enhancement"}
              </button>

              {enhanceRes && (
                <div className="space-y-2 rounded-lg border border-status-success/40 bg-status-success/10 p-2.5">
                  <div className="flex items-center justify-between">
                    <StatusBadge label="Enhanced WAV Ready" variant="success" />
                    <a
                      href={resolveBackendUrl(enhanceRes.stream_url)}
                      download="enhanced.wav"
                      className="inline-flex items-center gap-1 font-mono text-[11px] text-text-primary underline"
                    >
                      <Download className="h-3 w-3" />
                      WAV ({enhanceRes.size_kb} KB)
                    </a>
                  </div>
                  <audio
                    controls
                    src={resolveBackendUrl(enhanceRes.stream_url)}
                    className="h-8 w-full"
                  />
                </div>
              )}
            </div>
          </PanelCard>

          {/* Audio-to-MIDI */}
          <PanelCard
            title="Audio-to-MIDI Conversion"
            subtitle="Best on isolated melodic or vocal stems"
            action={<Music className="h-4 w-4 text-accent-primary" />}
          >
            <div className="space-y-3 text-xs">
              <p className="text-text-secondary">
                Extracts pitched note events using YIN fundamental frequency tracking
                and exports a standard <code>.mid</code> file for your DAW.
              </p>

              <button
                type="button"
                disabled={!activeTrack.backendFileId || isConvertingMidi}
                onClick={() => void handleMidi()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent-primary py-2 font-medium text-text-primary hover:opacity-90 disabled:opacity-40"
              >
                {isConvertingMidi ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Music className="h-4 w-4" />
                )}
                {isConvertingMidi ? "Extracting Notes..." : "Convert Audio to MIDI"}
              </button>

              {midiRes && (
                <div className="flex items-center justify-between rounded-lg border border-status-success/40 bg-status-success/10 p-3">
                  <div>
                    <div className="font-semibold text-status-success">
                      {midiRes.note_count} MIDI notes detected
                    </div>
                    <div className="font-mono text-[11px] text-text-secondary">
                      {midiRes.size_kb} KB • Standard Type-0 MIDI
                    </div>
                  </div>
                  <a
                    href={resolveBackendUrl(midiRes.download_url)}
                    download={`${activeTrack.name}.mid`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-card px-3 py-1.5 font-mono text-xs text-text-primary hover:border-accent-secondary"
                  >
                    <Download className="h-3.5 w-3.5" />
                    .MID
                  </a>
                </div>
              )}
            </div>
          </PanelCard>

          {/* Batch Processing */}
          <PanelCard
            title="Batch Audio Separation"
            subtitle="Queues multiple tracks sequentially (1 heavy GPU job at a time)"
            action={<Layers className="h-4 w-4 text-accent-secondary" />}
            className="lg:col-span-2"
          >
            {syncedTracks.length === 0 ? (
              <p className="text-xs text-text-secondary">
                Import tracks while the FastAPI backend is running to queue batch separation.
              </p>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {syncedTracks.map((t) => {
                    const fid = t.backendFileId!;
                    const checked = batchSelected.includes(fid);
                    return (
                      <label
                        key={t.id}
                        className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border-subtle bg-bg-secondary px-3 py-2"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setBatchSelected((prev) =>
                              e.target.checked
                                ? [...prev, fid]
                                : prev.filter((id) => id !== fid)
                            )
                          }
                          className="accent-accent-primary"
                        />
                        <span className="truncate font-medium text-text-primary">
                          {t.fileName}
                        </span>
                      </label>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={batchSelected.length === 0 || isBatchQueuing}
                    onClick={() => void handleBatch()}
                    className="inline-flex items-center gap-2 rounded-lg bg-accent-primary px-4 py-2 font-medium text-text-primary hover:opacity-90 disabled:opacity-40"
                  >
                    {isBatchQueuing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Queue Batch Separation ({batchSelected.length})
                  </button>
                  {batchNotice && (
                    <button
                      type="button"
                      onClick={() => setActiveNav("history")}
                      className="text-accent-secondary underline"
                    >
                      {batchNotice}
                    </button>
                  )}
                </div>
              </div>
            )}
          </PanelCard>
        </div>
      )}
    </div>
  );
}
