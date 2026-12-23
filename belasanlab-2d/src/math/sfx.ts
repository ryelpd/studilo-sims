import { getUi } from '../store/uiStore';

/* Soft synthesised sounds (PRD §5): pop, rubber band, small bell. Muted with the narrator. */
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
export const karet = () => {
  tone(180, 460, 0.12, 'triangle', 0.12);
  tone(520, 240, 0.16, 'triangle', 0.08, 0.11);
};
export const lonceng = () => {
  tone(1046, 1040, 0.7, 'sine', 0.07);
  tone(1568, 1560, 0.9, 'sine', 0.05, 0.09);
};
