import { bendaFoot } from '../../kit/benda';
import type { BendaId } from '../../../store/uiStore';
import type { PlaceId } from '../../../math/bilangan';

/* ============================================================================
 * Geometry of the place-value table (world 1340 × 1000). Three paper mats lie
 * side by side: the special Ratusan column (only for 100) | Puluhan | Satuan.
 * Every benda gets its own unit size `u` (shared by puluhan and satuan, so
 * one ikat is visibly made of the same ten sticks) and its own grid, chosen
 * so that 10 puluhan and up to 20 loose satuan always stay countable.
 * Slot positions depend only on the index, so flights land exactly.
 * ========================================================================== */

export const WORLD = { w: 1340, h: 1000 };

export const MAT_Y0 = 222;
export const MAT_Y1 = 860;
/** items lie in this band */
export const AREA_Y = 332;
export const AREA_H = 376;
/** shimmering Gabung pill */
export const PILL_Y = 744;
/** − count + bar */
export const BAR_Y = 810;

export interface Col {
  place: PlaceId;
  x: number;
  w: number;
}

/** Width of the Puluhan mat per benda (the Satuan mat takes the rest), so both get the same, largest u. */
const PULUHAN_W: Record<BendaId, number> = { stik: 630, kelereng: 548, kancing: 556, blok: 512 };

const X0 = 275;
const X1 = 1315;
const GAP = 18;

export function colsOf(benda: BendaId): Record<PlaceId, Col> {
  const wp = PULUHAN_W[benda];
  return {
    ratusan: { place: 'ratusan', x: 25, w: 232 },
    puluhan: { place: 'puluhan', x: X0, w: wp },
    satuan: { place: 'satuan', x: X0 + wp + GAP, w: X1 - X0 - wp - GAP },
  };
}

export interface Area {
  x: number;
  y: number;
  w: number;
  h: number;
}

const areaIn = (c: Col): Area => ({ x: c.x + 14, y: AREA_Y, w: c.w - 28, h: AREA_H });

interface Grid {
  cols: number;
  rows: number;
  /** gaps in u */
  gx: number;
  gy: number;
  /** extra gap after the 5th column (five-frame), in u */
  split: number;
  /** fill column by column (5 cards down, then the next column) */
  colMajor?: boolean;
}

const SATUAN_GRID: Record<BendaId, Grid> = {
  stik: { cols: 10, rows: 2, gx: 0.5, gy: 0.45, split: 0.9 },
  kelereng: { cols: 10, rows: 2, gx: 0.24, gy: 0.36, split: 0.7 },
  kancing: { cols: 10, rows: 2, gx: 0.24, gy: 0.36, split: 0.7 },
  blok: { cols: 10, rows: 2, gx: 0.24, gy: 0.36, split: 0.6 },
};

const PULUHAN_GRID: Record<BendaId, Grid> = {
  stik: { cols: 5, rows: 2, gx: 0.36, gy: 0.6, split: 0 },
  kelereng: { cols: 5, rows: 2, gx: 0.5, gy: 0.4, split: 0 },
  kancing: { cols: 2, rows: 5, gx: 0.7, gy: 0.34, split: 0, colMajor: true },
  blok: { cols: 10, rows: 1, gx: 0.28, gy: 0, split: 0.7 },
};

function gridUnits(g: Grid, f: { w: number; h: number }) {
  return { w: g.cols * f.w + (g.cols - 1) * g.gx + g.split, h: g.rows * f.h + (g.rows - 1) * g.gy };
}

export interface Geom {
  benda: BendaId;
  col: Record<PlaceId, Col>;
  area: (p: PlaceId) => Area;
  /** paper rect of a mat (for "dragged off the paper" tests) */
  matRect: (p: PlaceId) => Area;
  /** keep a w × h box inside a column's item area */
  clamp: (p: PlaceId, x: number, y: number, w: number, h: number) => [number, number];
  /** unit size of puluhan (and of the items inside a bundle) */
  u: number;
  /** unit size of the 100 item in the narrow Ratusan column */
  ur: number;
  unitOf: (p: PlaceId) => number;
  foot: (p: PlaceId, u?: number) => { w: number; h: number };
  slots: (p: PlaceId, count: number) => Array<[number, number]>;
}

const cache = new Map<BendaId, Geom>();

export function geom(benda: BendaId): Geom {
  const hit = cache.get(benda);
  if (hit) return hit;
  const f1 = (p: PlaceId) => bendaFoot(benda, p, 1);
  const col = colsOf(benda);
  const area = (p: PlaceId) => areaIn(col[p]);
  const matRect = (p: PlaceId): Area => ({ x: col[p].x, y: MAT_Y0, w: col[p].w, h: MAT_Y1 - MAT_Y0 });
  const clamp = (p: PlaceId, x: number, y: number, w: number, h: number): [number, number] => {
    const a = area(p);
    const c = col[p];
    return [Math.max(c.x + 6, Math.min(c.x + c.w - 6 - w, x)), Math.max(a.y - 30, Math.min(a.y + a.h - h, y))];
  };
  const as = area('satuan');
  const ap = area('puluhan');
  const ar = area('ratusan');
  const gs = gridUnits(SATUAN_GRID[benda], f1('satuan'));
  const gp = gridUnits(PULUHAN_GRID[benda], f1('puluhan'));
  const u = Math.min(40, as.w / gs.w, as.h / gs.h, ap.w / gp.w, ap.h / gp.h);
  const fr = f1('ratusan');
  const ur = Math.min(u, ar.w / fr.w, ar.h / fr.h);
  // loose items may be a little bigger than the ones inside a bundle (kancing: the card is height-bound)
  const us = Math.min(u * 1.3, as.w / gs.w, as.h / gs.h);
  const unitOf = (p: PlaceId) => (p === 'ratusan' ? ur : p === 'satuan' ? us : u);
  const foot = (p: PlaceId, uu = unitOf(p)) => bendaFoot(benda, p, uu);

  const gridSlots = (p: 'satuan' | 'puluhan', count: number): Array<[number, number]> => {
    const g = p === 'satuan' ? SATUAN_GRID[benda] : PULUHAN_GRID[benda];
    const a = p === 'satuan' ? as : ap;
    const f = foot(p);
    const units = p === 'satuan' ? gs : gp;
    const uu = unitOf(p);
    const gw = units.w * uu;
    const gh = units.h * uu;
    const x0 = a.x + (a.w - gw) / 2;
    const y0 = a.y + (a.h - gh) * 0.4;
    const out: Array<[number, number]> = [];
    const per = g.colMajor ? g.rows : g.cols;
    for (let i = 0; i < count; i++) {
      // past the grid (never in normal use): stack a little on the last slots
      const k = i % (g.cols * g.rows);
      const lap = Math.floor(i / (g.cols * g.rows));
      const c = g.colMajor ? Math.floor(k / per) : k % per;
      const r = g.colMajor ? k % per : Math.floor(k / per);
      const sx = g.split && c >= g.cols / 2 ? g.split * uu : 0;
      out.push([x0 + c * (f.w + g.gx * uu) + sx + lap * 8, y0 + r * (f.h + g.gy * uu) - lap * 8]);
    }
    return out;
  };

  const slots = (p: PlaceId, count: number): Array<[number, number]> => {
    if (p !== 'ratusan') return gridSlots(p, count);
    const f = foot('ratusan');
    const x0 = ar.x + (ar.w - f.w) / 2;
    const y0 = ar.y + (ar.h - f.h) * 0.4;
    return Array.from({ length: count }, (_, i) => [x0 + i * 10, y0 - i * 10] as [number, number]);
  };

  const g: Geom = { benda, col, area, matRect, clamp, u, ur, unitOf, foot, slots };
  cache.set(benda, g);
  return g;
}

/** A sprite: top-left (x, y) of one item drawn at unit size u. */
export interface Spot {
  x: number;
  y: number;
  u: number;
}

/**
 * Where the ten small items sit when they form one big item (top-left fx, fy,
 * unit u): ten sticks side by side under the rubber band, ten buttons on the
 * card, ten cubes stacked into a rod, ten rods into a flat … Index 0 first.
 */
export function formation(benda: BendaId, small: PlaceId, fx: number, fy: number, u: number): Spot[] {
  const out: Spot[] = [];
  const s = bendaFoot(benda, small, u);
  if (small === 'satuan') {
    if (benda === 'stik') {
      const step = ((4.2 - 0.8) * u) / 9;
      for (let i = 0; i < 10; i++) out.push({ x: fx + i * step, y: fy + Math.abs(i - 4.5) * 0.04 * u, u });
    } else if (benda === 'kancing') {
      for (let i = 0; i < 10; i++) out.push({ x: fx + 0.42 * u + (i % 5) * 0.98 * u, y: fy + 0.36 * u + Math.floor(i / 5) * 0.98 * u, u: 0.86 * u });
    } else if (benda === 'kelereng') {
      const rows = [3, 4, 3];
      const cx = fx + 1.25 * u;
      let i = 0;
      rows.forEach((cnt, r) => {
        for (let c = 0; c < cnt; c++, i++) out.push({ x: cx + (c - (cnt - 1) / 2) * 0.55 * u - 0.3 * u, y: fy + 1.15 * u + r * 0.5 * u, u: 0.6 * u });
      });
    } else {
      const rod = bendaFoot(benda, 'puluhan', u);
      for (let j = 0; j < 10; j++) out.push({ x: fx, y: fy + (j * (rod.h - s.h)) / 9, u });
    }
    return out;
  }
  // puluhan → the 100 item
  if (benda === 'blok') {
    const flat = bendaFoot(benda, 'ratusan', u);
    for (let j = 0; j < 10; j++) out.push({ x: fx + j * u, y: fy + flat.h - s.h, u });
  } else if (benda === 'stik') {
    const us = (u * 2.2) / 4.2;
    for (let j = 0; j < 10; j++) out.push({ x: fx + 0.3 * u + (j % 5) * 2.2 * u, y: fy + 0.2 * u + Math.floor(j / 5) * 3.4 * u + (3.1 * u - 3.1 * us) / 2, u: us });
  } else if (benda === 'kancing') {
    for (let j = 0; j < 10; j++) out.push({ x: fx + 0.1 * u, y: fy + (9 - j) * 0.16 * u, u });
  } else {
    const rows = [3, 4, 3];
    const cx = fx + 1.8 * u;
    let i = 0;
    rows.forEach((cnt, r) => {
      for (let c = 0; c < cnt; c++, i++) out.push({ x: cx + (c - (cnt - 1) / 2) * 0.85 * u - 0.62 * u, y: fy + 1.5 * u + r * 1.05 * u, u: 0.5 * u });
    });
  }
  return out;
}
