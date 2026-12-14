import React from 'react';
import { Pt, angleAt, fmtDeg, fmtNum } from '../../math/geom';
import { usePlane } from './PlaneCanvas';
import { Tag, textWidth } from './geoParts';

/* ============================================================================
 * Standard geometry notation drawn in screen px over graph points:
 * side tick marks (/ // ///), angle arcs (single/double/triple), right-angle
 * squares, parallel arrows (> >>), length & angle labels, triangle/quad shapes.
 * ========================================================================== */

type XY = [number, number];

/** Palette for corresponding-element pairs (sides & angles). */
export const PAIR_COLORS = ['#e11d48', '#0891b2', '#ca8a04', '#7c3aed'] as const;

export const SHAPE_COLORS = {
  ref: '#2563eb',
  copy: '#0d9488',
  alt: '#ea580c',
  tool: '#7c3aed',
  ok: '#16a34a',
  bad: '#dc2626',
  ink: '#0f172a',
} as const;

const unit = (a: XY, b: XY): XY => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
};

/** `count` short strokes across the middle of segment pq (equal-length marks). */
export const SideTicks: React.FC<{ p: Pt; q: Pt; count: number; color?: string }> = ({ p, q, count, color = SHAPE_COLORS.ink }) => {
  const map = usePlane();
  const a = map.toPx(p.x, p.y), b = map.toPx(q.x, q.y);
  if (count <= 0 || Math.hypot(b[0] - a[0], b[1] - a[1]) < 24) return null;
  const [ux, uy] = unit(a, b);
  const m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return (
    <g pointerEvents="none">
      {Array.from({ length: count }, (_, i) => {
        const off = (i - (count - 1) / 2) * 5;
        const cx = m[0] + ux * off, cy = m[1] + uy * off;
        // slanted strokes read as "/" marks
        const nx = -uy * 7 + ux * 2.5, ny = ux * 7 + uy * 2.5;
        return <line key={i} x1={cx - nx} y1={cy - ny} x2={cx + nx} y2={cy + ny} stroke={color} strokeWidth={2.2} strokeLinecap="round" />;
      })}
    </g>
  );
};

/** Parallel arrows (> or >>) in the middle of segment pq, pointing p → q. */
export const ParallelArrows: React.FC<{ p: Pt; q: Pt; count: number; color?: string }> = ({ p, q, count, color = SHAPE_COLORS.ink }) => {
  const map = usePlane();
  const a = map.toPx(p.x, p.y), b = map.toPx(q.x, q.y);
  if (count <= 0 || Math.hypot(b[0] - a[0], b[1] - a[1]) < 30) return null;
  const [ux, uy] = unit(a, b);
  const m: XY = [(a[0] + b[0]) / 2 + ux * 12, (a[1] + b[1]) / 2 + uy * 12];
  return (
    <g pointerEvents="none" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {Array.from({ length: count }, (_, i) => {
        const tip: XY = [m[0] + ux * (i * 6), m[1] + uy * (i * 6)];
        return (
          <path
            key={i}
            d={`M${tip[0] - ux * 7 - uy * 5} ${tip[1] - uy * 7 + ux * 5}L${tip[0]} ${tip[1]}L${tip[0] - ux * 7 + uy * 5} ${tip[1] - uy * 7 - ux * 5}`}
          />
        );
      })}
    </g>
  );
};

/**
 * Angle mark at vertex v between rays to a and c: `count` concentric arcs,
 * or a right-angle square when the angle is 90° and `square` is on.
 */
export const AngleMark: React.FC<{
  a: Pt;
  v: Pt;
  c: Pt;
  count?: number;
  color?: string;
  radius?: number;
  fill?: boolean;
  square?: boolean;
  label?: string;
  labelColor?: string;
}> = ({ a, v, c, count = 1, color = SHAPE_COLORS.ink, radius = 20, fill = true, square = true, label, labelColor }) => {
  const map = usePlane();
  const V = map.toPx(v.x, v.y), A = map.toPx(a.x, a.y), C = map.toPx(c.x, c.y);
  const ua = unit(V, A), uc = unit(V, C);
  const ang = angleAt(a, v, c);
  const bis = unit([0, 0], [ua[0] + uc[0], ua[1] + uc[1]]);
  const lbl = label && (
    <Tag
      x={V[0] + bis[0] * (radius + 4 + Math.max(16, textWidth(label, 11) * 0.6))}
      y={V[1] + bis[1] * (radius + 16)}
      text={label}
      color={labelColor ?? color}
      filled={false}
      size={11}
    />
  );
  if (square && Math.abs(ang - 90) < 0.25) {
    const s = radius * 0.62;
    const p1: XY = [V[0] + ua[0] * s, V[1] + ua[1] * s];
    const p2: XY = [p1[0] + uc[0] * s, p1[1] + uc[1] * s];
    const p3: XY = [V[0] + uc[0] * s, V[1] + uc[1] * s];
    return (
      <g pointerEvents="none">
        <path d={`M${V[0]} ${V[1]}L${p1[0]} ${p1[1]}L${p2[0]} ${p2[1]}L${p3[0]} ${p3[1]}Z`} fill={fill ? color : 'none'} fillOpacity={0.14} stroke="none" />
        <path d={`M${p1[0]} ${p1[1]}L${p2[0]} ${p2[1]}L${p3[0]} ${p3[1]}`} fill="none" stroke={color} strokeWidth={1.8} />
        {lbl}
      </g>
    );
  }
  // sweep direction on screen from ua to uc (short way)
  const crossZ = ua[0] * uc[1] - ua[1] * uc[0];
  const sweep = crossZ > 0 ? 1 : 0;
  const arc = (r: number) => {
    const s: XY = [V[0] + ua[0] * r, V[1] + ua[1] * r];
    const e: XY = [V[0] + uc[0] * r, V[1] + uc[1] * r];
    return `M${s[0]} ${s[1]}A${r} ${r} 0 0 ${sweep} ${e[0]} ${e[1]}`;
  };
  const sR = radius;
  const s0: XY = [V[0] + ua[0] * sR, V[1] + ua[1] * sR];
  const e0: XY = [V[0] + uc[0] * sR, V[1] + uc[1] * sR];
  return (
    <g pointerEvents="none">
      {fill && <path d={`M${V[0]} ${V[1]}L${s0[0]} ${s0[1]}A${sR} ${sR} 0 0 ${sweep} ${e0[0]} ${e0[1]}Z`} fill={color} fillOpacity={0.14} />}
      {Array.from({ length: Math.max(1, count) }, (_, i) => (
        <path key={i} d={arc(radius - i * 4)} fill="none" stroke={color} strokeWidth={1.8} />
      ))}
      {lbl}
    </g>
  );
};

/** Length label at the outside middle of side pq (outside = away from `inside`). */
export const SideLabel: React.FC<{ p: Pt; q: Pt; inside: Pt; text: string; color?: string; offset?: number }> = ({
  p,
  q,
  inside,
  text,
  color = SHAPE_COLORS.ink,
  offset = 16,
}) => {
  const map = usePlane();
  const a = map.toPx(p.x, p.y), b = map.toPx(q.x, q.y), c = map.toPx(inside.x, inside.y);
  const m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const [ux, uy] = unit(a, b);
  let nx = -uy, ny = ux;
  if ((m[0] - c[0]) * nx + (m[1] - c[1]) * ny < 0) [nx, ny] = [-nx, -ny];
  return <Tag x={m[0] + nx * (offset + 4)} y={m[1] + ny * offset} text={text} color={color} filled={false} size={11} />;
};

/** Vertex name pushed outward from the polygon's centroid. */
export const VertexName: React.FC<{ p: Pt; center: Pt; name: string; color?: string }> = ({ p, center, name, color = SHAPE_COLORS.ink }) => {
  const map = usePlane();
  const a = map.toPx(p.x, p.y), c = map.toPx(center.x, center.y);
  const [ux, uy] = unit(c, a);
  return (
    <text
      x={a[0] + ux * 18}
      y={a[1] + uy * 18 + 5}
      fontSize={15}
      fontWeight={800}
      fontStyle="italic"
      fill={color}
      textAnchor="middle"
      stroke="#f8fafc"
      strokeWidth={4}
      paintOrder="stroke"
      pointerEvents="none"
    >
      {name}
    </text>
  );
};

/** Semi-transparent polygon with crisp outline and vertex dots. */
export const Shape: React.FC<{
  pts: Pt[];
  color: string;
  fillOpacity?: number;
  dashed?: boolean;
  strokeWidth?: number;
  opacity?: number;
  dots?: boolean;
}> = ({ pts, color, fillOpacity = 0.15, dashed, strokeWidth = 2.6, opacity = 1, dots = true }) => {
  const map = usePlane();
  const px = pts.map((p) => map.toPx(p.x, p.y));
  return (
    <g pointerEvents="none" opacity={opacity}>
      <polygon
        points={px.map((p) => p.join(',')).join(' ')}
        fill={color}
        fillOpacity={fillOpacity}
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
        strokeDasharray={dashed ? '8 6' : undefined}
      />
      {dots && px.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={3.6} fill={color} stroke="#fff" strokeWidth={1.4} />)}
    </g>
  );
};

/** Text helpers for inspector & labels. */
export const lenText = (v: number) => `${fmtNum(v)} cm`;
export const degText = fmtDeg;
