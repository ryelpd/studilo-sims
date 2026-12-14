/* ============================================================================
 * Deterministic SPLDV solver (Cramer's rule on exact fractions) plus step
 * generators for the graph, substitution and elimination methods.
 *   eq: a·x + b·y = c
 * ========================================================================== */
import {
  Frac,
  ZERO,
  add,
  div,
  eq as fEq,
  frac,
  fracTex,
  fromNumber,
  isZero,
  lcm,
  mul,
  neg,
  sub,
  toNumber,
} from './fraction';

export interface LinearEq {
  a: number;
  b: number;
  c: number;
}

export interface LinearSystem {
  eq1: LinearEq;
  eq2: LinearEq;
}

export type Var = 'x' | 'y';
export type SolutionType = 'unique' | 'none' | 'infinite' | 'degenerate';

export interface Ratio {
  num: number;
  den: number;
  /** null when the denominator is 0 (ratio undefined). */
  value: Frac | null;
}

export interface SystemAnalysis {
  D: Frac;
  Dx: Frac;
  Dy: Frac;
  type: SolutionType;
  solution: { x: Frac; y: Frac } | null;
  ratios: { a: Ratio; b: Ratio; c: Ratio };
}

const F = fromNumber;

function ratio(num: number, den: number): Ratio {
  return { num, den, value: den === 0 ? null : div(F(num), F(den)) };
}

export function isDegenerateEq(e: LinearEq) {
  return e.a === 0 && e.b === 0;
}

export function analyzeSystem({ eq1, eq2 }: LinearSystem): SystemAnalysis {
  const a1 = F(eq1.a), b1 = F(eq1.b), c1 = F(eq1.c);
  const a2 = F(eq2.a), b2 = F(eq2.b), c2 = F(eq2.c);
  const D = sub(mul(a1, b2), mul(a2, b1));
  const Dx = sub(mul(c1, b2), mul(c2, b1));
  const Dy = sub(mul(a1, c2), mul(a2, c1));
  const ratios = { a: ratio(eq1.a, eq2.a), b: ratio(eq1.b, eq2.b), c: ratio(eq1.c, eq2.c) };

  if (isDegenerateEq(eq1) || isDegenerateEq(eq2)) {
    return { D, Dx, Dy, type: 'degenerate', solution: null, ratios };
  }
  if (!isZero(D)) {
    return { D, Dx, Dy, type: 'unique', solution: { x: div(Dx, D), y: div(Dy, D) }, ratios };
  }
  const type: SolutionType = isZero(Dx) && isZero(Dy) ? 'infinite' : 'none';
  return { D, Dx, Dy, type, solution: null, ratios };
}

export const SOLUTION_LABEL: Record<SolutionType, string> = {
  unique: 'Satu Penyelesaian (Berpotongan)',
  none: 'Tidak Ada Penyelesaian (Sejajar)',
  infinite: 'Tak Berhingga Penyelesaian (Berimpit)',
  degenerate: 'Bukan Persamaan Linear (a = b = 0)',
};

/* ---------------------------------------------------------------- formatting */

function term(coef: number, v: string, first: boolean): string {
  if (coef === 0) return '';
  const s = coef < 0 ? '-' : first ? '' : '+';
  const m = Math.abs(coef);
  const body = v ? (m === 1 ? v : `${fmt(m)}${v}`) : fmt(m);
  return first ? `${s}${body}` : ` ${s} ${body}`;
}

function fmt(v: number) {
  return Number.isInteger(v) ? `${v}` : `${Number(v.toFixed(4))}`.replace('.', ',');
}

/** "3x + 2y = 19000" */
export function eqText(e: LinearEq, vars: [string, string] = ['x', 'y']): string {
  let lhs = term(e.a, vars[0], true);
  lhs += term(e.b, vars[1], lhs === '');
  if (lhs === '') lhs = '0';
  return `${lhs} = ${fmt(e.c)}`;
}

/** KaTeX form of an equation with exact-fraction coefficients. */
export function eqTexFrac(a: Frac, b: Frac, c: Frac, vars: [string, string] = ['x', 'y']): string {
  const parts: string[] = [];
  const push = (k: Frac, v: string) => {
    if (isZero(k)) return;
    const negative = k.n < 0;
    const mag = negative ? neg(k) : k;
    const coef = v && mag.n === 1 && mag.d === 1 ? '' : fracTex(mag);
    const sgn = parts.length === 0 ? (negative ? '-' : '') : negative ? ' - ' : ' + ';
    parts.push(`${sgn}${coef}${v}`);
  };
  push(a, vars[0]);
  push(b, vars[1]);
  return `${parts.join('') || '0'} = ${fracTex(c)}`;
}

export function eqTex(e: LinearEq, vars: [string, string] = ['x', 'y']): string {
  return eqTexFrac(F(e.a), F(e.b), F(e.c), vars);
}

/* ------------------------------------------------------------------- probing */

export function evalLhs(e: LinearEq, x: number, y: number) {
  return e.a * x + e.b * y;
}

/** True when (x, y) satisfies the equation within a relative tolerance. */
export function satisfies(e: LinearEq, x: number, y: number, tol = 1e-6) {
  const lhs = evalLhs(e, x, y);
  const scale = Math.max(1, Math.abs(e.c), Math.abs(e.a * x), Math.abs(e.b * y));
  return Math.abs(lhs - e.c) <= tol * scale;
}

export function satisfiesExact(e: LinearEq, x: Frac, y: Frac) {
  return fEq(add(mul(F(e.a), x), mul(F(e.b), y)), F(e.c));
}

/* ---------------------------------------------------------------- intercepts */

export interface Intercepts {
  /** x-intercept (y = 0): x = c / a. null when a = 0. */
  x: Frac | null;
  /** y-intercept (x = 0): y = c / b. null when b = 0. */
  y: Frac | null;
}

export function intercepts(e: LinearEq): Intercepts {
  return {
    x: e.a === 0 ? null : div(F(e.c), F(e.a)),
    y: e.b === 0 ? null : div(F(e.c), F(e.b)),
  };
}

/** Two distinct points on the line, for drawing. */
export function linePoints(e: LinearEq): [[number, number], [number, number]] | null {
  if (isDegenerateEq(e)) return null;
  if (e.b === 0) {
    const x = e.c / e.a;
    return [[x, 0], [x, 1]];
  }
  if (e.a === 0) {
    const y = e.c / e.b;
    return [[0, y], [1, y]];
  }
  return [[0, e.c / e.b], [1, (e.c - e.a) / e.b]];
}

/* -------------------------------------------------------------- substitution */

export interface MathStep {
  title: string;
  tex: string;
  note?: string;
}

export interface IsolatedForm {
  /** which equation (1 or 2) was isolated */
  from: 1 | 2;
  /** isolated variable */
  v: Var;
  /** v = k·other + m */
  k: Frac;
  m: Frac;
  tex: string;
}

export function otherVar(v: Var): Var {
  return v === 'x' ? 'y' : 'x';
}

/** Rewrites equation `from` as v = k·(other) + m. Returns null if the coefficient of v is 0. */
export function isolate(sys: LinearSystem, from: 1 | 2, v: Var): IsolatedForm | null {
  const e = from === 1 ? sys.eq1 : sys.eq2;
  const cv = F(v === 'x' ? e.a : e.b);
  const co = F(v === 'x' ? e.b : e.a);
  if (isZero(cv)) return null;
  const k = neg(div(co, cv));
  const m = div(F(e.c), cv);
  const o = otherVar(v);
  return { from, v, k, m, tex: `${v} = ${linearTex(k, o, m)}` };
}

/** "m + k·o" rendered nicely, e.g. "9500 - \frac{3}{2}x". */
export function linearTex(k: Frac, o: string, m: Frac): string {
  const parts: string[] = [];
  if (!isZero(m)) parts.push(fracTex(m));
  if (!isZero(k)) {
    const negative = k.n < 0;
    const mag = negative ? neg(k) : k;
    const coef = mag.n === 1 && mag.d === 1 ? '' : fracTex(mag);
    if (parts.length === 0) parts.push(`${negative ? '-' : ''}${coef}${o}`);
    else parts.push(`${negative ? ' - ' : ' + '}${coef}${o}`);
  }
  return parts.join('') || '0';
}

export interface SubstitutionResult {
  steps: MathStep[];
  type: SolutionType;
  solution: { x: Frac; y: Frac } | null;
}

/**
 * Full substitution walk-through: isolate v from equation `from`, substitute into
 * the other equation, solve for the other variable, then back-substitute.
 */
export function substitutionSteps(sys: LinearSystem, from: 1 | 2, v: Var): SubstitutionResult | null {
  const iso = isolate(sys, from, v);
  if (!iso) return null;
  const target = from === 1 ? sys.eq2 : sys.eq1;
  const targetNo = from === 1 ? 2 : 1;
  const o = otherVar(v);
  const cv = F(v === 'x' ? target.a : target.b);
  const co = F(v === 'x' ? target.b : target.a);
  const c = F(target.c);

  const steps: MathStep[] = [];
  steps.push({
    title: `Langkah 1 · Isolasi ${v} dari Persamaan ${from}`,
    tex: `${eqTex(from === 1 ? sys.eq1 : sys.eq2)} \\;\\Rightarrow\\; ${iso.tex}`,
  });

  const coTex = (k: Frac) => (k.n === 1 && k.d === 1 ? '' : k.n === -1 && k.d === 1 ? '-' : fracTex(k));
  const otherTerm = isZero(co) ? '' : `${co.n < 0 ? ' - ' : ' + '}${coTex(co.n < 0 ? neg(co) : co)}${o}`;
  const substituted = `${coTex(cv)}\\left(${linearTex(iso.k, o, iso.m)}\\right)${otherTerm} = ${fracTex(c)}`;
  steps.push({
    title: `Langkah 2 · Substitusi ke Persamaan ${targetNo}`,
    tex: isZero(cv) ? `${eqTex(target)}` : substituted,
    note: isZero(cv) ? `Persamaan ${targetNo} tidak memuat ${v}, langsung selesaikan ${o}.` : undefined,
  });

  // cv(k·o + m) + co·o = c  →  (cv·k + co)·o = c − cv·m
  const coefO = add(mul(cv, iso.k), co);
  const rhs = sub(c, mul(cv, iso.m));
  steps.push({
    title: `Langkah 3 · Sederhanakan`,
    tex: `${isZero(coefO) ? '0' : `${coTex(coefO)}${o}`} = ${fracTex(rhs)}`,
  });

  if (isZero(coefO)) {
    const type: SolutionType = isZero(rhs) ? 'infinite' : 'none';
    steps.push({
      title: 'Kesimpulan',
      tex: isZero(rhs) ? `0 = 0` : `0 = ${fracTex(rhs)}\\;(\\text{mustahil})`,
      note:
        type === 'infinite'
          ? 'Pernyataan selalu benar: tak berhingga banyaknya penyelesaian (garis berimpit).'
          : 'Pernyataan salah: tidak ada penyelesaian (garis sejajar).',
    });
    return { steps, type, solution: null };
  }

  const oVal = div(rhs, coefO);
  steps.push({ title: `Langkah 4 · Nilai ${o}`, tex: `${o} = ${fracTex(oVal)}` });
  const vVal = add(mul(iso.k, oVal), iso.m);
  steps.push({
    title: `Langkah 5 · Substitusi balik ke ${v}`,
    tex: `${v} = ${linearTex(iso.k, `\\left(${fracTex(oVal)}\\right)`, iso.m)} = ${fracTex(vVal)}`,
  });
  const solution = v === 'x' ? { x: vVal, y: oVal } : { x: oVal, y: vVal };
  steps.push({
    title: 'Himpunan Penyelesaian',
    tex: `\\{(${fracTex(solution.x)},\\;${fracTex(solution.y)})\\}`,
  });
  return { steps, type: 'unique', solution };
}

/* --------------------------------------------------------------- elimination */

export interface ScaledEq {
  a: Frac;
  b: Frac;
  c: Frac;
}

export function scaleEq(e: LinearEq, k: number): ScaledEq {
  const K = F(k);
  return { a: mul(F(e.a), K), b: mul(F(e.b), K), c: mul(F(e.c), K) };
}

/** Smallest positive multipliers that make |coef of target| equal in both equations. */
export function suggestMultipliers(sys: LinearSystem, target: Var): { k1: number; k2: number } | null {
  const p = target === 'x' ? sys.eq1.a : sys.eq1.b;
  const q = target === 'x' ? sys.eq2.a : sys.eq2.b;
  if (!Number.isInteger(p) || !Number.isInteger(q) || p === 0 || q === 0) return null;
  const L = lcm(p, q);
  return { k1: L / Math.abs(p), k2: L / Math.abs(q) };
}

export type ElimOp = '+' | '-';

export interface EliminationResult {
  e1: ScaledEq;
  e2: ScaledEq;
  op: ElimOp;
  combined: ScaledEq;
  /** true when the target variable cancelled out */
  cancelled: boolean;
  /** recommended operation for these multipliers (null if neither cancels) */
  recommendedOp: ElimOp | null;
}

export function combine(a: ScaledEq, b: ScaledEq, op: ElimOp): ScaledEq {
  const f = op === '+' ? add : sub;
  return { a: f(a.a, b.a), b: f(a.b, b.b), c: f(a.c, b.c) };
}

export function eliminate(sys: LinearSystem, target: Var, k1: number, k2: number, op: ElimOp): EliminationResult {
  const e1 = scaleEq(sys.eq1, k1);
  const e2 = scaleEq(sys.eq2, k2);
  const combined = combine(e1, e2, op);
  const t1 = target === 'x' ? e1.a : e1.b;
  const t2 = target === 'x' ? e2.a : e2.b;
  const cancelled = isZero(target === 'x' ? combined.a : combined.b);
  let recommendedOp: ElimOp | null = null;
  if (fEq(t1, t2) && !isZero(t1)) recommendedOp = '-';
  else if (fEq(t1, neg(t2)) && !isZero(t1)) recommendedOp = '+';
  return { e1, e2, op, combined, cancelled, recommendedOp };
}

export interface EliminationWalk {
  steps: MathStep[];
  type: SolutionType;
  solution: { x: Frac; y: Frac } | null;
}

/** Complete elimination walk-through for a target variable (auto multipliers). */
export function eliminationSteps(sys: LinearSystem, target: Var): EliminationWalk | null {
  const m = suggestMultipliers(sys, target);
  if (!m) return null;
  const probe = eliminate(sys, target, m.k1, m.k2, '-');
  const op = probe.recommendedOp ?? '-';
  const r = eliminate(sys, target, m.k1, m.k2, op);
  const keep = otherVar(target);
  const steps: MathStep[] = [
    {
      title: `Langkah 1 · Samakan koefisien ${target}`,
      tex: `\\begin{aligned}${eqTexFrac(r.e1.a, r.e1.b, r.e1.c)} &\\quad(\\times ${m.k1})\\\\ ${eqTexFrac(r.e2.a, r.e2.b, r.e2.c)} &\\quad(\\times ${m.k2})\\end{aligned}`,
    },
    {
      title: `Langkah 2 · ${op === '+' ? 'Jumlahkan' : 'Kurangkan'} kedua persamaan`,
      tex: eqTexFrac(r.combined.a, r.combined.b, r.combined.c),
    },
  ];
  const coef = keep === 'x' ? r.combined.a : r.combined.b;
  if (isZero(coef)) {
    const type: SolutionType = isZero(r.combined.c) ? 'infinite' : 'none';
    steps.push({
      title: 'Kesimpulan',
      tex: `0 = ${fracTex(r.combined.c)}`,
      note: type === 'infinite' ? 'Selalu benar → tak berhingga penyelesaian.' : 'Mustahil → tidak ada penyelesaian.',
    });
    return { steps, type, solution: null };
  }
  const keepVal = div(r.combined.c, coef);
  steps.push({ title: `Langkah 3 · Nilai ${keep}`, tex: `${keep} = ${fracTex(keepVal)}` });
  // back-substitute into eq1 (or eq2 if eq1 lacks target)
  const base = (target === 'x' ? sys.eq1.a : sys.eq1.b) !== 0 ? sys.eq1 : sys.eq2;
  const ct = F(target === 'x' ? base.a : base.b);
  const ck = F(target === 'x' ? base.b : base.a);
  const tVal = div(sub(F(base.c), mul(ck, keepVal)), ct);
  steps.push({
    title: `Langkah 4 · Substitusi ${keep} ke persamaan untuk mencari ${target}`,
    tex: `${target} = ${fracTex(tVal)}`,
  });
  const solution = target === 'x' ? { x: tVal, y: keepVal } : { x: keepVal, y: tVal };
  steps.push({ title: 'Himpunan Penyelesaian', tex: `\\{(${fracTex(solution.x)},\\;${fracTex(solution.y)})\\}` });
  return { steps, type: 'unique', solution };
}

/* -------------------------------------------------------------------- presets */

export type CasePreset = 'unique' | 'none' | 'infinite';

export const CASE_PRESETS: Record<CasePreset, LinearSystem> = {
  unique: { eq1: { a: 2, b: 1, c: 8 }, eq2: { a: 1, b: -1, c: 1 } },
  none: { eq1: { a: 1, b: 2, c: 4 }, eq2: { a: 2, b: 4, c: 12 } },
  infinite: { eq1: { a: 1, b: 2, c: 4 }, eq2: { a: 2, b: 4, c: 8 } },
};

export { frac, toNumber, ZERO };
