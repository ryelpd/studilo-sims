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
/** A thing lands on wood. */
export const tuk = () => {
  tone(230, 130, 0.09, 'triangle', 0.18);
  desis(0.03, 1500, 1, 0.06);
};
/** Water that runs for a while. */
export const air = (dur = 1.6) => {
  for (let k = 0; k * 0.42 < dur; k++) desis(0.49, 1900 + (k % 3) * 260, 0.6, 0.05, k * 0.42);
};
/** Foam: many tiny bubbles. */
export const busa = (n = 8) => {
  for (let i = 0; i < n; i++) tone(620 + ((i * 211) % 520), 1150 + ((i * 137) % 400), 0.05, 'sine', 0.028, i * 0.11 + ((i * 7) % 5) * 0.012);
};
/** A brush going to and fro. */
export const sikat = () => desis(0.09, 3600, 1.1, 0.05);
/** The rope swishes, the feet land. */
export const kecipak = () => desis(0.12, 900, 0.8, 0.09);
/** One stroke of the broom. */
export const sapu = () => { desis(0.16, 2600, 0.7, 0.09); desis(0.12, 3400, 0.8, 0.05, 0.09); };
/** Drops from the watering can. */
export const siram = () => { desis(0.3, 2300, 0.6, 0.045); tone(760 + Math.random() * 380, 1300, 0.05, 'sine', 0.025, 0.08); };
