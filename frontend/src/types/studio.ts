export type NavSection =
  | "dashboard"
  | "library"
  | "separation"
  | "studio"
  | "intelligence"
  | "ai-tools"
  | "history"
  | "settings";

export type ComputeDevice = "auto" | "cuda" | "cpu";
export type SeparationMode = "2stem" | "4stem" | "6stem";
export type ExportFormat = "wav" | "mp3" | "flac";

export interface StudioSettings {
  computeDevice: ComputeDevice;
  segmentSeconds: number;
  defaultSeparationMode: SeparationMode;
  defaultExportFormat: ExportFormat;
  autoUnloadModels: boolean;
  offlineModeOnly: boolean;
}

export interface TransportState {
  isPlaying: boolean;
  currentTimeSec: number;
  durationSec: number;
  masterVolume: number;
  loopEnabled: boolean;
  bpm: number | null;
  musicalKey: string | null;
}
