import React from 'react';
import { Pt, QuadProps, centroid, fmtDeg, fmtNum } from '../../../math/geom';
import { axisSegment, equalAngleGroups, sepihakPairs } from '../../../math/istimewa';
import { usePlane } from '../../canvas/PlaneCanvas';
import { Tag, textWidth } from '../../canvas/geoParts';
import { AngleMark, PAIR_COLORS, ParallelArrows, SideLabel, SideTicks, lenText } from '../../canvas/notation';

/* ============================================================================
 * Modul 4 — live property probes drawn over the active quadrilateral:
 * Sisi (parallel arrows, equal ticks, lengths), Sudut (arcs, degrees, equal
 * colours, sepihak sums), Diagonal (lines, O, pieces, angle, bisected angles)
 * and Simetri (fold axes + rotation centre).
 * ========================================================================== */

export const IST_COLORS = {
  shape: '#2563eb',
  ac: '#7c3aed',
  bd: '#ea580c',
  axis: '#db2777',
  center: '#7c3aed',
  ok: '#16a34a',
  bad: '#dc2626',
  muted: '#475569',
  ghost: '#64748b',
} as const;

export const VNAMES = ['A', 'B', 'C', 'D'];

type XY = [number, number];

/* ------------------------------------------------------------------ Sisi */

export const SideProbe: React.FC<{ pts: Pt[]; props: QuadProps; lengths: boolean }> = ({ pts, props, lengths }) => {
  const [A, B, C, D] = pts;
  const cen = centroid(pts);
  const [pAB, pBC] = props.parallelPairs;
  const second = pAB ? 2 : 1;
  const tickOf = (i: number) => props.equalSides.findIndex((g) => g.includes(i));
  return (
    <g pointerEvents="none">
      {pAB && (
        <>
          <ParallelArrows p={A} q={B} count={1} color={IST_COLORS.muted} />
          <ParallelArrows p={D} q={C} count={1} color={IST_COLORS.muted} />
        </>
      )}
      {pBC && (
        <>
          <ParallelArrows p={B} q={C} count={second} color={IST_COLORS.muted} />
          <ParallelArrows p={A} q={D} count={second} color={IST_COLORS.muted} />
        </>
      )}
      {pts.map((p, i) => {
        const g = tickOf(i);
        return g >= 0 ? <SideTicks key={i} p={p} q={pts[(i + 1) % 4]} count={g + 1} color={PAIR_COLORS[g % PAIR_COLORS.length]} /> : null;
      })}
      {lengths &&
        pts.map((p, i) => {
          const g = tickOf(i);
          return (
            <SideLabel
              key={`l${i}`}
              p={p}
              q={pts[(i + 1) % 4]}
              inside={cen}
              text={lenText(props.sides[i])}
              color={g >= 0 ? PAIR_COLORS[g % PAIR_COLORS.length] : IST_COLORS.muted}
              offset={18}
            />
          );
        })}
    </g>
  );
};

/* ----------------------------------------------------------------- Sudut */

export const AngleProbe: React.FC<{ pts: Pt[]; props: QuadProps; lengthsShown: boolean }> = ({ pts, props, lengthsShown }) => {
  const map = usePlane();
  const groups = equalAngleGroups(props.angles);
  const cen = centroid(pts);
  const c = map.toPx(cen.x, cen.y);
  return (
    <g pointerEvents="none">
      {pts.map((v, i) => {
        const g = groups.findIndex((x) => x.includes(i));
        const color = g >= 0 ? PAIR_COLORS[g % PAIR_COLORS.length] : IST_COLORS.muted;
        return (
          <AngleMark
            key={i}
            a={pts[(i + 3) % 4]}
            v={v}
            c={pts[(i + 1) % 4]}
            count={g >= 0 ? g + 1 : 1}
            color={color}
            radius={22}
            label={fmtDeg(props.angles[i])}
          />
        );
      })}
      {sepihakPairs(props).map(({ i, j, sum }) => {
        // tag outside the side joining the two co-interior angles, clear of its length label
        const a = map.toPx(pts[i].x, pts[i].y), b = map.toPx(pts[j].x, pts[j].y);
        const M: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        let ux = -(b[1] - a[1]) / L, uy = (b[0] - a[0]) / L;
        if (ux * (M[0] - c[0]) + uy * (M[1] - c[1]) < 0) [ux, uy] = [-ux, -uy];
        const text = `∠${VNAMES[i]} + ∠${VNAMES[j]} = ${fmtNum(sum, 0)}°`;
        const extent = (w: number, h: number) => (Math.abs(ux) * w) / 2 + (Math.abs(uy) * h) / 2;
        const own = extent(textWidth(text, 11) + 16, 21);
        const side = props.sides[i === 0 && j === 3 ? 3 : i === 0 && j === 1 ? 0 : i === 1 ? 1 : 2];
        const d = lengthsShown ? 18 + extent(textWidth(lenText(side), 11) + 16, 21) + own + 4 : 10 + own;
        return <Tag key={`${i}${j}`} x={M[0] + ux * d} y={M[1] + uy * d} text={text} color="#0f766e" size={11} />;
      })}
    </g>
  );
};

/* -------------------------------------------------------------- Diagonal */

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
const overlap = (a: Box, b: Box, m = 2) => Math.abs(a.x - b.x) * 2 < a.w + b.w + m * 2 && Math.abs(a.y - b.y) * 2 < a.h + b.h + m * 2;

/** Screen box of the degree label AngleMark draws at V (same placement rule). */
function angleLabelBox(A: XY, V: XY, C: XY, radius: number, label: string): Box {
  const ua = Math.hypot(A[0] - V[0], A[1] - V[1]) || 1, uc = Math.hypot(C[0] - V[0], C[1] - V[1]) || 1;
  let bx = (A[0] - V[0]) / ua + (C[0] - V[0]) / uc, by = (A[1] - V[1]) / ua + (C[1] - V[1]) / uc;
  const bl = Math.hypot(bx, by) || 1;
  bx /= bl;
  by /= bl;
  const tw = textWidth(label, 11);
  return { x: V[0] + bx * (radius + 4 + Math.max(16, tw * 0.6)), y: V[1] + by * (radius + 16), w: tw + 16, h: 21 };
}

export const DiagonalProbe: React.FC<{ pts: Pt[]; props: QuadProps; lengths: boolean; anglesShown: boolean }> = ({ pts, props, lengths, anglesShown }) => {
  const map = usePlane();
  const [A, B, C, D] = pts;
  const d = props.diagonals;
  const O = d.cross;
  const line = (p: Pt, q: Pt, color: string) => {
    const a = map.toPx(p.x, p.y), b = map.toPx(q.x, q.y);
    return <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={color} strokeWidth={2.2} strokeDasharray="9 5" strokeLinecap="round" />;
  };
  // label boxes already on screen (angle labels) so the piece lengths can dodge them
  const boxes: Box[] = [];
  if (O && d.angle !== null) boxes.push(angleLabelBox(map.toPx(A.x, A.y), map.toPx(O.x, O.y), map.toPx(B.x, B.y), 18, fmtDeg(d.angle)));
  if (anglesShown)
    pts.forEach((v, i) => {
      const a = pts[(i + 3) % 4], c = pts[(i + 1) % 4];
      boxes.push(angleLabelBox(map.toPx(a.x, a.y), map.toPx(v.x, v.y), map.toPx(c.x, c.y), 22, fmtDeg(props.angles[i])));
    });
  const pieceLabel = (p: Pt, q: Pt, v: number, color: string, key: string) => {
    const a = map.toPx(p.x, p.y), b = map.toPx(q.x, q.y);
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 46) return null;
    const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    const text = fmtNum(v);
    const w = textWidth(text, 11) + 16, h = 21;
    let best: Box | null = null;
    for (const t of [0.5, 0.62, 0.38, 0.72, 0.28]) {
      for (const sgn of [1, -1]) {
        for (const off of [14, 22]) {
          const x = a[0] + (b[0] - a[0]) * t - uy * off * sgn, y = a[1] + (b[1] - a[1]) * t + ux * off * sgn;
          const box: Box = { x, y, w, h };
          if (!best) best = box;
          if (!boxes.some((o) => overlap(o, box))) {
            best = box;
            boxes.push(box);
            return <Tag key={key} x={x} y={y} text={text} color={color} filled={false} size={11} />;
          }
        }
      }
    }
    boxes.push(best!);
    return <Tag key={key} x={best!.x} y={best!.y} text={text} color={color} filled={false} size={11} />;
  };
  return (
    <g pointerEvents="none">
      {line(A, C, IST_COLORS.ac)}
      {line(B, D, IST_COLORS.bd)}
      {O && d.pieces && (
        <>
          {d.acBisected && (
            <>
              <SideTicks p={A} q={O} count={1} color={IST_COLORS.ac} />
              <SideTicks p={O} q={C} count={1} color={IST_COLORS.ac} />
            </>
          )}
          {d.bdBisected && (
            <>
              <SideTicks p={B} q={O} count={2} color={IST_COLORS.bd} />
              <SideTicks p={O} q={D} count={2} color={IST_COLORS.bd} />
            </>
          )}
          <AngleMark a={A} v={O} c={B} count={1} color={d.perpendicular ? IST_COLORS.ok : '#0f172a'} radius={18} label={fmtDeg(d.angle ?? 0)} />
          {lengths && (
            <>
              {pieceLabel(A, O, d.pieces[0], IST_COLORS.ac, 'ao')}
              {pieceLabel(O, C, d.pieces[1], IST_COLORS.ac, 'oc')}
              {pieceLabel(B, O, d.pieces[2], IST_COLORS.bd, 'bo')}
              {pieceLabel(O, D, d.pieces[3], IST_COLORS.bd, 'od')}
            </>
          )}
        </>
      )}
      {/* diagonal bisects the vertex angles: equal half-angle arcs */}
      {d.bisectsAngles[0] && O && (
        <>
          <AngleMark a={B} v={A} c={C} radius={36} color={IST_COLORS.ac} fill={false} square={false} />
          <AngleMark a={C} v={A} c={D} radius={36} color={IST_COLORS.ac} fill={false} square={false} />
          <AngleMark a={D} v={C} c={A} radius={36} color={IST_COLORS.ac} fill={false} square={false} />
          <AngleMark a={A} v={C} c={B} radius={36} color={IST_COLORS.ac} fill={false} square={false} />
        </>
      )}
      {d.bisectsAngles[1] && O && (
        <>
          <AngleMark a={A} v={B} c={D} radius={36} count={2} color={IST_COLORS.bd} fill={false} square={false} />
          <AngleMark a={D} v={B} c={C} radius={36} count={2} color={IST_COLORS.bd} fill={false} square={false} />
          <AngleMark a={C} v={D} c={B} radius={36} count={2} color={IST_COLORS.bd} fill={false} square={false} />
          <AngleMark a={B} v={D} c={A} radius={36} count={2} color={IST_COLORS.bd} fill={false} square={false} />
        </>
      )}
      {O && (
        <g>
          <circle cx={map.toPx(O.x, O.y)[0]} cy={map.toPx(O.x, O.y)[1]} r={4.5} fill="#0f172a" stroke="#fff" strokeWidth={1.6} />
        </g>
      )}
    </g>
  );
};

/* ---------------------------------------------------------------- Simetri */

/** Dash-dot axis line over the shape (screen px). */
export const AxisLine: React.FC<{ pts: Pt[]; a: Pt; b: Pt; color: string; label?: string; width?: number }> = ({ pts, a, b, color, label, width = 2.2 }) => {
  const map = usePlane();
  const [p, q] = axisSegment(pts, a, b, 1.1);
  const P1 = map.toPx(p.x, p.y), Q1 = map.toPx(q.x, q.y);
  // label just beyond the upper end (the right end for a near-horizontal axis)
  const flat = Math.abs(Q1[1] - P1[1]) < Math.abs(Q1[0] - P1[0]) * 0.35;
  const [end, other] = flat ? (P1[0] > Q1[0] ? [P1, Q1] : [Q1, P1]) : P1[1] < Q1[1] ? [P1, Q1] : [Q1, P1];
  const L = Math.hypot(end[0] - other[0], end[1] - other[1]) || 1;
  const ux = (end[0] - other[0]) / L, uy = (end[1] - other[1]) / L;
  const tw = label ? textWidth(label, 11) + 16 : 0;
  const off = (Math.abs(ux) * tw) / 2 + Math.abs(uy) * 10.5 + 4;
  // near-horizontal axes: sit just above the line's end (the sides' tags live beside it)
  const top: XY = flat ? [end[0] - ux * (tw / 2 - 2), end[1] - 24] : [end[0] + ux * off, end[1] + uy * off];
  return (
    <g pointerEvents="none">
      <line x1={P1[0]} y1={P1[1]} x2={Q1[0]} y2={Q1[1]} stroke={color} strokeWidth={width} strokeDasharray="14 5 3 5" strokeLinecap="round" />
      {label && <Tag x={top[0]} y={top[1]} text={label} color={color} size={11} />}
    </g>
  );
};

export const SymmetryProbe: React.FC<{ pts: Pt[]; props: QuadProps }> = ({ pts, props }) => {
  const map = usePlane();
  const c = centroid(pts);
  const [cx, cy] = map.toPx(c.x, c.y);
  // put the centre's tag on the side opposite the ∠AOB mark, between the diagonals
  const A = map.toPx(pts[0].x, pts[0].y), B = map.toPx(pts[1].x, pts[1].y);
  const ua = Math.hypot(A[0] - cx, A[1] - cy) || 1, ub = Math.hypot(B[0] - cx, B[1] - cy) || 1;
  let bx = -((A[0] - cx) / ua + (B[0] - cx) / ub), by = -((A[1] - cy) / ua + (B[1] - cy) / ub);
  const bl = Math.hypot(bx, by) || 1;
  bx /= bl;
  by /= bl;
  const text = `pusat putar · orde ${props.rotationalSymmetry}`;
  const tw = textWidth(text, 11) + 16;
  const off = 16 + (Math.abs(bx) * tw) / 2 + Math.abs(by) * 10.5;
  return (
    <g pointerEvents="none">
      {props.foldAxes.map(([a, b], i) => (
        <AxisLine key={i} pts={pts} a={a} b={b} color={IST_COLORS.axis} label={`sumbu ${i + 1}`} />
      ))}
      {props.rotationalSymmetry > 1 && (
        <g>
          <circle cx={cx} cy={cy} r={11} fill={IST_COLORS.center} opacity={0.16} />
          <path d={`M${cx - 7} ${cy}H${cx + 7}M${cx} ${cy - 7}V${cy + 7}`} stroke={IST_COLORS.center} strokeWidth={2} />
          <Tag x={cx + bx * off} y={cy + by * off} text={text} color={IST_COLORS.center} size={11} />
        </g>
      )}
    </g>
  );
};
