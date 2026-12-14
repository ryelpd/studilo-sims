import { createStore } from './createStore';
import { registerReset } from './uiStore';
import {
  CUSTOM_COLORS,
  DEFAULT_SEL,
  EMPTY_SEL,
  EVENT_PREFIX,
  MAX_ROWS,
  SAMPLE,
  STOCK_MAX,
  STOCK_MIN,
  type CaseId,
  type Cat,
  type Dataset,
  type DsId,
  type GolonganSet,
  type OneWayDs,
  type Sel,
  type TwoWayDs,
} from '../data/statistika';
import {
  buildTokens,
  countMask,
  countOneWay,
  drawOne,
  sanitizeFreq,
  sum,
  twoWayMask,
  twoWayParts,
  twoWayTotals,
  type JoinMode,
  type TwoWayParts,
} from '../math/statistika';
import { cryptoRng } from '../math/random';

/* ============================================================================
 * Modul 4 state: the active case, the five editable datasets (persisted), the
 * event A selection per dataset, the sampler draws per dataset, the forecast
 * horizon (cuaca) and the stock size (panen). The sampler animation lives in a
 * separate, non-persisted store.
 * ========================================================================== */

export interface StatState {
  caseId: CaseId;
  golongan: GolonganSet;
  transport: TwoWayDs;
  cuaca: OneWayDs;
  darah: OneWayDs;
  ekskul: OneWayDs;
  panen: OneWayDs;
  sel: Record<DsId, Sel>;
  draws: Record<DsId, string[]>;
  horizon: number;
  stockN: number;
}

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

const emptyDraws = (): Record<DsId, string[]> => ({ transport: [], cuaca: [], darah: [], ekskul: [], panen: [] });

const initial = (): StatState => ({
  caseId: 'transport',
  golongan: 'darah',
  ...clone(SAMPLE),
  sel: clone(DEFAULT_SEL),
  draws: emptyDraws(),
  horizon: 60,
  stockN: 2000,
});

export const statStore = createStore<StatState>(initial(), 'peluanglab2d_statistika_v1');
export const useStat = statStore.use;
export const getStat = statStore.get;
export const setStat = statStore.set;

/* ---------- validate what came from localStorage ---------- */
const DS_IDS: DsId[] = ['transport', 'cuaca', 'darah', 'ekskul', 'panen'];
function validDs(d: unknown, kind: 'one' | 'two'): boolean {
  if (!d || typeof d !== 'object') return false;
  const x = d as Dataset;
  if (x.kind !== kind) return false;
  if (x.kind === 'one') return Array.isArray(x.cats) && Array.isArray(x.freq) && x.cats.length === x.freq.length && x.cats.length > 0;
  return (
    Array.isArray(x.rows) &&
    Array.isArray(x.cols) &&
    Array.isArray(x.cells) &&
    x.cells.length === x.rows.length &&
    x.cells.every((r) => Array.isArray(r) && r.length === x.cols.length)
  );
}
(() => {
  const s = getStat();
  const fix: Partial<StatState> = {};
  for (const id of DS_IDS) if (!validDs(s[id], id === 'transport' ? 'two' : 'one')) Object.assign(fix, { [id]: clone(SAMPLE[id]) });
  if (!s.sel || DS_IDS.some((id) => !s.sel[id] || !Array.isArray(s.sel[id].rows))) fix.sel = clone(DEFAULT_SEL);
  if (!s.draws || DS_IDS.some((id) => !Array.isArray(s.draws[id]))) fix.draws = emptyDraws();
  if (Object.keys(fix).length) setStat(fix);
})();

/* ---------- derived ---------- */

export const dsOf = (s: Pick<StatState, 'caseId' | 'golongan'>): DsId => (s.caseId === 'golongan' ? s.golongan : s.caseId);

export interface Unit {
  key: string;
  n: number;
  label: string;
  color: string;
  cat: Cat;
  col?: Cat;
}

export const cellKey = (row: string, col: string) => `${row}|${col}`;

/** Sampling units: categories of a one-way table, cells of a two-way table. */
export function unitsOf(d: Dataset): Unit[] {
  if (d.kind === 'one') return d.cats.map((c, i) => ({ key: c.id, n: d.freq[i] ?? 0, label: c.label, color: c.color, cat: c }));
  const out: Unit[] = [];
  d.rows.forEach((r, i) =>
    d.cols.forEach((c, j) => out.push({ key: cellKey(r.id, c.id), n: d.cells[i]?.[j] ?? 0, label: `${r.label} · ${c.label}`, color: r.color, cat: r, col: c })),
  );
  return out;
}

export const totalOf = (d: Dataset) => (d.kind === 'one' ? sum(d.freq) : twoWayTotals(d.cells).total);

export interface EventInfo {
  nA: number;
  nS: number;
  empty: boolean;
  /** event sentence, e.g. "siswa naik sepeda dan terlambat" */
  label: string;
  /** is this unit key inside A */
  has: (key: string) => boolean;
  /** indices of picked rows / categories and columns */
  rowIdx: number[];
  colIdx: number[];
  mode: JoinMode;
  /** two-way only */
  mask?: boolean[][];
  parts?: TwoWayParts;
}

export function eventOf(ds: DsId, d: Dataset, sel: Sel): EventInfo {
  const rowsList = d.kind === 'one' ? d.cats : d.rows;
  const rowIdx = rowsList.map((c, i) => (sel.rows.includes(c.id) ? i : -1)).filter((i) => i >= 0);
  const prefix = EVENT_PREFIX[ds];
  if (d.kind === 'one') {
    const nA = countOneWay(d.freq, rowIdx);
    const picked = new Set(rowIdx.map((i) => d.cats[i].id));
    return {
      nA,
      nS: sum(d.freq),
      empty: rowIdx.length === 0,
      label: rowIdx.length ? prefix + rowIdx.map((i) => d.cats[i].phrase).join(' atau ') : '',
      has: (k) => picked.has(k),
      rowIdx,
      colIdx: [],
      mode: 'atau',
    };
  }
  const colIdx = d.cols.map((c, j) => (sel.cols.includes(c.id) ? j : -1)).filter((j) => j >= 0);
  const mask = twoWayMask(d.rows.length, d.cols.length, rowIdx, colIdx, sel.mode);
  const inA = new Set<string>();
  d.rows.forEach((r, i) => d.cols.forEach((c, j) => mask[i][j] && inA.add(cellKey(r.id, c.id))));
  const rp = rowIdx.map((i) => d.rows[i].phrase).join(' atau ');
  const cp = colIdx.map((j) => d.cols[j].phrase).join(' atau ');
  const both = rowIdx.length > 0 && colIdx.length > 0;
  const label = rowIdx.length || colIdx.length ? prefix + (both ? `${rp} ${sel.mode} ${cp}` : rp || cp) : '';
  return {
    nA: countMask(d.cells, mask),
    nS: twoWayTotals(d.cells).total,
    empty: !rowIdx.length && !colIdx.length,
    label,
    has: (k) => inA.has(k),
    rowIdx,
    colIdx,
    mode: sel.mode,
    mask,
    parts: both ? twoWayParts(d.cells, rowIdx, colIdx) : undefined,
  };
}

/** Max tokens drawn in the population grid. */
export const MAX_TOKENS = 240;

export function tokensOf(d: Dataset) {
  return buildTokens(unitsOf(d), MAX_TOKENS);
}

/* ---------- actions ---------- */

export function setCase(caseId: CaseId) {
  stopAnim();
  setStat({ caseId });
}
export function setGolongan(golongan: GolonganSet) {
  stopAnim();
  setStat({ golongan });
}

function patchSel(ds: DsId, fn: (s: Sel) => Sel) {
  setStat((s) => ({ sel: { ...s.sel, [ds]: fn(s.sel[ds]) } }));
}
const toggle = (xs: string[], id: string) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]);

export const toggleRow = (ds: DsId, id: string) => patchSel(ds, (s) => ({ ...s, rows: toggle(s.rows, id) }));
export const toggleCol = (ds: DsId, id: string) => patchSel(ds, (s) => ({ ...s, cols: toggle(s.cols, id) }));
export const setMode = (ds: DsId, mode: JoinMode) => patchSel(ds, (s) => ({ ...s, mode }));
export const setSel = (ds: DsId, sel: Sel) => patchSel(ds, () => ({ ...sel, rows: [...sel.rows], cols: [...sel.cols] }));
export const clearSel = (ds: DsId) => patchSel(ds, (s) => ({ ...EMPTY_SEL, mode: s.mode }));

/** Click on one cell of the two-way table: select "row dan column" (again = clear). */
export function pickCell(ds: DsId, row: string, col: string) {
  patchSel(ds, (s) =>
    s.rows.length === 1 && s.cols.length === 1 && s.rows[0] === row && s.cols[0] === col && s.mode === 'dan'
      ? { ...EMPTY_SEL, mode: 'dan' }
      : { rows: [row], cols: [col], mode: 'dan' },
  );
}

function patchDs<T extends Dataset>(ds: DsId, fn: (d: T) => T) {
  stopAnim();
  setStat((s) => ({ [ds]: fn(s[ds] as T), draws: { ...s.draws, [ds]: [] } }) as Partial<StatState>);
}

/** Edit one frequency: one-way key = category id, two-way key = "row|col". */
export function setFreq(ds: DsId, key: string, v: number) {
  const val = sanitizeFreq(v);
  const d = getStat()[ds];
  if (d.kind === 'one') {
    const i = d.cats.findIndex((c) => c.id === key);
    if (i < 0 || d.freq[i] === val) return;
    patchDs<OneWayDs>(ds, (x) => ({ ...x, freq: x.freq.map((f, k) => (k === i ? val : f)) }));
  } else {
    const [r, c] = key.split('|');
    const i = d.rows.findIndex((x) => x.id === r);
    const j = d.cols.findIndex((x) => x.id === c);
    if (i < 0 || j < 0 || d.cells[i][j] === val) return;
    patchDs<TwoWayDs>(ds, (x) => ({ ...x, cells: x.cells.map((row, a) => (a === i ? row.map((f, b) => (b === j ? val : f)) : row)) }));
  }
}

export function renameCat(ds: DsId, id: string, label: string) {
  const name = label.trim().slice(0, 28);
  if (!name) return;
  const ren = (c: Cat) => (c.id === id ? { ...c, label: name, phrase: c.label === name ? c.phrase : name.toLowerCase() } : c);
  setStat((s) => {
    const d = s[ds];
    return { [ds]: d.kind === 'one' ? { ...d, cats: d.cats.map(ren) } : { ...d, rows: d.rows.map(ren) } } as Partial<StatState>;
  });
}

export function rowCount(d: Dataset) {
  return d.kind === 'one' ? d.cats.length : d.rows.length;
}

export function addRow(ds: DsId) {
  const d = getStat()[ds];
  if (rowCount(d) >= MAX_ROWS) return;
  const used = new Set((d.kind === 'one' ? d.cats : d.rows).map((c) => c.color));
  const color = CUSTOM_COLORS.find((c) => !used.has(c)) ?? CUSTOM_COLORS[0];
  const n = (d.kind === 'one' ? d.cats : d.rows).filter((c) => c.custom).length + 1;
  const cat: Cat = { id: `c${Date.now().toString(36)}${n}`, label: `Data baru ${n}`, phrase: `data baru ${n}`, color, custom: true, badge: String(n) };
  if (d.kind === 'one') patchDs<OneWayDs>(ds, (x) => ({ ...x, cats: [...x.cats, cat], freq: [...x.freq, 0] }));
  else patchDs<TwoWayDs>(ds, (x) => ({ ...x, rows: [...x.rows, cat], cells: [...x.cells, x.cols.map(() => 0)] }));
}

export function removeRow(ds: DsId, id: string) {
  const d = getStat()[ds];
  if (rowCount(d) <= 1) return;
  if (d.kind === 'one') {
    const i = d.cats.findIndex((c) => c.id === id);
    if (i < 0) return;
    patchDs<OneWayDs>(ds, (x) => ({ ...x, cats: x.cats.filter((_, k) => k !== i), freq: x.freq.filter((_, k) => k !== i) }));
  } else {
    const i = d.rows.findIndex((c) => c.id === id);
    if (i < 0) return;
    patchDs<TwoWayDs>(ds, (x) => ({ ...x, rows: x.rows.filter((_, k) => k !== i), cells: x.cells.filter((_, k) => k !== i) }));
  }
  patchSel(ds, (s) => ({ ...s, rows: s.rows.filter((r) => r !== id) }));
}

export function restoreSample(ds: DsId) {
  stopAnim();
  setStat((s) => ({ [ds]: clone(SAMPLE[ds]), sel: { ...s.sel, [ds]: clone(DEFAULT_SEL[ds]) }, draws: { ...s.draws, [ds]: [] } }) as Partial<StatState>);
}

export const setHorizon = (n: number) => setStat({ horizon: Math.min(3650, Math.max(1, Math.round(n) || 1)) });
export const setStock = (n: number) => setStat({ stockN: Math.min(100000, Math.max(1, Math.round(n) || STOCK_MIN)) });
export const STOCK_RANGE = [STOCK_MIN, STOCK_MAX] as const;

export function resetDraws(ds: DsId) {
  stopAnim();
  setStat((s) => ({ draws: { ...s.draws, [ds]: [] } }));
}

const MAX_DRAWS = 3000;
function commitDraw(ds: DsId, unit: string) {
  setStat((s) => {
    const list = [...s.draws[ds], unit];
    return { draws: { ...s.draws, [ds]: list.length > MAX_DRAWS ? list.slice(list.length - MAX_DRAWS) : list } };
  });
}

registerReset('statistika', () => {
  stopAnim();
  const s = getStat();
  setStat({ ...initial(), caseId: s.caseId, golongan: s.golongan });
});

/* ============================================================================
 * Sampler animation (not persisted). A press of "Ambil 1" / "Ambil 10" decides
 * the draws right away (crypto RNG, with replacement) and queues them; the
 * scene's useFrame advances `cur.t` and commits each draw when it lands.
 * ========================================================================== */

export interface SamplePick {
  unit: string;
  token: number;
}

export interface AnimState {
  ds: DsId | null;
  queue: SamplePick[];
  cur: (SamplePick & { t: number; start: number; dur: number; fast: boolean }) | null;
}

export const animStore = createStore<AnimState>({ ds: null, queue: [], cur: null });
export const useAnim = animStore.use;

export function stopAnim() {
  animStore.set({ ds: null, queue: [], cur: null });
}

const DUR_ONE = 1.5;
const DUR_FAST = 0.42;

export function drawSamples(count: number) {
  const s = getStat();
  const ds = dsOf(s);
  const d = s[ds];
  const units = unitsOf(d);
  const tokens = tokensOf(d).keys;
  const picks: SamplePick[] = [];
  for (let i = 0; i < count; i++) {
    const p = drawOne(cryptoRng, units, tokens);
    if (p) picks.push(p);
  }
  if (!picks.length) return;
  const a = animStore.get();
  const fast = count > 1 || a.queue.length > 0 || a.cur !== null;
  const queue = a.ds === ds ? [...a.queue, ...picks].slice(0, 60) : picks;
  if (a.ds === ds && a.cur) animStore.set({ queue });
  else {
    const [first, ...rest] = queue;
    animStore.set({ ds, queue: rest, cur: { ...first, t: 0, start: performance.now(), dur: fast ? DUR_FAST : DUR_ONE, fast } });
  }
}

/** Advance the animation (called from useFrame; wall-clock based so throttled frames do not slow it). */
export function stepAnim() {
  const a = animStore.get();
  if (!a.cur || !a.ds) return;
  const now = performance.now();
  const t = (now - a.cur.start) / 1000;
  if (t < a.cur.dur) {
    animStore.set({ cur: { ...a.cur, t } });
    return;
  }
  commitDraw(a.ds, a.cur.unit);
  const [next, ...rest] = a.queue;
  if (!next) animStore.set({ cur: null, queue: [] });
  else animStore.set({ queue: rest, cur: { ...next, t: 0, start: now, dur: DUR_FAST, fast: true } });
}

/** Rows of the dataset (categories or two-way rows). */
export const rowsOf = (d: Dataset) => (d.kind === 'one' ? d.cats : d.rows);

/* ============================================================================
 * In-place frequency editor on the canvas: which cell is being edited and its
 * world rectangle (the overlay puts an <input> exactly there).
 * ========================================================================== */

export interface EditTarget {
  ds: DsId;
  key: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export const editStore = createStore<{ target: EditTarget | null }>({ target: null });
export const useEdit = editStore.use;
export const openEditor = (target: EditTarget) => editStore.set({ target });
export const closeEditor = () => editStore.set({ target: null });

/** Current frequency of a unit key. */
export function freqOf(d: Dataset, key: string): number {
  if (d.kind === 'one') return d.freq[d.cats.findIndex((c) => c.id === key)] ?? 0;
  const [r, c] = key.split('|');
  const i = d.rows.findIndex((x) => x.id === r);
  const j = d.cols.findIndex((x) => x.id === c);
  return i >= 0 && j >= 0 ? d.cells[i][j] : 0;
}
