import { buildEvent, roll, sampleSpace, type DeviceCfg, type EventSpec, type Outcome } from './devices';
import { fmtFixed, fmtNum } from './fraction';
import type { Rng } from './random';

/* ============================================================================
 * Modul 3 — Frekuensi Relatif & Hukum Bilangan Besar: the trial log (counts
 * per category, hits of the target event A, a bounded convergence series),
 * tally marks (turus), chart axes and the observation caption.
 * ========================================================================== */

/** [n, f(A) after n trials] */
export type SeriesPoint = [number, number];

export interface TrialLog {
  /** frequency f of every category (sample point / pose / sector) */
  counts: number[];
  /** total trials n */
  n: number;
  /** f(A): trials in which the target event A occurred */
  hits: number;
  /** downsampled convergence series of A (dense for the first DENSE_N trials) */
  series: SeriesPoint[];
  /** current spacing of series points beyond DENSE_N */
  stride: number;
  /** most recent category indices (newest last) */
  recent: number[];
}

/** Every trial up to this n is kept in the series. */
export const DENSE_N = 100;
/** Hard cap on stored series points (thinned by doubling the stride). */
export const MAX_POINTS = 600;
export const RECENT_N = 12;

export function emptyLog(k: number): TrialLog {
  return { counts: Array.from({ length: k }, () => 0), n: 0, hits: 0, series: [], stride: 1, recent: [] };
}

/**
 * Record trials (category indices + whether A occurred) into a NEW log.
 * Arrays are copied once and then mutated, so a +500 batch is cheap.
 */
export function recordTrials(log: TrialLog, cats: readonly number[], hits: readonly boolean[]): TrialLog {
  const counts = log.counts.slice();
  let series = log.series.slice();
  let { n, hits: h, stride } = log;
  for (let i = 0; i < cats.length; i++) {
    const c = cats[i];
    if (c >= 0 && c < counts.length) counts[c]++;
    n++;
    if (hits[i]) h++;
    if (n <= DENSE_N || n % stride === 0) series.push([n, h]);
    if (series.length > MAX_POINTS) {
      stride *= 2;
      series = series.filter(([k]) => k <= DENSE_N || k % stride === 0);
    }
  }
  const recent = [...log.recent, ...cats.slice(-RECENT_N)].slice(-RECENT_N);
  return { counts, n, hits: h, series, stride, recent };
}

/** Series to plot: the stored points plus the current state. */
export function plotSeries(log: TrialLog): SeriesPoint[] {
  const s = log.series;
  if (log.n > 0 && (s.length === 0 || s[s.length - 1][0] !== log.n)) return [...s, [log.n, log.hits]];
  return s;
}

/** Check a persisted log against the expected number of categories. */
export function validLog(l: unknown, k: number): l is TrialLog {
  if (!l || typeof l !== 'object') return false;
  const o = l as TrialLog;
  return (
    Array.isArray(o.counts) &&
    o.counts.length === k &&
    typeof o.n === 'number' &&
    typeof o.hits === 'number' &&
    Array.isArray(o.series) &&
    typeof o.stride === 'number' &&
    Array.isArray(o.recent) &&
    o.counts.reduce((a, b) => a + b, 0) === o.n
  );
}

/* ------------------------------------------------------ symmetric trials --- */

/** Identity of a symmetric setup + event; a different signature invalidates the log. */
export function symSignature(cfg: DeviceCfg, spec: EventSpec): string {
  return JSON.stringify({ k: cfg.kind, c: cfg[cfg.kind], a: spec });
}

export interface SymBatch {
  cats: number[];
  hits: boolean[];
  last: Outcome | null;
}

/** k fair trials of the device, as indices into sampleSpace(cfg). */
export function symmetricTrials(cfg: DeviceCfg, spec: EventSpec, k: number, rng: Rng): SymBatch {
  const S = sampleSpace(cfg);
  const idx = new Map(S.map((o, i) => [o.id, i]));
  const ev = buildEvent(cfg, spec);
  const cats: number[] = [];
  const hits: boolean[] = [];
  let last: Outcome | null = null;
  for (let i = 0; i < k; i++) {
    const o = roll(cfg, rng);
    cats.push(idx.get(o.id) ?? -1);
    hits.push(ev.test(o));
    last = o;
  }
  return { cats, hits, last };
}

/* ---------------------------------------------------------------- turus --- */

export interface TallyLayout {
  /** strokes of each drawn group (5 = four bars + the diagonal) */
  groups: number[];
  /** tallies not drawn (shown as "+…") */
  overflow: number;
}

/** Tally marks for f, drawing at most `maxGroups` groups of five. */
export function tallyLayout(f: number, maxGroups: number): TallyLayout {
  const f0 = Math.max(0, Math.floor(f));
  const cap = Math.max(0, maxGroups) * 5;
  const drawn = Math.min(f0, cap);
  const groups: number[] = [];
  for (let left = drawn; left > 0; left -= 5) groups.push(Math.min(5, left));
  return { groups, overflow: f0 - drawn };
}

/* ----------------------------------------------------------------- axes --- */

const NICE = [1, 2, 5];

/** Smallest of 10, 20, 50, 100, 200, 500, … that is ≥ n. */
export function niceMax(n: number): number {
  for (let e = 1; e < 15; e++)
    for (const k of NICE) {
      const v = k * 10 ** e;
      if (v >= n) return v;
    }
  return 1e15;
}

/** Linear x ticks from 0 to max (5 intervals for 10/50/…, 4 for 20/200/…). */
export function linearTicks(max: number): number[] {
  const lead = max / 10 ** Math.floor(Math.log10(max));
  const parts = lead === 2 ? 4 : 5;
  return Array.from({ length: parts + 1 }, (_, i) => (max * i) / parts);
}

/** Upper end of a log axis from 1: the nice maximum (10, 20, 50, 100, …) ≥ n. */
export function logMax(n: number): number {
  return niceMax(n);
}

/** Log-axis ticks: decades (and the maximum itself) as major, 2·10ᵏ and 5·10ᵏ as minor. */
export function logTicks(max: number): { major: number[]; minor: number[] } {
  const major: number[] = [];
  const minor: number[] = [];
  for (let d = 1; d <= max; d *= 10) {
    major.push(d);
    for (const k of [2, 5]) if (k * d < max) minor.push(k * d);
  }
  if (major[major.length - 1] !== max) major.push(max);
  return { major, minor };
}

/* ---------------------------------------------------------- observations --- */

/**
 * Smallest n from which every later point of the series stays within
 * `tol` of `p` (null if the last point is outside the band or no data).
 */
export function stableFrom(series: readonly SeriesPoint[], p: number, tol = 0.05): number | null {
  let from: number | null = null;
  for (let i = series.length - 1; i >= 0; i--) {
    const [n, h] = series[i];
    if (Math.abs(h / n - p) <= tol + 1e-12) from = n;
    else break;
  }
  return from;
}

/** Range of f_r over the points with n in [a, b]. */
export function frRange(series: readonly SeriesPoint[], a: number, b: number): [number, number] | null {
  let lo = Infinity;
  let hi = -Infinity;
  for (const [n, h] of series) {
    if (n < a || n > b) continue;
    const r = h / n;
    if (r < lo) lo = r;
    if (r > hi) hi = r;
  }
  return lo === Infinity ? null : [lo, hi];
}

const d3 = (x: number) => fmtFixed(x, 3);
const d4 = (x: number) => fmtFixed(x, 4);
const nn = (n: number) => fmtNum(n, 0);

/**
 * Observation sentences for the caption. `p` = theoretical / revealed P(A)
 * (null while hidden); `name` = short name of A, e.g. "A" or "telentang".
 */
export function observation(series: readonly SeriesPoint[], n: number, hits: number, p: number | null, name = 'A'): string[] {
  if (n === 0) return ['Belum ada percobaan. Tekan “Lempar 1×” atau “Batch” untuk mulai mencatat hasil.'];
  const fr = hits / n;
  const out: string[] = [];
  if (n < 20) {
    out.push(`Baru ${nn(n)} percobaan: f(${name}) = ${hits}, sehingga fᵣ = ${hits}/${n} ≈ ${d3(fr)}.`);
    out.push('Pada percobaan awal fᵣ masih mudah naik-turun tajam — setiap hasil baru menggeser nilainya cukup jauh.');
    if (p !== null) out.push(`Bandingkan dengan peluang teoretis P(${name}) = ${d4(p)}.`);
    else out.push('Tambah percobaan untuk melihat ke mana fᵣ akan menetap.');
    return out;
  }
  const early = frRange(series, 1, 20);
  if (early) {
    if (early[1] - early[0] >= 0.1) out.push(`Pada 20 percobaan awal fᵣ naik-turun tajam, antara ${d3(early[0])} dan ${d3(early[1])}.`);
    else if (early[1] === 0) out.push(`Pada 20 percobaan awal ${name} belum muncul sama sekali (fᵣ = 0) — sedikit percobaan bisa menyesatkan.`);
    else out.push(`Pada 20 percobaan awal fᵣ berada antara ${d3(early[0])} dan ${d3(early[1])}.`);
  }
  if (p !== null) {
    const diff = Math.abs(fr - p);
    out.push(
      `Setelah ${nn(n)} percobaan fᵣ ≈ ${d3(fr)}, ${diff <= 0.01 ? 'sangat dekat' : diff <= 0.05 ? 'dekat' : 'masih cukup jauh'} dengan P(${name}) = ${d4(p)} (selisih ${d3(diff)}).`,
    );
    const st = stableFrom(series, p, 0.05);
    if (st !== null && n >= 50 && st < n) out.push(`Sejak sekitar n = ${nn(st)}, grafik fᵣ selalu berada di pita ±0,05 di sekitar P(${name}) — mulai stabil.`);
    else if (n < 200) out.push('Tambah percobaan hingga ratusan/ribuan kali: fᵣ akan bergerak makin stabil mendekati P.');
  } else {
    out.push(`Setelah ${nn(n)} percobaan fᵣ ≈ ${d3(fr)}. Nilai ini adalah perkiraan peluang empiris P(${name}) ≈ ${fmtFixed(fr, 2)}.`);
    if (n >= 100) {
      const late = frRange(series, Math.ceil(n / 2), n);
      if (late) out.push(`Pada separuh percobaan terakhir fᵣ hanya bergeser antara ${d3(late[0])} dan ${d3(late[1])} — makin banyak percobaan, makin stabil.`);
    } else out.push('Peluang sebenarnya tidak diketahui; perbanyak percobaan agar perkiraannya makin dapat dipercaya.');
  }
  return out;
}

/** Greedy word wrap by character count (for SVG text). */
export function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= maxChars) cur += ' ' + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}
