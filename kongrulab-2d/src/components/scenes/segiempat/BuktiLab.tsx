import React, { useMemo, useRef } from 'react';
import { Pt, centroid, fmtDeg, interiorAngles, lerp, sideLengths } from '../../../math/geom';
import { DIAG_TRIS, NAMES_1, NAMES_2, diagonalCheck, equalityMarks, scenarioById, sideImage, sideName } from '../../../math/segiEmpat';
import type { RigidPoseState } from '../../../math/segiEmpat';
import { endMovePose, getSE, movePose, setSE, useSE } from '../../../store/segiEmpatStore';
import { usePlane } from '../../canvas/PlaneCanvas';
import { Arrow, Tag } from '../../canvas/geoParts';
import { AngleMark, PAIR_COLORS, SHAPE_COLORS, Shape, SideTicks } from '../../canvas/notation';
import {
  FIG_COLORS,
  HitAngle,
  HitSide,
  HitVertex,
  QuadMeasures,
  QuadNames,
  SELECT_COLOR,
  SideStroke,
  VertexRing,
  WedgeFill,
  useOutside,
  usePlaneDrag,
} from './quadParts';
import { PHASE_LABEL, deriveMatch, rigidState, tapElement } from './logic';

/* ============================================================================
 * Sub-Lab 3B — Interactive Proof Workspace (ABCD vs PQRS) with three tools:
 * element matcher, diagonal split proof, rigid transform check.
 * ========================================================================== */

const FIGS = [NAMES_1, NAMES_2] as const;

/* ------------------------------------------------------------ 1. matcher */

const MatcherLayer: React.FC = () => {
  const scenarioId = useSE((s) => s.scenario);
  const log = useSE((s) => s.progress[s.scenario].log);
  const sel = useSE((s) => s.sel);
  const flash = useSE((s) => s.flash);
  const sc = scenarioById(scenarioId);
  const m = useMemo(() => deriveMatch(log, sc), [log, sc]);
  const figs = [sc.abcd, sc.pqrs];
  const sideMarks = useMemo(() => equalityMarks(sideLengths(sc.abcd), 0.05), [sc]);
  const angMarks = useMemo(() => equalityMarks(interiorAngles(sc.abcd), 0.5), [sc]);
  const vertexPhase = m.nVert < 4;

  // which PQRS element is paired with ABCD element i
  const pairOf = (kind: 'titik' | 'sisi' | 'sudut', i: number) => {
    if (kind === 'titik') return m.chosen[i];
    if (!m.corr) return null;
    return kind === 'sisi' ? sideImage(m.corr, i) : m.corr[i];
  };

  const shake = flash?.tone === 'bad' ? flash.shake : undefined;

  return (
    <g>
      {/* matched sides: colour + equal ticks */}
      {m.sides.map((ok, i) => {
        if (!ok) return null;
        const j = pairOf('sisi', i)!;
        const c = PAIR_COLORS[i];
        return (
          <g key={`ms${i}`}>
            <SideStroke p={sc.abcd[i]} q={sc.abcd[(i + 1) % 4]} color={c} width={4.5} />
            <SideStroke p={sc.pqrs[j]} q={sc.pqrs[(j + 1) % 4]} color={c} width={4.5} />
            <SideTicks p={sc.abcd[i]} q={sc.abcd[(i + 1) % 4]} count={sideMarks[i]} color={c} />
            <SideTicks p={sc.pqrs[j]} q={sc.pqrs[(j + 1) % 4]} count={sideMarks[i]} color={c} />
          </g>
        );
      })}
      {/* matched angles: coloured arcs */}
      {m.angles.map((ok, i) => {
        if (!ok) return null;
        const j = pairOf('sudut', i)!;
        const c = PAIR_COLORS[i];
        return (
          <g key={`ma${i}`}>
            <AngleMark a={sc.abcd[(i + 3) % 4]} v={sc.abcd[i]} c={sc.abcd[(i + 1) % 4]} count={angMarks[i]} color={c} radius={24} />
            <AngleMark a={sc.pqrs[(j + 3) % 4]} v={sc.pqrs[j]} c={sc.pqrs[(j + 1) % 4]} count={angMarks[i]} color={c} radius={24} />
          </g>
        );
      })}
      {/* matched vertices */}
      {m.chosen.map((j, i) =>
        j === null ? null : (
          <g key={`mv${i}`}>
            <VertexRing p={sc.abcd[i]} color={PAIR_COLORS[i]} r={9} />
            <VertexRing p={sc.pqrs[j]} color={PAIR_COLORS[i]} r={9} />
          </g>
        ),
      )}

      {/* current selection */}
      {sel && sel.kind === 'titik' && <VertexRing p={figs[sel.fig][sel.idx]} color={SELECT_COLOR} r={14} fill className="se-pulse" />}
      {sel && sel.kind === 'sisi' && (
        <SideStroke p={figs[sel.fig][sel.idx]} q={figs[sel.fig][(sel.idx + 1) % 4]} color={SELECT_COLOR} width={8} className="se-pulse" />
      )}
      {sel && sel.kind === 'sudut' && <WedgeFill pts={figs[sel.fig]} i={sel.idx} color={SELECT_COLOR} className="se-pulse" />}

      {/* wrong pick: shake + red mark */}
      {shake && (
        <g key={flash!.nonce} className="se-shake">
          {shake.kind === 'titik' && <VertexRing p={figs[shake.fig][shake.idx]} color={SHAPE_COLORS.bad} r={14} fill />}
          {shake.kind === 'sisi' && (
            <SideStroke p={figs[shake.fig][shake.idx]} q={figs[shake.fig][(shake.idx + 1) % 4]} color={SHAPE_COLORS.bad} width={7} />
          )}
          {shake.kind === 'sudut' && <WedgeFill pts={figs[shake.fig]} i={shake.idx} color={SHAPE_COLORS.bad} />}
          <WrongTag pts={figs[shake.fig]} kind={shake.kind} idx={shake.idx} />
        </g>
      )}

      {/* tap targets */}
      {([0, 1] as const).map((f) => (
        <g key={`hit${f}`}>
          {vertexPhase
            ? figs[f].map((p, i) => (
                <HitVertex key={i} p={p} title={`Titik ${FIGS[f][i]}`} onTap={() => tapElement(f, 'titik', i)} />
              ))
            : figs[f].map((p, i) => (
                <g key={i}>
                  <HitAngle pts={figs[f]} i={i} title={`Sudut ${FIGS[f][i]}`} onTap={() => tapElement(f, 'sudut', i)} />
                  <HitSide p={p} q={figs[f][(i + 1) % 4]} title={`Sisi ${sideName(FIGS[f], i)}`} onTap={() => tapElement(f, 'sisi', i)} />
                </g>
              ))}
        </g>
      ))}
    </g>
  );
};

const WrongTag: React.FC<{ pts: Pt[]; kind: string; idx: number }> = ({ pts, kind, idx }) => {
  const c = centroid(pts);
  const p = kind === 'sisi' ? lerp(pts[idx], pts[(idx + 1) % 4], 0.5) : pts[idx];
  const [x, y] = useOutside(p, c, kind === 'titik' ? 30 : 26);
  return <Tag x={x} y={y - 34} text="✗ bukan pasangannya" color={SHAPE_COLORS.bad} size={11} />;
};

/* ------------------------------------------------------- 2. diagonal split */

const DiagonalLayer: React.FC = () => {
  const map = usePlane();
  const scenarioId = useSE((s) => s.scenario);
  const diag = useSE((s) => s.progress[s.scenario].diag);
  const diagT = useSE((s) => s.diagT);
  const activePair = useSE((s) => s.activePair);
  const sc = scenarioById(scenarioId);
  const figs = [sc.abcd, sc.pqrs];
  const drawn = diagT >= 1;

  const c0 = diag[0] ? diagonalCheck(sc.abcd, 0, diag[0], false) : null;
  const pair0 = !!c0?.ok;
  const checks = [c0, diag[1] ? diagonalCheck(sc.abcd, 1, diag[1], pair0) : null];
  const active = checks[activePair];
  const col = PAIR_COLORS[activePair];

  return (
    <g>
      {/* triangle halves */}
      {drawn &&
        figs.map((pts, f) =>
          DIAG_TRIS.map((t, k) => (
            <polygon
              key={`${f}${k}`}
              points={t.map((i) => map.toPx(pts[i].x, pts[i].y).join(',')).join(' ')}
              fill={PAIR_COLORS[k]}
              fillOpacity={k === activePair ? 0.2 : 0.07}
              stroke="none"
              pointerEvents="none"
            />
          )),
        )}
      {/* diagonals AC and PR */}
      {figs.map((pts, f) => {
        const a = map.toPx(pts[0].x, pts[0].y);
        const e = lerp(pts[0], pts[2], diagT);
        const b = map.toPx(e.x, e.y);
        return diagT > 0 ? (
          <line key={`d${f}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={SHAPE_COLORS.tool} strokeWidth={2.6} strokeDasharray="9 5" pointerEvents="none" />
        ) : null;
      })}
      {/* triangle numbers */}
      {drawn &&
        figs.map((pts, f) =>
          DIAG_TRIS.map((t, k) => {
            const c = centroid(t.map((i) => pts[i]));
            const [x, y] = map.toPx(c.x, c.y);
            const name = t.map((i) => FIGS[f][i]).join('');
            return (
              <g key={`n${f}${k}`} style={{ cursor: 'pointer' }} onPointerDown={(e) => e.stopPropagation()} onClick={() => setSE({ activePair: k as 0 | 1 })}>
                <Tag x={x} y={y} text={`Δ${name}`} color={PAIR_COLORS[k]} filled={k === activePair} size={11} />
              </g>
            );
          }),
        )}
      {/* justification of the active pair */}
      {drawn &&
        active &&
        figs.map((pts, f) =>
          active.lines.map((l, k) => {
            const missing = !active.ok && !l.given;
            const tone = missing ? '#64748b' : col;
            if (l.element.kind === 'side') {
              const { i, j } = l.element;
              return (
                <g key={`j${f}${k}`}>
                  <SideStroke p={pts[i]} q={pts[j]} color={tone} width={5} opacity={0.85} dashed={missing} />
                  <SideTicks p={pts[i]} q={pts[j]} count={k + 1} color={tone} />
                </g>
              );
            }
            const { at, from, to } = l.element;
            return <AngleMark key={`j${f}${k}`} a={pts[from]} v={pts[at]} c={pts[to]} count={k + 1} color={tone} radius={30} />;
          }),
        )}
    </g>
  );
};

/* ------------------------------------------------------- 3. rigid motion */

const RigidLayer: React.FC = () => {
  const map = usePlane();
  const scenarioId = useSE((s) => s.scenario);
  const pose = useSE((s) => s.pose);
  const animT = useSE((s) => s.animT);
  const snapped = useSE((s) => s.snapped);
  const sc = scenarioById(scenarioId);
  const st = useMemo(() => rigidState({ scenario: scenarioId, pose, animT, snapped }), [scenarioId, pose, animT, snapped]);
  const base = useRef<RigidPoseState>(pose);
  const { handlers, active } = usePlaneDrag(
    (_, d) => movePose(d.x, d.y, base.current),
    () => endMovePose(),
  );
  const onDown = (e: React.PointerEvent) => {
    base.current = getSE().pose;
    setSE({ animT: 0, playing: false });
    handlers.onPointerDown(e);
  };
  const moving = animT > 0 && animT < 1;
  const px = st.pts.map((p) => map.toPx(p.x, p.y));
  const top = Math.min(...px.map((p) => p[1]));
  const cx = px.reduce((s, p) => s + p[0], 0) / 4;
  const label =
    st.coincide && st.land
      ? `Berimpit sempurna ✓ (${st.land.map((k, i) => `${NAMES_2[i]}→${NAMES_1[k]}`).join(', ')})`
      : st.phase
        ? `${PHASE_LABEL[st.phase]}${st.phase === 'putar' ? ` ${fmtDeg(Math.abs(st.fit.angle))}` : ''}`
        : 'Seret PQRS · Putar 15° · Balik';
  const tone = st.coincide ? SHAPE_COLORS.ok : SHAPE_COLORS.tool;
  const posed = pose.dx !== 0 || pose.dy !== 0 || pose.rot !== 0 || pose.flip;

  return (
    <g>
      {/* where PQRS started */}
      {(posed || animT > 0) && <Shape pts={sc.pqrs} color={FIG_COLORS[1]} fillOpacity={0} dashed opacity={0.35} dots={false} strokeWidth={1.6} />}
      {st.phase === 'geser' && <Arrow from={st.fit.from} to={st.fit.to} color={SHAPE_COLORS.tool} dashed opacity={0.7} />}
      <Shape pts={st.pts} color={FIG_COLORS[1]} fillOpacity={0.2} />
      <QuadNames pts={st.pts} names={st.coincide && st.land ? st.land.map((k, i) => `${NAMES_2[i]}=${NAMES_1[k]}`) : NAMES_2} color={FIG_COLORS[1]} />
      {!moving && <QuadMeasures pts={st.pts} color={FIG_COLORS[1]} angles={false} />}
      {/* body drag */}
      {!moving && (
        <polygon
          points={px.map((p) => p.join(',')).join(' ')}
          fill="transparent"
          style={{ cursor: active ? 'grabbing' : 'grab', touchAction: 'none' }}
          onPointerDown={onDown}
          onPointerMove={handlers.onPointerMove}
          onPointerUp={handlers.onPointerUp}
        >
          <title>Seret PQRS (translasi)</title>
        </polygon>
      )}
      <Tag x={cx} y={top - 46} text={label} color={tone} size={12} />
    </g>
  );
};

/* ------------------------------------------------------------------ scene */

export const BuktiLab: React.FC = () => {
  const scenarioId = useSE((s) => s.scenario);
  const tool = useSE((s) => s.tool);
  const pose = useSE((s) => s.pose);
  const animT = useSE((s) => s.animT);
  const snapped = useSE((s) => s.snapped);
  const sc = scenarioById(scenarioId);
  const rigid = tool === 'gerak';
  // when PQRS lies exactly on ABCD only the combined names "P=A" are drawn
  const covered = rigid && (animT >= 1 || snapped) && rigidState({ scenario: scenarioId, pose, animT, snapped }).coincide;
  return (
    <g>
      <Shape pts={sc.abcd} color={FIG_COLORS[0]} fillOpacity={0.12} />
      {!covered && <QuadNames pts={sc.abcd} names={NAMES_1} color={FIG_COLORS[0]} />}
      <QuadMeasures pts={sc.abcd} color={FIG_COLORS[0]} angles={tool !== 'diagonal'} />
      {!rigid && (
        <>
          <Shape pts={sc.pqrs} color={FIG_COLORS[1]} fillOpacity={0.12} />
          <QuadNames pts={sc.pqrs} names={NAMES_2} color={FIG_COLORS[1]} />
          <QuadMeasures pts={sc.pqrs} color={FIG_COLORS[1]} angles={tool !== 'diagonal'} />
        </>
      )}
      {tool === 'cocok' && <MatcherLayer />}
      {tool === 'diagonal' && <DiagonalLayer />}
      {rigid && <RigidLayer />}
    </g>
  );
};
