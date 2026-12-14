import React, { useEffect, useState } from 'react';
import { Pt, QUAD_LABEL, QuadProps, centroid, cross, fmtNum, rotate, sub } from '../../../math/geom';
import {
  FoldFrame,
  FoldTest,
  RotFrame,
  clipHalfPlane,
  foldDuration,
  foldPoint,
  foldTests,
  foldTimeline,
  rotDuration,
  rotTimeline,
  rotationMatches,
} from '../../../math/istimewa';
import { AnimKind } from '../../../store/istimewaStore';
import { usePlane } from '../../canvas/PlaneCanvas';
import { ArcTrail, Tag } from '../../canvas/geoParts';
import { Shape, VertexName } from '../../canvas/notation';
import { AxisLine, IST_COLORS, VNAMES } from './probes';

/* ============================================================================
 * Modul 4 — animated symmetry tests.
 *  Simetri Lipat: one half of the shape is folded over each axis (2D picture
 *  of a fold: the half squashes through the axis and lands mirrored).
 *  Simetri Putar: the shape turns 0° → 360° about its centre over a ghost
 *  frame, pausing and counting each time it fits the frame exactly.
 * ========================================================================== */

/** Seconds since `start` (performance.now() ms), re-rendering every frame. */
export function useElapsed(start: number | null): number {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (start === null) return;
    let raf = 0;
    const tick = () => {
      setNow(performance.now());
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [start]);
  return start === null ? 0 : Math.max(0, (now - start) / 1000);
}

export type AnimModel =
  | { kind: 'lipat'; tests: FoldTest[]; frame: FoldFrame; total: number }
  | { kind: 'putar'; matches: number[]; frame: RotFrame; total: number; center: Pt };

export function animModel(kind: AnimKind, pts: Pt[], props: QuadProps, elapsed: number): AnimModel {
  if (kind === 'lipat') {
    const tests = foldTests(pts, props);
    return { kind, tests, frame: foldTimeline(elapsed, tests.length), total: foldDuration(tests.length) };
  }
  const matches = rotationMatches(pts);
  return { kind, matches, frame: rotTimeline(elapsed, matches), total: rotDuration(matches), center: centroid(pts) };
}

/** Banner text (HTML overlay) for the running animation. */
export function animStatus(m: AnimModel, props: QuadProps): { title: string; detail: string; tone: 'info' | 'good' | 'bad' } {
  const name = QUAD_LABEL[props.kind];
  if (m.kind === 'lipat') {
    const realAxes = m.tests.filter((t) => t.ok).length;
    if (m.frame.phase === 'selesai')
      return realAxes > 0
        ? { title: 'Uji Simetri Lipat selesai', detail: `${name} memiliki ${realAxes} sumbu simetri lipat.`, tone: 'good' }
        : { title: 'Uji Simetri Lipat selesai', detail: `${name} tidak memiliki simetri lipat — tidak ada lipatan yang berimpit.`, tone: 'bad' };
    const t = m.tests[m.frame.index];
    const head = `Lipatan ${m.frame.index + 1} dari ${m.tests.length} · ${t.name}`;
    if (m.frame.phase === 'lipat') return { title: head, detail: 'Melipat separuh bangun ke atas separuh lainnya…', tone: 'info' };
    return t.ok
      ? { title: head, detail: '✓ Kedua bagian berimpit tepat — ini sumbu simetri.', tone: 'good' }
      : { title: head, detail: '✗ Kedua bagian tidak berimpit — bukan sumbu simetri.', tone: 'bad' };
  }
  const f = m.frame;
  if (f.done) {
    const n = f.count;
    return n > 1
      ? { title: 'Simetri Putar selesai', detail: `Dalam satu putaran penuh, ${name} tepat menempati bingkainya ${n} kali → simetri putar orde ${n}.`, tone: 'good' }
      : { title: 'Simetri Putar selesai', detail: `${name} baru menempati bingkainya lagi setelah 360° → tidak memiliki simetri putar (orde 1).`, tone: 'bad' };
  }
  return {
    title: 'Uji Simetri Putar',
    detail: f.pause ? `θ = ${fmtNum(f.angle, 0)}° · ✓ Tepat menempati bingkai! (${f.count}×)` : `θ = ${fmtNum(f.angle, 0)}° · tepat menempati bingkai: ${f.count}×`,
    tone: f.pause ? 'good' : 'info',
  };
}

const FoldView: React.FC<{ pts: Pt[]; m: Extract<AnimModel, { kind: 'lipat' }> }> = ({ pts, m }) => {
  const cen0 = centroid(pts);
  if (m.frame.phase === 'selesai') {
    // summary: the whole shape with every tested line (true axes pink, failed ones grey)
    return (
      <g pointerEvents="none">
        <Shape pts={pts} color={IST_COLORS.shape} fillOpacity={0.16} dots={false} />
        {m.tests.map((t, k) => (
          <AxisLine key={k} pts={pts} a={t.a} b={t.b} color={t.ok ? IST_COLORS.axis : IST_COLORS.ghost} label={t.ok ? `sumbu ${k + 1}` : 'bukan sumbu'} />
        ))}
        {pts.map((p, i) => (
          <VertexName key={i} p={p} center={cen0} name={VNAMES[i]} color={IST_COLORS.shape} />
        ))}
      </g>
    );
  }
  const t = m.tests[m.frame.index];
  const { a, b } = t;
  const u = m.frame.u;
  const keep = clipHalfPlane(pts, a, b, 1);
  const moving = clipHalfPlane(pts, a, b, -1).map((p) => foldPoint(p, a, b, u));
  const settled = m.frame.phase === 'tahan' || m.frame.phase === 'buka';
  const verdict = settled ? (t.ok ? IST_COLORS.ok : IST_COLORS.bad) : IST_COLORS.axis;
  const side = (p: Pt) => cross(sub(b, a), sub(p, a));
  const cen = cen0;
  return (
    <g pointerEvents="none">
      <Shape pts={pts} color={IST_COLORS.ghost} fillOpacity={0.03} dashed strokeWidth={1.6} dots={false} />
      <Shape pts={keep} color={IST_COLORS.shape} fillOpacity={0.16} dots={false} />
      {moving.length >= 3 && <Shape pts={moving} color={verdict} fillOpacity={0.24} dots={false} strokeWidth={settled ? 3 : 2.4} />}
      <AxisLine pts={pts} a={a} b={b} color={IST_COLORS.axis} label={t.ok ? 'sumbu lipat' : 'garis uji'} width={2.6} />
      {pts.map((p, i) => {
        const q = side(p) < -1e-9 ? foldPoint(p, a, b, u) : p;
        return <VertexName key={i} p={q} center={cen} name={VNAMES[i]} color={side(p) < -1e-9 ? verdict : IST_COLORS.shape} />;
      })}
    </g>
  );
};

const RotateView: React.FC<{ pts: Pt[]; m: Extract<AnimModel, { kind: 'putar' }> }> = ({ pts, m }) => {
  const map = usePlane();
  const { angle, pause, done } = m.frame;
  const c = m.center;
  const turned = pts.map((p) => rotate(p, angle, c));
  const [cx, cy] = map.toPx(c.x, c.y);
  const frameColor = pause || (done && m.matches.length > 1) ? IST_COLORS.ok : IST_COLORS.ghost;
  const r = 26 / map.ppu;
  const A = map.toPx(turned[0].x, turned[0].y);
  return (
    <g pointerEvents="none">
      {/* the frame (outline the shape must fit) */}
      <Shape pts={pts} color={frameColor} fillOpacity={0.05} dashed strokeWidth={pause ? 3.4 : 2} dots={false} />
      <Shape pts={turned} color={IST_COLORS.shape} fillOpacity={0.2} dots={false} />
      {turned.map((p, i) => (
        <VertexName key={i} p={p} center={c} name={VNAMES[i]} color={IST_COLORS.shape} />
      ))}
      {/* marker on A to follow the turn */}
      <circle cx={A[0]} cy={A[1]} r={6} fill="#f59e0b" stroke="#fff" strokeWidth={2} />
      <line x1={cx} y1={cy} x2={A[0]} y2={A[1]} stroke="#f59e0b" strokeWidth={1.4} strokeDasharray="4 4" />
      <ArcTrail c={c} p={{ x: c.x + r, y: c.y }} deg={angle} color={IST_COLORS.center} dashed={false} width={2.2} />
      <circle cx={cx} cy={cy} r={4.5} fill={IST_COLORS.center} stroke="#fff" strokeWidth={1.6} />
      <Tag x={cx} y={cy + 48} text={`${fmtNum(angle, 0)}°`} color={IST_COLORS.center} size={12} />
    </g>
  );
};

export const SymmetryAnim: React.FC<{ pts: Pt[]; m: AnimModel }> = ({ pts, m }) =>
  m.kind === 'lipat' ? <FoldView pts={pts} m={m} /> : <RotateView pts={pts} m={m} />;
