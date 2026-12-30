import type { AudioEditState } from "../types/audio";

export interface LoadedStemBuffer {
  id: string;
  buffer: AudioBuffer;
  peaks: number[];
}

interface StemNodeGraph {
  gain: GainNode;
  panner: StereoPannerNode;
  analyser: AnalyserNode;
  dataArray: Float32Array<ArrayBuffer>;
  source: AudioBufferSourceNode | null;
}

export interface MixerControlSnapshot {
  id: string;
  volume: number;
  pan: number;
  muted: boolean;
  solo: boolean;
}

export class MultitrackEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterAnalyser: AnalyserNode | null = null;

  // Phase 8 Real-Time FX Nodes
  private eqLow: BiquadFilterNode | null = null;
  private eqMid: BiquadFilterNode | null = null;
  private eqHigh: BiquadFilterNode | null = null;
  private echoDelay: DelayNode | null = null;
  private echoFeedback: GainNode | null = null;
  private echoWet: GainNode | null = null;
  private reverbConvolver: ConvolverNode | null = null;
  private reverbWet: GainNode | null = null;

  private buffers: Map<string, AudioBuffer> = new Map();
  private nodes: Map<string, StemNodeGraph> = new Map();

  private isPlaying = false;
  private durationSec = 0;
  private startContextTime = 0;
  private pauseOffsetSec = 0;
  private loopEnabled = false;
  private masterVolume = 0.85;
  private tempoRate = 1.0;
  private abLoopEnabled = false;
  private loopA: number | null = null;
  private loopB: number | null = null;
  private trimStartSec = 0;
  private trimEndSec = 0;

  private rafId: number | null = null;
  private onTick?: (
    currentTimeSec: number,
    levels: Record<string, { peak: number; clipping: boolean }>
  ) => void;
  private onEnded?: () => void;

  public setCallbacks(
    onTick: (
      currentTimeSec: number,
      levels: Record<string, { peak: number; clipping: boolean }>
    ) => void,
    onEnded: () => void
  ): void {
    this.onTick = onTick;
    this.onEnded = onEnded;
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;

      // 3-Band EQ
      this.eqLow = this.ctx.createBiquadFilter();
      this.eqLow.type = "lowshelf";
      this.eqLow.frequency.value = 200;

      this.eqMid = this.ctx.createBiquadFilter();
      this.eqMid.type = "peaking";
      this.eqMid.frequency.value = 1000;
      this.eqMid.Q.value = 1.0;

      this.eqHigh = this.ctx.createBiquadFilter();
      this.eqHigh.type = "highshelf";
      this.eqHigh.frequency.value = 4000;

      // Echo
      this.echoDelay = this.ctx.createDelay(1.0);
      this.echoDelay.delayTime.value = 0.28;
      this.echoFeedback = this.ctx.createGain();
      this.echoFeedback.gain.value = 0.35;
      this.echoWet = this.ctx.createGain();
      this.echoWet.gain.value = 0;

      this.echoDelay.connect(this.echoFeedback);
      this.echoFeedback.connect(this.echoDelay);
      this.echoDelay.connect(this.echoWet);

      // Reverb
      this.reverbConvolver = this.ctx.createConvolver();
      this.reverbConvolver.buffer = this.createImpulseResponse(this.ctx, 1.2);
      this.reverbWet = this.ctx.createGain();
      this.reverbWet.gain.value = 0;
      this.reverbConvolver.connect(this.reverbWet);

      this.masterAnalyser = this.ctx.createAnalyser();
      this.masterAnalyser.fftSize = 256;

      // Routing: masterGain -> eqLow -> eqMid -> eqHigh -> masterAnalyser -> destination
      this.masterGain.connect(this.eqLow);
      this.eqLow.connect(this.eqMid);
      this.eqMid.connect(this.eqHigh);
      this.eqHigh.connect(this.masterAnalyser);

      // Parallel wet sends from eqHigh
      this.eqHigh.connect(this.echoDelay);
      this.echoWet.connect(this.masterAnalyser);
      this.eqHigh.connect(this.reverbConvolver);
      this.reverbWet.connect(this.masterAnalyser);

      this.masterAnalyser.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private createImpulseResponse(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const channelData = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        channelData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.5);
      }
    }
    return impulse;
  }

  public async loadStems(
    items: { id: string; url: string }[]
  ): Promise<{ durationSec: number; peaksMap: Record<string, number[]> }> {
    this.stop();
    this.buffers.clear();
    this.nodes.clear();

    const ctx = this.ensureContext();
    const peaksMap: Record<string, number[]> = {};
    let maxDur = 0;

    await Promise.all(
      items.map(async (item) => {
        const res = await fetch(item.url);
        if (!res.ok) {
          throw new Error(`Failed to fetch stem ${item.id} (${res.status})`);
        }
        const arr = await res.arrayBuffer();
        const audioBuf = await ctx.decodeAudioData(arr);
        this.buffers.set(item.id, audioBuf);
        maxDur = Math.max(maxDur, audioBuf.duration);
        peaksMap[item.id] = this.computePeaks(audioBuf, 220);

        const gain = ctx.createGain();
        const panner = ctx.createStereoPanner();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        gain.connect(panner);
        panner.connect(analyser);
        analyser.connect(this.masterGain!);

        this.nodes.set(item.id, {
          gain,
          panner,
          analyser,
          dataArray: new Float32Array(analyser.fftSize),
          source: null,
        });
      })
    );

    this.durationSec = maxDur;
    this.pauseOffsetSec = 0;
    return { durationSec: maxDur, peaksMap };
  }

  private computePeaks(buffer: AudioBuffer, bars: number): number[] {
    const channelData = buffer.getChannelData(0);
    const step = Math.max(1, Math.floor(channelData.length / bars));
    const peaks: number[] = [];
    for (let i = 0; i < bars; i++) {
      const start = i * step;
      const end = Math.min(channelData.length, start + step);
      let max = 0;
      for (let j = start; j < end; j++) {
        const abs = Math.abs(channelData[j]);
        if (abs > max) max = abs;
      }
      peaks.push(max);
    }
    return peaks;
  }

  public applyControls(
    controls: MixerControlSnapshot[],
    masterVolume: number,
    loopEnabled: boolean,
    edits?: AudioEditState
  ): void {
    this.masterVolume = masterVolume;
    this.loopEnabled = loopEnabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(masterVolume, this.ctx.currentTime, 0.01);
    }

    if (edits && this.ctx) {
      const t = this.ctx.currentTime;
      this.tempoRate = edits.tempoRate;
      this.abLoopEnabled = edits.abLoopEnabled;
      this.loopA = edits.loopA;
      this.loopB = edits.loopB;
      this.trimStartSec = edits.trimStartSec;
      this.trimEndSec = edits.trimEndSec;

      this.eqLow?.gain.setTargetAtTime(edits.eqLowDb, t, 0.02);
      this.eqMid?.gain.setTargetAtTime(edits.eqMidDb, t, 0.02);
      this.eqHigh?.gain.setTargetAtTime(edits.eqHighDb, t, 0.02);
      this.echoWet?.gain.setTargetAtTime(edits.echoMix, t, 0.02);
      this.echoDelay?.delayTime.setTargetAtTime(edits.echoDelayMs / 1000, t, 0.02);
      this.reverbWet?.gain.setTargetAtTime(edits.reverbMix, t, 0.02);

      for (const node of this.nodes.values()) {
        if (node.source) {
          node.source.playbackRate.setTargetAtTime(edits.tempoRate, t, 0.02);
        }
      }
    }

    const anySolo = controls.some((c) => c.solo);
    for (const c of controls) {
      const node = this.nodes.get(c.id);
      if (!node || !this.ctx) continue;
      const audible = anySolo ? c.solo && !c.muted : !c.muted;
      const targetGain = audible ? c.volume : 0;
      node.gain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.01);
      node.panner.pan.setTargetAtTime(c.pan, this.ctx.currentTime, 0.01);
    }
  }

  public async play(offsetSec?: number): Promise<void> {
    if (this.buffers.size === 0) return;
    const ctx = this.ensureContext();
    if (ctx.state === "suspended") {
      await ctx.resume();
    }

    this.stopSourcesOnly();

    const minStart = this.trimStartSec > 0 ? this.trimStartSec : 0;
    const startOffset = Math.max(
      minStart,
      Math.min(this.durationSec, offsetSec ?? this.pauseOffsetSec)
    );
    const startAt = ctx.currentTime + 0.02;

    for (const [id, buffer] of this.buffers.entries()) {
      const node = this.nodes.get(id);
      if (!node) continue;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = this.tempoRate;
      src.connect(node.gain);
      src.start(startAt, startOffset);
      node.source = src;
    }

    this.startContextTime = startAt - startOffset / this.tempoRate;
    this.pauseOffsetSec = startOffset;
    this.isPlaying = true;
    this.startMeterLoop();
  }

  public pause(): void {
    if (!this.isPlaying || !this.ctx) return;
    this.pauseOffsetSec = Math.min(
      this.durationSec,
      Math.max(0, (this.ctx.currentTime - this.startContextTime) * this.tempoRate)
    );
    this.stopSourcesOnly();
    this.isPlaying = false;
    this.stopMeterLoop();
  }

  public stop(): void {
    this.stopSourcesOnly();
    this.isPlaying = false;
    this.pauseOffsetSec = this.trimStartSec > 0 ? this.trimStartSec : 0;
    this.stopMeterLoop();
  }

  public async seek(offsetSec: number): Promise<void> {
    const clamped = Math.max(0, Math.min(this.durationSec, offsetSec));
    this.pauseOffsetSec = clamped;
    if (this.isPlaying) {
      await this.play(clamped);
    }
  }

  private stopSourcesOnly(): void {
    for (const node of this.nodes.values()) {
      if (node.source) {
        try {
          node.source.stop();
        } catch {
          // ignore if already stopped
        }
        node.source.disconnect();
        node.source = null;
      }
    }
  }

  private startMeterLoop(): void {
    this.stopMeterLoop();
    const tick = () => {
      if (!this.isPlaying || !this.ctx) return;
      const elapsed = Math.max(
        0,
        (this.ctx.currentTime - this.startContextTime) * this.tempoRate
      );

      // A-B Loop check
      if (
        this.abLoopEnabled &&
        this.loopA !== null &&
        this.loopB !== null &&
        this.loopB > this.loopA &&
        elapsed >= this.loopB
      ) {
        void this.play(this.loopA);
        return;
      }

      const effectiveEnd =
        this.trimEndSec > this.trimStartSec && this.trimEndSec <= this.durationSec
          ? this.trimEndSec
          : this.durationSec;

      if (elapsed >= effectiveEnd && effectiveEnd > 0) {
        if (this.loopEnabled) {
          void this.play(this.trimStartSec > 0 ? this.trimStartSec : 0);
          return;
        } else {
          this.stop();
          this.onEnded?.();
          return;
        }
      }

      const levels: Record<string, { peak: number; clipping: boolean }> = {};
      for (const [id, node] of this.nodes.entries()) {
        node.analyser.getFloatTimeDomainData(node.dataArray);
        let peak = 0;
        for (let i = 0; i < node.dataArray.length; i++) {
          const abs = Math.abs(node.dataArray[i]);
          if (abs > peak) peak = abs;
        }
        levels[id] = { peak: Math.min(1, peak), clipping: peak >= 0.99 };
      }

      this.onTick?.(elapsed, levels);
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private stopMeterLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public dispose(): void {
    this.stop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.buffers.clear();
    this.nodes.clear();
  }
}

export const multitrackEngine = new MultitrackEngine();
