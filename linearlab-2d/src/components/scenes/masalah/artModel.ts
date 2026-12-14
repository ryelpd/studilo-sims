/* ============================================================================
 * Modul 3 illustrations — pure layout / text helpers (no React), shared by the
 * four story illustrations and covered by artModel.test.ts.
 * ========================================================================== */
import { Frac, add, formatNum, isInt, mul, sign, fromNumber, toNumber, eq as fEq } from '../../../math/fraction';
import { RowStatus, Quantity, Relation, Verdict, parseNum } from '../../../math/scenarios';
import { intercepts, type LinearEq, type Var } from '../../../math/spldv';
import type { MasalahDerived, RowText } from '../../../store/modelStore';
import type { BoardView } from '../../../store/linearStore';

/** Virtual drawing size of every illustration (scaled to fit the free area). */
export const ART_W = 1000;
export const ART_H = 620;

const MINUS = '−';

/** Indonesian number text with a real minus sign: "19.000", "−3", "2,5". */
export function numStr(v: number, decimals = 2): string {
  const s = formatNum(v, decimals);
  return s.replace('-', MINUS);
}

/** Exact value text: "5.000", "−3", "21/2". */
export function fracStr(f: Frac): string {
  if (f.d === 1) return numStr(f.n, 0);
  return `${f.n < 0 ? MINUS : ''}${numStr(Math.abs(f.n), 0)}/${numStr(f.d, 0)}`;
}

/** Exact value, parenthesised when negative (inside a product): "(−5)". */
export function parenStr(f: Frac): string {
  return sign(f) < 0 ? `(${fracStr(f)})` : fracStr(f);
}

/** Compact value for a tag: "Rp5.000", "−Rp3.000", "15", "21/2". */
export function valueText(q: Pick<Quantity, 'kind'>, f: Frac): string {
  if (q.kind !== 'price') return fracStr(f);
  const neg = sign(f) < 0;
  const mag = neg ? { n: -f.n, d: f.d } : f;
  return `${neg ? MINUS : ''}Rp${fracStr(mag)}`;
}

/** True when the value makes sense for the quantity (used to colour tags). */
export function valueOk(q: Pick<Quantity, 'kind'>, f: Frac): boolean {
  switch (q.kind) {
    case 'price':
      return sign(f) > 0 && isInt(f);
    case 'count':
      return sign(f) >= 0 && isInt(f);
    case 'age':
      return sign(f) >= 0 && isInt(f);
    case 'number':
      return isInt(f);
  }
}

/* ----------------------------------------------------------- icon runs */

export interface IconRun {
  /** icons to draw */
  icons: number;
  /** true when the run is summarised (… ×n) */
  capped: boolean;
  /** "×3", "×12", "×2,5" */
  label: string;
  /** whole, non-negative amount */
  valid: boolean;
}

/** How to draw `n` story objects: up to `max` icons, otherwise `capShow` icons + "×n". */
export function iconRun(n: number, max = 8, capShow = 5): IconRun {
  const valid = Number.isFinite(n) && Number.isInteger(n) && n >= 0;
  const label = `×${numStr(n)}`;
  if (!valid) return { icons: n > 0 ? Math.min(capShow, Math.floor(n)) : 0, capped: true, label, valid };
  if (n <= max) return { icons: n, capped: false, label, valid };
  return { icons: capShow, capped: true, label, valid };
}

/* ------------------------------------------------------------ grid fit */

export interface GridFit {
  rows: number;
  perRow: number;
  /** items drawn */
  shown: number;
  /** items that did not fit */
  hidden: number;
}

/** Splits `n` items into balanced rows of at most `perRowMax` items (max `maxRows` rows). */
export function gridFit(n: number, perRowMax: number, maxRows: number, oneRowUpTo = perRowMax): GridFit {
  const total = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  if (total === 0) return { rows: 0, perRow: 0, shown: 0, hidden: 0 };
  const shown = Math.min(total, perRowMax * maxRows);
  const rows = shown <= oneRowUpTo ? 1 : Math.min(maxRows, Math.max(2, Math.ceil(shown / perRowMax)));
  const perRow = Math.ceil(shown / rows);
  return { rows, perRow, shown, hidden: total - shown };
}

/**
 * The split (first, second) can be drawn as objects: both whole, non-negative
 * and adding up to the drawn total.
 */
export function drawableSplit(values: [Frac, Frac] | null, total: number): [number, number] | null {
  if (!values) return null;
  const [a, b] = values;
  if (!isInt(a) || !isInt(b) || sign(a) < 0 || sign(b) < 0) return null;
  if (a.n + b.n !== total) return null;
  return [a.n, b.n];
}

/** Σ coef·value as exact text pieces, e.g. "3 × Rp5.000 = Rp15.000". */
export function productText(count: number, q: Pick<Quantity, 'kind'>, f: Frac): { expr: string; result: Frac } {
  const result = mul(fromNumber(count), f);
  const v = valueText(q, f);
  return { expr: `${numStr(count)} × ${sign(f) < 0 ? `(${v})` : v}`, result };
}

/** Exact Σ coef_i · v_i. */
export function weightedSum(coef: [number, number], values: [Frac, Frac]): Frac {
  return add(mul(fromNumber(coef[0]), values[0]), mul(fromNumber(coef[1]), values[1]));
}

export const sameValue = (f: Frac, v: number) => fEq(f, fromNumber(v));

/* -------------------------------------------------------- word wrapping */

/** Greedy word wrap by character count (SVG has no text wrapping). */
export function wrapText(text: string, maxChars: number, maxLines = 3): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > maxChars && cur) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = `${kept[maxLines - 1].replace(/[.,;:]?$/, '')}…`;
    return kept;
  }
  return lines;
}

/* ------------------------------------------------------ equation strips */

export type StripKind = 'num' | 'x' | 'y' | 'op' | 'blank';
export interface StripTok {
  t: string;
  k: StripKind;
}

const typed = (s: string) => s.trim();

/** Tokens of the student's typed row "a x + b y = c" for the canvas strip. */
export function stripTokens(row: RowText): StripTok[] {
  const out: StripTok[] = [];
  const coef = (raw: string, v: 'x' | 'y', first: boolean) => {
    const t = typed(raw);
    if (t === '') {
      if (!first) out.push({ t: '+', k: 'op' });
      out.push({ t: '□', k: 'blank' });
    } else {
      const neg = t.startsWith('-') || t.startsWith(MINUS);
      const body = neg ? t.slice(1) : t;
      if (first) {
        if (neg) out.push({ t: MINUS, k: 'op' });
      } else out.push({ t: neg ? MINUS : '+', k: 'op' });
      const n = parseNum(body);
      // "1x" is written "x" in algebra
      if (!(n === 1 && body.length === 1)) out.push({ t: body, k: 'num' });
    }
    out.push({ t: v, k: v });
  };
  coef(row.a, 'x', true);
  coef(row.b, 'y', false);
  out.push({ t: '=', k: 'op' });
  const c = typed(row.c);
  out.push(c === '' ? { t: '□', k: 'blank' } : { t: c.replace('-', MINUS), k: 'num' });
  return out;
}

/* ---------------------------------------------------------- art state */

export interface RowStrip {
  tokens: StripTok[];
  status: RowStatus;
}

export interface ArtState {
  step: 1 | 2 | 3;
  /** variable linked to an unknown quantity id (only valid choices) */
  varOf: Record<string, Var | undefined>;
  /** solved values in scenario order (unknowns[0], unknowns[1]) */
  values: [Frac, Frac] | null;
  verdict: Verdict | null;
  /** short reason shown with a negative verdict */
  reason: string | null;
  /** student rows (step ≥ 2) */
  strips: [RowStrip, RowStrip] | null;
  /** statement i is satisfied by the solved values */
  stmtOk: [boolean, boolean] | null;
}

export function artState(d: MasalahDerived): ArtState {
  const varOf: Record<string, Var | undefined> = {};
  (['x', 'y'] as Var[]).forEach((v) => {
    const id = d.progress.vars[v];
    if (id && d.varCheck[v] === 'ok') varOf[id] = v;
  });
  const values = d.solved && d.report?.values ? d.report.values : null;
  const strips: ArtState['strips'] =
    d.step >= 2
      ? ([0, 1].map((i) => ({ tokens: stripTokens(d.progress.rows[i]), status: d.rowChecks?.[i].status ?? 'empty' })) as [RowStrip, RowStrip])
      : null;
  const stmtOk: ArtState['stmtOk'] = values
    ? [d.model.statements[0].verify(values[0], values[1]).ok, d.model.statements[1].verify(values[0], values[1]).ok]
    : null;
  const bad = d.report?.items.find((i) => i.tone === 'bad') ?? d.report?.items.find((i) => i.tone === 'warn');
  return {
    step: d.step,
    varOf,
    values,
    verdict: d.solved && d.report ? d.report.verdict : null,
    reason: d.solved && d.report && d.report.verdict !== 'masuk-akal' && bad ? bad.title : null,
    strips,
    stmtOk,
  };
}

/** Graph-space label of a point with exact coordinates: "(5.000, 2.000)". */
export function pointText(x: Frac, y: Frac): string {
  return `(${fracStr(x)}, ${fracStr(y)})`;
}

/** Approximate rendered width (px) of a label at `size` (Google Sans semibold). */
export function approxWidth(text: string, size: number): number {
  return text.length * size * 0.56;
}

/* ------------------------------------------------------------ graph view */

/** The student's correct rows (in typed form) that can be drawn on the graph. */
export function graphEquations(d: Pick<MasalahDerived, 'typed' | 'rowGood'>): [LinearEq | null, LinearEq | null] {
  return [0, 1].map((i) => {
    const t = d.typed[i];
    return d.rowGood[i] && t.a !== null && t.b !== null && t.c !== null ? { a: t.a, b: t.b, c: t.c } : null;
  }) as [LinearEq | null, LinearEq | null];
}

/**
 * Points the graph view should frame: the origin, both axis intercepts of every
 * drawn line and the intersection. Empty when nothing is drawn.
 */
export function framePoints(eqs: Array<LinearEq | null>, solution: { x: Frac; y: Frac } | null): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  for (const e of eqs) {
    if (!e) continue;
    const i = intercepts(e);
    if (i.x) pts.push([toNumber(i.x), 0]);
    if (i.y) pts.push([0, toNumber(i.y)]);
  }
  if (pts.length === 0) return [];
  pts.push([0, 0]);
  if (solution) pts.push([toNumber(solution.x), toNumber(solution.y)]);
  return pts;
}

export interface FitInsets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** Default HUD-safe insets of the graph view: top pill + toggle row, dock. */
export const GRAPH_INSETS: FitInsets = { top: 132, bottom: 104, left: 56, right: 40 };

/** HUD-safe insets, also clearing the bottom-sheet inspector on portrait tablets. */
export function graphInsets(plane: { w: number; h: number }, inspectorOpen: boolean): FitInsets {
  const sheet = plane.w <= 840 && plane.h > plane.w;
  if (!sheet) return GRAPH_INSETS;
  return { ...GRAPH_INSETS, bottom: 74 + (inspectorOpen ? 0.4 * plane.h : 52) + 24 };
}

/**
 * Board view that fits `points` inside the HUD-safe box of the free area
 * (instead of the plain centre), with `pad` relative margin around them.
 */
export function fitView(
  points: Array<[number, number]>,
  plane: { w: number; h: number; freeW: number },
  ins: FitInsets = GRAPH_INSETS,
  pad = 0.1,
  minSpan = 8,
  maxSpan = 2e6,
): BoardView {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of points) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x);
    y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  if (!Number.isFinite(x0)) return { cx: 0, cy: 0, spanX: 20 };
  const bw = Math.max(80, plane.freeW - ins.left - ins.right);
  const bh = Math.max(80, plane.h - ins.top - ins.bottom);
  const dx = Math.max(x1 - x0, 1e-9) * (1 + 2 * pad);
  const dy = Math.max(y1 - y0, 1e-9) * (1 + 2 * pad);
  let ppu = Math.min(bw / dx, bh / dy);
  const spanX = Math.min(maxSpan, Math.max(minSpan, plane.freeW / ppu));
  ppu = plane.freeW / spanX;
  const bcx = ins.left + bw / 2;
  const bcy = ins.top + bh / 2;
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2;
  return { cx: mx - (bcx - plane.freeW / 2) / ppu, cy: my - (plane.h / 2 - bcy) / ppu, spanX };
}

/** Plain-text substitution of the solved values into a teka-teki clue. */
export function relationCheckText(r: Relation, A: Frac, B: Frac): string {
  const F = fromNumber;
  const a = parenStr(A), b = parenStr(B);
  const n = numStr(r.n), k = numStr(r.k);
  switch (r.kind) {
    case 'jumlah':
      return `${a} + ${b} = ${fracStr(add(A, B))}`;
    case 'selisih':
      return `${a} − ${b} = ${fracStr(add(A, mul(F(-1), B)))}`;
    case 'kelipatan': {
      const rhs = add(mul(F(r.k), B), F(r.s));
      const tail = r.s > 0 ? ` + ${numStr(r.s)}` : r.s < 0 ? ` − ${numStr(-r.s)}` : '';
      return `${k} × ${b}${tail} = ${fracStr(rhs)}`;
    }
    case 'lalu':
    case 'akan': {
      const d = F(r.kind === 'lalu' ? -r.n : r.n);
      const op = r.kind === 'lalu' ? '−' : '+';
      return `${a} ${op} ${n} = ${fracStr(add(A, d))};  ${k} × (${b} ${op} ${n}) = ${fracStr(mul(F(r.k), add(B, d)))}`;
    }
    case 'kombinasi':
      return `${k} × ${a} + ${n} × ${b} = ${fracStr(add(mul(F(r.k), A), mul(F(r.n), B)))}`;
  }
}
