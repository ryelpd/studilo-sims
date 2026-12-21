/* ============================================================================
 * Modul 3 "Keranjang Ambil, Lompat Mundur & Selisih" (PRD §3): pure logic.
 *  - 3A Petik & Ambil (take away): which tray slots are taken, the live
 *    sentence "8 − 3 = 5" and its kebalikan "5 + 3 = 8".
 *  - 3B Katak Lompat Mundur (counting back): stones visited, spoken count.
 *  - 3C Bandingkan Barisan (selisih): paired columns and the unpaired ones.
 * Tested in kurang.test.ts.
 * ========================================================================== */

import { MAX, SYM, addSpoken, clamp, countBack, countOn, difference, numberWord, subSpoken } from './hitung';

/** Roles of the parts of a colour-coded sentence (mapped to colours by the HUD / stage). */
export type PartRole = 'awal' | 'ambil' | 'sisa' | 'op' | 'a' | 'b' | 'selisih';
export interface Part {
  text: string;
  role: PartRole;
}

const op = (text: string): Part => ({ text, role: 'op' });

/* ------------------------------------------------------------ 3A ambil --- */

/** Clean a list of taken slots: unique, inside 0…start−1, order kept. */
export function cleanTaken(taken: number[], start: number): number[] {
  const seen = new Set<number>();
  return taken.filter((i) => Number.isInteger(i) && i >= 0 && i < start && !seen.has(i) && (seen.add(i), true));
}

/** Slot that "Ambil 1" takes next: the highest slot still on the tray (or null when habis). */
export function nextToTake(taken: number[], start: number): number | null {
  const t = new Set(taken);
  for (let i = start - 1; i >= 0; i--) if (!t.has(i)) return i;
  return null;
}

/** Live take-away numbers: start, taken, remaining (never below 0). */
export function takeAway(start: number, takenCount: number) {
  const s = clamp(start, 0, MAX);
  const k = clamp(takenCount, 0, s);
  return { start: s, taken: k, remaining: s - k, habis: s - k === 0 };
}

/** "8 − 3 = 5" as coloured parts: start (awal), taken (ambil), remaining (sisa). */
export function subParts(start: number, taken: number): Part[] {
  return [{ text: String(start), role: 'awal' }, op(SYM.minus), { text: String(taken), role: 'ambil' }, op(SYM.eq), { text: String(start - taken), role: 'sisa' }];
}

/** Kebalikan "5 + 3 = 8": what was left plus what comes back is the start. */
export function reverseParts(start: number, taken: number): Part[] {
  return [{ text: String(start - taken), role: 'sisa' }, op(SYM.plus), { text: String(taken), role: 'ambil' }, op(SYM.eq), { text: String(start), role: 'awal' }];
}

export const partsText = (p: Part[]) => p.map((x) => x.text).join(' ');

/** What the narrator says after a take / return in 3A. */
export function takeSpoken(start: number, taken: number) {
  const r = start - taken;
  return `${subSpoken(start, taken)}.${r === 0 ? ' Habis!' : ` Sisa ${numberWord(r)}.`}`;
}

export function reverseSpoken(start: number, taken: number) {
  return `${addSpoken(start - taken, taken)}. Kebalikan dari ${subSpoken(start, taken)}.`;
}

/**
 * Tray slots (2 rows × 5, top row first, like a ten-frame) for n objects,
 * centred at (0, 0): returns offsets in world units.
 */
export function traySlot(i: number, n: number, dx = 150, dy = 158) {
  const rows = n > 5 ? 2 : 1;
  const row = Math.floor(i / 5);
  const inRow = rows === 2 && row === 1 ? n - 5 : Math.min(n, 5);
  const col = i % 5;
  // keep the top row full width (ten-frame), centre a short single row
  const cols = rows === 2 ? 5 : inRow;
  return { x: (col - (cols - 1) / 2) * dx, y: rows === 2 ? (row - 0.5) * dy : 0 };
}

/** Pile position of the k-th taken object in the basket mouth (offsets from the rim centre). */
export function basketSlot(k: number) {
  const row = Math.floor(k / 5); // back row first, then the front row
  const col = [2, 1, 3, 0, 4][k % 5]; // fill from the middle out
  const jitter = [-6, 8, -3, 5, -8][col];
  return { x: (col - 2) * 62 + (row ? 22 : 0) + jitter, y: row ? 24 : -16 + (col % 2) * 6, rot: [-12, 8, -4, 14, -8][col] + (row ? 6 : 0) };
}

/* ----------------------------------------------------------- 3B katak --- */

/** Stones the frog lands on when it hops back `n` from `start` (stops at 0). */
export const frogTrail = (start: number, n: number) => countBack(clamp(start), Math.max(0, Math.round(n)));

/** Stones visited hopping forward again (kebalikan 5 + 3 = 8). */
export const frogTrailForward = (from: number, n: number) => countOn(clamp(from), Math.max(0, Math.round(n)));

/** "delapan… tujuh, enam, lima" */
export function countBackWords(start: number, n: number) {
  const t = frogTrail(start, n);
  return t.length ? `${numberWord(start)}… ${t.map(numberWord).join(', ')}` : numberWord(start);
}

/** Quadratic arc between two stones (x0 → x1) at height y, peaking `h` above. */
export function hopArc(x0: number, x1: number, y: number, h = 110) {
  return `M ${x0} ${y} Q ${(x0 + x1) / 2} ${y - 2 * h} ${x1} ${y}`;
}

/** Point on that arc at t ∈ [0, 1] (for the hopping frog). */
export function hopPoint(x0: number, x1: number, y: number, h: number, t: number) {
  const u = Math.max(0, Math.min(1, t));
  return { x: x0 + (x1 - x0) * u, y: y - 4 * h * u * (1 - u) };
}

/* ------------------------------------------------------- 3C banding --- */

/** Paired rows: who is longer, how many pairs, the sentence "8 − 5 = 3". */
export function selisih(top: number, bottom: number) {
  const a = clamp(top);
  const b = clamp(bottom);
  const d = difference(a, b);
  const big = Math.max(a, b);
  const small = Math.min(a, b);
  return { top: a, bottom: b, paired: d.paired, extra: d.extra, more: d.more as 'atas' | 'bawah' | null, big, small };
}

/** "8 − 5 = 3" coloured by row (the bigger row first), the difference last. */
export function selisihParts(top: number, bottom: number): Part[] {
  const s = selisih(top, bottom);
  const bigRole: PartRole = s.more === 'bawah' ? 'b' : 'a';
  const smallRole: PartRole = bigRole === 'a' ? 'b' : 'a';
  return [{ text: String(s.big), role: bigRole }, op(SYM.minus), { text: String(s.small), role: smallRole }, op(SYM.eq), { text: String(s.extra), role: 'selisih' }];
}

/** Kebalikan of a selisih: the shorter row plus the difference makes the longer row. */
export function selisihReverseParts(top: number, bottom: number): Part[] {
  const s = selisih(top, bottom);
  const bigRole: PartRole = s.more === 'bawah' ? 'b' : 'a';
  const smallRole: PartRole = bigRole === 'a' ? 'b' : 'a';
  return [{ text: String(s.small), role: smallRole }, op(SYM.plus), { text: String(s.extra), role: 'selisih' }, op(SYM.eq), { text: String(s.big), role: bigRole }];
}

export function selisihSpoken(top: number, bottom: number, nameA: string, nameB: string) {
  const s = selisih(top, bottom);
  if (s.extra === 0) return `Semua punya pasangan. ${numberWord(s.top)} dan ${numberWord(s.bottom)} sama banyak. Selisihnya nol.`;
  const who = s.more === 'atas' ? nameA : nameB;
  return `Ada ${numberWord(s.extra)} ${who} yang tidak punya pasangan. ${subSpoken(s.big, s.small)}. Selisihnya ${numberWord(s.extra)}.`;
}

/**
 * X of the i-th object in a row of n. Paired (lined up): fixed columns of
 * `gap` from x0. Loose (before "Pasangkan!"): spread over the whole width so
 * a short row can look as long as a long one.
 */
export function rowX(i: number, n: number, lined: boolean, x0: number, gap: number, width: number) {
  if (lined || n <= 1) return x0 + i * gap;
  return x0 + (i * width) / (n - 1);
}
