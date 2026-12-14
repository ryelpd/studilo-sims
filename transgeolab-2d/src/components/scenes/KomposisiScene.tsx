import React, { useEffect } from 'react';
import { animateBoardView } from '../../store/geoStore';
import { frameSafe, getKomp, useKomp, useKompAnimation } from '../../store/komposisiStore';
import { PlaneCanvas } from '../canvas/PlaneCanvas';
import { framePoints } from './komposisi/common';
import { StudioLayer } from './komposisi/StudioLayer';
import { RobotLayer } from './komposisi/RobotLayer';
import { BatikLayer } from './komposisi/BatikLayer';
import { DenahLayer } from './komposisi/DenahLayer';
import { BiliarLayer } from './komposisi/BiliarLayer';

/* ============================================================================
 * Modul 3 — Studio Komposisi & Masalah Nyata: the composition pipeline and
 * the four real-world scenarios share one Cartesian canvas.
 * ========================================================================== */

export const KomposisiScene: React.FC = () => {
  const scenario = useKomp((s) => s.scenario);
  const frameNonce = useKomp((s) => s.frameNonce);
  useKompAnimation();

  // frame the active scene (on entry, scenario switch and explicit requests)
  useEffect(() => {
    const s = getKomp();
    // ≤ 66 px per unit keeps the printed grid step at 1 (whole-number ticks); shapes with
    // coordinate labels get extra side padding so "B(5, 1)" never runs under the inspector
    const labelled = s.scenario === 'studio' || s.scenario === 'denah';
    animateBoardView(frameSafe(framePoints(s), labelled ? 84 : 48, 66));
  }, [scenario, frameNonce]);

  return (
    <PlaneCanvas>
      {scenario === 'studio' && <StudioLayer />}
      {scenario === 'robot' && <RobotLayer />}
      {scenario === 'batik' && <BatikLayer />}
      {scenario === 'denah' && <DenahLayer />}
      {scenario === 'biliar' && <BiliarLayer />}
    </PlaneCanvas>
  );
};
