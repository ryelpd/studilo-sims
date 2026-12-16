import React from 'react';
import { Box } from './common';

/* ============================================================================
 * Layered Nano Banana 3 art for the Modul 4B panels.
 *
 * Each art set is made by scripts/generate_layers.py (config in
 * scripts/layers/<set>.json): transparent WebPs in /assets/layers/<set>/, all on
 * cropped to their bbox on the base canvas, plus a manifest copied to
 * src/data/layers/<set>.json (bboxes in canvas px). The panels draw the
 * anatomy from these <image> layers and anchor their procedural overlays
 * (cilia, particles, tint masks) to the layer bounding boxes.
 * ========================================================================== */

export interface Layer {
  id: string;
  href: string;
  /** bounding box of the visible part, in base-image px */
  x: number;
  y: number;
  w: number;
  h: number;
  /** placement of the layer image itself (full canvas by default) */
  img: { x: number; y: number; w: number; h: number };
}

export interface LayerSet {
  name: string;
  width: number;
  height: number;
  layers: Record<string, Layer>;
}

// manifests written by scripts/generate_layers.py (src/data/layers/<set>.json)
const MANIFESTS = import.meta.glob('../../../data/layers/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;

const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/**
 * Manifest shape (generate_layers.py): { set, width, height, base,
 * layers: [{ id, file, bbox: [x, y, w, h] px, … }] } — each WebP is cropped to its
 * bbox and drawn at that bbox, back to front in manifest order.
 */
export function parseManifest(name: string, raw: unknown): LayerSet | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as { width?: unknown; height?: unknown; layers?: unknown };
  const width = num(m.width);
  const height = num(m.height);
  if (!width || !height || !Array.isArray(m.layers)) return null;
  const dir = `${import.meta.env.BASE_URL}assets/layers/${name}/`;
  const layers: Record<string, Layer> = {};
  for (const l of m.layers as Array<{ id?: unknown; file?: unknown; bbox?: unknown }>) {
    if (typeof l?.id !== 'string' || typeof l.file !== 'string' || !Array.isArray(l.bbox) || l.bbox.length !== 4) continue;
    const [x, y, w, h] = (l.bbox as unknown[]).map((v) => num(v));
    if (w <= 0 || h <= 0) continue;
    const href = l.file.startsWith('/') ? l.file : dir + l.file;
    layers[l.id] = { id: l.id, href, x, y, w, h, img: { x, y, w, h } };
  }
  return { name, width, height, layers };
}

const parsed = new Map<string, LayerSet | null>();

/** Layer set by name; null when its art has not been generated yet. */
export function getLayerSet(name: string): LayerSet | null {
  if (!parsed.has(name)) {
    const key = Object.keys(MANIFESTS).find((k) => k.endsWith(`/${name}.json`));
    parsed.set(name, key ? parseManifest(name, MANIFESTS[key]) : null);
  }
  return parsed.get(name) ?? null;
}

/** Hook form (kept for call-site symmetry; the manifests are bundled). */
export const useLayerSet = (name: string) => getLayerSet(name);

/** Fit a layer set into a world box (contain, centred). */
export function fitArt(set: LayerSet, box: Box) {
  const s = Math.min(box.w / set.width, box.h / set.height);
  const ox = box.x + (box.w - set.width * s) / 2;
  const oy = box.y + (box.h - set.height * s) / 2;
  return {
    s,
    ox,
    oy,
    /** base-image px → world */
    P: (px: number, py: number): [number, number] => [ox + px * s, oy + py * s],
    /** layer bbox in world units */
    bbox: (id: string): Box | null => {
      const l = set.layers[id];
      return l ? { x: ox + l.x * s, y: oy + l.y * s, w: l.w * s, h: l.h * s } : null;
    },
  };
}

export type ArtFit = ReturnType<typeof fitArt>;

/** Draw one layer as an <image> in world units. */
export const LayerImage: React.FC<{ set: LayerSet; fit: ArtFit; id: string; opacity?: number; style?: React.CSSProperties }> = ({ set, fit, id, opacity, style }) => {
  const l = set.layers[id];
  if (!l) return null;
  return (
    <image
      href={l.href}
      x={fit.ox + l.img.x * fit.s}
      y={fit.oy + l.img.y * fit.s}
      width={l.img.w * fit.s}
      height={l.img.h * fit.s}
      preserveAspectRatio="none"
      opacity={opacity}
      style={style}
      pointerEvents="none"
    />
  );
};

/** SVG <mask> that uses a layer's alpha channel (for tinting / clipping overlays). */
export const LayerAlphaMask: React.FC<{ maskId: string; set: LayerSet; fit: ArtFit; ids: string[] }> = ({ maskId, set, fit, ids }) => (
  <mask id={maskId} maskUnits="userSpaceOnUse" x={fit.ox} y={fit.oy} width={set.width * fit.s} height={set.height * fit.s} style={{ maskType: 'alpha' }}>
    {ids.map((id) => (
      <LayerImage key={id} set={set} fit={fit} id={id} />
    ))}
  </mask>
);

/** Placeholder shown while a panel's art set is missing / loading. */
export const ArtPending: React.FC<{ box: Box; name: string }> = ({ box, name }) => (
  <g pointerEvents="none">
    <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={16} fill="#f1f5f9" stroke="#cbd5e1" strokeWidth={2} strokeDasharray="10 8" />
    <text x={box.x + box.w / 2} y={box.y + box.h / 2} fontSize={18} fontWeight={700} fill="#94a3b8" textAnchor="middle">
      ilustrasi “{name}” belum tersedia
    </text>
  </g>
);

/**
 * Fit a layer set so that the union of some layers' bounding boxes fills `box`
 * ('width': match widths, top-aligned; 'contain': fit inside, centred).
 */
export function fitByLayer(set: LayerSet, ids: string | string[], box: Box, mode: 'width' | 'contain' = 'contain'): ArtFit | null {
  const ls = (Array.isArray(ids) ? ids : [ids]).map((id) => set.layers[id]).filter(Boolean);
  if (!ls.length) return null;
  const x0 = Math.min(...ls.map((l) => l.x));
  const y0 = Math.min(...ls.map((l) => l.y));
  const lw = Math.max(...ls.map((l) => l.x + l.w)) - x0;
  const lh = Math.max(...ls.map((l) => l.y + l.h)) - y0;
  const s = mode === 'width' ? box.w / lw : Math.min(box.w / lw, box.h / lh);
  const ox = box.x + (box.w - lw * s) / 2 - x0 * s;
  const oy = (mode === 'width' ? box.y : box.y + (box.h - lh * s) / 2) - y0 * s;
  return {
    s,
    ox,
    oy,
    P: (px: number, py: number): [number, number] => [ox + px * s, oy + py * s],
    bbox: (lid: string): Box | null => {
      const q = set.layers[lid];
      return q ? { x: ox + q.x * s, y: oy + q.y * s, w: q.w * s, h: q.h * s } : null;
    },
  };
}

/** Draw only the bounding box of a layer, centred at (cx, cy) with width w (sprite use). */
export const LayerSprite: React.FC<{ set: LayerSet; id: string; cx: number; cy: number; w: number; opacity?: number }> = ({ set, id, cx, cy, w, opacity }) => {
  const l = set.layers[id];
  if (!l) return null;
  const h = (w * l.h) / l.w;
  return (
    <svg x={cx - w / 2} y={cy - h / 2} width={w} height={h} viewBox={`${l.x - l.img.x} ${l.y - l.img.y} ${l.w} ${l.h}`} overflow="hidden" opacity={opacity} pointerEvents="none">
      <image href={l.href} x={0} y={0} width={l.img.w} height={l.img.h} preserveAspectRatio="none" />
    </svg>
  );
};
