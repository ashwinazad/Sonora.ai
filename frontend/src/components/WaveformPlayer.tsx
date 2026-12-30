import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import WaveSurfer from "wavesurfer.js";
import { useAppStore } from "../stores/useAppStore";
import type { ImportedTrack } from "../types/audio";

interface WaveformPlayerProps {
  track: ImportedTrack;
}

export function WaveformPlayer({ track }: WaveformPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const wsRef = useRef<WaveSurfer | null>(null);
  const [isReady, setIsReady] = useState(false);

  const {
    transport,
    seekRequestSec,
    stopSignal,
    setIsPlaying,
    setCurrentTimeSec,
    setDurationSec,
    clearSeekRequest,
  } = useAppStore();

  // Initialize WaveSurfer for the selected track
  useEffect(() => {
    if (!containerRef.current) return;
    setIsReady(false);

    const ws = WaveSurfer.create({
      container: containerRef.current,
      waveColor: "#292E3A",
      progressColor: "#8B5CF6",
      cursorColor: "#22D3EE",
      cursorWidth: 2,
      barWidth: 2,
      barGap: 1,
      barRadius: 2,
      height: 112,
      normalize: true,
      url: track.objectUrl,
    });

    wsRef.current = ws;

    ws.on("ready", (duration) => {
      setIsReady(true);
      setDurationSec(duration);
      ws.setVolume(useAppStore.getState().transport.masterVolume);
    });

    ws.on("timeupdate", (currentTime) => {
      setCurrentTimeSec(currentTime);
    });

    ws.on("play", () => setIsPlaying(true));
    ws.on("pause", () => setIsPlaying(false));
    ws.on("finish", () => {
      const { loopEnabled } = useAppStore.getState().transport;
      if (loopEnabled) {
        ws.seekTo(0);
        void ws.play();
      } else {
        setIsPlaying(false);
        setCurrentTimeSec(0);
      }
    });

    return () => {
      ws.destroy();
      wsRef.current = null;
    };
  }, [track.id, track.objectUrl, setCurrentTimeSec, setDurationSec, setIsPlaying]);

  // Sync play/pause state from TransportBar or keyboard shortcuts
  useEffect(() => {
    const ws = wsRef.current;
    if (!ws || !isReady) return;
    if (transport.isPlaying && !ws.isPlaying()) {
      void ws.play();
    } else if (!transport.isPlaying && ws.isPlaying()) {
      ws.pause();
    }
  }, [transport.isPlaying, isReady]);

  // Sync master volume
  useEffect(() => {
    const ws = wsRef.current;
    if (!ws || !isReady) return;
    ws.setVolume(transport.masterVolume);
  }, [transport.masterVolume, isReady]);

  // Handle seek requests
  useEffect(() => {
    const ws = wsRef.current;
    if (!ws || !isReady || seekRequestSec === null) return;
    const dur = ws.getDuration();
    if (dur > 0) {
      const clamped = Math.max(0, Math.min(dur, seekRequestSec));
      ws.seekTo(clamped / dur);
      setCurrentTimeSec(clamped);
    }
    clearSeekRequest();
  }, [seekRequestSec, isReady, clearSeekRequest, setCurrentTimeSec]);

  // Handle stop signal
  useEffect(() => {
    const ws = wsRef.current;
    if (!ws || !isReady || stopSignal === 0) return;
    ws.stop();
  }, [stopSignal, isReady]);

  return (
    <div className="rounded-xl border border-border-subtle bg-bg-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-text-primary">{track.name}</h3>
          <p className="font-mono text-[11px] text-text-secondary">
            {track.format} • {track.sampleRate} Hz • {track.channels}ch
          </p>
        </div>
        {!isReady && (
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-accent-secondary">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Rendering waveform...
          </span>
        )}
      </div>

      <div
        ref={containerRef}
        className="w-full overflow-hidden rounded-lg border border-border-subtle bg-bg-main px-2 py-3"
      />
    </div>
  );
}
