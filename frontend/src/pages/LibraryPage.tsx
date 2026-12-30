import {
  Archive,
  Edit3,
  FileAudio,
  FolderPlus,
  Play,
  Search,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AudioDropzone } from "../components/AudioDropzone";
import { EmptyState } from "../components/ui/EmptyState";
import { PanelCard } from "../components/ui/PanelCard";
import { StatusBadge } from "../components/ui/StatusBadge";
import {
  API_BASE,
  createProject,
  deleteProject,
  fetchProjects,
  updateProject,
  type ProjectRecord,
} from "../services/api";
import { useAppStore } from "../stores/useAppStore";
import { formatBytes } from "../utils/audioImport";

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function LibraryPage() {
  const {
    tracks,
    activeTrackId,
    stems,
    edits,
    setActiveTrackId,
    removeTrack,
    setActiveNav,
    loadStemSet,
    updateEdits,
  } = useAppStore();

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"recent" | "name">("recent");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");

  const loadProjects = useCallback(() => {
    fetchProjects(search, sort)
      .then(setProjects)
      .catch(() => {});
  }, [search, sort]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const handleSaveAsProject = async (trackId: string) => {
    const t = tracks.find((x) => x.id === trackId);
    if (!t?.backendFileId) return;
    await createProject({
      name: t.name,
      source_file_id: t.backendFileId,
      duration_sec: t.durationSec,
      mixer_state: stems.map((s) => ({
        id: s.id,
        volume: s.volume,
        pan: s.pan,
        muted: s.muted,
        solo: s.solo,
      })),
      edits_state: edits as unknown as Record<string, unknown>,
      stems: stems.map((s) => ({ stem: s.name, streamUrl: s.streamUrl })),
    });
    loadProjects();
  };

  const handleOpenProject = (proj: ProjectRecord) => {
    if (proj.stems.length > 0) {
      loadStemSet(proj.name, proj.stems);
    }
    if (proj.edits_state && Object.keys(proj.edits_state).length > 0) {
      updateEdits(proj.edits_state as Partial<typeof edits>);
    }
    setActiveNav("studio");
  };

  const handleDeleteProject = async (proj: ProjectRecord) => {
    if (!window.confirm(`Delete project "${proj.name}"?`)) return;
    await deleteProject(proj.id);
    loadProjects();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-text-primary">
          Music Library &amp; Projects
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          Import local audio, save SQLite projects, search/sort, and create local backups.
        </p>
      </div>

      <AudioDropzone />

      {/* Saved SQLite Projects */}
      <PanelCard
        title="Saved Projects (SQLite)"
        subtitle={`${projects.length} project(s)`}
        action={
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-text-secondary" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search projects..."
                className="rounded-lg border border-border-subtle bg-bg-secondary py-1.5 pl-8 pr-3 text-xs text-text-primary focus:border-accent-primary focus:outline-none"
              />
            </div>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as "recent" | "name")}
              className="rounded-lg border border-border-subtle bg-bg-secondary px-2.5 py-1.5 text-xs text-text-primary"
            >
              <option value="recent">Most Recent</option>
              <option value="name">Name (A–Z)</option>
            </select>
          </div>
        }
      >
        {projects.length === 0 ? (
          <p className="text-xs text-text-secondary">
            No saved projects yet. Import a track below and click &ldquo;Save Project&rdquo;.
          </p>
        ) : (
          <div className="divide-y divide-border-subtle">
            {projects.map((proj) => (
              <div
                key={proj.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 flex-1">
                  {renamingId === proj.id ? (
                    <input
                      type="text"
                      value={renameText}
                      autoFocus
                      onChange={(e) => setRenameText(e.target.value)}
                      onBlur={async () => {
                        if (renameText.trim()) {
                          await updateProject(proj.id, { name: renameText.trim() });
                          loadProjects();
                        }
                        setRenamingId(null);
                      }}
                      onKeyDown={async (e) => {
                        if (e.key === "Enter" && renameText.trim()) {
                          await updateProject(proj.id, { name: renameText.trim() });
                          setRenamingId(null);
                          loadProjects();
                        }
                      }}
                      className="rounded border border-accent-primary bg-bg-secondary px-2 py-0.5 text-sm text-text-primary focus:outline-none"
                    />
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold text-text-primary">
                        {proj.name}
                      </span>
                      {proj.stems.length > 0 && (
                        <StatusBadge label={`${proj.stems.length} Stems`} variant="secondary" />
                      )}
                    </div>
                  )}
                  <div className="mt-0.5 font-mono text-[11px] text-text-secondary">
                    {formatDuration(proj.duration_sec)} • Updated{" "}
                    {new Date(proj.updated_at).toLocaleString()}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleOpenProject(proj)}
                    className="inline-flex items-center gap-1 rounded-lg bg-accent-primary px-2.5 py-1.5 text-xs font-medium text-text-primary hover:opacity-90"
                  >
                    <Play className="h-3 w-3" />
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingId(proj.id);
                      setRenameText(proj.name);
                    }}
                    title="Rename Project"
                    className="rounded-lg border border-border-subtle bg-bg-secondary p-1.5 text-text-secondary hover:text-text-primary"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <form
                    method="POST"
                    action={`${API_BASE}/projects/${proj.id}/backup`}
                    target="_blank"
                  >
                    <button
                      type="submit"
                      title="Download Local ZIP Backup"
                      className="rounded-lg border border-border-subtle bg-bg-secondary p-1.5 text-text-secondary hover:text-accent-secondary"
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </button>
                  </form>
                  <button
                    type="button"
                    onClick={() => void handleDeleteProject(proj)}
                    title="Delete Project"
                    className="rounded-lg border border-border-subtle bg-bg-secondary p-1.5 text-text-secondary hover:border-status-error/50 hover:text-status-error"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </PanelCard>

      {/* Imported Audio Files */}
      {tracks.length === 0 ? (
        <EmptyState
          icon={FileAudio}
          badge="Ready for Import"
          title="No Audio Loaded in Session"
          description="Drop an MP3, WAV, FLAC, M4A, AAC, OGG, or MP4 file above to decode its waveform and save it as a project."
        />
      ) : (
        <PanelCard
          title="Session Audio Files"
          subtitle={`${tracks.length} local ${tracks.length === 1 ? "file" : "files"}`}
        >
          <div className="divide-y divide-border-subtle">
            {tracks.map((track) => {
              const isActive = track.id === activeTrackId;
              return (
                <div
                  key={track.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold text-text-primary">
                        {track.name}
                      </span>
                      <StatusBadge
                        label={track.format}
                        variant={isActive ? "primary" : "neutral"}
                      />
                    </div>
                    <div className="mt-1 flex flex-wrap gap-3 font-mono text-[11px] text-text-secondary">
                      <span>{formatDuration(track.durationSec)}</span>
                      <span>{track.sampleRate} Hz</span>
                      <span>{track.channels}ch</span>
                      <span>{formatBytes(track.fileSizeBytes)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {track.backendFileId && (
                      <button
                        type="button"
                        onClick={() => void handleSaveAsProject(track.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-secondary px-3 py-1.5 text-xs font-medium text-text-primary hover:border-accent-secondary"
                      >
                        <FolderPlus className="h-3.5 w-3.5 text-accent-secondary" />
                        Save Project
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTrackId(track.id);
                        setActiveNav("studio");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-accent-primary px-3 py-1.5 text-xs font-medium text-text-primary hover:opacity-90"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Open in Studio
                    </button>
                    <button
                      type="button"
                      onClick={() => removeTrack(track.id)}
                      title="Remove from session"
                      className="rounded-lg border border-border-subtle bg-bg-secondary p-1.5 text-text-secondary hover:border-status-error/50 hover:text-status-error"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </PanelCard>
      )}
    </div>
  );
}
