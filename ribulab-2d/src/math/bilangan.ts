/* ============================================================================
 * Deterministic number engine for whole numbers 0…1.000 (PRD §5):
 * Indonesian number words (baku), place values, expanded form, the
 * column-by-column comparison stepper and the digit-card maker.
 * ========================================================================== */

export const MAX = 1000;

export type PlaceId = 'ribuan' | 'ratusan' | 'puluhan' | 'satuan';

export interface Place {
  id: PlaceId;
  label: string;
  value: number;
  color: string;
  tint: string;
}

/** Colour code used in every module (PRD §4). */
export const PLACES: Place[] = [
  { id: 'ribuan', label: 'Ribuan', value: 1000, color: '#7C3AED', tint: '#ede9fe' },
  { id: 'ratusan', label: 'Ratusan', value: 100, color: '#2563EB', tint: '#dbeafe' },
  { id: 'puluhan', label: 'Puluhan', value: 10, color: '#16A34A', tint: '#dcfce7' },
  { id: 'satuan', label: 'Satuan', value: 1, color: '#EA580C', tint: '#ffedd5' },
];

export const PLACE: Record<PlaceId, Place> = Object.fromEntries(PLACES.map((p) => [p.id, p])) as Record<PlaceId, Place>;

export const clamp = (n: number) => Math.max(0, Math.min(MAX, Math.round(n)));

const DIGIT = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan'];

/** A piece of a number's name, tagged with the place it belongs to (for colour highlighting). */
export interface WordPart {
  text: string;
  place: PlaceId;
}

/** Name of n (0…1000) split by place: 405 → [{empat ratus, ratusan}, {lima, satuan}]. */
export function wordParts(n: number): WordPart[] {
  n = clamp(n);
  if (n === 0) return [{ text: 'nol', place: 'satuan' }];
  if (n === 1000) return [{ text: 'seribu', place: 'ribuan' }];
  const parts: WordPart[] = [];
  const r = Math.floor(n / 100);
  const rest = n % 100;
  if (r > 0) parts.push({ text: r === 1 ? 'seratus' : `${DIGIT[r]} ratus`, place: 'ratusan' });
  if (rest === 0) return parts;
  if (rest < 10) {
    parts.push({ text: DIGIT[rest], place: 'satuan' });
  } else if (rest === 10) {
    parts.push({ text: 'sepuluh', place: 'puluhan' });
  } else if (rest === 11) {
    parts.push({ text: 'sebelas', place: 'puluhan' });
  } else if (rest < 20) {
    // 12…19: "dua belas" names the tens and the ones together
    parts.push({ text: `${DIGIT[rest - 10]} belas`, place: 'puluhan' });
  } else {
    const p = Math.floor(rest / 10);
    const s = rest % 10;
    parts.push({ text: `${DIGIT[p]} puluh`, place: 'puluhan' });
    if (s > 0) parts.push({ text: DIGIT[s], place: 'satuan' });
  }
  return parts;
}

/** 405 → "empat ratus lima", 1000 → "seribu", 111 → "seratus sebelas". */
export function numberToIndonesianWords(n: number): string {
  return wordParts(n)
    .map((p) => p.text)
    .join(' ');
}

/** 1000 → "1.000" (Indonesian thousands dot). */
export function formatNumber(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export interface Decomposition {
  ribuan: number;
  ratusan: number;
  puluhan: number;
  satuan: number;
}

export function decompose(n: number): Decomposition {
  n = clamp(n);
  return {
    ribuan: Math.floor(n / 1000),
    ratusan: Math.floor((n % 1000) / 100),
    puluhan: Math.floor((n % 100) / 10),
    satuan: n % 10,
  };
}

export function compose(d: Partial<Decomposition>): number {
  return (d.ribuan ?? 0) * 1000 + (d.ratusan ?? 0) * 100 + (d.puluhan ?? 0) * 10 + (d.satuan ?? 0);
}

/** Places shown for n: always ratusan…satuan, ribuan only for 1.000. */
export function placesOf(n: number): Place[] {
  return n >= 1000 ? PLACES : PLACES.slice(1);
}

/** Expanded form terms (non-zero by default): 684 → [600, 80, 4]; with zeros 405 → [400, 0, 5]. */
export function expandedTerms(n: number, keepZeros = false): Array<{ place: PlaceId; digit: number; value: number }> {
  const d = decompose(n);
  const all = placesOf(n).map((p) => ({ place: p.id, digit: d[p.id], value: d[p.id] * p.value }));
  const out = keepZeros ? all : all.filter((t) => t.digit > 0);
  return out.length ? out : [{ place: 'satuan', digit: 0, value: 0 }];
}

/** "684 = 600 + 80 + 4" */
export function expandedForm(n: number, keepZeros = false): string {
  return expandedTerms(n, keepZeros)
    .map((t) => formatNumber(t.value))
    .join(' + ');
}

/** "6 ratusan + 8 puluhan + 4 satuan" */
export function expandedWords(n: number): string {
  return expandedTerms(n)
    .map((t) => `${t.digit} ${t.place}`)
    .join(' + ');
}

/** The digit at a place and its value: digitInfo(684, 'ratusan') → { digit: 6, value: 600 }. */
export function digitInfo(n: number, place: PlaceId) {
  const d = decompose(n)[place];
  return { digit: d, value: d * PLACE[place].value, placeLabel: PLACE[place].label };
}

/* ------------------------------------------------------------- comparison */

export type Op = '<' | '>' | '=';

export interface CompareStep {
  place: PlaceId;
  a: number;
  b: number;
  /** value of the digits at that place (e.g. 300 vs 300) */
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

/** Column-by-column comparison from the largest place down (stops at the first difference). */
export function compareStepwise(a: number, b: number): Comparison {
  a = clamp(a);
  b = clamp(b);
  const da = decompose(a);
  const db = decompose(b);
  const steps: CompareStep[] = [];
  let deciding: PlaceId | null = null;
  for (const p of PLACES) {
    if (p.id === 'ribuan' && a < 1000 && b < 1000) continue;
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
  /** tick step: 100 (wide), 10 (middle) or 1 (close) */
  step: 100 | 10 | 1;
  from: number;
  to: number;
}

/** The window shown at a zoom step around a focus value. */
export function lineWindow(step: 100 | 10 | 1, focus: number): LineWindow {
  focus = clamp(focus);
  if (step === 100) return { step, from: 0, to: 1000 };
  if (step === 10) {
    const from = Math.min(900, Math.floor(focus / 100) * 100);
    return { step, from, to: from + 100 };
  }
  // close zoom: a 20-wide window aligned to tens (e.g. 380–400)
  let from = Math.floor(focus / 10) * 10;
  if (focus % 10 < 5) from -= 10;
  from = Math.max(0, Math.min(980, from));
  return { step, from, to: from + 20 };
}

export function ticks(w: LineWindow): number[] {
  const out: number[] = [];
  for (let v = w.from; v <= w.to; v += w.step) out.push(v);
  return out;
}

/* ---------------------------------------------------------- digit cards */

/** Largest number from the digit cards (e.g. 3,0,7 → 730). */
export function largestFrom(digits: number[]): number {
  return Number([...digits].sort((a, b) => b - a).join('')) || 0;
}

/** Smallest number using all cards that does not start with 0 (3,0,7 → 307); null if impossible. */
export function smallestFrom(digits: number[]): number | null {
  const s = [...digits].sort((a, b) => a - b);
  if (s.length > 1) {
    const firstNonZero = s.findIndex((d) => d > 0);
    if (firstNonZero < 0) return null;
    const [lead] = s.splice(firstNonZero, 1);
    return Number([lead, ...s].join(''));
  }
  return s[0] ?? null;
}

/** All distinct numbers that use every card once and have no leading zero. */
export function allArrangements(digits: number[]): number[] {
  const out = new Set<number>();
  const rec = (rest: number[], acc: number[]) => {
    if (!rest.length) {
      if (acc.length > 1 && acc[0] === 0) return;
      out.add(Number(acc.join('')));
      return;
    }
    rest.forEach((d, i) => rec([...rest.slice(0, i), ...rest.slice(i + 1)], [...acc, d]));
  };
  rec(digits, []);
  return sortAsc([...out]);
}

/* -------------------------------------------------------------- words in */

/** Word pieces a learner can pick to build a name (Mode Nama). */
export const WORD_PIECES = {
  ratusan: ['seratus', 'dua ratus', 'tiga ratus', 'empat ratus', 'lima ratus', 'enam ratus', 'tujuh ratus', 'delapan ratus', 'sembilan ratus'],
  puluhan: ['sepuluh', 'sebelas', 'dua belas', 'tiga belas', 'empat belas', 'lima belas', 'enam belas', 'tujuh belas', 'delapan belas', 'sembilan belas', 'dua puluh', 'tiga puluh', 'empat puluh', 'lima puluh', 'enam puluh', 'tujuh puluh', 'delapan puluh', 'sembilan puluh'],
  satuan: ['satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan'],
} as const;

/** Value of a picked name (ratusan piece, puluhan piece, satuan piece; any may be empty). */
export function valueOfPieces(r: string | null, p: string | null, s: string | null): number {
  const rv = r ? (r === 'seratus' ? 1 : DIGIT.indexOf(r.replace(' ratus', ''))) * 100 : 0;
  let pv = 0;
  if (p) {
    if (p === 'sepuluh') pv = 10;
    else if (p === 'sebelas') pv = 11;
    else if (p.endsWith(' belas')) pv = 10 + DIGIT.indexOf(p.replace(' belas', ''));
    else pv = DIGIT.indexOf(p.replace(' puluh', '')) * 10;
  }
  // "sebelas"…"sembilan belas" already include the ones
  const sv = s && !(p && (p === 'sepuluh' || p.includes('belas') || p === 'sebelas')) ? DIGIT.indexOf(s) : 0;
  return rv + pv + sv;
}
