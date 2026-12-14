import React, { useMemo } from 'react';
import { analyzeSystem, eqText, satisfies } from '../../math/spldv';
import { formatNum, toNumber } from '../../math/fraction';
import { setLinear, useLinear } from '../../store/linearStore';
import { PlaneCanvas, usePlane } from '../canvas/PlaneCanvas';
import { COLORS, PlaneLine, ProbeHandle, SolutionDot } from '../canvas/planeParts';

/** Modul 1 — two live lines, the detected case and the draggable test point. */
export const KonstruktorScene: React.FC = () => (
  <PlaneCanvas>
    <KonstruktorContent />
  </PlaneCanvas>
);

const KonstruktorContent: React.FC = () => {
  const system = useLinear((s) => s.system);
  const probe = useLinear((s) => s.probe);
  const showProbe = useLinear((s) => s.showProbe);
  const snapProbe = useLinear((s) => s.snapProbe);
  const showLabels = useLinear((s) => s.showLabels);
  const map = usePlane();
  const analysis = useMemo(() => analyzeSystem(system), [system]);

  const ok1 = satisfies(system.eq1, probe.x, probe.y);
  const ok2 = satisfies(system.eq2, probe.x, probe.y);
  const probeColor = ok1 && ok2 ? COLORS.solution : ok1 || ok2 ? '#d97706' : COLORS.probe;
  const coincident = analysis.type === 'infinite';
  const onSolution = ok1 && ok2 && analysis.type === 'unique';

  return (
    <g>
      <PlaneLine eq={system.eq1} color={COLORS.eq1} label={showLabels ? `(1) ${eqText(system.eq1)}` : undefined} labelAt={0.82} width={coincident ? 7 : 3.5} />
      <PlaneLine
        eq={system.eq2}
        color={COLORS.eq2}
        label={showLabels ? `(2) ${eqText(system.eq2)}` : undefined}
        labelAt={coincident ? 0.3 : 0.18}
        dashed={coincident}
      />
      {analysis.solution && (
        <SolutionDot
          x={toNumber(analysis.solution.x)}
          y={toNumber(analysis.solution.y)}
          label={showLabels ? `(${formatNum(toNumber(analysis.solution.x), 3)}, ${formatNum(toNumber(analysis.solution.y), 3)})` : undefined}
        />
      )}
      {showProbe && (
        <ProbeHandle
          x={probe.x}
          y={probe.y}
          color={probeColor}
          snap={snapProbe ? map.step / 2 : 0}
          label={showLabels && !onSolution ? `(${formatNum(probe.x, 3)}, ${formatNum(probe.y, 3)})` : undefined}
          onChange={(x, y) => setLinear({ probe: { x, y } })}
        />
      )}
    </g>
  );
};
