import { Download, Edit3, Loader2, Mic, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { transcribeTrackLyrics, type LyricSegment } from "../services/api";
import { useAppStore } from "../stores/useAppStore";
import { downloadTextFile, exportLyricsText } from "../utils/lyricsExport";
import { PanelCard } from "./ui/PanelCard";
import { StatusBadge } from "./ui/StatusBadge";

export function LyricsPanel() {
  const { tracks, activeTrackId, settings, transport, requestSeek } =
    useAppStore();
  const activeTrack = tracks.find((t) => t.id === activeTrackId) ?? null;

  const [modelSize, setModelSize] = useState<"base" | "small" | "medium">("small");
  const [segments, setSegments] = useState<LyricSegment[]>([]);
  const [language, setLanguage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeLineRef = useRef<HTMLDivElement | null>(null);

  const activeSegmentId =
    segments.find(
      (s) =>
        transport.currentTimeSec >= s.start_sec &&
        transport.currentTimeSec <= s.end_sec
    )?.id ?? null;

  useEffect(() => {
    activeLineRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  }, [activeSegmentId]);

  const handleTranscribe = async () => {
    if (!activeTrack?.backendFileId) return;
    setIsTranscribing(true);
    setError(null);
    try {
      const res = await transcribeTrackLyrics({
        file_id: activeTrack.backendFileId,
        model_size: modelSize,
        device: settings.computeDevice,
      });
      setSegments(res.segments);
      setLanguage(res.language);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transcription failed.");
    } finally {
      setIsTranscribing(false);
    }
  };

  const filtered = searchQuery.trim()
    ? segments.filter((s) =>
        s.text.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : segments;

  return (
    <PanelCard
      title="AI Lyrics Transcription (Faster-Whisper)"
      subtitle="Singing voices with heavy reverb or harmonies may reduce accuracy; isolated vocals work best."
      action={
        <div className="flex flex-wrap items-center gap-2">
          {language && (
            <StatusBadge label={`Lang: ${language.toUpperCase()}`} variant="secondary" />
          )}
          <select
            value={modelSize}
            onChange={(e) =>
              setModelSize(e.target.value as "base" | "small" | "medium")
            }
            disabled={isTranscribing}
            className="rounded border border-border-subtle bg-bg-secondary px-2 py-1 text-xs text-text-primary"
          >
            <option value="base">Base (~150 MB)</option>
            <option value="small">Small (~480 MB)</option>
            <option value="medium">Medium (~1.5 GB)</option>
          </select>
          <button
            type="button"
            disabled={!activeTrack?.backendFileId || isTranscribing}
            onClick={() => void handleTranscribe()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent-primary px-3 py-1.5 text-xs font-medium text-text-primary hover:opacity-90 disabled:opacity-40"
          >
            {isTranscribing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Mic className="h-3.5 w-3.5" />
            )}
            {isTranscribing ? "Transcribing..." : "Transcribe Lyrics"}
          </button>
        </div>
      }
    >
      {error && (
        <div className="mb-3 rounded-lg border border-status-error/40 bg-status-error/10 px-3 py-2 text-xs text-status-error">
          {error}
        </div>
      )}

      {segments.length === 0 ? (
        <p className="text-xs text-text-secondary">
          Click <strong>Transcribe Lyrics</strong> to run local Faster-Whisper
          transcription with automatic language detection and timestamp sync.
        </p>
      ) : (
        <div className="space-y-3">
          {/* Search & Export Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-text-secondary" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search lyrics..."
                className="w-full rounded-lg border border-border-subtle bg-bg-secondary py-1.5 pl-8 pr-3 text-xs text-text-primary focus:border-accent-primary focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5">
              {(["srt", "lrc", "txt"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      `${activeTrack?.name ?? "lyrics"}.${fmt}`,
                      exportLyricsText(segments, fmt)
                    )
                  }
                  className="inline-flex items-center gap-1 rounded border border-border-subtle bg-bg-secondary px-2.5 py-1.5 font-mono text-[11px] uppercase text-text-primary hover:border-accent-secondary"
                >
                  <Download className="h-3 w-3" />
                  {fmt}
                </button>
              ))}
            </div>
          </div>

          {/* Synced Lyrics List */}
          <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
            {filtered.map((seg) => {
              const isActive = seg.id === activeSegmentId;
              const isEditing = editingId === seg.id;
              return (
                <div
                  key={seg.id}
                  ref={isActive ? activeLineRef : undefined}
                  className={`flex items-start justify-between gap-3 rounded-lg border px-3 py-2 text-xs transition-colors ${
                    isActive
                      ? "border-accent-primary bg-accent-primary/15"
                      : "border-border-subtle bg-bg-secondary/70"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => requestSeek(seg.start_sec)}
                    className="shrink-0 font-mono text-[11px] text-accent-secondary hover:underline"
                  >
                    {seg.start_sec.toFixed(1)}s
                  </button>

                  {isEditing ? (
                    <input
                      type="text"
                      value={editValue}
                      autoFocus
                      onChange={(e) => setEditValue(e.target.value)}
                      onBlur={() => {
                        setSegments((prev) =>
                          prev.map((s) =>
                            s.id === seg.id
                              ? { ...s, text: editValue, verified: true }
                              : s
                          )
                        );
                        setEditingId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          setSegments((prev) =>
                            prev.map((s) =>
                              s.id === seg.id
                                ? { ...s, text: editValue, verified: true }
                                : s
                            )
                          );
                          setEditingId(null);
                        }
                      }}
                      className="flex-1 rounded border border-accent-primary bg-bg-main px-2 py-0.5 text-xs text-text-primary focus:outline-none"
                    />
                  ) : (
                    <span className="flex-1 text-text-primary">{seg.text}</span>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(seg.id);
                      setEditValue(seg.text);
                    }}
                    title="Edit lyric line"
                    className="shrink-0 text-text-secondary hover:text-text-primary"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </PanelCard>
  );
}
