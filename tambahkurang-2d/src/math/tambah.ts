import { MAX, bondPairs, numberWord, tenFrameCell } from './hitung';

/* ============================================================================
 * Modul 1 — Meja Arti Penjumlahan & Bingkai Sepuluh (pure logic, tested in
 * tambah.test.ts): two baskets that never hold more than ten together, the
 * order in which their objects fill the ten-frame (left basket first), and
 * the number-bond tree (top circle split into a left and a right branch).
 * ========================================================================== */

export type Group = 'A' | 'B';

/** Can one more object go into the baskets? (total stays ≤ 10) */
export const canAdd = (a: number, b: number) => a + b < MAX;

/** Which group sits in the left basket. */
export const leftGroup = (swapped: boolean): Group => (swapped ? 'B' : 'A');

/** Counts as read left → right ("4 + 3"). */
export function sides(a: number, b: number, swapped: boolean) {
  return swapped ? { left: b, right: a, leftG: 'B' as Group, rightG: 'A' as Group } : { left: a, right: b, leftG: 'A' as Group, rightG: 'B' as Group };
}

/**
 * Ten-frame cell of the k-th object of a group once merged: the left basket
 * fills first (top row left → right), then the right basket continues.
 */
export function mergedCell(g: Group, k: number, a: number, b: number, swapped: boolean) {
  const s = sides(a, b, swapped);
  const idx = g === s.leftG ? k : s.left + k;
  return { idx, ...tenFrameCell(idx) };
}

/**
 * Pile positions inside a basket (offsets in units of one object): rows of
 * 4, 3, 2, 1 stacked upwards, centred; fills the bottom row first.
 */
export function pileSlots(count: number): Array<[number, number]> {
  const rows = [4, 3, 2, 1];
  const out: Array<[number, number]> = [];
  let r = 0;
  let left = count;
  while (left > 0 && r < rows.length) {
    const n = Math.min(rows[r], left);
    for (let i = 0; i < n; i++) out.push([i - (n - 1) / 2, -r * 0.78]);
    left -= n;
    r++;
  }
  return out;
}

/* ---------------------------------------------------------------------------
 * Pohon Pasangan Bilangan (number bonds)
 * ------------------------------------------------------------------------- */

export interface Bond {
  n: number;
  left: number;
  right: number;
}

/** Objects still waiting in the top circle. */
export const topLeft = (b: Bond) => Math.max(0, b.n - b.left - b.right);
export const bondDone = (b: Bond) => b.left + b.right === b.n;

/** ‹ : one object moves left (from the top while any wait there, else from the right branch). */
export function stepLeft(b: Bond): Bond {
  if (topLeft(b) > 0) return { ...b, left: b.left + 1 };
  if (b.right > 0) return { ...b, left: b.left + 1, right: b.right - 1 };
  return b;
}

/** › : one object moves right (from the top while any wait there, else from the left branch). */
export function stepRight(b: Bond): Bond {
  if (topLeft(b) > 0) return { ...b, right: b.right + 1 };
  if (b.left > 0) return { ...b, left: b.left - 1, right: b.right + 1 };
  return b;
}

export type Place = 'top' | 'left' | 'right';

/** Move one object from one place to another (no-op when the source is empty). */
export function moveOne(b: Bond, from: Place, to: Place): Bond {
  if (from === to) return b;
  const count = from === 'top' ? topLeft(b) : b[from];
  if (count <= 0) return b;
  const next = { ...b };
  if (from !== 'top') next[from] -= 1;
  if (to !== 'top') next[to] += 1;
  return next;
}

/** Tapping an object: top → the smaller branch (left on a tie); a branch object hops to the other branch. */
export function tapTarget(b: Bond, from: Place): Place {
  if (from === 'top') return b.left <= b.right ? 'left' : 'right';
  return from === 'left' ? 'right' : 'left';
}

/** Key of an unordered pair (bigger part first), e.g. 4 + 3 and 3 + 4 → "4+3". */
export const pairKey = (l: number, r: number) => `${Math.max(l, r)}+${Math.min(l, r)}`;

/** All pairs of n (bondPairs: 7 → 7+0, 6+1, 5+2, 4+3) with whether each was found. */
export function pairList(n: number, found: string[]) {
  return bondPairs(n).map(([a, b]) => ({ a, b, key: pairKey(a, b), found: found.includes(pairKey(a, b)) }));
}

export const allFound = (n: number, found: string[]) => pairList(n, found).every((p) => p.found);

/** A random complete split of n (a different one than the current when possible). */
export function randomSplit(n: number, current: Bond | null, rnd: () => number = Math.random): Bond {
  for (let t = 0; t < 8; t++) {
    const left = Math.floor(rnd() * (n + 1));
    if (!current || n === 0 || left !== current.left || !bondDone(current)) return { n, left, right: n - left };
  }
  const left = current && current.left < n ? current.left + 1 : 0;
  return { n, left, right: n - left };
}

/** Spoken bond sentence: "tujuh sama dengan empat tambah tiga". */
export const bondSpoken = (n: number, l: number, r: number) => `${numberWord(n)} sama dengan ${numberWord(l)} tambah ${numberWord(r)}`;

/**
 * Circle packing for up to 10 objects inside a round branch (offsets in units
 * of one object): one ring of up to 6 around 0…1 in the middle, tidy rows below that.
 */
export function circleSlots(count: number): Array<[number, number]> {
  const rows: Record<number, number[]> = {
    0: [],
    1: [1],
    2: [2],
    3: [2, 1],
    4: [2, 2],
    5: [3, 2],
    6: [3, 3],
    7: [2, 3, 2],
    8: [3, 2, 3],
    9: [3, 3, 3],
    10: [3, 4, 3],
  };
  const rs = rows[Math.max(0, Math.min(10, count))];
  const out: Array<[number, number]> = [];
  rs.forEach((n, r) => {
    for (let i = 0; i < n; i++) out.push([i - (n - 1) / 2, r - (rs.length - 1) / 2]);
  });
  return out;
}
