import { Loader2, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { useEffect, useState } from "react";
import { multitrackEngine } from "../audio/MultitrackEngine";
import { useAppStore } from "../stores/useAppStore";
import { PanelCard } from "./ui/PanelCard";

function StemWaveform({
  peaks,
  progress,
  color,
  onSeekRatio,
}: {
  peaks: number[];
  progress: number;
  color: string;
  onSeekRatio: (ratio: number) => void;
}) {
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Stem Waveform Seek"
      aria-valuenow={Math.round(progress * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        onSeekRatio(ratio);
      }}
      className="relative flex h-12 flex-1 cursor-pointer items-center gap-[2px] overflow-hidden rounded-md border border-border-subtle bg-bg-main px-2"
    >
      {peaks.length === 0 ? (
        <div className="h-0.5 w-full bg-border-subtle" />
      ) : (
        peaks.map((amp, idx) => {
          const barRatio = idx / peaks.length;
          const isPlayed = barRatio <= progress;
          const heightPct = Math.max(8, Math.min(96, amp * 100));
          return (
            <div
              key={idx}
              className="flex-1 rounded-full transition-colors duration-75"
              style={{
                height: `${heightPct}%`,
                backgroundColor: isPlayed ? color : "#292E3A",
              }}
            />
          );
        })
      )}
      <div
        className="pointer-events-none absolute bottom-0 top-0 w-0.5 bg-accent-secondary"
        style={{ left: `${progress * 100}%` }}
      />
    </div>
  );
}

export function MultitrackMixer() {
  const {
    stems,
    stemSetTitle,
    selectedStemId,
    transport,
    seekRequestSec,
    stopSignal,
    setStemPeaks,
    updateStemLevels,
    updateStemControl,
    setSelectedStemId,
    resetMixerControls,
    clearStems,
    setIsPlaying,
    setCurrentTimeSec,
    setDurationSec,
    requestSeek,
    clearSeekRequest,
  } = useAppStore();

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const stemKey = stems.map((s) => `${s.id}:${s.streamUrl}`).join("|");

  // Load stem buffers into shared AudioContext
  useEffect(() => {
    if (stems.length === 0) return;
    let cancelled = false;
    setIsLoading(true);
    setLoadError(null);

    multitrackEngine.setCallbacks(
      (timeSec, levels) => {
        setCurrentTimeSec(timeSec);
        updateStemLevels(levels);
      },
      () => {
        setIsPlaying(false);
        setCurrentTimeSec(0);
      }
    );

    multitrackEngine
      .loadStems(stems.map((s) => ({ id: s.id, url: s.streamUrl })))
      .then(({ durationSec, peaksMap }) => {
        if (cancelled) return;
        setDurationSec(durationSec);
        setStemPeaks(peaksMap);
        setIsLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : "Failed to load stems.");
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
      multitrackEngine.stop();
    };
  }, [stemKey]);

  // Apply mixer volume, pan, mute, solo, and audio edits in real time
  const { edits } = useAppStore();
  useEffect(() => {
    multitrackEngine.applyControls(
      stems.map((s) => ({
        id: s.id,
        volume: s.volume,
        pan: s.pan,
        muted: s.muted,
        solo: s.solo,
      })),
      transport.masterVolume,
      transport.loopEnabled,
      edits
    );
  }, [stems, transport.masterVolume, transport.loopEnabled, edits]);

  // Sync play/pause
  useEffect(() => {
    if (isLoading || stems.length === 0) return;
    if (transport.isPlaying) {
      void multitrackEngine.play();
    } else {
      multitrackEngine.pause();
    }
  }, [transport.isPlaying, isLoading, stems.length]);

  // Sync seek
  useEffect(() => {
    if (isLoading || seekRequestSec === null) return;
    void multitrackEngine.seek(seekRequestSec);
    setCurrentTimeSec(seekRequestSec);
    clearSeekRequest();
  }, [seekRequestSec, isLoading, clearSeekRequest, setCurrentTimeSec]);

  // Sync stop
  useEffect(() => {
    if (stopSignal === 0) return;
    multitrackEngine.stop();
  }, [stopSignal]);

  const progress =
    transport.durationSec > 0
      ? Math.max(0, Math.min(1, transport.currentTimeSec / transport.durationSec))
      : 0;

  return (
    <PanelCard
      title={`Multitrack Mixer${stemSetTitle ? ` — ${stemSetTitle}` : ""}`}
      subtitle="Sample-accurate shared Web Audio clock"
      action={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={resetMixerControls}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-secondary px-2.5 py-1.5 text-xs text-text-secondary hover:text-text-primary"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Mixer
          </button>
          <button
            type="button"
            onClick={clearStems}
            className="rounded-lg border border-border-subtle bg-bg-secondary px-2.5 py-1.5 text-xs text-text-secondary hover:text-text-primary"
          >
            Single Track View
          </button>
        </div>
      }
    >
      {isLoading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-accent-secondary">
          <Loader2 className="h-5 w-5 animate-spin" />
          Decoding stems into synchronized AudioBuffers...
        </div>
      ) : loadError ? (
        <div className="rounded-lg border border-status-error/40 bg-status-error/10 p-4 text-xs text-status-error">
          {loadError}
        </div>
      ) : (
        <div className="space-y-3">
          {stems.map((stem) => {
            const isSelected = stem.id === selectedStemId;
            return (
              <div
                key={stem.id}
                onClick={() => setSelectedStemId(stem.id)}
                className={`flex flex-wrap items-center gap-3 rounded-lg border p-3 transition-colors ${
                  isSelected
                    ? "border-accent-primary/60 bg-bg-secondary"
                    : "border-border-subtle bg-bg-secondary/60 hover:border-border-subtle/80"
                }`}
              >
                {/* Track Color & Label */}
                <div className="flex w-28 shrink-0 items-center gap-2">
                  <span
                    className="h-8 w-1.5 rounded-full"
                    style={{ backgroundColor: stem.color }}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold capitalize text-text-primary">
                      {stem.label}
                    </div>
                    <div className="font-mono text-[10px] text-text-secondary">
                      {Math.round(stem.volume * 100)}% •{" "}
                      {stem.pan === 0
                        ? "C"
                        : stem.pan < 0
                        ? `L${Math.round(Math.abs(stem.pan) * 100)}`
                        : `R${Math.round(stem.pan * 100)}`}
                    </div>
                  </div>
                </div>

                {/* Mute / Solo */}
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      updateStemControl(stem.id, { muted: !stem.muted });
                    }}
                    title="Mute"
                    className={`flex h-7 w-7 items-center justify-center rounded border text-[11px] font-bold transition-colors ${
                      stem.muted
                        ? "border-status-error bg-status-error/20 text-status-error"
                        : "border-border-subtle bg-bg-card text-text-secondary hover:text-text-primary"
                    }`}
                  >
                    {stem.muted ? <VolumeX className="h-3.5 w-3.5" /> : "M"}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      updateStemControl(stem.id, { solo: !stem.solo });
                    }}
                    title="Solo"
                    className={`flex h-7 w-7 items-center justify-center rounded border text-[11px] font-bold transition-colors ${
                      stem.solo
                        ? "border-accent-secondary bg-accent-secondary/20 text-accent-secondary"
                        : "border-border-subtle bg-bg-card text-text-secondary hover:text-text-primary"
                    }`}
                  >
                    S
                  </button>
                </div>

                {/* Volume & Pan Controls */}
                <div className="flex shrink-0 items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <Volume2 className="h-3.5 w-3.5 text-text-secondary" />
                    <input
                      type="range"
                      min={0}
                      max={1.25}
                      step={0.01}
                      value={stem.volume}
                      onChange={(e) =>
                        updateStemControl(stem.id, {
                          volume: Number(e.target.value),
                        })
                      }
                      aria-label={`${stem.label} Volume`}
                      className="h-1.5 w-20 cursor-pointer accent-accent-primary"
                    />
                  </div>
                  <input
                    type="range"
                    min={-1}
                    max={1}
                    step={0.05}
                    value={stem.pan}
                    onChange={(e) =>
                      updateStemControl(stem.id, { pan: Number(e.target.value) })
                    }
                    title="Stereo Pan (L / C / R)"
                    aria-label={`${stem.label} Pan`}
                    className="h-1.5 w-14 cursor-pointer accent-accent-secondary"
                  />
                </div>

                {/* Waveform */}
                <StemWaveform
                  peaks={stem.peaks}
                  progress={progress}
                  color={stem.color}
                  onSeekRatio={(ratio) =>
                    requestSeek(ratio * transport.durationSec)
                  }
                />

                {/* Peak Meter & Clipping Indicator */}
                <div className="flex w-14 shrink-0 items-center gap-1.5">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-bg-main">
                    <div
                      className="h-full transition-all duration-75"
                      style={{
                        width: `${Math.min(100, Math.round(stem.peakLevel * 100))}%`,
                        backgroundColor: stem.clipping ? "#EF4444" : "#22C55E",
                      }}
                    />
                  </div>
                  {stem.clipping && (
                    <span className="font-mono text-[9px] font-bold text-status-error">
                      CLIP
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </PanelCard>
  );
}
