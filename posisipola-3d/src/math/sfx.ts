import { getUi } from '../store/uiStore';

/* Synthesised sounds (PRD §5). Each takes a delay in seconds, so that the beats of Modul 4 are
   placed exactly on the audio clock. Muted with the narrator. */
let ctx: AudioContext | null = null;
let gaduh: AudioBuffer | null = null;
function siap() {
  if (getUi().muted || typeof AudioContext === 'undefined') return null;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}
function tone(freq: number, to: number, dur: number, type: OscillatorType, gain: number, delay = 0) {
  const c = siap();
  if (!c) return;
  const t = c.currentTime + Math.max(0, delay);
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}
/** A short burst of filtered noise. */
function desis(dur: number, hz: number, q: number, gain: number, delay = 0) {
  const c = siap();
  if (!c) return;
  if (!gaduh) {
    gaduh = c.createBuffer(1, c.sampleRate / 2, c.sampleRate);
    const d = gaduh.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = c.currentTime + Math.max(0, delay);
  const src = c.createBufferSource();
  src.buffer = gaduh;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = hz;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(t, 0, dur);
}
export const pop = () => tone(420, 720, 0.09, 'sine', 0.09);
export const tap = () => tone(260, 120, 0.06, 'triangle', 0.12);
export const angkat = () => tone(360, 520, 0.07, 'sine', 0.06);
export const balik = () => tone(330, 250, 0.16, 'sine', 0.06);
export const lonceng = () => {
  tone(1046, 1040, 0.7, 'sine', 0.07);
  tone(1568, 1560, 0.9, 'sine', 0.05, 0.09);
};
/** One wooden note per block of the pattern: A, B, C and so on. */
export const nada = (i: number, d = 0) => {
  const hz = [523, 659, 784, 988, 440][i % 5];
  tone(hz, hz * 0.995, 0.38, 'triangle', 0.13, d);
  tone(hz * 4, hz * 3.98, 0.07, 'sine', 0.05, d);
};
/** The six sounds of the rhythm stage. */
export const BUNYI: Record<string, (d?: number) => void> = {
  tepuk: (d = 0) => {
    desis(0.03, 1500, 0.9, 0.5, d);
    desis(0.13, 1150, 1.1, 0.75, d + 0.012);
  },
  hentak: (d = 0) => {
    tone(120, 42, 0.2, 'sine', 0.5, d);
    desis(0.06, 260, 0.8, 0.5, d);
  },
  lompat: (d = 0) => {
    tone(170, 560, 0.16, 'triangle', 0.16, d);
    tone(560, 300, 0.16, 'triangle', 0.09, d + 0.15);
  },
  angkat: (d = 0) => [392, 494, 587].forEach((f, i) => tone(f, f * 1.12, 0.32, 'triangle', 0.075, d + i * 0.025)),
  drum: (d = 0) => {
    tone(190, 72, 0.34, 'sine', 0.5, d);
    desis(0.05, 900, 0.7, 0.28, d);
  },
  lonceng: (d = 0) => {
    tone(1568, 1562, 0.9, 'sine', 0.13, d);
    tone(4186, 4170, 0.35, 'sine', 0.045, d);
  },
};
