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

/* ------------------------------------------------- sounds of things and events */
/** Noise that goes on: swells, stays and fades away. */
function gemerisik(dur: number, tipe: BiquadFilterType, hz: number, q: number, gain: number, delay = 0, naik = 0.35) {
  const c = siap();
  if (!c) return;
  desis(0.01, 1000, 1, 0.0001); // makes sure that the noise exists
  const t = c.currentTime + delay;
  const src = c.createBufferSource();
  src.buffer = gaduh;
  src.loop = true;
  const f = c.createBiquadFilter();
  [f.type, f.frequency.value, f.Q.value] = [tipe, hz, q];
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + naik);
  g.gain.setValueAtTime(gain, t + Math.max(naik, dur - 0.9));
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(t);
  src.stop(t + dur + 0.05);
}
const acak = Math.random;
/** Brass bell, struck three times: partials that do not fit together, as in a real bell. */
export const loncengSekolah = () => [0, 0.42, 0.84].forEach((d) => { [[1, 0.11, 1.5], [2.01, 0.07, 1.1], [2.76, 0.05, 0.8], [5.4, 0.025, 0.35]].forEach(([k, g, l]) => tone(720 * k, 717 * k, l, 'sine', g, d)); desis(0.02, 4200, 1, 0.05, d); });
/** A chord, string by string. */
export const gitar = () => [196, 246.9, 293.7, 392, 493.9, 587.3].forEach((f, i) => { tone(f, f * 0.999, 1.7, 'triangle', 0.075, i * 0.055); tone(f * 2, f * 2, 0.8, 'sine', 0.03, i * 0.055); desis(0.012, 2600, 1.4, 0.05, i * 0.055); });
/** Rain on leaves and roof, with a soft rumble far away. */
export const hujan = (dur = 5) => {
  gemerisik(dur, 'highpass', 2600, 0.4, 0.028);
  gemerisik(dur, 'bandpass', 900, 0.5, 0.018);
  for (let i = 0; i < dur * 9; i++) { const f = 900 + acak() * 1500; tone(f, f * 1.5, 0.035, 'sine', 0.012 + acak() * 0.016, 0.2 + acak() * (dur - 0.7)); }
  gemerisik(2.8, 'lowpass', 130, 0.7, 0.32, 0.9, 0.7);
};
export const burung = () => [0, 0.72, 1.7].forEach((d, k) => { for (let i = 0; i < 4 + k; i++) { const f = 2900 + ((i * 7 + k * 3) % 5) * 210; tone(f, f * (i % 2 ? 1.28 : 0.8), 0.085, 'sine', 0.05, d + i * 0.115); } });
/** Bubbles that come up and burst in a pot. */
export const mendidih = (dur = 4) => {
  gemerisik(dur, 'lowpass', 420, 0.8, 0.06);
  for (let i = 0; i < dur * 11; i++) { const f = 130 + acak() * 170; tone(f, f * (1.7 + acak()), 0.06 + acak() * 0.06, 'sine', 0.05 + acak() * 0.05, 0.1 + acak() * (dur - 0.5)); }
};
/** Sniff, sniff. */
export const endus = () => [0, 0.3].forEach((d) => { desis(0.17, 2100, 0.7, 0.05, d); });
/** The tongue tastes. */
export const kecap = () => [0, 0.2].forEach((d) => { tone(520, 240, 0.06, 'sine', 0.09, d); desis(0.025, 1700, 1.4, 0.05, d); });
/** Fingers stroke over something: rough or soft. */
export const usap = (kasar = false) => (kasar ? [0, 0.09, 0.18, 0.27].forEach((d) => desis(0.07, 1500 + d * 1500, 1.4, 0.09, d)) : desis(0.35, 3800, 0.5, 0.03));
export const kedipan = () => { tone(980, 1320, 0.07, 'sine', 0.05); tone(1320, 1760, 0.09, 'sine', 0.045, 0.1); };
