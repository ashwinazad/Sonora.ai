import {
  AudioLines,
  Cpu,
  FolderOpen,
  HardDrive,
  ShieldCheck,
  Sliders,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { EmptyState } from "../components/ui/EmptyState";
import { PanelCard } from "../components/ui/PanelCard";
import { StatusBadge } from "../components/ui/StatusBadge";
import {
  cleanupTempCache,
  fetchProjects,
  fetchStorageStats,
  type ProjectRecord,
  type StorageStats,
} from "../services/api";
import { useAppStore } from "../stores/useAppStore";

export function DashboardPage() {
  const { setActiveNav, settings, loadStemSet } = useAppStore();
  const [recentProjects, setRecentProjects] = useState<ProjectRecord[]>([]);
  const [storage, setStorage] = useState<StorageStats | null>(null);
  const [cleanupMsg, setCleanupMsg] = useState<string | null>(null);

  const loadStats = () => {
    fetchProjects("", "recent")
      .then((list) => setRecentProjects(list.slice(0, 4)))
      .catch(() => {});
    fetchStorageStats()
      .then(setStorage)
      .catch(() => {});
  };

  useEffect(() => {
    loadStats();
  }, []);

  const handleCleanup = async () => {
    const res = await cleanupTempCache();
    setCleanupMsg(`Removed ${res.removed_files} temp file(s), freed ${res.freed_mb} MB.`);
    loadStats();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">
            Welcome to SONORA AI
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Personal, 100% offline AI music separation, mixing, and analysis studio.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge label="Local SQLite + GPU Studio" variant="primary" />
          <StatusBadge label="Offline Ready" variant="success" />
        </div>
      </div>

      {/* System & Storage Summary */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <PanelCard
          title="Hardware Budget"
          subtitle="6 GB VRAM Discipline"
          action={<Cpu className="h-4 w-4 text-accent-secondary" />}
        >
          <div className="space-y-1 font-mono text-xs text-text-secondary">
            <div>
              Device:{" "}
              <span className="uppercase text-text-primary">
                {settings.computeDevice}
              </span>
            </div>
            <div>
              Chunk Size:{" "}
              <span className="text-accent-secondary">
                {settings.segmentSeconds}s
              </span>
            </div>
          </div>
        </PanelCard>

        <PanelCard
          title="Local Storage Usage"
          subtitle={storage ? `${storage.total_mb} MB used locally` : "Backend offline"}
          action={<HardDrive className="h-4 w-4 text-accent-primary" />}
        >
          {storage ? (
            <div className="space-y-2 text-xs">
              <div className="grid grid-cols-2 gap-1 font-mono text-[11px] text-text-secondary">
                <span>Imports: {storage.imports_mb} MB</span>
                <span>Stems: {storage.stems_mb} MB</span>
                <span>Cache: {storage.cache_mb} MB</span>
                <span>Backups: {storage.backups_mb} MB</span>
              </div>
              <button
                type="button"
                onClick={() => void handleCleanup()}
                className="inline-flex items-center gap-1 rounded border border-border-subtle bg-bg-secondary px-2 py-1 text-[11px] text-text-secondary hover:text-text-primary"
              >
                <Trash2 className="h-3 w-3" />
                Clean Temp Cache
              </button>
              {cleanupMsg && (
                <p className="text-[11px] text-status-success">{cleanupMsg}</p>
              )}
            </div>
          ) : (
            <p className="text-xs text-text-secondary">
              Start the FastAPI backend to inspect local storage usage.
            </p>
          )}
        </PanelCard>

        <PanelCard
          title="Privacy &amp; Storage"
          subtitle="Local Filesystem + SQLite"
          action={<ShieldCheck className="h-4 w-4 text-status-success" />}
        >
          <p className="text-xs text-text-secondary">
            Zero cloud APIs, zero telemetry, zero accounts. All imported audio,
            stems, and projects remain on your machine.
          </p>
        </PanelCard>
      </div>

      {/* Quick Actions & Recent Projects */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <PanelCard
          title="Quick Navigation"
          subtitle="Jump to core studio workspaces"
        >
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setActiveNav("separation")}
              className="flex items-center gap-2 rounded-lg border border-border-subtle bg-bg-secondary px-3 py-2.5 text-left text-xs font-medium text-text-primary transition-colors hover:border-accent-primary/60 hover:bg-bg-main"
            >
              <AudioLines className="h-4 w-4 text-accent-primary" />
              AI Separation
            </button>
            <button
              type="button"
              onClick={() => setActiveNav("studio")}
              className="flex items-center gap-2 rounded-lg border border-border-subtle bg-bg-secondary px-3 py-2.5 text-left text-xs font-medium text-text-primary transition-colors hover:border-accent-primary/60 hover:bg-bg-main"
            >
              <Sliders className="h-4 w-4 text-accent-secondary" />
              Music Studio
            </button>
            <button
              type="button"
              onClick={() => setActiveNav("library")}
              className="flex items-center gap-2 rounded-lg border border-border-subtle bg-bg-secondary px-3 py-2.5 text-left text-xs font-medium text-text-primary transition-colors hover:border-accent-primary/60 hover:bg-bg-main"
            >
              <FolderOpen className="h-4 w-4 text-text-secondary" />
              Music Library
            </button>
            <button
              type="button"
              onClick={() => setActiveNav("settings")}
              className="flex items-center gap-2 rounded-lg border border-border-subtle bg-bg-secondary px-3 py-2.5 text-left text-xs font-medium text-text-primary transition-colors hover:border-accent-primary/60 hover:bg-bg-main"
            >
              <HardDrive className="h-4 w-4 text-text-secondary" />
              Settings
            </button>
          </div>
        </PanelCard>

        {recentProjects.length === 0 ? (
          <EmptyState
            icon={FolderOpen}
            badge="SQLite Library"
            title="No Saved Projects Yet"
            description="Import an audio file in Music Library and click Save Project to resume sessions anytime."
          />
        ) : (
          <PanelCard
            title="Recent Projects"
            subtitle="Click any project to resume"
          >
            <div className="divide-y divide-border-subtle">
              {recentProjects.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    if (p.stems.length > 0) loadStemSet(p.name, p.stems);
                    setActiveNav("studio");
                  }}
                  className="flex w-full items-center justify-between py-2 text-left text-xs hover:text-accent-primary first:pt-0 last:pb-0"
                >
                  <span className="font-medium text-text-primary">{p.name}</span>
                  <span className="font-mono text-[11px] text-text-secondary">
                    {new Date(p.updated_at).toLocaleDateString()}
                  </span>
                </button>
              ))}
            </div>
          </PanelCard>
        )}
      </div>
    </div>
  );
}
