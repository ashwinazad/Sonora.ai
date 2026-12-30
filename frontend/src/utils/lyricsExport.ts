import type { LyricSegment } from "../services/api";

function fmtSrtTime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  const ms = Math.floor((sec % 1) * 1000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(ms).padStart(3, "0")}`;
}

function fmtLrcTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = (sec % 60).toFixed(2).padStart(5, "0");
  return `${String(m).padStart(2, "0")}:${s}`;
}

export function exportLyricsText(
  segments: LyricSegment[],
  format: "srt" | "lrc" | "txt"
): string {
  if (format === "txt") {
    return segments.map((s) => s.text).join("\n");
  }
  if (format === "lrc") {
    return segments
      .map((s) => `[${fmtLrcTime(s.start_sec)}] ${s.text}`)
      .join("\n");
  }
  return segments
    .map(
      (s, i) =>
        `${i + 1}\n${fmtSrtTime(s.start_sec)} --> ${fmtSrtTime(s.end_sec)}\n${s.text}\n`
    )
    .join("\n");
}

export function downloadTextFile(
  filename: string,
  content: string
): void {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
