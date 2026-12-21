import React from 'react';
import { Stage } from '../canvas/Stage';
import { MEJA_BG } from '../kit/Meja';
import { usePapan } from '../../store/papanStore';
import { IkatLab } from './papan/IkatLab';
import { PapanLab, WORLD_PAPAN } from './papan/PapanLab';
import { WORLD_IKAT } from './papan/layout';

/* ============================================================================
 * Modul 1 — Papan 100 & Meja Ikat Sepuluh (PRD §3):
 *   1A Meja Ikat Sepuluh  count loose objects, tie every 10 into a bundle;
 *   1B Papan 100          the 10 × 10 hundred chart: neighbours, skip
 *                         counting (+1 +2 +5 +10, Loncat) and Peek Mode.
 * ========================================================================== */

export const PapanScene: React.FC = () => {
  const sub = usePapan((s) => s.sub);
  return (
    <Stage world={sub === 'ikat' ? WORLD_IKAT : WORLD_PAPAN} bg={MEJA_BG()}>
      {sub === 'ikat' ? <IkatLab /> : <PapanLab />}
    </Stage>
  );
};
