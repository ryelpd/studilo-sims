import React from 'react';
import type { Rect } from './layout';

/* ============================================================================
 * Layered Nano Banana 3 art for Modul 3 (scripts/layers/difusi-*.json →
 * scripts/generate_layers.py). Structure (alveoli, capillary, tissue cells)
 * is raster; everything that moves or changes with the model is drawn on top.
 *
 * Manifest: { width, height, base, layers: [{ id, file, bbox: [x,y,w,h],
 *             mask: { w, h, bits } }] } — pixels of the art canvas.
 * ========================================================================== */

interface RawLayer {
  id: string;
  file: string;
  bbox: [number, number, number, number];
  mask?: { w: number; h: number; bits: string } | null;
}
interface RawManifest {
  set?: string;
  width: number;
  height: number;
  base: string;
  layers: RawLayer[];
}

export interface Mask {
  w: number;
  h: number;
  data: Uint8Array;
}

export interface ArtLayer {
  id: string;
  href: string;
  bbox: [number, number, number, number];
  mask: Mask | null;
}

export interface ArtSet {
  name: string;
  w: number;
  h: number;
  base: string;
  layers: ArtLayer[];
}

function decodeMask(m: RawLayer['mask']): Mask | null {
  if (!m || typeof atob === 'undefined') return null;
  const bin = atob(m.bits);
  const data = new Uint8Array(m.w * m.h);
  for (let i = 0; i < data.length; i++) {
    const byte = bin.charCodeAt(i >> 3);
    data[i] = (byte >> (7 - (i & 7))) & 1;
  }
  return { w: m.w, h: m.h, data };
}

const RAW = import.meta.glob<RawManifest>('../../../data/layers/difusi-*.json', { eager: true, import: 'default' });

const SETS = new Map<string, ArtSet>();
for (const [path, m] of Object.entries(RAW)) {
  const name = path.split('/').pop()!.replace(/\.json$/, '');
  if (!m || !Array.isArray(m.layers) || !m.width || !m.height) continue;
  const dir = `${import.meta.env.BASE_URL}assets/layers/${name}`;
  const url = (f: string) => (f.startsWith('/') ? f : `${dir}/${f}`);
  SETS.set(name, {
    name,
    w: m.width,
    h: m.height,
    base: url(m.base),
    layers: m.layers.map((l) => ({ id: l.id, href: url(l.file), bbox: l.bbox, mask: decodeMask(l.mask) })),
  });
}

/** Art set by name (e.g. "difusi-alveolus"), or null when not generated yet. */
export function getArt(name: string): ArtSet | null {
  return SETS.get(name) ?? null;
}

export function findLayer(art: ArtSet | null, id: string): ArtLayer | undefined {
  return art?.layers.find((l) => l.id === id);
}

/** Art pixels ↔ world units for a zone rect (uniform "contain" fit, centred). */
export interface ArtFit {
  k: number;
  /** world rect covered by the art canvas */
  rect: Rect;
  toWorld: (px: number, py: number) => [number, number];
  toArt: (x: number, y: number) => [number, number];
}

export function fitArt(art: ArtSet, R: Rect): ArtFit {
  const k = Math.min(R.w / art.w, R.h / art.h);
  const ox = R.x + (R.w - art.w * k) / 2;
  const oy = R.y + (R.h - art.h * k) / 2;
  return {
    k,
    rect: { x: ox, y: oy, w: art.w * k, h: art.h * k },
    toWorld: (px, py) => [ox + px * k, oy + py * k],
    toArt: (x, y) => [(x - ox) / k, (y - oy) / k],
  };
}

/* ------------------------------------------------------------ mask queries */

/** World-space sampler over a layer's coarse hit mask. */
export interface MaskSampler {
  /** filled at world point? */
  at: (x: number, y: number) => boolean;
  /** world size of one mask cell */
  cellW: number;
  cellH: number;
  mask: Mask;
  fit: ArtFit;
  art: ArtSet;
}

export function sampler(art: ArtSet, fit: ArtFit, id: string): MaskSampler | null {
  const l = findLayer(art, id);
  if (!l?.mask) return null;
  const m = l.mask;
  const sx = m.w / art.w;
  const sy = m.h / art.h;
  return {
    mask: m,
    fit,
    art,
    cellW: (art.w / m.w) * fit.k,
    cellH: (art.h / m.h) * fit.k,
    at: (x, y) => {
      const [px, py] = fit.toArt(x, y);
      const i = Math.floor(px * sx);
      const j = Math.floor(py * sy);
      if (i < 0 || j < 0 || i >= m.w || j >= m.h) return false;
      return m.data[j * m.w + i] === 1;
    },
  };
}

/** Rows / columns of a mask that are mostly filled → world rect (robust to stray pixels). */
export function maskBand(s: MaskSampler, frac = 0.5): Rect | null {
  const { mask: m, art, fit } = s;
  const rows: number[] = [];
  const cols: number[] = [];
  for (let j = 0; j < m.h; j++) {
    let n = 0;
    for (let i = 0; i < m.w; i++) n += m.data[j * m.w + i];
    if (n / m.w >= frac) rows.push(j);
  }
  if (!rows.length) return null;
  const j0 = rows[0];
  const j1 = rows[rows.length - 1];
  for (let i = 0; i < m.w; i++) {
    let n = 0;
    for (let j = j0; j <= j1; j++) n += m.data[j * m.w + i];
    if (n / (j1 - j0 + 1) >= 0.6) cols.push(i);
  }
  if (!cols.length) return null;
  const pxW = art.w / m.w;
  const pxH = art.h / m.h;
  const [x0, y0] = fit.toWorld(cols[0] * pxW, j0 * pxH);
  const [x1, y1] = fit.toWorld((cols[cols.length - 1] + 1) * pxW, (j1 + 1) * pxH);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** World bbox of all filled cells of a mask. */
export function maskBox(s: MaskSampler): Rect | null {
  const { mask: m, art, fit } = s;
  let i0 = m.w;
  let i1 = -1;
  let j0 = m.h;
  let j1 = -1;
  for (let j = 0; j < m.h; j++)
    for (let i = 0; i < m.w; i++)
      if (m.data[j * m.w + i]) {
        i0 = Math.min(i0, i);
        i1 = Math.max(i1, i);
        j0 = Math.min(j0, j);
        j1 = Math.max(j1, j);
      }
  if (i1 < 0) return null;
  const pxW = art.w / m.w;
  const pxH = art.h / m.h;
  const [x0, y0] = fit.toWorld(i0 * pxW, j0 * pxH);
  const [x1, y1] = fit.toWorld((i1 + 1) * pxW, (j1 + 1) * pxH);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Lowest filled world y in the mask column under world x (null if empty). */
export function maskBottom(s: MaskSampler, x: number): number | null {
  const { mask: m, art, fit } = s;
  const [px] = fit.toArt(x, 0);
  const i = Math.floor((px * m.w) / art.w);
  if (i < 0 || i >= m.w) return null;
  for (let j = m.h - 1; j >= 0; j--) {
    if (m.data[j * m.w + i]) return fit.toWorld(0, ((j + 1) * art.h) / m.h)[1];
  }
  return null;
}

/** World centres of filled cells inside a world rect (used for mitochondria). */
export function maskPoints(s: MaskSampler, r: Rect): Array<[number, number]> {
  const { mask: m, art, fit } = s;
  const out: Array<[number, number]> = [];
  for (let j = 0; j < m.h; j++)
    for (let i = 0; i < m.w; i++) {
      if (!m.data[j * m.w + i]) continue;
      const [x, y] = fit.toWorld(((i + 0.5) * art.w) / m.w, ((j + 0.5) * art.h) / m.h);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) out.push([x, y]);
    }
  return out;
}

/* ---------------------------------------------------------------- render */

/** Base picture or selected layers as <image> elements (world units). */
export const ArtImage: React.FC<{ art: ArtSet; fit: ArtFit; layer?: string; opacity?: number }> = ({ art, fit, layer, opacity = 1 }) => {
  if (opacity <= 0.001) return null;
  if (!layer) {
    return <image href={art.base} x={fit.rect.x} y={fit.rect.y} width={fit.rect.w} height={fit.rect.h} preserveAspectRatio="none" pointerEvents="none" />;
  }
  const l = findLayer(art, layer);
  if (!l) return null;
  const [x, y, w, h] = l.bbox;
  return (
    <image
      href={l.href}
      x={fit.rect.x + x * fit.k}
      y={fit.rect.y + y * fit.k}
      width={w * fit.k}
      height={h * fit.k}
      opacity={opacity}
      preserveAspectRatio="none"
      pointerEvents="none"
      style={{ transition: 'opacity 400ms ease' }}
    />
  );
};
