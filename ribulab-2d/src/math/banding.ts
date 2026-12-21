import { OP_WORD, PLACE, clamp, formatNumber as fmt, type CompareStep, type Comparison, type OrderDir, type PlaceId } from './bilangan';

/* ============================================================================
 * Modul 3 helpers: friendly sentences for the column-by-column stepper,
 * the ordering board's feedback (no right/wrong, just "look at the line"),
 * a number-line window that fits a set of cards, and label stacking.
 * ========================================================================== */

const NEXT: Record<PlaceId, PlaceId | null> = { ribuan: 'ratusan', ratusan: 'puluhan', puluhan: 'satuan', satuan: null };

const lower = (p: PlaceId) => PLACE[p].label.toLowerCase();

/** Long sentence for one step (spoken + inspector). */
export function stepSentence(cmp: Comparison, i: number, a: number, b: number): string {
  const s = cmp.steps[i];
  if (!s) return '';
  const label = PLACE[s.place].label;
  if (s.same) {
    const next = NEXT[s.place];
    if (i === cmp.steps.length - 1 || !next) return `${label}: ${fmt(s.av)} dan ${fmt(s.bv)} sama. Semua kolom sama, jadi ${fmt(a)} sama dengan ${fmt(b)}!`;
    return `${label}: ${fmt(s.av)} dan ${fmt(s.bv)} sama, lanjut ke ${lower(next)}!`;
  }
  const op = s.av < s.bv ? '<' : '>';
  return `${label}: ${fmt(s.av)} dan ${fmt(s.bv)} berbeda! ${fmt(s.av)} ${OP_WORD[op]} ${fmt(s.bv)}, perbandingan selesai!`;
}

/** Short chip text for a column: "300 = 300" / "40 < 80". */
export function stepChip(s: CompareStep): string {
  const op = s.av < s.bv ? '<' : s.av > s.bv ? '>' : '=';
  return `${fmt(s.av)} ${op} ${fmt(s.bv)}`;
}

/** Pair presets for Sub-Lab 3A (with a short hint each). */
export const PAIRS: Array<{ a: number; b: number; hint: string }> = [
  { a: 348, b: 384, hint: 'Ratusannya sama-sama 3. Yang menentukan kolom puluhan: 4 puluhan dan 8 puluhan.' },
  { a: 299, b: 301, hint: '299 dan 301 bertetangga dekat. Ratusannya sudah berbeda: 2 ratusan dan 3 ratusan.' },
  { a: 298, b: 301, hint: 'Hati-hati! Angka 9 dan 8 di 298 besar, tetapi ratusannya cuma 2. Kolom ratusan yang menentukan.' },
  { a: 505, b: 505, hint: 'Semua kolom sama, jadi kedua bilangan sama besar.' },
  { a: 1000, b: 999, hint: '1.000 punya 1 ribuan. 999 tidak punya ribuan, jadi seribu lebih besar.' },
];

export function pairHint(a: number, b: number): string | null {
  return PAIRS.find((p) => p.a === a && p.b === b)?.hint ?? null;
}

/* --------------------------------------------------------------- ordering */

export interface OrderCheck {
  /** values in slot order (only filled slots) */
  placed: Array<{ slot: number; v: number }>;
  allPlaced: boolean;
  ordered: boolean;
  /** slot indices of the first pair that is out of order */
  wrong: [number, number] | null;
  text: string;
  /** "180 < 390 < 405" (or with >) for the placed cards */
  chain: string;
}

export function checkOrder(slots: Array<number | null>, dir: OrderDir): OrderCheck {
  const placed = slots.flatMap((v, slot) => (v === null ? [] : [{ slot, v }]));
  const allPlaced = placed.length === slots.length;
  let wrong: [number, number] | null = null;
  for (let i = 1; i < placed.length; i++) {
    const x = placed[i - 1].v;
    const y = placed[i].v;
    if (dir === 'naik' ? y < x : y > x) {
      wrong = [placed[i - 1].slot, placed[i].slot];
      break;
    }
  }
  const sym = (x: number, y: number) => (x === y ? '=' : x < y ? '<' : '>');
  const chain = placed.map((p, i) => (i === 0 ? fmt(p.v) : `${sym(placed[i - 1].v, p.v)} ${fmt(p.v)}`)).join(' ');
  let text: string;
  if (!placed.length) text = 'Geser kartu ke rel dulu, ya!';
  else if (wrong) {
    const x = slots[wrong[0]]!;
    const y = slots[wrong[1]]!;
    text = dir === 'naik' ? `Lihat garisnya: ${fmt(y)} ada di kiri ${fmt(x)}, coba tukar.` : `Lihat garisnya: ${fmt(y)} ada di kanan ${fmt(x)}, coba tukar.`;
  } else if (!allPlaced) text = 'Sejauh ini sudah urut! Masih ada kartu di meja.';
  else text = 'Urutan kartumu sudah sejajar!';
  return { placed, allPlaced, ordered: !wrong, wrong, text, chain };
}

/** Number-line window that shows every value of a card set comfortably. */
export function fitWindow(values: number[]): { from: number; to: number } {
  if (!values.length) return { from: 0, to: 1000 };
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  const unit = span <= 14 ? 1 : span <= 90 ? 10 : 100;
  const pad = unit === 100 ? 0 : unit;
  let from = Math.floor(min / unit) * unit - pad;
  let to = Math.ceil(max / unit) * unit + pad;
  if (to - from < (unit === 1 ? 20 : unit === 10 ? 40 : 200)) to = from + (unit === 1 ? 20 : unit === 10 ? 40 : 200);
  from = Math.max(0, from);
  to = Math.min(1000, Math.max(to, from + 10));
  return { from, to };
}

/**
 * Stack labels so neighbours do not overlap: returns a level per x (0 = lowest).
 * Greedy over x order; with more crowding than `maxLevels`, the emptiest level is reused.
 */
export function stackLevels(xs: number[], minGap: number, maxLevels = 3): number[] {
  const order = xs.map((x, i) => ({ x, i })).sort((p, q) => p.x - q.x);
  const last: number[] = Array(maxLevels).fill(-Infinity);
  const out: number[] = Array(xs.length).fill(0);
  for (const { x, i } of order) {
    let lv = last.findIndex((lx) => x - lx >= minGap);
    if (lv < 0) lv = last.indexOf(Math.min(...last));
    last[lv] = x;
    out[i] = lv;
  }
  return out;
}

/* -------------------------------------------------------------- card sets */

export const CARD_SETS: number[][] = [
  [390, 405, 180, 750, 425],
  [299, 301, 310, 290, 309],
  [1000, 909, 999, 99, 990],
  [550, 455, 505, 450, 545],
];

/** A fresh set of `n` distinct numbers with some close neighbours (not already in order). */
export function randomSet(n: number, rand: () => number = Math.random): number[] {
  const out = new Set<number>();
  const c = 120 + Math.floor(rand() * 760);
  const near = [1, 2, 9, 10, 11, 20, 15, 90, 100, 110, 200];
  out.add(c);
  let guard = 0;
  while (out.size < n && guard++ < 200) {
    const base = [...out][Math.floor(rand() * out.size)];
    const d = near[Math.floor(rand() * near.length)] * (rand() < 0.5 ? -1 : 1);
    const v = clamp(base + d);
    if (v > 0) out.add(v);
  }
  return shuffleUnordered([...out], rand);
}

/** Shuffle so the result is neither ascending nor descending (when n ≥ 3 and values differ). */
export function shuffleUnordered(ns: number[], rand: () => number = Math.random): number[] {
  const a = [...ns];
  for (let tries = 0; tries < 30; tries++) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    const asc = a.every((v, i) => i === 0 || v >= a[i - 1]);
    const desc = a.every((v, i) => i === 0 || v <= a[i - 1]);
    if (a.length < 3 || (!asc && !desc)) break;
  }
  return a;
}

/* ------------------------------------------------------------- zoom tween */

/**
 * Window between w0 and w1 at progress e (0…1): width changes geometrically and
 * the point that stays put on screen during the zoom is kept fixed, so it feels
 * like a real magnifying glass (pure pan when the widths are equal).
 */
export function tweenWindow(w0: { from: number; to: number }, w1: { from: number; to: number }, e: number) {
  const a0 = w0.to - w0.from;
  const a1 = w1.to - w1.from;
  if (Math.abs(a0 - a1) < 1e-6) {
    const d = (w1.from - w0.from) * e;
    return { from: w0.from + d, to: w0.to + d };
  }
  // fixed point p with (p - from0)/a0 === (p - from1)/a1
  const r = (w1.from - w0.from) / (a0 - a1);
  const p = w0.from + r * a0;
  const width = a0 * Math.pow(a1 / a0, e);
  const from = p - r * width;
  return { from, to: from + width };
}
