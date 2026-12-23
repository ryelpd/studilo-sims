import { getUi } from '../store/uiStore';

/* Soft synthesised sounds (PRD §5): pop, card, wood block, water, small bell. Muted with the narrator. */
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
/** A wooden cube landing. */
export const ketuk = () => {
  tone(520, 260, 0.05, 'triangle', 0.09);
  tone(1300, 700, 0.03, 'square', 0.01);
};
/** Water running for `dur` seconds: soft filtered noise. */
export function alir(dur: number) {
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
  f.frequency.setValueAtTime(700, ctx.currentTime);
  f.frequency.linearRampToValueAtTime(1300, ctx.currentTime + dur);
  f.Q.value = 1.4;
  const g = ctx.createGain();
  g.gain.value = 0.09;
  src.connect(f).connect(g).connect(ctx.destination);
  src.start();
}
