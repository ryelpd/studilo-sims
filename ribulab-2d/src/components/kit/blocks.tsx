import React from 'react';
import { getSheet } from '../canvas/art';
import type { PlaceId } from '../../math/bilangan';

/* ============================================================================
 * Dienes base-ten blocks (set `blok`): the ten-rod is Nano Banana 3 art with
 * exactly 10 segments; the unit, the 10 × 10 flat and the 10 × 10 × 10 cube
 * are assembled from it (scripts/compose_blocks.py) so counts are always right.
 * All four share one camera (front, from above), so they can lie side by side.
 *
 * Sizes are in "u" = the width of one unit cube in world units:
 *   satuan  1u wide,  ~1.7u tall    (top face + front face)
 *   puluhan 1u wide,  ~6.3u tall    (10 segments receding + front face)
 *   ratusan 10u wide, ~6.4u tall
 *   ribuan  10u wide, ~15u tall
 * ========================================================================== */

export type BlockKind = PlaceId;

const UNITS_WIDE: Record<BlockKind, number> = { satuan: 1, puluhan: 1, ratusan: 10, ribuan: 10 };

export function blockSize(kind: BlockKind, u: number): { w: number; h: number } {
  const it = getSheet('blok')?.items[kind];
  const w = UNITS_WIDE[kind] * u;
  if (!it) return { w, h: w };
  return { w, h: (w * it.h) / it.w };
}

export const blockHref = (kind: BlockKind) => {
  const it = getSheet('blok')?.items[kind];
  return `${import.meta.env.BASE_URL}assets/layers/blok/${it?.file ?? `${kind}.webp`}`;
};

/** One block with its top-left at (x, y). */
export const Block: React.FC<{ kind: BlockKind; x: number; y: number; u: number; opacity?: number; glow?: string | null } & Omit<React.SVGProps<SVGGElement>, 'kind'>> = ({ kind, x, y, u, opacity, glow, ...rest }) => {
  const { w, h } = blockSize(kind, u);
  return (
    <g {...rest}>
      {glow && <rect x={x - 4} y={y - 4} width={w + 8} height={h + 8} rx={6} fill="none" stroke={glow} strokeWidth={4} opacity={0.85} />}
      <ellipse cx={x + w / 2} cy={y + h - 1} rx={w / 2 + 2} ry={Math.max(3, u * 0.28)} fill="#3b2a14" opacity={0.2} style={{ filter: 'blur(3px)' }} />
      <image href={blockHref(kind)} x={x} y={y} width={w} height={h} preserveAspectRatio="none" opacity={opacity} />
    </g>
  );
};

/**
 * Layout of `count` blocks of one kind inside a column area (x, y, w), filled
 * front-to-back is not needed: rows go downwards so the nearest row is last
 * (drawn on top). Returns the top-left of every block and the used height.
 */
export function layoutBlocks(kind: BlockKind, count: number, area: { x: number; y: number; w: number }, u: number, gap = 0.35): { pos: Array<[number, number]>; h: number } {
  const { w, h } = blockSize(kind, u);
  const g = gap * u;
  const pos: Array<[number, number]> = [];
  if (kind === 'puluhan' || kind === 'satuan') {
    const perRow = kind === 'puluhan' ? 5 : 5;
    const rowH = kind === 'puluhan' ? h + g * 2 : h + g;
    const rowW = perRow * w + (perRow - 1) * g * 1.6;
    const x0 = area.x + (area.w - rowW) / 2;
    for (let i = 0; i < count; i++) {
      const r = Math.floor(i / perRow);
      const c = i % perRow;
      pos.push([x0 + c * (w + g * 1.6), area.y + r * rowH]);
    }
    const rows = Math.ceil(count / perRow);
    return { pos, h: rows ? rows * rowH - g : 0 };
  }
  if (kind === 'ratusan') {
    // flats stacked like a deck, each a little lower so every one shows (a "fanned" pile)
    const lift = Math.min(h * 0.34, u * 2.3);
    const x0 = area.x + (area.w - w) / 2;
    for (let i = 0; i < count; i++) pos.push([x0, area.y + i * lift]);
    return { pos, h: count ? (count - 1) * lift + h : 0 };
  }
  // ribuan: at most one in this lab
  const x0 = area.x + (area.w - w) / 2;
  for (let i = 0; i < count; i++) pos.push([x0, area.y + i * (h + g)]);
  return { pos, h: count ? count * (h + g) - g : 0 };
}
