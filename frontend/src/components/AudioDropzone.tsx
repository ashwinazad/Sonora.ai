import { AlertCircle, CheckCircle2, FileAudio, Loader2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { useAppStore } from "../stores/useAppStore";
import { uploadAudioToBackend } from "../services/api";
import {
  computeFileSha256,
  createImportedTrack,
  extractAudioMetadata,
  validateAudioFile,
} from "../utils/audioImport";

interface AudioDropzoneProps {
  onImported?: () => void;
}

export function AudioDropzone({ onImported }: AudioDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { tracks, addTrack, setActiveTrackId } = useAppStore();
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const file = fileList[0];

    setErrorMsg(null);
    setNoticeMsg(null);

    const validation = validateAudioFile(file);
    if (!validation.valid) {
      setErrorMsg(validation.error ?? "Invalid audio file.");
      return;
    }

    setIsProcessing(true);
    try {
      const buffer = await file.arrayBuffer();
      const sha256 = await computeFileSha256(buffer);
      const duplicate = tracks.find((t) => t.sha256 === sha256);
      if (duplicate) {
        setActiveTrackId(duplicate.id);
        setNoticeMsg(`"${duplicate.fileName}" is already in your library — loaded existing track.`);
        onImported?.();
        return;
      }

      const meta = await extractAudioMetadata(file);
      const track = createImportedTrack(file, meta);

      // Register with FastAPI backend if running
      let backendNotice = "";
      try {
        const backendFile = await uploadAudioToBackend(file);
        track.backendFileId = backendFile.file_id;
        backendNotice = " • Synced with AI Backend";
      } catch {
        backendNotice = " • Local browser mode (start backend for AI separation)";
      }

      addTrack(track);
      setNoticeMsg(
        `Imported "${track.fileName}" (${track.sampleRate} Hz, ${track.channels}ch)${backendNotice}.`
      );
      onImported?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to decode audio file.";
      setErrorMsg(`Could not decode "${file.name}": ${msg}`);
    } finally {
      setIsProcessing(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  };

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        onClick={() => !isProcessing && inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !isProcessing) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
          isDragging
            ? "border-accent-primary bg-accent-primary/10"
            : "border-border-subtle bg-bg-secondary/70 hover:border-accent-primary/60 hover:bg-bg-card/60"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".mp3,.wav,.flac,.m4a,.aac,.ogg,.opus,.webm,.mp4,audio/*,video/*"
          className="hidden"
          onChange={(e) => void handleFiles(e.target.files)}
        />

        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-border-subtle bg-bg-card text-accent-primary">
          {isProcessing ? (
            <Loader2 className="h-6 w-6 animate-spin" />
          ) : (
            <Upload className="h-6 w-6" />
          )}
        </div>

        <p className="text-sm font-semibold text-text-primary">
          {isProcessing
            ? "Decoding audio & extracting metadata..."
            : "Drag & drop an audio or video file, or click to browse"}
        </p>
        <p className="mt-1 text-xs text-text-secondary">
          Supports MP3, WAV, FLAC, M4A, AAC, OGG, OPUS, WEBM, MP4 • 100% Local
        </p>
        <div className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-border-subtle bg-bg-card px-2.5 py-1 text-[11px] text-text-secondary">
          <FileAudio className="h-3.5 w-3.5 text-accent-secondary" />
          Duplicate files detected automatically via SHA-256
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2.5 rounded-lg border border-status-error/40 bg-status-error/10 px-3.5 py-2.5 text-xs text-status-error">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {noticeMsg && (
        <div className="flex items-start gap-2.5 rounded-lg border border-status-success/40 bg-status-success/10 px-3.5 py-2.5 text-xs text-status-success">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{noticeMsg}</span>
        </div>
      )}
    </div>
  );
}
