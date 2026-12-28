/**
 * Procedural Web Audio domino impact synthesizer.
 * - Created lazily only after an explicit user gesture.
 * - Muted initially.
 * - Debounced and voice-capped for 200+ domino cascades.
 * - Cleanly disposed on navigation/unmount.
 */
class DominoAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = true;
  private activeVoices = 0;
  private readonly maxVoices = 12;
  private lastClackAt = 0;
  private readonly minIntervalMs = 26;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(nextMuted: boolean): void {
    this.muted = nextMuted;
    if (!nextMuted) {
      this.ensureContext();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlockFromGesture(): void {
    if (!this.muted) {
      this.ensureContext();
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      try {
        this.ctx = new Ctx();
        this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.045);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const env = Math.exp(-i / (ctx.sampleRate * 0.008));
      data[i] = (Math.random() * 2 - 1) * env;
    }
    return buffer;
  }

  /**
   * Play a tactile matte-plastic domino click/clack.
   * @param intensity 0.15..1.0 normalized impact energy
   * @param pitchJitter subtle per-tile pitch offset (-0.1..0.1)
   */
  public playClack(intensity = 0.6, pitchJitter = 0): void {
    if (this.muted) return;
    const nowMs = performance.now();
    if (nowMs - this.lastClackAt < this.minIntervalMs) return;
    if (this.activeVoices >= this.maxVoices) return;

    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    this.lastClackAt = nowMs;
    this.activeVoices++;

    const t0 = ctx.currentTime;
    const clamped = Math.max(0.12, Math.min(1, intensity));
    const jitter = pitchJitter || (Math.random() * 0.14 - 0.07);

    // 1. Crisp filtered wooden/acrylic click transient
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1750 * (1 + jitter), t0);
      filter.Q.setValueAtTime(3.2, t0);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.14 * clamped, t0 + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.042);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(t0);
      noise.stop(t0 + 0.045);
    }

    // 2. Short resonant plastic body knock
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const baseFreq = 680 * (1 + jitter * 1.2);
    osc.frequency.setValueAtTime(baseFreq, t0);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.58, t0 + 0.032);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.0001, t0);
    oscGain.gain.linearRampToValueAtTime(0.08 * clamped, t0 + 0.0018);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.036);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 0.04);

    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      osc.disconnect();
      oscGain.disconnect();
    };
  }

  public playPush(): void {
    if (this.muted) return;
    this.playClack(0.85, -0.08);
  }

  public dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.noiseBuffer = null;
      this.activeVoices = 0;
    }
  }
}

export const dominoAudio = new DominoAudioEngine();
