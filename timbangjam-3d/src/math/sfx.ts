import { getUi } from '../store/uiStore';

/* Synthesised sounds (PRD §2). Muted with the narrator. */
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
/** Something lands on a pan: wood, glass or metal. */
export const tuk = (i = 0) => {
  tone(210 + (i % 7) * 12, 120, 0.09, 'triangle', 0.22);
  desis(0.03, 1500, 1, 0.08);
};
export const detak = () => desis(0.025, 3200, 3, 0.12);
export const siul = () => tone(300, 460, 0.35, 'sine', 0.04);
/** One note per half hour or unit that is counted. */
export const nada = (i: number) => {
  const hz = [523, 587, 659, 784, 880, 988][i % 6];
  tone(hz, hz * 0.995, 0.3, 'triangle', 0.1);
};
