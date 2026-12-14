import React from 'react';
import { P, Pt, add, centroid, compareCorresponding, dir, dist, ease, fmtNum, heading, rigidPose, scale, sub } from '../../../math/geom';
import {
  PRESETS,
  PresetId,
  Tri,
  Vals,
  closingIndex,
  expE,
  expExtent,
  expTriangle,
  projectTrack,
  solutions,
  sweepRange,
  trackRange,
  triangleType,
  uniqueness,
} from '../../../math/syarat';
import { useGeo } from '../../../store/geoStore';
import { dragRef, expOrigin, setFree, tOf, useSyarat, useSyaratAnim, valsOf } from '../../../store/syaratStore';
import { usePlane } from '../../canvas/PlaneCanvas';
import { Tag, textWidth } from '../../canvas/geoParts';
import { SHAPE_COLORS } from '../../canvas/notation';
import { BAD, OK, TARGET, TRACK, derivedElems, lockStyles } from './style';
import { CompassGlyph, GArc, GCircle, GRay, Handle } from './svgBits';
import { TriNotation } from './TriNotation';

/* ============================================================================
 * Modul 2 canvas: reference ABC (left) + experiment DEF (right) with the free
 * point's track (teal), the closing construction (purple), ghost solutions,
 * the Uji Impit overlay and the compass swing.
 * ========================================================================== */

const REF_NAMES: [string, string, string] = ['A', 'B', 'C'];
const EXP_NAMES: [string, string, string] = ['D', 'E', 'F'];

/** Normalised track position (0..1) of a track parameter. */
function trackU(id: PresetId, v: Vals, t: number): number {
  if (PRESETS[id].track === 'circle') return (t + 180) / 360;
  const [lo, hi] = trackRange(id, v);
  return (t - lo) / (hi - lo || 1);
}

/**
 * Track position during the "Sapu" animation: a steady sweep that dwells a
 * moment on every closing position, so the closed triangle is visible.
 */
function sweepU(id: PresetId, v: Vals, p: number): number {
  const sols = solutions(id, v) ?? [];
  const stops = sols.map((x) => trackU(id, v, x)).filter((u) => u > 0 && u < 1).sort((a, b) => a - b);
  const dwell = 0.12;
  let tau = p * (1 + stops.length * dwell);
  let pos = 0;
  for (const u of stops) {
    if (tau <= u - pos) return pos + tau;
    tau -= u - pos;
    pos = u;
    if (tau <= dwell) return u;
    tau -= dwell;
  }
  return Math.min(1, pos + tau);
}

function trackAt(id: PresetId, v: Vals, u: number): number {
  if (PRESETS[id].track === 'circle') return -180 + 360 * u;
  const [lo, hi] = trackRange(id, v);
  return lo + (hi - lo) * u;
}

/** Fallback compass range when the arc meets nothing. */
function compassFallback(id: PresetId): [number, number] {
  if (id === 'ssa') return [-172, -8];
  if (id === 'hl') return [92, 178];
  return [95, 265];
}

const solutionLabel = (id: PresetId, i: number, tri: Tri) => {
  const n = i + 1;
  if (id === 'sss' || id === 'sas') return i === 0 ? 'F₁' : 'F₂ (cerminan)';
  if (id === 'ssa') return `F${n === 1 ? '₁' : '₂'} · ${triangleType(tri)}`;
  return 'satu-satunya posisi';
};

export const SyaratBoard: React.FC = () => {
  const map = usePlane();
  const s = useSyarat((st) => st);
  const anim = useSyaratAnim((a) => a);
  const showLabels = useGeo((g) => g.showLabels);
  const id = s.preset;
  const def = PRESETS[id];
  const v = valsOf(s);
  const ref = s.refs[id];
  const D = expOrigin(s);
  const sols = solutions(id, v);
  const uniq = uniqueness(id, v);
  const styles = lockStyles(id);
  const derived = derivedElems(id);

  const sweep = anim.sweep;
  const impit = anim.impit;
  const freeSweep = sweep && sweep.mode === 'free' && !sweep.done;
  const tStored = tOf(s);
  const sweepPos = freeSweep ? sweepU(id, v, sweep.p) : 1;
  const t = freeSweep ? trackAt(id, v, sweepPos) : tStored;
  const exp = expTriangle(id, v, t, D);
  const closeIdx = closingIndex(id, v, t);
  const closed = closeIdx >= 0;
  const bad = closed || !def.target ? null : def.target;
  const E = add(expE(id, v), D);
  const fi = def.free;

  // ghost solutions
  const solTris: Tri[] = (sols ?? []).map((x) => expTriangle(id, v, x, D));
  const solPts = solTris.map((tr) => tr[fi]);
  const cRange = def.targetShape === 'circle' ? sweepRange(E, solPts, compassFallback(id), 28) : ([0, 0] as [number, number]);
  const compassPhi = sweep && sweep.mode === 'compass' ? cRange[0] + (cRange[1] - cRange[0]) * (sweep.done ? 1 : ease(sweep.p)) : null;
  const revealed = (i: number) => {
    if (!sweep) return false;
    if (sweep.mode === 'free') return sweep.done || trackU(id, v, sols![i]) <= sweepPos + 1e-6;
    const h = heading(E, solPts[i]);
    const f = ((((h - cRange[0]) % 360) + 360) % 360) / (cRange[1] - cRange[0] || 1);
    return compassPhi !== null && f <= (compassPhi - cRange[0]) / (cRange[1] - cRange[0] || 1) + 1e-6;
  };
  const showGhost = (i: number) => s.showGhosts || revealed(i);

  // free point drag with magnetic snap to the closing positions
  const onFree = (p: Pt) => {
    const rel = sub(p, D);
    let tt = projectTrack(id, v, rel, tStored);
    let at: number | null = null;
    const tol = Math.max(0.15, 16 / map.ppu);
    if (sols) {
      const here = expTriangle(id, v, tt)[fi];
      let best = tol;
      sols.forEach((x, i) => {
        const q = expTriangle(id, v, x)[fi];
        const d = dist(q, here);
        if (d <= best) {
          best = d;
          tt = x;
          at = i;
        }
      });
    } else {
      // Sd-Sd-Sd: snap the scale to 0,05 steps, magnet at k = 1
      const k = tt / v.c;
      tt = Math.abs(k - 1) * v.c < tol ? v.c : Math.round(k * 20) / 20 * v.c;
    }
    setFree(tt, at);
  };

  // captions under both shapes
  const extent = expExtent(id, v).map((q) => add(q, D));
  const capY = Math.min(...ref.map((q) => q.y), ...extent.map((q) => q.y));
  const capPy = map.toPx(0, capY)[1] + 50;
  const refCap = [map.toPx((Math.min(...ref.map((q) => q.x)) + Math.max(...ref.map((q) => q.x))) / 2, capY)[0], capPy];
  const expXs = [...exp, D, E].map((q) => q.x);
  const expCap = [map.toPx((Math.min(...expXs) + Math.max(...expXs)) / 2, capY)[0], capPy];

  const status = (() => {
    if (uniq.kind === 'tidak-ada') return { text: 'Tidak ada segitiga yang memenuhi', color: BAD };
    if (id === 'aaa') return { text: `Selalu menutup · k = ${fmtNum(t / v.c, 2)}`, color: SHAPE_COLORS.alt };
    return closed ? { text: '✓ Segitiga menutup', color: OK } : { text: 'Belum menutup — cari posisinya', color: '#d97706' };
  })();

  const freePx = map.toPx(exp[fi].x, exp[fi].y);
  const dimExp = impit ? 0.25 : 1;

  return (
    <g>
      {/* ------------------------------------------------ track of the free point */}
      <g opacity={dimExp}>
        {def.track === 'circle' ? (
          <GCircle c={D} r={v.b} color={TRACK} dash="6 6" width={1.8} opacity={0.55} />
        ) : (
          (() => {
            const [, hi] = trackRange(id, v);
            const end = id === 'asa' ? add(D, scale(dir(v.alpha), hi)) : id === 'hl' ? add(D, P(0, hi)) : add(D, P(hi, 0));
            return <GRay from={D} to={end} color={TRACK} opacity={0.6} width={2} />;
          })()
        )}

        {/* ------------------------------------------------ closing construction */}
        {def.targetShape === 'circle' && (
          <>
            <GArc c={E} r={v.a} a0={cRange[0]} a1={cRange[1]} color={TARGET} dash="2 6" width={1.4} opacity={0.4} />
            {!(sweep && sweep.mode === 'compass') &&
              solPts.map((q, i) => {
                const h = heading(E, q);
                return <GArc key={i} c={E} r={v.a} a0={h - 20} a1={h + 20} color={TARGET} width={2.4} />;
              })}
          </>
        )}
        {def.targetShape === 'ray' &&
          (() => {
            if (id === 'sas') {
              const L = v.b * 1.3;
              return (
                <>
                  <GRay from={D} to={add(D, scale(dir(v.alpha), L))} color={TARGET} />
                  <GRay from={D} to={add(D, scale(dir(-v.alpha), L))} color={TARGET} opacity={0.45} />
                </>
              );
            }
            if (id === 'asa') {
              const L = solPts[0] ? dist(E, solPts[0]) * 1.45 : v.c;
              return <GRay from={E} to={add(E, scale(dir(180 - v.beta), L))} color={TARGET} />;
            }
            // aas: the leg of ∠D that F has to touch
            const L = solPts[0] ? dist(D, solPts[0]) * 1.4 : v.a * 1.5;
            return <GRay from={D} to={add(D, scale(dir(v.alpha), L))} color={TARGET} />;
          })()}

        {/* ------------------------------------------------ ghost solutions */}
        {solTris.map((tr, i) =>
          showGhost(i) ? (
            <g key={i} pointerEvents="none">
              <polygon
                points={tr.map((q) => map.toPx(q.x, q.y).join(',')).join(' ')}
                fill={id === 'ssa' && i === 0 ? SHAPE_COLORS.alt : TRACK}
                fillOpacity={0.05}
                stroke={id === 'ssa' && i === 0 ? SHAPE_COLORS.alt : TRACK}
                strokeWidth={1.6}
                strokeDasharray="5 5"
                opacity={0.75}
              />
              {closeIdx !== i && (() => {
                const [x, y] = map.toPx(tr[fi].x, tr[fi].y);
                // label at the apex for Sd-Sd-S (the free point E is on the base)
                const lp = id === 'aas' ? map.toPx(tr[2].x, tr[2].y) : [x, y];
                const below = tr[fi].y < D.y - 1e-6 || id === 'ssa';
                const color = id === 'ssa' && i === 0 ? SHAPE_COLORS.alt : TRACK;
                return (
                  <>
                    <circle cx={x} cy={y} r={5} fill="#fff" stroke={color} strokeWidth={2} />
                    <Tag x={lp[0]} y={below ? lp[1] + 44 : lp[1] - 30} text={solutionLabel(id, i, tr)} color={color} filled={false} size={11} />
                  </>
                );
              })()}
            </g>
          ) : null,
        )}
        {id === 'aaa' &&
          s.showGhosts &&
          [0.6, 1, 1.5]
            .filter((k) => Math.abs(k - t / v.c) > 0.04)
            .map((k) => {
              const tr = expTriangle(id, v, v.c * k, D);
              const [x, y] = map.toPx(tr[2].x, tr[2].y);
              return (
                <g key={k} pointerEvents="none">
                  <polygon
                    points={tr.map((q) => map.toPx(q.x, q.y).join(',')).join(' ')}
                    fill="none"
                    stroke={k === 1 ? SHAPE_COLORS.ref : TRACK}
                    strokeWidth={1.4}
                    strokeDasharray="5 5"
                    opacity={0.6}
                  />
                  <Tag x={x - 14} y={y - 4} text={`k = ${fmtNum(k)}`} color={k === 1 ? SHAPE_COLORS.ref : TRACK} filled={false} size={10} anchor="end" />
                </g>
              );
            })}
      </g>

      {/* ------------------------------------------------ reference ABC */}
      <TriNotation
        tri={ref}
        names={REF_NAMES}
        color={SHAPE_COLORS.ref}
        locked={def.locked}
        styles={styles}
        derived={derived}
        labels={showLabels}
        dashFree={false}
        labelFree={false}
      />
      {!impit && (
        <>
          <Handle p={ref[def.baseVertex]} color={SHAPE_COLORS.ref} onMove={(p) => dragRef(def.baseVertex, p)} title="Seret untuk mengubah segitiga acuan" />
          <Handle p={ref[def.apexVertex]} color={SHAPE_COLORS.ref} onMove={(p) => dragRef(def.apexVertex, p)} title="Seret untuk mengubah segitiga acuan" />
        </>
      )}

      {/* ------------------------------------------------ experiment DEF */}
      <TriNotation
        tri={exp}
        names={EXP_NAMES}
        color={SHAPE_COLORS.copy}
        locked={def.locked}
        styles={styles}
        bad={bad}
        want={v}
        derived={derived}
        labels={showLabels}
        opacity={dimExp}
      />
      {!impit && (
        <>
          <Handle p={exp[fi]} color={SHAPE_COLORS.copy} size="lg" pulse={!closed && !sweep} onMove={onFree} title={`Titik bebas ${EXP_NAMES[fi]}`} />
          {!closed && !sweep && uniq.kind !== 'tidak-ada' && (
            <Tag x={freePx[0] + 20} y={freePx[1] - 26} text={`seret ${EXP_NAMES[fi]}`} color={SHAPE_COLORS.copy} anchor="start" size={11} />
          )}
        </>
      )}

      {/* ------------------------------------------------ compass swing */}
      {compassPhi !== null && (
        <g pointerEvents="none">
          <GArc c={E} r={v.a} a0={cRange[0]} a1={compassPhi} color={TARGET} width={2.8} />
          {!sweep!.done && <CompassGlyph c={E} tip={add(E, scale(dir(compassPhi), v.a))} color={TARGET} />}
          {solPts.map((q, i) => {
            if (!revealed(i)) return null;
            const [x, y] = map.toPx(q.x, q.y);
            return <circle key={i} cx={x} cy={y} r={8} fill={TARGET} fillOpacity={0.25} stroke={TARGET} strokeWidth={2} />;
          })}
        </g>
      )}

      {/* ------------------------------------------------ captions */}
      {!impit && <Tag x={refCap[0]} y={refCap[1]} text="Segitiga acuan ABC" color={SHAPE_COLORS.ref} size={12} />}
      <Tag x={expCap[0]} y={expCap[1]} text="Segitiga percobaan DEF" color={SHAPE_COLORS.copy} size={12} />
      <Tag x={expCap[0]} y={expCap[1] + 28} text={status.text} color={status.color} filled={false} size={11} />

      {impit && <ImpitLayer src={impit.src} fit={impit.fit} p={impit.p} done={impit.done} ref_={ref} />}
    </g>
  );
};

/* -------------------------------------------------------------- Uji Impit */

const PHASE_TEXT = { geser: 'Geser (translasi)…', putar: 'Putar (rotasi)…', balik: 'Balik (refleksi)…', selesai: '' } as const;

const ImpitLayer: React.FC<{
  src: Tri;
  fit: Parameters<typeof rigidPose>[1];
  p: number;
  done: boolean;
  ref_: Tri;
}> = ({ src, fit, p, done, ref_ }) => {
  const map = usePlane();
  const id = useSyarat((st) => st.preset);
  const def = PRESETS[id];
  const pose = rigidPose(src, fit, p);
  const pts = pose.pts as Tri;
  const report = compareCorresponding(ref_, src);
  const ok = report.congruent && fit.residual < 0.06;
  const c = centroid(pts);
  const cx = map.toPx(c.x, c.y)[0];
  const top = Math.min(...ref_.map((q) => map.toPx(q.x, q.y)[1]), ...pts.map((q) => map.toPx(q.x, q.y)[1]));
  const maxGap = Math.max(...pts.map((q, i) => dist(q, ref_[i])));
  return (
    <g pointerEvents="none">
      <TriNotation
        tri={pts}
        names={done ? (EXP_NAMES.map((n, i) => (dist(pts[i], ref_[i]) < 0.05 ? '' : n)) as [string, string, string]) : EXP_NAMES}
        color={done ? (ok ? OK : BAD) : SHAPE_COLORS.copy}
        locked={def.locked}
        styles={lockStyles(id)}
        labels={false}
        fillOpacity={0.26}
        dashFree={false}
      />
      {!done && <Tag x={cx} y={top - 26} text={PHASE_TEXT[pose.phase]} color={SHAPE_COLORS.copy} />}
      {done && !ok &&
        pts.map((q, i) => {
          if (dist(q, ref_[i]) < 0.05) return null;
          const a = map.toPx(q.x, q.y), b = map.toPx(ref_[i].x, ref_[i].y);
          return (
            <g key={i}>
              <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={BAD} strokeWidth={2} strokeDasharray="3 3" />
              <circle cx={a[0]} cy={a[1]} r={6} fill="none" stroke={BAD} strokeWidth={2} />
            </g>
          );
        })}
      {done &&
        (() => {
          const text = ok
            ? `✓ Berimpit 100%${fit.flip ? ' (setelah dibalik)' : ''}`
            : `✗ Tidak berimpit — titik sudut meleset s.d. ${fmtNum(maxGap)} cm`;
          const half = (textWidth(text, 12) + 16) / 2;
          const x = Math.min(map.freeW - half - 12, Math.max(half + 12, cx));
          return <Tag x={x} y={Math.max(150, top - 30)} text={text} color={ok ? OK : BAD} size={12} />;
        })()}
    </g>
  );
};
