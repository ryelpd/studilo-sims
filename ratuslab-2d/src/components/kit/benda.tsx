import React from 'react';
import { getSheet } from '../canvas/art';
import type { BendaId } from '../../store/uiStore';
import type { PlaceId } from '../../math/bilangan';
import { Block, blockSize } from './blocks';

/* ============================================================================
 * Concrete counting objects (Nano Banana sticker set `stiker`, white sticker
 * outline): stik es krim, kelereng, kancing, plus karet gelang, kantong,
 * kartu, wadah, toples and the maskot. Groups of ten / a hundred are put
 * together from the single stickers, so every bundle shows exactly 10 things.
 *
 *   satuan   one object          (stik · kelereng · kancing · kubus)
 *   puluhan  a bundle of ten     (ikat 10 stik + karet · kantong 10 kelereng ·
 *                                 kartu 10 kancing · batang Dienes)
 *   ratusan  a hundred           (10 ikat + karet besar · toples 100 kelereng ·
 *                                 10 kartu ditumpuk · lempeng Dienes)
 *
 * Sizes are in "u" (world units per unit object); every item is drawn with its
 * top-left at (x, y) inside the footprint bendaFoot() returns.
 * ========================================================================== */

export type StickerId = 'stik' | 'kelereng' | 'kancing' | 'karet' | 'kantong' | 'kartu' | 'wadah' | 'toples' | 'maskot';

export const stickerHref = (id: StickerId) => {
  const it = getSheet('stiker')?.items[id];
  return `${import.meta.env.BASE_URL}assets/layers/stiker/${it?.file ?? `${id}.webp`}`;
};

/** Height of a sticker drawn `w` wide (keeps the art's aspect). */
export function stickerH(id: StickerId, w: number) {
  const it = getSheet('stiker')?.items[id];
  return it ? (w * it.h) / it.w : w;
}

export const Sticker: React.FC<{ id: StickerId; x: number; y: number; w: number; h?: number; rot?: number; opacity?: number; filter?: string; shadow?: boolean } & Omit<React.SVGProps<SVGGElement>, 'id' | 'filter'>> = ({ id, x, y, w, h, rot = 0, opacity, filter, shadow = true, ...rest }) => {
  const hh = h ?? stickerH(id, w);
  return (
    <g {...rest} transform={rot ? `rotate(${rot} ${x + w / 2} ${y + hh / 2})` : undefined}>
      {shadow && <ellipse cx={x + w / 2} cy={y + hh - 2} rx={w * 0.46} ry={Math.max(3, Math.min(10, hh * 0.06))} fill="#3b2a14" opacity={0.16} style={{ filter: 'blur(3px)' }} pointerEvents="none" />}
      <image href={stickerHref(id)} x={x} y={y} width={w} height={hh} preserveAspectRatio="none" opacity={opacity} filter={filter} />
    </g>
  );
};

/* -------------------------------------------------------- kancing colours */

/** Button colours (no purple / green / orange, so they never read as a place value). */
export const KANCING_COLORS = ['#ef4444', '#f59e0b', '#0ea5e9', '#ec4899', '#14b8a6'];

const tintId = (c: string) => `tint-${c.slice(1)}`;

/** Put once inside the Stage's <svg> (any <defs> place): tint filters for the grey button sticker. */
export const BendaDefs: React.FC = () => (
  <defs>
    {KANCING_COLORS.map((c) => {
      const r = parseInt(c.slice(1, 3), 16) / 255;
      const g = parseInt(c.slice(3, 5), 16) / 255;
      const b = parseInt(c.slice(5, 7), 16) / 255;
      const row = (k: number) => `${(0.3 * k * 1.18).toFixed(3)} ${(0.59 * k * 1.18).toFixed(3)} ${(0.11 * k * 1.18).toFixed(3)} 0 0`;
      return (
        <filter key={c} id={tintId(c)} colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values={`${row(r)}  ${row(g)}  ${row(b)}  0 0 0 1 0`} />
        </filter>
      );
    })}
  </defs>
);

const kancingFilter = (seed: number) => `url(#${tintId(KANCING_COLORS[((seed % KANCING_COLORS.length) + KANCING_COLORS.length) % KANCING_COLORS.length])})`;

/* --------------------------------------------------------------- footprint */

/** Footprint (w × h) of one item of a place for a benda, at unit size u. */
export function bendaFoot(benda: BendaId, kind: PlaceId, u: number): { w: number; h: number } {
  if (benda === 'blok') {
    const s = blockSize(kind, u);
    return s;
  }
  if (benda === 'stik') {
    if (kind === 'satuan') return { w: 0.8 * u, h: 3.1 * u };
    if (kind === 'puluhan') return { w: 4.2 * u, h: 3.1 * u };
    return { w: 11.4 * u, h: 6.9 * u };
  }
  if (benda === 'kelereng') {
    if (kind === 'satuan') return { w: u, h: u };
    if (kind === 'puluhan') return { w: 2.5 * u, h: 3 * u };
    return { w: 3.6 * u, h: 5 * u };
  }
  // kancing
  if (kind === 'satuan') return { w: u, h: u };
  if (kind === 'puluhan') return { w: 5.6 * u, h: 2.6 * u };
  return { w: 5.8 * u, h: 4.2 * u };
}

/* ------------------------------------------------------------- the items */

const IkatStik: React.FC<{ x: number; y: number; u: number; seed?: number; w?: number }> = ({ x, y, u, seed = 0, w = 4.2 * u }) => {
  // 10 sticks side by side, a little fanned so each one can be counted, a red rubber band round the middle
  const sw = 0.8 * u;
  const sh = 3.1 * u;
  const step = (w - sw) / 9;
  return (
    <g>
      <ellipse cx={x + w / 2} cy={y + sh - 2} rx={w * 0.55} ry={Math.max(3, u * 0.22)} fill="#3b2a14" opacity={0.18} style={{ filter: 'blur(3px)' }} />
      {Array.from({ length: 10 }, (_, i) => {
        const fan = (i - 4.5) * 0.7 + ((seed * 7 + i * 3) % 5) * 0.15;
        return <image key={i} href={stickerHref('stik')} x={x + i * step} y={y + Math.abs(i - 4.5) * 0.04 * u} width={sw} height={sh} preserveAspectRatio="none" transform={`rotate(${fan} ${x + i * step + sw / 2} ${y + sh / 2})`} />;
      })}
      <image href={stickerHref('karet')} x={x - 0.15 * u} y={y + sh * 0.44} width={w + 0.3 * u} height={0.62 * u} preserveAspectRatio="none" />
    </g>
  );
};

const KantongKelereng: React.FC<{ x: number; y: number; u: number; label?: string }> = ({ x, y, u, label = '10' }) => {
  const w = 2.5 * u;
  const h = 3 * u;
  return (
    <g>
      <Sticker id="kantong" x={x} y={y} w={w} h={h} />
      {/* two marbles peeking out at the front, and a paper tag */}
      <image href={stickerHref('kelereng')} x={x + w * 0.16} y={y + h * 0.7} width={0.62 * u} height={0.62 * u} />
      <image href={stickerHref('kelereng')} x={x + w * 0.6} y={y + h * 0.74} width={0.55 * u} height={0.55 * u} />
      <g transform={`rotate(-8 ${x + w * 0.5} ${y + h * 0.5})`}>
        <rect x={x + w * 0.28} y={y + h * 0.44} width={w * 0.44} height={h * 0.2} rx={4} fill="#fff" stroke="#141413" strokeOpacity={0.15} />
        <text x={x + w * 0.5} y={y + h * 0.545} textAnchor="middle" dominantBaseline="central" fontSize={u * 0.62} fontWeight={800} fill="#222120">
          {label}
        </text>
      </g>
    </g>
  );
};

const KartuKancing: React.FC<{ x: number; y: number; u: number; seed?: number; shadow?: boolean }> = ({ x, y, u, seed = 0, shadow = true }) => {
  const w = 5.6 * u;
  const h = 2.6 * u;
  const d = 0.86 * u;
  return (
    <g>
      <Sticker id="kartu" x={x} y={y} w={w} h={h} shadow={shadow} />
      {Array.from({ length: 10 }, (_, i) => {
        const r = Math.floor(i / 5);
        const c = i % 5;
        return <image key={i} href={stickerHref('kancing')} x={x + 0.42 * u + c * 0.98 * u} y={y + 0.36 * u + r * 0.98 * u} width={d} height={d} filter={kancingFilter(seed + i)} />;
      })}
    </g>
  );
};

/** One item of the place `kind` for the chosen benda, top-left at (x, y). */
export const BendaItem: React.FC<{ benda: BendaId; kind: PlaceId; x: number; y: number; u: number; seed?: number; glow?: string | null; opacity?: number } & Omit<React.SVGProps<SVGGElement>, 'kind' | 'opacity'>> = ({ benda, kind, x, y, u, seed = 0, glow, opacity, ...rest }) => {
  const f = bendaFoot(benda, kind, u);
  let body: React.ReactNode;
  if (benda === 'blok') {
    body = <Block kind={kind} x={x} y={y} u={u} />;
  } else if (benda === 'stik') {
    if (kind === 'satuan') body = <Sticker id="stik" x={x} y={y} w={f.w} h={f.h} rot={((seed * 37) % 9) - 4} />;
    else if (kind === 'puluhan') body = <IkatStik x={x} y={y} u={u} seed={seed} />;
    else
      body = (
        <g>
          {/* 10 ikat in two rows of five (each band visible), a big rubber band round the lot */}
          {Array.from({ length: 10 }, (_, i) => (
            <IkatStik key={i} x={x + 0.3 * u + (i % 5) * 2.2 * u} y={y + 0.2 * u + Math.floor(i / 5) * 3.4 * u} u={u} w={2.2 * u} seed={seed + i} />
          ))}
          <rect x={x} y={y} width={f.w} height={f.h} rx={u * 0.9} fill="none" stroke="#dc2626" strokeWidth={u * 0.22} opacity={0.85} />
        </g>
      );
  } else if (benda === 'kelereng') {
    if (kind === 'satuan') body = <Sticker id="kelereng" x={x} y={y} w={f.w} h={f.h} />;
    else if (kind === 'puluhan') body = <KantongKelereng x={x} y={y} u={u} />;
    else
      body = (
        <g>
          <Sticker id="toples" x={x} y={y} w={f.w} h={f.h} />
          {/* marbles inside the glass (a hint, the tag says how many) */}
          {Array.from({ length: 14 }, (_, i) => (
            <image key={i} href={stickerHref('kelereng')} x={x + f.w * (0.18 + ((i * 37) % 60) / 100)} y={y + f.h * (0.4 + ((i * 53) % 46) / 100)} width={0.62 * u} height={0.62 * u} opacity={0.92} />
          ))}
          <rect x={x + f.w * 0.22} y={y + f.h * 0.3} width={f.w * 0.56} height={f.h * 0.15} rx={4} fill="#fff" stroke="#141413" strokeOpacity={0.15} />
          <text x={x + f.w * 0.5} y={y + f.h * 0.378} textAnchor="middle" dominantBaseline="central" fontSize={u * 0.66} fontWeight={800} fill="#222120">
            100
          </text>
        </g>
      );
  } else {
    if (kind === 'satuan') body = <Sticker id="kancing" x={x} y={y} w={f.w} h={f.h} filter={kancingFilter(seed)} />;
    else if (kind === 'puluhan') body = <KartuKancing x={x} y={y} u={u} seed={seed} />;
    else
      body = (
        <g>
          {Array.from({ length: 10 }, (_, i) => (
            <KartuKancing key={i} x={x + 0.1 * u} y={y + (9 - i) * 0.16 * u} u={u} seed={seed + i} shadow={i === 0} />
          ))}
        </g>
      );
  }
  return (
    <g {...rest} opacity={opacity}>
      {glow && <rect x={x - 6} y={y - 6} width={f.w + 12} height={f.h + 12} rx={10} fill="none" stroke={glow} strokeWidth={4} opacity={0.85} />}
      {body}
    </g>
  );
};

/** Name of one item: "1 ikat stik", "1 kantong kelereng" … used in sentences. */
export function bendaName(benda: BendaId, kind: PlaceId, count = 1): string {
  const names: Record<BendaId, Record<PlaceId, string>> = {
    stik: { satuan: 'stik', puluhan: 'ikat stik (isi 10)', ratusan: 'ikat besar (isi 100)' },
    kelereng: { satuan: 'kelereng', puluhan: 'kantong kelereng (isi 10)', ratusan: 'toples kelereng (isi 100)' },
    kancing: { satuan: 'kancing', puluhan: 'kartu kancing (isi 10)', ratusan: 'tumpuk kartu (isi 100)' },
    blok: { satuan: 'kubus satuan', puluhan: 'batang puluhan', ratusan: 'lempeng ratusan' },
  };
  return `${count} ${names[benda][kind]}`;
}
