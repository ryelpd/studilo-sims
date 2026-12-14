/* ============================================================================
 * Modul 4 — pure math for probabilities from statistical data: totals of
 * one-way frequency tables and two-way tables, events on a two-way table
 * ("dan" = irisan, "atau" = gabungan), P(A) = n(A)/n(S), expected frequency
 * F_h = P(A) × n, estimates for a stock, and the token population used by the
 * random sampler (waffle grid).
 * ========================================================================== */

import { pickWeighted, randInt, type Rng } from './random';

export type JoinMode = 'dan' | 'atau';

/** Largest frequency the editor accepts. */
export const MAX_FREQ = 9999;

/** Frequencies are whole numbers ≥ 0 (anything else is rounded / clamped). */
export function sanitizeFreq(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.min(MAX_FREQ, Math.max(0, Math.round(v)));
}

export const sum = (xs: readonly number[]) => xs.reduce((s, x) => s + x, 0);

/** Count of the selected categories (indices) of a one-way table. */
export function countOneWay(freq: readonly number[], selected: readonly number[]): number {
  const set = new Set(selected);
  return freq.reduce((s, f, i) => (set.has(i) ? s + f : s), 0);
}

export interface TwoWayTotals {
  rowTot: number[];
  colTot: number[];
  total: number;
}

export function twoWayTotals(cells: readonly (readonly number[])[]): TwoWayTotals {
  const nCols = cells.reduce((m, r) => Math.max(m, r.length), 0);
  const rowTot = cells.map((r) => sum(r));
  const colTot = Array.from({ length: nCols }, (_, j) => cells.reduce((s, r) => s + (r[j] ?? 0), 0));
  return { rowTot, colTot, total: sum(rowTot) };
}

/**
 * Which cells of a two-way table belong to event A.
 *  - only rows picked → whole rows (rows among themselves are joined by "atau")
 *  - only columns picked → whole columns
 *  - rows and columns, mode "dan" → the crossing cells (irisan)
 *  - rows and columns, mode "atau" → every cell in a picked row or column (gabungan)
 */
export function twoWayMask(nRows: number, nCols: number, rows: readonly number[], cols: readonly number[], mode: JoinMode): boolean[][] {
  const R = new Set(rows);
  const C = new Set(cols);
  return Array.from({ length: nRows }, (_, i) =>
    Array.from({ length: nCols }, (_, j) => {
      const inR = R.has(i);
      const inC = C.has(j);
      if (R.size === 0 && C.size === 0) return false;
      if (C.size === 0) return inR;
      if (R.size === 0) return inC;
      return mode === 'dan' ? inR && inC : inR || inC;
    }),
  );
}

export function countMask(cells: readonly (readonly number[])[], mask: readonly (readonly boolean[])[]): number {
  let n = 0;
  cells.forEach((r, i) => r.forEach((v, j) => (mask[i]?.[j] ? (n += v) : 0)));
  return n;
}

export interface TwoWayParts {
  /** n(R): people in the picked rows */
  nR: number;
  /** n(C): people in the picked columns */
  nC: number;
  /** n(R ∩ C) */
  nRC: number;
  /** n(R ∪ C) = n(R) + n(C) − n(R ∩ C) */
  nUnion: number;
}

/** Inclusion–exclusion parts for the "atau" explanation. */
export function twoWayParts(cells: readonly (readonly number[])[], rows: readonly number[], cols: readonly number[]): TwoWayParts {
  const nRows = cells.length;
  const nCols = cells.reduce((m, r) => Math.max(m, r.length), 0);
  const nR = countMask(cells, twoWayMask(nRows, nCols, rows, [], 'dan'));
  const nC = countMask(cells, twoWayMask(nRows, nCols, [], cols, 'dan'));
  const nRC = rows.length && cols.length ? countMask(cells, twoWayMask(nRows, nCols, rows, cols, 'dan')) : 0;
  return { nR, nC, nRC, nUnion: nR + nC - nRC };
}

/** P(A) = n(A) / n(S) (0 when the population is empty). */
export const prob = (nA: number, nS: number) => (nS > 0 ? nA / nS : 0);

/** Expected frequency F_h = P(A) × n. */
export const expectedFreq = (nA: number, nS: number, n: number) => prob(nA, nS) * n;

/** Estimated count in a stock of N given a sample: P(A) × N. */
export const estimateCount = (nA: number, nS: number, N: number) => prob(nA, nS) * N;

/** Best square grid for n tokens inside w × h: the largest cell size. */
export function gridFit(n: number, w: number, h: number): { cols: number; rows: number; size: number } {
  if (n <= 0) return { cols: 1, rows: 1, size: Math.min(w, h) };
  let best = { cols: 1, rows: n, size: 0 };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const size = Math.min(w / cols, h / rows);
    if (size > best.size) best = { cols, rows, size };
  }
  return best;
}

/**
 * Split at most `maxTokens` tokens among the groups in proportion to `freq`
 * (largest remainder). Every non-empty group keeps at least one token when it
 * fits. `per` is how many individuals one token stands for.
 */
export function allocateTokens(freq: readonly number[], maxTokens: number): { per: number; counts: number[] } {
  const total = sum(freq);
  if (total <= maxTokens) return { per: 1, counts: freq.map((f) => Math.max(0, f)) };
  const per = Math.ceil(total / maxTokens);
  const target = Math.round(total / per);
  const raw = freq.map((f) => f / per);
  const counts = raw.map((r) => Math.floor(r));
  let left = target - sum(counts);
  const order = raw.map((r, i) => ({ i, rem: r - Math.floor(r) })).sort((a, b) => b.rem - a.rem || a.i - b.i);
  for (const { i } of order) {
    if (left <= 0) break;
    counts[i]++;
    left--;
  }
  // give tiny groups one token by borrowing from the largest
  freq.forEach((f, i) => {
    if (f > 0 && counts[i] === 0) {
      const big = counts.indexOf(Math.max(...counts));
      if (counts[big] > 1) {
        counts[big]--;
        counts[i] = 1;
      }
    }
  });
  return { per, counts };
}

/** Token population: one unit key per token, grouped in order (a waffle chart). */
export function buildTokens(units: ReadonlyArray<{ key: string; n: number }>, maxTokens: number): { per: number; keys: string[] } {
  const { per, counts } = allocateTokens(
    units.map((u) => u.n),
    maxTokens,
  );
  const keys: string[] = [];
  units.forEach((u, i) => {
    for (let k = 0; k < counts[i]; k++) keys.push(u.key);
  });
  return { per, keys };
}

/**
 * One random draw (with replacement) from the population: the unit is chosen
 * with probability n(unit)/n(S); then one of that unit's tokens is picked for
 * the animation. Returns null when the population is empty.
 */
export function drawOne(rng: Rng, units: ReadonlyArray<{ key: string; n: number }>, tokenKeys: readonly string[]): { unit: string; token: number } | null {
  const i = pickWeighted(
    rng,
    units.map((u) => u.n),
  );
  if (i < 0) return null;
  const unit = units[i].key;
  const idx: number[] = [];
  tokenKeys.forEach((k, t) => k === unit && idx.push(t));
  return { unit, token: idx.length ? idx[randInt(rng, idx.length)] : -1 };
}

/** Tally of drawn unit keys. */
export function tally(draws: readonly string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const d of draws) out[d] = (out[d] ?? 0) + 1;
  return out;
}

/** A "nice" axis maximum ≥ v with a tick step (1, 2, 5 × 10^k). */
export function niceAxis(v: number, ticks = 5): { max: number; step: number } {
  if (v <= 0) return { max: ticks, step: 1 };
  const raw = v / ticks;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const f = raw / mag;
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * mag;
  const s = Math.max(1, step);
  return { max: Math.ceil(v / s) * s, step: s };
}
