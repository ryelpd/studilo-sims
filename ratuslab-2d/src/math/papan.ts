import { MAX, chartCell, neighbours, skipSeries, type PlaceId } from './bilangan';

/* ============================================================================
 * Modul 1 — Papan 100 & Meja Ikat Sepuluh (pure logic).
 *
 * 1A Meja Ikat Sepuluh: a table holds `total` objects. Loose objects lie in a
 *    heap (not counted yet) or in the neat "sudah dihitung" rows; every 10
 *    loose objects can be tied into one bundle (ikat puluhan); 10 bundles can
 *    become 1 ratusan at 100. The table never holds more than 100.
 * 1B Papan 100: skip-count series, neighbours and Peek Mode patterns.
 * ========================================================================== */

/* ------------------------------------------------------------- randomness */

/** Small deterministic PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = (seed >>> 0) + 0x6d2b79f5;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(xs: T[], r: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** A place in the heap, in unit coordinates (0…1) of the heap area; r is a −1…1 twist. */
export interface Spot {
  x: number;
  y: number;
  r: number;
}

/**
 * Scatter n objects over a heap area (aspect = w / h) on a jittered grid, so
 * no two objects lie exactly on top of each other. Small heaps gather in the
 * middle of the area instead of being spread thin.
 */
export function scatter(seed: number, n: number, aspect = 1): Spot[] {
  if (n <= 0) return [];
  const r = rng(seed * 7919 + n);
  const cols = Math.max(1, Math.round(Math.sqrt(n * aspect)));
  const rows = Math.max(1, Math.ceil(n / cols));
  const cells = shuffle(
    Array.from({ length: cols * rows }, (_, i) => i),
    r,
  ).slice(0, n);
  const span = Math.min(1, Math.max(0.5, Math.sqrt(n / 100) * 1.05));
  const off = (1 - span) / 2;
  return cells.map((c) => {
    const cx = (c % cols) + 0.5 + (r() - 0.5) * 0.62;
    const cy = Math.floor(c / cols) + 0.5 + (r() - 0.5) * 0.62;
    return { x: off + (cx / cols) * span, y: off + (cy / rows) * span, r: r() * 2 - 1 };
  });
}

/* -------------------------------------------------------------- the table */

export interface Table {
  total: number;
  /** scatter seed of the heap */
  seed: number;
  /** number of spots scattered (heap ids are 0…slots−1) */
  slots: number;
  /** ids of the objects still in the heap (not counted yet) */
  heap: number[];
  /** loose objects already counted (lying in the neat rows) */
  counted: number;
  /** bundles of ten (ikat puluhan) */
  bundles: number;
  /** the 10 bundles have become 1 ratusan */
  hundred: boolean;
}

export const clampTotal = (n: number) => Math.max(1, Math.min(MAX, Math.round(n)));

export function makeTable(total: number, seed: number): Table {
  const t = clampTotal(total);
  return { total: t, seed, slots: t, heap: Array.from({ length: t }, (_, i) => i), counted: 0, bundles: 0, hundred: false };
}

export const looseOf = (t: Table) => t.heap.length + t.counted;
export const valueOf = (t: Table) => t.bundles * 10 + looseOf(t);

/** Heap ids ordered for counting: reading order (top to bottom, left to right). */
export function heapReadingOrder(t: Table, aspect = 1): number[] {
  const sp = scatter(t.seed, t.slots, aspect);
  return [...t.heap].sort((a, b) => {
    const ra = Math.floor(sp[a].y * 8);
    const rb = Math.floor(sp[b].y * 8);
    return ra - rb || sp[a].x - sp[b].x;
  });
}

export function canIkat(t: Table): boolean {
  return !t.hundred && t.bundles < 10 && looseOf(t) >= 10;
}

/** A full row of counted objects (row r holds counted indices 10r … 10r+9). */
export const fullRows = (t: Table) => Math.floor(t.counted / 10);

export interface IkatResult {
  next: Table;
  /** counted indices taken (before the change) */
  fromCounted: number[];
  /** heap ids taken */
  fromHeap: number[];
  /** slot of the new bundle */
  slot: number;
}

/**
 * Ikat 10!: tie ten loose objects into one bundle. Takes a full counted row
 * (the given one, else the first), else all counted objects plus the heap
 * objects nearest to the mat (largest x).
 */
export function ikat(t: Table, row?: number, aspect = 1): IkatResult | null {
  if (!canIkat(t)) return null;
  let fromCounted: number[];
  let fromHeap: number[] = [];
  const rows = fullRows(t);
  if (rows > 0) {
    const r = row !== undefined && row >= 0 && row < rows ? row : 0;
    fromCounted = Array.from({ length: 10 }, (_, i) => r * 10 + i);
  } else {
    fromCounted = Array.from({ length: t.counted }, (_, i) => i);
    const sp = scatter(t.seed, t.slots, aspect);
    fromHeap = [...t.heap].sort((a, b) => sp[b].x - sp[a].x).slice(0, 10 - t.counted);
  }
  const heap = t.heap.filter((id) => !fromHeap.includes(id));
  const next: Table = { ...t, heap, counted: t.counted - fromCounted.length, bundles: t.bundles + 1 };
  return { next, fromCounted, fromHeap, slot: t.bundles };
}

/** Lepas Ikatan: the last bundle becomes 10 counted objects again (put at the front of the rows); 1 ratusan becomes 10 bundles. */
export function lepas(t: Table): { next: Table; kind: 'bundle' | 'hundred'; slot: number } | null {
  if (t.hundred) return { next: { ...t, hundred: false }, kind: 'hundred', slot: 9 };
  if (t.bundles <= 0) return null;
  return { next: { ...t, bundles: t.bundles - 1, counted: t.counted + 10 }, kind: 'bundle', slot: t.bundles - 1 };
}

export const canRatus = (t: Table) => !t.hundred && t.bundles === 10;

export function ratus(t: Table): Table | null {
  return canRatus(t) ? { ...t, hundred: true } : null;
}

/** Count one heap object (it moves to the next place in the rows). */
export function hitung(t: Table, id: number): Table | null {
  if (!t.heap.includes(id)) return null;
  return { ...t, heap: t.heap.filter((h) => h !== id), counted: t.counted + 1 };
}

/**
 * Add (k > 0) or take away (k < 0) objects. Added objects are scattered on
 * the heap (a fresh scatter, so it stays tidy); taken ones leave the heap
 * first, then the counted rows, then bundles are untied. Never above 100 or
 * below 1: `limit` says the request was cut.
 */
export function addObjects(t: Table, k: number, seed: number): { next: Table; limit: boolean } {
  const want = t.total + k;
  const target = clampTotal(want);
  const limit = want > MAX;
  if (target === t.total) return { next: t, limit };
  if (target > t.total) {
    const heapN = t.heap.length + (target - t.total);
    return { next: { ...t, total: target, seed, slots: heapN, heap: Array.from({ length: heapN }, (_, i) => i) }, limit };
  }
  let take = t.total - target;
  let { heap, counted, bundles, hundred } = t;
  const fromHeap = Math.min(take, heap.length);
  heap = heap.slice(0, heap.length - fromHeap);
  take -= fromHeap;
  while (take > 0) {
    if (counted === 0) {
      if (hundred) hundred = false;
      bundles -= 1;
      counted += 10;
    }
    const c = Math.min(take, counted);
    counted -= c;
    take -= c;
  }
  return { next: { ...t, total: target, heap, counted, bundles, hundred }, limit };
}

/* -------------------------------------------------------------- counting */

export type CountTarget = { k: 'b'; i: number } | { k: 'r' } | { k: 'c'; i: number } | { k: 'h'; id: number };
export interface CountStep {
  value: number;
  target: CountTarget;
  /** a step of ten */
  ten: boolean;
}
export type CountMode = 'satu' | 'puluhan';

/**
 * The counting sequence for the table:
 *   satu-satu  every object one by one (inside a bundle too): 43 steps for 43;
 *   puluhan    each bundle is one step of ten, then the loose ones: 10, 20, 30, 40, 41, 42, 43.
 */
export function countSteps(t: Table, mode: CountMode, heapOrder: number[] = t.heap): CountStep[] {
  const out: CountStep[] = [];
  let v = 0;
  const groups: CountTarget[] = t.hundred ? Array.from({ length: 10 }, () => ({ k: 'r' }) as CountTarget) : Array.from({ length: t.bundles }, (_, i) => ({ k: 'b', i }) as CountTarget);
  for (const g of groups) {
    if (mode === 'puluhan') {
      v += 10;
      out.push({ value: v, target: g, ten: true });
    } else {
      for (let j = 0; j < 10; j++) out.push({ value: ++v, target: g, ten: false });
    }
  }
  for (let i = 0; i < t.counted; i++) out.push({ value: ++v, target: { k: 'c', i }, ten: false });
  for (const id of heapOrder) out.push({ value: ++v, target: { k: 'h', id }, ten: false });
  return out;
}

/** "4 ikat + 3 satuan = 43" parts. */
export function ikatSummary(t: Table) {
  const loose = looseOf(t);
  return {
    bundles: t.bundles,
    loose,
    total: valueOf(t),
    hundred: t.hundred,
    /** loose ≥ 10: it can still be tied */
    canTieMore: !t.hundred && loose >= 10,
    stepsSatu: valueOf(t),
    stepsPuluhan: (t.hundred ? 10 : t.bundles) + loose,
  };
}

/* ---------------------------------------------------------- hundred chart */

export type SkipStep = 1 | 2 | 5 | 10;
export const SKIPS: SkipStep[] = [1, 2, 5, 10];

/** Colour of a skip pattern (never a place-value colour). */
export const SKIP_COLOR: Record<SkipStep, { fill: string; ink: string; tint: string }> = {
  1: { fill: '#38bdf8', ink: '#0369a1', tint: '#e0f2fe' },
  2: { fill: '#f472b6', ink: '#be185d', tint: '#fce7f3' },
  5: { fill: '#facc15', ink: '#a16207', tint: '#fef9c3' },
  10: { fill: '#2dd4bf', ink: '#0f766e', tint: '#ccfbf1' },
};

/** The series lit on the chart: +step from `start` (default the step itself: 2, 4, 6 …). */
export function hopSeries(step: SkipStep, start?: number | null): number[] {
  const s = start && start >= 1 && start <= 100 ? start : step;
  return skipSeries(step, s);
}

/** Digits of a chart number tagged by place (100: violet 1, green 0, orange 0). */
export function digitPlaces(n: number): Array<{ d: string; place: PlaceId }> {
  const s = String(n);
  const places: PlaceId[] = s.length === 3 ? ['ratusan', 'puluhan', 'satuan'] : s.length === 2 ? ['puluhan', 'satuan'] : ['satuan'];
  return s.split('').map((d, i) => ({ d, place: places[i] }));
}

export type PeekPattern = 'acak' | 'baris' | 'kolom' | 'tetangga';
export const PEEK_LABEL: Record<PeekPattern, string> = { acak: 'Acak', baris: 'Satu Baris', kolom: 'Satu Kolom', tetangga: 'Tetangga' };

/** Numbers hidden under paper flaps for a Peek pattern. */
export function peekCells(p: PeekPattern, seed: number, sel: number | null = null): number[] {
  const r = rng(seed * 31 + p.length);
  if (p === 'acak') {
    return shuffle(
      Array.from({ length: 100 }, (_, i) => i + 1),
      r,
    )
      .slice(0, 24)
      .sort((a, b) => a - b);
  }
  if (p === 'baris') {
    const row = sel ? chartCell(sel).row : Math.floor(r() * 10);
    return Array.from({ length: 10 }, (_, i) => row * 10 + i + 1);
  }
  if (p === 'kolom') {
    const col = sel ? chartCell(sel).col : Math.floor(r() * 10);
    return Array.from({ length: 10 }, (_, i) => i * 10 + col + 1);
  }
  // tetangga: the 4 neighbours of the chosen number (or of a random inner number)
  let c = sel;
  if (!c || Object.values(neighbours(c)).some((v) => v === null)) {
    const row = 1 + Math.floor(r() * 8);
    const col = 1 + Math.floor(r() * 8);
    c = row * 10 + col + 1;
  }
  const nb = neighbours(c);
  return [nb.atas, nb.kiri, nb.kanan, nb.bawah].filter((v): v is number => v !== null).sort((a, b) => a - b);
}

/** Centre number of a tetangga pattern (the one left visible). */
export function peekCentre(hidden: number[]): number | null {
  if (hidden.length !== 4) return null;
  const [a, , , d] = hidden;
  return (a + d) / 2 === a + 10 ? a + 10 : null;
}
