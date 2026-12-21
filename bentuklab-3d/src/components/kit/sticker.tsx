import React from 'react';
import { getSheet } from '../canvas/art';
import type { StickerId } from '../../math/solids';

/* ============================================================================
 * Everyday-object stickers (Nano Banana set `stiker`, thick white outline):
 * dadu, rubik, kotak susu, penghapus, buku, kaleng, baterai, topi ulang tahun,
 * contong es krim, kerucut lalu lintas, bola sepak, kelereng, jeruk, jam
 * dinding, pizza and the maskot; set `stiker2`: tenda kemah, piramida, dadu
 * limas and atap gazebo (limas family). SVG <Sticker> for the stage, <StickerImg>
 * for the HUD.
 * ========================================================================== */

/** Limas stickers live in a second sheet (`stiker2`). */
const LIMAS_STICKERS: StickerId[] = ['tenda', 'piramida', 'dadu_limas', 'atap_gazebo'];
const setOf = (id: StickerId) => (LIMAS_STICKERS.includes(id) ? 'stiker2' : 'stiker');

export const stickerHref = (id: StickerId) => {
  const set = setOf(id);
  const it = getSheet(set)?.items[id];
  return `${import.meta.env.BASE_URL}assets/layers/${set}/${it?.file ?? `${id}.webp`}`;
};

/** Aspect (h / w) of a sticker. */
export function stickerAspect(id: StickerId) {
  const it = getSheet(setOf(id))?.items[id];
  return it ? it.h / it.w : 1;
}

/** Sticker that fits a `size` box, centred at (cx, cy), with a soft contact shadow. */
export const Sticker: React.FC<{ id: StickerId; cx: number; cy: number; size: number; rot?: number; shadow?: boolean; opacity?: number } & Omit<React.SVGProps<SVGGElement>, 'id'>> = ({ id, cx, cy, size, rot = 0, shadow = true, opacity, ...rest }) => {
  const asp = stickerAspect(id);
  const w = asp > 1 ? size / asp : size;
  const h = asp > 1 ? size : size * asp;
  return (
    <g {...rest} transform={rot ? `rotate(${rot} ${cx} ${cy})` : undefined} opacity={opacity}>
      {shadow && <ellipse cx={cx} cy={cy + h / 2 - 2} rx={w * 0.42} ry={Math.max(4, h * 0.05)} fill="#3b2a14" opacity={0.18} style={{ filter: 'blur(4px)' }} pointerEvents="none" />}
      <image href={stickerHref(id)} x={cx - w / 2} y={cy - h / 2} width={w} height={h} />
    </g>
  );
};

/** Sticker as an <img> (HUD, inspector cards). */
export const StickerImg: React.FC<{ id: StickerId; className?: string; title?: string }> = ({ id, className = 'h-12 w-12', title }) => <img src={stickerHref(id)} alt={title ?? ''} title={title} draggable={false} className={`object-contain ${className}`} />;
