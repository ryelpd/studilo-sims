import type { DifusiParams } from '../../../math/difusi';
import type { DifusiZone } from '../../../store/difusiStore';
import { ArtFit, ArtSet, MaskSampler, fitArt, maskBand, maskBottom, maskBox, maskPoints, sampler } from './art';

/* ============================================================================
 * Geometry of the two zones in WORLD units, calibrated from the layered art
 * (hit masks of the air space, capillary lumen, cells and mitochondria) so
 * that particles stay inside the drawn structures.
 * ========================================================================== */

export const WORLD = { w: 1600, h: 940 };

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const ALV_SET = 'difusi-alveolus';
export const JAR_SET = 'difusi-jaringan';

/** Layer ids in scripts/layers/difusi-*.json */
export const ALV = { damaged: 'alveolus_rusak', airHealthy: 'rongga_sehat', airDamaged: 'rongga_rusak', lumen: 'kapiler_lumen' } as const;
export const JAR = { lumen: 'kapiler_lumen', cells: 'sel', mito: 'mitokondria' } as const;
const CELL_COUNT = 5;

export function zoneRects(zone: DifusiZone): { alv: Rect | null; jar: Rect | null } {
  if (zone === 'alveolus') return { alv: { x: 0, y: 0, w: WORLD.w, h: WORLD.h }, jar: null };
  if (zone === 'jaringan') return { alv: null, jar: { x: 0, y: 0, w: WORLD.w, h: WORLD.h } };
  return { alv: { x: 0, y: 0, w: WORLD.w, h: 462 }, jar: { x: 0, y: 478, w: WORLD.w, h: 462 } };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** font scale: grows slower than geometry */
export const fontOf = (u: number) => 1 + (u - 1) * 0.5;

/* -------------------------------------------------------------- alveolus */

export interface AlvLayout {
  R: Rect;
  /** size factor (1 in the stacked view) */
  u: number;
  fit: ArtFit;
  art: ArtSet;
  /** capillary lumen */
  cx0: number;
  cx1: number;
  capTop: number;
  capBot: number;
  /** thickness of the fluid / mucus lining (world units) */
  fluidW: number;
  /** active exchange (contact) region and its maximum extent */
  c0: number;
  c1: number;
  m0: number;
  m1: number;
  /** bronchiole opening at the top of the air space */
  bx: number;
  inletY: number;
  inletW: number;
  /** air-space bbox (world) */
  sac: Rect;
  /** air layer id currently used (healthy or damaged) */
  airLayer: string;
  /** is (x, y) inside the air with margin m (fluid excluded)? */
  air: (x: number, y: number, m: number) => boolean;
  /** air floor (top of the fluid layer) at x, or null outside the sac */
  floor: (x: number) => number | null;
  /** raw bottom of the air space at x (top of the wall), or null */
  bottom: (x: number) => number | null;
}

export function alvLayout(R: Rect, p: Pick<DifusiParams, 'luas' | 'tebal'>, art: ArtSet): AlvLayout | null {
  const fit = fitArt(art, R);
  const u = fit.rect.h / 462;
  const damaged = p.luas < 55;
  const airLayer = damaged ? ALV.airDamaged : ALV.airHealthy;
  const airS = sampler(art, fit, airLayer);
  const lumS = sampler(art, fit, ALV.lumen);
  if (!airS || !lumS) return null;
  const lumen = maskBand(lumS) ?? { x: fit.rect.x, y: fit.rect.y + fit.rect.h * 0.74, w: fit.rect.w, h: fit.rect.h * 0.14 };
  const sac = maskBox(airS) ?? fit.rect;
  const t = clamp((p.tebal - 0.5) / 2.5, 0, 1);
  const fluidW = t * 30 * u;

  // smoothed column bottoms of the air space (coarse mask → gentle curve)
  const cache = new Map<number, number | null>();
  const colKey = (x: number) => Math.round(x / (airS.cellW / 2));
  const bottom = (x: number): number | null => {
    const key = colKey(x);
    if (cache.has(key)) return cache.get(key)!;
    const xs = [x - airS.cellW * 0.5, x, x + airS.cellW * 0.5];
    const vals = xs.map((xx) => maskBottom(airS, xx));
    const mid = vals[1];
    let v: number | null = null;
    if (mid !== null) {
      const ok = vals.filter((q): q is number => q !== null);
      v = ok.reduce((a, b) => a + b, 0) / ok.length - airS.cellH * 0.15;
    }
    cache.set(key, v);
    return v;
  };
  const floor = (x: number) => {
    const b = bottom(x);
    return b === null ? null : b - fluidW;
  };
  const air = (x: number, y: number, m: number) => {
    const f = floor(x);
    if (f === null || y + m > f) return false;
    return airS.at(x, y) && airS.at(x - m, y) && airS.at(x + m, y) && airS.at(x, y - m);
  };

  // contact: columns where the sac bottom sits on the capillary
  const tol = 2.4 * airS.cellH;
  let m0 = Infinity;
  let m1 = -Infinity;
  for (let x = sac.x; x <= sac.x + sac.w; x += airS.cellW / 2) {
    const b = maskBottom(airS, x);
    if (b !== null && b >= lumen.y - tol) {
      m0 = Math.min(m0, x);
      m1 = Math.max(m1, x);
    }
  }
  if (!Number.isFinite(m0)) {
    m0 = sac.x + sac.w * 0.2;
    m1 = sac.x + sac.w * 0.8;
  }
  const mid = (m0 + m1) / 2;
  const half = ((m1 - m0) * clamp(p.luas, 1, 100)) / 200;

  // bronchiole opening: top-most row of the air mask
  let bx = sac.x + sac.w / 2;
  let inletW = 60 * u;
  const inletY = sac.y + airS.cellH * 0.5;
  {
    let xs0 = Infinity;
    let xs1 = -Infinity;
    for (let x = sac.x; x <= sac.x + sac.w; x += airS.cellW / 2) {
      if (airS.at(x, inletY)) {
        xs0 = Math.min(xs0, x);
        xs1 = Math.max(xs1, x);
      }
    }
    if (Number.isFinite(xs0)) {
      bx = (xs0 + xs1) / 2;
      inletW = Math.max(20 * u, xs1 - xs0);
    }
  }

  return {
    R,
    u,
    fit,
    art,
    cx0: lumen.x,
    cx1: lumen.x + lumen.w,
    capTop: lumen.y,
    capBot: lumen.y + lumen.h,
    fluidW,
    c0: mid - half,
    c1: mid + half,
    m0,
    m1,
    bx,
    inletY,
    inletW,
    sac,
    airLayer,
    air,
    floor,
    bottom,
  };
}

/** Band of fluid/mucus lining the floor of the air space (one path per run). */
export function fluidPath(L: AlvLayout): string {
  const step = 6 * L.u;
  const runs: Array<Array<[number, number]>> = [];
  let cur: Array<[number, number]> = [];
  for (let x = L.sac.x; x <= L.sac.x + L.sac.w; x += step) {
    const b = L.bottom(x);
    if (b === null) {
      if (cur.length > 1) runs.push(cur);
      cur = [];
    } else cur.push([x, b]);
  }
  if (cur.length > 1) runs.push(cur);
  return runs
    .map((run) => {
      const top = run.map(([x, b]) => `${x.toFixed(1)} ${(b - L.fluidW).toFixed(1)}`);
      const bot = run.map(([x, b]) => `${x.toFixed(1)} ${(b + 4 * L.u).toFixed(1)}`).reverse();
      return `M${top.join(' L')} L${bot.join(' L')} Z`;
    })
    .join(' ');
}

/* ---------------------------------------------------------------- tissue */

export interface Cell {
  x: number;
  y: number;
  w: number;
  h: number;
  mitos: Array<{ x: number; y: number }>;
}

export interface JarLayout {
  R: Rect;
  u: number;
  fit: ArtFit;
  art: ArtSet;
  cx0: number;
  cx1: number;
  capTop: number;
  capBot: number;
  /** capillary wall thickness below the lumen */
  wallW: number;
  cellTop: number;
  cellBot: number;
  cells: Cell[];
  cellMask: MaskSampler | null;
}

export function jarLayout(R: Rect, art: ArtSet): JarLayout | null {
  const fit = fitArt(art, R);
  const u = fit.rect.h / 462;
  const lumS = sampler(art, fit, JAR.lumen);
  const cellS = sampler(art, fit, JAR.cells);
  const mitoS = sampler(art, fit, JAR.mito);
  if (!lumS || !cellS) return null;
  const lumen = maskBand(lumS) ?? maskBox(lumS);
  const box = maskBox(cellS);
  if (!lumen || !box) return null;
  const cells: Cell[] = [];
  const cw = box.w / CELL_COUNT;
  for (let i = 0; i < CELL_COUNT; i++) {
    const r = { x: box.x + i * cw + 6 * u, y: box.y + 4 * u, w: cw - 12 * u, h: box.h - 8 * u };
    let mitos: Array<{ x: number; y: number }> = [];
    const pts = mitoS ? maskPoints(mitoS, r) : [];
    if (pts.length >= 3) {
      pts.sort((a, b) => a[1] - b[1]);
      const n = pts.length;
      for (let g = 0; g < 3; g++) {
        const part = pts.slice(Math.floor((g * n) / 3), Math.floor(((g + 1) * n) / 3));
        if (!part.length) continue;
        mitos.push({ x: part.reduce((s, q) => s + q[0], 0) / part.length, y: part.reduce((s, q) => s + q[1], 0) / part.length });
      }
    }
    if (!mitos.length) {
      mitos = [
        { x: r.x + r.w * 0.65, y: r.y + r.h * 0.3 },
        { x: r.x + r.w * 0.75, y: r.y + r.h * 0.55 },
        { x: r.x + r.w * 0.6, y: r.y + r.h * 0.8 },
      ];
    }
    cells.push({ ...r, mitos });
  }
  return {
    R,
    u,
    fit,
    art,
    cx0: lumen.x,
    cx1: lumen.x + lumen.w,
    capTop: lumen.y,
    capBot: lumen.y + lumen.h,
    wallW: Math.max(6 * u, (box.y - (lumen.y + lumen.h)) * 0.4),
    cellTop: box.y,
    cellBot: box.y + box.h,
    cells,
    cellMask: cellS,
  };
}

export function cellAt(J: JarLayout, x: number, y: number, m = 0): number {
  for (let i = 0; i < J.cells.length; i++) {
    const c = J.cells[i];
    if (x > c.x + m && x < c.x + c.w - m && y > c.y + m && y < c.y + c.h - m) {
      if (!J.cellMask || J.cellMask.at(x, y)) return i;
    }
  }
  return -1;
}
