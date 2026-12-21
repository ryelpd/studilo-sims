/* ============================================================================
 * Modul 2 — Katak Lompat Maju & Timbangan "=" (PRD §3 Modul 2, Indikator 2).
 * Pure helpers: the stone path 0–10 (counting on), hop arcs, the growing
 * sentence "4 + 3 = 7", and the "=" balance with two-colour groups per pan.
 * ========================================================================== */

import { MAX, SYM, addSpoken, balance, clamp, countOn, numberWord } from './hitung';

/** Artboard of both sub-labs (world units). */
export const WORLD = { w: 1440, h: 1000 } as const;

/* ------------------------------------------------------------------ 2A */

/** Centre of stone `i` (0–10): a gentle wave across the pond, lower at both ends. */
export function stonePos(i: number): { x: number; y: number } {
  const t = i / MAX;
  const x = 196 + t * (WORLD.w - 392);
  const y = 690 - Math.sin(t * Math.PI) * 110 + Math.sin(t * Math.PI * 3) * 16;
  return { x, y };
}

/** Index of the stone nearest a world point (for dropping the frog), or null if far away. */
export function nearestStone(x: number, y: number, maxDist = 140): number | null {
  let best: number | null = null;
  let bd = maxDist;
  for (let i = 0; i <= MAX; i++) {
    const p = stonePos(i);
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

/** Height of a hop arc (world units). */
export const HOP_H = 130;

/** Point on the parabolic hop from stone `from` to stone `to` at progress t (0…1). */
export function hopPoint(from: number, to: number, t: number, lift = HOP_H): { x: number; y: number } {
  const a = stonePos(from);
  const b = stonePos(to);
  const tt = Math.max(0, Math.min(1, t));
  return {
    x: a.x + (b.x - a.x) * tt,
    y: a.y + (b.y - a.y) * tt - 4 * lift * tt * (1 - tt),
  };
}

/** Where the frog ends after `hops` jumps from `start` (stops at 10). */
export const landing = (start: number, hops: number) => clamp(start + hops);

/** How many more hops fit before 10. */
export const roomLeft = (start: number, hops: number) => Math.max(0, MAX - start - hops);

/** "4 + 3 = 7" parts for the growing sentence (step 0 → just the start). */
export function jumpSentence(start: number, hops: number) {
  const end = landing(start, hops);
  return {
    start,
    step: hops,
    end,
    expr: hops > 0 ? `${start} ${SYM.plus} ${hops} ${SYM.eq} ${end}` : `${start}`,
    spoken: hops > 0 ? addSpoken(start, hops) : `Katak di batu ${numberWord(start)}.`,
  };
}

/** Stones counted aloud: the start, then each landing ("4 → 5 → 6 → 7"). */
export const countTrail = (start: number, hops: number) => [start, ...countOn(start, hops)];

/** "empat… lima, enam, tujuh" (counting on, not from 1). */
export function countSpoken(start: number, hops: number) {
  const on = countOn(start, hops).map(numberWord);
  return on.length ? `${numberWord(start)}… ${on.join(', ')}` : numberWord(start);
}

/* ------------------------------------------------------------------ 2B */

/** One pan of the scale: `a` stickers of colour A, then `b` stickers of colour B. */
export interface Pan {
  a: number;
  b: number;
}
export type PanSide = 'L' | 'R';
export type Kind = 'a' | 'b';

export const panTotal = (p: Pan) => p.a + p.b;

/** Add one sticker of a colour; null when the pan already holds 10. */
export function addToPan(p: Pan, kind: Kind): Pan | null {
  if (panTotal(p) >= MAX) return null;
  return kind === 'a' ? { ...p, a: p.a + 1 } : { ...p, b: p.b + 1 };
}

/** Remove one sticker: the i-th (in layout order: A first, then B) or the last one. */
export function removeFromPan(p: Pan, i?: number): Pan {
  if (panTotal(p) === 0) return p;
  const idx = i ?? panTotal(p) - 1;
  if (idx < p.a) return { ...p, a: p.a - 1 };
  return { ...p, b: Math.max(0, p.b - 1) };
}

/** Colour kind of the i-th sticker on a pan. */
export const kindAt = (p: Pan, i: number): Kind => (i < p.a ? 'a' : 'b');

/** Text parts of one side: "3 + 1" with colours, or "4", or "0". */
export function sideParts(p: Pan): Array<{ text: string; kind: Kind | 'sym' | 'none' }> {
  if (p.a > 0 && p.b > 0)
    return [
      { text: String(p.a), kind: 'a' },
      { text: SYM.plus, kind: 'sym' },
      { text: String(p.b), kind: 'b' },
    ];
  if (p.b > 0) return [{ text: String(p.b), kind: 'b' }];
  if (p.a > 0) return [{ text: String(p.a), kind: 'a' }];
  return [{ text: '0', kind: 'none' }];
}

export const sideExpr = (p: Pan) =>
  sideParts(p)
    .map((s) => s.text)
    .join(' ');

/** Spoken side: "tiga tambah satu" or "empat". */
export const sideSpoken = (p: Pan) => (p.a > 0 && p.b > 0 ? `${numberWord(p.a)} tambah ${numberWord(p.b)}` : numberWord(panTotal(p)));

/** Beam angle in degrees (SVG: positive = right end down). Level when equal. */
export function tiltDeg(L: Pan, R: Pan) {
  const d = panTotal(R) - panTotal(L);
  return balance(panTotal(L), panTotal(R)) === 0 ? 0 : Math.sign(d) * Math.min(13, 5 + Math.abs(d) * 1.4);
}

/** Comparison of both pans in words, the sentence and its narration. */
export function compare(L: Pan, R: Pan) {
  const l = panTotal(L);
  const r = panTotal(R);
  const tilt = balance(l, r);
  const equal = tilt === 0;
  const word = equal ? 'sama banyak' : l > r ? 'kiri lebih banyak' : 'kanan lebih banyak';
  const expr = equal ? `${sideExpr(L)} ${SYM.eq} ${sideExpr(R)}` : `${sideExpr(L)} dan ${sideExpr(R)}`;
  const leftSay = `Kiri ${sideSpoken(L)}${L.a > 0 && L.b > 0 ? `, jadi ${numberWord(l)}` : ''}.`;
  const rightSay = `Kanan ${sideSpoken(R)}${R.a > 0 && R.b > 0 ? `, jadi ${numberWord(r)}` : ''}.`;
  const verdict = equal
    ? l === 0
      ? 'Dua piringan masih kosong, timbangan datar.'
      : `Sama banyak! Timbangan datar. ${capital(sideSpoken(L))} sama dengan ${sideSpoken(R)}.`
    : `${l > r ? 'Kiri' : 'Kanan'} lebih banyak, timbangan turun ke ${l > r ? 'kiri' : 'kanan'}.`;
  return {
    equal,
    tilt,
    word,
    expr,
    spoken: `${leftSay} ${rightSay} ${verdict}`,
  };
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Slot of the i-th sticker on a pan, relative to the pan centre: rows of 5 stacked upward. */
export function panSlot(i: number, size = 62): { x: number; y: number } {
  const row = Math.floor(i / 5);
  const col = i % 5;
  return { x: (col - 2) * size * 1.02, y: -size * 0.5 - row * size * 0.9 };
}
