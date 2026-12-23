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
/** The lens lights up. */
export const kilau = () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, f * 1.002, 0.22, 'sine', 0.05, i * 0.07));
/** Landing number `n` of a jumping ball: higher for a growing pattern, lower for a shrinking one. */
export const lompat = (n: number, naik: boolean) => { const f = 440 * 2 ** ((naik ? n * 2 : 14 - n * 2) / 12); tone(f, f * 1.004, 0.2, 'triangle', 0.11); };
/** Things drop onto a shelf one after the other. */
export const jatuh = (n: number) => { for (let i = 0; i < Math.min(n, 8); i++) { tone(300 + i * 22, 190, 0.05, 'triangle', 0.09, 0.2 + i * 0.045); } };
/** The card clicks into its frame. */
export const klik = () => { tone(1250, 900, 0.03, 'square', 0.035); tone(640, 480, 0.06, 'triangle', 0.12, 0.03); };
/** The lid of the mystery box springs open. */
export const buka = () => { tone(300, 900, 0.16, 'sine', 0.09); lonceng(); };
/** A bouncy "boing" for something funny. */
export const boing = () => { tone(180, 420, 0.13, 'sine', 0.12); tone(420, 210, 0.16, 'sine', 0.09, 0.13); };
