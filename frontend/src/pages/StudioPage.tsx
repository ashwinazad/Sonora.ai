import { FolderOpen, Sliders } from "lucide-react";
import { AudioDropzone } from "../components/AudioDropzone";
import { MultitrackMixer } from "../components/MultitrackMixer";
import { WaveformPlayer } from "../components/WaveformPlayer";
import { EmptyState } from "../components/ui/EmptyState";
import { PanelCard } from "../components/ui/PanelCard";
import { useAppStore } from "../stores/useAppStore";

export function StudioPage() {
  const { tracks, activeTrackId, setActiveTrackId, setActiveNav, stems } =
    useAppStore();
  const activeTrack = tracks.find((t) => t.id === activeTrackId) ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">
            Music Studio
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Waveform playback, timeline scrubbing, and transport controls.
          </p>
        </div>

        {tracks.length > 1 && (
          <select
            value={activeTrackId ?? ""}
            onChange={(e) => setActiveTrackId(e.target.value)}
            aria-label="Select Active Track"
            className="rounded-lg border border-border-subtle bg-bg-card px-3 py-1.5 text-xs text-text-primary focus:border-accent-primary focus:outline-none"
          >
            {tracks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.format})
              </option>
            ))}
          </select>
        )}
      </div>

      {stems.length > 0 ? (
        <MultitrackMixer />
      ) : activeTrack ? (
        <div className="space-y-4">
          <WaveformPlayer track={activeTrack} />
          <PanelCard
            title="Multitrack Mixer &amp; Stem Lanes"
            subtitle="Separate stems in AI Separation to unlock multitrack mixing"
          >
            <p className="text-xs text-text-secondary">
              Run 2-stem, 4-stem, or 6-stem separation in AI Separation and click
              &ldquo;Open Stems in Studio Mixer&rdquo; to mix all stems in sample-accurate sync.
            </p>
          </PanelCard>
        </div>
      ) : (
        <div className="space-y-4">
          <AudioDropzone />
          <EmptyState
            icon={Sliders}
            badge="No Track Loaded"
            title="Import Audio to Start"
            description="Drop an audio file above or open one from your Music Library to view its waveform and use the transport controls."
            action={
              <button
                type="button"
                onClick={() => setActiveNav("library")}
                className="inline-flex items-center gap-2 rounded-lg border border-border-subtle bg-bg-card px-4 py-2 text-xs font-medium text-text-primary hover:border-accent-primary/60"
              >
                <FolderOpen className="h-4 w-4 text-accent-primary" />
                Go to Music Library
              </button>
            }
          />
        </div>
      )}
    </div>
  );
}
