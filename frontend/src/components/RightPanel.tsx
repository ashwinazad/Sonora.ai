import { Cpu, Download, PanelRightClose, SlidersHorizontal, Volume2 } from "lucide-react";
import { useAppStore } from "../stores/useAppStore";
import { formatBytes } from "../utils/audioImport";
import { AudioEffectsRack } from "./AudioEffectsRack";
import { ExportPanel } from "./ExportPanel";
import { PanelCard } from "./ui/PanelCard";
import { StatusBadge } from "./ui/StatusBadge";

const TABS = [
  { id: "track" as const, label: "Track", icon: Volume2 },
  { id: "model" as const, label: "AI Model", icon: Cpu },
  { id: "effects" as const, label: "Effects", icon: SlidersHorizontal },
  { id: "export" as const, label: "Export", icon: Download },
];

export function RightPanel() {
  const {
    rightPanelOpen,
    rightPanelTab,
    setRightPanelTab,
    toggleRightPanel,
    settings,
    tracks,
    activeTrackId,
  } = useAppStore();

  const activeTrack = tracks.find((t) => t.id === activeTrackId) ?? null;

  if (!rightPanelOpen) {
    return null;
  }

  return (
    <aside className="flex w-72 shrink-0 flex-col border-l border-border-subtle bg-bg-secondary">
      {/* Inspector Header */}
      <div className="flex h-14 items-center justify-between border-b border-border-subtle px-4">
        <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
          Inspector
        </span>
        <button
          type="button"
          onClick={toggleRightPanel}
          title="Collapse Inspector"
          className="rounded-md p-1.5 text-text-secondary hover:bg-bg-card hover:text-text-primary"
        >
          <PanelRightClose className="h-4 w-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-4 gap-1 border-b border-border-subtle p-2">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = rightPanelTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRightPanelTab(tab.id)}
              className={`flex flex-col items-center gap-1 rounded-md py-1.5 text-[11px] font-medium transition-colors ${
                active
                  ? "bg-accent-primary/15 text-accent-primary"
                  : "text-text-secondary hover:bg-bg-card hover:text-text-primary"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {rightPanelTab === "track" && (
          <PanelCard
            title="Track Properties"
            subtitle={activeTrack ? activeTrack.fileName : "No audio track loaded"}
          >
            {activeTrack ? (
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-text-secondary">Format</span>
                  <StatusBadge label={activeTrack.format} variant="primary" />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-text-secondary">Sample Rate</span>
                  <span className="font-mono text-text-primary">
                    {activeTrack.sampleRate} Hz
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-text-secondary">Channels</span>
                  <span className="font-mono text-text-primary">
                    {activeTrack.channels}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-text-secondary">File Size</span>
                  <span className="font-mono text-text-primary">
                    {formatBytes(activeTrack.fileSizeBytes)}
                  </span>
                </div>
                <div className="pt-1">
                  <span className="text-text-secondary">SHA-256</span>
                  <div className="mt-0.5 truncate font-mono text-[10px] text-accent-secondary">
                    {activeTrack.sha256}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-text-secondary">
                Import an audio or video file in Music Library or Studio to inspect
                sample rate, channels, duration, and file hash.
              </p>
            )}
          </PanelCard>
        )}

        {rightPanelTab === "model" && (
          <PanelCard title="AI Model Settings" subtitle="Active configuration">
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-text-secondary">Default Mode</span>
                <StatusBadge label={settings.defaultSeparationMode} variant="primary" />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-text-secondary">Device</span>
                <span className="font-mono uppercase text-text-primary">
                  {settings.computeDevice}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-text-secondary">VRAM Chunk</span>
                <span className="font-mono text-accent-secondary">
                  {settings.segmentSeconds}s
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-text-secondary">Auto Unload</span>
                <span className="font-mono text-text-primary">
                  {settings.autoUnloadModels ? "ON" : "OFF"}
                </span>
              </div>
            </div>
          </PanelCard>
        )}

        {rightPanelTab === "effects" && <AudioEffectsRack />}

        {rightPanelTab === "export" && <ExportPanel />}
      </div>
    </aside>
  );
}
