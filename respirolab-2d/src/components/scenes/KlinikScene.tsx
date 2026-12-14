import React from 'react';
import { Stage } from '../canvas/Stage';
import { useKlinik } from '../../store/klinikStore';
import { GangguanView, WORLD_4A } from './klinik/GangguanView';
import { PaparanView, WORLD_4B } from './klinik/PaparanView';

/* ============================================================================
 * Modul 4 — Klinik Gangguan, Rokok & Polusi Udara.
 * 4A: split-view explorer of 6 disorders · 4B: time-lapse smoke & pollution.
 * ========================================================================== */

export const KlinikScene: React.FC = () => {
  const sub = useKlinik((s) => s.sub);
  return (
    <Stage key={sub} world={sub === '4a' ? WORLD_4A : WORLD_4B}>
      {sub === '4a' ? <GangguanView /> : <PaparanView />}
    </Stage>
  );
};
