import React, { useRef, useState } from 'react';
import { Pt, fmtCoord, vertexLabel } from '../../math/transform';
import { setGeo } from '../../store/geoStore';
import { usePlane } from './PlaneCanvas';

/* ============================================================================
 * SVG building blocks for the transformation canvas (screen px via usePlane).
 * ========================================================================== */

export const COLORS = {
  pre: '#2563eb',
  img: '#0d9488',
  img2: '#ea580c',
  helper: '#7c3aed',
  ink: '#0f172a',
} as const;

type XY = [number, number];

/** Approximate rendered width of a label (Google Sans semibold). */
export const textWidth = (text: string, size: number) => text.length * size * 0.56;

/** Rounded pill label. */
export const Tag: React.FC<{
  x: number;
  y: number;
  text: string;
  color: string;
  filled?: boolean;
  size?: number;
  anchor?: 'middle' | 'start' | 'end';
}> = ({ x, y, text, color, filled = true, size = 12, anchor = 'middle' }) => {
  const w = textWidth(text, size) + 16;
  const h = size + 10;
  const left = anchor === 'middle' ? x - w / 2 : anchor === 'start' ? x : x - w;
  return (
    <g pointerEvents="none" filter="url(#soft-shadow)">
      <rect x={left} y={y - h / 2} width={w} height={h} rx={h / 2} fill={filled ? color : '#ffffff'} stroke={color} strokeWidth={filled ? 0 : 1.4} />
      <text x={left + w / 2} y={y + size * 0.36} fontSize={size} fontWeight={700} fill={filled ? '#ffffff' : color} textAnchor="middle">
        {text}
      </text>
    </g>
  );
};

/** Drag helper: pointer → graph point (snapped), with pointer capture. */
export function useGraphDrag(onMove: (p: Pt) => void, snap: number) {
  const map = usePlane();
  const id = useRef<number | null>(null);
  const [active, setActive] = useState(false);
  const handlers = {
    onPointerDown: (e: React.PointerEvent) => {
      e.stopPropagation();
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      id.current = e.pointerId;
      setActive(true);
      setGeo({ dragging: true });
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (id.current !== e.pointerId) return;
      const svg = (e.currentTarget as SVGElement).ownerSVGElement!;
      const r = svg.getBoundingClientRect();
      const sx = Math.min(map.freeW - 4, Math.max(4, e.clientX - r.left));
      const sy = Math.min(map.h - 4, Math.max(4, e.clientY - r.top));
      let [x, y] = map.toGraph(sx, sy);
      if (snap > 0) {
        x = Math.round(x / snap) * snap;
        y = Math.round(y / snap) * snap;
      }
      onMove({ x: Number(x.toPrecision(10)), y: Number(y.toPrecision(10)) });
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (id.current !== e.pointerId) return;
      id.current = null;
      setActive(false);
      setGeo({ dragging: false });
    },
  };
  return { handlers, active };
}

/** Snap step: 1 unit normally, the printed grid step when zoomed far out. */
export function useSnapStep(snapOn: boolean) {
  const map = usePlane();
  if (!snapOn) return 0;
  return Math.max(map.step >= 1 ? map.step : 0.5, 0.5);
}

/* ------------------------------------------------------------------ polygon */

export interface PolygonProps {
  pts: Pt[];
  color: string;
  fillOpacity?: number;
  dashed?: boolean;
  /** primes on vertex labels: 0 → A, 1 → A', 2 → A'' */
  primes?: number;
  labels?: boolean;
  coords?: boolean;
  strokeWidth?: number;
  opacity?: number;
}

/** Filled polygon with vertex dots and "A(2, 1)" style labels pushed outward. */
export const Polygon: React.FC<PolygonProps> = ({
  pts,
  color,
  fillOpacity = 0.16,
  dashed,
  primes = 0,
  labels = true,
  coords = true,
  strokeWidth = 2.6,
  opacity = 1,
}) => {
  const map = usePlane();
  const px = pts.map((p) => map.toPx(p.x, p.y));
  const c = px.reduce((s, p) => [s[0] + p[0] / px.length, s[1] + p[1] / px.length], [0, 0]);
  return (
    <g pointerEvents="none" opacity={opacity}>
      <polygon
        points={px.map((p) => p.join(',')).join(' ')}
        fill={color}
        fillOpacity={fillOpacity}
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
        strokeDasharray={dashed ? '7 5' : undefined}
      />
      {px.map((p, i) => (
        <circle key={i} cx={p[0]} cy={p[1]} r={4.2} fill={color} stroke="#fff" strokeWidth={1.6} />
      ))}
      {labels &&
        px.map((p, i) => {
          const dx = p[0] - c[0], dy = p[1] - c[1];
          const len = Math.hypot(dx, dy) || 1;
          const lx = p[0] + (dx / len) * 22;
          const ly = p[1] + (dy / len) * 18;
          const text = coords ? `${vertexLabel(i, primes)}${'(' + fmtCoord(pts[i].x) + ', ' + fmtCoord(pts[i].y) + ')'}` : vertexLabel(i, primes);
          const anchor = Math.abs(dx / len) < 0.35 ? 'middle' : dx > 0 ? 'start' : 'end';
          return (
            <text
              key={i}
              x={lx}
              y={ly + 4}
              fontSize={13}
              fontWeight={700}
              fill={color}
              textAnchor={anchor}
              stroke="#f8fafc"
              strokeWidth={3.5}
              paintOrder="stroke"
            >
              {text}
            </text>
          );
        })}
    </g>
  );
};

/** Draggable vertex handles of the pre-image. */
export const VertexHandles: React.FC<{ pts: Pt[]; color: string; snap: number; onChange: (i: number, p: Pt) => void }> = ({
  pts,
  color,
  snap,
  onChange,
}) => (
  <g>
    {pts.map((p, i) => (
      <VertexHandle key={i} p={p} color={color} snap={snap} onChange={(q) => onChange(i, q)} />
    ))}
  </g>
);

const VertexHandle: React.FC<{ p: Pt; color: string; snap: number; onChange: (p: Pt) => void }> = ({ p, color, snap, onChange }) => {
  const map = usePlane();
  const { handlers, active } = useGraphDrag(onChange, snap);
  const [hover, setHover] = useState(false);
  const [x, y] = map.toPx(p.x, p.y);
  return (
    <g {...handlers} onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)} style={{ cursor: active ? 'grabbing' : 'grab', touchAction: 'none' }}>
      <circle cx={x} cy={y} r={20} fill="transparent" />
      <circle cx={x} cy={y} r={hover || active ? 12 : 9.5} fill={color} opacity={0.18} />
      <circle cx={x} cy={y} r={6.5} fill="#fff" stroke={color} strokeWidth={3} />
    </g>
  );
};

/* ------------------------------------------------------------------ helpers */

/** Arrow between graph points. */
export const Arrow: React.FC<{ from: Pt; to: Pt; color: string; dashed?: boolean; width?: number; head?: number; opacity?: number }> = ({
  from,
  to,
  color,
  dashed,
  width = 2,
  head = 10,
  opacity = 1,
}) => {
  const map = usePlane();
  const a = map.toPx(from.x, from.y);
  const b = map.toPx(to.x, to.y);
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (len < 2) return null;
  const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
  const hb: XY = [b[0] - ux * head, b[1] - uy * head];
  return (
    <g pointerEvents="none" opacity={opacity}>
      <line x1={a[0]} y1={a[1]} x2={hb[0]} y2={hb[1]} stroke={color} strokeWidth={width} strokeDasharray={dashed ? '6 5' : undefined} />
      <path
        d={`M${b[0]} ${b[1]}L${hb[0] - uy * head * 0.5} ${hb[1] + ux * head * 0.5}L${hb[0] + uy * head * 0.5} ${hb[1] - ux * head * 0.5}Z`}
        fill={color}
      />
    </g>
  );
};

/** Dashed segment between graph points. */
export const DashLine: React.FC<{ from: Pt; to: Pt; color: string; width?: number; dash?: string; opacity?: number }> = ({
  from,
  to,
  color,
  width = 1.6,
  dash = '5 5',
  opacity = 0.85,
}) => {
  const map = usePlane();
  const a = map.toPx(from.x, from.y);
  const b = map.toPx(to.x, to.y);
  return <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={color} strokeWidth={width} strokeDasharray={dash} opacity={opacity} pointerEvents="none" />;
};

/** Infinite line through two graph points, clipped to the free area. */
export const InfiniteLine: React.FC<{ p: Pt; q: Pt; color: string; width?: number; dashed?: boolean; label?: string }> = ({
  p,
  q,
  color,
  width = 2.5,
  dashed,
  label,
}) => {
  const map = usePlane();
  const a = map.toPx(p.x, p.y);
  const b = map.toPx(q.x, q.y);
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const L = Math.hypot(dx, dy) || 1;
  const far = (map.w + map.h) * 2;
  const s: XY = [a[0] - (dx / L) * far, a[1] - (dy / L) * far];
  const e: XY = [a[0] + (dx / L) * far, a[1] + (dy / L) * far];
  // label: where the line leaves the top / right of the free area
  let lp: XY | null = null;
  if (label) {
    const cands: XY[] = [];
    for (let t = 0.02; t < 1; t += 0.01) {
      const x = s[0] + (e[0] - s[0]) * t, y = s[1] + (e[1] - s[1]) * t;
      if (x > 70 && x < map.freeW - 90 && y > 140 && y < map.h - 110) cands.push([x, y]);
    }
    lp = cands.length ? cands[Math.floor(cands.length * 0.88)] : null;
  }
  return (
    <g pointerEvents="none">
      <line x1={s[0]} y1={s[1]} x2={e[0]} y2={e[1]} stroke={color} strokeWidth={width} strokeDasharray={dashed ? '10 6' : undefined} />
      {lp && label && <Tag x={lp[0] + 10} y={lp[1] - 16} text={label} color={color} anchor="start" />}
    </g>
  );
};

/** Draggable purple point (rotation / dilation centre). */
export const CenterHandle: React.FC<{ p: Pt; label: string; snap: number; onChange?: (p: Pt) => void }> = ({ p, label, snap, onChange }) => {
  const map = usePlane();
  const { handlers, active } = useGraphDrag((q) => onChange?.(q), snap);
  const [x, y] = map.toPx(p.x, p.y);
  const draggable = !!onChange;
  return (
    <g {...(draggable ? handlers : {})} style={{ cursor: draggable ? (active ? 'grabbing' : 'grab') : 'default', touchAction: 'none' }}>
      {draggable && <circle cx={x} cy={y} r={20} fill="transparent" />}
      <circle cx={x} cy={y} r={11} fill={COLORS.helper} opacity={0.16} />
      <path d={`M${x - 8} ${y}H${x + 8}M${x} ${y - 8}V${y + 8}`} stroke={COLORS.helper} strokeWidth={2} />
      <circle cx={x} cy={y} r={4.5} fill={COLORS.helper} stroke="#fff" strokeWidth={1.6} />
      <Tag x={x - 12} y={y + 22} text={label} color={COLORS.helper} anchor="end" />
    </g>
  );
};

/** Right-angle marker at `at` between directions to p and q (graph points). */
export const RightAngle: React.FC<{ at: Pt; along: Pt; toward: Pt; color: string; size?: number }> = ({ at, along, toward, color, size = 9 }) => {
  const map = usePlane();
  const o = map.toPx(at.x, at.y);
  const a = map.toPx(along.x, along.y);
  const b = map.toPx(toward.x, toward.y);
  const norm = (v: XY): XY => {
    const l = Math.hypot(v[0], v[1]) || 1;
    return [v[0] / l, v[1] / l];
  };
  const u = norm([a[0] - o[0], a[1] - o[1]]);
  const v = norm([b[0] - o[0], b[1] - o[1]]);
  const p1: XY = [o[0] + u[0] * size, o[1] + u[1] * size];
  const p2: XY = [p1[0] + v[0] * size, p1[1] + v[1] * size];
  const p3: XY = [o[0] + v[0] * size, o[1] + v[1] * size];
  return <path d={`M${p1[0]} ${p1[1]}L${p2[0]} ${p2[1]}L${p3[0]} ${p3[1]}`} fill="none" stroke={color} strokeWidth={1.5} pointerEvents="none" />;
};

/** Tick marks across the middle of a segment (equal-length marks). */
export const EqualTicks: React.FC<{ from: Pt; to: Pt; count: number; color: string }> = ({ from, to, count, color }) => {
  const map = usePlane();
  const a = map.toPx(from.x, from.y);
  const b = map.toPx(to.x, to.y);
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (L < 18) return null;
  const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
  const m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return (
    <g pointerEvents="none">
      {Array.from({ length: count }, (_, i) => {
        const off = (i - (count - 1) / 2) * 5;
        const cx = m[0] + ux * off, cy = m[1] + uy * off;
        return <line key={i} x1={cx - uy * 6} y1={cy + ux * 6} x2={cx + uy * 6} y2={cy - ux * 6} stroke={color} strokeWidth={1.8} />;
      })}
    </g>
  );
};

/** Circular arc (graph space) around `c` from point p, sweeping `deg` (positive = CCW). */
export const ArcTrail: React.FC<{ c: Pt; p: Pt; deg: number; color: string; dashed?: boolean; arrow?: boolean; width?: number }> = ({
  c,
  p,
  deg,
  color,
  dashed = true,
  arrow = true,
  width = 1.8,
}) => {
  const map = usePlane();
  const r = Math.hypot(p.x - c.x, p.y - c.y);
  if (r < 1e-9 || Math.abs(deg) < 0.5) return null;
  const a0 = Math.atan2(p.y - c.y, p.x - c.x);
  const n = Math.max(8, Math.ceil(Math.abs(deg) / 4));
  const pts: XY[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((deg * Math.PI) / 180) * (i / n);
    pts.push(map.toPx(c.x + r * Math.cos(a), c.y + r * Math.sin(a)));
  }
  const end = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  const L = Math.hypot(end[0] - prev[0], end[1] - prev[1]) || 1;
  const ux = (end[0] - prev[0]) / L, uy = (end[1] - prev[1]) / L;
  const hb: XY = [end[0] - ux * 9, end[1] - uy * 9];
  return (
    <g pointerEvents="none">
      <path d={`M${pts.map((q) => q.join(' ')).join('L')}`} fill="none" stroke={color} strokeWidth={width} strokeDasharray={dashed ? '5 4' : undefined} />
      {arrow && <path d={`M${end[0]} ${end[1]}L${hb[0] - uy * 4.5} ${hb[1] + ux * 4.5}L${hb[0] + uy * 4.5} ${hb[1] - ux * 4.5}Z`} fill={color} />}
    </g>
  );
};

/** Angle wedge at the centre with a degree label (screen-sized radius). */
export const AngleWedge: React.FC<{ c: Pt; p: Pt; deg: number; color: string; radiusPx?: number }> = ({ c, p, deg, color, radiusPx = 34 }) => {
  const map = usePlane();
  const [cx, cy] = map.toPx(c.x, c.y);
  const a0 = Math.atan2(p.y - c.y, p.x - c.x);
  const a1 = a0 + (deg * Math.PI) / 180;
  const sx = cx + radiusPx * Math.cos(a0), sy = cy - radiusPx * Math.sin(a0);
  const ex = cx + radiusPx * Math.cos(a1), ey = cy - radiusPx * Math.sin(a1);
  const large = Math.abs(deg) > 180 ? 1 : 0;
  const sweep = deg > 0 ? 0 : 1;
  const am = (a0 + a1) / 2;
  return (
    <g pointerEvents="none">
      <path d={`M${cx} ${cy}L${sx} ${sy}A${radiusPx} ${radiusPx} 0 ${large} ${sweep} ${ex} ${ey}Z`} fill={color} fillOpacity={0.12} stroke={color} strokeWidth={1.4} />
      <Tag x={cx + (radiusPx + 22) * Math.cos(am)} y={cy - (radiusPx + 22) * Math.sin(am)} text={`${deg > 0 ? '+' : ''}${deg}°`} color={color} />
    </g>
  );
};
