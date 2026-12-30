/**
 * SONORA AI — Web Audio Smart Metronome
 *
 * Synthesizes crisp click sounds for downbeats and regular beats,
 * supports adjustable volume and a 4-beat count-in.
 */

class SmartMetronome {
  private ctx: AudioContext | null = null;
  private lastTriggeredBeatIdx = -1;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public playClick(isDownbeat: boolean, volume: number): void {
    if (volume <= 0.01) return;
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(isDownbeat ? 1200 : 880, now);
    gain.gain.setValueAtTime(volume * (isDownbeat ? 0.6 : 0.38), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public syncToTime(
    currentTimeSec: number,
    beats: { time_sec: number; is_downbeat: boolean }[],
    enabled: boolean,
    volume: number,
    offsetSec: number
  ): void {
    if (!enabled || beats.length === 0) {
      this.lastTriggeredBeatIdx = -1;
      return;
    }

    const adjustedTime = currentTimeSec - offsetSec;
    let currentIdx = -1;
    for (let i = 0; i < beats.length; i++) {
      if (beats[i].time_sec <= adjustedTime && adjustedTime - beats[i].time_sec < 0.08) {
        currentIdx = i;
        break;
      }
    }

    if (currentIdx !== -1 && currentIdx !== this.lastTriggeredBeatIdx) {
      this.lastTriggeredBeatIdx = currentIdx;
      this.playClick(beats[currentIdx].is_downbeat, volume);
    }
  }

  public reset(): void {
    this.lastTriggeredBeatIdx = -1;
  }

  public async playCountIn(bpm: number, volume: number): Promise<void> {
    const intervalMs = (60 / Math.max(40, bpm)) * 1000;
    for (let i = 0; i < 4; i++) {
      this.playClick(i === 0, volume);
      await new Promise((r) => setTimeout(r, intervalMs));
    }
  }
}

export const smartMetronome = new SmartMetronome();
