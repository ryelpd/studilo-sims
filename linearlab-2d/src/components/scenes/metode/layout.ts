import { BoardView, MAX_SPAN, MIN_SPAN, PlaneSize } from '../../../store/linearStore';

/* ============================================================================
 * Free-area layout for Modul 2: everything drawn on the canvas stays left of
 * the inspector (freeW), below the top pill and above the dock.
 * ========================================================================== */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Top pill (module nav + method tabs) and bottom dock reservations in px. */
export const TOP_RESERVE = 124;
export const BOTTOM_RESERVE = 92;
export const SIDE_MARGIN = 24;

/** The part of the free area that is not covered by floating HUD parts. */
export function workRect(plane: PlaneSize, hudVisible = true): Rect {
  const top = hudVisible ? TOP_RESERVE : 24;
  // portrait tablets: the inspector becomes a bottom sheet (max 40vh above the dock)
  const sheet = hudVisible && plane.w <= 840 && plane.h > plane.w;
  const bottom = !hudVisible ? 24 : sheet ? 74 + plane.h * 0.4 + 12 : BOTTOM_RESERVE;
  const w = Math.max(120, plane.freeW - SIDE_MARGIN * 2);
  const h = Math.max(120, plane.h - top - bottom);
  return { x: SIDE_MARGIN, y: top, w, h };
}

/**
 * Board view that fits graph points inside a px rectangle of the free area
 * (instead of the whole canvas), so floating cards never cover them.
 */
export function fitViewInRect(
  points: Array<[number, number]>,
  rect: Rect,
  plane: PlaneSize,
  minSpan = 6,
  margin = 1.3,
): BoardView {
  const pts = points.filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
  if (!pts.length) return { cx: 0, cy: 0, spanX: 20 };
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x);
    y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const dx = Math.max(x1 - x0, 1e-9) * margin;
  const dy = Math.max(y1 - y0, 1e-9) * margin;
  let ppu = Math.min(rect.w / dx, rect.h / dy);
  let spanX = plane.freeW / ppu;
  // minimum span measured in the rectangle's own width
  const minFree = (minSpan * plane.freeW) / Math.max(1, rect.w);
  spanX = Math.min(MAX_SPAN, Math.max(MIN_SPAN, minFree, spanX));
  ppu = plane.freeW / spanX;
  const xc = (x0 + x1) / 2;
  const yc = (y0 + y1) / 2;
  const rcx = rect.x + rect.w / 2;
  const rcy = rect.y + rect.h / 2;
  return { spanX, cx: xc - (rcx - plane.freeW / 2) / ppu, cy: yc + (rcy - plane.h / 2) / ppu };
}
