import { MAX, PLACE, compose, decompose, expandedTerms, formatNumber, type PlaceId } from './bilangan';

/* ============================================================================
 * Modul 2 engine: the Dienes workbench. Each column may hold any number of
 * blocks (12 satuan, 34 puluhan …) — non-standard decompositions are the
 * point. Gabung (10 → 1) moves ten blocks into one block of the column to the
 * left; Pecah (1 → 10) does the reverse. The total never passes 1.000.
 * ========================================================================== */

export type Blocks = Record<PlaceId, number>;

export const EMPTY: Blocks = { ribuan: 0, ratusan: 0, puluhan: 0, satuan: 0 };

/** Most blocks a column can show on the table (the total cap 1.000 also applies). */
export const CAP: Blocks = { ribuan: 1, ratusan: 10, puluhan: 50, satuan: 60 };

/** Columns left → right on the table. */
export const ORDER: PlaceId[] = ['ribuan', 'ratusan', 'puluhan', 'satuan'];

/** The column to the left (10 of `p` make 1 of it), or null for ribuan. */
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

/** Standard form: every column 0…9 (and 1.000 = 1 ribuan). */
export function isStandard(b: Blocks): boolean {
  const d = decompose(totalOf(b));
  return ORDER.every((p) => b[p] === d[p]);
}

export const standardOf = (n: number): Blocks => ({ ...decompose(n) });

export type Refusal = 'limit' | 'full' | 'empty' | 'need10' | 'top' | 'bottom';

export type Result = { ok: true; blocks: Blocks } | { ok: false; reason: Refusal };

export function addBlock(b: Blocks, p: PlaceId, k = 1): Result {
  if (totalOf(b) + PLACE[p].value * k > MAX) return { ok: false, reason: 'limit' };
  if (b[p] + k > CAP[p]) return { ok: false, reason: 'full' };
  return { ok: true, blocks: { ...b, [p]: b[p] + k } };
}

export function removeBlock(b: Blocks, p: PlaceId, k = 1): Result {
  if (b[p] < k) return { ok: false, reason: 'empty' };
  return { ok: true, blocks: { ...b, [p]: b[p] - k } };
}

/** Set a column to a count (stepper); refuses past the cap or the 1.000 limit. */
export function setCount(b: Blocks, p: PlaceId, v: number): Result {
  v = Math.max(0, Math.round(v));
  return v >= b[p] ? addBlock(b, p, v - b[p]) : removeBlock(b, p, b[p] - v);
}

/** 10 blocks of `p` → 1 block of the column to the left. */
export function gabung(b: Blocks, p: PlaceId, groups = 1): Result {
  const q = higher(p);
  if (!q) return { ok: false, reason: 'top' };
  if (b[p] < 10 * groups) return { ok: false, reason: 'need10' };
  if (b[q] + groups > CAP[q]) return { ok: false, reason: 'full' };
  return { ok: true, blocks: { ...b, [p]: b[p] - 10 * groups, [q]: b[q] + groups } };
}

/** 1 block of `p` → 10 blocks of the column to the right. */
export function pecah(b: Blocks, p: PlaceId): Result {
  const r = lower(p);
  if (!r) return { ok: false, reason: 'bottom' };
  if (b[p] < 1) return { ok: false, reason: 'empty' };
  if (b[r] + 10 > CAP[r]) return { ok: false, reason: 'full' };
  return { ok: true, blocks: { ...b, [p]: b[p] - 1, [r]: b[r] + 10 } };
}

/** One step of Rapikan: the right-most column with 10+ blocks and how many tens it holds. */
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
  for (let guard = 0; guard < 8; guard++) {
    const s = nextRegroup(cur);
    if (!s) break;
    const r = gabung(cur, s.place, s.groups);
    if (!r.ok) break;
    cur = r.blocks;
    out.push({ ...s, after: cur });
  }
  return out;
}

const NAMES: Record<PlaceId, string> = { ribuan: 'ribuan', ratusan: 'ratusan', puluhan: 'puluhan', satuan: 'satuan' };

/** Blocks on the table as a sum: "2 ratusan + 14 puluhan + 12 satuan" (empty columns left out). */
export function blockWords(b: Blocks): string {
  const parts = ORDER.filter((p) => b[p] > 0).map((p) => `${b[p]} ${NAMES[p]}`);
  return parts.length ? parts.join(' + ') : '0 satuan';
}

/** Values of the columns: "200 + 140 + 12". */
export function blockValues(b: Blocks): string {
  const parts = ORDER.filter((p) => b[p] > 0).map((p) => formatNumber(b[p] * PLACE[p].value));
  return parts.length ? parts.join(' + ') : '0';
}

/**
 * Another way to read n (flexible decomposition, PRD: 340 = 34 puluhan):
 * all of it as tens (+ ones), or as hundreds-free reading for small numbers.
 */
export function flexibleReading(n: number): string | null {
  if (n >= 1000) return '1.000 = 10 ratusan = 100 puluhan';
  if (n < 10) return null;
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  if (n < 100) return ones ? `${n} = ${tens} puluhan + ${ones} satuan = ${n} satuan` : `${n} = ${tens} puluhan = ${n} satuan`;
  return ones ? `${formatNumber(n)} = ${tens} puluhan + ${ones} satuan` : `${formatNumber(n)} = ${tens} puluhan`;
}

/** Block names for friendly sentences. */
export const BLOCK_NAME: Record<PlaceId, { one: string; many: string }> = {
  ribuan: { one: 'kubus ribuan', many: 'kubus ribuan' },
  ratusan: { one: 'lempeng ratusan', many: 'lempeng ratusan' },
  puluhan: { one: 'batang puluhan', many: 'batang puluhan' },
  satuan: { one: 'kubus satuan', many: 'kubus satuan' },
};

/** Short unit word under a column count: "12 kubus", "3 batang". */
export const UNIT_WORD: Record<PlaceId, string> = { ribuan: 'kubus besar', ratusan: 'lempeng', puluhan: 'batang', satuan: 'kubus kecil' };

/** Digit terms for "4 ratusan + 0 puluhan + 5 satuan": zeros after the first digit are kept. */
export function wordTerms(n: number) {
  if (n >= 1000) return expandedTerms(n);
  const all = expandedTerms(n, true);
  const first = all.findIndex((t) => t.digit > 0);
  return first < 0 ? all.slice(-1) : all.slice(first);
}
