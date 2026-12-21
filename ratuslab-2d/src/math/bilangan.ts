/* ============================================================================
 * Deterministic number engine for whole numbers 0…100 (RatusLab PRD §5):
 * Indonesian number words (baku), place values (puluhan & satuan, ratusan
 * only for 100), expanded form, the tens-first comparison stepper, the
 * hundred chart patterns and the digit swap.
 * ========================================================================== */

export const MAX = 100;

export type PlaceId = 'ratusan' | 'puluhan' | 'satuan';

export interface Place {
  id: PlaceId;
  label: string;
  value: number;
  color: string;
  tint: string;
}

/** Colour code used in every module (PRD §4). */
export const PLACES: Place[] = [
  { id: 'ratusan', label: 'Ratusan', value: 100, color: '#7C3AED', tint: '#ede9fe' },
  { id: 'puluhan', label: 'Puluhan', value: 10, color: '#16A34A', tint: '#dcfce7' },
  { id: 'satuan', label: 'Satuan', value: 1, color: '#EA580C', tint: '#ffedd5' },
];

export const PLACE: Record<PlaceId, Place> = Object.fromEntries(PLACES.map((p) => [p.id, p])) as Record<PlaceId, Place>;

export const clamp = (n: number) => Math.max(0, Math.min(MAX, Math.round(n)));

export const DIGIT = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan'];

/** A piece of a number's name, tagged with the place it belongs to (for colour highlighting). */
export interface WordPart {
  text: string;
  place: PlaceId;
}

/** Name of n (0…100) split by place: 73 → [{tujuh puluh, puluhan}, {tiga, satuan}]. */
export function wordParts(n: number): WordPart[] {
  n = clamp(n);
  if (n === 0) return [{ text: 'nol', place: 'satuan' }];
  if (n === 100) return [{ text: 'seratus', place: 'ratusan' }];
  if (n < 10) return [{ text: DIGIT[n], place: 'satuan' }];
  if (n === 10) return [{ text: 'sepuluh', place: 'puluhan' }];
  if (n === 11) return [{ text: 'sebelas', place: 'puluhan' }];
  // 12…19: "dua belas" names the tens and the ones together
  if (n < 20) return [{ text: `${DIGIT[n - 10]} belas`, place: 'puluhan' }];
  const p = Math.floor(n / 10);
  const s = n % 10;
  const out: WordPart[] = [{ text: `${DIGIT[p]} puluh`, place: 'puluhan' }];
  if (s > 0) out.push({ text: DIGIT[s], place: 'satuan' });
  return out;
}

/** 46 → "empat puluh enam", 100 → "seratus", 11 → "sebelas". */
export function numberToIndonesianWords(n: number): string {
  return wordParts(n)
    .map((p) => p.text)
    .join(' ');
}

export function formatNumber(n: number): string {
  return String(Math.round(n));
}

export interface Decomposition {
  ratusan: number;
  puluhan: number;
  satuan: number;
}

export function decompose(n: number): Decomposition {
  n = clamp(n);
  return { ratusan: Math.floor(n / 100), puluhan: Math.floor((n % 100) / 10), satuan: n % 10 };
}

export function compose(d: Partial<Decomposition>): number {
  return (d.ratusan ?? 0) * 100 + (d.puluhan ?? 0) * 10 + (d.satuan ?? 0);
}

/** Places shown for n: puluhan & satuan, plus ratusan only for 100. */
export function placesOf(n: number): Place[] {
  return n >= 100 ? PLACES : PLACES.slice(1);
}

/** Expanded form terms (non-zero by default): 57 → [50, 7]; with zeros 40 → [40, 0]. */
export function expandedTerms(n: number, keepZeros = false): Array<{ place: PlaceId; digit: number; value: number }> {
  const d = decompose(n);
  const all = placesOf(n).map((p) => ({ place: p.id, digit: d[p.id], value: d[p.id] * p.value }));
  const out = keepZeros ? all : all.filter((t) => t.digit > 0);
  return out.length ? out : [{ place: 'satuan', digit: 0, value: 0 }];
}

/** "57 = 50 + 7" → returns "50 + 7" */
export function expandedForm(n: number, keepZeros = false): string {
  return expandedTerms(n, keepZeros)
    .map((t) => formatNumber(t.value))
    .join(' + ');
}

/** "5 puluhan + 7 satuan" */
export function expandedWords(n: number): string {
  return expandedTerms(n)
    .map((t) => `${t.digit} ${t.place}`)
    .join(' + ');
}

/** The digit at a place and its value: digitInfo(57, 'puluhan') → { digit: 5, value: 50 }. */
export function digitInfo(n: number, place: PlaceId) {
  const d = decompose(n)[place];
  return { digit: d, value: d * PLACE[place].value, placeLabel: PLACE[place].label };
}

/** Tukar Posisi Digit: 38 ↔ 83, 5 (= 05) → 50, 40 → 4 (04). null for 100. */
export function swapDigits(n: number): number | null {
  n = clamp(n);
  if (n >= 100) return null;
  const { puluhan, satuan } = decompose(n);
  return satuan * 10 + puluhan;
}

/* ------------------------------------------------------------- comparison */

export type Op = '<' | '>' | '=';

export interface CompareStep {
  place: PlaceId;
  a: number;
  b: number;
  /** value of the digits at that place (e.g. 40 vs 50) */
  av: number;
  bv: number;
  same: boolean;
}

export interface Comparison {
  op: Op;
  steps: CompareStep[];
  /** place that decided it (null when equal) */
  deciding: PlaceId | null;
  sentence: string;
}

/** Tens first, then ones (ratusan first only when one of them is 100); stops at the first difference. */
export function compareStepwise(a: number, b: number): Comparison {
  a = clamp(a);
  b = clamp(b);
  const da = decompose(a);
  const db = decompose(b);
  const steps: CompareStep[] = [];
  let deciding: PlaceId | null = null;
  for (const p of PLACES) {
    if (p.id === 'ratusan' && a < 100 && b < 100) continue;
    const s: CompareStep = { place: p.id, a: da[p.id], b: db[p.id], av: da[p.id] * p.value, bv: db[p.id] * p.value, same: da[p.id] === db[p.id] };
    steps.push(s);
    if (!s.same) {
      deciding = p.id;
      break;
    }
  }
  const op: Op = a < b ? '<' : a > b ? '>' : '=';
  return { op, steps, deciding, sentence: comparisonSentence(a, b, op) };
}

export const OP_WORD: Record<Op, string> = { '<': 'lebih kecil dari', '>': 'lebih besar dari', '=': 'sama dengan' };

export function comparisonSentence(a: number, b: number, op: Op = a < b ? '<' : a > b ? '>' : '='): string {
  return `${formatNumber(a)} ${OP_WORD[op]} ${formatNumber(b)}`;
}

/* --------------------------------------------------------------- ordering */

export function sortAsc(ns: number[]): number[] {
  return [...ns].sort((x, y) => x - y);
}

export type OrderDir = 'naik' | 'turun';

/** Is the sequence ordered (naik: smallest → largest, turun: largest → smallest)? Ties allowed. */
export function isOrdered(ns: number[], dir: OrderDir): boolean {
  for (let i = 1; i < ns.length; i++) {
    if (dir === 'naik' ? ns[i] < ns[i - 1] : ns[i] > ns[i - 1]) return false;
  }
  return true;
}

/* ------------------------------------------------------------- number line */

export interface LineWindow {
  /** tick step: 10 (whole line 0–100) or 1 (zoomed tens range, e.g. 40–50) */
  step: 10 | 1;
  from: number;
  to: number;
}

/** The window shown at a zoom step around a focus value. */
export function lineWindow(step: 10 | 1, focus: number): LineWindow {
  focus = clamp(focus);
  if (step === 10) return { step, from: 0, to: 100 };
  const from = Math.min(90, Math.floor(focus / 10) * 10);
  return { step, from, to: from + 10 };
}

export function ticks(w: LineWindow): number[] {
  const out: number[] = [];
  for (let v = w.from; v <= w.to; v += w.step) out.push(v);
  return out;
}

/* ----------------------------------------------------------- hundred chart */

/** Skip-count pattern on the 1–100 chart: +2 → 2, 4, … 100; +5 → 5, 10, …; start lets +2 begin at 1. */
export function skipSeries(step: number, start = step): number[] {
  const out: number[] = [];
  for (let v = start; v <= 100; v += step) if (v >= 1) out.push(v);
  return out;
}

/** Row / column (0-based) of n on the 10 × 10 chart (1 at top-left, 100 at bottom-right). */
export function chartCell(n: number): { row: number; col: number } {
  return { row: Math.floor((n - 1) / 10), col: (n - 1) % 10 };
}

/** Chart neighbours (null at the chart edge): kiri −1, kanan +1, atas −10, bawah +10. */
export function neighbours(n: number): { kiri: number | null; kanan: number | null; atas: number | null; bawah: number | null } {
  const { col } = chartCell(n);
  return {
    kiri: col > 0 ? n - 1 : null,
    kanan: col < 9 ? n + 1 : null,
    atas: n - 10 >= 1 ? n - 10 : null,
    bawah: n + 10 <= 100 ? n + 10 : null,
  };
}

/** Counting with bundles: 43 → ["10", "20", "30", "40", "41", "42", "43"]. */
export function bundleCountSteps(n: number): number[] {
  n = clamp(n);
  const tens = Math.floor(n / 10);
  const out: number[] = [];
  for (let i = 1; i <= tens; i++) out.push(i * 10);
  for (let v = tens * 10 + 1; v <= n; v++) out.push(v);
  return out;
}

/* -------------------------------------------------------------- words in */

/** Word pieces a learner can pick to build a name (Nama → Lambang). */
export const WORD_PIECES = {
  puluhan: ['sepuluh', 'sebelas', 'dua belas', 'tiga belas', 'empat belas', 'lima belas', 'enam belas', 'tujuh belas', 'delapan belas', 'sembilan belas', 'dua puluh', 'tiga puluh', 'empat puluh', 'lima puluh', 'enam puluh', 'tujuh puluh', 'delapan puluh', 'sembilan puluh', 'seratus'],
  satuan: ['satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan'],
} as const;

/** Value of a picked name (puluhan piece, satuan piece; either may be empty). */
export function valueOfPieces(p: string | null, s: string | null): number {
  let pv = 0;
  if (p) {
    if (p === 'seratus') return 100;
    if (p === 'sepuluh') pv = 10;
    else if (p === 'sebelas') pv = 11;
    else if (p.endsWith(' belas')) pv = 10 + DIGIT.indexOf(p.replace(' belas', ''));
    else pv = DIGIT.indexOf(p.replace(' puluh', '')) * 10;
  }
  // "sepuluh", "sebelas"…"sembilan belas" already include the ones
  const sv = s && !(p && (p === 'sepuluh' || p.includes('belas') || p === 'sebelas')) ? DIGIT.indexOf(s) : 0;
  return pv + sv;
}
