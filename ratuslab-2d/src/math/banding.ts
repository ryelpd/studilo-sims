import { MAX, OP_WORD, PLACE, clamp, numberToIndonesianWords, formatNumber as fmt, type CompareStep, type Comparison, type OrderDir, type PlaceId } from './bilangan';

/* ============================================================================
 * Modul 4 helpers (RatusLab, 0–100): friendly sentences for the
 * "puluhan dulu, baru satuan" stepper, the ordering board's feedback (never
 * right / wrong, just "look at the line"), number-card sets, placing a card
 * on the 0–100 line, label stacking and the zoom tween of the line.
 * ========================================================================== */

const lower = (p: PlaceId) => PLACE[p].label.toLowerCase();

const NEXT: Record<PlaceId, PlaceId | null> = { ratusan: 'puluhan', puluhan: 'satuan', satuan: null };

/** How a digit count reads for a place: "4 puluhan", "0 ratusan". */
const countOf = (d: number, p: PlaceId) => `${d} ${lower(p)}`;

/** Long sentence for one step (spoken + inspector). */
export function stepSentence(cmp: Comparison, i: number, a: number, b: number): string {
  const s = cmp.steps[i];
  if (!s) return '';
  const label = PLACE[s.place].label;
  const pair = `${fmt(a)} punya ${countOf(s.a, s.place)}, ${fmt(b)} punya ${countOf(s.b, s.place)}`;
  if (s.same) {
    const next = NEXT[s.place];
    if (i === cmp.steps.length - 1 || !next) return `${label}: ${pair}. Sama juga! Jadi ${fmt(a)} sama dengan ${fmt(b)}.`;
    return `${label}: ${pair}. Sama! Lanjut cek ${lower(next)}.`;
  }
  const op = s.a < s.b ? '<' : '>';
  return `${label}: ${pair}. Berbeda! Jadi ${fmt(a)} ${OP_WORD[op]} ${fmt(b)}.`;
}

/** A sentence with every numeral read out in baku words (for the id-ID voice). */
export function spoken(text: string): string {
  return text.replace(/\d+/g, (m) => numberToIndonesianWords(Number(m)));
}

/** Short chip text for a step: "4 < 5" (the digits of that place). */
export function stepChip(s: CompareStep): string {
  const op = s.a < s.b ? '<' : s.a > s.b ? '>' : '=';
  return `${s.a} ${op} ${s.b}`;
}

/** Pair presets for Sub-Lab 4A (with a short hint each). */
export const PAIRS: Array<{ a: number; b: number; hint: string }> = [
  { a: 47, b: 52, hint: '47 punya 4 puluhan, 52 punya 5 puluhan. Puluhannya sudah berbeda, jadi satuannya tidak perlu dicek.' },
  { a: 64, b: 69, hint: 'Puluhannya sama-sama 6. Yang menentukan adalah satuannya: 4 dan 9.' },
  { a: 38, b: 83, hint: 'Angkanya sama, tetapi tempatnya tertukar! 38 punya 3 puluhan, 83 punya 8 puluhan.' },
  { a: 90, b: 100, hint: '100 punya 1 ratusan (10 puluhan). 90 baru punya 9 puluhan.' },
  { a: 25, b: 25, hint: 'Puluhannya sama, satuannya juga sama. Jadi kedua bilangan sama besar.' },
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
  /** "19 < 28 < 42" (or with >) for the placed cards */
  chain: string;
}

const sym = (x: number, y: number) => (x === y ? '=' : x < y ? '<' : '>');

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
  const chain = placed.map((p, i) => (i === 0 ? fmt(p.v) : `${sym(placed[i - 1].v, p.v)} ${fmt(p.v)}`)).join(' ');
  let text: string;
  if (!placed.length) text = 'Geser kartu ke rel dulu, ya!';
  else if (wrong) {
    const x = slots[wrong[0]]!;
    const y = slots[wrong[1]]!;
    text = dir === 'naik' ? `Lihat talinya: ${fmt(y)} ada di kiri ${fmt(x)}. Coba tukar?` : `Lihat talinya: ${fmt(y)} ada di kanan ${fmt(x)}. Coba tukar?`;
  } else if (!allPlaced) text = 'Sejauh ini talinya tidak bersilang! Masih ada kartu lain.';
  else text = 'Talinya tidak bersilang. Urutanmu cocok dengan garis bilangan!';
  return { placed, allPlaced, ordered: !wrong, wrong, text, chain };
}

/** The order chain as spoken words: "sembilan belas, lebih kecil dari dua puluh delapan, …". */
export function chainWords(values: number[], words: (n: number) => string): string {
  return values.map((v, i) => (i ? `${OP_WORD[sym(values[i - 1], v)]} ${words(v)}` : words(v))).join(', ');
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

/**
 * Spread labels along a line so no two are closer than `gap` (keeps their
 * order and stays as close as possible to the wanted x), within [lo, hi].
 */
export function spreadX(xs: number[], gap: number, lo = -Infinity, hi = Infinity): number[] {
  const order = xs.map((x, i) => ({ x, i })).sort((p, q) => p.x - q.x || p.i - q.i);
  const pos = order.map((o) => o.x);
  for (let it = 0; it < 80; it++) {
    let moved = false;
    for (let k = 1; k < pos.length; k++) {
      const d = pos[k] - pos[k - 1];
      if (d < gap - 1e-6) {
        const push = (gap - d) / 2;
        pos[k - 1] -= push;
        pos[k] += push;
        moved = true;
      }
    }
    for (let k = 0; k < pos.length; k++) pos[k] = Math.max(lo + k * gap, Math.min(hi - (pos.length - 1 - k) * gap, pos[k]));
    if (!moved) break;
  }
  const out: number[] = Array(xs.length).fill(0);
  order.forEach((o, k) => (out[o.i] = pos[k]));
  return out;
}

/* ------------------------------------------------------ number-line cards */

/**
 * Where a card lands when the child puts it on the line at `at`: close enough
 * (≤ tol) snaps onto the card's own point, otherwise it stays where it was put.
 */
export function snapOnLine(value: number, at: number, tol: number): number {
  at = clamp(at);
  return Math.abs(at - value) <= tol ? value : at;
}

/** Friendly neighbourhood of a number on the line: "42 ada di antara 40 dan 50". */
export function betweenText(v: number): string {
  if (v <= 0) return '0 ada di ujung kiri garis bilangan.';
  if (v >= MAX) return '100 ada di ujung kanan garis bilangan.';
  if (v % 10 === 0) return `${fmt(v)} ada tepat di garis puluhan ${fmt(v)}.`;
  const lo = Math.floor(v / 10) * 10;
  return `${fmt(v)} ada di antara ${fmt(lo)} dan ${fmt(lo + 10)}.`;
}

/** Gentle words for a card that is not on its own point yet. */
export function lineHint(value: number, at: number): string {
  if (at === value) return `${fmt(value)} sudah tepat di titiknya!`;
  const side = at < value ? 'kanan' : 'kiri';
  return `Coba lihat lagi: ${betweenText(value)} Geser sedikit ke ${side}.`;
}

/* -------------------------------------------------------------- card sets */

export const CARD_SETS: Array<{ name: string; values: number[] }> = [
  { name: 'Campuran', values: [28, 75, 42, 19, 60] },
  { name: 'Angka tertukar', values: [38, 83, 34, 43, 80] },
  { name: 'Puluhan sama', values: [64, 69, 61, 67, 60] },
  { name: 'Tetangga', values: [49, 51, 45, 54, 50] },
  { name: 'Dekat 100', values: [99, 100, 90, 91, 9] },
];

/** A fresh set of `n` distinct numbers 1…100 with some close neighbours (not already in order). */
export function randomSet(n: number, rand: () => number = Math.random): number[] {
  const out = new Set<number>();
  out.add(5 + Math.floor(rand() * 90));
  const near = [1, 2, 3, 5, 9, 10, 11, 20, 30];
  let guard = 0;
  while (out.size < n && guard++ < 300) {
    const pool = [...out];
    const base = pool[Math.floor(rand() * pool.length)];
    // now and then use the digit swap (38 ↔ 83), a classic mix-up
    const swapped = base >= 10 && base < 100 && base % 10 !== 0 ? (base % 10) * 10 + Math.floor(base / 10) : base;
    const v = rand() < 0.2 ? swapped : clamp(base + near[Math.floor(rand() * near.length)] * (rand() < 0.5 ? -1 : 1));
    if (v >= 1 && v <= MAX) out.add(v);
  }
  // fallback (never needed in practice): fill up with spread numbers
  for (let v = 7; out.size < n; v = (v + 23) % 100) out.add(v || 100);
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
  const r = (w1.from - w0.from) / (a0 - a1);
  const p = w0.from + r * a0;
  const width = a0 * Math.pow(a1 / a0, e);
  const from = p - r * width;
  return { from, to: from + width };
}
