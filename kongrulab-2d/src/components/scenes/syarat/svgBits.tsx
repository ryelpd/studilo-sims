import React, { useState } from 'react';
import { Pt, add, dir, scale } from '../../../math/geom';
import { usePlane } from '../../canvas/PlaneCanvas';
import { useGraphDrag } from '../../canvas/geoParts';

/* Small SVG primitives for the Syarat lab (graph coordinates in, px out). */

/** Full circle (graph centre + radius). */
export const GCircle: React.FC<{ c: Pt; r: number; color: string; dash?: string; width?: number; opacity?: number }> = ({
  c,
  r,
  color,
  dash,
  width = 1.6,
  opacity = 1,
}) => {
  const map = usePlane();
  const [x, y] = map.toPx(c.x, c.y);
  return (
    <circle cx={x} cy={y} r={r * map.ppu} fill="none" stroke={color} strokeWidth={width} strokeDasharray={dash} opacity={opacity} pointerEvents="none" />
  );
};

/** Arc of circle(c, r) from angle a0 to a1 (degrees, CCW in graph space). */
export const GArc: React.FC<{ c: Pt; r: number; a0: number; a1: number; color: string; width?: number; dash?: string; opacity?: number }> = ({
  c,
  r,
  a0,
  a1,
  color,
  width = 2.2,
  dash,
  opacity = 1,
}) => {
  const map = usePlane();
  const n = Math.max(6, Math.ceil(Math.abs(a1 - a0) / 3));
  const pts: string[] = [];
  for (let i = 0; i <= n; i++) {
    const p = add(c, scale(dir(a0 + ((a1 - a0) * i) / n), r));
    pts.push(map.toPx(p.x, p.y).join(' '));
  }
  return (
    <path
      d={`M${pts.join('L')}`}
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeDasharray={dash}
      strokeLinecap="round"
      opacity={opacity}
      pointerEvents="none"
    />
  );
};

/** Segment with an optional arrow head at the far end (a ray drawn to length). */
export const GRay: React.FC<{ from: Pt; to: Pt; color: string; dash?: string; width?: number; opacity?: number; arrow?: boolean }> = ({
  from,
  to,
  color,
  dash = '7 6',
  width = 1.8,
  opacity = 1,
  arrow = true,
}) => {
  const map = usePlane();
  const a = map.toPx(from.x, from.y);
  const b = map.toPx(to.x, to.y);
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (L < 2) return null;
  const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
  const h = 8;
  return (
    <g pointerEvents="none" opacity={opacity}>
      <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={color} strokeWidth={width} strokeDasharray={dash} strokeLinecap="round" />
      {arrow && (
        <path
          d={`M${b[0] + ux * 2} ${b[1] + uy * 2}L${b[0] - ux * h - uy * h * 0.5} ${b[1] - uy * h + ux * h * 0.5}L${b[0] - ux * h + uy * h * 0.5} ${b[1] - uy * h - ux * h * 0.5}Z`}
          fill={color}
        />
      )}
    </g>
  );
};

/** Draggable handle (graph point). */
export const Handle: React.FC<{ p: Pt; color: string; onMove: (p: Pt) => void; size?: 'sm' | 'lg'; pulse?: boolean; title?: string }> = ({
  p,
  color,
  onMove,
  size = 'sm',
  pulse = false,
  title,
}) => {
  const map = usePlane();
  const { handlers, active } = useGraphDrag(onMove, 0);
  const [hover, setHover] = useState(false);
  const [x, y] = map.toPx(p.x, p.y);
  const big = size === 'lg';
  return (
    <g
      {...handlers}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      style={{ cursor: active ? 'grabbing' : 'grab', touchAction: 'none' }}
    >
      {title && <title>{title}</title>}
      <circle cx={x} cy={y} r={22} fill="transparent" />
      {pulse && !active && (
        <circle cx={x} cy={y} r={10} fill="none" stroke={color} strokeWidth={2}>
          <animate attributeName="r" values="10;20;10" dur="1.8s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.7;0;0.7" dur="1.8s" repeatCount="indefinite" />
        </circle>
      )}
      <circle cx={x} cy={y} r={hover || active ? (big ? 14 : 11) : big ? 11 : 8.5} fill={color} opacity={0.2} />
      <circle cx={x} cy={y} r={big ? 7.5 : 5.5} fill="#fff" stroke={color} strokeWidth={big ? 3.2 : 2.6} />
    </g>
  );
};

/** Pivot-and-pencil compass glyph: needle at `c`, pencil at `tip` (px space). */
export const CompassGlyph: React.FC<{ c: Pt; tip: Pt; color: string }> = ({ c, tip, color }) => {
  const map = usePlane();
  const a = map.toPx(c.x, c.y);
  const b = map.toPx(tip.x, tip.y);
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  // hinge: perpendicular offset, always towards the top of the screen
  let nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
  if (ny > 0) [nx, ny] = [-nx, -ny];
  const hx = mx + nx * L * 0.42, hy = my + ny * L * 0.42;
  return (
    <g pointerEvents="none">
      <line x1={hx} y1={hy} x2={a[0]} y2={a[1]} stroke="#334155" strokeWidth={3.2} strokeLinecap="round" />
      <line x1={hx} y1={hy} x2={b[0]} y2={b[1]} stroke="#334155" strokeWidth={3.2} strokeLinecap="round" />
      <circle cx={hx} cy={hy} r={5} fill="#334155" />
      <rect x={hx - 3} y={hy - 14} width={6} height={10} rx={2} fill="#334155" />
      <circle cx={a[0]} cy={a[1]} r={3} fill="#334155" />
      <circle cx={b[0]} cy={b[1]} r={5} fill={color} stroke="#fff" strokeWidth={1.5} />
    </g>
  );
};
