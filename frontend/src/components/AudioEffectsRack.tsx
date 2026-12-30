import { Download, Loader2, Redo2, RotateCcw, Undo2, Wand2 } from "lucide-react";
import { useState } from "react";
import { renderEditedAudio, resolveBackendUrl } from "../services/api";
import { useAppStore } from "../stores/useAppStore";
import { PanelCard } from "./ui/PanelCard";

export function AudioEffectsRack() {
  const {
    edits,
    editPast,
    editFuture,
    transport,
    tracks,
    activeTrackId,
    updateEdits,
    undoEdit,
    redoEdit,
    resetEdits,
  } = useAppStore();

  const activeTrack = tracks.find((t) => t.id === activeTrackId) ?? null;
  const [isRendering, setIsRendering] = useState(false);
  const [renderedUrl, setRenderedUrl] = useState<string | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);

  const handleRender = async () => {
    if (!activeTrack?.backendFileId) return;
    setIsRendering(true);
    setRenderError(null);
    try {
      const res = await renderEditedAudio({
        file_id: activeTrack.backendFileId,
        pitch_semitones: edits.pitchSemitones,
        tempo_rate: edits.tempoRate,
        trim_start_sec: edits.trimStartSec,
        trim_end_sec: edits.trimEndSec,
        fade_in_sec: edits.fadeInSec,
        fade_out_sec: edits.fadeOutSec,
        eq_low_db: edits.eqLowDb,
        eq_mid_db: edits.eqMidDb,
        eq_high_db: edits.eqHighDb,
        echo_mix: edits.echoMix,
        echo_delay_ms: edits.echoDelayMs,
        reverb_mix: edits.reverbMix,
        normalize: edits.normalize,
      });
      setRenderedUrl(resolveBackendUrl(res.stream_url));
    } catch (err) {
      setRenderError(err instanceof Error ? err.message : "Render failed.");
    } finally {
      setIsRendering(false);
    }
  };

  return (
    <div className="space-y-3">
      <PanelCard
        title="Non-Destructive Audio Edits"
        subtitle="Original file is never modified"
        action={
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={editPast.length === 0}
              onClick={undoEdit}
              title="Undo (Ctrl+Z)"
              className="rounded border border-border-subtle bg-bg-secondary p-1 text-text-secondary hover:text-text-primary disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={editFuture.length === 0}
              onClick={redoEdit}
              title="Redo (Ctrl+Y)"
              className="rounded border border-border-subtle bg-bg-secondary p-1 text-text-secondary hover:text-text-primary disabled:opacity-40"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={resetEdits}
              title="Reset All Edits"
              className="rounded border border-border-subtle bg-bg-secondary p-1 text-text-secondary hover:text-text-primary"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        }
      >
        <div className="space-y-3 text-xs">
          {/* Pitch & Tempo */}
          <div>
            <div className="mb-1 flex justify-between">
              <span className="text-text-secondary">Pitch Shift (Render)</span>
              <span className="font-mono text-accent-secondary">
                {edits.pitchSemitones > 0
                  ? `+${edits.pitchSemitones}`
                  : edits.pitchSemitones}{" "}
                st
              </span>
            </div>
            <input
              type="range"
              min={-12}
              max={12}
              step={1}
              value={edits.pitchSemitones}
              onChange={(e) =>
                updateEdits({ pitchSemitones: Number(e.target.value) })
              }
              className="h-1.5 w-full cursor-pointer accent-accent-primary"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between">
              <span className="text-text-secondary">Speed / Tempo</span>
              <span className="font-mono text-accent-secondary">
                {edits.tempoRate.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2.0}
              step={0.05}
              value={edits.tempoRate}
              onChange={(e) => updateEdits({ tempoRate: Number(e.target.value) })}
              className="h-1.5 w-full cursor-pointer accent-accent-primary"
            />
          </div>

          {/* A-B Loop */}
          <div className="rounded-lg border border-border-subtle bg-bg-secondary p-2.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-medium text-text-primary">A-B Loop</span>
              <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-text-secondary">
                <input
                  type="checkbox"
                  checked={edits.abLoopEnabled}
                  onChange={(e) =>
                    updateEdits({ abLoopEnabled: e.target.checked })
                  }
                  className="accent-accent-secondary"
                />
                Active
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  updateEdits({ loopA: Number(transport.currentTimeSec.toFixed(2)) })
                }
                className="rounded border border-border-subtle bg-bg-card px-2 py-1 font-mono text-[11px] text-text-primary hover:border-accent-secondary"
              >
                Set A ({edits.loopA !== null ? `${edits.loopA}s` : "--"})
              </button>
              <button
                type="button"
                onClick={() =>
                  updateEdits({ loopB: Number(transport.currentTimeSec.toFixed(2)) })
                }
                className="rounded border border-border-subtle bg-bg-card px-2 py-1 font-mono text-[11px] text-text-primary hover:border-accent-secondary"
              >
                Set B ({edits.loopB !== null ? `${edits.loopB}s` : "--"})
              </button>
            </div>
          </div>

          {/* 3-Band EQ */}
          <div className="space-y-2 border-t border-border-subtle pt-2">
            <div className="font-medium text-text-primary">3-Band Equalizer</div>
            {[
              { label: "Low (200Hz)", key: "eqLowDb" as const, val: edits.eqLowDb },
              { label: "Mid (1kHz)", key: "eqMidDb" as const, val: edits.eqMidDb },
              { label: "High (4kHz)", key: "eqHighDb" as const, val: edits.eqHighDb },
            ].map((band) => (
              <div key={band.key}>
                <div className="flex justify-between text-[11px]">
                  <span className="text-text-secondary">{band.label}</span>
                  <span className="font-mono text-text-primary">
                    {band.val > 0 ? `+${band.val}` : band.val} dB
                  </span>
                </div>
                <input
                  type="range"
                  min={-12}
                  max={12}
                  step={0.5}
                  value={band.val}
                  onChange={(e) =>
                    updateEdits({ [band.key]: Number(e.target.value) })
                  }
                  className="h-1 w-full cursor-pointer accent-accent-primary"
                />
              </div>
            ))}
          </div>

          {/* Reverb, Echo, Fades, Normalize */}
          <div className="space-y-2 border-t border-border-subtle pt-2">
            <div>
              <div className="flex justify-between text-[11px]">
                <span className="text-text-secondary">Reverb Mix</span>
                <span className="font-mono text-text-primary">
                  {Math.round(edits.reverbMix * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.8}
                step={0.05}
                value={edits.reverbMix}
                onChange={(e) =>
                  updateEdits({ reverbMix: Number(e.target.value) })
                }
                className="h-1 w-full cursor-pointer accent-accent-secondary"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px]">
                <span className="text-text-secondary">Echo Mix</span>
                <span className="font-mono text-text-primary">
                  {Math.round(edits.echoMix * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.8}
                step={0.05}
                value={edits.echoMix}
                onChange={(e) => updateEdits({ echoMix: Number(e.target.value) })}
                className="h-1 w-full cursor-pointer accent-accent-secondary"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-text-secondary">
                  Fade In (s)
                </label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  step={0.5}
                  value={edits.fadeInSec}
                  onChange={(e) =>
                    updateEdits({ fadeInSec: Number(e.target.value) })
                  }
                  className="mt-0.5 w-full rounded border border-border-subtle bg-bg-secondary px-2 py-1 font-mono text-xs text-text-primary"
                />
              </div>
              <div>
                <label className="text-[11px] text-text-secondary">
                  Fade Out (s)
                </label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  step={0.5}
                  value={edits.fadeOutSec}
                  onChange={(e) =>
                    updateEdits({ fadeOutSec: Number(e.target.value) })
                  }
                  className="mt-0.5 w-full rounded border border-border-subtle bg-bg-secondary px-2 py-1 font-mono text-xs text-text-primary"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between pt-1">
              <span className="text-text-secondary">Normalize (-0.5 dBFS)</span>
              <input
                type="checkbox"
                checked={edits.normalize}
                onChange={(e) => updateEdits({ normalize: e.target.checked })}
                className="accent-accent-primary"
              />
            </label>
          </div>

          {/* Offline DSP Render */}
          <button
            type="button"
            disabled={!activeTrack?.backendFileId || isRendering}
            onClick={() => void handleRender()}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-accent-primary px-3 py-2 text-xs font-medium text-text-primary hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isRendering ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Wand2 className="h-3.5 w-3.5" />
            )}
            {isRendering ? "Rendering DSP..." : "Render Edited Audio"}
          </button>

          {renderError && (
            <p className="text-[11px] text-status-error">{renderError}</p>
          )}

          {renderedUrl && (
            <div className="space-y-1.5 rounded-lg border border-status-success/40 bg-status-success/10 p-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-status-success">
                  Rendered Preview Ready
                </span>
                <a
                  href={renderedUrl}
                  download="sonora_edited.wav"
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-text-primary underline"
                >
                  <Download className="h-3 w-3" />
                  WAV
                </a>
              </div>
              <audio controls src={renderedUrl} className="h-7 w-full" />
            </div>
          )}
        </div>
      </PanelCard>
    </div>
  );
}
