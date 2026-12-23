import { getUi } from '../store/uiStore';

/* Soft synthesised sounds (PRD §5): switch, plucked band, drum, match, bubble. Muted with the narrator. */
let ctx: AudioContext | null = null;
function tone(freq: number, to: number, dur: number, type: OscillatorType, gain: number, delay = 0) {
  if (getUi().muted || typeof AudioContext === 'undefined') return;
  ctx ??= new AudioContext();
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur);
}
export const pop = () => tone(420, 720, 0.09, 'sine', 0.09);
export const lonceng = () => {
  tone(1046, 1040, 0.7, 'sine', 0.07);
  tone(1568, 1560, 0.9, 'sine', 0.05, 0.09);
};
/** A card put down on the table. */
export const tap = () => tone(260, 120, 0.06, 'triangle', 0.1);
/** A switch. */
export const klik = () => {
  tone(1500, 700, 0.03, 'square', 0.025);
  tone(420, 260, 0.05, 'triangle', 0.09, 0.02);
};
/** A rubber band or string: a tone with two overtones that dies away. */
export const petik = (hz: number, kuat = 2) => {
  tone(hz, hz * 0.995, 1.1, 'triangle', 0.07 * kuat);
  tone(hz * 2, hz * 1.99, 0.6, 'sine', 0.03 * kuat);
  tone(hz * 3, hz * 2.98, 0.3, 'sine', 0.014 * kuat);
};
export const dung = () => tone(170, 70, 0.32, 'sine', 0.2);
/** One oxygen bubble. */
export const gelembung = () => tone(520 + Math.random() * 260, 1100, 0.07, 'sine', 0.022);
export const lepas = () => {
  tone(700, 150, 0.12, 'sawtooth', 0.03);
  desir(0.9, 500, 1400, 0.05);
};
export const korek = () => desir(0.45, 2600, 900, 0.12);
/** Soft filtered noise that glides from one pitch to another. */
export function desir(dur: number, dari: number, ke: number, gain: number) {
  if (getUi().muted || typeof AudioContext === 'undefined') return;
  ctx ??= new AudioContext();
  const n = Math.ceil(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / n) * Math.PI);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(dari, ctx.currentTime);
  f.frequency.linearRampToValueAtTime(ke, ctx.currentTime + dur);
  f.Q.value = 1.2;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(ctx.destination);
  src.start();
}
