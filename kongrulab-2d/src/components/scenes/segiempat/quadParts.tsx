import React, { useRef, useState } from 'react';
import { Pt, angleAt, centroid, fmtDeg, fmtLen, interiorAngles, sideLengths } from '../../../math/geom';
import { setGeo, useGeo } from '../../../store/geoStore';
import { usePlane } from '../../canvas/PlaneCanvas';
import { Tag } from '../../canvas/geoParts';
import { SideLabel, VertexName } from '../../canvas/notation';

/* ============================================================================
 * Modul 3 canvas helpers: quad with names & measurements, tap targets for
 * the element matcher (vertex / side / angle), shake animation, a delta drag.
 * ========================================================================== */

type XY = [number, number];

export const FIG_COLORS = ['#2563eb', '#ea580c'] as const;
export const SELECT_COLOR = '#f59e0b';

/** CSS keyframes for the "wrong pick" shake (SVG <style>). */
export const ShakeStyle: React.FC = () => (
  <style>{`
@keyframes se-shake { 0%,100% { transform: translateX(0) } 15% { transform: translateX(-7px) } 35% { transform: translateX(6px) } 55% { transform: translateX(-4px) } 75% { transform: translateX(3px) } }
.se-shake { animation: se-shake 0.45s ease-in-out; transform-box: fill-box; }
@keyframes se-pulse { 0%,100% { opacity: 0.55 } 50% { opacity: 1 } }
.se-pulse { animation: se-pulse 1.1s ease-in-out infinite; }
`}</style>
);

/** Drag with pointer capture; reports the graph point and the delta since press. */
export function usePlaneDrag(onMove: (p: Pt, delta: Pt) => void, onEnd?: () => void) {
  const map = usePlane();
  const mapRef = useRef(map);
  mapRef.current = map;
  const start = useRef<{ id: number; p: Pt } | null>(null);
  const [active, setActive] = useState(false);
  const toGraph = (e: React.PointerEvent): Pt => {
    const svg = (e.currentTarget as SVGElement).ownerSVGElement!;
    const r = svg.getBoundingClientRect();
    const m = mapRef.current;
    const [x, y] = m.toGraph(Math.min(m.freeW - 4, Math.max(4, e.clientX - r.left)), Math.min(m.h - 4, Math.max(4, e.clientY - r.top)));
    return { x, y };
  };
  const handlers = {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      start.current = { id: e.pointerId, p: toGraph(e) };
      setActive(true);
      setGeo({ dragging: true });
    },
    onPointerMove: (e: React.PointerEvent) => {
      const s = start.current;
      if (!s || s.id !== e.pointerId) return;
      const p = toGraph(e);
      onMove(p, { x: p.x - s.p.x, y: p.y - s.p.y });
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (start.current?.id !== e.pointerId) return;
      start.current = null;
      setActive(false);
      setGeo({ dragging: false });
      onEnd?.();
    },
  };
  return { handlers, active };
}

/** Vertex names pushed outward. */
export const QuadNames: React.FC<{ pts: Pt[]; names: readonly string[]; color: string }> = ({ pts, names, color }) => {
  const c = centroid(pts);
  return (
    <g>
      {pts.map((p, i) => (
        <VertexName key={i} p={p} center={c} name={names[i]} color={color} />
      ))}
    </g>
  );
};

/** Small angle value tag placed inside the polygon along the bisector. */
export const AngleValue: React.FC<{ pts: Pt[]; i: number; text: string; color: string; dist?: number }> = ({ pts, i, text, color, dist = 42 }) => {
  const map = usePlane();
  const n = pts.length;
  const V = map.toPx(pts[i].x, pts[i].y);
  const A = map.toPx(pts[(i - 1 + n) % n].x, pts[(i - 1 + n) % n].y);
  const C = map.toPx(pts[(i + 1) % n].x, pts[(i + 1) % n].y);
  const u = (p: XY): XY => {
    const l = Math.hypot(p[0] - V[0], p[1] - V[1]) || 1;
    return [(p[0] - V[0]) / l, (p[1] - V[1]) / l];
  };
  const ua = u(A), uc = u(C);
  let bx = ua[0] + uc[0], by = ua[1] + uc[1];
  const bl = Math.hypot(bx, by) || 1;
  bx /= bl;
  by /= bl;
  // sharp angles need the label further in
  const ang = angleAt(pts[(i - 1 + n) % n], pts[i], pts[(i + 1) % n]);
  const d = dist + (ang < 60 ? 22 : ang < 80 ? 8 : 0);
  return <Tag x={V[0] + bx * d} y={V[1] + by * d} text={text} color={color} filled={false} size={10} />;
};

/** Side lengths outside, angle values inside (when labels are on). */
export const QuadMeasures: React.FC<{ pts: Pt[]; color: string; sides?: boolean; angles?: boolean }> = ({ pts, color, sides = true, angles = true }) => {
  const showLabels = useGeo((s) => s.showLabels);
  if (!showLabels) return null;
  const c = centroid(pts);
  const L = sideLengths(pts);
  const A = interiorAngles(pts);
  return (
    <g>
      {sides && pts.map((p, i) => <SideLabel key={`s${i}`} p={p} q={pts[(i + 1) % pts.length]} inside={c} text={fmtLen(L[i])} color={color} offset={26} />)}
      {angles && pts.map((_, i) => <AngleValue key={`a${i}`} pts={pts} i={i} text={fmtDeg(A[i])} color={color} />)}
    </g>
  );
};

/* ------------------------------------------------------------- tap targets */

export const HitVertex: React.FC<{ p: Pt; onTap: () => void; title: string }> = ({ p, onTap, title }) => {
  const map = usePlane();
  const [x, y] = map.toPx(p.x, p.y);
  return (
    <circle cx={x} cy={y} r={20} fill="transparent" style={{ cursor: 'pointer' }} onPointerDown={(e) => e.stopPropagation()} onClick={onTap}>
      <title>{title}</title>
    </circle>
  );
};

/** Thick invisible stroke along the side, trimmed away from the corners. */
export const HitSide: React.FC<{ p: Pt; q: Pt; onTap: () => void; title: string; trim?: number }> = ({ p, q, onTap, title, trim = 30 }) => {
  const map = usePlane();
  const a = map.toPx(p.x, p.y), b = map.toPx(q.x, q.y);
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (L < trim * 2 + 10) return null;
  const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
  return (
    <line
      x1={a[0] + ux * trim}
      y1={a[1] + uy * trim}
      x2={b[0] - ux * trim}
      y2={b[1] - uy * trim}
      stroke="transparent"
      strokeWidth={20}
      strokeLinecap="round"
      style={{ cursor: 'pointer' }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onTap}
    >
      <title>{title}</title>
    </line>
  );
};

/** Wedge inside the corner (angle tap target). */
export function wedgePath(map: ReturnType<typeof usePlane>, pts: Pt[], i: number, r: number) {
  const n = pts.length;
  const V = map.toPx(pts[i].x, pts[i].y);
  const A = map.toPx(pts[(i - 1 + n) % n].x, pts[(i - 1 + n) % n].y);
  const C = map.toPx(pts[(i + 1) % n].x, pts[(i + 1) % n].y);
  const u = (p: XY): XY => {
    const l = Math.hypot(p[0] - V[0], p[1] - V[1]) || 1;
    return [(p[0] - V[0]) / l, (p[1] - V[1]) / l];
  };
  const ua = u(A), uc = u(C);
  const sweep = ua[0] * uc[1] - ua[1] * uc[0] > 0 ? 1 : 0;
  const s: XY = [V[0] + ua[0] * r, V[1] + ua[1] * r];
  const e: XY = [V[0] + uc[0] * r, V[1] + uc[1] * r];
  return `M${V[0]} ${V[1]}L${s[0]} ${s[1]}A${r} ${r} 0 0 ${sweep} ${e[0]} ${e[1]}Z`;
}

export const HitAngle: React.FC<{ pts: Pt[]; i: number; onTap: () => void; title: string }> = ({ pts, i, onTap, title }) => {
  const map = usePlane();
  return (
    <path d={wedgePath(map, pts, i, 46)} fill="transparent" style={{ cursor: 'pointer' }} onPointerDown={(e) => e.stopPropagation()} onClick={onTap}>
      <title>{title}</title>
    </path>
  );
};

/** Highlighted side (selection / matched pair). */
export const SideStroke: React.FC<{ p: Pt; q: Pt; color: string; width?: number; opacity?: number; className?: string; dashed?: boolean }> = ({
  p,
  q,
  color,
  width = 6,
  opacity = 0.9,
  className,
  dashed,
}) => {
  const map = usePlane();
  const a = map.toPx(p.x, p.y), b = map.toPx(q.x, q.y);
  return (
    <line
      x1={a[0]}
      y1={a[1]}
      x2={b[0]}
      y2={b[1]}
      stroke={color}
      strokeWidth={width}
      strokeLinecap={dashed ? 'butt' : 'round'}
      strokeDasharray={dashed ? '7 6' : undefined}
      opacity={opacity}
      pointerEvents="none"
      className={className}
    />
  );
};

/** Ring around a vertex. */
export const VertexRing: React.FC<{ p: Pt; color: string; r?: number; fill?: boolean; className?: string }> = ({ p, color, r = 11, fill, className }) => {
  const map = usePlane();
  const [x, y] = map.toPx(p.x, p.y);
  return (
    <g pointerEvents="none" className={className}>
      <circle cx={x} cy={y} r={r} fill={color} fillOpacity={fill ? 0.25 : 0.12} stroke={color} strokeWidth={2.5} />
      <circle cx={x} cy={y} r={4.5} fill={color} stroke="#fff" strokeWidth={1.4} />
    </g>
  );
};

/** Filled wedge highlight for a selected angle. */
export const WedgeFill: React.FC<{ pts: Pt[]; i: number; color: string; r?: number; className?: string }> = ({ pts, i, color, r = 40, className }) => {
  const map = usePlane();
  return <path d={wedgePath(map, pts, i, r)} fill={color} fillOpacity={0.3} stroke={color} strokeWidth={2} pointerEvents="none" className={className} />;
};

/** Screen position just outside a graph point (for feedback tags). */
export function useOutside(p: Pt, center: Pt, px = 40): XY {
  const map = usePlane();
  const a = map.toPx(p.x, p.y), c = map.toPx(center.x, center.y);
  const l = Math.hypot(a[0] - c[0], a[1] - c[1]) || 1;
  return [a[0] + ((a[0] - c[0]) / l) * px, a[1] + ((a[1] - c[1]) / l) * px];
}

/** Title tag below a shape. */
export const ShapeTitle: React.FC<{ pts: Pt[]; text: string; color: string; below?: number }> = ({ pts, text, color, below = 62 }) => {
  const map = usePlane();
  const px = pts.map((p) => map.toPx(p.x, p.y));
  const x = px.reduce((s, p) => s + p[0], 0) / px.length;
  const y = Math.max(...px.map((p) => p[1])) + below;
  return <Tag x={x} y={y} text={text} color={color} />;
};
