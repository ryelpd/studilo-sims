import { createStore } from './createStore';
import { LIMIT_TEXT, notify, registerReset } from './uiStore';
import { MAX, addSpoken, clamp, numberWord } from '../math/hitung';
import { sayNext, sayText } from '../math/speech';
import { TEMA, type TemaId } from '../components/kit/sticker';
import { allFound, bondDone, bondSpoken, canAdd, moveOne, pairKey, randomSplit, sides, stepLeft, stepRight, tapTarget, type Bond, type Group, type Place } from '../math/tambah';

/* ============================================================================
 * Modul 1 state: 1A Gabung Bersama (two baskets → Bingkai Sepuluh, Tukar
 * Posisi) and 1B Pohon Pasangan Bilangan (split n into two branches, the
 * pairs found so far). Animations live in the separate, unpersisted `tambahFx`.
 * ========================================================================== */

export type TambahSub = 'gabung' | 'pohon';

export interface TambahState {
  sub: TambahSub;
  tema: TemaId;
  /** objects of group A (colour A) and group B (colour B) in the baskets */
  a: number;
  b: number;
  /** true: group B sits in the left basket (after Tukar Posisi) */
  swapped: boolean;
  /** objects are in the ten-frame */
  merged: boolean;
  /** show both sentences a + b and b + a */
  pair: boolean;
  bond: Bond;
  /** pairs found per top number ("4+3") */
  found: Record<string, string[]>;
  padOpen: boolean;
  padGuide: boolean;
  padClear: number;
}

const initial: TambahState = {
  sub: 'gabung',
  tema: 'apel',
  a: 4,
  b: 3,
  swapped: false,
  merged: false,
  pair: false,
  bond: { n: 7, left: 0, right: 0 },
  found: {},
  padOpen: false,
  padGuide: true,
  padClear: 0,
};

export const tambahStore = createStore<TambahState>(initial, 'tambahkurang_tambah_v1', (s) => ({
  sub: s.sub,
  tema: s.tema,
  a: s.a,
  b: s.b,
  swapped: s.swapped,
  merged: s.merged,
  pair: s.pair,
  bond: s.bond,
  found: s.found,
  padGuide: s.padGuide,
}));
export const useTambah = tambahStore.use;
export const getTambah = tambahStore.get;
const set = tambahStore.set;

/* ---------------------------------------------------------------- effects */

export type AnimKind = 'gabung' | 'pisah' | 'tukar';
export interface Anim {
  kind: AnimKind;
  at: number;
  dur: number;
  /** basket order before the animation (for tukar) */
  swappedFrom: boolean;
  merged: boolean;
}
export interface Hop {
  /** where the object lands: a group in 1A, a place in 1B */
  key: Group | Place;
  x: number;
  y: number;
  at: number;
}
export interface Fly {
  group: Group;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  at: number;
}
export interface TambahFx {
  anim: Anim | null;
  hop: Hop | null;
  fly: Fly | null;
  bounce: { key: string; at: number } | null;
  cheer: number;
}
export const tambahFx = createStore<TambahFx>({ anim: null, hop: null, fly: null, bounce: null, cheer: -1e9 });
export const useTambahFx = tambahFx.use;

export const HOP_MS = 420;
/** per-object stagger and flight time of Gabungkan / Pisahkan (ms) */
export const STAGGER_MS = 330;
export const FLIGHT_MS = 620;
export const TUKAR_MS = 1300;

export const animDuration = (kind: AnimKind, count: number) => (kind === 'tukar' ? TUKAR_MS : FLIGHT_MS + Math.max(0, count - 1) * STAGGER_MS);

function startAnim(kind: AnimKind, s: TambahState) {
  const dur = animDuration(kind, s.a + s.b);
  const at = performance.now();
  tambahFx.set({ anim: { kind, at, dur, swappedFrom: s.swapped, merged: s.merged }, hop: null, fly: null });
  setTimeout(() => {
    const cur = tambahFx.get().anim;
    if (cur && cur.at === at) tambahFx.set({ anim: null });
  }, dur + 60);
}
export const isBusy = () => !!tambahFx.get().anim;

function bounce(key: string) {
  tambahFx.set({ bounce: { key, at: performance.now() } });
  notify(LIMIT_TEXT);
  sayText(LIMIT_TEXT);
}

/* ------------------------------------------------------------ 1A actions */

export const setSub = (sub: TambahSub) => set({ sub });
export function setTema(tema: TemaId) {
  set({ tema });
  const t = TEMA[tema];
  sayText(`${t.name}: ${t.aName} dan ${t.bName}.`);
}
export function nextTema() {
  const order: TemaId[] = ['apel', 'stroberi', 'donat', 'balon'];
  setTema(order[(order.indexOf(getTambah().tema) + 1) % order.length]);
}

const groupName = (g: Group) => {
  const t = TEMA[getTambah().tema];
  return g === 'A' ? t.aName : t.bName;
};

/** One more object of group g into its basket (from the tray at x, y). */
export function addTo(g: Group, from?: [number, number]) {
  if (isBusy()) return;
  const s = getTambah();
  if (!canAdd(s.a, s.b)) return bounce(`add-${g}`);
  const next = g === 'A' ? { a: s.a + 1 } : { b: s.b + 1 };
  set({ ...next, merged: false, pair: false });
  if (from) tambahFx.set({ hop: { key: g, x: from[0], y: from[1], at: performance.now() } });
  const n = g === 'A' ? s.a + 1 : s.b + 1;
  sayText(`${numberWord(n)} ${groupName(g)}`);
}

/** One object of group g back to the tray (optionally animated from x, y to the tray). */
export function removeFrom(g: Group, fly?: { from: [number, number]; to: [number, number] }) {
  if (isBusy()) return;
  const s = getTambah();
  const n = g === 'A' ? s.a : s.b;
  if (n <= 0) return;
  set({ ...(g === 'A' ? { a: n - 1 } : { b: n - 1 }), merged: false, pair: false });
  if (fly) tambahFx.set({ fly: { group: g, x0: fly.from[0], y0: fly.from[1], x1: fly.to[0], y1: fly.to[1], at: performance.now() } });
  sayText(`${numberWord(n - 1)} ${groupName(g)}`);
}

export function setCount(g: Group, v: number) {
  const s = getTambah();
  const other = g === 'A' ? s.b : s.a;
  const want = clamp(v);
  if (want + other > MAX) return bounce(`add-${g}`);
  set({ ...(g === 'A' ? { a: want } : { b: want }), merged: false, pair: false });
}

export const MEANING = 'Penjumlahan artinya menggabungkan dua kelompok benda menjadi lebih banyak.';

export function gabungkan() {
  if (isBusy()) return;
  const s = getTambah();
  const { left, right } = sides(s.a, s.b, s.swapped);
  if (left + right === 0) {
    notify('Isi keranjang dulu, ya!');
    sayText('Isi keranjang dulu, ya!');
    return;
  }
  if (s.merged) {
    sayText(addSpoken(left, right));
    return;
  }
  startAnim('gabung', s);
  set({ merged: true });
  sayText(MEANING);
  for (let i = 1; i <= left + right; i++) sayNext(numberWord(i));
  sayNext(addSpoken(left, right));
}

export function pisahkan() {
  if (isBusy()) return;
  const s = getTambah();
  if (!s.merged) return;
  startAnim('pisah', s);
  set({ merged: false });
  const { left, right } = sides(s.a, s.b, s.swapped);
  sayText(`Dipisahkan lagi: ${numberWord(left)} dan ${numberWord(right)}.`);
}

export function tukar() {
  if (isBusy()) return;
  const s = getTambah();
  startAnim('tukar', s);
  set({ swapped: !s.swapped, pair: true });
  const now = sides(s.a, s.b, !s.swapped);
  sayText(`Tukar posisi! ${addSpoken(now.left, now.right)}. ${addSpoken(now.right, now.left)}. Hasilnya tetap ${numberWord(s.a + s.b)}.`);
}

/* ------------------------------------------------------------ 1B actions */

function commitBond(next: Bond, hop?: Hop) {
  const s = getTambah();
  const key = String(next.n);
  const had = s.found[key] ?? [];
  let found = s.found;
  let fresh = false;
  if (bondDone(next)) {
    const k = pairKey(next.left, next.right);
    if (!had.includes(k)) {
      found = { ...s.found, [key]: [...had, k] };
      fresh = true;
    }
  }
  set({ bond: next, found });
  if (hop) tambahFx.set({ hop });
  if (bondDone(next)) {
    sayText(bondSpoken(next.n, next.left, next.right));
    if (fresh && allFound(next.n, found[key])) {
      const msg = `Kamu menemukan semua pasangan ${next.n}!`;
      sayNext(msg);
      notify(msg);
      tambahFx.set({ cheer: performance.now() });
    }
  }
}

export function setN(n: number) {
  const v = Math.max(1, Math.min(MAX, Math.round(n)));
  if (v === getTambah().bond.n) return;
  set({ bond: { n: v, left: 0, right: 0 } });
  sayText(`${numberWord(v)}. Belah menjadi dua dahan.`);
}
export function stepN(d: number) {
  const n = getTambah().bond.n + d;
  if (n > MAX) return bounce('n');
  if (n < 1) return;
  setN(n);
}

export function bondStep(dir: 'left' | 'right') {
  const b = getTambah().bond;
  const next = dir === 'left' ? stepLeft(b) : stepRight(b);
  if (next === b) return;
  commitBond(next);
  if (!bondDone(next)) sayText(`${numberWord(next.left)} dan ${numberWord(next.right)}`);
}

/** Move one object between places (tap or drop); `from` xy starts its hop. */
export function bondMove(fromP: Place, toP: Place | null, xy?: [number, number]) {
  const b = getTambah().bond;
  const dest = toP ?? tapTarget(b, fromP);
  const next = moveOne(b, fromP, dest);
  if (next === b) return;
  commitBond(next, xy ? { key: dest, x: xy[0], y: xy[1], at: performance.now() } : undefined);
  if (!bondDone(next)) sayText(dest === 'top' ? 'kembali ke atas' : numberWord(dest === 'left' ? next.left : next.right));
}

export function acak() {
  const b = getTambah().bond;
  commitBond(randomSplit(b.n, b));
}

export function kosongkan() {
  const b = getTambah().bond;
  set({ bond: { n: b.n, left: 0, right: 0 } });
  sayText(`Semua ${numberWord(b.n)} kembali ke atas.`);
}

/* ------------------------------------------------------------ pad, reset */

export const openPad = (open: boolean) => set({ padOpen: open });
export const togglePadGuide = () => set({ padGuide: !getTambah().padGuide });
export const clearPad = () => set({ padClear: getTambah().padClear + 1 });

registerReset('tambah', () => {
  const s = getTambah();
  tambahFx.set({ anim: null, hop: null, fly: null, bounce: null });
  set({ ...initial, sub: s.sub, tema: s.tema, padGuide: s.padGuide, padClear: s.padClear + 1 });
});
