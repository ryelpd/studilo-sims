/* ============================================================================
 * Probability values in the three classroom formats (Pecahan / Desimal /
 * Persen) with Indonesian number formatting (decimal comma).
 * ========================================================================== */

export type ProbFormat = 'pecahan' | 'desimal' | 'persen';

export const gcd = (a: number, b: number): number => {
  a = Math.abs(Math.round(a));
  b = Math.abs(Math.round(b));
  while (b) [a, b] = [b, a % b];
  return a || 1;
};

/** Simplest form of n/d (d > 0). 0/d → 0/1. */
export function simplify(n: number, d: number): [number, number] {
  if (d === 0) return [0, 1];
  if (n === 0) return [0, 1];
  const g = gcd(n, d);
  return [n / g, d / g];
}

/** Indonesian number: 1234.5 → "1.234,5" (at most `dec` decimals, trailing zeros trimmed). */
export function fmtNum(x: number, dec = 2): string {
  if (!Number.isFinite(x)) return '–';
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: dec, minimumFractionDigits: 0 }).format(Number(x.toFixed(dec)));
}

/** Fixed decimals with a comma: 0.16667 → "0,1667". */
export const fmtFixed = (x: number, dec: number) => (Number.isFinite(x) ? x.toFixed(dec).replace('.', ',') : '–');

/** Plain text of n/d in a format, e.g. "1/6", "0,1667", "16,67%". */
export function probText(n: number, d: number, fmt: ProbFormat): string {
  if (d <= 0) return '–';
  const v = n / d;
  if (fmt === 'pecahan') {
    const [a, b] = simplify(n, d);
    return b === 1 ? String(a) : `${a}/${b}`;
  }
  if (fmt === 'desimal') return fmtNum(v, 4);
  return `${fmtNum(v * 100, 2)}%`;
}

/**
 * LaTeX of n/d. In 'pecahan' the unsimplified fraction is shown first when it
 * reduces, e.g. \frac{6}{36} = \frac{1}{6}.
 */
export function probTex(n: number, d: number, fmt: ProbFormat, showRaw = true): string {
  if (d <= 0) return '\\text{–}';
  const v = n / d;
  if (fmt === 'pecahan') {
    const [a, b] = simplify(n, d);
    const simple = b === 1 ? String(a) : `\\tfrac{${a}}{${b}}`;
    if (!showRaw || (a === n && b === d)) return simple;
    return `\\tfrac{${n}}{${d}} = ${simple}`;
  }
  if (fmt === 'desimal') return fmtNum(v, 4).replace(',', '{,}');
  return `${fmtNum(v * 100, 2).replace(',', '{,}')}\\%`;
}

/** All three formats at once, for comparison panels. */
export function probAll(n: number, d: number) {
  return { pecahan: probText(n, d, 'pecahan'), desimal: probText(n, d, 'desimal'), persen: probText(n, d, 'persen') };
}

export type Likelihood = 'mustahil' | 'sangat-kecil' | 'kecil' | 'seimbang' | 'besar' | 'sangat-besar' | 'pasti';

export const LIKELIHOOD_LABEL: Record<Likelihood, string> = {
  mustahil: 'Mustahil',
  'sangat-kecil': 'Sangat Kecil',
  kecil: 'Kecil',
  seimbang: 'Seimbang',
  besar: 'Besar',
  'sangat-besar': 'Sangat Besar',
  pasti: 'Pasti',
};

/** Verbal place of a probability on the 0–1 scale. */
export function likelihood(p: number): Likelihood {
  if (p <= 0) return 'mustahil';
  if (p >= 1) return 'pasti';
  if (p < 0.2) return 'sangat-kecil';
  if (p < 0.45) return 'kecil';
  if (p <= 0.55) return 'seimbang';
  if (p <= 0.8) return 'besar';
  return 'sangat-besar';
}
