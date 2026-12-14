import React, { useEffect, useMemo, useRef } from 'react';
import { Pt, add, centroid, dir, heading, lerp, rigidFit, rigidPose, rotate, scale, sub } from '../../math/geom';
import { getGeo, useGeo } from '../../store/geoStore';
import {
  STEPS,
  construction,
  copyTriangle,
  frameAll,
  getKonstruksi,
  setKonstruksi,
  tracePoints,
  useKonstruksi,
} from '../../store/konstruksiStore';
import { PlaneCanvas, usePlane } from '../canvas/PlaneCanvas';
import { Tag, useGraphDrag } from '../canvas/geoParts';
import { AngleMark, PAIR_COLORS, SHAPE_COLORS, Shape, SideLabel, SideTicks, VertexName } from '../canvas/notation';

/* ============================================================================
 * Modul 1 — Studio Konstruksi Segitiga Kongruen (canvas).
 * ========================================================================== */

const STEP_SECONDS = 1.5;
const IMPIT_SECONDS = 2.4;
const NAMES_REF = ['A', 'B', 'C'];
const NAMES_COPY = ['D', 'E', 'F'];

/** rAF driver that pushes a 0..1 value to 1. */
function useProgress(value: number | null, seconds: number, write: (v: number) => void) {
  const writeRef = useRef(write);
  writeRef.current = write;
  const running = value !== null && value < 1;
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    let last = performance.now();
    let v = value ?? 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      v = Math.min(1, v + dt / seconds);
      writeRef.current(v);
      if (v < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // restart only when an animation starts
  }, [running]);
}

export const KonstruksiScene: React.FC = () => {
  const stepT = useKonstruksi((s) => s.stepT);
  const impitT = useKonstruksi((s) => s.impitT);
  useProgress(stepT, STEP_SECONDS, (v) => setKonstruksi({ stepT: v }));
  useProgress(impitT, IMPIT_SECONDS, (v) => setKonstruksi({ impitT: v }));
  useEffect(() => {
    // first visit: frame both triangles
    if (getGeo().view.cx === 6 && getGeo().view.cy === 3) frameAll();
  }, []);
  return (
    <PlaneCanvas>
      <KonstruksiContent />
    </PlaneCanvas>
  );
};

/* ------------------------------------------------------------------ glyphs */

/** Simple compass drawing: needle at c, pencil at p. */
const CompassGlyph: React.FC<{ c: Pt; p: Pt }> = ({ c, p }) => {
  const map = usePlane();
  const a = map.toPx(c.x, c.y), b = map.toPx(p.x, p.y);
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
  if (ny > 0) [nx, ny] = [-nx, -ny];
  const hgt = Math.max(36, Math.min(80, L * 0.55));
  const h = [m[0] + nx * hgt, m[1] + ny * hgt];
  return (
    <g pointerEvents="none" opacity={0.92}>
      <path d={`M${a[0]} ${a[1]}L${h[0]} ${h[1]}L${b[0]} ${b[1]}`} fill="none" stroke="#475569" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
      <rect x={h[0] - 3} y={h[1] - 14} width={6} height={12} rx={2} fill="#334155" />
      <circle cx={h[0]} cy={h[1]} r={5} fill="#334155" />
      <circle cx={a[0]} cy={a[1]} r={2.6} fill="#0f172a" />
      <path d={`M${b[0]} ${b[1]}l-3.5 -9h7z`} fill="#f59e0b" stroke="#92400e" strokeWidth={0.8} />
    </g>
  );
};

/** Transparent protractor at vertex c with 0° along `baseDeg`, opening to `side`. */
const ProtractorGlyph: React.FC<{ c: Pt; baseDeg: number; side: 1 | -1; reading?: number }> = ({ c, baseDeg, side, reading }) => {
  const map = usePlane();
  const [x, y] = map.toPx(c.x, c.y);
  const r = Math.max(60, Math.min(120, map.ppu * 2.6));
  const ticks: React.ReactNode[] = [];
  for (let d = 0; d <= 180; d += 10) {
    const u = [Math.cos((d * Math.PI) / 180), -Math.sin((d * Math.PI) / 180)];
    const r0 = r - (d % 30 === 0 ? 11 : 6);
    ticks.push(<line key={d} x1={u[0] * r0} y1={u[1] * r0} x2={u[0] * r} y2={u[1] * r} stroke="#334155" strokeWidth={0.9} />);
  }
  // screen: rotate(-baseDeg) maps local +x onto the base; side −1 mirrors vertically
  return (
    <g transform={`translate(${x} ${y}) rotate(${-baseDeg}) scale(1 ${side})`} pointerEvents="none">
      <path d={`M${-r} 0A${r} ${r} 0 0 1 ${r} 0Z`} fill="#e0f2fe" fillOpacity={0.55} stroke="#0284c7" strokeWidth={1.2} />
      {ticks}
      {reading !== undefined && (
        <line x1={0} y1={0} x2={Math.cos((reading * Math.PI) / 180) * r} y2={-Math.sin((reading * Math.PI) / 180) * r} stroke={SHAPE_COLORS.tool} strokeWidth={2} />
      )}
      <circle cx={0} cy={0} r={3} fill="#0284c7" />
    </g>
  );
};

/** Ruler strip along p→q. */
const RulerGlyph: React.FC<{ p: Pt; q: Pt; length: number }> = ({ p, q, length }) => {
  const map = usePlane();
  const a = map.toPx(p.x, p.y);
  const ang = heading(p, q);
  const ppu = map.ppu;
  const w = Math.max(22, Math.min(34, ppu));
  const ticks: React.ReactNode[] = [];
  for (let i = 0; i <= Math.ceil(length) + 1; i++) {
    ticks.push(<line key={i} x1={i * ppu} y1={0} x2={i * ppu} y2={10} stroke="#334155" strokeWidth={1} />);
    if (ppu > 18) ticks.push(<text key={`t${i}`} x={i * ppu} y={21} fontSize={9} fontWeight={600} fill="#334155" textAnchor="middle">{i}</text>);
  }
  return (
    <g transform={`translate(${a[0]} ${a[1]}) rotate(${-ang})`} pointerEvents="none" opacity={0.92}>
      <rect x={-0.4 * ppu} y={3} width={(Math.ceil(length) + 1.8) * ppu} height={w} rx={4} fill="#fef9c3" fillOpacity={0.8} stroke="#ca8a04" strokeWidth={1} transform="translate(0 0)" />
      <g transform="translate(0 3)">{ticks}</g>
    </g>
  );
};

/** Arc (graph units) around c with radius r from angle a0 to a1 (degrees). */
const Arc: React.FC<{ c: Pt; r: number; a0: number; a1: number; color?: string; width?: number }> = ({ c, r, a0, a1, color = SHAPE_COLORS.tool, width = 2 }) => {
  const map = usePlane();
  if (Math.abs(a1 - a0) < 0.2) return null;
  const n = Math.max(6, Math.ceil(Math.abs(a1 - a0) / 3));
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const q = add(c, scale(dir(a0 + ((a1 - a0) * i) / n), r));
    return map.toPx(q.x, q.y).join(' ');
  });
  return <path d={`M${pts.join('L')}`} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" pointerEvents="none" />;
};

/** Segment drawn up to fraction t. */
const Grow: React.FC<{ p: Pt; q: Pt; t: number; color?: string; width?: number; dashed?: boolean }> = ({ p, q, t, color = SHAPE_COLORS.copy, width = 2.6, dashed }) => {
  const map = usePlane();
  if (t <= 0) return null;
  const a = map.toPx(p.x, p.y), b = map.toPx(lerp(p, q, Math.min(1, t)).x, lerp(p, q, Math.min(1, t)).y);
  return <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={color} strokeWidth={width} strokeLinecap="round" strokeDasharray={dashed ? '6 5' : undefined} pointerEvents="none" />;
};

const Dot: React.FC<{ p: Pt; color: string; r?: number }> = ({ p, color, r = 4.5 }) => {
  const map = usePlane();
  const [x, y] = map.toPx(p.x, p.y);
  return <circle cx={x} cy={y} r={r} fill={color} stroke="#fff" strokeWidth={1.6} pointerEvents="none" />;
};

/** Draggable round handle. */
const Handle: React.FC<{ p: Pt; color: string; onMove: (p: Pt) => void; snap?: number; title?: string; ring?: boolean }> = ({ p, color, onMove, snap = 0.5, title, ring }) => {
  const map = usePlane();
  const { handlers, active } = useGraphDrag(onMove, snap);
  const [x, y] = map.toPx(p.x, p.y);
  return (
    <g {...handlers} style={{ cursor: active ? 'grabbing' : 'grab', touchAction: 'none' }}>
      {title && <title>{title}</title>}
      <circle cx={x} cy={y} r={18} fill="transparent" />
      <circle cx={x} cy={y} r={active ? 12 : 9.5} fill={color} opacity={0.18} />
      <circle cx={x} cy={y} r={6} fill={ring ? color : '#fff'} stroke={ring ? '#fff' : color} strokeWidth={ring ? 2 : 3} />
    </g>
  );
};

/* ---------------------------------------------------------- triangle dress */

/** Ticks + angle arcs + names (+ lengths) on a triangle with A/B/C correspondence. */
const Dressed: React.FC<{ pts: Pt[]; names: string[]; color: string; labels: boolean; marks?: boolean; fillOpacity?: number; dashed?: boolean }> = ({
  pts,
  names,
  color,
  labels,
  marks = true,
  fillOpacity = 0.14,
  dashed,
}) => {
  const g = centroid(pts);
  const [P0, P1, P2] = pts;
  return (
    <g>
      <Shape pts={pts} color={color} fillOpacity={fillOpacity} dashed={dashed} />
      {marks && (
        <>
          <SideTicks p={P0} q={P1} count={1} color={PAIR_COLORS[0]} />
          <SideTicks p={P1} q={P2} count={2} color={PAIR_COLORS[1]} />
          <SideTicks p={P2} q={P0} count={3} color={PAIR_COLORS[2]} />
          <AngleMark a={P1} v={P0} c={P2} count={1} color={PAIR_COLORS[0]} />
          <AngleMark a={P2} v={P1} c={P0} count={2} color={PAIR_COLORS[1]} />
          <AngleMark a={P0} v={P2} c={P1} count={3} color={PAIR_COLORS[2]} />
        </>
      )}
      {labels && (
        <>
          <SideLabel p={P0} q={P1} inside={g} text={`${fmt(P0, P1)} cm`} color={color} />
          <SideLabel p={P1} q={P2} inside={g} text={`${fmt(P1, P2)} cm`} color={color} />
          <SideLabel p={P2} q={P0} inside={g} text={`${fmt(P2, P0)} cm`} color={color} />
        </>
      )}
      {pts.map((p, i) => (
        <VertexName key={i} p={p} center={g} name={names[i]} color={color} />
      ))}
    </g>
  );
};

const fmt = (p: Pt, q: Pt) => (Math.round(Math.hypot(q.x - p.x, q.y - p.y) * 10) / 10).toLocaleString('id-ID');

/* ------------------------------------------------------------------ content */

const KonstruksiContent: React.FC = () => {
  const s = useKonstruksi((st) => st);
  const labels = useGeo((g) => g.showLabels);
  const k = useMemo(() => construction(s), [s]);
  const [A, B, C] = s.ref;
  const copy = copyTriangle(s);
  const impit = s.impitT !== null && copy;

  const fit = useMemo(() => (copy ? rigidFit(copy, s.ref) : null), [copy, s.ref]);
  const pose = impit && fit ? rigidPose(copy, fit, s.impitT!) : null;

  const moveRef = (i: number) => (p: Pt) =>
    setKonstruksi((st) => {
      const ref = [...st.ref] as [Pt, Pt, Pt];
      ref[i] = p;
      // keep a real triangle
      const area = Math.abs((ref[1].x - ref[0].x) * (ref[2].y - ref[0].y) - (ref[2].x - ref[0].x) * (ref[1].y - ref[0].y));
      return area < 0.5 ? {} : { ref, impitT: null };
    });

  const t = (i: number) => (s.step > i ? 1 : s.step === i ? s.stepT : 0);
  const last = STEPS[s.method].length - 1;

  return (
    <g>
      {/* reference triangle (always) */}
      <Dressed pts={s.ref} names={NAMES_REF} color={SHAPE_COLORS.ref} labels={labels} />

      {s.method !== 'kaku' && !impit && <ConstructionLayer t={t} k={k} last={last} />}
      {s.method === 'kaku' && !impit && <TraceLayer />}

      {/* Uji Impit */}
      {pose && (
        <>
          <Dressed pts={pose.pts} names={pose.phase === 'selesai' ? NAMES_REF.map((n, i) => `${n} = ${NAMES_COPY[i]}`) : NAMES_COPY} color={SHAPE_COLORS.copy} labels={false} marks={pose.phase === 'selesai'} fillOpacity={0.22} dashed />
          <ImpitTag phase={pose.phase} at={s.ref} residual={fit!.residual} />
        </>
      )}

      {/* handles */}
      {!impit && (
        <>
          <Handle p={A} color={SHAPE_COLORS.ref} onMove={moveRef(0)} title="Seret titik A" />
          <Handle p={B} color={SHAPE_COLORS.ref} onMove={moveRef(1)} title="Seret titik B" />
          <Handle p={C} color={SHAPE_COLORS.ref} onMove={moveRef(2)} title="Seret titik C" />
          {s.method !== 'kaku' && s.step >= 1 && (
            <>
              <Handle p={k.D} color={SHAPE_COLORS.copy} onMove={(p) => setKonstruksi({ D: p })} title="Geser titik D" />
              <Handle
                p={k.E}
                color={SHAPE_COLORS.copy}
                ring
                snap={0}
                onMove={(p) => setKonstruksi((st) => ({ baseDeg: Math.round(heading(st.D, p) / 5) * 5 }))}
                title="Putar arah alas DE"
              />
            </>
          )}
        </>
      )}
    </g>
  );
};

/* ------------------------------------------------------------ construction */

const ConstructionLayer: React.FC<{ t: (i: number) => number; k: ReturnType<typeof construction>; last: number }> = ({ t, k, last }) => {
  const s = useKonstruksi((st) => st);
  const labels = useGeo((g) => g.showLabels);
  const [A, B, C] = s.ref;
  const { D, E, F } = k;
  const base = heading(D, E);
  const toF = F ? heading(D, F) : base + 60 * k.side;
  const toFfromE = F ? heading(E, F) : base + 180 - 60 * k.side;
  const done = s.step === last && s.stepT >= 1;

  if (done && F) {
    return (
      <g>
        <Dressed pts={[D, E, F]} names={NAMES_COPY} color={SHAPE_COLORS.copy} labels={labels} />
        {s.method === 'sss' ? (
          <>
            <Arc c={D} r={k.b} a0={toF - 22} a1={toF + 22} width={1.6} />
            <Arc c={E} r={k.a} a0={toFfromE - 22} a1={toFfromE + 22} width={1.6} />
          </>
        ) : (
          <Arc c={D} r={k.b} a0={toF - 12} a1={toF + 12} width={1.6} />
        )}
      </g>
    );
  }

  const t1 = t(1), t2 = t(2), t3 = t(3), t4 = t(4);
  const g = F ? centroid([D, E, F]) : D;

  return (
    <g>
      {/* step 1: base DE = AB */}
      {s.step >= 1 && (
        <>
          {s.step === 1 && <RulerGlyph p={D} q={E} length={k.c} />}
          {s.step === 1 && <Grow p={A} q={B} t={1} color={PAIR_COLORS[0]} width={5} />}
          <Grow p={D} q={E} t={t1} />
          <SideTicks p={D} q={E} count={t1 >= 1 ? 1 : 0} color={PAIR_COLORS[0]} />
          <Dot p={D} color={SHAPE_COLORS.copy} />
          {t1 >= 1 && <Dot p={E} color={SHAPE_COLORS.copy} />}
          <VertexName p={D} center={add(D, scale(dir(base + 90 * k.side), 1))} name="D" color={SHAPE_COLORS.copy} />
          {t1 >= 1 && <VertexName p={E} center={add(E, scale(dir(base + 90 * k.side), 1))} name="E" color={SHAPE_COLORS.copy} />}
          {labels && t1 >= 1 && <SideLabel p={D} q={E} inside={add(lerp(D, E, 0.5), scale(dir(base + 90 * k.side), 1))} text={`${(Math.round(k.c * 10) / 10).toLocaleString('id-ID')} cm`} color={SHAPE_COLORS.copy} />}
        </>
      )}

      {s.method === 'sss' && (
        <>
          {s.step >= 2 && (
            <>
              {s.step === 2 && (
                <>
                  <Grow p={A} q={C} t={1} color={PAIR_COLORS[2]} width={5} />
                  <CompassGlyph c={D} p={add(D, scale(dir(toF - 22 + 44 * t2), k.b))} />
                </>
              )}
              <Arc c={D} r={k.b} a0={toF - 22} a1={toF - 22 + 44 * t2} />
            </>
          )}
          {s.step >= 3 && (
            <>
              {s.step === 3 && (
                <>
                  <Grow p={B} q={C} t={1} color={PAIR_COLORS[1]} width={5} />
                  <CompassGlyph c={E} p={add(E, scale(dir(toFfromE + 22 - 44 * t3), k.a))} />
                </>
              )}
              <Arc c={E} r={k.a} a0={toFfromE + 22} a1={toFfromE + 22 - 44 * t3} />
            </>
          )}
          {s.step >= 4 && F && (
            <>
              <Grow p={D} q={F} t={t4} />
              <Grow p={E} q={F} t={t4} />
              <Dot p={F} color={SHAPE_COLORS.copy} r={5.5} />
              <VertexName p={F} center={g} name="F" color={SHAPE_COLORS.copy} />
            </>
          )}
          {s.step >= 3 && !F && <NoTriangle at={E} />}
        </>
      )}

      {s.method === 'sas' && (
        <>
          {s.step >= 2 && (
            <>
              {s.step === 2 && (
                <>
                  <ProtractorGlyph c={A} baseDeg={heading(A, B)} side={(Math.sign((B.x - A.x) * (C.y - A.y) - (C.x - A.x) * (B.y - A.y)) || 1) as 1 | -1} reading={k.angA} />
                  <ProtractorGlyph c={D} baseDeg={base} side={k.side} reading={k.angA * t2} />
                  <AngleMark a={B} v={A} c={C} count={1} color={PAIR_COLORS[0]} label={`${Math.round(k.angA)}°`} />
                </>
              )}
              <Grow p={D} q={add(D, scale(dir(base + k.side * k.angA), k.b + 2))} t={t2} color={SHAPE_COLORS.copy} width={1.8} dashed />
              {t2 >= 1 && F && <AngleMark a={E} v={D} c={F} count={1} color={PAIR_COLORS[0]} label={s.step === 2 ? `${Math.round(k.angA)}°` : undefined} />}
            </>
          )}
          {s.step >= 3 && F && (
            <>
              {s.step === 3 && (
                <>
                  <Grow p={A} q={C} t={1} color={PAIR_COLORS[2]} width={5} />
                  <CompassGlyph c={D} p={add(D, scale(dir(toF - 12 + 24 * t3), k.b))} />
                </>
              )}
              <Arc c={D} r={k.b} a0={toF - 12} a1={toF - 12 + 24 * t3} />
              {t3 >= 1 && (
                <>
                  <Grow p={D} q={F} t={1} />
                  <SideTicks p={D} q={F} count={3} color={PAIR_COLORS[2]} />
                  <Dot p={F} color={SHAPE_COLORS.copy} r={5.5} />
                  <VertexName p={F} center={g} name="F" color={SHAPE_COLORS.copy} />
                </>
              )}
            </>
          )}
          {s.step >= 4 && F && <Grow p={E} q={F} t={t4} />}
        </>
      )}
    </g>
  );
};

const NoTriangle: React.FC<{ at: Pt }> = ({ at }) => {
  const map = usePlane();
  const [x, y] = map.toPx(at.x, at.y);
  return <Tag x={x} y={y - 40} text="Busur tidak berpotongan — sisi tidak memenuhi ketaksamaan segitiga" color={SHAPE_COLORS.bad} />;
};

/* --------------------------------------------------------- tracing paper */

const TraceLayer: React.FC = () => {
  const map = usePlane();
  const ref = useKonstruksi((st) => st.ref);
  const trace = useKonstruksi((st) => st.trace);
  const labels = useGeo((g) => g.showLabels);
  const pts = tracePoints(ref, trace);
  const g0 = centroid(ref);
  const gc = add(g0, trace.offset);
  const grab = useRef<Pt | null>(null);
  const body = useGraphDrag((p) => {
    const st = getKonstruksi();
    if (!grab.current) grab.current = sub(p, add(centroid(st.ref), st.trace.offset));
    setKonstruksi({ trace: { ...st.trace, offset: sub(sub(p, grab.current), centroid(st.ref)) } });
  }, 0.5);
  const turn = useGraphDrag((p) => {
    const st = getKonstruksi();
    const c = add(centroid(st.ref), st.trace.offset);
    setKonstruksi({ trace: { ...st.trace, rot: Math.round((heading(c, p) - 90) / 5) * 5 } });
  }, 0);

  // paper rectangle around the triangle in the reference frame
  const xs = ref.map((p) => p.x - g0.x), ys = ref.map((p) => p.y - g0.y);
  const pad = 0.9;
  const corners: Pt[] = [
    { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad },
    { x: Math.max(...xs) + pad, y: Math.min(...ys) - pad },
    { x: Math.max(...xs) + pad, y: Math.max(...ys) + pad },
    { x: Math.min(...xs) - pad, y: Math.max(...ys) + pad },
  ].map((v) => add(gc, rotate(trace.flip ? { x: -v.x, y: v.y } : v, trace.rot)));
  const cpx = corners.map((p) => map.toPx(p.x, p.y));
  const knobG = add(gc, rotate({ x: 0, y: Math.max(...ys) + pad + 1.1 }, trace.rot));
  const knob = map.toPx(knobG.x, knobG.y);
  const top = map.toPx(add(gc, rotate({ x: 0, y: Math.max(...ys) + pad }, trace.rot)).x, add(gc, rotate({ x: 0, y: Math.max(...ys) + pad }, trace.rot)).y);

  return (
    <g>
      <g {...body.handlers} onPointerUp={(e) => { grab.current = null; body.handlers.onPointerUp(e); }} style={{ cursor: body.active ? 'grabbing' : 'move', touchAction: 'none' }}>
        <polygon points={cpx.map((p) => p.join(',')).join(' ')} fill="#fffbeb" fillOpacity={0.72} stroke="#e7d9a8" strokeWidth={1.4} filter="url(#soft-shadow)" />
      </g>
      <g pointerEvents="none">
        <Dressed pts={pts} names={NAMES_COPY} color={SHAPE_COLORS.copy} labels={labels} />
      </g>
      <line x1={top[0]} y1={top[1]} x2={knob[0]} y2={knob[1]} stroke={SHAPE_COLORS.tool} strokeWidth={1.6} pointerEvents="none" />
      <g {...turn.handlers} style={{ cursor: 'alias', touchAction: 'none' }}>
        <title>Putar jiplakan</title>
        <circle cx={knob[0]} cy={knob[1]} r={16} fill="transparent" />
        <circle cx={knob[0]} cy={knob[1]} r={9} fill={SHAPE_COLORS.tool} stroke="#fff" strokeWidth={2} />
        <path d={`M${knob[0] - 4} ${knob[1] + 1}a4 4 0 1 1 4 4`} fill="none" stroke="#fff" strokeWidth={1.6} />
      </g>
      <Tag x={knob[0]} y={knob[1] - 22} text={`${trace.rot}°${trace.flip ? ' · dibalik' : ''}`} color={SHAPE_COLORS.tool} />
    </g>
  );
};

/* -------------------------------------------------------------- impit tag */

const PHASE_TEXT = { geser: 'Menggeser (translasi)…', putar: 'Memutar (rotasi)…', balik: 'Membalik (refleksi)…', selesai: '' } as const;

const ImpitTag: React.FC<{ phase: keyof typeof PHASE_TEXT; at: Pt[]; residual: number }> = ({ phase, at, residual }) => {
  const map = usePlane();
  const top = at.reduce((m, p) => (map.toPx(p.x, p.y)[1] < map.toPx(m.x, m.y)[1] ? p : m), at[0]);
  const g = centroid(at);
  const x = map.toPx(g.x, g.y)[0];
  const y = Math.max(150, map.toPx(top.x, top.y)[1] - 44);
  const ok = residual < 0.05;
  const text = phase !== 'selesai' ? PHASE_TEXT[phase] : ok ? 'Berimpit 100% → △DEF ≅ △ABC' : 'Tidak berimpit tepat';
  return <Tag x={x} y={y} text={text} color={phase !== 'selesai' ? SHAPE_COLORS.tool : ok ? SHAPE_COLORS.ok : SHAPE_COLORS.bad} size={13} />;
};
