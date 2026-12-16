import React from 'react';
import { getManifest } from '../../canvas/art';
import type { LayerInfo, LayerManifest } from '../../canvas/layers';
import type { HeapId, Wadah as WadahType } from '../../../data/partikel';

/* ============================================================================
 * Containers and sample art for Modul 1 (all Nano Banana 3 layer sets):
 *   alat-toples  — lidded jar: rongga (inside mask), kaca (glass), tutup (lid)
 *   alat-gelas   — beaker: rongga, kaca
 *   bahan-m1/1b  — sample heaps
 *   alat-kit     — magnet, pembakar + api
 * Liquids and gas tints are flat fills clipped to the art's own inside mask.
 * ========================================================================== */

const TOPLES = getManifest('alat-toples')!;
const GELAS = getManifest('alat-gelas')!;
const BAHAN = [getManifest('bahan-m1')!, getManifest('bahan-m1b')!];
export const KIT = getManifest('alat-kit')!;

export const lay = (m: LayerManifest, id: string) => m.layers.find((l) => l.id === id)!;
export const href = (m: LayerManifest, l: LayerInfo) => `${import.meta.env.BASE_URL}assets/layers/${m.set}/${l.file}`;

export interface WadahGeom {
  type: WadahType;
  /** world px per canvas px */
  s: number;
  x0: number;
  y0: number;
  /** inner volume in world units */
  inner: { x: number; y: number; w: number; h: number };
  /** outer glass box */
  glass: { x: number; y: number; w: number; h: number };
  bottom: number;
  cx: number;
}

/** Geometry of a container whose glass is `w` world units wide, centred on cx, its top at `top`. */
export function wadahGeom(type: WadahType, cx: number, top: number, w: number): WadahGeom {
  const m = type === 'toples' ? TOPLES : GELAS;
  const kaca = lay(m, 'kaca');
  const rongga = lay(m, 'rongga');
  const topLayer = type === 'toples' ? lay(m, 'tutup') : kaca;
  const s = w / kaca.bbox[2];
  const x0 = cx - (kaca.bbox[0] + kaca.bbox[2] / 2) * s;
  const y0 = top - topLayer.bbox[1] * s;
  const box = (l: LayerInfo) => ({ x: x0 + l.bbox[0] * s, y: y0 + l.bbox[1] * s, w: l.bbox[2] * s, h: l.bbox[3] * s });
  const glass = box(kaca);
  return { type, s, x0, y0, inner: box(rongga), glass, bottom: glass.y + glass.h, cx };
}

const Img: React.FC<{ m: LayerManifest; id: string; g: { x0: number; y0: number; s: number } } & React.SVGProps<SVGImageElement>> = ({ m, id, g, ...rest }) => {
  const l = lay(m, id);
  return <image href={href(m, l)} x={g.x0 + l.bbox[0] * g.s} y={g.y0 + l.bbox[1] * g.s} width={l.bbox[2] * g.s} height={l.bbox[3] * g.s} preserveAspectRatio="none" {...rest} />;
};

/** Alpha mask of the container's inside (for clipping its contents). */
export const WadahMask: React.FC<{ g: WadahGeom; id: string }> = ({ g, id }) => (
  <mask id={id} maskUnits="userSpaceOnUse" style={{ maskType: 'alpha' }}>
    <Img m={g.type === 'toples' ? TOPLES : GELAS} id="rongga" g={g} />
  </mask>
);

/** Glass drawn over the contents (and the lid for a jar). */
export const WadahGlass: React.FC<{ g: WadahGeom; lid?: boolean }> = ({ g, lid = true }) => (
  <g pointerEvents="none">
    <Img m={g.type === 'toples' ? TOPLES : GELAS} id="kaca" g={g} />
    {g.type === 'toples' && lid && <Img m={TOPLES} id="tutup" g={g} />}
  </g>
);

/** Faint glass tint behind the contents so empty glass still reads as a volume. */
export const WadahBack: React.FC<{ g: WadahGeom }> = ({ g }) => <Img m={g.type === 'toples' ? TOPLES : GELAS} id="rongga" g={g} opacity={0.07} />;

function heapLayer(id: HeapId): [LayerManifest, LayerInfo] {
  for (const m of BAHAN) {
    const l = m.layers.find((q) => q.id === id);
    if (l) return [m, l];
  }
  throw new Error(`heap ${id} missing`);
}

/**
 * A sample heap standing on the container floor: `w` world units wide,
 * centred on cx, its base at `floor`.
 */
export const Heap: React.FC<{ id: HeapId; cx: number; floor: number; w: number; opacity?: number; filter?: string; dx?: number }> = ({ id, cx, floor, w, opacity = 1, filter, dx = 0 }) => {
  if (opacity <= 0.005) return null;
  const [m, l] = heapLayer(id);
  const h = (w * l.bbox[3]) / l.bbox[2];
  return <image href={href(m, l)} x={cx - w / 2 + dx} y={floor - h} width={w} height={h} preserveAspectRatio="none" opacity={opacity} filter={filter} />;
};

/** Height-to-width ratio of a heap's art. */
export const heapAspect = (id: HeapId) => {
  const [, l] = heapLayer(id);
  return l.bbox[3] / l.bbox[2];
};

/** Spirit burner (pembakar) with its generated flame, flame tip at (cx, tipY), `w` wide. */
export const Burner: React.FC<{ cx: number; tipY: number; w: number; lit: boolean; t: number; opacity?: number }> = ({ cx, tipY, w, lit, t, opacity = 1 }) => {
  const body = lay(KIT, 'pembakar');
  const api = lay(KIT, 'api');
  const s = w / body.bbox[2];
  // flame sits above the wick: keep the art's own relative placement
  const bx = cx - (body.bbox[2] * s) / 2;
  const flameTop = tipY;
  const fx = bx + (api.bbox[0] - body.bbox[0]) * s;
  const fw = api.bbox[2] * s;
  const fh = api.bbox[3] * s;
  const by = flameTop + (body.bbox[1] - api.bbox[1]) * s;
  const flick = 1 + Math.sin(t * 17) * 0.06 + Math.sin(t * 29) * 0.04;
  const sway = Math.sin(t * 9) * 2.5;
  const fBase = flameTop + fh;
  return (
    <g opacity={opacity} pointerEvents="none">
      <image href={href(KIT, body)} x={bx} y={by} width={body.bbox[2] * s} height={body.bbox[3] * s} preserveAspectRatio="none" />
      {lit && (
        <g transform={`translate(${fx + fw / 2} ${fBase}) skewX(${sway}) scale(1 ${flick}) translate(${-(fx + fw / 2)} ${-fBase})`}>
          <ellipse cx={fx + fw / 2} cy={fBase - fh * 0.4} rx={fw * 0.9} ry={fh * 0.75} fill="#fdba74" opacity={0.25} filter="url(#heat-blur)" />
          <image href={href(KIT, api)} x={fx} y={flameTop} width={fw} height={fh} preserveAspectRatio="none" />
        </g>
      )}
    </g>
  );
};

/** Height of the burner (flame tip to base) for a body width `w`. */
export function burnerHeight(w: number) {
  const body = lay(KIT, 'pembakar');
  const api = lay(KIT, 'api');
  const s = w / body.bbox[2];
  return (body.bbox[1] + body.bbox[3] - api.bbox[1]) * s;
}

/** Bar magnet art, its LEFT (red) pole tip at (x, cy), `w` long. */
export const Magnet: React.FC<{ x: number; cy: number; w: number; opacity?: number }> = ({ x, cy, w, opacity = 1 }) => {
  const l = lay(KIT, 'magnet');
  const h = (w * l.bbox[3]) / l.bbox[2];
  return <image href={href(KIT, l)} x={x} y={cy - h / 2} width={w} height={h} opacity={opacity} preserveAspectRatio="none" pointerEvents="none" />;
};
