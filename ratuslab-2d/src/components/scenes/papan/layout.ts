import type { BendaId } from '../../../store/uiStore';
import type { PlaceId } from '../../../math/bilangan';
import type { Spot } from '../../../math/papan';
import { bendaFoot } from '../../kit/benda';

/* ============================================================================
 * Geometry of Sub-Lab 1A (Meja Ikat Sepuluh), world 1500 × 1000:
 *
 *   ┌ SUM slip ("4 ikat + 3 satuan = 43") ┐┌ STRIP slip (cara menghitung) ┐
 *   heap (loose, not counted) │ mat "Sudah Dihitung" │ tray "Ikatan Puluhan"
 * ========================================================================== */

export const WORLD_IKAT = { w: 1500, h: 1000 };

export const SUM = { x: 22, y: 16, w: 700, h: 184 };
export const STRIP = { x: 744, y: 16, w: 736, h: 184 };

export const HEAP = { x: 34, y: 304, w: 386, h: 650 };
export const HEAP_ASPECT = HEAP.w / HEAP.h;
export const MAT = { x: 444, y: 226, w: 604, h: 756 };
export const TRAY = { x: 1066, y: 226, w: 420, h: 756 };

export const ROW_Y0 = MAT.y + 100;
/** height available for the rows */
export const ROWS_H = 640;
export const CELL = 52;
export const ROW_X0 = MAT.x + 30;

/** Gather point of a bundle being tied (centre), on the seam between mat and tray. */
export const GATHER = { x: 1056, y: 618 };

/** Rows the mat is laid out for (fixed per table: enough for every object). */
export const rowsFor = (total: number) => Math.max(3, Math.min(10, Math.ceil(total / 10)));
/** Row pitch for a table of `total` objects. */
export const pitchFor = (total: number) => Math.min(124, ROWS_H / rowsFor(total));

type PerBenda = Record<BendaId, number>;
const U_HEAP: PerBenda = { stik: 20, kelereng: 38, kancing: 38, blok: 26 };
const U_TRAY: PerBenda = { stik: 33, kelereng: 38, kancing: 30, blok: 36 };
const U_RATUS: PerBenda = { stik: 31, kelereng: 62, kancing: 58, blok: 40 };

export type Zone = 'heap' | 'tray' | 'ratus';
export function uOf(benda: BendaId, zone: Zone): number {
  return (zone === 'heap' ? U_HEAP : zone === 'tray' ? U_TRAY : U_RATUS)[benda];
}

/** Heap objects are bigger when there are only a few of them. */
export function uHeap(benda: BendaId, slots: number): number {
  const f = Math.max(0.92, Math.min(1.45, 1.55 - slots / 100));
  return U_HEAP[benda] * f;
}

/** Size of a counted object in the rows (height fits the row pitch, width the cell). */
export function uMat(benda: BendaId, total: number): number {
  const room = pitchFor(total) - 28;
  if (benda === 'stik') return Math.min(26, room / 3.1);
  if (benda === 'blok') return Math.min(36, room / 1.686);
  return Math.min(44, room);
}

export interface Placed {
  /** top-left */
  x: number;
  y: number;
  w: number;
  h: number;
  u: number;
  rot: number;
}

const placeAt = (benda: BendaId, kind: PlaceId, u: number, cx: number, cy: number, rot = 0): Placed => {
  const f = bendaFoot(benda, kind, u);
  return { x: cx - f.w / 2, y: cy - f.h / 2, w: f.w, h: f.h, u, rot };
};

/** A heap object at its scattered spot. */
export function heapPlace(benda: BendaId, s: Spot, slots: number): Placed {
  const u = uHeap(benda, slots);
  const rot = benda === 'stik' ? s.r * 78 : benda === 'kancing' ? s.r * 25 : 0;
  return placeAt(benda, 'satuan', u, HEAP.x + s.x * HEAP.w, HEAP.y + s.y * HEAP.h, rot);
}

/** Top of row r in the "sudah dihitung" mat. */
export const rowTop = (r: number, total: number) => ROW_Y0 + r * pitchFor(total);

/** Counted object idx in its neat row (10 per row); the number tag sits below it. */
export function slotPlace(benda: BendaId, idx: number, total: number): Placed {
  const r = Math.floor(idx / 10);
  const c = idx % 10;
  const u = uMat(benda, total);
  return placeAt(benda, 'satuan', u, ROW_X0 + c * CELL + CELL / 2, rowTop(r, total) + (pitchFor(total) - 24) / 2);
}

/** Bundle i in the tray: 2 columns × 5 rows (rods for blocks: one row of 10, like a flat). */
export function bundlePlace(benda: BendaId, i: number): Placed {
  const u = uOf(benda, 'tray');
  if (benda === 'blok') {
    const f = bendaFoot('blok', 'puluhan', u);
    const gap = 39;
    const x0 = TRAY.x + (TRAY.w - (9 * gap + f.w)) / 2;
    return { x: x0 + i * gap, y: TRAY.y + 120, w: f.w, h: f.h, u, rot: 0 };
  }
  const c = i % 2;
  const r = Math.floor(i / 2);
  return placeAt(benda, 'puluhan', u, TRAY.x + 112 + c * 196, TRAY.y + 154 + r * 126);
}

/** The ratusan in the tray. */
export function ratusPlace(benda: BendaId): Placed {
  const u = uOf(benda, 'ratus');
  return placeAt(benda, 'ratusan', u, TRAY.x + TRAY.w / 2, benda === 'blok' ? TRAY.y + 260 : TRAY.y + 330);
}

/** A bundle sitting at the gather point (tray size). */
export function gatherPlace(benda: BendaId): Placed {
  return placeAt(benda, 'puluhan', uOf(benda, 'tray'), GATHER.x, GATHER.y);
}

/**
 * Where the 10 objects sit inside a bundle at (b) while it is being tied:
 * returns the top-left and size of object j (in the bundle's own scale).
 */
export function formation(benda: BendaId, b: Placed, j: number): { x: number; y: number; w: number; h: number } {
  const u = b.u;
  if (benda === 'stik') {
    const sw = 0.8 * u;
    const step = (b.w - sw) / 9;
    return { x: b.x + j * step, y: b.y, w: sw, h: 3.1 * u };
  }
  if (benda === 'kancing') {
    const r = Math.floor(j / 5);
    const c = j % 5;
    return { x: b.x + 0.42 * u + c * 0.98 * u, y: b.y + 0.36 * u + r * 0.98 * u, w: 0.86 * u, h: 0.86 * u };
  }
  if (benda === 'kelereng') {
    // a little pile at the mouth of the pouch
    const c = j % 4;
    const r = Math.floor(j / 4);
    return { x: b.x + 0.25 * u + c * 0.5 * u, y: b.y + 0.15 * u + r * 0.45 * u, w: 0.6 * u, h: 0.6 * u };
  }
  // blok: cubes stacked into the shape of the rod (top cube is the far end)
  const f = bendaFoot('blok', 'satuan', u);
  return { x: b.x, y: b.y + (j * (b.h - f.h)) / 9, w: f.w, h: f.h };
}
