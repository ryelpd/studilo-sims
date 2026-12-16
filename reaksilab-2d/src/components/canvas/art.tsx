import React from 'react';
import type { LayerInfo, LayerManifest } from './layers';

/* ============================================================================
 * Placing Nano Banana 3 layer sets (scripts/generate_layers.py) on the stage.
 * Manifests are bundled from src/data/layers/*.json; images are served from
 * /assets/layers/<set>/. `artMap` maps canvas px of a set to world units.
 * ========================================================================== */

const MANIFESTS = import.meta.glob<LayerManifest>('../../data/layers/*.json', { eager: true, import: 'default' });

export function getManifest(set: string): LayerManifest | null {
  return MANIFESTS[`../../data/layers/${set}.json`] ?? null;
}

export interface ArtMap {
  m: LayerManifest;
  /** world units per canvas px */
  s: number;
  x: (px: number) => number;
  y: (py: number) => number;
  /** world point of a canvas point */
  p: (pt: readonly number[]) => [number, number];
  /** world rect of a layer's bbox */
  box: (l: LayerInfo) => { x: number; y: number; width: number; height: number };
  layer: (id: string) => LayerInfo;
  href: (fileOrLayer: string | LayerInfo) => string;
}

/** Map a set so its canvas top-left sits at world (x0, y0) and its width spans `w` world units. */
export function artMap(m: LayerManifest, x0: number, y0: number, w: number): ArtMap {
  const s = w / m.width;
  const x = (px: number) => x0 + px * s;
  const y = (py: number) => y0 + py * s;
  const layer = (id: string) => {
    const l = m.layers.find((q) => q.id === id);
    if (!l) throw new Error(`layer ${id} missing in ${m.set}`);
    return l;
  };
  return {
    m,
    s,
    x,
    y,
    p: (pt) => [x(pt[0]), y(pt[1])],
    box: (l) => ({ x: x(l.bbox[0]), y: y(l.bbox[1]), width: l.bbox[2] * s, height: l.bbox[3] * s }),
    layer,
    href: (f) => `${import.meta.env.BASE_URL}assets/layers/${m.set}/${typeof f === 'string' ? f : f.file}`,
  };
}

/** The set's full base picture. */
export const ArtBase: React.FC<{ a: ArtMap } & React.SVGProps<SVGImageElement>> = ({ a, ...rest }) => (
  <image href={a.href(a.m.base)} x={a.x(0)} y={a.y(0)} width={a.m.width * a.s} height={a.m.height * a.s} preserveAspectRatio="none" {...rest} />
);

/** One isolated layer at its registered place. */
export const ArtLayer: React.FC<{ a: ArtMap; id: string } & React.SVGProps<SVGImageElement>> = ({ a, id, ...rest }) => {
  const l = a.layer(id);
  return <image href={a.href(l)} {...a.box(l)} preserveAspectRatio="none" {...rest} />;
};

/**
 * An alpha mask from a layer (e.g. the inside of a beaker), for clipping liquids,
 * particles or tints to the shape the art actually has.
 */
export const ArtMask: React.FC<{ a: ArtMap; id: string; maskId: string }> = ({ a, id, maskId }) => {
  const l = a.layer(id);
  const b = a.box(l);
  // explicit region: without it the mask defaults to −10%…120% of the viewport and clips far-away art
  return (
    <mask id={maskId} maskUnits="userSpaceOnUse" x={b.x - 2} y={b.y - 2} width={b.width + 4} height={b.height + 4} style={{ maskType: 'alpha' }}>
      <image href={a.href(l)} {...b} preserveAspectRatio="none" />
    </mask>
  );
};

/* ---------------------------------------------------------------- sheets ---
 * Sprite sheets (scripts/generate_layers.py with "sheet": true): many small
 * isolated objects, each trimmed to its own transparent webp.
 * ------------------------------------------------------------------------ */

export interface SheetManifest {
  set: string;
  sheet: true;
  items: Record<string, { file: string; w: number; h: number }>;
}

export function getSheet(set: string): SheetManifest | null {
  return (MANIFESTS[`../../data/layers/${set}.json`] as unknown as SheetManifest) ?? null;
}

/** Natural aspect (h / w) of a sheet item, 1 if unknown. */
export function sheetAspect(set: string, id: string): number {
  const it = getSheet(set)?.items[id];
  return it ? it.h / it.w : 1;
}

/**
 * A sheet item centred at (cx, cy), fitted into a `size` × `size` box (world
 * units) keeping its aspect. Renders nothing if the item is missing.
 */
export const SheetItem: React.FC<{ set: string; id: string; cx: number; cy: number; size: number } & Omit<React.SVGProps<SVGImageElement>, 'id'>> = ({ set, id, cx, cy, size, ...rest }) => {
  const it = getSheet(set)?.items[id];
  if (!it) return null;
  const k = size / Math.max(it.w, it.h);
  const w = it.w * k;
  const h = it.h * k;
  return <image href={`${import.meta.env.BASE_URL}assets/layers/${set}/${it.file}`} x={cx - w / 2} y={cy - h / 2} width={w} height={h} preserveAspectRatio="none" {...rest} />;
};

/** One separate piece of a layer ("components" option) at its place, e.g. a single receptor. */
export const ArtPiece: React.FC<{ a: ArtMap; id: string; index: number; clipId: string } & React.SVGProps<SVGGElement>> = ({ a, id, index, clipId, ...rest }) => {
  const l = a.layer(id);
  const p = l.pieces?.[index];
  if (!p) return null;
  return (
    <g {...rest}>
      <clipPath id={clipId}>
        <rect x={a.x(p[0])} y={a.y(p[1])} width={p[2] * a.s} height={p[3] * a.s} />
      </clipPath>
      <image href={a.href(l)} {...a.box(l)} preserveAspectRatio="none" clipPath={`url(#${clipId})`} />
    </g>
  );
};
