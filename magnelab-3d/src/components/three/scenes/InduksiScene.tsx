import React, { useEffect } from 'react';
import { SceneCamera, type CameraGoal } from '../Viewport';
import { LabBench, BENCH_TOP } from '../kit/Props';
import { syncOverlaySupport, useInduksi } from '../../../store/induksiStore';
import { FaradayLab } from './induksi/FaradayLab';
import { GeneratorLab } from './induksi/GeneratorLab';

/* ============================================================================
 * Modul 3 — Lab Induksi Elektromagnetik, Dinamo & Generator (TP 8 & TP 9)
 *  3A Percobaan Faraday: magnet on a rail through a coil + galvanometer.
 *  3B Mesin Induksi: bicycle dynamo / AC generator / DC generator (cutaway)
 *     wired to a lamp and a live oscilloscope.
 * ========================================================================== */

const Y0 = BENCH_TOP;
const CAM: Record<string, CameraGoal> = {
  '3a': { target: [-0.35, Y0 + 0.6, 0.0], dir: [0.06, 0.36, 1], fit: [6.6, 2.4], minDistance: 2, maxDistance: 30 },
  dinamo: { target: [0.6, Y0 + 1.3, 0], dir: [0.08, 0.3, 1], fit: [7.0, 3.3], minDistance: 2, maxDistance: 30 },
  ac: { target: [0.65, Y0 + 1.05, 0], dir: [0.1, 0.3, 1], fit: [7.0, 2.6], minDistance: 2, maxDistance: 30 },
  dc: { target: [0.65, Y0 + 1.05, 0], dir: [0.1, 0.3, 1], fit: [7.0, 2.6], minDistance: 2, maxDistance: 30 },
};

export const InduksiScene: React.FC = () => {
  const sub = useInduksi((s) => s.sub);
  const machine = useInduksi((s) => s.machine);
  useEffect(() => syncOverlaySupport(sub, machine), [sub, machine]);
  const goal = sub === '3a' ? CAM['3a'] : CAM[machine];
  return (
    <>
      <SceneCamera {...goal} />
      <LabBench />
      {sub === '3a' ? <FaradayLab /> : <GeneratorLab />}
    </>
  );
};
