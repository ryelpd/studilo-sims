import React from 'react';
import { getSheet } from '../canvas/art';
import type { Actor } from '../../math/cerita';

/* ============================================================================
 * Concrete objects (Nano Banana sets `benda` and `anak`): one hand, one slim
 * white die-cut border. Two looks per theme so two groups never look alike.
 * ========================================================================== */

export type BendaId = Exclude<Actor, 'anak'> | 'apel_hijau' | 'stik_kayu' | 'stik_biru' | 'ikat_stik' | 'kue_stroberi' | 'kue_cokelat' | 'kelereng_biru' | 'kelereng_kuning' | 'keranjang' | `anak_${1 | 2 | 3 | 4 | 5 | 6}`;

export type TemaId = 'apel' | 'stik' | 'kue' | 'kelereng';
export const TEMA: Record<TemaId, { name: string; noun: string; a: BendaId; b: BendaId; aName: string; bName: string }> = {
  apel: { name: 'Apel', noun: 'apel', a: 'apel_merah', b: 'apel_hijau', aName: 'apel merah', bName: 'apel hijau' },
  stik: { name: 'Stik Es Krim', noun: 'stik', a: 'stik_kayu', b: 'stik_biru', aName: 'stik kayu', bName: 'stik biru' },
  kue: { name: 'Kue', noun: 'kue', a: 'kue_stroberi', b: 'kue_cokelat', aName: 'kue stroberi', bName: 'kue cokelat' },
  kelereng: { name: 'Kelereng', noun: 'kelereng', a: 'kelereng_biru', b: 'kelereng_kuning', aName: 'kelereng biru', bName: 'kelereng kuning' },
};
export const TEMAS: TemaId[] = ['apel', 'stik', 'kue', 'kelereng'];

const item = (id: BendaId) => {
  const set = id.startsWith('anak_') ? 'anak' : 'benda';
  return { set, it: getSheet(set)?.items[id] };
};
export const bendaHref = (id: BendaId) => {
  const { set, it } = item(id);
  return `${import.meta.env.BASE_URL}assets/layers/${set}/${it?.file ?? `${id}.webp`}`;
};
export function bendaSize(id: BendaId, size: number) {
  const { it } = item(id);
  const asp = it ? it.h / it.w : 1;
  return asp > 1 ? { w: size / asp, h: size } : { w: size, h: size * asp };
}

/** An object fitted into a `size` box centred at (x, y), with a small contact shadow. */
export const Benda: React.FC<{ id: BendaId; x: number; y: number; size: number; shadow?: boolean; opacity?: number }> = ({ id, x, y, size, shadow = true, opacity }) => {
  const { w, h } = bendaSize(id, size);
  return (
    <g opacity={opacity} pointerEvents="none">
      {shadow && <ellipse cx={x} cy={y + h / 2 - 1} rx={w * 0.36} ry={size * 0.045} fill="#3b2a14" opacity={0.2} />}
      <image href={bendaHref(id)} x={x - w / 2} y={y - h / 2} width={w} height={h} />
    </g>
  );
};

export const BendaImg: React.FC<{ id: BendaId; className?: string }> = ({ id, className = '' }) => <img src={bendaHref(id)} alt="" draggable={false} className={`object-contain ${className}`} />;
