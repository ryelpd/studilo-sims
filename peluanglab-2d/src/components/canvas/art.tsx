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
  return (
    <mask id={maskId} maskUnits="userSpaceOnUse" style={{ maskType: 'alpha' }}>
      <image href={a.href(l)} {...a.box(l)} preserveAspectRatio="none" />
    </mask>
  );
};
