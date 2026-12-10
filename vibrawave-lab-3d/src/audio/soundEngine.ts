/**
 * Safe Web Audio API Sound Synthesizer for VibraWave Lab 3D.
 * Always initializes strictly on user gesture, passes through a DynamicsCompressorNode,
 * caps master gain <= 0.16, and clamps continuous tones to safe audible frequencies (100–4000 Hz).
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  private toneOsc: OscillatorNode | null = null;
  private toneGain: GainNode | null = null;

  private bellTimer: number | null = null;
  private bellDensity = 1;
  private bellActive = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-18, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.14, this.ctx.currentTime);

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setContinuousTone(enabled: boolean, freqHz: number, amplitude01: number): void {
    if (!enabled) {
      if (this.toneGain && this.ctx) {
        this.toneGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;

    if (!this.toneOsc || !this.toneGain) {
      this.toneOsc = ctx.createOscillator();
      this.toneOsc.type = 'sine';
      this.toneGain = ctx.createGain();
      this.toneGain.gain.setValueAtTime(0, ctx.currentTime);
      this.toneOsc.connect(this.toneGain);
      this.toneGain.connect(this.compressor);
      this.toneOsc.start();
    }

    // Only emit audible safe tones between 100 Hz and 4000 Hz
    const inSafeAudibleRange = freqHz >= 100 && freqHz <= 4000;
    const clampedFreq = Math.min(4000, Math.max(100, freqHz));
    const targetGain = inSafeAudibleRange ? Math.max(0, Math.min(1, amplitude01)) * 0.45 : 0;

    this.toneOsc.frequency.setTargetAtTime(clampedFreq, ctx.currentTime, 0.03);
    this.toneGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.04);
  }

  public setBellLoop(enabled: boolean, airDensity01: number): void {
    this.bellDensity = Math.max(0, Math.min(1, airDensity01));

    if (!enabled || this.bellDensity < 0.03) {
      this.bellActive = false;
      if (this.bellTimer !== null) {
        window.clearInterval(this.bellTimer);
        this.bellTimer = null;
      }
      return;
    }

    if (this.bellActive) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.bellActive = true;
    const triggerChime = () => {
      if (!this.bellActive || this.bellDensity < 0.03) return;
      this.playSingleBellStrike(this.bellDensity);
    };
    triggerChime();
    this.bellTimer = window.setInterval(triggerChime, 420);
  }

  private playSingleBellStrike(density: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;

    const now = ctx.currentTime;
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600 + density * 3400, now);

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(1180, now);
    osc2.frequency.setValueAtTime(2370, now);

    const level = Math.pow(density, 1.35) * 0.35;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.34);
    osc2.stop(now + 0.34);
  }

  public playTuningForkPing(freqHz: number, resonantBoost = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;

    const safeFreq = Math.min(2000, Math.max(150, freqHz));
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(safeFreq, now);

    const gain = ctx.createGain();
    const peak = resonantBoost ? 0.65 : 0.42;
    const decay = resonantBoost ? 1.9 : 1.25;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);

    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + decay + 0.05);
  }

  public playSonarPing(echoDelaySec?: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;

    const schedulePing = (offset: number, vol: number, freq: number) => {
      const now = ctx.currentTime + offset;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(gain);
      gain.connect(this.compressor!);
      osc.start(now);
      osc.stop(now + 0.25);
    };

    schedulePing(0, 0.55, 1380);
    if (echoDelaySec && echoDelaySec > 0.05) {
      const clampedDelay = Math.min(2.2, echoDelaySec);
      schedulePing(clampedDelay, 0.28, 1260);
    }
  }

  public playClapWithRoomReverb(reflectionCoeff: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;

    const playTap = (delaySec: number, gainVal: number, cutoffHz: number) => {
      const now = ctx.currentTime + delaySec;
      const bufferSize = Math.floor(ctx.sampleRate * 0.055);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.22));
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(cutoffHz, now);
      filter.Q.setValueAtTime(0.9, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(gainVal, now);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.compressor!);
      src.start(now);
    };

    // Direct clap impulse
    playTap(0, 0.8, 1300);

    // Simulated multi-tap reflections based on wall reflection coefficient
    const taps = reflectionCoeff > 0.7 ? 7 : reflectionCoeff > 0.35 ? 4 : 1;
    for (let i = 1; i <= taps; i++) {
      const delay = i * (reflectionCoeff > 0.7 ? 0.14 : 0.09);
      const decay = Math.pow(reflectionCoeff, i) * 0.65;
      playTap(delay, decay, 1100 - i * 80);
    }
  }

  public stopAll(): void {
    this.setContinuousTone(false, 440, 0);
    this.setBellLoop(false, 0);
  }
}

export const soundEngine = new SoundEngine();
