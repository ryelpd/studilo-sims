import React from 'react';
import { Stage } from '../canvas/Stage';
import { MEJA_BG } from '../kit/Meja';
import { BendaDefs } from '../kit/benda';
import { useBanding } from '../../store/bandingStore';
import { WORLD } from './banding/common';
import { KomparatorLab } from './banding/KomparatorLab';
import { GarisLab } from './banding/GarisLab';

/* ============================================================================
 * Modul 4 — Arena Banding & Garis Bilangan 0–100 (Indikator 4).
 * Paper slips taped on the oak lab table; one sub-lab at a time:
 *   4A Komparator Puluhan-dulu-baru-Satuan · 4B Garis Bilangan & Papan Urutkan
 * ========================================================================== */

const CSS = `
@keyframes banding-pop { 0% { transform: scale(.6); opacity: 0 } 60% { transform: scale(1.07); opacity: 1 } 100% { transform: scale(1); opacity: 1 } }
@keyframes banding-fade { from { opacity: 0 } to { opacity: 1 } }
.banding-pop { transform-box: fill-box; transform-origin: center; animation: banding-pop 440ms cubic-bezier(.3,1.4,.5,1) both; }
.banding-fade { animation: banding-fade 500ms ease-out both; }
`;

export const BandingScene: React.FC = () => {
  const lab = useBanding((s) => s.lab);
  return (
    <Stage world={WORLD} bg={MEJA_BG()}>
      <style>{CSS}</style>
      <BendaDefs />
      {lab === 'garis' ? <GarisLab /> : <KomparatorLab />}
    </Stage>
  );
};
