/* ============================================================================
 * Extra pure logic for Modul 2 (Lab 3 Metode Penyelesaian): answer parsing,
 * graph-method point specs, exact line intersection, substitution and
 * elimination walk-throughs (with the student's own choices) and the tile
 * tokens printed on the magnetic algebra tiles.
 * ========================================================================== */
import {
  Frac,
  ONE,
  ZERO,
  abs,
  add,
  div,
  eq as fEq,
  formatNum,
  fracTex,
  fromNumber,
  isZero,
  mul,
  neg,
  sub,
  toNumber,
} from './fraction';
import {
  ElimOp,
  EliminationResult,
  LinearEq,
  LinearSystem,
  MathStep,
  ScaledEq,
  SolutionType,
  Var,
  analyzeSystem,
  eliminate,
  eqTexFrac,
  isolate,
  otherVar,
  substitutionSteps,
} from './spldv';

const F = fromNumber;

/* ------------------------------------------------------------ input parsing */

/**
 * Parses what a student types: "6", "-2,5", "19000/3", "6333,33", "19.000",
 * "1 1/2" is NOT supported (ambiguous). Indonesian style: ',' is the decimal
 * mark; '.' followed by groups of exactly three digits is a thousands mark.
 */
export function parseNumberInput(raw: string): Frac | null {
  let s = raw.trim().replace(/\s+/g, '').replace(/−/g, '-');
  if (!s) return null;
  const slash = s.split('/');
  if (slash.length === 2) {
    const n = parseNumberInput(slash[0]);
    const d = parseNumberInput(slash[1]);
    if (!n || !d || isZero(d)) return null;
    return div(n, d);
  }
  if (slash.length > 2) return null;
  if (s.includes(',') && s.includes('.')) s = s.replace(/\./g, '').replace(',', '.');
  else if (s.includes(',')) s = s.replace(',', '.');
  else if (/^[-+]?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
  const v = Number(s);
  if (!Number.isFinite(v)) return null;
  return F(v);
}

export type AnswerStatus = 'empty' | 'invalid' | 'exact' | 'approx' | 'wrong';

/** Number of digits after the decimal mark the student typed (0 for fractions / integers). */
function typedDecimals(raw: string): number {
  const s = raw.trim();
  if (s.includes('/')) return 0;
  const m = s.match(/[.,](\d+)$/);
  if (!m) return 0;
  // "19.000" is a thousands mark, not decimals
  if (/^[-+−]?\d{1,3}(\.\d{3})+$/.test(s)) return 0;
  return m[1].length;
}

/**
 * Checks a typed answer against the exact value. A rounded decimal is accepted
 * as 'approx' when it is the correct rounding (e.g. "6333,33" for 19000/3).
 */
export function checkAnswer(raw: string, answer: Frac): { status: AnswerStatus; value: Frac | null } {
  if (!raw.trim()) return { status: 'empty', value: null };
  const v = parseNumberInput(raw);
  if (!v) return { status: 'invalid', value: null };
  if (fEq(v, answer)) return { status: 'exact', value: v };
  const k = typedDecimals(raw);
  if (k >= 1 && answer.d !== 1) {
    const tol = 0.5 * 10 ** -k + 1e-12;
    if (Math.abs(toNumber(v) - toNumber(answer)) <= tol) return { status: 'approx', value: answer };
  }
  return { status: 'wrong', value: v };
}

/* ------------------------------------------------------------- graph method */

export type PointKind = 'xint' | 'yint' | 'alt';

/** One point the student must complete: `fixed` coordinate is given, `ask` is typed. */
export interface PointSpec {
  kind: PointKind;
  fixed: Var;
  fixedVal: Frac;
  ask: Var;
  answer: Frac;
  /** short Indonesian explanation of the row */
  title: string;
}

/** A "nice" helper value (1, 2, 5 × 10^k) of the same size as the system's numbers. */
export function niceAlt(sys: LinearSystem): number {
  const vals: number[] = [];
  for (const e of [sys.eq1, sys.eq2]) {
    if (e.a !== 0) vals.push(Math.abs(e.c / e.a));
    if (e.b !== 0) vals.push(Math.abs(e.c / e.b));
  }
  const m = Math.max(0, ...vals.filter((v) => Number.isFinite(v)));
  if (m < 2) return 2;
  const p = 10 ** Math.floor(Math.log10(m / 2));
  const r = m / 2 / p;
  return (r < 2 ? 1 : r < 5 ? 2 : 5) * p;
}

/**
 * Two points the student fills in for one equation. Normally the x-intercept
 * (y = 0) and y-intercept (x = 0); when a = 0, b = 0 or c = 0 one of them is
 * replaced by another point with a given coordinate (`alt`).
 */
export function graphPointSpecs(e: LinearEq, alt: number): [PointSpec, PointSpec] | null {
  if (e.a === 0 && e.b === 0) return null;
  const a = F(e.a), b = F(e.b), c = F(e.c);
  const A = F(alt);
  if (e.a === 0) {
    const y = div(c, b);
    return [
      { kind: 'yint', fixed: 'x', fixedVal: ZERO, ask: 'y', answer: y, title: 'Potong sumbu y (x = 0)' },
      { kind: 'alt', fixed: 'x', fixedVal: A, ask: 'y', answer: y, title: `Titik lain (x = ${formatNum(alt)}) · garis mendatar, tidak memotong sumbu x` },
    ];
  }
  if (e.b === 0) {
    const x = div(c, a);
    return [
      { kind: 'xint', fixed: 'y', fixedVal: ZERO, ask: 'x', answer: x, title: 'Potong sumbu x (y = 0)' },
      { kind: 'alt', fixed: 'y', fixedVal: A, ask: 'x', answer: x, title: `Titik lain (y = ${formatNum(alt)}) · garis tegak, tidak memotong sumbu y` },
    ];
  }
  if (e.c === 0) {
    // both intercepts are (0, 0): pick another x so the line is defined
    const xa = F(Math.abs(e.b) <= 12 ? Math.abs(e.b) : alt);
    return [
      { kind: 'xint', fixed: 'y', fixedVal: ZERO, ask: 'x', answer: ZERO, title: 'Potong sumbu x (y = 0)' },
      {
        kind: 'alt',
        fixed: 'x',
        fixedVal: xa,
        ask: 'y',
        answer: div(neg(mul(a, xa)), b),
        title: `Titik lain (x = ${fracTex(xa)}) · garis melalui (0, 0)`,
      },
    ];
  }
  return [
    { kind: 'xint', fixed: 'y', fixedVal: ZERO, ask: 'x', answer: div(c, a), title: 'Potong sumbu x (y = 0)' },
    { kind: 'yint', fixed: 'x', fixedVal: ZERO, ask: 'y', answer: div(c, b), title: 'Potong sumbu y (x = 0)' },
  ];
}

export function specPoint(s: PointSpec, askValue: Frac): { x: Frac; y: Frac } {
  return s.fixed === 'x' ? { x: s.fixedVal, y: askValue } : { x: askValue, y: s.fixedVal };
}

export interface FracPoint {
  x: Frac;
  y: Frac;
}

/** Exact intersection of line P1Q1 with line P2Q2 ('same' when they coincide, null when parallel / undefined). */
export function intersectLines(p1: FracPoint, q1: FracPoint, p2: FracPoint, q2: FracPoint): FracPoint | 'same' | null {
  const l1 = lineThrough(p1, q1);
  const l2 = lineThrough(p2, q2);
  if (!l1 || !l2) return null;
  const D = sub(mul(l1.a, l2.b), mul(l2.a, l1.b));
  if (isZero(D)) {
    const Dx = sub(mul(l1.c, l2.b), mul(l2.c, l1.b));
    const Dy = sub(mul(l1.a, l2.c), mul(l2.a, l1.c));
    return isZero(Dx) && isZero(Dy) ? 'same' : null;
  }
  return {
    x: div(sub(mul(l1.c, l2.b), mul(l2.c, l1.b)), D),
    y: div(sub(mul(l1.a, l2.c), mul(l2.a, l1.c)), D),
  };
}

/** a·x + b·y = c through two distinct points. */
export function lineThrough(p: FracPoint, q: FracPoint): ScaledEq | null {
  const a = sub(q.y, p.y);
  const b = sub(p.x, q.x);
  if (isZero(a) && isZero(b)) return null;
  return { a, b, c: add(mul(a, p.x), mul(b, p.y)) };
}

/* ------------------------------------------------------------- substitution */

export interface IsolationOption {
  from: 1 | 2;
  v: Var;
  /** coefficient of v in the chosen equation is non-zero */
  possible: boolean;
  /** the other equation contains v (a drop target exists) */
  hasTarget: boolean;
  tex: string;
  /** lower is easier */
  score: number;
}

export function isolationOptions(sys: LinearSystem): IsolationOption[] {
  const out: IsolationOption[] = [];
  for (const from of [1, 2] as const) {
    for (const v of ['x', 'y'] as const) {
      const e = from === 1 ? sys.eq1 : sys.eq2;
      const t = from === 1 ? sys.eq2 : sys.eq1;
      const cv = v === 'x' ? e.a : e.b;
      const co = v === 'x' ? e.b : e.a;
      const iso = isolate(sys, from, v);
      const hasTarget = (v === 'x' ? t.a : t.b) !== 0;
      let score = 1000;
      if (iso) {
        const intCoefs = iso.k.d === 1 && iso.m.d === 1;
        score = Math.abs(cv) === 1 ? 0 : intCoefs ? 10 + Math.abs(cv) : 50 + Math.abs(cv);
        if (co === 0) score -= 1;
        if (!hasTarget) score += 200;
      }
      out.push({ from, v, possible: !!iso, hasTarget, tex: iso ? iso.tex : '', score });
    }
  }
  return out;
}

export function easiestIsolation(sys: LinearSystem): IsolationOption | null {
  const opts = isolationOptions(sys).filter((o) => o.possible);
  if (!opts.length) return null;
  return opts.reduce((best, o) => (o.score < best.score ? o : best));
}

/** Tile part: plain text or a stacked fraction. */
export type TilePart = string | { n: string; d: string };
export type TileKind = 'coef' | 'var' | 'num' | 'op' | 'eq' | 'block' | 'term';
export type TileTone = 'eq1' | 'eq2' | 'sub' | 'ink' | 'good' | 'warn' | 'mult';

export interface TileTok {
  key: string;
  kind: TileKind;
  parts: TilePart[];
  tone: TileTone;
  /** drop target id for draggable substitution ("var-x" etc.) */
  target?: string;
}

const MINUS = '−';

export function numText(v: number): string {
  return Number.isInteger(v) ? formatNum(v, 0) : formatNum(v, 4);
}

/** Parts for an unsigned-or-signed fraction value ("-" prefix kept as text). */
export function fracParts(f: Frac): TilePart[] {
  const neg_ = f.n < 0;
  const m = abs(f);
  const body: TilePart = m.d === 1 ? numText(m.n) : { n: numText(m.n), d: numText(m.d) };
  if (!neg_) return [body];
  return typeof body === 'string' ? [`${MINUS}${body}`] : [MINUS, body];
}

/** Parts for a linear expression m + k·o, e.g. "3 − x", "9500 − 3/2 x". */
export function exprParts(k: Frac, o: string, m: Frac): TilePart[] {
  const parts: TilePart[] = [];
  if (!isZero(m)) parts.push(...fracParts(m));
  if (!isZero(k)) {
    const negative = k.n < 0;
    const mag = abs(k);
    if (parts.length) parts.push(negative ? ` ${MINUS} ` : ' + ');
    else if (negative) parts.push(MINUS);
    if (!(mag.n === 1 && mag.d === 1)) parts.push(...fracParts(mag));
    parts.push(o);
  }
  if (!parts.length) parts.push('0');
  return parts;
}

/**
 * Tokens for a term coef·v. `first` = leading term (sign printed on the
 * coefficient chip); otherwise an operator token carries the sign.
 * The variable chip is separate so it can be a drop target.
 */
export function termToks(coef: Frac, v: string, first: boolean, key: string, tone: TileTone): TileTok[] {
  if (isZero(coef)) return [];
  const out: TileTok[] = [];
  const negative = coef.n < 0;
  const mag = abs(coef);
  if (!first) out.push({ key: `${key}-op`, kind: 'op', parts: [negative ? MINUS : '+'], tone: 'ink' });
  const isOne = mag.n === 1 && mag.d === 1;
  if (v === '') {
    out.push({ key: `${key}-num`, kind: 'num', parts: fracParts(first ? coef : mag), tone });
    return out;
  }
  if (!isOne || (first && negative)) {
    const c = first ? coef : mag;
    out.push({ key: `${key}-coef`, kind: 'coef', parts: isOne ? [MINUS] : fracParts(c), tone });
  }
  out.push({ key: `${key}-var`, kind: 'var', parts: [v], tone, target: `var-${v}` });
  return out;
}

/** Tokens for a·x + b·y = c. */
export function eqToks(a: Frac, b: Frac, c: Frac, key: string, tone: TileTone): TileTok[] {
  const out: TileTok[] = [];
  out.push(...termToks(a, 'x', true, `${key}-x`, tone));
  out.push(...termToks(b, 'y', out.length === 0, `${key}-y`, tone));
  if (!out.length) out.push({ key: `${key}-zero`, kind: 'num', parts: ['0'], tone });
  out.push({ key: `${key}-eq`, kind: 'eq', parts: ['='], tone: 'ink' });
  out.push({ key: `${key}-c`, kind: 'num', parts: fracParts(c), tone: tone === 'eq1' || tone === 'eq2' ? 'ink' : tone });
  return out;
}

export interface SubRow {
  id: string;
  label: string;
  toks: TileTok[];
}

export interface SubstitutionWalk {
  from: 1 | 2;
  v: Var;
  o: Var;
  targetNo: 1 | 2;
  /** the target equation contains v (drag & drop possible) */
  hasTarget: boolean;
  /** isolated row "v = expr" (the block key is `iso-block`) */
  isoRow: SubRow;
  blockParts: TilePart[];
  /** target row before / after the drop */
  targetBefore: SubRow;
  targetAfter: SubRow;
  /** rows revealed one by one by "Langkah Berikutnya" */
  rows: SubRow[];
  /** KaTeX steps (index aligned: steps[i] explains rows[i - 1], steps[0] = isolation, steps[1] = substitution) */
  steps: MathStep[];
  type: SolutionType;
  solution: FracPoint | null;
}

/** Full drag-and-substitute walk built on `substitutionSteps`. */
export function substitutionWalk(sys: LinearSystem, from: 1 | 2, v: Var): SubstitutionWalk | null {
  const base = substitutionSteps(sys, from, v);
  const iso = isolate(sys, from, v);
  if (!base || !iso) return null;
  const o = otherVar(v);
  const targetNo: 1 | 2 = from === 1 ? 2 : 1;
  const T = targetNo === 1 ? sys.eq1 : sys.eq2;
  const tTone: TileTone = targetNo === 1 ? 'eq1' : 'eq2';
  const a = F(T.a), b = F(T.b), c = F(T.c);
  const cv = v === 'x' ? a : b;
  const co = v === 'x' ? b : a;
  const hasTarget = !isZero(cv);

  const blockParts = exprParts(iso.k, o, iso.m);
  const isoRow: SubRow = {
    id: 'iso',
    label: 'Isolasi',
    toks: [
      { key: 'iso-v', kind: 'var', parts: [v], tone: 'sub' },
      { key: 'iso-eq', kind: 'eq', parts: ['='], tone: 'ink' },
      { key: 'iso-block', kind: 'block', parts: blockParts, tone: 'sub' },
    ],
  };
  const tk = `t${targetNo}`;
  const targetBefore: SubRow = { id: tk, label: `(${targetNo})`, toks: eqToks(a, b, c, tk, tTone) };

  // after the drop: the v chip is replaced by "(block)"
  const after: TileTok[] = [];
  const pushVTerm = (first: boolean) => {
    const toks = termToks(cv, v, first, `${tk}-${v}`, tTone).filter((t) => t.kind !== 'var');
    after.push(...toks);
    after.push({ key: 'sub-block', kind: 'block', parts: ['(', ...blockParts, ')'], tone: 'sub' });
  };
  if (v === 'x') {
    if (hasTarget) pushVTerm(true);
    after.push(...termToks(b, 'y', after.length === 0, `${tk}-y`, tTone));
  } else {
    after.push(...termToks(a, 'x', true, `${tk}-x`, tTone));
    if (hasTarget) pushVTerm(after.length === 0);
  }
  after.push({ key: `${tk}-eq`, kind: 'eq', parts: ['='], tone: 'ink' });
  after.push({ key: `${tk}-c`, kind: 'num', parts: fracParts(c), tone: 'ink' });
  const targetAfter: SubRow = { id: tk, label: hasTarget ? 'Substitusi' : `(${targetNo})`, toks: hasTarget ? after : targetBefore.toks };

  // R1: expand  cv·m + cv·k·o + co·o = c   (in the order the terms appear)
  const rows: SubRow[] = [];
  const steps: MathStep[] = [base.steps[0], base.steps[1]];
  const cvm = mul(cv, iso.m);
  const cvk = mul(cv, iso.k);
  if (hasTarget) {
    const r1: TileTok[] = [];
    const add_ = (coef: Frac, vv: string, key: string) => r1.push(...termToks(coef, vv, r1.length === 0, key, 'ink'));
    if (v === 'x') {
      add_(cvm, '', 'r1-m');
      add_(cvk, o, 'r1-k');
      add_(co, o, 'r1-o');
    } else {
      add_(co, o, 'r1-o');
      add_(cvm, '', 'r1-m');
      add_(cvk, o, 'r1-k');
    }
    if (!r1.length) r1.push({ key: 'r1-zero', kind: 'num', parts: ['0'], tone: 'ink' });
    r1.push({ key: 'r1-eq', kind: 'eq', parts: ['='], tone: 'ink' }, { key: 'r1-c', kind: 'num', parts: fracParts(c), tone: 'ink' });
    rows.push({ id: 'r1', label: 'Jabarkan', toks: r1 });
    const texTerm = (k: Frac, vv: string, first: boolean) => {
      if (isZero(k)) return '';
      const negative = k.n < 0;
      const mag = abs(k);
      const coef = vv && fEq(mag, ONE) ? '' : fracTex(mag);
      return `${first ? (negative ? '-' : '') : negative ? ' - ' : ' + '}${coef}${vv}`;
    };
    const order: Array<[Frac, string]> = v === 'x' ? [[cvm, ''], [cvk, o], [co, o]] : [[co, o], [cvm, ''], [cvk, o]];
    let lhs = '';
    for (const [k, vv] of order) lhs += texTerm(k, vv, lhs === '');
    steps.push({ title: 'Langkah 2b · Jabarkan (kalikan masuk kurung)', tex: `${lhs || '0'} = ${fracTex(c)}` });
  }

  // R2: collect  (cv·k + co)·o = c − cv·m
  const coefO = add(cvk, co);
  const rhs = sub(c, cvm);
  const r2: TileTok[] = isZero(coefO)
    ? [{ key: 'r2-zero', kind: 'num', parts: ['0'], tone: 'ink' }]
    : termToks(coefO, o, true, 'r2-o', 'ink');
  r2.push({ key: 'r2-eq', kind: 'eq', parts: ['='], tone: 'ink' }, { key: 'r2-c', kind: 'num', parts: fracParts(rhs), tone: 'ink' });
  rows.push({ id: 'r2', label: 'Kumpulkan', toks: r2 });
  steps.push(base.steps[2]);

  if (base.type !== 'unique' || !base.solution) {
    const ok = isZero(rhs);
    rows.push({
      id: 'end',
      label: 'Kesimpulan',
      toks: [
        { key: 'end-l', kind: 'num', parts: ['0'], tone: ok ? 'good' : 'warn' },
        { key: 'end-eq', kind: 'eq', parts: [ok ? '=' : '≠'], tone: 'ink' },
        { key: 'end-r', kind: 'num', parts: ok ? ['0'] : fracParts(rhs), tone: ok ? 'good' : 'warn' },
        {
          key: 'end-txt',
          kind: 'block',
          parts: [ok ? 'selalu benar → tak berhingga' : 'mustahil → tidak ada penyelesaian'],
          tone: ok ? 'good' : 'warn',
        },
      ],
    });
    steps.push(base.steps[3]);
    return {
      from, v, o, targetNo, hasTarget, isoRow, blockParts, targetBefore, targetAfter, rows, steps,
      type: base.type, solution: null,
    };
  }

  const oVal = div(rhs, coefO);
  rows.push({
    id: 'r3',
    label: `Nilai ${o}`,
    toks: [
      { key: 'r3-o', kind: 'var', parts: [o], tone: 'good' },
      { key: 'r3-eq', kind: 'eq', parts: ['='], tone: 'ink' },
      ...(fEq(coefO, ONE) ? [] : ([{ key: 'r3-div', kind: 'num', parts: [...fracParts(rhs), ' : ', ...wrapNeg(coefO)], tone: 'ink' }, { key: 'r3-eq2', kind: 'eq', parts: ['='], tone: 'ink' }] as TileTok[])),
      { key: 'r3-val', kind: 'num', parts: fracParts(oVal), tone: 'good' },
    ],
  });
  steps.push(base.steps[3]);

  const vVal = add(mul(iso.k, oVal), iso.m);
  rows.push({
    id: 'r4',
    label: `Balik ke ${v}`,
    toks: [
      { key: 'r4-v', kind: 'var', parts: [v], tone: 'sub' },
      { key: 'r4-eq', kind: 'eq', parts: ['='], tone: 'ink' },
      { key: 'r4-expr', kind: 'block', parts: exprPartsWithValue(iso.k, oVal, iso.m), tone: 'sub' },
      { key: 'r4-eq2', kind: 'eq', parts: ['='], tone: 'ink' },
      { key: 'r4-val', kind: 'num', parts: fracParts(vVal), tone: 'good' },
    ],
  });
  steps.push(base.steps[4]);

  const sol = base.solution;
  rows.push({
    id: 'hp',
    label: 'HP',
    toks: [{ key: 'hp', kind: 'block', parts: ['HP = {(', ...fracParts(sol.x), ', ', ...fracParts(sol.y), ')}'], tone: 'good' }],
  });
  steps.push(base.steps[5]);
  return { from, v, o, targetNo, hasTarget, isoRow, blockParts, targetBefore, targetAfter, rows, steps, type: 'unique', solution: sol };
}

function wrapNeg(f: Frac): TilePart[] {
  return f.n < 0 ? ['(', ...fracParts(f), ')'] : fracParts(f);
}

/** "m + k·(val)" with the value substituted, e.g. "9000 − 2(2000)". */
export function exprPartsWithValue(k: Frac, val: Frac, m: Frac): TilePart[] {
  const parts: TilePart[] = [];
  if (!isZero(m)) parts.push(...fracParts(m));
  if (!isZero(k)) {
    const negative = k.n < 0;
    const mag = abs(k);
    if (parts.length) parts.push(negative ? ` ${MINUS} ` : ' + ');
    else if (negative) parts.push(MINUS);
    if (!(mag.n === 1 && mag.d === 1)) parts.push(...fracParts(mag));
    parts.push('(', ...fracParts(val), ')');
  }
  if (!parts.length) parts.push('0');
  return parts;
}

/* -------------------------------------------------------------- elimination */

export interface EliminationWalkResult {
  r: EliminationResult;
  /** coefficients of the target variable after multiplying */
  t1: Frac;
  t2: Frac;
  relation: 'equal' | 'opposite' | 'different';
  steps: MathStep[];
  type: SolutionType | 'not-cancelled';
  keep: Var;
  keepVal: Frac | null;
  /** back substitution into an original equation */
  back: { eqNo: 1 | 2; eq: LinearEq; tex: string; mid: ScaledEq | null; targetVal: Frac } | null;
  solution: FracPoint | null;
}

export function targetCoefs(sys: LinearSystem, target: Var, k1: number, k2: number) {
  const t1 = mul(F(target === 'x' ? sys.eq1.a : sys.eq1.b), F(k1));
  const t2 = mul(F(target === 'x' ? sys.eq2.a : sys.eq2.b), F(k2));
  const relation: EliminationWalkResult['relation'] =
    !isZero(t1) && fEq(t1, t2) ? 'equal' : !isZero(t1) && fEq(t1, neg(t2)) ? 'opposite' : 'different';
  return { t1, t2, relation };
}

/** Elimination with the student's own multipliers and operation. */
export function eliminationWalk(sys: LinearSystem, target: Var, k1: number, k2: number, op: ElimOp): EliminationWalkResult {
  const r = eliminate(sys, target, k1, k2, op);
  const { t1, t2, relation } = targetCoefs(sys, target, k1, k2);
  const keep = otherVar(target);
  const steps: MathStep[] = [
    {
      title: `Langkah 1 · Kalikan (×${k1} dan ×${k2})`,
      tex: `\\begin{aligned}${eqTexFrac(r.e1.a, r.e1.b, r.e1.c)} &\\quad(1)\\times ${k1}\\\\ ${eqTexFrac(r.e2.a, r.e2.b, r.e2.c)} &\\quad(2)\\times ${k2}\\end{aligned}`,
    },
    {
      title: `Langkah 2 · ${op === '+' ? 'Jumlahkan' : 'Kurangkan'} bersusun`,
      tex: eqTexFrac(r.combined.a, r.combined.b, r.combined.c),
    },
  ];
  const base = { r, t1, t2, relation, keep };
  if (!r.cancelled) {
    steps.push({
      title: 'Belum tereliminasi',
      tex: `${target}\\text{ masih ada}`,
      note: `Koefisien ${target} belum saling menghapus. Samakan koefisiennya lalu pilih operasi yang tepat.`,
    });
    return { ...base, steps, type: 'not-cancelled', keepVal: null, back: null, solution: null };
  }
  const coef = keep === 'x' ? r.combined.a : r.combined.b;
  if (isZero(coef)) {
    const type: SolutionType = isZero(r.combined.c) ? 'infinite' : 'none';
    steps.push({
      title: 'Kesimpulan',
      tex: `0 = ${fracTex(r.combined.c)}${type === 'none' ? '\\;(\\text{mustahil})' : ''}`,
      note: type === 'infinite' ? 'Selalu benar → tak berhingga banyaknya penyelesaian (garis berimpit).' : 'Pernyataan salah → tidak ada penyelesaian (garis sejajar).',
    });
    return { ...base, steps, type, keepVal: null, back: null, solution: null };
  }
  const keepVal = div(r.combined.c, coef);
  steps.push({
    title: `Langkah 3 · Nilai ${keep}`,
    tex: fEq(coef, ONE) ? `${keep} = ${fracTex(keepVal)}` : `${keep} = \\dfrac{${fracTex(r.combined.c)}}{${fracTex(coef)}} = ${fracTex(keepVal)}`,
  });
  // back-substitute into the first original equation that contains the target
  const eqNo: 1 | 2 = (target === 'x' ? sys.eq1.a : sys.eq1.b) !== 0 ? 1 : 2;
  const e = eqNo === 1 ? sys.eq1 : sys.eq2;
  const ct = F(target === 'x' ? e.a : e.b);
  const ck = F(target === 'x' ? e.b : e.a);
  const moved = sub(F(e.c), mul(ck, keepVal));
  const tVal = div(moved, ct);
  const subTex = (() => {
    const kTerm = isZero(ck) ? '' : `${ck.n < 0 ? ' - ' : ' + '}${fEq(abs(ck), ONE) ? '' : fracTex(abs(ck))}\\left(${fracTex(keepVal)}\\right)`;
    const tTerm = `${fEq(ct, ONE) ? '' : fEq(ct, neg(ONE)) ? '-' : fracTex(ct)}${target}`;
    return target === 'x' ? `${tTerm}${kTerm} = ${fracTex(F(e.c))}` : `${isZero(ck) ? '' : `${fracTex(ck)}\\left(${fracTex(keepVal)}\\right) ${ct.n < 0 ? '-' : '+'} `}${fEq(abs(ct), ONE) ? '' : fracTex(abs(ct))}${target} = ${fracTex(F(e.c))}`;
  })();
  steps.push({
    title: `Langkah 4 · Substitusi ${keep} = ${fracTex(keepVal)} ke Persamaan ${eqNo}`,
    tex: `${subTex} \\;\\Rightarrow\\; ${fEq(ct, ONE) ? '' : fracTex(ct)}${target} = ${fracTex(moved)} \\;\\Rightarrow\\; ${target} = ${fracTex(tVal)}`,
  });
  const solution = target === 'x' ? { x: tVal, y: keepVal } : { x: keepVal, y: tVal };
  steps.push({ title: 'Himpunan Penyelesaian', tex: `\\{(${fracTex(solution.x)},\\;${fracTex(solution.y)})\\}` });
  const mid: ScaledEq = target === 'x' ? { a: ct, b: ZERO, c: moved } : { a: ZERO, b: ct, c: moved };
  return { ...base, steps, type: 'unique', keepVal, back: { eqNo, eq: e, tex: subTex, mid, targetVal: tVal }, solution };
}

/** Multipliers k ∈ [-12, 12] \ {0}: next value when stepping by ±1. */
export function stepMultiplier(k: number, dir: 1 | -1): number {
  let n = k + dir;
  if (n === 0) n += dir;
  return Math.max(-12, Math.min(12, n));
}

/* ----------------------------------------------------------------- helpers */

export function systemKey(sys: LinearSystem): string {
  const e = (q: LinearEq) => `${q.a},${q.b},${q.c}`;
  return `${e(sys.eq1)};${e(sys.eq2)}`;
}

export function sameSystem(p: LinearSystem, q: LinearSystem) {
  return systemKey(p) === systemKey(q);
}


/* ------------------------------------------------------- graph-method work */

export interface EqGraphWork {
  specs: [PointSpec, PointSpec] | null;
  checks: Array<{ status: AnswerStatus; value: Frac | null }>;
  /** the student's points (null while empty / unreadable) */
  points: Array<FracPoint | null>;
  correct: boolean;
}

export interface GraphWork {
  eqs: [EqGraphWork, EqGraphWork];
  alt: number;
  allFilled: boolean;
  allCorrect: boolean;
  /** intersection of the lines through the student's points */
  inter: FracPoint | 'same' | null;
}

const isOk = (s: AnswerStatus) => s === 'exact' || s === 'approx';

/** Derived state of the graph method from the typed table. */
export function computeGraphWork(sys: LinearSystem, inputs: ReadonlyArray<ReadonlyArray<string>>): GraphWork {
  const alt = niceAlt(sys);
  const eqs = [sys.eq1, sys.eq2].map((e, i): EqGraphWork => {
    const specs = graphPointSpecs(e, alt);
    if (!specs) return { specs: null, checks: [], points: [], correct: false };
    const checks = specs.map((s, j) => checkAnswer(inputs[i]?.[j] ?? '', s.answer));
    const points = specs.map((s, j) => {
      const v = checks[j].value;
      return v ? specPoint(s, v) : null;
    });
    return { specs, checks, points, correct: checks.every((c) => isOk(c.status)) };
  }) as [EqGraphWork, EqGraphWork];
  const allFilled = eqs.every((q) => q.points.length === 2 && q.points.every(Boolean));
  const allCorrect = eqs.every((q) => q.correct);
  let inter: GraphWork['inter'] = null;
  if (allFilled) {
    const [p1, q1] = eqs[0].points as FracPoint[];
    const [p2, q2] = eqs[1].points as FracPoint[];
    inter = intersectLines(p1, q1, p2, q2);
  }
  return { eqs, alt, allFilled, allCorrect, inter };
}

/** Index [eq, point] of the first empty or wrong cell of the table (null when all correct). */
export function nextGraphCell(work: GraphWork): [0 | 1, 0 | 1] | null {
  for (const i of [0, 1] as const) {
    const q = work.eqs[i];
    if (!q.specs) continue;
    for (const j of [0, 1] as const) if (!isOk(q.checks[j].status)) return [i, j];
  }
  return null;
}

/** Text for an exact answer the student can type: "19000/3", "-7/4", "5000". */
export function fracInput(f: Frac): string {
  return f.d === 1 ? `${f.n}` : `${f.n}/${f.d}`;
}

/** Display label with Indonesian thousands marks: "19.000/3", "−7/4", "5.000". */
export function fracLabel(f: Frac): string {
  if (f.d === 1) return f.n < 0 ? `${MINUS}${formatNum(-f.n, 0)}` : formatNum(f.n, 0);
  return `${f.n < 0 ? MINUS : ''}${formatNum(Math.abs(f.n), 0)}/${formatNum(f.d, 0)}`;
}

export function pointLabel(p: FracPoint): string {
  return `(${fracLabel(p.x)}, ${fracLabel(p.y)})`;
}

/**
 * Fine-grid spacing for the magnifier lens: a division of the printed grid
 * step `major` chosen so the point lies on fine grid lines whenever its
 * coordinates are simple fractions of `major` (thirds, sevenths, …).
 */
export function lensFineStep(p: FracPoint, major: number): number {
  const den = (f: Frac) => {
    const q = toNumber(f) / major;
    for (let d = 1; d <= 12; d++) if (Math.abs(q * d - Math.round(q * d)) < 1e-9) return d;
    return 0;
  };
  const dx = den(p.x), dy = den(p.y);
  if (dx && dy) {
    const L = dx === 1 && dy === 1 ? 1 : (dx * dy) / gcdInt(dx, dy);
    if (L === 1) {
      const mant = Math.round(major / 10 ** Math.floor(Math.log10(major) + 1e-9));
      return major / (mant === 2 ? 4 : 5);
    }
    if (L <= 12) return major / L;
  }
  return major / 10;
}

function gcdInt(a: number, b: number): number {
  while (b) [a, b] = [b, a % b];
  return a;
}

/** Steps of the graph method (for the comparison), from the true intercepts. */
export function graphMethodSteps(sys: LinearSystem): { steps: MathStep[]; type: SolutionType; solution: FracPoint | null } {
  const alt = niceAlt(sys);
  const steps: MathStep[] = [];
  const pts: FracPoint[][] = [];
  [sys.eq1, sys.eq2].forEach((e, i) => {
    const specs = graphPointSpecs(e, alt);
    if (!specs) return;
    const ps = specs.map((s) => specPoint(s, s.answer));
    pts.push(ps);
    steps.push({
      title: `Titik pada Persamaan ${i + 1}`,
      tex: ps.map((p) => `(${fracTex(p.x)},\\,${fracTex(p.y)})`).join('\\;\\text{dan}\\;'),
    });
  });
  if (pts.length < 2) return { steps, type: 'degenerate', solution: null };
  const inter = intersectLines(pts[0][0], pts[0][1], pts[1][0], pts[1][1]);
  if (inter === 'same') {
    steps.push({ title: 'Gambar kedua garis', tex: '\\text{garis berimpit}', note: 'Semua titik pada garis adalah penyelesaian.' });
    return { steps, type: 'infinite', solution: null };
  }
  if (!inter) {
    steps.push({ title: 'Gambar kedua garis', tex: '\\text{garis sejajar}', note: 'Tidak ada titik potong.' });
    return { steps, type: 'none', solution: null };
  }
  steps.push({ title: 'Baca titik potong (kaca pembesar)', tex: `(${fracTex(inter.x)},\\;${fracTex(inter.y)})` });
  steps.push({ title: 'Himpunan Penyelesaian', tex: `\\{(${fracTex(inter.x)},\\;${fracTex(inter.y)})\\}` });
  return { steps, type: 'unique', solution: inter };
}

/* --------------------------------------------------- elimination helpers */

export interface ElimSuggestion {
  target: Var;
  k1: number;
  k2: number;
  op: ElimOp;
}

/** Smallest positive integer multipliers that make |coef| equal (null when a coefficient is 0 or they exceed 12). */
export function matchMultipliers(sys: LinearSystem, target: Var): { k1: number; k2: number } | null {
  const p0 = target === 'x' ? sys.eq1.a : sys.eq1.b;
  const q0 = target === 'x' ? sys.eq2.a : sys.eq2.b;
  if (p0 === 0 || q0 === 0) return null;
  // decimals (e.g. 1,5) are scaled to integers first
  const dec = (v: number) => (Number.isInteger(v) ? 0 : (v.toString().split('.')[1]?.length ?? 6));
  const scale = 10 ** Math.min(6, Math.max(dec(p0), dec(q0)));
  const p = Math.round(Math.abs(p0) * scale);
  const q = Math.round(Math.abs(q0) * scale);
  const g = gcdInt(p, q);
  const k1 = q / g;
  const k2 = p / g;
  if (k1 > 12 || k2 > 12) return null;
  return { k1, k2 };
}

/** The easiest variable to eliminate (smallest multipliers) with its multipliers and operation. */
export function suggestElimination(sys: LinearSystem, prefer?: Var): ElimSuggestion | null {
  const opts: ElimSuggestion[] = [];
  for (const target of ['x', 'y'] as const) {
    const m = matchMultipliers(sys, target);
    if (!m) continue;
    const { relation } = targetCoefs(sys, target, m.k1, m.k2);
    opts.push({ target, ...m, op: relation === 'opposite' ? '+' : '-' });
  }
  if (!opts.length) return null;
  const pref = prefer ? opts.find((o) => o.target === prefer) : undefined;
  if (pref) return pref;
  return opts.reduce((best, o) => (o.k1 * o.k2 < best.k1 * best.k2 ? o : best));
}

/* ------------------------------------------------------------- comparison */

export type MethodId = 'grafik' | 'substitusi' | 'eliminasi';

export interface MethodSummary {
  id: MethodId;
  steps: MathStep[];
  type: SolutionType;
  solution: FracPoint | null;
  /** built from the student's own choices (otherwise an automatic example) */
  mine: boolean;
}

export interface CompareProgress {
  graphDone: boolean;
  sub: { from: 1 | 2; v: Var } | null;
  subDone: boolean;
  elim: { target: Var; k1: number; k2: number; op: ElimOp } | null;
  elimDone: boolean;
}

/** Steps of the three methods side by side (student's own work when finished). */
export function compareSummaries(sys: LinearSystem, prog: CompareProgress): MethodSummary[] {
  const g = graphMethodSteps(sys);
  const out: MethodSummary[] = [{ id: 'grafik', ...g, mine: prog.graphDone }];

  const subChoice = prog.sub ?? easiestIsolation(sys);
  const sw = subChoice ? substitutionWalk(sys, subChoice.from, subChoice.v) : null;
  out.push(
    sw
      ? { id: 'substitusi', steps: sw.steps, type: sw.type, solution: sw.solution, mine: prog.subDone && !!prog.sub }
      : { id: 'substitusi', steps: [], type: 'degenerate', solution: null, mine: false },
  );

  let ew: EliminationWalkResult | null = null;
  let mine = false;
  if (prog.elim && prog.elimDone) {
    const w = eliminationWalk(sys, prog.elim.target, prog.elim.k1, prog.elim.k2, prog.elim.op);
    if (w.type !== 'not-cancelled') {
      ew = w;
      mine = true;
    }
  }
  if (!ew) {
    const sug = suggestElimination(sys, prog.elim?.target);
    if (sug) ew = eliminationWalk(sys, sug.target, sug.k1, sug.k2, sug.op);
  }
  if (ew && ew.type !== 'not-cancelled') {
    out.push({ id: 'eliminasi', steps: ew.steps, type: ew.type, solution: ew.solution, mine });
  } else {
    // each equation holds a single variable: nothing to eliminate
    const a = analyzeSystem(sys);
    const steps: MathStep[] = [
      { title: 'Tiap persamaan hanya memuat satu variabel', tex: `${eqTexFrac(F(sys.eq1.a), F(sys.eq1.b), F(sys.eq1.c))},\\quad ${eqTexFrac(F(sys.eq2.a), F(sys.eq2.b), F(sys.eq2.c))}` },
    ];
    if (a.solution) steps.push({ title: 'Himpunan Penyelesaian', tex: `\\{(${fracTex(a.solution.x)},\\;${fracTex(a.solution.y)})\\}` });
    out.push({ id: 'eliminasi', steps, type: a.type, solution: a.solution, mine: false });
  }
  return out;
}
