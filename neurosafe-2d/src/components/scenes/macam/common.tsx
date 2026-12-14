import React from 'react';
import { SheetItem } from '../../canvas/art';
import { EXAMPLE_BY_ID } from '../../../science/macam';
import { EFFECT, type NervousEffect, type Substance } from '../../../science/substances';

/* Shared bits for the Modul 2 scenes (all art = Nano Banana sprite sheets). */

export const WORLD = { w: 1600, h: 1000 };

/** Short display names for the canvas tiles. */
export const SHORT: Record<string, string> = {
  kafein: 'Kafein',
  nikotin: 'Nikotin & Tar',
  alkohol: 'Alkohol (Etanol)',
  inhalansia: 'Inhalansia',
  opium: 'Opium · Morfin · Heroin',
  ganja: 'Ganja (Kanabis)',
  kokain: 'Kokain',
  ekstasi: 'Ekstasi (MDMA)',
  metamfetamin: 'Sabu (Metamfetamin)',
  amfetamin: 'Amfetamin',
  diazepam: 'Diazepam',
  lsd: 'LSD',
  psilosibin: 'Jamur Psilosibin',
};

/** Example sprite centred at (cx, cy) in a size × size box. */
export const ExampleSprite: React.FC<{ id: string; cx: number; cy: number; size: number } & Omit<React.SVGProps<SVGImageElement>, 'id'>> = ({ id, ...rest }) => {
  const ex = EXAMPLE_BY_ID[id];
  if (!ex) return null;
  return <SheetItem set={ex.set} id={ex.id} {...rest} />;
};

/** Small coloured effect pills (main effect first, then "also" effects). */
export const EffectPills: React.FC<{ s: Substance; x: number; y: number; size?: number; align?: 'start' | 'middle' }> = ({ s, x, y, size = 13, align = 'start' }) => {
  const list: NervousEffect[] = [s.effect, ...(s.also ?? [])];
  const widths = list.map((e) => EFFECT[e].label.length * size * 0.6 + size * 1.9);
  const total = widths.reduce((a, b) => a + b, 0) + (list.length - 1) * 6;
  let cx = align === 'middle' ? x - total / 2 : x;
  return (
    <g pointerEvents="none">
      {list.map((e, i) => {
        const w = widths[i];
        const g = (
          <g key={e} opacity={i ? 0.8 : 1}>
            <rect x={cx} y={y - size * 0.85} width={w} height={size * 1.7} rx={size * 0.85} fill={EFFECT[e].color} fillOpacity={0.12} stroke={EFFECT[e].color} strokeOpacity={0.35} />
            <circle cx={cx + size * 0.8} cy={y} r={size * 0.28} fill={EFFECT[e].color} />
            <text x={cx + size * 1.3} y={y + 0.5} dominantBaseline="middle" fontSize={size} fontWeight={700} fill={EFFECT[e].color}>
              {EFFECT[e].label}
            </text>
          </g>
        );
        cx += w + 6;
        return g;
      })}
    </g>
  );
};

/** Multi-line SVG text. */
export const Lines: React.FC<{ lines: string[]; x: number; y: number; size: number; lh?: number; fill?: string; weight?: number; anchor?: 'start' | 'middle' | 'end' }> = ({
  lines,
  x,
  y,
  size,
  lh = 1.3,
  fill = '#475569',
  weight = 500,
  anchor = 'start',
}) => (
  <text x={x} y={y} fontSize={size} fontWeight={weight} fill={fill} textAnchor={anchor} pointerEvents="none">
    {lines.map((l, i) => (
      <tspan key={i} x={x} dy={i ? size * lh : 0}>
        {l}
      </tspan>
    ))}
  </text>
);

/** Shared SVG defs: glow filter + keyframes for bin feedback. */
export const MacamDefs: React.FC = () => (
  <defs>
    <filter id="m2-glow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation={18} />
    </filter>
    <marker id="m2-arrow" viewBox="0 0 10 10" refX={8} refY={5} markerWidth={5} markerHeight={5} orient="auto">
      <path d="M0 0 L10 5 L0 10 z" fill="#cbd5e1" />
    </marker>
    <marker id="m2-arrow-l" viewBox="0 0 10 10" refX={2} refY={5} markerWidth={5} markerHeight={5} orient="auto">
      <path d="M10 0 L0 5 L10 10 z" fill="#cbd5e1" />
    </marker>
    <style>{`
      @keyframes m2-glow { 0% { opacity: 0 } 12% { opacity: .95 } 70% { opacity: .75 } 100% { opacity: 0 } }
      @keyframes m2-pulse { 0%, 100% { opacity: .25 } 50% { opacity: 1 } }
      .m2-hit { cursor: pointer }
      .m2-hit:hover .m2-hover { stroke: #0f172a; stroke-opacity: .35 }
    `}</style>
  </defs>
);
