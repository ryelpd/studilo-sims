/* ============================================================================
 * TambahKurang core maths (bilangan cacah 0–10): words, sentences, number
 * bonds, counting on/back steps and the paired-row difference. Pure and
 * shared by every module (tested in hitung.test.ts).
 * ========================================================================== */

export const MAX = 10;

const KATA = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh'];

/** Indonesian word of 0–10. */
export const numberWord = (n: number) => KATA[n] ?? String(n);

export const clamp = (n: number, lo = 0, hi = MAX) => Math.max(lo, Math.min(hi, Math.round(n)));

/** Symbols as shown in big maths sentences (real minus sign). */
export const SYM = { plus: '+', minus: '−', eq: '=' } as const;

/** "4 + 3 = 7" */
export const addExpr = (a: number, b: number) => `${a} ${SYM.plus} ${b} ${SYM.eq} ${a + b}`;
/** "8 − 3 = 5" */
export const subExpr = (a: number, b: number) => `${a} ${SYM.minus} ${b} ${SYM.eq} ${a - b}`;

/** Spoken sentences ("empat tambah tiga sama dengan tujuh"). */
export const addSpoken = (a: number, b: number) => `${numberWord(a)} tambah ${numberWord(b)} sama dengan ${numberWord(a + b)}`;
export const subSpoken = (a: number, b: number) => `${numberWord(a)} kurang ${numberWord(b)} sama dengan ${numberWord(a - b)}`;

/** All ordered pairs (a, b) with a + b = n, a from n down to 0 (number bonds). */
export function bondsOf(n: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let a = n; a >= 0; a--) out.push([a, n - a]);
  return out;
}

/** Unordered pairs (a ≥ b) with a + b = n: 10 → 10+0, 9+1, 8+2, 7+3, 6+4, 5+5. */
export function bondPairs(n: number): Array<[number, number]> {
  return bondsOf(n).filter(([a, b]) => a >= b);
}

/** Stones visited when counting on from `start` by `steps` (4, +3 → [5, 6, 7]); stops at 10. */
export function countOn(start: number, steps: number): number[] {
  const out: number[] = [];
  for (let i = 1; i <= steps && start + i <= MAX; i++) out.push(start + i);
  return out;
}

/** Stones visited when counting back (8, −3 → [7, 6, 5]); stops at 0. */
export function countBack(start: number, steps: number): number[] {
  const out: number[] = [];
  for (let i = 1; i <= steps && start - i >= 0; i++) out.push(start - i);
  return out;
}

/** Ten-frame cell (2 rows × 5) of the i-th item: fills the top row first. */
export const tenFrameCell = (i: number) => ({ row: Math.floor(i / 5), col: i % 5 });

/** Paired rows for "selisih": how many have a partner and how many don't. */
export function difference(a: number, b: number) {
  const paired = Math.min(a, b);
  return { paired, extra: Math.abs(a - b), more: a === b ? null : a > b ? 'atas' : 'bawah' };
}

/** Balance tilt for the "=" scale: −1 left heavier, 0 level (sama banyak), 1 right heavier. */
export const balance = (left: number, right: number) => (left === right ? 0 : left > right ? -1 : 1);

export const compareWord = (left: number, right: number) => (left === right ? 'sama banyak' : left > right ? 'kiri lebih banyak' : 'kanan lebih banyak');
