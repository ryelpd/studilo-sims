import { createStore } from './createStore';
import { LIMIT_TEXT, getUi, notify, registerReset } from './uiStore';
import { sayNumber, sayText } from '../math/speech';
import { addObjects, canIkat, canRatus, countSteps, heapReadingOrder, hopSeries, ikat, lepas, makeTable, peekCells, ratus, hitung, type CountMode, type CountStep, type PeekPattern, type SkipStep, type Table } from '../math/papan';
import { HEAP_ASPECT } from '../components/scenes/papan/layout';

/* ============================================================================
 * Modul 1 state. `papanStore` (persisted) holds the table of Sub-Lab 1A and
 * the chart options of 1B; `papanFx` (not persisted) holds what is moving:
 * objects flying to the rows, the Ikat / Lepas / Ratusan animations, the
 * counting play, the Loncat hop and the soft bounce.
 * The table changes at the START of an animation; the scene hides the
 * arriving pieces until the animation has landed them.
 * ========================================================================== */

export type PapanSub = 'ikat' | 'papan';

export interface PapanState {
  sub: PapanSub;
  table: Table;
  // 1B
  sel: number | null;
  skip: SkipStep | null;
  /** start the skip series at the chosen number instead of the step */
  fromSel: boolean;
  peekOn: boolean;
  peek: PeekPattern;
  hidden: number[];
  peekSeed: number;
}

const newSeed = () => Math.floor(Math.random() * 100000);

const initial: PapanState = {
  sub: 'ikat',
  table: makeTable(43, 7),
  sel: null,
  skip: null,
  fromSel: false,
  peekOn: false,
  peek: 'acak',
  hidden: [],
  peekSeed: 1,
};

export const papanStore = createStore<PapanState>(initial, 'ratuslab2d_papan_v1');
export const usePapan = papanStore.use;
export const getPapan = papanStore.get;
const set = papanStore.set;

/* ------------------------------------------------------------------- fx */

export interface Flight {
  key: number;
  /** counted index it lands on */
  idx: number;
  /** start centre (world) */
  from: [number, number];
  t0: number;
}

export type TableAnim =
  | { kind: 'ikat'; t0: number; dur: number; slot: number; fromCounted: number[]; fromHeap: number[]; before: Table }
  | { kind: 'lepas'; t0: number; dur: number; slot: number }
  | { kind: 'ratus'; t0: number; dur: number }
  | { kind: 'pisah'; t0: number; dur: number };

export interface Play {
  mode: CountMode;
  steps: CountStep[];
  i: number;
  done: boolean;
}

export interface Hop {
  series: number[];
  i: number;
  /** time the current jump started */
  at: number;
  done: boolean;
  step: SkipStep;
}

interface FxState {
  flights: Flight[];
  anim: TableAnim | null;
  play: Play | null;
  /** last finished play, for the comparison text */
  lastPlay: { mode: CountMode; steps: number } | null;
  hop: Hop | null;
  bounce: number;
  /** the ratusan was just made (celebration until) */
  celebrate: number;
  /** last counted object (big tag) */
  latest: { idx: number; at: number } | null;
  /** chart flaps being opened */
  opening: Array<{ n: number; at: number }>;
}

export const papanFx = createStore<FxState>({ flights: [], anim: null, play: null, lastPlay: null, hop: null, bounce: 0, celebrate: 0, latest: null, opening: [] });
export const useFx = papanFx.use;
const fx = papanFx.set;

export const FLIGHT_MS = 480;
export const IKAT_MS = 1700;
export const LEPAS_MS = 1400;
export const RATUS_MS = 1700;
export const PISAH_MS = 1100;
export const HOP_MS = 760;
export const HOP_FLY = 470;

let animTimer: ReturnType<typeof setTimeout> | undefined;
let playTimer: ReturnType<typeof setTimeout> | undefined;
let hopTimer: ReturnType<typeof setTimeout> | undefined;
let flightKey = 0;

export const isBusy = () => !!papanFx.get().anim || papanFx.get().flights.length > 0;

function bounce() {
  fx({ bounce: Date.now() });
}

function startAnim(a: TableAnim) {
  clearTimeout(animTimer);
  fx({ anim: a });
  animTimer = setTimeout(() => fx({ anim: null }), a.dur);
}

function stopPlay() {
  clearTimeout(playTimer);
  if (papanFx.get().play) fx({ play: null });
}

const say = (n: number) => sayNumber(n);

/* -------------------------------------------------------------- 1A table */

const setTable = (t: Table) => {
  stopPlay();
  set({ table: t });
};

export function setSub(sub: PapanSub) {
  stopPlay();
  stopHop();
  set({ sub });
}

/** Count one heap object (tap or drop): it flies from `from` to the next place in the rows. */
export function countObject(id: number, from: [number, number]) {
  if (papanFx.get().anim) return;
  const t = getPapan().table;
  const next = hitung(t, id);
  if (!next) return;
  const idx = t.counted;
  const f: Flight = { key: ++flightKey, idx, from, t0: performance.now() };
  setTable(next);
  fx({ flights: [...papanFx.get().flights, f], latest: { idx, at: Date.now() } });
  setTimeout(() => fx({ flights: papanFx.get().flights.filter((x) => x.key !== f.key) }), FLIGHT_MS + 30);
  say(next.bundles * 10 + next.counted);
}

/** Ikat 10! (row = a full counted row to tie). With 10 bundles it makes the ratusan. */
export function doIkat(row?: number) {
  if (isBusy()) return;
  const t = getPapan().table;
  if (canRatus(t)) return doRatus();
  const r = ikat(t, row, HEAP_ASPECT);
  if (!r) {
    if (t.hundred || t.bundles >= 10) notify(LIMIT_TEXT);
    else notify(`Kumpulkan dulu 10 benda lepas, ya. Sekarang ada ${t.heap.length + t.counted}.`);
    bounce();
    return;
  }
  setTable(r.next);
  startAnim({ kind: 'ikat', t0: performance.now(), dur: IKAT_MS, slot: r.slot, fromCounted: r.fromCounted, fromHeap: r.fromHeap, before: t });
  setTimeout(() => sayText(`${r.next.bundles} ikat sepuluh`), IKAT_MS * 0.55);
}

export function doRatus() {
  if (isBusy()) return;
  const t = getPapan().table;
  const n = ratus(t);
  if (!n) return;
  setTable(n);
  startAnim({ kind: 'ratus', t0: performance.now(), dur: RATUS_MS });
  fx({ celebrate: Date.now() + RATUS_MS + 4200 });
  setTimeout(() => sayText('sepuluh puluhan, jadi seratus!'), RATUS_MS * 0.6);
}

export function doLepas() {
  if (isBusy()) return;
  const t = getPapan().table;
  const r = lepas(t);
  if (!r) {
    notify('Belum ada ikatan untuk dilepas.');
    bounce();
    return;
  }
  setTable(r.next);
  if (r.kind === 'hundred') {
    fx({ celebrate: 0 });
    startAnim({ kind: 'pisah', t0: performance.now(), dur: PISAH_MS });
  } else startAnim({ kind: 'lepas', t0: performance.now(), dur: LEPAS_MS, slot: r.slot });
}

/** Pick a new number of objects (inspector / presets). */
export function setTotal(n: number) {
  if (n > 100) {
    notify(LIMIT_TEXT);
    bounce();
    n = 100;
  }
  if (isBusy()) return;
  setTable(makeTable(n, newSeed()));
  fx({ celebrate: 0, latest: null, lastPlay: null });
  if (getUi().autoSpeak) say(Math.max(1, Math.min(100, n)));
}

export function acakJumlah() {
  // mostly 11…99, now and then a small one or the full 100
  const r = Math.random();
  const n = r < 0.1 ? 1 + Math.floor(Math.random() * 9) : r > 0.94 ? 100 : 11 + Math.floor(Math.random() * 89);
  setTotal(n);
}

/** Add or take away objects (± buttons). Bounces softly at 100. */
export function changeTotal(k: number) {
  if (isBusy()) return;
  const t = getPapan().table;
  const r = addObjects(t, k, newSeed());
  if (r.limit) {
    notify(LIMIT_TEXT);
    bounce();
  }
  if (r.next !== t) {
    setTable(r.next);
    fx({ latest: null, lastPlay: null, celebrate: r.next.hundred ? papanFx.get().celebrate : 0 });
    if (getUi().autoSpeak) say(r.next.total);
  } else if (k < 0) bounce();
}

/** Hitung Satu-satu / Hitung Puluhan: walk along the objects, saying the count. */
export function togglePlay(mode: CountMode) {
  const cur = papanFx.get().play;
  if (cur && !cur.done && cur.mode === mode) return stopPlay();
  if (isBusy()) return;
  clearTimeout(playTimer);
  const t = getPapan().table;
  const steps = countSteps(t, mode, heapReadingOrder(t, HEAP_ASPECT));
  if (!steps.length) return;
  fx({ play: { mode, steps, i: 0, done: false } });
  const voice = () => getUi().autoSpeak;
  const tick = () => {
    const p = papanFx.get().play;
    if (!p) return;
    const s = p.steps[p.i];
    if (voice() || s.ten || p.i === p.steps.length - 1) say(s.value);
    if (p.i >= p.steps.length - 1) {
      playTimer = setTimeout(() => fx({ play: { ...p, done: true }, lastPlay: { mode: p.mode, steps: p.steps.length } }), 500);
      return;
    }
    const nextStep = p.steps[p.i + 1];
    const ms = s.ten ? 900 : voice() ? 720 : nextStep.ten ? 520 : 300;
    playTimer = setTimeout(() => {
      const q = papanFx.get().play;
      if (!q) return;
      fx({ play: { ...q, i: q.i + 1 } });
      tick();
    }, ms);
  };
  tick();
}

export function clearPlay() {
  stopPlay();
}

/* ------------------------------------------------------------ 1B chart */

export function selectCell(n: number | null, speak = true) {
  if (n !== null && getPapan().hidden.includes(n)) {
    openFlap(n);
    return;
  }
  set({ sel: n });
  if (n !== null && speak) say(n);
}

export function openFlap(n: number) {
  const s = getPapan();
  if (!s.hidden.includes(n)) return;
  set({ hidden: s.hidden.filter((h) => h !== n), sel: n });
  fx({ opening: [...papanFx.get().opening.filter((o) => Date.now() - o.at < 600), { n, at: Date.now() }] });
  say(n);
}

export function setSkip(step: SkipStep | null) {
  stopHop();
  const s = getPapan();
  set({ skip: s.skip === step ? null : step });
}

export function setFromSel(v: boolean) {
  stopHop();
  set({ fromSel: v });
}

export function seriesNow(): number[] {
  const s = getPapan();
  if (!s.skip) return [];
  return hopSeries(s.skip, s.fromSel && s.sel ? s.sel : null);
}

export function stopHop() {
  clearTimeout(hopTimer);
  if (papanFx.get().hop) fx({ hop: null });
}

/** Loncat: the mascot hops along the series, cell by cell. */
export function toggleHop() {
  const h = papanFx.get().hop;
  if (h && !h.done) return stopHop();
  let s = getPapan();
  if (!s.skip) {
    set({ skip: 2 });
    s = getPapan();
  }
  const series = seriesNow();
  if (!series.length) return;
  clearTimeout(hopTimer);
  fx({ hop: { series, i: 0, at: performance.now(), done: false, step: s.skip! } });
  const land = () => {
    const q = papanFx.get().hop;
    if (!q) return;
    const n = q.series[q.i];
    if (getUi().autoSpeak) say(n);
    if (getPapan().hidden.includes(n)) openFlap(n);
  };
  const next = () => {
    const q = papanFx.get().hop;
    if (!q) return;
    if (q.i >= q.series.length - 1) {
      fx({ hop: { ...q, done: true } });
      return;
    }
    fx({ hop: { ...q, i: q.i + 1, at: performance.now() } });
    hopTimer = setTimeout(() => {
      land();
      hopTimer = setTimeout(next, HOP_MS - HOP_FLY);
    }, HOP_FLY);
  };
  hopTimer = setTimeout(() => {
    land();
    hopTimer = setTimeout(next, HOP_MS - HOP_FLY);
  }, HOP_FLY);
}

export function setPeek(p: PeekPattern) {
  const s = getPapan();
  const seed = s.peekSeed + 1;
  set({ peek: p, peekOn: true, peekSeed: seed, hidden: peekCells(p, seed, s.sel) });
}

export function togglePeek() {
  const s = getPapan();
  if (s.peekOn) set({ peekOn: false, hidden: [] });
  else setPeek(s.peek);
}

export function reshufflePeek() {
  setPeek(getPapan().peek);
}

export function openAll() {
  set({ hidden: [] });
}

export function resetPapan() {
  stopHop();
  set({ sel: null, skip: null, fromSel: false, peekOn: false, hidden: [] });
}

/* --------------------------------------------------------------- reset */

registerReset('papan', () => {
  clearTimeout(animTimer);
  stopPlay();
  stopHop();
  const s = getPapan();
  fx({ flights: [], anim: null, play: null, lastPlay: null, celebrate: 0, latest: null, opening: [] });
  if (s.sub === 'ikat') set({ table: makeTable(s.table.total, newSeed()) });
  else resetPapan();
});

export { canIkat, canRatus };
