/* ============================================================================
 * BelasanLab core maths (bilangan cacah 0–20): words, place value, ten-frame
 * cells, comparison, ordering, make-10 addition and take-away. Pure; tested
 * in belasan.test.ts.
 * ========================================================================== */

export const MAX = 20;

const KATA = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];

/** Indonesian word of 0–20. */
export function numberWord(n: number): string {
  if (n < KATA.length) return KATA[n];
  if (n < 20) return `${KATA[n - 10]} belas`;
  return n === 20 ? 'dua puluh' : String(n);
}

export const clamp = (n: number, lo = 0, hi = MAX) => Math.max(lo, Math.min(hi, Math.round(n)));

/** Digits → words, for the narrator ("Ada 15 anak" → "Ada lima belas anak"). */
export const spokenOf = (text: string) => text.replace(/\d+/g, (d) => numberWord(Number(d))).replace(/−/g, 'kurang').replace(/\+/g, 'tambah').replace(/=/g, 'sama dengan');

/** Puluhan & satuan of 0–20. */
export const placeValue = (n: number) => ({ puluhan: Math.floor(n / 10), satuan: n % 10 });

/** "16 = 10 + 6" */
export const expanded = (n: number) => {
  const { puluhan, satuan } = placeValue(n);
  return `${n} = ${puluhan * 10} + ${satuan}`;
};

/** Cell of the i-th item (0–19) in a double ten-frame: frame 0/1, 2 rows × 5. */
export const cellOf = (i: number) => ({ frame: Math.floor(i / 10), row: Math.floor((i % 10) / 5), col: i % 5 });

export type Relation = 'lebih_banyak' | 'lebih_sedikit' | 'sama_banyak';
export function compare(a: number, b: number): { id: Relation; words: string; symbol: '>' | '<' | '='; diff: number; paired: number } {
  const diff = Math.abs(a - b);
  const paired = Math.min(a, b);
  if (a > b) return { id: 'lebih_banyak', words: 'lebih banyak dari', symbol: '>', diff, paired };
  if (a < b) return { id: 'lebih_sedikit', words: 'lebih sedikit dari', symbol: '<', diff, paired };
  return { id: 'sama_banyak', words: 'sama banyak dengan', symbol: '=', diff, paired };
}

export type Direction = 'naik' | 'turun';
/** Do the numbers go one way (terkecil → terbesar or the reverse)? */
export const isOrdered = (xs: number[], dir: Direction) => xs.every((x, i) => i === 0 || (dir === 'naik' ? xs[i - 1] < x : xs[i - 1] > x));

/** `count` different numbers from 1–20, at least half of them belasan, never already in order. */
export function randomCards(count: number, rand: () => number = Math.random): number[] {
  const pool = Array.from({ length: 10 }, (_, i) => 11 + i);
  const small = Array.from({ length: 10 }, (_, i) => 1 + i);
  const take = (from: number[]) => from.splice(Math.floor(rand() * from.length), 1)[0];
  const out: number[] = [];
  const low = count > 3 ? 1 : 0;
  for (let i = 0; i < count - low; i++) out.push(take(pool));
  for (let i = 0; i < low; i++) out.splice(Math.floor(rand() * (out.length + 1)), 0, take(small));
  if (isOrdered(out, 'naik') || isOrdered(out, 'turun')) [out[0], out[1]] = [out[1], out[0]];
  return out;
}

/** Make-10: how many of `b` fill the first frame, and how many go on to the second. */
export function makeTen(a: number, b: number) {
  const toTen = a >= 10 ? 0 : Math.min(10 - a, b);
  return { toTen, rest: b - toTen, crosses: a < 10 && a + b > 10 };
}

export const addExpr = (a: number, b: number) => `${a} + ${b} = ${a + b}`;
export const subExpr = (a: number, b: number) => `${a} − ${b} = ${a - b}`;
