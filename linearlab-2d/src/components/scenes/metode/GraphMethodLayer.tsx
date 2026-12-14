import React, { useEffect, useMemo } from 'react';
import { eqText } from '../../../math/spldv';
import { FracPoint, pointLabel } from '../../../math/methodSteps';
import { useLinear } from '../../../store/linearStore';
import { useMethod } from '../../../store/methodStore';
import { COLORS, PlanePin, PlaneSegment, SolutionDot } from '../../canvas/planeParts';
import { MagnifierLens } from './MagnifierLens';
import { frameGraph, graphFramePoints, lensOn, toXY, useGraphWork } from './metodeLogic';

/* ============================================================================
 * 2A — Graph method on the Cartesian canvas: the student's own points, the
 * lines through them and the draggable magnifier lens.
 * ========================================================================== */

const EQ_COLORS = [COLORS.eq1, COLORS.eq2];

export const GraphMethodLayer: React.FC = () => {
  const system = useMethod((s) => s.system);
  const showLens = useMethod((s) => s.showLens);
  const lens = useMethod((s) => s.lens);
  const showLabels = useLinear((s) => s.showLabels);
  const resetNonce = useLinear((s) => s.resetNonce);
  const plane = useLinear((s) => s.plane);
  const work = useGraphWork();

  // auto-frame whenever the plotted points change (debounced while typing)
  const pts = useMemo(() => graphFramePoints(system, work), [system, work]);
  const key = pts.map(([x, y]) => `${x.toPrecision(6)},${y.toPrecision(6)}`).join(';');
  useEffect(() => {
    const t = setTimeout(() => frameGraph(pts), 450);
    return () => clearTimeout(t);
  }, [key, resetNonce, plane.freeW, plane.h]);

  const locked = lensOn(lens, work.inter);

  return (
    <g>
      {work.eqs.map((q, i) => {
        const [p, r] = q.points;
        if (!p || !r) return null;
        const same = toXY(p)[0] === toXY(r)[0] && toXY(p)[1] === toXY(r)[1];
        if (same) return null;
        const eq = i === 0 ? system.eq1 : system.eq2;
        return (
          <PlaneSegment
            key={`l${i}`}
            from={toXY(p)}
            to={toXY(r)}
            extend
            color={EQ_COLORS[i]}
            dashed={!q.correct || (work.inter === 'same' && i === 1)}
            label={showLabels ? `(${i + 1}) ${eqText(eq)}${q.correct ? '' : ' ?'}` : undefined}
            labelAt={i === 0 ? 0.82 : 0.2}
          />
        );
      })}
      {work.eqs.map((q, i) =>
        q.points.map((p, j) => {
          if (!p) return null;
          const ok = q.checks[j].status === 'exact' || q.checks[j].status === 'approx';
          const [x, y] = toXY(p);
          return (
            <PlanePin
              key={`p${i}${j}`}
              x={x}
              y={y}
              color={ok ? EQ_COLORS[i] : COLORS.probe}
              label={showLabels ? pointLabel(p) : undefined}
              side={q.specs?.[j].fixed === 'y' ? 'down' : 'right'}
            />
          );
        }),
      )}
      {locked && work.inter && work.inter !== 'same' && (
        <SolutionDot x={toXY(work.inter)[0]} y={toXY(work.inter)[1]} label={showLabels ? pointLabel(work.inter as FracPoint) : undefined} />
      )}
      {showLens && <MagnifierLens work={work} />}
    </g>
  );
};
