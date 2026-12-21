import React from 'react';
import { Stage } from '../canvas/Stage';
import { MEJA_BG } from '../kit/Meja';
import { useBanding } from '../../store/bandingStore';
import { WORLD } from './banding/common';
import { KolomLab } from './banding/KolomLab';
import { GarisLab } from './banding/GarisLab';
import { UrutLab } from './banding/UrutLab';

/* ============================================================================
 * Modul 3 — Komparator Kolom & Garis Bilangan 0–1.000 (Indikator 3).
 * Paper slips taped on the oak lab table; one sub-lab at a time.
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
      {lab === 'kolom' && <KolomLab />}
      {lab === 'garis' && <GarisLab />}
      {lab === 'urut' && <UrutLab />}
    </Stage>
  );
};
