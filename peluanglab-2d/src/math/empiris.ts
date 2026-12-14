import { COLORS, type SpinnerSector } from './devices';
import { pickWeighted, type Rng } from './random';

/* ============================================================================
 * Modul 3 — asymmetric ("empiris") experiments whose true probability is not
 * known to the students: a thumbtack (paku payung), a bottle cap (tutup botol)
 * and a spinner with unequal sector angles (roda putar tak sama). The hidden
 * values are drawn once per session around plausible real-world values.
 * ========================================================================== */

export type EmpiricalKind = 'paku' | 'tutup' | 'roda';

export interface HiddenParams {
  /** P(paku payung jatuh telentang — ujung runcing ke atas) */
  paku: number;
  /** P(tutup botol jatuh telentang — sisi terbuka ke atas) */
  tutup: number;
  /** sector angles of the unequal spinner, in degrees (sum 360) */
  roda: number[];
}

/** Sectors of the unequal spinner (colour + number), same order as `HiddenParams.roda`. */
export const RODA_SECTORS: SpinnerSector[] = [
  { color: 'merah', num: 1 },
  { color: 'biru', num: 2 },
  { color: 'kuning', num: 3 },
  { color: 'hijau', num: 4 },
];

/** Typical values the hidden ones are drawn around. */
export const HIDDEN_BASE = { paku: 0.62, tutup: 0.35, roda: [150, 105, 65, 40] };

const round = (x: number, d: number) => Math.round(x * 10 ** d) / 10 ** d;

/**
 * Hidden parameters for one session: thumbtack 0,58–0,66, bottle cap 0,31–0,39
 * (two decimals), spinner angles = base ± 10° in 5° steps, summing to 360°.
 */
export function randomHidden(rng: Rng): HiddenParams {
  const paku = round(0.58 + rng() * 0.08, 2);
  const tutup = round(0.31 + rng() * 0.08, 2);
  const roda = HIDDEN_BASE.roda.slice(0, 3).map((a) => a + 5 * (Math.floor(rng() * 5) - 2));
  roda.push(360 - roda.reduce((s, a) => s + a, 0));
  return { paku, tutup, roda };
}

/** True when a persisted object still looks like valid hidden params. */
export function validHidden(h: unknown): h is HiddenParams {
  if (!h || typeof h !== 'object') return false;
  const o = h as HiddenParams;
  return (
    typeof o.paku === 'number' &&
    o.paku > 0 &&
    o.paku < 1 &&
    typeof o.tutup === 'number' &&
    o.tutup > 0 &&
    o.tutup < 1 &&
    Array.isArray(o.roda) &&
    o.roda.length === RODA_SECTORS.length &&
    o.roda.every((a) => typeof a === 'number' && a > 0) &&
    Math.abs(o.roda.reduce((s, a) => s + a, 0) - 360) < 1e-6
  );
}

export interface EmpiricalInfo {
  title: string;
  /** category labels (row order); index 0 is the default target */
  cats: string[];
  /** longer description of each category */
  catHint: string[];
  verb: string;
}

export const EMPIRICAL_INFO: Record<EmpiricalKind, EmpiricalInfo> = {
  paku: {
    title: 'Paku Payung',
    cats: ['Telentang', 'Miring'],
    catHint: ['ujung runcing menghadap ke atas', 'tergeletak miring, ujung menyentuh meja'],
    verb: 'Lempar',
  },
  tutup: {
    title: 'Tutup Botol',
    cats: ['Telentang', 'Telungkup'],
    catHint: ['sisi terbuka menghadap ke atas', 'sisi atas (logo) menghadap ke atas'],
    verb: 'Lempar',
  },
  roda: {
    title: 'Roda Putar Tak Sama',
    cats: RODA_SECTORS.map((s) => `${COLORS[s.color].label} (${s.num})`),
    catHint: RODA_SECTORS.map(() => 'juring dengan sudut berbeda'),
    verb: 'Putar',
  },
};

/** True probabilities of every category. */
export function trueProbs(kind: EmpiricalKind, h: HiddenParams): number[] {
  if (kind === 'paku') return [h.paku, 1 - h.paku];
  if (kind === 'tutup') return [h.tutup, 1 - h.tutup];
  return h.roda.map((a) => a / 360);
}

/** One trial: index of the category that occurs. */
export function empiricalTrial(kind: EmpiricalKind, h: HiddenParams, rng: Rng): number {
  if (kind === 'roda') return pickWeighted(rng, h.roda);
  const p = kind === 'paku' ? h.paku : h.tutup;
  return rng() < p ? 0 : 1;
}
