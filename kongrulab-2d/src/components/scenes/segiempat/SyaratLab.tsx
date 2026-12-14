import React, { useMemo } from 'react';
import { Pt, centroid, dist, fmtDeg, fmtLen, heading, interiorAngles, rigidFit, rigidPose, sideLengths } from '../../../math/geom';
import { NAMES_1, NAMES_2, equalityMarks, syaratVerdict } from '../../../math/segiEmpat';
import { SIDE, setHinge, setRect, syaratShapes, useSE, RIGHT_O } from '../../../store/segiEmpatStore';
import { usePlane } from '../../canvas/PlaneCanvas';
import { DashLine, Tag } from '../../canvas/geoParts';
import { AngleMark, SHAPE_COLORS, Shape, SideTicks } from '../../canvas/notation';
import { FIG_COLORS, QuadMeasures, QuadNames, ShapeTitle, usePlaneDrag } from './quadParts';
import { PHASE_LABEL } from './logic';

/* ============================================================================
 * Sub-Lab 3A — Eksperimen Syarat Ganda: persegi ABCD (s = 6 cm) vs belah
 * ketupat PQRS with a hinge (Penyangkal 1) or persegi panjang PQRS
 * (Penyangkal 2). "Uji Impit" flies PQRS onto ABCD and shows the gaps.
 * ========================================================================== */

/** Ticks for equal sides and arcs for equal angles across BOTH shapes. */
const Notation: React.FC<{ abcd: Pt[]; pqrs: Pt[] }> = ({ abcd, pqrs }) => {
  const sides = [...sideLengths(abcd), ...sideLengths(pqrs)];
  const angs = [...interiorAngles(abcd), ...interiorAngles(pqrs)];
  const sm = equalityMarks(sides, 0.05);
  const am = equalityMarks(angs, 0.5);
  const all = [abcd, pqrs];
  return (
    <g>
      {all.map((pts, f) =>
        pts.map((p, i) => (
          <SideTicks key={`t${f}${i}`} p={p} q={pts[(i + 1) % 4]} count={sm[f * 4 + i]} color={FIG_COLORS[f]} />
        )),
      )}
      {all.map((pts, f) =>
        pts.map((p, i) => (
          <AngleMark key={`a${f}${i}`} a={pts[(i + 3) % 4]} v={p} c={pts[(i + 1) % 4]} count={am[f * 4 + i]} color={FIG_COLORS[f]} radius={20} />
        )),
      )}
    </g>
  );
};

const HingeHandle: React.FC<{ p: Pt; label: string; right?: boolean; onMove: (p: Pt) => void }> = ({ p, label, right, onMove }) => {
  const map = usePlane();
  const { handlers, active } = usePlaneDrag((q) => onMove(q));
  const [x, y] = map.toPx(p.x, p.y);
  return (
    <g {...handlers} style={{ cursor: active ? 'grabbing' : 'grab', touchAction: 'none' }}>
      <circle cx={x} cy={y} r={22} fill="transparent" />
      <circle cx={x} cy={y} r={active ? 14 : 11} fill={FIG_COLORS[1]} opacity={0.2} className={active ? undefined : 'se-pulse'} />
      <circle cx={x} cy={y} r={7} fill="#fff" stroke={FIG_COLORS[1]} strokeWidth={3} />
      {!active && <Tag x={right ? x + 20 : x - 20} y={y - 20} text={label} color={FIG_COLORS[1]} anchor={right ? 'start' : 'end'} size={11} />}
    </g>
  );
};

export const SyaratLab: React.FC = () => {
  const map = usePlane();
  const kasus = useSE((s) => s.kasus);
  const hinge = useSE((s) => s.hinge);
  const rectW = useSE((s) => s.rectW);
  const rectH = useSE((s) => s.rectH);
  const animT = useSE((s) => s.animT);
  const { abcd, pqrs } = useMemo(() => syaratShapes({ kasus, hinge, rectW, rectH }), [kasus, hinge, rectW, rectH]);
  const verdict = useMemo(() => syaratVerdict(abcd, pqrs), [abcd, pqrs]);
  const fit = useMemo(() => rigidFit(pqrs, abcd), [pqrs, abcd]);
  const ghost = animT > 0 ? rigidPose(pqrs, fit, animT) : null;
  const done = animT >= 1;

  const P = pqrs[0];
  const titleB = kasus === 'sisi' ? `Belah ketupat PQRS · ∠P = ${fmtDeg(hinge)}` : `Persegi panjang PQRS · ${fmtLen(rectW)} × ${fmtLen(rectH)}`;

  // result tag above the square when the overlay finished
  const top = map.toPx(centroid(abcd).x, Math.max(...abcd.map((p) => p.y)));
  const gaps = done && ghost ? ghost.pts.map((g, i) => ({ g, t: abcd[i], d: dist(g, abcd[i]) })) : [];
  const maxGap = gaps.reduce((m, x) => Math.max(m, x.d), 0);

  return (
    <g>
      {/* reference square */}
      <Shape pts={abcd} color={FIG_COLORS[0]} fillOpacity={0.14} />
      <QuadNames pts={abcd} names={NAMES_1} color={FIG_COLORS[0]} />
      <ShapeTitle pts={abcd} text={`Persegi ABCD · s = ${SIDE} cm`} color={FIG_COLORS[0]} />

      {/* comparison shape */}
      <Shape pts={pqrs} color={FIG_COLORS[1]} fillOpacity={ghost ? 0.06 : 0.14} dashed={!!ghost} opacity={ghost ? 0.6 : 1} />
      <QuadNames pts={pqrs} names={NAMES_2} color={FIG_COLORS[1]} />
      <ShapeTitle pts={pqrs} text={titleB} color={FIG_COLORS[1]} />

      {!ghost && <Notation abcd={abcd} pqrs={pqrs} />}
      {!ghost && <QuadMeasures pts={abcd} color={FIG_COLORS[0]} />}
      {!ghost && <QuadMeasures pts={pqrs} color={FIG_COLORS[1]} />}

      {/* drag handles */}
      {!ghost && kasus === 'sisi' && (
        <HingeHandle
          p={pqrs[3]}
          label="Seret engsel"
          onMove={(q) => {
            const a = heading(P, q);
            if (q.y > P.y - 0.5) setHinge(a < 0 ? (a < -90 ? 135 : 45) : a);
          }}
        />
      )}
      {!ghost && kasus === 'sudut' && <HingeHandle p={pqrs[2]} label="Seret ukuran" right onMove={(q) => setRect(q.x - RIGHT_O.x, q.y - RIGHT_O.y)} />}

      {/* overlay attempt */}
      {ghost && (
        <g>
          <DashLine from={fit.from} to={centroid(ghost.pts)} color={SHAPE_COLORS.tool} opacity={0.5} />
          <Shape pts={ghost.pts} color={FIG_COLORS[1]} fillOpacity={0.22} strokeWidth={2.4} />
          {gaps.map(
            (x, i) =>
              x.d > 0.05 && (
                <g key={i}>
                  <DashLine from={x.g} to={x.t} color={SHAPE_COLORS.bad} width={2.2} dash="4 3" opacity={1} />
                  {(() => {
                    const a = map.toPx(x.g.x, x.g.y);
                    return <circle cx={a[0]} cy={a[1]} r={5} fill={SHAPE_COLORS.bad} stroke="#fff" strokeWidth={1.5} />;
                  })()}
                </g>
              ),
          )}
          <Tag
            x={top[0]}
            y={top[1] - 44}
            text={
              done
                ? verdict.report.congruent
                  ? 'Berimpit sempurna ✓'
                  : `Tidak berimpit ✗ · selisih titik ≤ ${fmtLen(maxGap)}`
                : PHASE_LABEL[ghost.phase]
            }
            color={done ? (verdict.report.congruent ? SHAPE_COLORS.ok : SHAPE_COLORS.bad) : SHAPE_COLORS.tool}
          />
        </g>
      )}
    </g>
  );
};
