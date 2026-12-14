import React, { useMemo, useRef, useState } from 'react';
import { LinearEq, linePoints } from '../../math/spldv';
import { setLinear } from '../../store/linearStore';
import { PlaneMap, usePlane } from './PlaneCanvas';

/* ============================================================================
 * Things drawn on the Cartesian canvas (SVG, screen px via usePlane()).
 * ========================================================================== */

export const COLORS = {
  eq1: '#2563eb',
  eq2: '#ea580c',
  solution: '#16a34a',
  probe: '#dc2626',
  ink: '#0f172a',
} as const;

type P = [number, number];

/** Clips the line through screen points p, q to the canvas rectangle. */
export function clipToRect(p: P, q: P, w: number, h: number, infinite = true, pad = 0): [P, P] | null {
  const xmin = pad, xmax = w - pad, ymin = pad, ymax = h - pad;
  const dx = q[0] - p[0], dy = q[1] - p[1];
  let t0 = infinite ? -Infinity : 0;
  let t1 = infinite ? Infinity : 1;
  for (const [pp, qq] of [
    [-dx, p[0] - xmin],
    [dx, xmax - p[0]],
    [-dy, p[1] - ymin],
    [dy, ymax - p[1]],
  ] as const) {
    if (Math.abs(pp) < 1e-12) {
      if (qq < 0) return null;
      continue;
    }
    const r = qq / pp;
    if (pp < 0) t0 = Math.max(t0, r);
    else t1 = Math.min(t1, r);
  }
  if (!(t0 < t1) || !Number.isFinite(t0) || !Number.isFinite(t1)) return null;
  return [
    [p[0] + dx * t0, p[1] + dy * t0],
    [p[0] + dx * t1, p[1] + dy * t1],
  ];
}

/** Approximate rendered width of a label (Google Sans semibold). */
export function textWidth(text: string, size: number) {
  return text.length * size * 0.56;
}

/** Rounded pill label (filled or outlined). */
export const PlaneTag: React.FC<{
  x: number;
  y: number;
  text: string;
  color: string;
  filled?: boolean;
  size?: number;
  anchor?: 'middle' | 'start' | 'end';
}> = ({ x, y, text, color, filled = true, size = 13, anchor = 'middle' }) => {
  const w = textWidth(text, size) + 18;
  const h = size + 12;
  const left = anchor === 'middle' ? x - w / 2 : anchor === 'start' ? x : x - w;
  return (
    <g pointerEvents="none" filter="url(#soft-shadow)">
      <rect x={left} y={y - h / 2} width={w} height={h} rx={h / 2} fill={filled ? color : '#ffffff'} stroke={color} strokeWidth={filled ? 0 : 1.5} />
      <text x={left + w / 2} y={y + size * 0.36} fontSize={size} fontWeight={700} fill={filled ? '#ffffff' : color} textAnchor="middle">
        {text}
      </text>
    </g>
  );
};

function lineLabelPos(a: P, b: P, t: number, map: PlaneMap): P {
  // keep labels inside the free area, away from the dock and the top bar
  const tt = Math.min(0.92, Math.max(0.08, t));
  let px = a[0] + (b[0] - a[0]) * tt;
  let py = a[1] + (b[1] - a[1]) * tt;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  px += nx * 20;
  py += ny * 20;
  return [Math.min(map.freeW - 90, Math.max(90, px)), Math.min(map.h - 100, Math.max(100, py))];
}

export interface PlaneLineProps {
  eq: LinearEq;
  color: string;
  label?: string;
  /** 0..1 along the visible part of the line where the label sits */
  labelAt?: number;
  width?: number;
  dashed?: boolean;
  opacity?: number;
}

/** Full straight line a·x + b·y = c across the canvas. */
export const PlaneLine: React.FC<PlaneLineProps> = ({ eq, color, label, labelAt = 0.8, width = 3.5, dashed, opacity = 1 }) => {
  const map = usePlane();
  const seg = useMemo(() => {
    const pts = linePoints(eq);
    if (!pts) return null;
    return clipToRect(map.toPx(...pts[0]), map.toPx(...pts[1]), map.freeW, map.h);
  }, [eq, map]);
  if (!seg) return null;
  return <SegmentPath seg={seg} color={color} label={label} labelAt={labelAt} width={width} dashed={dashed} opacity={opacity} />;
};

/** Line through two graph points (extended across the canvas when `extend`). */
export const PlaneSegment: React.FC<Omit<PlaneLineProps, 'eq'> & { from: P; to: P; extend?: boolean }> = ({ from, to, extend = false, ...rest }) => {
  const map = usePlane();
  const seg = useMemo(() => clipToRect(map.toPx(...from), map.toPx(...to), map.freeW, map.h, extend), [from, to, extend, map]);
  if (!seg) return null;
  return <SegmentPath seg={seg} {...rest} labelAt={rest.labelAt ?? 0.8} width={rest.width ?? 3.5} />;
};

const SegmentPath: React.FC<{ seg: [P, P]; color: string; label?: string; labelAt: number; width: number; dashed?: boolean; opacity?: number }> = ({
  seg,
  color,
  label,
  labelAt,
  width,
  dashed,
  opacity = 1,
}) => {
  const map = usePlane();
  const [a, b] = seg;
  const lp = label ? lineLabelPos(a, b, labelAt, map) : null;
  return (
    <g pointerEvents="none" opacity={opacity}>
      <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#ffffff" strokeWidth={width + 3} strokeLinecap="round" opacity={0.7} />
      <line
        x1={a[0]}
        y1={a[1]}
        x2={b[0]}
        y2={b[1]}
        stroke={color}
        strokeWidth={width}
        strokeLinecap="round"
        strokeDasharray={dashed ? `${width * 3.5} ${width * 2.5}` : undefined}
      />
      {lp && label && <PlaneTag x={lp[0]} y={lp[1]} text={label} color={color} />}
    </g>
  );
};

/** Highlighted solution / intersection point with halo. */
export const SolutionDot: React.FC<{ x: number; y: number; label?: string; color?: string; pulse?: boolean }> = ({
  x,
  y,
  label,
  color = COLORS.solution,
  pulse = true,
}) => {
  const map = usePlane();
  if (!map.visible(x, y, 4)) return null;
  const [px, py] = map.toPx(x, y);
  return (
    <g pointerEvents="none">
      {pulse && (
        <circle cx={px} cy={py} r={10} fill={color} opacity={0.25}>
          <animate attributeName="r" values="10;22;10" dur="2.4s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.35;0;0.35" dur="2.4s" repeatCount="indefinite" />
        </circle>
      )}
      <circle cx={px} cy={py} r={9} fill="#ffffff" stroke={color} strokeWidth={3} filter="url(#soft-shadow)" />
      <circle cx={px} cy={py} r={4.5} fill={color} />
      {label && <PlaneTag x={px} y={py - 26} text={label} color={color} />}
    </g>
  );
};

/** Small fixed point (e.g. a plotted intercept). */
export const PlanePin: React.FC<{ x: number; y: number; color: string; label?: string; side?: 'up' | 'down' | 'left' | 'right' }> = ({
  x,
  y,
  color,
  label,
  side = 'up',
}) => {
  const map = usePlane();
  if (!map.visible(x, y, 4)) return null;
  const [px, py] = map.toPx(x, y);
  const dx = side === 'left' ? -14 : side === 'right' ? 14 : 0;
  const dy = side === 'up' ? -22 : side === 'down' ? 24 : 0;
  return (
    <g pointerEvents="none">
      <circle cx={px} cy={py} r={6.5} fill={color} stroke="#ffffff" strokeWidth={2.5} filter="url(#soft-shadow)" />
      {label && (
        <PlaneTag x={px + dx} y={py + dy} text={label} color={color} filled={false} size={12} anchor={side === 'left' ? 'end' : side === 'right' ? 'start' : 'middle'} />
      )}
    </g>
  );
};

/** Dashed guide between two screen points. */
export const Guide: React.FC<{ a: P; b: P; color: string }> = ({ a, b, color }) => (
  <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={color} strokeWidth={1.6} strokeDasharray="5 5" opacity={0.75} pointerEvents="none" />
);

export interface ProbeHandleProps {
  x: number;
  y: number;
  onChange: (x: number, y: number) => void;
  /** snap spacing in graph units (0 = free) */
  snap?: number;
  color?: string;
  label?: string;
  guides?: boolean;
}

/** Draggable test point with guides to both axes. */
export const ProbeHandle: React.FC<ProbeHandleProps> = ({ x, y, onChange, snap = 0, color = COLORS.probe, label, guides = true }) => {
  const map = usePlane();
  const drag = useRef<number | null>(null);
  const [hover, setHover] = useState(false);
  if (!map.visible(x, y, 0)) return null;
  const [px, py] = map.toPx(x, y);
  const [ox, oy] = map.toPx(0, 0);

  const move = (e: React.PointerEvent) => {
    if (drag.current !== e.pointerId) return;
    const svg = (e.currentTarget as SVGElement).ownerSVGElement!;
    const r = svg.getBoundingClientRect();
    const sx = Math.min(map.freeW - 6, Math.max(6, e.clientX - r.left));
    const sy = Math.min(map.h - 6, Math.max(6, e.clientY - r.top));
    let [gx, gy] = map.toGraph(sx, sy);
    if (snap > 0) {
      gx = Math.round(gx / snap) * snap;
      gy = Math.round(gy / snap) * snap;
    }
    onChange(Number(gx.toPrecision(10)), Number(gy.toPrecision(10)));
  };

  return (
    <g>
      {guides && (
        <>
          <Guide a={[px, py]} b={[px, Math.min(map.h, Math.max(0, oy))]} color={color} />
          <Guide a={[px, py]} b={[Math.min(map.freeW, Math.max(0, ox)), py]} color={color} />
        </>
      )}
      <g
        style={{ cursor: drag.current !== null ? 'grabbing' : 'grab', touchAction: 'none' }}
        onPointerDown={(e) => {
          e.stopPropagation();
          (e.currentTarget as Element).setPointerCapture(e.pointerId);
          drag.current = e.pointerId;
          setLinear({ dragging: true });
        }}
        onPointerMove={move}
        onPointerUp={(e) => {
          if (drag.current !== e.pointerId) return;
          drag.current = null;
          setLinear({ dragging: false });
        }}
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
      >
        <circle cx={px} cy={py} r={24} fill="transparent" />
        <circle cx={px} cy={py} r={hover ? 13 : 11} fill={color} opacity={0.18} />
        <circle cx={px} cy={py} r={7.5} fill={color} stroke="#ffffff" strokeWidth={3} filter="url(#soft-shadow)" />
      </g>
      {label && <PlaneTag x={px + 16} y={py - 22} text={label} color={color} anchor="start" />}
    </g>
  );
};
