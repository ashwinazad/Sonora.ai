import { RotateCcw } from "lucide-react";
import { PanelCard } from "../components/ui/PanelCard";
import { useAppStore } from "../stores/useAppStore";
import type { ComputeDevice, ExportFormat, SeparationMode } from "../types/studio";

export function SettingsPage() {
  const { settings, updateSettings, resetSettings } = useAppStore();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">
            Settings
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Configure local GPU/CPU execution, 6 GB VRAM chunking, and studio defaults.
          </p>
        </div>
        <button
          type="button"
          onClick={resetSettings}
          className="inline-flex items-center gap-2 rounded-lg border border-border-subtle bg-bg-card px-3 py-2 text-xs font-medium text-text-secondary transition-colors hover:text-text-primary"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Defaults
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <PanelCard
          title="AI Compute &amp; VRAM Discipline"
          subtitle="Optimized for NVIDIA RTX 4050 (6 GB VRAM)"
        >
          <div className="space-y-4 text-sm">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                Preferred Compute Device
              </label>
              <select
                value={settings.computeDevice}
                onChange={(e) =>
                  updateSettings({ computeDevice: e.target.value as ComputeDevice })
                }
                className="w-full rounded-lg border border-border-subtle bg-bg-secondary px-3 py-2 text-sm text-text-primary focus:border-accent-primary focus:outline-none"
              >
                <option value="auto">Auto (CUDA GPU with CPU Fallback)</option>
                <option value="cuda">CUDA GPU Only (RTX 4050)</option>
                <option value="cpu">CPU Only</option>
              </select>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-text-secondary">
                  Chunk / Segment Length
                </span>
                <span className="font-mono text-accent-secondary">
                  {settings.segmentSeconds}s
                </span>
              </div>
              <input
                type="range"
                min={4}
                max={15}
                step={1}
                value={settings.segmentSeconds}
                onChange={(e) =>
                  updateSettings({ segmentSeconds: Number(e.target.value) })
                }
                className="h-1.5 w-full cursor-pointer accent-accent-primary"
              />
              <p className="mt-1 text-xs text-text-secondary">
                Smaller chunks reduce peak VRAM usage on long tracks. Recommended: 7s.
              </p>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-border-subtle bg-bg-secondary px-3 py-2.5">
              <div>
                <div className="text-xs font-medium text-text-primary">
                  Unload Models After Each Job
                </div>
                <div className="text-[11px] text-text-secondary">
                  Frees GPU VRAM immediately after separation or transcription
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.autoUnloadModels}
                onChange={(e) =>
                  updateSettings({ autoUnloadModels: e.target.checked })
                }
                className="h-4 w-4 accent-accent-primary"
              />
            </label>
          </div>
        </PanelCard>

        <PanelCard
          title="Studio &amp; Export Defaults"
          subtitle="Default separation and output formats"
        >
          <div className="space-y-4 text-sm">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                Default Separation Mode
              </label>
              <select
                value={settings.defaultSeparationMode}
                onChange={(e) =>
                  updateSettings({
                    defaultSeparationMode: e.target.value as SeparationMode,
                  })
                }
                className="w-full rounded-lg border border-border-subtle bg-bg-secondary px-3 py-2 text-sm text-text-primary focus:border-accent-primary focus:outline-none"
              >
                <option value="2stem">2-Stem (Vocals / Instrumental)</option>
                <option value="4stem">4-Stem (Vocals / Drums / Bass / Other)</option>
                <option value="6stem">6-Stem (+ Guitar / Piano)</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                Default Export Format
              </label>
              <select
                value={settings.defaultExportFormat}
                onChange={(e) =>
                  updateSettings({
                    defaultExportFormat: e.target.value as ExportFormat,
                  })
                }
                className="w-full rounded-lg border border-border-subtle bg-bg-secondary px-3 py-2 text-sm text-text-primary focus:border-accent-primary focus:outline-none"
              >
                <option value="wav">WAV (Lossless PCM)</option>
                <option value="flac">FLAC (Lossless Compressed)</option>
                <option value="mp3">MP3 (320 kbps)</option>
              </select>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-border-subtle bg-bg-secondary px-3 py-2.5">
              <div>
                <div className="text-xs font-medium text-text-primary">
                  Strict Offline Mode
                </div>
                <div className="text-[11px] text-text-secondary">
                  Never attempt network calls during normal studio operation
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.offlineModeOnly}
                onChange={(e) =>
                  updateSettings({ offlineModeOnly: e.target.checked })
                }
                className="h-4 w-4 accent-accent-primary"
              />
            </label>
          </div>
        </PanelCard>
      </div>
    </div>
  );
}
