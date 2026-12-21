import React from 'react';
import { getSheet } from '../canvas/art';

/* ============================================================================
 * Stickers (Nano Banana set `stiker`, thick white outline): the concrete
 * objects in two colours per theme, the frog, the sparrow, the mascot, a
 * basket, a tray, a river stone and a lily pad; set `stiker2`: six friends
 * (anak_1…6), a lunch box, a cupcake and a flying sparrow. SVG <Sticker> for the stage,
 * <StickerImg> for the HUD.
 * ========================================================================== */

export type StickerId =
  | 'apel_merah' | 'apel_hijau'
  | 'stroberi_merah' | 'stroberi_kuning'
  | 'donat_stroberi' | 'donat_cokelat'
  | 'balon_biru' | 'balon_kuning'
  | 'katak_diam' | 'katak_lompat' | 'burung_pipit' | 'maskot'
  | 'keranjang' | 'nampan' | 'batu_sungai' | 'daun_teratai'
  // set `stiker2`: friends for the stories, lunch box, cupcake, flying sparrow
  | 'anak_1' | 'anak_2' | 'anak_3' | 'anak_4' | 'anak_5' | 'anak_6'
  | 'kotak_bekal' | 'kue' | 'burung_terbang';

const setOf = (id: StickerId) => (/^(anak_|kotak_bekal|kue|burung_terbang)/.test(id) ? 'stiker2' : 'stiker');

/** Concrete-object themes: group A and group B always have different colours (PRD §2). */
export type TemaId = 'apel' | 'stroberi' | 'donat' | 'balon';
export const TEMA: Record<TemaId, { name: string; a: StickerId; b: StickerId; aName: string; bName: string; colorA: string; colorB: string }> = {
  apel: { name: 'Apel', a: 'apel_merah', b: 'apel_hijau', aName: 'apel merah', bName: 'apel hijau', colorA: '#dc2626', colorB: '#16a34a' },
  stroberi: { name: 'Stroberi', a: 'stroberi_merah', b: 'stroberi_kuning', aName: 'stroberi merah', bName: 'stroberi kuning', colorA: '#e11d48', colorB: '#ca8a04' },
  donat: { name: 'Donat', a: 'donat_stroberi', b: 'donat_cokelat', aName: 'donat stroberi', bName: 'donat cokelat', colorA: '#db2777', colorB: '#78350f' },
  balon: { name: 'Balon', a: 'balon_biru', b: 'balon_kuning', aName: 'balon biru', bName: 'balon kuning', colorA: '#2563eb', colorB: '#ca8a04' },
};
export const TEMAS: TemaId[] = ['apel', 'stroberi', 'donat', 'balon'];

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
export const Sticker: React.FC<{ id: StickerId; cx: number; cy: number; size: number; rot?: number; flip?: boolean; shadow?: boolean; opacity?: number } & Omit<React.SVGProps<SVGGElement>, 'id'>> = ({ id, cx, cy, size, rot = 0, flip = false, shadow = true, opacity, ...rest }) => {
  const asp = stickerAspect(id);
  const w = asp > 1 ? size / asp : size;
  const h = asp > 1 ? size : size * asp;
  const t = [rot ? `rotate(${rot} ${cx} ${cy})` : '', flip ? `translate(${2 * cx} 0) scale(-1 1)` : ''].join(' ').trim();
  return (
    <g {...rest} transform={t || undefined} opacity={opacity}>
      {shadow && <ellipse cx={cx} cy={cy + h / 2 - 2} rx={w * 0.4} ry={Math.max(4, h * 0.05)} fill="#3b2a14" opacity={0.18} style={{ filter: 'blur(4px)' }} pointerEvents="none" />}
      <image href={stickerHref(id)} x={cx - w / 2} y={cy - h / 2} width={w} height={h} />
    </g>
  );
};

/** Sticker as an <img> (HUD, inspector cards). */
export const StickerImg: React.FC<{ id: StickerId; className?: string; title?: string }> = ({ id, className = 'h-12 w-12', title }) => <img src={stickerHref(id)} alt={title ?? ''} title={title} draggable={false} className={`object-contain ${className}`} />;
