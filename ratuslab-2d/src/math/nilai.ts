import { MAX, PLACE, compose, decompose, expandedTerms, swapDigits, type PlaceId } from './bilangan';

/* ============================================================================
 * Modul 3 engine: the place-value table (Puluhan | Satuan + the special
 * Ratusan column for 100). A column may hold a non-standard count (13 satuan,
 * 10 puluhan …): that is the point of composing / decomposing. Gabung (10 → 1)
 * moves ten items into one item of the column on the left; Pecah (1 → 10)
 * does the reverse. The total never passes 100.
 * ========================================================================== */

export type Blocks = Record<PlaceId, number>;

export const EMPTY: Blocks = { ratusan: 0, puluhan: 0, satuan: 0 };

/** Most items a column can show on the table (the total cap 100 also applies). */
export const CAP: Blocks = { ratusan: 1, puluhan: 10, satuan: 20 };

/** Columns left → right on the table. */
export const ORDER: PlaceId[] = ['ratusan', 'puluhan', 'satuan'];

/** The column to the left (10 of `p` make 1 of it), or null for ratusan. */
export function higher(p: PlaceId): PlaceId | null {
  const i = ORDER.indexOf(p);
  return i > 0 ? ORDER[i - 1] : null;
}

/** The column to the right (1 of `p` breaks into 10 of it), or null for satuan. */
export function lower(p: PlaceId): PlaceId | null {
  const i = ORDER.indexOf(p);
  return i < ORDER.length - 1 ? ORDER[i + 1] : null;
}

export const totalOf = (b: Blocks) => compose(b);

/** Standard form: puluhan and satuan 0…9 (100 = 1 ratusan). */
export function isStandard(b: Blocks): boolean {
  const d = decompose(totalOf(b));
  return ORDER.every((p) => b[p] === d[p]);
}

export const standardOf = (n: number): Blocks => ({ ...decompose(n) });

export type Refusal = 'limit' | 'full' | 'empty' | 'need10' | 'top' | 'bottom' | 'khusus';

export type Result = { ok: true; blocks: Blocks } | { ok: false; reason: Refusal };

export function addBlock(b: Blocks, p: PlaceId, k = 1): Result {
  if (totalOf(b) + PLACE[p].value * k > MAX) return { ok: false, reason: p === 'ratusan' && totalOf(b) > 0 ? 'khusus' : 'limit' };
  if (b[p] + k > CAP[p]) return { ok: false, reason: 'full' };
  return { ok: true, blocks: { ...b, [p]: b[p] + k } };
}

export function removeBlock(b: Blocks, p: PlaceId, k = 1): Result {
  if (b[p] < k) return { ok: false, reason: 'empty' };
  return { ok: true, blocks: { ...b, [p]: b[p] - k } };
}

/** Set a column to a count (stepper); refuses past the cap or the 100 limit. */
export function setCount(b: Blocks, p: PlaceId, v: number): Result {
  v = Math.max(0, Math.round(v));
  return v >= b[p] ? addBlock(b, p, v - b[p]) : removeBlock(b, p, b[p] - v);
}

/** Can 10 items of `p` be joined into 1 item of the column on its left? */
export function canGabung(b: Blocks, p: PlaceId): boolean {
  const q = higher(p);
  return !!q && b[p] >= 10 && b[q] + 1 <= CAP[q];
}

/** 10 items of `p` → 1 item of the column to the left. */
export function gabung(b: Blocks, p: PlaceId, groups = 1): Result {
  const q = higher(p);
  if (!q) return { ok: false, reason: 'top' };
  if (b[p] < 10 * groups) return { ok: false, reason: 'need10' };
  if (b[q] + groups > CAP[q]) return { ok: false, reason: 'full' };
  return { ok: true, blocks: { ...b, [p]: b[p] - 10 * groups, [q]: b[q] + groups } };
}

/** 1 item of `p` → 10 items of the column to the right. */
export function pecah(b: Blocks, p: PlaceId): Result {
  const r = lower(p);
  if (!r) return { ok: false, reason: 'bottom' };
  if (b[p] < 1) return { ok: false, reason: 'empty' };
  if (b[r] + 10 > CAP[r]) return { ok: false, reason: 'full' };
  return { ok: true, blocks: { ...b, [p]: b[p] - 1, [r]: b[r] + 10 } };
}

/** One step of Rapikan: the right-most column with 10+ items and how many tens it holds. */
export function nextRegroup(b: Blocks): { place: PlaceId; groups: number } | null {
  for (let i = ORDER.length - 1; i > 0; i--) {
    const p = ORDER[i];
    if (b[p] >= 10) return { place: p, groups: Math.floor(b[p] / 10) };
  }
  return null;
}

/** All Rapikan steps (right to left) until the standard form is reached. */
export function regroupSteps(b: Blocks): Array<{ place: PlaceId; groups: number; after: Blocks }> {
  const out: Array<{ place: PlaceId; groups: number; after: Blocks }> = [];
  let cur = { ...b };
  for (let guard = 0; guard < 6; guard++) {
    const s = nextRegroup(cur);
    if (!s) break;
    const r = gabung(cur, s.place, s.groups);
    if (!r.ok) break;
    cur = r.blocks;
    out.push({ ...s, after: cur });
  }
  return out;
}

/** Items on the table as a sum: "3 puluhan + 13 satuan" (empty columns left out). */
export function blockWords(b: Blocks): string {
  const parts = ORDER.filter((p) => b[p] > 0).map((p) => `${b[p]} ${p}`);
  return parts.length ? parts.join(' + ') : '0 satuan';
}

/** Values of the columns: "30 + 13". */
export function blockValues(b: Blocks): string {
  const parts = ORDER.filter((p) => b[p] > 0).map((p) => String(b[p] * PLACE[p].value));
  return parts.length ? parts.join(' + ') : '0';
}

/**
 * Another way to make n (flexible decomposition, PRD: 43 = 3 puluhan + 13 satuan):
 * one puluhan broken into ten satuan. For 100: 10 puluhan.
 */
export function flexibleReading(n: number): string | null {
  if (n >= 100) return '100 = 10 puluhan = 100 satuan';
  if (n < 10) return null;
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  if (tens === 1) return `${n} = 1 puluhan + ${ones} satuan = ${n} satuan`;
  return `${n} = ${tens - 1} puluhan + ${ones + 10} satuan`;
}

/** Digit terms for "5 puluhan + 7 satuan": a 0 in the ones is kept for two-digit numbers (40 = 4 puluhan + 0 satuan). */
export function wordTerms(n: number) {
  if (n >= 100) return expandedTerms(n);
  if (n < 10) return expandedTerms(n, true).slice(-1);
  return expandedTerms(n, true);
}

/** Tukar Posisi Digit: the number with puluhan and satuan swapped, and how the two compare. */
export function swapInfo(n: number): { from: number; to: number; same: boolean; bigger: number; diff: number } | null {
  const to = swapDigits(n);
  if (to === null) return null;
  return { from: n, to, same: to === n, bigger: Math.max(n, to), diff: Math.abs(n - to) };
}

/** Short phrase for one number as puluhan and satuan: "3 puluhan + 8 satuan". */
export function tensOnes(n: number): string {
  const d = decompose(n);
  return `${d.puluhan} puluhan + ${d.satuan} satuan`;
}
