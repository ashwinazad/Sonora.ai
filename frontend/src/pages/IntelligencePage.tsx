import {
  CheckCircle2,
  Loader2,
  Music2,
  Play,
  Repeat,
  Sparkles,
  Volume2,
} from "lucide-react";
import { useState } from "react";
import { smartMetronome } from "../audio/Metronome";
import { AudioDropzone } from "../components/AudioDropzone";
import { LyricsPanel } from "../components/LyricsPanel";
import { EmptyState } from "../components/ui/EmptyState";
import { PanelCard } from "../components/ui/PanelCard";
import { StatusBadge } from "../components/ui/StatusBadge";
import { analyzeTrackMusic } from "../services/api";
import { useAppStore } from "../stores/useAppStore";
import { transposeChord, transposeKey } from "../utils/chords";

export function IntelligencePage() {
  const {
    tracks,
    activeTrackId,
    analysis,
    bpmVerified,
    keyVerified,
    beatGridOffsetSec,
    metronomeEnabled,
    metronomeVolume,
    edits,
    transport,
    setAnalysis,
    setBpmVerified,
    setKeyVerified,
    setBeatGridOffsetSec,
    toggleMetronome,
    setMetronomeVolume,
    updateEdits,
    requestSeek,
    setActiveNav,
    setIsPlaying,
  } = useAppStore();

  const activeTrack = tracks.find((t) => t.id === activeTrackId) ?? null;
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manualBpmInput, setManualBpmInput] = useState("");
  const [manualKeyInput, setManualKeyInput] = useState("");

  const handleAnalyze = async () => {
    if (!activeTrack?.backendFileId) return;
    setIsAnalyzing(true);
    setError(null);
    try {
      const res = await analyzeTrackMusic(activeTrack.backendFileId);
      setAnalysis(res);
      setManualBpmInput(String(res.bpm_estimated));
      setManualKeyInput(res.key_estimated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analysis failed.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCountInAndPlay = async () => {
    const bpm = bpmVerified ?? analysis?.bpm_estimated ?? 120;
    await smartMetronome.playCountIn(bpm, metronomeVolume);
    setActiveNav("studio");
    setIsPlaying(true);
  };

  const activeBpm = bpmVerified ?? analysis?.bpm_estimated ?? null;
  const baseKey = keyVerified ?? analysis?.key_estimated ?? null;
  const displayedKey = transposeKey(baseKey, edits.pitchSemitones);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">
            Music Intelligence
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            BPM, beat grid, musical key, chord timeline with pitch transposition, and smart metronome.
          </p>
        </div>

        {activeTrack?.backendFileId && (
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={() => void handleAnalyze()}
            className="inline-flex items-center gap-2 rounded-lg bg-accent-primary px-4 py-2 text-sm font-medium text-text-primary hover:opacity-90 disabled:opacity-50"
          >
            {isAnalyzing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {isAnalyzing ? "Analyzing Audio..." : "Analyze Track"}
          </button>
        )}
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
            icon={Music2}
            badge="No Track Selected"
            title="Import a Track to Analyze"
            description="Drop an audio file above to detect its BPM, beat grid, musical key, chords, and song sections."
          />
        </div>
      ) : !analysis ? (
        <div className="space-y-4">
          <EmptyState
            icon={Sparkles}
            badge="Ready for Analysis"
            title={`Analyze "${activeTrack.name}"`}
            description="Click Analyze Track above to run local Librosa BPM, key, beat grid, chord, and section detection."
          />
          <LyricsPanel />
        </div>
      ) : (
        <div className="space-y-4">
          {/* BPM, Key & Smart Metronome Row */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <PanelCard
              title="Tempo &amp; Beat Grid"
              action={
                <StatusBadge
                  label={bpmVerified ? "Verified" : "Estimated"}
                  variant={bpmVerified ? "success" : "secondary"}
                />
              }
            >
              <div className="space-y-2.5 text-xs">
                <div className="font-mono text-2xl font-bold text-text-primary">
                  {activeBpm?.toFixed(1)} <span className="text-xs text-text-secondary">BPM</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="number"
                    step="0.5"
                    value={manualBpmInput}
                    onChange={(e) => setManualBpmInput(e.target.value)}
                    className="w-24 rounded border border-border-subtle bg-bg-secondary px-2 py-1 font-mono text-xs text-text-primary"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = parseFloat(manualBpmInput);
                      if (!Number.isNaN(val) && val > 20) setBpmVerified(val);
                    }}
                    className="inline-flex items-center gap-1 rounded border border-border-subtle bg-bg-secondary px-2 py-1 text-[11px] text-text-primary hover:border-status-success"
                  >
                    <CheckCircle2 className="h-3 w-3 text-status-success" />
                    Verify
                  </button>
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-text-secondary">
                    <span>Beat Grid Offset</span>
                    <span className="font-mono">{beatGridOffsetSec.toFixed(2)}s</span>
                  </div>
                  <input
                    type="range"
                    min={-0.5}
                    max={0.5}
                    step={0.01}
                    value={beatGridOffsetSec}
                    onChange={(e) => setBeatGridOffsetSec(Number(e.target.value))}
                    className="h-1 w-full cursor-pointer accent-accent-secondary"
                  />
                </div>
              </div>
            </PanelCard>

            <PanelCard
              title="Musical Key"
              action={
                <StatusBadge
                  label={keyVerified ? "Verified" : "Estimated"}
                  variant={keyVerified ? "success" : "secondary"}
                />
              }
            >
              <div className="space-y-2.5 text-xs">
                <div className="font-mono text-2xl font-bold text-accent-secondary">
                  {displayedKey}
                </div>
                {edits.pitchSemitones !== 0 && (
                  <p className="font-mono text-[11px] text-accent-primary">
                    Transposed {edits.pitchSemitones > 0 ? `+${edits.pitchSemitones}` : edits.pitchSemitones} st from {baseKey}
                  </p>
                )}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={manualKeyInput}
                    onChange={(e) => setManualKeyInput(e.target.value)}
                    placeholder="e.g. A Minor"
                    className="w-28 rounded border border-border-subtle bg-bg-secondary px-2 py-1 font-mono text-xs text-text-primary"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (manualKeyInput.trim()) setKeyVerified(manualKeyInput.trim());
                    }}
                    className="inline-flex items-center gap-1 rounded border border-border-subtle bg-bg-secondary px-2 py-1 text-[11px] text-text-primary hover:border-status-success"
                  >
                    <CheckCircle2 className="h-3 w-3 text-status-success" />
                    Verify
                  </button>
                </div>
              </div>
            </PanelCard>

            <PanelCard
              title="Smart Metronome"
              subtitle={`${analysis.beats.length} detected beats`}
            >
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-text-secondary">Click Track</span>
                  <button
                    type="button"
                    onClick={toggleMetronome}
                    className={`rounded-md px-3 py-1 font-medium ${
                      metronomeEnabled
                        ? "bg-accent-secondary/20 text-accent-secondary ring-1 ring-accent-secondary/50"
                        : "border border-border-subtle bg-bg-secondary text-text-secondary"
                    }`}
                  >
                    {metronomeEnabled ? "ON" : "OFF"}
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <Volume2 className="h-3.5 w-3.5 text-text-secondary" />
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={metronomeVolume}
                    onChange={(e) => setMetronomeVolume(Number(e.target.value))}
                    className="h-1.5 flex-1 cursor-pointer accent-accent-secondary"
                  />
                  <span className="w-8 text-right font-mono text-[11px]">
                    {Math.round(metronomeVolume * 100)}%
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCountInAndPlay()}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-bg-secondary py-1.5 text-xs font-medium text-text-primary hover:border-accent-primary"
                >
                  <Play className="h-3.5 w-3.5 text-accent-primary" />
                  4-Beat Count-In &amp; Play
                </button>
              </div>
            </PanelCard>
          </div>

          {/* Chord Timeline */}
          <PanelCard
            title="Chord Timeline"
            subtitle="Estimated chords — automatically transposed when pitch changes; click any chord to seek"
          >
            <div className="flex flex-wrap gap-2">
              {analysis.chords.map((c, idx) => {
                const isActive =
                  transport.currentTimeSec >= c.start_sec &&
                  transport.currentTimeSec < c.end_sec;
                const chordName = transposeChord(c.chord, edits.pitchSemitones);
                return (
                  <button
                    key={`${c.start_sec}-${idx}`}
                    type="button"
                    onClick={() => requestSeek(c.start_sec)}
                    className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                      isActive
                        ? "border-accent-primary bg-accent-primary/20 text-text-primary"
                        : "border-border-subtle bg-bg-secondary text-text-secondary hover:border-accent-secondary/60 hover:text-text-primary"
                    }`}
                  >
                    <div className="font-mono text-sm font-bold text-text-primary">
                      {chordName}
                    </div>
                    <div className="font-mono text-[10px]">
                      {c.start_sec.toFixed(1)}s–{c.end_sec.toFixed(1)}s
                    </div>
                  </button>
                );
              })}
            </div>
          </PanelCard>

          {/* Song Sections & Practice Loops */}
          <PanelCard
            title="Section Markers &amp; Practice Loops"
            subtitle="Jump to a section or loop it in the Studio"
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {analysis.sections.map((sec, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-lg border border-border-subtle bg-bg-secondary px-3 py-2 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => requestSeek(sec.start_sec)}
                    className="text-left hover:text-accent-primary"
                  >
                    <div className="font-semibold text-text-primary">{sec.label}</div>
                    <div className="font-mono text-[10px] text-text-secondary">
                      {sec.start_sec.toFixed(1)}s – {sec.end_sec.toFixed(1)}s
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      updateEdits({
                        loopA: sec.start_sec,
                        loopB: sec.end_sec,
                        abLoopEnabled: true,
                      });
                      requestSeek(sec.start_sec);
                    }}
                    title="Loop this section"
                    className="inline-flex items-center gap-1 rounded border border-border-subtle bg-bg-card px-2 py-1 text-[11px] text-accent-secondary hover:border-accent-secondary"
                  >
                    <Repeat className="h-3 w-3" />
                    Loop
                  </button>
                </div>
              ))}
            </div>
          </PanelCard>

          <LyricsPanel />
        </div>
      )}
    </div>
  );
}
