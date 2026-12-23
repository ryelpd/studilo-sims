import React from 'react';
import { getSheet } from '../canvas/art';
import { BENDA, SATUAN, type Arah, type BendaId, type SatuanId } from '../../math/ukur';

/* ============================================================================
 * Measured objects and units (Nano Banana sets `benda`, `satuan`, trimmed by
 * scripts/finalize_art.py): the first and last column of each picture are the
 * object's two ends, so its drawn width is exactly length × `u`.
 * ========================================================================== */

const pic = (set: 'benda' | 'satuan', id: string) => {
  const it = getSheet(set)?.items[id];
  return { href: `${import.meta.env.BASE_URL}assets/layers/${set}/${id}.webp`, asp: it ? it.h / it.w : 0.2 };
};
export const bendaHref = (id: BendaId) => pic('benda', id).href;
export const satuanHref = (id: SatuanId) => pic('satuan', id).href;
/** Drawn length and thickness when one clip is `u` long. */
export const ukuranBenda = (id: BendaId, u: number) => {
  const w = BENDA[id].len * u;
  return { w, h: w * pic('benda', id).asp * (BENDA[id].thin ?? 1) };
};
export const ukuranSatuan = (id: SatuanId, u: number) => {
  const w = SATUAN[id].len * u;
  return { w, h: w * pic('satuan', id).asp };
};

/** An object starting at (x, y): to the right (mendatar) or upwards (tegak); y / x is its middle line. */
export const Barang: React.FC<{ id: BendaId; x: number; y: number; u: number; arah?: Arah }> = ({ id, x, y, u, arah = 'mendatar' }) => {
  const { w, h } = ukuranBenda(id, u);
  return (
    <g transform={`translate(${x} ${y})${arah === 'tegak' ? ' rotate(-90)' : ''}`} pointerEvents="none">
      <image href={bendaHref(id)} x={0} y={-h / 2} width={w} height={h} preserveAspectRatio="none" />
    </g>
  );
};

/** A unit with its left end at x and its top at y. */
export const Satuan: React.FC<{ id: SatuanId; x: number; y: number; u: number; opacity?: number; className?: string }> = ({ id, x, y, u, opacity, className }) => {
  const { w, h } = ukuranSatuan(id, u);
  return <image href={satuanHref(id)} x={x} y={y} width={w} height={h} preserveAspectRatio="none" opacity={opacity} className={className} pointerEvents="none" />;
};

export const BarangImg: React.FC<{ id: BendaId }> = ({ id }) => <img src={bendaHref(id)} alt="" draggable={false} className="max-h-11 w-[52px] object-contain" style={BENDA[id].len > 2 && id !== 'buku_tulis' && id !== 'meja_mini' ? { transform: 'rotate(-38deg) scale(1.12)' } : undefined} />;
export const SatuanImg: React.FC<{ id: SatuanId }> = ({ id }) => <img src={satuanHref(id)} alt="" draggable={false} className="object-contain" style={{ width: { klip: 40, penghapus_mini: 42, stik: 50, jengkal: 54 }[id] }} />;
