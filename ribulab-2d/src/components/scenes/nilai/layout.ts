import { blockSize } from '../../kit/blocks';
import type { PlaceId } from '../../../math/bilangan';

/* ============================================================================
 * Geometry of the Dienes workbench (world 1280 × 1000). Four paper mats lie
 * side by side: Ribuan | Ratusan | Puluhan | Satuan. Block positions depend
 * (almost) only on the block's index, so Gabung / Pecah flights can land on
 * the exact slot the block will occupy.
 * ========================================================================== */

export const WORLD = { w: 1160, h: 1000 };

/** world units per unit-cube width */
export const U = 21;

export const MAT_Y0 = 224;
export const MAT_Y1 = 858;
/** blocks lie in this band */
export const AREA_Y = 326;
export const AREA_H = 394;
/** shimmering Gabung pill */
export const PILL_Y = 749;
/** − count + bar */
export const BAR_Y = 812;

export interface Col {
  place: PlaceId;
  x: number;
  w: number;
}

export const COLS: Col[] = [
  { place: 'ribuan', x: 25, w: 230 },
  { place: 'ratusan', x: 275, w: 244 },
  { place: 'puluhan', x: 539, w: 288 },
  { place: 'satuan', x: 847, w: 288 },
];

export const COL = Object.fromEntries(COLS.map((c) => [c.place, c])) as Record<PlaceId, Col>;

export const size = (p: PlaceId) => blockSize(p, U);

export interface Area {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function areaOf(p: PlaceId): Area {
  const c = COL[p];
  return { x: c.x + 14, y: AREA_Y, w: c.w - 28, h: AREA_H };
}

/** Paper rect of a mat (for "dragged off the paper" tests). */
export function matRect(p: PlaceId): Area {
  const c = COL[p];
  return { x: c.x, y: MAT_Y0, w: c.w, h: MAT_Y1 - MAT_Y0 };
}

/** Top-left of every block of a column holding `count` blocks. */
export function layoutColumn(p: PlaceId, count: number): Array<[number, number]> {
  const a = areaOf(p);
  const { w, h } = size(p);
  const out: Array<[number, number]> = [];
  if (p === 'satuan' || p === 'puluhan') {
    // rows of ten (a full row = what Gabung takes); ones split 5 + 5 so a row is easy to see
    const pitchX = p === 'satuan' ? U * 1.22 : U * 1.25;
    const split = p === 'satuan' ? U * 0.55 : U * 0.3;
    const rowW = 9 * pitchX + split + w;
    const x0 = a.x + (a.w - rowW) / 2;
    const rows = Math.ceil(count / 10);
    let pitchY = h + (p === 'satuan' ? U * 0.3 : U * 0.36);
    if (rows > 1 && (rows - 1) * pitchY + h > a.h) pitchY = (a.h - h) / (rows - 1);
    for (let i = 0; i < count; i++) {
      const r = Math.floor(i / 10);
      const c = i % 10;
      out.push([x0 + c * pitchX + (c >= 5 ? split : 0), a.y + r * pitchY]);
    }
    return out;
  }
  if (p === 'ratusan') {
    // a stack of flats seen from the front: index 0 is the bottom flat, the newest lies on
    // top (drawn last), and the front edge of every flat below it shows
    const lift = count > 1 ? Math.min(U * 2.2, (a.h - h) / (count - 1)) : 0;
    const x0 = a.x + (a.w - w) / 2;
    for (let i = 0; i < count; i++) out.push([x0, a.y + (count - 1 - i) * lift]);
    return out;
  }
  const x0 = a.x + (a.w - w) / 2;
  for (let i = 0; i < count; i++) out.push([x0, a.y + 22 + i * 30]);
  return out;
}

/**
 * Where the ten small blocks sit when they form one big block whose top-left
 * is (fx, fy): 10 ones stacked into a rod, 10 rods side by side into a flat,
 * 10 flats piled into the big cube. Index 0 is drawn first.
 */
export function formation(small: PlaceId, fx: number, fy: number): Array<[number, number]> {
  const s = size(small);
  const out: Array<[number, number]> = [];
  if (small === 'satuan') {
    const rod = size('puluhan');
    for (let j = 0; j < 10; j++) out.push([fx, fy + (j * (rod.h - s.h)) / 9]);
  } else if (small === 'puluhan') {
    const flat = size('ratusan');
    for (let j = 0; j < 10; j++) out.push([fx + j * U, fy + flat.h - s.h]);
  } else {
    const cube = size('ribuan');
    // bottom flat first; the top flat is drawn last
    for (let j = 0; j < 10; j++) out.push([fx, fy + (cube.h - s.h) - (j * (cube.h - s.h)) / 9]);
  }
  return out;
}

/** Keep a w × h box inside a column's block area. */
export function clampInArea(p: PlaceId, x: number, y: number, w: number, h: number): [number, number] {
  const a = areaOf(p);
  const c = COL[p];
  return [Math.max(c.x + 6, Math.min(c.x + c.w - 6 - w, x)), Math.max(a.y - 30, Math.min(a.y + a.h - h, y))];
}
