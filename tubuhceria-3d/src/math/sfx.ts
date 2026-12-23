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
/** The rope swishes, the feet land. */
export const kecipak = () => desis(0.12, 900, 0.8, 0.09);
/** Brass bell, struck three times: partials that do not fit together, as in a real bell. */
export const loncengSekolah = () => [0, 0.42, 0.84].forEach((d) => { [[1, 0.11, 1.5], [2.01, 0.07, 1.1], [2.76, 0.05, 0.8], [5.4, 0.025, 0.35]].forEach(([k, g, l]) => tone(720 * k, 717 * k, l, 'sine', g, d)); desis(0.02, 4200, 1, 0.05, d); });
/** Sniff, sniff. */
export const endus = () => [0, 0.3].forEach((d) => { desis(0.17, 2100, 0.7, 0.05, d); });
export const kedipan = () => { tone(980, 1320, 0.07, 'sine', 0.05); tone(1320, 1760, 0.09, 'sine', 0.045, 0.1); };
/** A bite into an apple, and chewing. */
export const gigit = () => { desis(0.07, 2300, 0.9, 0.16); desis(0.05, 3600, 1.2, 0.09, 0.05); [0.5, 0.82, 1.14].forEach((d) => desis(0.06, 1300, 1.2, 0.04, d)); };
/** Foot against the ball. */
export const tendang = () => { tone(190, 70, 0.14, 'sine', 0.26); desis(0.05, 900, 0.8, 0.12); };
/** Pencil on paper. */
export const goresan = () => [0, 0.2, 0.44, 0.7].forEach((d) => desis(0.15, 4200, 0.9, 0.028, d));
export const halaman = () => desis(0.24, 3000, 0.6, 0.05);
/** The card clicks into its frame. */
export const klik = () => { tone(1250, 900, 0.03, 'square', 0.035); tone(640, 480, 0.06, 'triangle', 0.12, 0.03); };
/** A bouncy "boing" for something funny. */
export const boing = () => { tone(180, 420, 0.13, 'sine', 0.12); tone(420, 210, 0.16, 'sine', 0.09, 0.13); };
/* the band for module 3: a drum, a shaker and a little tune that climbs and comes home */
const NADA = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3];
const LAGU = [[0, 2, 3, 2], [3, 4, 3, 2], [1, 2, 3, 1], [2, 1, 0, 0], [2, 3, 5, 3], [4, 3, 2, 3], [1, 3, 2, 1], [2, 1, 0, 0]];
/** One beat: `i` = which part of the song, `k` = beat 0…3 in it, `l` = its length in seconds. */
export function ketukan(i: number, k: number, l: number) {
  if (k % 2 === 0) tone(120, 52, 0.16, 'sine', 0.26);
  else { desis(0.08, 1900, 0.8, 0.11); tone(230, 160, 0.06, 'triangle', 0.07); }
  desis(0.03, 6200, 1, 0.03);
  desis(0.03, 6200, 1, 0.02, l / 2);
  const f = NADA[LAGU[i % LAGU.length][k]];
  tone(f, f * 0.998, l * 0.95, 'triangle', 0.075);
  tone(f * 2, f * 1.996, l * 0.5, 'sine', 0.028);
  if (k === 0) { const b = NADA[[0, 3, 1, 0][i % 4]] / 2; tone(b, b, l * 1.8, 'triangle', 0.07); }
}
