import { create } from "zustand";
import type { MusicAnalysisResponse } from "../services/api";
import type { AudioEditState, ImportedTrack, StemTrackState } from "../types/audio";
import type { NavSection, StudioSettings, TransportState } from "../types/studio";

export const DEFAULT_EDITS: AudioEditState = {
  pitchSemitones: 0,
  tempoRate: 1.0,
  trimStartSec: 0,
  trimEndSec: 0,
  loopA: null,
  loopB: null,
  abLoopEnabled: false,
  fadeInSec: 0,
  fadeOutSec: 0,
  eqLowDb: 0,
  eqMidDb: 0,
  eqHighDb: 0,
  reverbMix: 0,
  echoMix: 0,
  echoDelayMs: 280,
  normalize: false,
};

export const STEM_COLORS: Record<string, string> = {
  vocals: "#8B5CF6",
  drums: "#22D3EE",
  bass: "#22C55E",
  guitar: "#F59E0B",
  piano: "#EC4899",
  other: "#94A3B8",
  no_vocals: "#22D3EE",
};

interface AppState {
  activeNav: NavSection;
  rightPanelOpen: boolean;
  rightPanelTab: "track" | "model" | "effects" | "export";
  settings: StudioSettings;
  transport: TransportState;
  tracks: ImportedTrack[];
  activeTrackId: string | null;
  seekRequestSec: number | null;
  stopSignal: number;

  // Multitrack Mixer State (Phase 7)
  stems: StemTrackState[];
  stemSetTitle: string | null;
  selectedStemId: string | null;

  // Non-Destructive Audio Edits + Undo/Redo (Phase 8)
  edits: AudioEditState;
  editPast: AudioEditState[];
  editFuture: AudioEditState[];

  // Music Intelligence & Smart Metronome (Phase 9)
  analysis: MusicAnalysisResponse | null;
  bpmVerified: number | null;
  keyVerified: string | null;
  beatGridOffsetSec: number;
  metronomeEnabled: boolean;
  metronomeVolume: number;

  setActiveNav: (nav: NavSection) => void;
  toggleRightPanel: () => void;
  setRightPanelTab: (tab: "track" | "model" | "effects" | "export") => void;
  updateSettings: (partial: Partial<StudioSettings>) => void;
  resetSettings: () => void;

  addTrack: (track: ImportedTrack) => void;
  removeTrack: (id: string) => void;
  setActiveTrackId: (id: string | null) => void;
  setIsPlaying: (isPlaying: boolean) => void;
  togglePlayPause: () => void;
  setCurrentTimeSec: (sec: number) => void;
  setDurationSec: (sec: number) => void;
  setMasterVolume: (vol: number) => void;
  toggleLoop: () => void;
  requestSeek: (sec: number) => void;
  clearSeekRequest: () => void;
  triggerStop: () => void;

  loadStemSet: (
    title: string,
    items: { stem: string; streamUrl: string }[]
  ) => void;
  setStemPeaks: (peaksMap: Record<string, number[]>) => void;
  updateStemLevels: (
    levels: Record<string, { peak: number; clipping: boolean }>
  ) => void;
  updateStemControl: (
    id: string,
    partial: Partial<Pick<StemTrackState, "volume" | "pan" | "muted" | "solo">>
  ) => void;
  setSelectedStemId: (id: string | null) => void;
  resetMixerControls: () => void;
  clearStems: () => void;

  updateEdits: (partial: Partial<AudioEditState>) => void;
  undoEdit: () => void;
  redoEdit: () => void;
  resetEdits: () => void;

  setAnalysis: (analysis: MusicAnalysisResponse | null) => void;
  setBpmVerified: (bpm: number | null) => void;
  setKeyVerified: (key: string | null) => void;
  setBeatGridOffsetSec: (offset: number) => void;
  toggleMetronome: () => void;
  setMetronomeVolume: (vol: number) => void;
}

const DEFAULT_SETTINGS: StudioSettings = {
  computeDevice: "auto",
  segmentSeconds: 7,
  defaultSeparationMode: "4stem",
  defaultExportFormat: "wav",
  autoUnloadModels: true,
  offlineModeOnly: true,
};

export const useAppStore = create<AppState>((set) => ({
  activeNav: "dashboard",
  rightPanelOpen: true,
  rightPanelTab: "track",
  settings: DEFAULT_SETTINGS,
  transport: {
    isPlaying: false,
    currentTimeSec: 0,
    durationSec: 0,
    masterVolume: 0.85,
    loopEnabled: false,
    bpm: null,
    musicalKey: null,
  },
  tracks: [],
  activeTrackId: null,
  seekRequestSec: null,
  stopSignal: 0,
  stems: [],
  stemSetTitle: null,
  selectedStemId: null,
  edits: DEFAULT_EDITS,
  editPast: [],
  editFuture: [],
  analysis: null,
  bpmVerified: null,
  keyVerified: null,
  beatGridOffsetSec: 0,
  metronomeEnabled: false,
  metronomeVolume: 0.6,

  setActiveNav: (activeNav) => set({ activeNav }),
  toggleRightPanel: () =>
    set((state) => ({ rightPanelOpen: !state.rightPanelOpen })),
  setRightPanelTab: (rightPanelTab) =>
    set({ rightPanelTab, rightPanelOpen: true }),
  updateSettings: (partial) =>
    set((state) => ({
      settings: { ...state.settings, ...partial },
    })),
  resetSettings: () => set({ settings: DEFAULT_SETTINGS }),

  addTrack: (track) =>
    set((state) => ({
      tracks: [track, ...state.tracks],
      activeTrackId: track.id,
      transport: {
        ...state.transport,
        isPlaying: false,
        currentTimeSec: 0,
        durationSec: track.durationSec,
      },
    })),

  removeTrack: (id) =>
    set((state) => {
      const target = state.tracks.find((t) => t.id === id);
      if (target) {
        URL.revokeObjectURL(target.objectUrl);
      }
      const remaining = state.tracks.filter((t) => t.id !== id);
      const isRemovingActive = state.activeTrackId === id;
      const nextActive = isRemovingActive ? (remaining[0]?.id ?? null) : state.activeTrackId;
      const nextTrack = remaining.find((t) => t.id === nextActive);
      return {
        tracks: remaining,
        activeTrackId: nextActive,
        transport: isRemovingActive
          ? {
              ...state.transport,
              isPlaying: false,
              currentTimeSec: 0,
              durationSec: nextTrack?.durationSec ?? 0,
            }
          : state.transport,
      };
    }),

  setActiveTrackId: (id) =>
    set((state) => {
      const track = state.tracks.find((t) => t.id === id);
      return {
        activeTrackId: id,
        transport: {
          ...state.transport,
          isPlaying: false,
          currentTimeSec: 0,
          durationSec: track?.durationSec ?? 0,
        },
      };
    }),

  setIsPlaying: (isPlaying) =>
    set((state) => ({
      transport: { ...state.transport, isPlaying },
    })),

  togglePlayPause: () =>
    set((state) => ({
      transport: {
        ...state.transport,
        isPlaying: state.transport.durationSec > 0 ? !state.transport.isPlaying : false,
      },
    })),

  setCurrentTimeSec: (currentTimeSec) =>
    set((state) => ({
      transport: { ...state.transport, currentTimeSec },
    })),

  setDurationSec: (durationSec) =>
    set((state) => ({
      transport: { ...state.transport, durationSec },
    })),

  setMasterVolume: (masterVolume) =>
    set((state) => ({
      transport: { ...state.transport, masterVolume },
    })),

  toggleLoop: () =>
    set((state) => ({
      transport: { ...state.transport, loopEnabled: !state.transport.loopEnabled },
    })),

  requestSeek: (seekRequestSec) => set({ seekRequestSec }),
  clearSeekRequest: () => set({ seekRequestSec: null }),
  triggerStop: () =>
    set((state) => ({
      stopSignal: state.stopSignal + 1,
      transport: { ...state.transport, isPlaying: false, currentTimeSec: 0 },
    })),

  loadStemSet: (title, items) =>
    set((state) => ({
      stemSetTitle: title,
      selectedStemId: items[0]?.stem ?? null,
      stems: items.map((item) => ({
        id: item.stem,
        name: item.stem,
        label: item.stem.replace("_", " "),
        streamUrl: item.streamUrl,
        color: STEM_COLORS[item.stem] ?? "#8B5CF6",
        volume: 1,
        pan: 0,
        muted: false,
        solo: false,
        peaks: [],
        peakLevel: 0,
        clipping: false,
      })),
      transport: {
        ...state.transport,
        isPlaying: false,
        currentTimeSec: 0,
      },
    })),

  setStemPeaks: (peaksMap) =>
    set((state) => ({
      stems: state.stems.map((s) => ({
        ...s,
        peaks: peaksMap[s.id] ?? s.peaks,
      })),
    })),

  updateStemLevels: (levels) =>
    set((state) => ({
      stems: state.stems.map((s) => {
        const lvl = levels[s.id];
        return lvl
          ? { ...s, peakLevel: lvl.peak, clipping: lvl.clipping }
          : { ...s, peakLevel: 0, clipping: false };
      }),
    })),

  updateStemControl: (id, partial) =>
    set((state) => ({
      stems: state.stems.map((s) => (s.id === id ? { ...s, ...partial } : s)),
    })),

  setSelectedStemId: (selectedStemId) => set({ selectedStemId }),

  resetMixerControls: () =>
    set((state) => ({
      stems: state.stems.map((s) => ({
        ...s,
        volume: 1,
        pan: 0,
        muted: false,
        solo: false,
      })),
    })),

  clearStems: () =>
    set((state) => ({
      stems: [],
      stemSetTitle: null,
      selectedStemId: null,
      transport: {
        ...state.transport,
        isPlaying: false,
        currentTimeSec: 0,
      },
    })),

  updateEdits: (partial) =>
    set((state) => ({
      editPast: [...state.editPast.slice(-29), state.edits],
      editFuture: [],
      edits: { ...state.edits, ...partial },
    })),

  undoEdit: () =>
    set((state) => {
      if (state.editPast.length === 0) return state;
      const previous = state.editPast[state.editPast.length - 1];
      return {
        edits: previous,
        editPast: state.editPast.slice(0, -1),
        editFuture: [state.edits, ...state.editFuture],
      };
    }),

  redoEdit: () =>
    set((state) => {
      if (state.editFuture.length === 0) return state;
      const next = state.editFuture[0];
      return {
        edits: next,
        editPast: [...state.editPast, state.edits],
        editFuture: state.editFuture.slice(1),
      };
    }),

  resetEdits: () =>
    set((state) => ({
      editPast: [...state.editPast.slice(-29), state.edits],
      editFuture: [],
      edits: DEFAULT_EDITS,
    })),

  setAnalysis: (analysis) =>
    set((state) => ({
      analysis,
      bpmVerified: null,
      keyVerified: null,
      transport: {
        ...state.transport,
        bpm: analysis?.bpm_estimated ?? null,
        musicalKey: analysis?.key_estimated ?? null,
      },
    })),

  setBpmVerified: (bpmVerified) =>
    set((state) => ({
      bpmVerified,
      transport: {
        ...state.transport,
        bpm: bpmVerified ?? state.analysis?.bpm_estimated ?? null,
      },
    })),

  setKeyVerified: (keyVerified) =>
    set((state) => ({
      keyVerified,
      transport: {
        ...state.transport,
        musicalKey: keyVerified ?? state.analysis?.key_estimated ?? null,
      },
    })),

  setBeatGridOffsetSec: (beatGridOffsetSec) => set({ beatGridOffsetSec }),
  toggleMetronome: () =>
    set((state) => ({ metronomeEnabled: !state.metronomeEnabled })),
  setMetronomeVolume: (metronomeVolume) => set({ metronomeVolume }),
}));
