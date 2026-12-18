import type { AudioInstrumentId } from '../types/heritage';

let sharedCtx: AudioContext | null = null;
let activeTimeouts: number[] = [];

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function stopAllInstrumentAudio(): void {
  for (const id of activeTimeouts) {
    window.clearTimeout(id);
  }
  activeTimeouts = [];
}

/**
 * Lightweight offline Web Audio API Nusantara instrument previews (< 0 KB external media).
 * Plays short gentle pentatonic motifs for Angklung, Gamelan, Sasando, or Tifa.
 */
export function playInstrumentPreview(
  instrument: AudioInstrumentId,
  muted: boolean,
  onDone?: () => void
): void {
  stopAllInstrumentAudio();
  if (muted) {
    onDone?.();
    return;
  }

  const ctx = getAudioContext();
  if (!ctx) {
    onDone?.();
    return;
  }

  const now = ctx.currentTime + 0.04;

  if (instrument === 'angklung') {
    // Bamboo tremolo resonance (pentatonic Sunda-inspired)
    const notes = [523.25, 587.33, 659.25, 783.99, 659.25];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.38;
      // Rapid bamboo shake bursts
      for (let shake = 0; shake < 5; shake++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start + shake * 0.055);
        gain.gain.setValueAtTime(0.001, start + shake * 0.055);
        gain.gain.exponentialRampToValueAtTime(0.11, start + shake * 0.055 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, start + shake * 0.055 + 0.065);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start + shake * 0.055);
        osc.stop(start + shake * 0.055 + 0.075);
      }
    });
    activeTimeouts.push(window.setTimeout(() => onDone?.(), 2100));
    return;
  }

  if (instrument === 'gamelan') {
    // Slendro bronze metallophone shimmer (paired detuned sine + overtone)
    const slendro = [293.66, 329.63, 392.0, 440.0, 523.25, 392.0];
    slendro.forEach((freq, idx) => {
      const start = now + idx * 0.34;
      [1, 1.007, 2.75].forEach((mult, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = i === 2 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq * mult, start);
        const peak = i === 2 ? 0.03 : 0.08;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(peak, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.72);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.75);
      });
    });
    activeTimeouts.push(window.setTimeout(() => onDone?.(), 2400));
    return;
  }

  if (instrument === 'sasando') {
    // Warm plucked string arpeggio (lontar harp timbre)
    const arpeggio = [329.63, 392.0, 493.88, 587.33, 659.25, 587.33, 493.88, 392.0];
    arpeggio.forEach((freq, idx) => {
      const start = now + idx * 0.22;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, start);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1800, start);
      filter.frequency.exponentialRampToValueAtTime(420, start + 0.55);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.6);
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.62);
    });
    activeTimeouts.push(window.setTimeout(() => onDone?.(), 2100));
    return;
  }

  // Tifa: rhythmic warm wooden hand drum pattern
  const pattern = [
    { t: 0, f: 145 },
    { t: 0.28, f: 185 },
    { t: 0.48, f: 185 },
    { t: 0.78, f: 145 },
    { t: 1.06, f: 195 },
    { t: 1.28, f: 145 },
    { t: 1.56, f: 185 },
  ];
  pattern.forEach(({ t, f }) => {
    const start = now + t;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f * 1.4, start);
    osc.frequency.exponentialRampToValueAtTime(f * 0.72, start + 0.16);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(0.24, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.24);
  });
  activeTimeouts.push(window.setTimeout(() => onDone?.(), 1900));
}

export function playPageTurnChime(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime + 0.02;
  [523.25, 659.25, 783.99].forEach((freq, idx) => {
    const start = now + idx * 0.07;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(0.06, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.25);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.27);
  });
}

export function stopStorySpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakStoryText(
  text: string,
  muted: boolean,
  onEnd?: () => void
): void {
  stopStorySpeech();
  if (muted || typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
    onEnd?.();
    return;
  }
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'id-ID';
  utter.rate = 0.96;
  utter.pitch = 1.04;
  utter.onend = () => onEnd?.();
  utter.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utter);
}
