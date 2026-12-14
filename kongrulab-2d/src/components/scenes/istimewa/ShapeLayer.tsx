import React, { useRef, useState } from 'react';
import { Pt, QuadProps, centroid } from '../../../math/geom';
import { DefKey, DEFS, solveDrag, translateTheta, vertices } from '../../../math/istimewa';
import { getGeo, setGeo, useGeo } from '../../../store/geoStore';
import { Probes, getIstimewa, setTheta, thetaOf } from '../../../store/istimewaStore';
import { usePlane } from '../../canvas/PlaneCanvas';
import { useGraphDrag } from '../../canvas/geoParts';
import { Shape, VertexName } from '../../canvas/notation';
import { AngleProbe, DiagonalProbe, IST_COLORS, SideProbe, SymmetryProbe, VNAMES } from './probes';

/* ============================================================================
 * Modul 4 — the active special quadrilateral: body drag (translate), vertex
 * handles driven by the constraint solver (opposite vertex stays put), and
 * the live probe overlays.
 * ========================================================================== */

const VertexHandle: React.FC<{ k: DefKey; i: number; p: Pt }> = ({ k, i, p }) => {
  const map = usePlane();
  const fixed = useRef<Pt | null>(null);
  const [hover, setHover] = useState(false);
  const { handlers, active } = useGraphDrag((T) => {
    const def = DEFS[k];
    const s = getIstimewa();
    setTheta(k, solveDrag(def, thetaOf(k, s), i, T, { fixed: fixed.current, snap: s.snap }));
  }, 0);
  const [x, y] = map.toPx(p.x, p.y);
  return (
    <g
      {...handlers}
      onPointerDown={(e) => {
        fixed.current = vertices(DEFS[k], thetaOf(k))[(i + 2) % 4];
        handlers.onPointerDown(e);
      }}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      style={{ cursor: active ? 'grabbing' : 'grab', touchAction: 'none' }}
    >
      <title>{`Seret titik ${VNAMES[i]}`}</title>
      <circle cx={x} cy={y} r={20} fill="transparent" />
      <circle cx={x} cy={y} r={hover || active ? 12 : 9.5} fill={IST_COLORS.shape} opacity={0.18} />
      <circle cx={x} cy={y} r={6.5} fill="#fff" stroke={IST_COLORS.shape} strokeWidth={3} />
    </g>
  );
};

/** Transparent body: drag to move the whole shape. */
const BodyDrag: React.FC<{ k: DefKey; pts: Pt[] }> = ({ k, pts }) => {
  const map = usePlane();
  const start = useRef<{ g: Pt; theta: number[] } | null>(null);
  const [active, setActive] = useState(false);
  const toGraph = (e: React.PointerEvent): Pt => {
    const r = (e.currentTarget as SVGElement).ownerSVGElement!.getBoundingClientRect();
    const [x, y] = map.toGraph(e.clientX - r.left, e.clientY - r.top);
    return { x, y };
  };
  return (
    <polygon
      points={pts.map((p) => map.toPx(p.x, p.y).join(',')).join(' ')}
      fill="transparent"
      style={{ cursor: active ? 'grabbing' : 'move', touchAction: 'none' }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.stopPropagation();
        (e.currentTarget as Element).setPointerCapture(e.pointerId);
        start.current = { g: toGraph(e), theta: thetaOf(k) };
        setActive(true);
        setGeo({ dragging: true });
      }}
      onPointerMove={(e) => {
        const s = start.current;
        if (!s) return;
        const g = toGraph(e);
        let d = { x: g.x - s.g.x, y: g.y - s.g.y };
        const def = DEFS[k];
        if (getIstimewa().snap) {
          // keep vertex A on the 0,5 cm grid
          const A0 = vertices(def, s.theta)[0];
          d = { x: Math.round((A0.x + d.x) * 2) / 2 - A0.x, y: Math.round((A0.y + d.y) * 2) / 2 - A0.y };
        }
        setTheta(k, translateTheta(def, s.theta, d));
      }}
      onPointerUp={() => {
        start.current = null;
        setActive(false);
        if (getGeo().dragging) setGeo({ dragging: false });
      }}
      onPointerCancel={() => {
        start.current = null;
        setActive(false);
        setGeo({ dragging: false });
      }}
    >
      <title>Seret untuk menggeser bangun</title>
    </polygon>
  );
};

export const ShapeLayer: React.FC<{ k: DefKey; pts: Pt[]; props: QuadProps; probes: Probes }> = ({ k, pts, props, probes }) => {
  const showLabels = useGeo((s) => s.showLabels);
  const cen = centroid(pts);
  return (
    <g>
      <Shape pts={pts} color={IST_COLORS.shape} fillOpacity={0.13} dots={false} />
      <BodyDrag k={k} pts={pts} />
      {probes.simetri && <SymmetryProbe pts={pts} props={props} />}
      {probes.diagonal && <DiagonalProbe pts={pts} props={props} lengths={showLabels} anglesShown={probes.sudut} />}
      {probes.sisi && <SideProbe pts={pts} props={props} lengths={showLabels} />}
      {probes.sudut && <AngleProbe pts={pts} props={props} lengthsShown={probes.sisi && showLabels} />}
      {pts.map((p, i) => (
        <VertexName key={i} p={p} center={cen} name={VNAMES[i]} color={IST_COLORS.shape} />
      ))}
      {pts.map((p, i) => (
        <VertexHandle key={i} k={k} i={i} p={p} />
      ))}
    </g>
  );
};
