import {
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  Square,
  Volume2,
} from "lucide-react";
import { useAppStore } from "../stores/useAppStore";
import { transposeKey } from "../utils/chords";

function formatTime(sec: number): string {
  const mins = Math.floor(sec / 60);
  const secs = Math.floor(sec % 60);
  const ms = Math.floor((sec % 1) * 10);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${ms}`;
}

export function TransportBar() {
  const {
    transport,
    edits,
    togglePlayPause,
    triggerStop,
    requestSeek,
    setMasterVolume,
    toggleLoop,
  } = useAppStore();
  const hasAudio = transport.durationSec > 0;
  const displayKey = transposeKey(transport.musicalKey, edits.pitchSemitones);

  return (
    <footer className="flex h-16 shrink-0 items-center justify-between border-t border-border-subtle bg-bg-secondary px-4">
      {/* Left: Song Musical Metrics */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 rounded-md border border-border-subtle bg-bg-card px-2.5 py-1">
          <span className="text-[11px] text-text-secondary">BPM</span>
          <span className="font-mono text-xs font-medium text-text-primary">
            {transport.bpm ? transport.bpm.toFixed(1) : "--.-"}
          </span>
        </div>
        <div className="flex items-center gap-2 rounded-md border border-border-subtle bg-bg-card px-2.5 py-1">
          <span className="text-[11px] text-text-secondary">KEY</span>
          <span className="font-mono text-xs font-medium text-accent-secondary">
            {displayKey ?? "--"}
          </span>
        </div>
      </div>

      {/* Center: Transport Controls + Time */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!hasAudio}
            onClick={() => requestSeek(Math.max(0, transport.currentTimeSec - 5))}
            title="Skip Back 5s"
            className="rounded-md p-2 text-text-secondary transition-colors hover:bg-bg-card hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            <SkipBack className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={!hasAudio}
            onClick={togglePlayPause}
            title={transport.isPlaying ? "Pause (Space)" : "Play (Space)"}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-primary text-text-primary shadow-sm transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {transport.isPlaying ? (
              <Pause className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4 translate-x-0.5" />
            )}
          </button>
          <button
            type="button"
            disabled={!hasAudio}
            onClick={triggerStop}
            title="Stop"
            className="rounded-md p-2 text-text-secondary transition-colors hover:bg-bg-card hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Square className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={!hasAudio}
            onClick={() =>
              requestSeek(
                Math.min(transport.durationSec, transport.currentTimeSec + 5)
              )
            }
            title="Skip Forward 5s"
            className="rounded-md p-2 text-text-secondary transition-colors hover:bg-bg-card hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            <SkipForward className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={toggleLoop}
            title="Toggle Loop (L)"
            className={`rounded-md p-2 transition-colors ${
              transport.loopEnabled
                ? "bg-accent-secondary/15 text-accent-secondary"
                : "text-text-secondary hover:bg-bg-card hover:text-text-primary"
            }`}
          >
            <Repeat className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="text-text-primary">
            {formatTime(transport.currentTimeSec)}
          </span>
          <span className="text-text-secondary">/</span>
          <span className="text-text-secondary">
            {formatTime(transport.durationSec)}
          </span>
        </div>
      </div>

      {/* Right: Master Volume */}
      <div className="flex items-center gap-2.5">
        <Volume2 className="h-4 w-4 text-text-secondary" />
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={transport.masterVolume}
          onChange={(e) => setMasterVolume(Number(e.target.value))}
          aria-label="Master Volume"
          className="h-1.5 w-24 cursor-pointer accent-accent-primary"
        />
        <span className="w-9 text-right font-mono text-xs text-text-secondary">
          {Math.round(transport.masterVolume * 100)}%
        </span>
      </div>
    </footer>
  );
}
