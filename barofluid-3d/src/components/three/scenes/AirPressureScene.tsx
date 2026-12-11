import React from 'react';
import { useBaro } from '../../../store/baroStore';
import { BoyleLab } from './airPressureBoyle';
import { AltitudeView } from './airPressureAltitude';
import { BreezeView } from './airPressureBreeze';
import { BalloonView } from './airPressureBalloon';
import { BubbleView } from './airPressureBubble';

/* ============================================================================
 * Modul 4 — Tekanan udara.
 *  4A Boyle  (udaraSub 'boyle'):    piston cylinder | syringe | bicycle pump (boyleApp)
 *  4B Atmosfer (udaraSub 'atmosfer'): altitude | sea-land breeze | hot-air balloon | bubbles (atmosView)
 * Pieces live in airPressure*.tsx next to this file.
 * ========================================================================== */

const AtmosphereLab: React.FC = () => {
  const view = useBaro((s) => s.atmosView);
  return (
    <group>
      {view === 'ketinggian' && <AltitudeView />}
      {view === 'angin' && <BreezeView />}
      {view === 'balon' && <BalloonView />}
      {view === 'gelembung' && <BubbleView />}
    </group>
  );
};

export const AirPressureScene: React.FC = () => {
  const sub = useBaro((s) => s.udaraSub);
  return <group>{sub === 'boyle' ? <BoyleLab /> : <AtmosphereLab />}</group>;
};
