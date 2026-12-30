export interface ImportedTrack {
  id: string;
  backendFileId?: string;
  name: string;
  fileName: string;
  format: string;
  fileSizeBytes: number;
  durationSec: number;
  sampleRate: number;
  channels: number;
  sha256: string;
  objectUrl: string;
  importedAt: string;
}

export interface AudioValidationResult {
  valid: boolean;
  error?: string;
}

export interface StemTrackState {
  id: string;
  name: string;
  label: string;
  streamUrl: string;
  color: string;
  volume: number;
  pan: number;
  muted: boolean;
  solo: boolean;
  peaks: number[];
  peakLevel: number;
  clipping: boolean;
}

export interface AudioEditState {
  pitchSemitones: number;
  tempoRate: number;
  trimStartSec: number;
  trimEndSec: number;
  loopA: number | null;
  loopB: number | null;
  abLoopEnabled: boolean;
  fadeInSec: number;
  fadeOutSec: number;
  eqLowDb: number;
  eqMidDb: number;
  eqHighDb: number;
  reverbMix: number;
  echoMix: number;
  echoDelayMs: number;
  normalize: boolean;
}
