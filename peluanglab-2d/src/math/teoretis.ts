import { roll, type DeviceCfg, type Outcome } from './devices';
import { fmtNum, simplify } from './fraction';
import type { Rng } from './random';

/* ============================================================================
 * Modul 2 — Peluang Teoretis & Frekuensi Harapan (pure math).
 *   2A: compare P(A) and P(B) on the same sample space (verdict + ratio).
 *   2B: expected frequency F_h(A) = P(A) × n and an n-trial simulation.
 * ========================================================================== */

export type Verdict = 'A' | 'B' | 'sama';

export interface Comparison {
  pA: number;
  pB: number;
  verdict: Verdict;
  /** P(larger) / P(smaller) as a simplified fraction, null when a side is 0 */
  ratio: [number, number] | null;
  /** ratio as a number (≥ 1), null when a side is 0 */
  ratioValue: number | null;
}

/** Compare two events of the same sample space by their counts n(A), n(B) of n(S). */
export function compareEvents(nA: number, nB: number, nS: number): Comparison {
  const pA = nS > 0 ? nA / nS : 0;
  const pB = nS > 0 ? nB / nS : 0;
  const verdict: Verdict = nA === nB ? 'sama' : nA > nB ? 'A' : 'B';
  const hi = Math.max(nA, nB);
  const lo = Math.min(nA, nB);
  if (lo <= 0) return { pA, pB, verdict, ratio: null, ratioValue: null };
  const ratio = simplify(hi, lo);
  return { pA, pB, verdict, ratio, ratioValue: hi / lo };
}

/** "6", "1,5", "kira-kira 2,33" style text of a ratio (Indonesian comma). */
export function ratioText(c: Comparison): string | null {
  if (!c.ratio || c.ratioValue === null) return null;
  const [a, b] = c.ratio;
  if (b === 1) return String(a);
  return fmtNum(c.ratioValue, 2);
}

/** Whether a ratio must be read with "kira-kira" (it was rounded). */
export function ratioIsRounded(c: Comparison): boolean {
  if (c.ratioValue === null) return false;
  return Math.abs(c.ratioValue * 100 - Math.round(c.ratioValue * 100)) > 1e-9;
}

export interface Expected {
  /** exact F_h as a simplified fraction [num, den] */
  frac: [number, number];
  value: number;
  isInteger: boolean;
  /** nearest whole number of times ("≈ … kali") */
  rounded: number;
}

/** F_h(A) = P(A) × n with P(A) = n(A) / n(S), exact. */
export function expectedFrequency(nA: number, nS: number, n: number): Expected {
  if (nS <= 0) return { frac: [0, 1], value: 0, isInteger: true, rounded: 0 };
  const frac = simplify(nA * n, nS);
  const value = (nA * n) / nS;
  return { frac, value, isInteger: frac[1] === 1, rounded: Math.round(value) };
}

export interface SimResult {
  n: number;
  /** every outcome, in order */
  outcomes: Outcome[];
  /** cumulative number of hits after trial i+1 */
  cumHits: Int32Array;
  /** total f(A) */
  hits: number;
  /** f per outcome id */
  counts: Record<string, number>;
}

/** Run n independent trials of the device with `rng`; `test` decides event A. */
export function simulate(cfg: DeviceCfg, n: number, rng: Rng, test: (o: Outcome) => boolean): SimResult {
  const N = Math.max(0, Math.floor(n));
  const outcomes: Outcome[] = new Array(N);
  const cumHits = new Int32Array(N);
  const counts: Record<string, number> = {};
  let hits = 0;
  for (let i = 0; i < N; i++) {
    const o = roll(cfg, rng);
    outcomes[i] = o;
    counts[o.id] = (counts[o.id] ?? 0) + 1;
    if (test(o)) hits++;
    cumHits[i] = hits;
  }
  return { n: N, outcomes, cumHits, hits, counts };
}

/** Hits among the first k trials of a run (k clamped to [0, n]). */
export function hitsAt(r: Pick<SimResult, 'cumHits' | 'n'>, k: number): number {
  const kk = Math.max(0, Math.min(r.n, Math.floor(k)));
  return kk === 0 ? 0 : r.cumHits[kk - 1];
}

export const N_MIN = 12;
export const N_MAX = 1200;
export const N_STEP = 12;
export const N_QUICK = [12, 60, 120, 600, 1200];

/** Clamp a typed number of trials to a whole number in [12, 1200]. */
export function clampN(n: number): number {
  if (!Number.isFinite(n)) return N_MIN;
  return Math.max(N_MIN, Math.min(N_MAX, Math.round(n)));
}

/**
 * Grid for n dots in a w × h box: the largest square cell such that all n
 * dots fit row by row.
 */
export function dotGrid(n: number, w: number, h: number): { cols: number; rows: number; cell: number } {
  if (n <= 0) return { cols: 1, rows: 1, cell: Math.min(w, h) };
  let best = { cols: n, rows: 1, cell: Math.min(w / n, h) };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const cell = Math.min(w / cols, h / rows);
    if (cell > best.cell) best = { cols, rows, cell };
  }
  return best;
}
