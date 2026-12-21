import { createStore } from './createStore';
import { registerReset } from './uiStore';
import { FLAT, flatSentence, type FlatId } from '../math/shapes';
import { SOLID, isLimas, limasN, solidSentence, type SolidId } from '../math/solids';
import { countWord, sayNext, sayText, stopSpeech } from '../math/speech';
import { countedFaceType, flatCountSentence, flatCountTotal, hasNet, netSentence, solidCountSentence, solidCountTotal, type FlatCount, type SolidCount } from '../math/ciri';

/* ============================================================================
 * Modul 1 state: sub-lab (1A Bangun Datar / 1B Bangun Ruang), the shape on the
 * inspection sheet (with its turn and flip), the solid on the turntable, and
 * the counting run (items light one by one while the narrator counts).
 * Only the choices persist; counting and the open net are transient.
 * ========================================================================== */

export type CiriSub = 'datar' | 'ruang';
export type CountKind = FlatCount | SolidCount;

export interface CountRun {
  kind: CountKind;
  /** items lit so far (1…total) */
  upto: number;
  total: number;
  done: boolean;
}

export interface CiriState {
  sub: CiriSub;
  /** shape on the "meja inspeksi" (null: empty sheet) */
  flat: FlatId | null;
  /** turn in degrees (steps of 45, keeps adding up so it always turns forward) */
  rot: number;
  flipped: boolean;
  solid: SolidId;
  /** flat faces blue, curved faces orange */
  showFaces: boolean;
  /** net opened on the table */
  net: boolean;
  count: CountRun | null;
  /** single item tapped by the child */
  lit: { kind: 'sisi' | 'sudut'; i: number } | null;
}

const initial: CiriState = {
  sub: 'datar',
  flat: 'segitiga',
  rot: 0,
  flipped: false,
  solid: 'kubus',
  showFaces: false,
  net: false,
  count: null,
  lit: null,
};

export const ciriStore = createStore<CiriState>(initial, 'bentuklab_ciri_v1', (s) => ({ sub: s.sub, flat: s.flat, rot: s.rot, flipped: s.flipped, solid: s.solid, showFaces: s.showFaces }));
export const useCiri = ciriStore.use;

/* ---------------------------------------------------------- counting run */

const STEP_MS = 900;
let timers: number[] = [];

function clearTimers() {
  timers.forEach((t) => window.clearTimeout(t));
  timers = [];
}

export function stopCount() {
  clearTimers();
  if (ciriStore.get().count) ciriStore.set({ count: null });
}

/**
 * Light `total` items one by one ("satu", "dua", …) and finish with `sentence`.
 * `word(n)` may add to the count word (e.g. "satu, sisi datar").
 */
function runCount(kind: CountKind, total: number, sentence: string, word: (n: number) => string = countWord) {
  clearTimers();
  ciriStore.set({ lit: null, count: { kind, upto: 0, total, done: total === 0 } });
  if (total === 0) {
    sayText(sentence);
    return;
  }
  stopSpeech();
  for (let n = 1; n <= total; n++) {
    timers.push(
      window.setTimeout(() => {
        const c = ciriStore.get().count;
        if (!c || c.kind !== kind) return;
        ciriStore.set({ count: { ...c, upto: n } });
        if (n === 1) sayText(word(n));
        else sayNext(word(n));
      }, 350 + (n - 1) * STEP_MS),
    );
  }
  timers.push(
    window.setTimeout(() => {
      const c = ciriStore.get().count;
      if (!c || c.kind !== kind) return;
      ciriStore.set({ count: { ...c, upto: total, done: true } });
      sayText(sentence);
    }, 350 + (total - 1) * STEP_MS + 1100),
  );
}

/* ---------------------------------------------------------- 1A actions */

export function setSub(sub: CiriSub) {
  clearTimers();
  ciriStore.set({ sub, count: null, lit: null, net: false });
}

export function placeFlat(id: FlatId) {
  clearTimers();
  ciriStore.set({ flat: id, rot: 0, flipped: false, count: null, lit: null });
  sayText(`Ini ${FLAT[id].name.toLowerCase()}. ${flatSentence(id)}`);
}

export function clearFlat() {
  clearTimers();
  ciriStore.set({ flat: null, count: null, lit: null, rot: 0, flipped: false });
}

export function countFlat(kind: FlatCount) {
  const id = ciriStore.get().flat;
  if (!id) return;
  runCount(kind, flatCountTotal(id, kind), flatCountSentence(id, kind));
}

export function turnFlat() {
  const s = ciriStore.get();
  if (!s.flat) return;
  const rot = s.rot + 45;
  ciriStore.set({ rot, lit: null });
  const name = FLAT[s.flat].name.toLowerCase();
  sayText(s.flat === 'lingkaran' ? 'Diputar, tetap lingkaran!' : `Diputar empat puluh lima derajat. Tetap ${name}, hanya miring.`);
}

export function flipFlat() {
  const s = ciriStore.get();
  if (!s.flat) return;
  ciriStore.set({ flipped: !s.flipped, lit: null });
  const name = FLAT[s.flat].name.toLowerCase();
  sayText(s.flipped ? `Dibalik lagi. Tetap ${name}.` : `Dibalik. Tetap ${name}, hanya terbalik.`);
}

export function tapFlatPart(kind: 'sisi' | 'sudut', i: number) {
  const s = ciriStore.get();
  if (!s.flat) return;
  clearTimers();
  ciriStore.set({ count: null, lit: { kind, i } });
  if (kind === 'sisi') sayText(s.flat === 'lingkaran' ? 'Ini sisi lengkung. Lingkaran hanya punya satu sisi, melengkung.' : 'Ini satu sisi lurus.');
  else sayText('Ini sudut. Ujungnya disebut titik sudut.');
}

/* ---------------------------------------------------------- 1B actions */

export function pickSolid(id: SolidId) {
  clearTimers();
  ciriStore.set({ solid: id, count: null, net: false });
  sayText(`Ini ${SOLID[id].name.toLowerCase()}. ${solidSentence(id)}`);
}

export function countSolid(kind: SolidCount) {
  const s = ciriStore.get();
  const id = s.solid;
  if (s.net) ciriStore.set({ net: false });
  const total = solidCountTotal(id, kind);
  if (kind === 'sisi') {
    ciriStore.set({ showFaces: true });
    const word = isLimas(id) ? (n: number) => `${countWord(n)}, ${n > limasN(id) ? 'alas' : 'segitiga'}` : (n: number) => `${countWord(n)}, sisi ${countedFaceType(id, n - 1)}`;
    runCount('sisi', total, solidCountSentence(id, 'sisi'), word);
    return;
  }
  let word = countWord;
  if (kind === 'titik' && id === 'kerucut') word = () => 'satu, titik puncak';
  // the apex of a limas lights last: name it
  else if (kind === 'titik' && isLimas(id)) word = (n: number) => (n === total ? `${countWord(n)}, titik puncak` : countWord(n));
  runCount(kind, total, solidCountSentence(id, kind), word);
}

export function toggleFaces() {
  const s = ciriStore.get();
  if (s.showFaces && s.count?.kind === 'sisi') {
    clearTimers();
    ciriStore.set({ showFaces: false, count: null });
    return;
  }
  countSolid('sisi');
}

export function toggleNet() {
  const s = ciriStore.get();
  clearTimers();
  if (!hasNet(s.solid)) {
    // the ball stays whole: the open "net" only shows the gentle note
    ciriStore.set({ net: !s.net, count: null });
    if (!s.net) sayText(netSentence(s.solid));
    return;
  }
  ciriStore.set({ net: !s.net, count: null });
  sayText(s.net ? `Jaringnya dilipat lagi menjadi ${SOLID[s.solid].name.toLowerCase()}.` : netSentence(s.solid));
}

registerReset('ciri', () => {
  clearTimers();
  ciriStore.set({ ...initial, sub: ciriStore.get().sub });
});
