import React from 'react';
import { PARTICLES } from '../../theme';

/* ============================================================================
 * Small SVG building blocks in WORLD units (they scale with the stage).
 * ========================================================================== */

/** Approximate label width (Google Sans semibold). */
export const textWidth = (text: string, size: number) => text.length * size * 0.55;

/** Rounded pill label centred at (x, y). */
export const Pill: React.FC<{
  x: number;
  y: number;
  text: string;
  color?: string;
  filled?: boolean;
  size?: number;
  anchor?: 'middle' | 'start' | 'end';
  opacity?: number;
}> = ({ x, y, text, color = '#0f172a', filled = false, size = 15, anchor = 'middle', opacity = 1 }) => {
  const w = textWidth(text, size) + size * 1.3;
  const h = size * 1.75;
  const left = anchor === 'middle' ? x - w / 2 : anchor === 'start' ? x : x - w;
  return (
    <g pointerEvents="none" opacity={opacity}>
      <rect x={left} y={y - h / 2} width={w} height={h} rx={h / 2} fill={filled ? color : '#ffffff'} stroke={color} strokeWidth={filled ? 0 : size * 0.1} filter="url(#soft-shadow)" />
      <text x={left + w / 2} y={y + size * 0.36} fontSize={size} fontWeight={700} fill={filled ? '#ffffff' : color} textAnchor="middle">
        {text}
      </text>
    </g>
  );
};

/** Leader line from an anchor point to a pill label. */
export const Callout: React.FC<{
  from: [number, number];
  to: [number, number];
  text: string;
  color?: string;
  active?: boolean;
  size?: number;
}> = ({ from, to, text, color = '#0f172a', active, size = 15 }) => (
  <g pointerEvents="none">
    <line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} stroke={color} strokeWidth={size * 0.1} strokeDasharray={active ? undefined : `${size * 0.3} ${size * 0.25}`} />
    <circle cx={from[0]} cy={from[1]} r={size * 0.25} fill={color} />
    <Pill x={to[0]} y={to[1]} text={text} color={color} filled={active} size={size} anchor={to[0] < from[0] ? 'end' : 'start'} />
  </g>
);

export type ParticleKind = keyof typeof PARTICLES;

/** Molecule glyph: O₂ two blue spheres, CO₂ grey-black triple, CO purple pair, tar brown blob, dust speck. */
export const Particle: React.FC<{ kind: ParticleKind; x: number; y: number; r?: number; opacity?: number }> = ({ kind, x, y, r = 6, opacity = 1 }) => {
  const c = PARTICLES[kind].color;
  switch (kind) {
    case 'o2':
      return (
        <g opacity={opacity} pointerEvents="none">
          <circle cx={x - r * 0.55} cy={y} r={r * 0.75} fill={c} stroke="#fff" strokeWidth={r * 0.15} />
          <circle cx={x + r * 0.55} cy={y} r={r * 0.75} fill={c} stroke="#fff" strokeWidth={r * 0.15} />
        </g>
      );
    case 'co2':
      return (
        <g opacity={opacity} pointerEvents="none">
          <circle cx={x - r * 0.9} cy={y} r={r * 0.6} fill="#e11d48" stroke="#fff" strokeWidth={r * 0.12} />
          <circle cx={x + r * 0.9} cy={y} r={r * 0.6} fill="#e11d48" stroke="#fff" strokeWidth={r * 0.12} />
          <circle cx={x} cy={y} r={r * 0.72} fill="#334155" stroke="#fff" strokeWidth={r * 0.12} />
        </g>
      );
    case 'co':
      return (
        <g opacity={opacity} pointerEvents="none">
          <circle cx={x - r * 0.5} cy={y} r={r * 0.72} fill="#334155" stroke="#fff" strokeWidth={r * 0.12} />
          <circle cx={x + r * 0.5} cy={y} r={r * 0.7} fill={c} stroke="#fff" strokeWidth={r * 0.12} />
        </g>
      );
    case 'tar':
      return <path d={`M${x - r} ${y}q${r * 0.3} ${-r} ${r} ${-r * 0.8}q${r} ${r * 0.1} ${r} ${r}q${-r * 0.3} ${r} ${-r} ${r * 0.7}q${-r * 0.8} 0 ${-r} ${-r * 0.9}z`} fill={c} opacity={opacity} pointerEvents="none" />;
    case 'dust':
      return <circle cx={x} cy={y} r={r * 0.55} fill={c} opacity={opacity} pointerEvents="none" />;
    case 'hb':
      return (
        <g opacity={opacity} pointerEvents="none">
          <ellipse cx={x} cy={y} rx={r * 1.4} ry={r} fill={c} stroke="#991b1b" strokeWidth={r * 0.12} />
          <ellipse cx={x} cy={y} rx={r * 0.7} ry={r * 0.42} fill="#b91c1c" opacity={0.55} />
        </g>
      );
  }
};

/** Curved arrow (quadratic) with a head, in world units. */
export const CurveArrow: React.FC<{ d: string; color: string; width?: number; dashed?: boolean; opacity?: number }> = ({ d, color, width = 3, dashed, opacity = 1 }) => {
  const id = `ah-${color.replace('#', '')}`;
  return (
    <g pointerEvents="none" opacity={opacity}>
      <defs>
        <marker id={id} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" fill={color} />
        </marker>
      </defs>
      <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeDasharray={dashed ? `${width * 2.5} ${width * 2}` : undefined} markerEnd={`url(#${id})`} />
    </g>
  );
};

/** Illustration image (Nano Banana 3 asset) clipped into a rounded card. */
export const IllustrationCard: React.FC<{ id: string; x: number; y: number; w: number; h: number; r?: number }> = ({ id, x, y, w, h, r = 18 }) => {
  const clip = `clip-${id}-${Math.round(x)}-${Math.round(y)}`;
  return (
    <g pointerEvents="none">
      <defs>
        <clipPath id={clip}>
          <rect x={x} y={y} width={w} height={h} rx={r} />
        </clipPath>
      </defs>
      <rect x={x} y={y} width={w} height={h} rx={r} fill="#fff" filter="url(#card-shadow)" />
      <image href={`${import.meta.env.BASE_URL}assets/illustrations/${id}.jpg`} x={x} y={y} width={w} height={h} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${clip})`} />
      <rect x={x} y={y} width={w} height={h} rx={r} fill="none" stroke="#e2e8f0" strokeWidth={2} />
    </g>
  );
};

export const illustrationUrl = (id: string) => `${import.meta.env.BASE_URL}assets/illustrations/${id}.jpg`;
