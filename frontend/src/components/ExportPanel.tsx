import { Archive, CheckCircle2, Download, Loader2 } from "lucide-react";
import { useState } from "react";
import {
  exportBatchStemsZip,
  exportMixOrEdit,
  resolveBackendUrl,
  type ExportResponse,
} from "../services/api";
import { useAppStore } from "../stores/useAppStore";
import { PanelCard } from "./ui/PanelCard";

function extractJobIdFromStemUrl(url: string): string | null {
  const match = url.match(/\/api\/v1\/stems\/([^/]+)\//);
  return match ? match[1] : null;
}

export function ExportPanel() {
  const { settings, tracks, activeTrackId, stems, edits, transport } =
    useAppStore();
  const activeTrack = tracks.find((t) => t.id === activeTrackId) ?? null;

  const [format, setFormat] = useState<"wav" | "mp3" | "flac">(
    settings.defaultExportFormat
  );
  const [mp3Bitrate, setMp3Bitrate] = useState<"192k" | "256k" | "320k">("320k");
  const [applyEdits, setApplyEdits] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [exportResult, setExportResult] = useState<ExportResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const stemPayload = stems
    .map((s) => {
      const jobId = extractJobIdFromStemUrl(s.streamUrl);
      if (!jobId) return null;
      return {
        stem: s.name,
        job_id: jobId,
        volume: s.volume,
        pan: s.pan,
        muted: s.muted,
        solo: s.solo,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const handleExportMix = async () => {
    setIsExporting(true);
    setError(null);
    setExportResult(null);
    try {
      const res = await exportMixOrEdit({
        file_id: activeTrack?.backendFileId,
        stems: stemPayload,
        filename_base: activeTrack?.name ?? "sonora_mix",
        format,
        mp3_bitrate: mp3Bitrate,
        master_volume: transport.masterVolume,
        edits: applyEdits
          ? (edits as unknown as Record<string, unknown>)
          : undefined,
      });
      setExportResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportBatchZip = async () => {
    if (stemPayload.length === 0) return;
    setIsExporting(true);
    setError(null);
    setExportResult(null);
    try {
      const res = await exportBatchStemsZip({
        stems: stemPayload.map((s) => ({ stem: s.stem, job_id: s.job_id })),
        filename_base: activeTrack?.name ?? "sonora",
        format,
        mp3_bitrate: mp3Bitrate,
      });
      setExportResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Batch export failed.");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <PanelCard
      title="Export Audio &amp; Stems"
      subtitle="WAV, MP3, FLAC • Honors mixer &amp; edits"
    >
      <div className="space-y-3 text-xs">
        <div>
          <label className="mb-1 block text-text-secondary">Output Format</label>
          <select
            value={format}
            onChange={(e) =>
              setFormat(e.target.value as "wav" | "mp3" | "flac")
            }
            className="w-full rounded border border-border-subtle bg-bg-secondary px-2.5 py-1.5 text-text-primary"
          >
            <option value="wav">WAV (Lossless PCM)</option>
            <option value="flac">FLAC (Lossless Compressed)</option>
            <option value="mp3">MP3 (LAME)</option>
          </select>
        </div>

        {format === "mp3" && (
          <div>
            <label className="mb-1 block text-text-secondary">MP3 Bitrate</label>
            <select
              value={mp3Bitrate}
              onChange={(e) =>
                setMp3Bitrate(e.target.value as "192k" | "256k" | "320k")
              }
              className="w-full rounded border border-border-subtle bg-bg-secondary px-2.5 py-1.5 text-text-primary"
            >
              <option value="320k">320 kbps (High)</option>
              <option value="256k">256 kbps</option>
              <option value="192k">192 kbps</option>
            </select>
          </div>
        )}

        <label className="flex cursor-pointer items-center justify-between rounded border border-border-subtle bg-bg-secondary px-2.5 py-2">
          <span className="text-text-primary">Include Audio Edits &amp; FX</span>
          <input
            type="checkbox"
            checked={applyEdits}
            onChange={(e) => setApplyEdits(e.target.checked)}
            className="accent-accent-primary"
          />
        </label>

        <button
          type="button"
          disabled={
            isExporting || (stemPayload.length === 0 && !activeTrack?.backendFileId)
          }
          onClick={() => void handleExportMix()}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-accent-primary py-2 font-medium text-text-primary hover:opacity-90 disabled:opacity-40"
        >
          {isExporting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Download className="h-3.5 w-3.5" />
          )}
          {stemPayload.length > 0 ? "Export Custom Mix" : "Export Edited Track"}
        </button>

        {stemPayload.length > 0 && (
          <button
            type="button"
            disabled={isExporting}
            onClick={() => void handleExportBatchZip()}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-bg-secondary py-2 font-medium text-text-primary hover:border-accent-secondary disabled:opacity-40"
          >
            <Archive className="h-3.5 w-3.5 text-accent-secondary" />
            Export All Stems (.ZIP)
          </button>
        )}

        {error && <p className="text-[11px] text-status-error">{error}</p>}

        {exportResult && (
          <div className="space-y-1.5 rounded-lg border border-status-success/40 bg-status-success/10 p-2.5">
            <div className="flex items-center gap-1.5 font-medium text-status-success">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Export Ready ({exportResult.size_kb} KB)
            </div>
            <a
              href={resolveBackendUrl(exportResult.download_url)}
              download={exportResult.filename}
              className="inline-flex items-center gap-1 font-mono text-[11px] text-text-primary underline"
            >
              <Download className="h-3 w-3" />
              Download {exportResult.filename}
            </a>
          </div>
        )}
      </div>
    </PanelCard>
  );
}
