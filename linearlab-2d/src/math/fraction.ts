/* ============================================================================
 * Exact rational arithmetic (numerator / denominator) so SPLDV answers such as
 * 1/3 or 5/7 never suffer floating-point drift. Denominator is always > 0 and
 * the pair is always reduced.
 * ========================================================================== */

export interface Frac {
  readonly n: number;
  readonly d: number;
}

function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a || 1;
}

export function lcm(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return Math.abs((a / gcd(a, b)) * b);
}

export function frac(n: number, d = 1): Frac {
  if (d === 0) throw new Error('Penyebut tidak boleh nol');
  if (!Number.isInteger(n) || !Number.isInteger(d)) {
    return div(fromNumber(n), fromNumber(d));
  }
  if (n === 0) return { n: 0, d: 1 };
  const g = gcd(n, d);
  const s = d < 0 ? -1 : 1;
  return { n: (s * n) / g, d: (s * d) / g };
}

/** Converts a finite decimal (e.g. 0.25, -1.5, 19000) into an exact fraction. */
export function fromNumber(v: number): Frac {
  if (!Number.isFinite(v)) throw new Error('Bilangan tidak hingga');
  if (Number.isInteger(v)) return frac(v, 1);
  const s = v.toString();
  if (s.includes('e')) {
    // tiny or huge: fall back to 6 decimal places
    const k = 1e6;
    return frac(Math.round(v * k), k);
  }
  const decimals = s.split('.')[1]?.length ?? 0;
  const k = 10 ** Math.min(decimals, 9);
  return frac(Math.round(v * k), k);
}

export const ZERO = frac(0);
export const ONE = frac(1);

export const add = (a: Frac, b: Frac) => frac(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a: Frac, b: Frac) => frac(a.n * b.d - b.n * a.d, a.d * b.d);
export const mul = (a: Frac, b: Frac) => frac(a.n * b.n, a.d * b.d);
export const neg = (a: Frac) => frac(-a.n, a.d);
export function div(a: Frac, b: Frac): Frac {
  if (b.n === 0) throw new Error('Pembagian dengan nol');
  return frac(a.n * b.d, a.d * b.n);
}
export const eq = (a: Frac, b: Frac) => a.n === b.n && a.d === b.d;
export const isZero = (a: Frac) => a.n === 0;
export const isInt = (a: Frac) => a.d === 1;
export const toNumber = (a: Frac) => a.n / a.d;
export const sign = (a: Frac) => Math.sign(a.n);
export const abs = (a: Frac) => frac(Math.abs(a.n), a.d);

/** Plain text: "5", "-3/4". */
export function fracText(a: Frac): string {
  return a.d === 1 ? `${a.n}` : `${a.n}/${a.d}`;
}

/** Indonesian-style number formatting with thousands separator for integers. */
export function formatNum(v: number, maxDecimals = 2): string {
  const r = Number(v.toFixed(maxDecimals));
  return r.toLocaleString('id-ID', { maximumFractionDigits: maxDecimals });
}

/** Text with decimal approximation when not an integer: "5/7 ≈ 0,71". */
export function fracPretty(a: Frac): string {
  if (a.d === 1) return formatNum(a.n, 0);
  return `${a.n}/${a.d} ≈ ${formatNum(toNumber(a), 3)}`;
}

/** KaTeX: "5", "-\\frac{3}{4}". */
export function fracTex(a: Frac): string {
  if (a.d === 1) return `${a.n}`;
  const s = a.n < 0 ? '-' : '';
  return `${s}\\frac{${Math.abs(a.n)}}{${a.d}}`;
}
