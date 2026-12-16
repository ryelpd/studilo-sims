import React, { useEffect, useState } from 'react';

/* ============================================================================
 * Layered raster art (Nano Banana 3 → transparent WebP layers + manifest).
 * Body/anatomy visuals in Modul 2 come only from these layers; the scene may
 * transform individual layers (e.g. scale the chest layer to breathe).
 *
 * The manifest loader is tolerant: it accepts
 *   { width, height, layers: [{ id|name, file|src|path, bbox, anchor? }], anchors? }
 * where bbox is [x, y, w, h] | {x, y, w, h} | {x0, y0, x1, y1}, in pixels of
 * the base image. Files are resolved relative to the manifest folder.
 * ========================================================================== */

export const LAYERS_ROOT = `${import.meta.env.BASE_URL}assets/layers`;

export interface ArtLayer {
  id: string;
  href: string;
  x: number;
  y: number;
  w: number;
  h: number;
  anchor?: [number, number];
}

export interface ArtManifest {
  w: number;
  h: number;
  layers: ArtLayer[];
  anchors: Record<string, [number, number]>;
}

type Raw = Record<string, unknown>;
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const pt = (v: unknown): [number, number] | undefined => {
  if (Array.isArray(v) && v.length >= 2) return [num(v[0]), num(v[1])];
  if (v && typeof v === 'object') {
    const o = v as Raw;
    if ('x' in o && 'y' in o) return [num(o.x), num(o.y)];
  }
  return undefined;
};

function bbox(v: unknown): [number, number, number, number] | null {
  if (Array.isArray(v) && v.length >= 4) return [num(v[0]), num(v[1]), num(v[2]), num(v[3])];
  if (v && typeof v === 'object') {
    const o = v as Raw;
    if ('x0' in o) return [num(o.x0), num(o.y0), num(o.x1) - num(o.x0), num(o.y1) - num(o.y0)];
    if ('left' in o) return [num(o.left), num(o.top), num(o.width), num(o.height)];
    return [num(o.x), num(o.y), num(o.w ?? o.width), num(o.h ?? o.height)];
  }
  return null;
}

export function normalizeManifest(raw: Raw, dir: string): ArtManifest | null {
  const size = (raw.size ?? raw.canvas ?? raw.base) as Raw | undefined;
  const w = num(raw.width ?? raw.w ?? size?.width ?? size?.w);
  const h = num(raw.height ?? raw.h ?? size?.height ?? size?.h);
  const list = Array.isArray(raw.layers) ? (raw.layers as Raw[]) : [];
  const layers: ArtLayer[] = [];
  for (const l of list) {
    const file = (l.file ?? l.src ?? l.path ?? l.href) as string | undefined;
    const b = bbox(l.bbox ?? l.box ?? l.rect ?? l);
    if (!file || !b) continue;
    const href = /^(https?:|\/)/.test(file) ? file : `${dir}/${file.replace(/^\.\//, '')}`;
    layers.push({ id: String(l.id ?? l.name ?? file), href, x: b[0], y: b[1], w: b[2] || w, h: b[3] || h, anchor: pt(l.anchor) });
  }
  const anchors: Record<string, [number, number]> = {};
  const rawAnchors = raw.anchors;
  if (rawAnchors && typeof rawAnchors === 'object' && !Array.isArray(rawAnchors)) {
    for (const [k, v] of Object.entries(rawAnchors as Raw)) {
      const p = pt(v);
      if (p) anchors[k] = p;
    }
  }
  for (const l of list) {
    const la = l.anchors;
    if (la && typeof la === 'object' && !Array.isArray(la)) {
      for (const [k, v] of Object.entries(la as Raw)) {
        const p = pt(v);
        if (p && !anchors[k]) anchors[k] = p;
      }
    }
  }
  if (!w || !h || !layers.length) return null;
  return { w, h, layers, anchors };
}

const cache = new Map<string, ArtManifest | 'missing'>();
const pending = new Map<string, Promise<ArtManifest | 'missing'>>();

function loadManifest(id: string): Promise<ArtManifest | 'missing'> {
  const hit = cache.get(id);
  if (hit) return Promise.resolve(hit);
  let p = pending.get(id);
  if (!p) {
    const dir = `${LAYERS_ROOT}/${id}`;
    p = fetch(`${dir}/manifest.json`)
      .then((r) => (r.ok && (r.headers.get('content-type') ?? '').includes('json') ? r.json() : null))
      .then((j: Raw | null) => (j ? normalizeManifest(j, dir) : null) ?? ('missing' as const))
      .catch(() => 'missing' as const)
      .then((m) => {
        cache.set(id, m);
        return m;
      });
    pending.set(id, p);
  }
  return p;
}

/** Manifest for a layer set, `null` while loading, `'missing'` if absent. */
export function useArtManifest(id: string): ArtManifest | 'missing' | null {
  const [m, setM] = useState<ArtManifest | 'missing' | null>(() => cache.get(id) ?? null);
  useEffect(() => {
    let alive = true;
    setM(cache.get(id) ?? null);
    loadManifest(id).then((r) => alive && setM(r));
    return () => {
      alive = false;
    };
  }, [id]);
  return m;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Fit (contain) the manifest canvas into a world box; returns px → world. */
export function fitArt(m: ArtManifest, box: Box, align: 'center' | 'bottom' = 'bottom') {
  const s = Math.min(box.w / m.w, box.h / m.h);
  const ox = box.x + (box.w - m.w * s) / 2;
  const oy = align === 'bottom' ? box.y + box.h - m.h * s : box.y + (box.h - m.h * s) / 2;
  return { s, ox, oy, toWorld: ([x, y]: [number, number]): [number, number] => [ox + x * s, oy + y * s] };
}

export interface LayerXf {
  sx?: number;
  sy?: number;
  dx?: number;
  dy?: number;
  /** transform origin as a fraction of the layer bbox (default 0.5, 0.5) */
  ox?: number;
  oy?: number;
  opacity?: number;
}

/** Find a layer whose id contains any of the keys (case-insensitive). */
export const findLayer = (m: ArtManifest, ...keys: string[]) => m.layers.find((l) => keys.some((k) => l.id.toLowerCase().includes(k)));

/** Draws all layers (in manifest order) fitted into `box`, with optional per-layer transforms. */
export const LayeredArt: React.FC<{
  manifest: ArtManifest;
  box: Box;
  align?: 'center' | 'bottom';
  xf?: (layer: ArtLayer) => LayerXf | undefined;
  onPointerDown?: (e: React.PointerEvent) => void;
  cursor?: string;
}> = ({ manifest, box, align = 'bottom', xf, onPointerDown, cursor }) => {
  const f = fitArt(manifest, box, align);
  return (
    <g transform={`translate(${f.ox} ${f.oy}) scale(${f.s})`} onPointerDown={onPointerDown} style={cursor ? { cursor } : undefined}>
      {manifest.layers.map((l) => {
        const t = xf?.(l);
        let transform: string | undefined;
        if (t) {
          const cx = l.x + l.w * (t.ox ?? 0.5);
          const cy = l.y + l.h * (t.oy ?? 0.5);
          transform = `translate(${(t.dx ?? 0) + cx} ${(t.dy ?? 0) + cy}) scale(${t.sx ?? 1} ${t.sy ?? 1}) translate(${-cx} ${-cy})`;
        }
        return <image key={l.id} href={l.href} x={l.x} y={l.y} width={l.w} height={l.h} transform={transform} opacity={t?.opacity} preserveAspectRatio="none" />;
      })}
    </g>
  );
};

/** Neutral placeholder while layered art is not available (no procedural anatomy). */
export const ArtPlaceholder: React.FC<{ box: Box; title: string; note?: string; children?: React.ReactNode }> = ({ box, title, note, children }) => (
  <g pointerEvents="none">
    <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={24} fill="#f1f5f9" stroke="#94a3b8" strokeWidth={3} strokeDasharray="14 10" />
    <text x={box.x + box.w / 2} y={box.y + 44} fontSize={20} fontWeight={700} fill="#475569" textAnchor="middle">
      {title}
    </text>
    {note && (
      <text x={box.x + box.w / 2} y={box.y + 72} fontSize={17} fontWeight={500} fill="#64748b" textAnchor="middle">
        {note}
      </text>
    )}
    {children}
  </g>
);
