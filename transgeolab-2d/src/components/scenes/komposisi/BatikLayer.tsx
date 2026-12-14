import React, { useMemo } from 'react';
import { Pt, applyPartial, Transform } from '../../../math/transform';
import { BATIK_FABRIC, BATIK_TILE, applyChain, batikBlock, batikCopies, batikFit, batikRepeats } from '../../../math/scenarios';
import { useGeo } from '../../../store/geoStore';
import { ease } from '../../../store/useAnimation';
import { useKomp } from '../../../store/komposisiStore';
import { usePlane } from '../../canvas/PlaneCanvas';
import { Arrow, COLORS, CenterHandle, DashLine, Tag } from '../../canvas/geoParts';
import { CHAIN_COLORS } from './common';

/* ============================================================================
 * Motif Batik / pengubinan: one motif tile, copied by reflections or
 * rotations into a block, then translated across a piece of cloth.
 * ========================================================================== */

/** Motif inside the tile [0, 2]² — deliberately asymmetric so every flip/turn shows. */
const MOTIF: Array<{ pts: Pt[]; role: 'daun' | 'urat' | 'kuncup' | 'titik' }> = [
  {
    role: 'daun',
    pts: [
      { x: 0.3, y: 0.3 },
      { x: 1.15, y: 0.5 },
      { x: 1.65, y: 1.65 },
      { x: 0.5, y: 1.15 },
    ],
  },
  {
    role: 'urat',
    pts: [
      { x: 0.62, y: 0.62 },
      { x: 1.08, y: 0.8 },
      { x: 1.32, y: 1.32 },
      { x: 0.8, y: 1.08 },
    ],
  },
  {
    role: 'kuncup',
    pts: [
      { x: 1.3, y: 0.18 },
      { x: 1.82, y: 0.18 },
      { x: 1.82, y: 0.7 },
    ],
  },
  {
    role: 'titik',
    pts: [
      { x: 0.45, y: 1.42 },
      { x: 0.63, y: 1.6 },
      { x: 0.45, y: 1.78 },
      { x: 0.27, y: 1.6 },
    ],
  },
];

const shift = (p: Pt, d: Pt, u = 1): Pt => ({ x: p.x + d.x * u, y: p.y + d.y * u });

export const BatikLayer: React.FC = () => {
  const map = usePlane();
  const gen = useKomp((s) => s.batikGen);
  const a = useKomp((s) => s.batikA);
  const b = useKomp((s) => s.batikB);
  const progress = useKomp((s) => s.progress);
  const helpers = useGeo((s) => s.showHelpers);
  const block = useMemo(() => batikBlock(gen), [gen]);
  const copies = useMemo(() => batikCopies(gen, a, b), [gen, a, b]);
  const fit = batikFit(gen, a, b);
  const { nx, ny } = batikRepeats(a, b);
  const P = (p: Pt) => map.toPx(p.x, p.y);

  const reveal = progress * copies.length;
  const [fx0, fy0] = P({ x: 0, y: BATIK_FABRIC.h });
  const [fx1, fy1] = P({ x: BATIK_FABRIC.w, y: 0 });

  const placed = copies.map((c, k) => {
    const uk = progress >= 1 ? 1 : Math.max(0, Math.min(1, reveal - k));
    if (uk <= 0) return null;
    const e = ease(uk);
    const shapes = MOTIF.map((m) =>
      m.pts.map((p) => {
        if (c.block > 0) return shift(applyChain(c.chain, p), c.shift, e);
        if (c.chain.length === 0) return p;
        const last: Transform = c.chain[c.chain.length - 1];
        return applyPartial(last, applyChain(c.chain.slice(0, -1), p), e);
      }),
    );
    return { c, shapes, opacity: c.block === 0 && c.chain.length === 0 ? e : 1 };
  });

  const color = (tile: number) => CHAIN_COLORS[tile % CHAIN_COLORS.length];
  const poly = (pts: Pt[]) => pts.map((p) => P(p).join(',')).join(' ');
  const blockMid = { x: block.w / 2, y: block.h / 2 };

  return (
    <g pointerEvents="none">
      <defs>
        <clipPath id="batik-fabric-clip">
          <rect x={fx0} y={fy0} width={fx1 - fx0} height={fy1 - fy0} />
        </clipPath>
      </defs>
      {/* cloth */}
      <rect x={fx0 - 12} y={fy0 - 12} width={fx1 - fx0 + 24} height={fy1 - fy0 + 24} rx={10} fill="#92400e" opacity={0.92} />
      <rect x={fx0 - 6} y={fy0 - 6} width={fx1 - fx0 + 12} height={fy1 - fy0 + 12} rx={6} fill="none" stroke="#fde68a" strokeWidth={2} strokeDasharray="2 6" />
      <rect x={fx0} y={fy0} width={fx1 - fx0} height={fy1 - fy0} fill="#fffbeb" />

      {/* motif copies */}
      <g clipPath="url(#batik-fabric-clip)">
        {placed.map((pl, k) =>
          pl ? (
            <g key={k} opacity={pl.opacity}>
              {pl.shapes.map((pts, j) => {
                const role = MOTIF[j].role;
                const col = color(pl.c.tile);
                return (
                  <polygon
                    key={j}
                    points={poly(pts)}
                    fill={role === 'urat' ? '#fffbeb' : role === 'titik' ? '#78350f' : col}
                    fillOpacity={role === 'daun' ? 0.78 : 1}
                    stroke={role === 'urat' ? col : role === 'titik' ? '#78350f' : col}
                    strokeWidth={role === 'urat' ? 1.2 : 1.6}
                    strokeLinejoin="round"
                  />
                );
              })}
            </g>
          ) : null,
        )}
      </g>

      {helpers && (
        <g>
          {/* the motif tile */}
          <rect
            x={P({ x: 0, y: BATIK_TILE })[0]}
            y={P({ x: 0, y: BATIK_TILE })[1]}
            width={BATIK_TILE * map.ppu}
            height={BATIK_TILE * map.ppu}
            fill="none"
            stroke={COLORS.pre}
            strokeWidth={2.4}
            strokeDasharray="7 5"
          />
          {gen === 'refleksi' && (
            <>
              <DashLine from={{ x: BATIK_TILE, y: -0.4 }} to={{ x: BATIK_TILE, y: block.h + 0.4 }} color={COLORS.helper} width={3} dash="10 6" opacity={1} />
              <DashLine from={{ x: -0.4, y: BATIK_TILE }} to={{ x: block.w + 0.4, y: BATIK_TILE }} color={COLORS.helper} width={3} dash="10 6" opacity={1} />
              <Tag x={P({ x: BATIK_TILE, y: -0.4 })[0]} y={P({ x: BATIK_TILE, y: -0.4 })[1] + 16} text={`cermin x = ${BATIK_TILE}`} color={COLORS.helper} size={11} />
              <Tag x={P({ x: -0.4, y: BATIK_TILE })[0] - 4} y={P({ x: -0.4, y: BATIK_TILE })[1]} text={`y = ${BATIK_TILE}`} color={COLORS.helper} size={11} anchor="end" />
            </>
          )}
          {gen === 'rotasi90' && <CenterHandle p={{ x: BATIK_TILE, y: BATIK_TILE }} label={`P(${BATIK_TILE}, ${BATIK_TILE}) · 90°`} snap={0} />}
          {gen === 'rotasi180' && <CenterHandle p={{ x: BATIK_TILE, y: BATIK_TILE / 2 }} label={`P(${BATIK_TILE}, ${BATIK_TILE / 2}) · 180°`} snap={0} />}
          {nx > 1 && (
            <>
              <Arrow from={blockMid} to={shift(blockMid, { x: a, y: 0 })} color={COLORS.helper} width={3} head={12} />
              <Tag x={P(shift(blockMid, { x: a / 2, y: 0 }))[0]} y={P(blockMid)[1] - 16} text={`T(${a}, 0)`} color={COLORS.helper} />
            </>
          )}
          {ny > 1 && (
            <>
              <Arrow from={blockMid} to={shift(blockMid, { x: 0, y: b })} color={COLORS.helper} width={3} head={12} />
              <Tag x={P(blockMid)[0] + 12} y={P(shift(blockMid, { x: 0, y: b / 2 }))[1]} text={`T(0, ${b})`} color={COLORS.helper} anchor="start" />
            </>
          )}
        </g>
      )}

      {progress >= 1 && (
        <Tag
          x={(fx0 + fx1) / 2}
          y={fy0 - 30}
          text={fit.perfect ? 'Pengubinan rapat: tanpa celah, tanpa tumpang tindih' : fit.x === 'tumpang' || fit.y === 'tumpang' ? 'Motif saling tumpang tindih' : 'Masih ada celah di antara motif'}
          color={fit.perfect ? '#16a34a' : '#d97706'}
        />
      )}
    </g>
  );
};
