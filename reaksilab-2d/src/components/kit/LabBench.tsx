import React from 'react';
import { SheetItem, getSheet } from '../canvas/art';

/* ============================================================================
 * Shared realistic lab-bench scenery (Nano Banana set `lab-meja`, props in
 * `lab-alat`). World 1600 × 1000; every y below was measured on the art:
 *   wall shelf: bottles stand at BENCH.shelf, its front edge ends at shelfEdge
 *   wall (free for signs / posters): ~300 … 575
 *   worktop surface: back edge 580 … front edge 855, rounded lip to 893,
 *   cabinet doors below 900.
 * Put objects so their bottoms sit on the worktop: back row ≈ 640–700,
 * front row ≈ 740–850 (lower y = further back, drawn first).
 * ========================================================================== */

export const BENCH = {
  shelf: 246,
  shelfEdge: 288,
  sign: 300,
  wallTop: 300,
  wallBottom: 575,
  back: 580,
  front: 855,
  lip: 893,
  cabinet: 900,
} as const;

const BG = { x: -89, w: 1778, h: 1000 };

/** world units per backdrop pixel (1600 × 900 art drawn 1000 tall) */
const K = 1000 / 900;
/** one wall-tile period of the art (grid lines at y = 3 and 137 px, x every 134 px) */
const TILE = { y: 3 * K, h: 134 * K };

/**
 * Generated lab wall + shelf + workbench, filling the whole screen: mirrored
 * copies left/right, the art's own top tile row repeated upward for the wall
 * above, and a plinth + floor below the cabinets.
 */
export const LabBackdrop: React.FC<{ shelf?: boolean }> = () => {
  const href = `${import.meta.env.BASE_URL}assets/layers/lab-meja/base.webp`;
  const W = BG.w;
  // copy k covers [BG.x + kW, BG.x + (k+1)W]; odd copies are mirrored so the edges meet seamlessly
  const copies = [-3, -2, -1, 0, 1, 2, 3].map((k) => {
    const a = BG.x + k * W;
    return k % 2 === 0 ? (
      <image key={k} href={href} x={a} y={0} width={W} height={BG.h} preserveAspectRatio="none" />
    ) : (
      <image key={k} href={href} x={-(a + W)} y={0} width={W} height={BG.h} preserveAspectRatio="none" transform="scale(-1 1)" />
    );
  });
  return (
    <g pointerEvents="none">
      <defs>
        {/* the art's own top tile row (plain + mirrored, matching the copies below) repeated upward */}
        <pattern id="lab-wall-tiles" patternUnits="userSpaceOnUse" x={BG.x} y={TILE.y} width={2 * W} height={TILE.h}>
          <image href={href} x={0} y={-TILE.y} width={W} height={BG.h} preserveAspectRatio="none" />
          <image href={href} x={-2 * W} y={-TILE.y} width={W} height={BG.h} preserveAspectRatio="none" transform="scale(-1 1)" />
        </pattern>
        <linearGradient id="lab-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#cfd8df" />
          <stop offset="1" stopColor="#e3e9ee" />
        </linearGradient>
      </defs>
      <rect x={BG.x - 3 * W} y={TILE.y - TILE.h * 12} width={7 * W} height={TILE.h * 12 + 2} fill="url(#lab-wall-tiles)" />
      <rect x={BG.x - 3 * W} y={996} width={7 * W} height={1600} fill="url(#lab-floor)" />
      <rect x={BG.x - 3 * W} y={996} width={7 * W} height={22} fill="#5b6b7b" />
      <rect x={BG.x - 3 * W} y={1018} width={7 * W} height={6} fill="#0f172a" opacity={0.12} />
      {copies}
    </g>
  );
};

/** Wall-mounted station sign: numbered badge + title + optional result lines. */
export const WallSign: React.FC<{ cx: number; y?: number; n: string; title: string; accent: string; lines?: Array<{ t: string; c?: string; b?: boolean }>; w?: number }> = ({ cx, y = BENCH.sign, n, title, accent, lines = [], w = 300 }) => {
  const h = 46 + lines.length * 24;
  return (
    <g pointerEvents="none">
      <rect x={cx - w / 2} y={y} width={w} height={h} rx={14} fill="#ffffff" fillOpacity={0.94} stroke="#cbd5e1" strokeWidth={1.5} filter="url(#soft-shadow)" />
      <circle cx={cx - w / 2 + 26} cy={y + 23} r={13} fill={accent} />
      <text x={cx - w / 2 + 26} y={y + 28} textAnchor="middle" fontSize={15} fontWeight={900} fill="#ffffff">
        {n}
      </text>
      <text x={cx - w / 2 + 48} y={y + 29} fontSize={19} fontWeight={800} fill="#0f172a">
        {title}
      </text>
      {lines.map((l, i) => (
        <text key={i} x={cx - w / 2 + 20} y={y + 64 + i * 24} fontSize={16} fontWeight={l.b ? 800 : 600} fill={l.c ?? '#475569'}>
          {l.t}
        </text>
      ))}
    </g>
  );
};

/** Paper tape label stuck on glassware / bottles. */
export const Tape: React.FC<{ cx: number; y: number; text: string; w?: number }> = ({ cx, y, text, w = 96 }) => (
  <g pointerEvents="none">
    <rect x={cx - w / 2} y={y} width={w} height={26} rx={3} fill="#fffdf5" stroke="#d6cfb8" strokeWidth={1.2} transform={`rotate(-2 ${cx} ${y + 13})`} />
    <text x={cx} y={y + 18} textAnchor="middle" fontSize={15} fontWeight={800} fill="#1e293b" transform={`rotate(-2 ${cx} ${y + 13})`}>
      {text}
    </text>
  </g>
);

/** Soft contact shadow on the worktop. */
export const BenchShadow: React.FC<{ cx: number; y: number; w: number }> = ({ cx, y, w }) => <ellipse cx={cx} cy={y - 2} rx={w / 2} ry={Math.max(5, w * 0.05)} fill="#0f172a" opacity={0.1} pointerEvents="none" />;

export function sheetBox(set: string, id: string, size: number) {
  const it = getSheet(set)?.items[id];
  if (!it) return { w: size, h: size };
  const k = size / Math.max(it.w, it.h);
  return { w: it.w * k, h: it.h * k };
}

/** A sheet sprite standing with its bottom at `bottom` (optionally mirrored). */
export const StandItem: React.FC<{ set: string; id: string; cx: number; bottom: number; size: number; flip?: boolean; opacity?: number }> = ({ set, id, cx, bottom, size, flip, opacity }) => {
  const b = sheetBox(set, id, size);
  return <SheetItem set={set} id={id} cx={cx} cy={bottom - b.h / 2} size={size} opacity={opacity} transform={flip ? `translate(${2 * cx} 0) scale(-1 1)` : undefined} pointerEvents="none" />;
};
