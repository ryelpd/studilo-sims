import React from 'react';
import { toNumber } from '../../../math/fraction';
import { eqText, intercepts } from '../../../math/spldv';
import type { MasalahDerived } from '../../../store/modelStore';
import { usePlane } from '../../canvas/PlaneCanvas';
import { COLORS, PlaneLine, PlanePin, SolutionDot } from '../../canvas/planeParts';
import { fracStr, graphEquations, pointText } from './artModel';

/* ============================================================================
 * Graph view of Modul 3: the student's own two equations as lines, the
 * intersection and (for count / price / age stories) the "sensible" quadrant.
 * With the Grafik method the drawing follows the revealed worked steps.
 * ========================================================================== */

const SensibleQuadrant: React.FC = () => {
  const map = usePlane();
  const [ox, oy] = map.toPx(0, 0);
  const x0 = Math.max(0, ox);
  const y1 = Math.min(map.h, oy);
  if (x0 >= map.freeW || y1 <= 0) return null;
  const lx = Math.min(Math.max(x0 + 14, 16), map.freeW - 250);
  const ly = Math.min(Math.max(y1 - 16, 140), map.h - 110);
  return (
    <g pointerEvents="none">
      <rect x={x0} y={0} width={map.freeW - x0} height={y1} fill={COLORS.solution} opacity={0.055} />
      <text x={lx} y={ly} fontSize={13} fontWeight={700} fill="#15803d" stroke="#f8fafc" strokeWidth={4} paintOrder="stroke">
        daerah masuk akal: x ≥ 0 dan y ≥ 0
      </text>
    </g>
  );
};

export const MasalahGraph: React.FC<{ d: MasalahDerived }> = ({ d }) => {
  const eqs = graphEquations(d);
  const grafik = d.step === 3 && d.progress.method === 'grafik';
  const rev = d.progress.revealed;
  const sol = d.analysis?.type === 'unique' ? d.analysis.solution : null;
  const coincident = d.analysis?.type === 'infinite';
  const kinds = d.model.unknowns.map((q) => q.kind);
  const sensible = kinds.every((k) => k !== 'number');
  const linesOn = !grafik || rev >= 3;
  const showDot = !!sol && !!eqs[0] && !!eqs[1] && (grafik ? rev >= 4 : true);
  const dotLabel = sol && (d.solved || (grafik && rev >= 4)) ? pointText(sol.x, sol.y) : undefined;

  const pins = (i: 0 | 1) => {
    const e = eqs[i];
    if (!e || !grafik || rev < i + 1) return null;
    const it = intercepts(e);
    const color = i === 0 ? COLORS.eq1 : COLORS.eq2;
    return (
      <g>
        {it.x && <PlanePin x={toNumber(it.x)} y={0} color={color} label={`(${fracStr(it.x)}, 0)`} side="down" />}
        {it.y && <PlanePin x={0} y={toNumber(it.y)} color={color} label={`(0, ${fracStr(it.y)})`} side="right" />}
      </g>
    );
  };

  return (
    <g>
      {sensible && <SensibleQuadrant />}
      {eqs[0] && <PlaneLine eq={eqs[0]} color={COLORS.eq1} label={linesOn ? `(1) ${eqText(eqs[0])}` : undefined} labelAt={0.8} width={coincident ? 7 : 3.5} opacity={linesOn ? 1 : 0.18} />}
      {eqs[1] && (
        <PlaneLine eq={eqs[1]} color={COLORS.eq2} label={linesOn ? `(2) ${eqText(eqs[1])}` : undefined} labelAt={coincident ? 0.3 : 0.2} dashed={coincident} opacity={linesOn ? 1 : 0.18} />
      )}
      {pins(0)}
      {pins(1)}
      {showDot && sol && <SolutionDot x={toNumber(sol.x)} y={toNumber(sol.y)} label={dotLabel} />}
    </g>
  );
};
