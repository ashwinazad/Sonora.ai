import type { AudioValidationResult, ImportedTrack } from "../types/audio";

const SUPPORTED_EXTENSIONS = new Set([
  "mp3",
  "wav",
  "flac",
  "m4a",
  "aac",
  "ogg",
  "opus",
  "webm",
  "mp4",
]);

const MAX_FILE_SIZE_BYTES = 500 * 1024 * 1024; // 500 MB browser-buffer safety guard

export function validateAudioFile(file: File): AudioValidationResult {
  if (!file || file.size === 0) {
    return { valid: false, error: "The selected file is empty (0 bytes)." };
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `File exceeds the 500 MB browser import limit (${formatBytes(file.size)}).`,
    };
  }
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!SUPPORTED_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      error: `Unsupported file format ".${ext || "unknown"}". Supported: MP3, WAV, FLAC, M4A, AAC, OGG, OPUS, WEBM, MP4.`,
    };
  }
  return { valid: true };
}

export async function computeFileSha256(buffer: ArrayBuffer): Promise<string> {
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function extractAudioMetadata(file: File): Promise<{
  durationSec: number;
  sampleRate: number;
  channels: number;
  sha256: string;
}> {
  const arrayBuffer = await file.arrayBuffer();
  const sha256 = await computeFileSha256(arrayBuffer);

  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    return {
      durationSec: decoded.duration,
      sampleRate: decoded.sampleRate,
      channels: decoded.numberOfChannels,
      sha256,
    };
  } finally {
    await ctx.close();
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function createImportedTrack(
  file: File,
  meta: { durationSec: number; sampleRate: number; channels: number; sha256: string }
): ImportedTrack {
  const ext = file.name.split(".").pop()?.toUpperCase() ?? "AUDIO";
  const baseName = file.name.replace(/\.[^/.]+$/, "");
  return {
    id: crypto.randomUUID(),
    name: baseName,
    fileName: file.name,
    format: ext,
    fileSizeBytes: file.size,
    durationSec: meta.durationSec,
    sampleRate: meta.sampleRate,
    channels: meta.channels,
    sha256: meta.sha256,
    objectUrl: URL.createObjectURL(file),
    importedAt: new Date().toISOString(),
  };
}
