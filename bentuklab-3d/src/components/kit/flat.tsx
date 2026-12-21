import React from 'react';
import { FLAT, cornerArc, edgesOf, scalePts, toPath, type FlatId, type Pt } from '../../math/shapes';

/* ============================================================================
 * Flat shapes drawn as coloured paper cut-outs with a thick white sticker
 * edge and a soft shadow on the table (PRD §4: sticker style, soft
 * neo-brutalist). Shapes are vector (allowed: they are the maths objects).
 * Helpers light single sides, corners (arc + dot) and number them.
 * ========================================================================== */

export const INK = '#222120';
export const HILITE = '#facc15';

/** Outline path of a flat shape at size s (1 unit → s world units), centred at (cx, cy), rotated rot°. */
export function flatPath(id: FlatId, cx: number, cy: number, s: number, rot = 0): string {
  if (id === 'lingkaran') return `M ${cx - s} ${cy} a ${s} ${s} 0 1 0 ${2 * s} 0 a ${s} ${s} 0 1 0 ${-2 * s} 0 Z`;
  const pts = flatPoints(id, cx, cy, s, rot);
  if (id === 'setengah_lingkaran') {
    const [a, b] = pts;
    return `M ${a[0]} ${a[1]} L ${b[0]} ${b[1]} A ${s} ${s} 0 0 1 ${a[0]} ${a[1]} Z`;
  }
  return toPath(pts);
}

/** Corner points in world units. */
export function flatPoints(id: FlatId, cx: number, cy: number, s: number, rot = 0): Pt[] {
  const a = (rot * Math.PI) / 180;
  const c = Math.cos(a);
  const n = Math.sin(a);
  return scalePts(FLAT[id].points, s).map(([x, y]) => [cx + x * c - y * n, cy + x * n + y * c] as Pt);
}

/** A paper cut-out of a flat shape. */
export const FlatCutout: React.FC<{
  id: FlatId;
  cx: number;
  cy: number;
  s: number;
  rot?: number;
  color?: string;
  /** thin like paper (no lift shadow) */
  flatOnTable?: boolean;
  opacity?: number;
} & Omit<React.SVGProps<SVGGElement>, 'id'>> = ({ id, cx, cy, s, rot = 0, color, flatOnTable, opacity, ...rest }) => {
  const d = flatPath(id, cx, cy, s, rot);
  return (
    <g {...rest} opacity={opacity}>
      <path d={d} fill="#3b2a14" opacity={flatOnTable ? 0.12 : 0.2} transform={`translate(${s * 0.04} ${s * 0.07})`} style={{ filter: 'blur(5px)' }} pointerEvents="none" />
      <path d={d} fill="#fff" stroke="#fff" strokeWidth={Math.max(10, s * 0.14)} strokeLinejoin="round" />
      <path d={d} fill={color ?? FLAT[id].color} stroke={INK} strokeOpacity={0.55} strokeWidth={Math.max(2, s * 0.02)} strokeLinejoin="round" />
      {/* paper sheen */}
      <path d={d} fill="url(#paper-sheen)" opacity={0.35} pointerEvents="none" />
    </g>
  );
};

/** Gradient used by FlatCutout; put once inside the Stage. */
export const FlatDefs: React.FC = () => (
  <defs>
    <linearGradient id="paper-sheen" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#fff" stopOpacity={0.9} />
      <stop offset="0.45" stopColor="#fff" stopOpacity={0} />
      <stop offset="1" stopColor="#000" stopOpacity={0.12} />
    </linearGradient>
  </defs>
);

/** Highlight of side i (glowing thick stroke) with an optional number badge. */
export const SideGlow: React.FC<{ id: FlatId; cx: number; cy: number; s: number; rot?: number; i: number; n?: number; color?: string }> = ({ id, cx, cy, s, rot = 0, i, n, color = HILITE }) => {
  if (id === 'lingkaran') {
    return (
      <g pointerEvents="none">
        <circle cx={cx} cy={cy} r={s} fill="none" stroke={color} strokeWidth={Math.max(10, s * 0.09)} opacity={0.95} />
        {n !== undefined && <Badge x={cx} y={cy - s - s * 0.22} n={n} s={s} />}
      </g>
    );
  }
  const pts = flatPoints(id, cx, cy, s, rot);
  if (id === 'setengah_lingkaran' && i === 1) {
    const [a, b] = pts;
    return (
      <g pointerEvents="none">
        <path d={`M ${b[0]} ${b[1]} A ${s} ${s} 0 0 1 ${a[0]} ${a[1]}`} fill="none" stroke={color} strokeWidth={Math.max(10, s * 0.09)} strokeLinecap="round" />
        {n !== undefined && <Badge x={cx} y={cy - s * 0.75} n={n} s={s} />}
      </g>
    );
  }
  const [a, b] = edgesOf(pts)[i % pts.length];
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  // badge pushed outwards from the centre
  const dx = mx - cx;
  const dy = my - cy;
  const l = Math.hypot(dx, dy) || 1;
  return (
    <g pointerEvents="none">
      <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={color} strokeWidth={Math.max(10, s * 0.09)} strokeLinecap="round" />
      {n !== undefined && <Badge x={mx + (dx / l) * s * 0.26} y={my + (dy / l) * s * 0.26} n={n} s={s} />}
    </g>
  );
};

/** Highlight of corner i: arc (or right-angle square) plus a dot at the corner point. */
export const CornerGlow: React.FC<{ id: FlatId; cx: number; cy: number; s: number; rot?: number; i: number; n?: number; mode?: 'sudut' | 'titik'; color?: string }> = ({ id, cx, cy, s, rot = 0, i, n, mode = 'sudut', color = '#e11d48' }) => {
  const pts = flatPoints(id, cx, cy, s, rot);
  if (!pts.length) return null;
  const p = pts[i % pts.length];
  const dx = p[0] - cx;
  const dy = p[1] - cy;
  const l = Math.hypot(dx, dy) || 1;
  return (
    <g pointerEvents="none">
      {mode === 'sudut' && <path d={cornerArc(pts, i % pts.length, s * 0.26)} fill="none" stroke={color} strokeWidth={Math.max(5, s * 0.04)} strokeLinecap="round" />}
      <circle cx={p[0]} cy={p[1]} r={Math.max(8, s * (mode === 'titik' ? 0.08 : 0.05))} fill={mode === 'titik' ? color : '#fff'} stroke={color} strokeWidth={Math.max(3, s * 0.025)} />
      {n !== undefined && <Badge x={p[0] + (dx / l) * s * 0.3} y={p[1] + (dy / l) * s * 0.3} n={n} s={s} color={color} />}
    </g>
  );
};

export const Badge: React.FC<{ x: number; y: number; n: number | string; s: number; color?: string }> = ({ x, y, n, s, color = INK }) => {
  const r = Math.max(20, s * 0.15);
  return (
    <g pointerEvents="none">
      <circle cx={x} cy={y} r={r} fill="#fff" stroke={color} strokeWidth={3} />
      <text x={x} y={y + 1} textAnchor="middle" dominantBaseline="central" fontSize={r * 1.15} fontWeight={800} fill={color}>
        {n}
      </text>
    </g>
  );
};
