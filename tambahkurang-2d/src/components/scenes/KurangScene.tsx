import React from 'react';
import { Stage } from '../canvas/Stage';
import { MEJA_BG } from '../kit/Meja';
import { useKurang } from '../../store/kurangStore';
import { AmbilLab } from './kurang/AmbilLab';
import { KatakLab } from './kurang/KatakLab';
import { BandingLab } from './kurang/BandingLab';

/* ============================================================================
 * Modul 3 "Keranjang Ambil, Lompat Mundur & Selisih" (PRD §3): three
 * sub-labs on the oak table, 1600 wide in world units.
 * ========================================================================== */

/** each sub-lab is fitted as large as it can be (1024 × 768 is height-limited) */
const WORLD = { ambil: { w: 1600, h: 940 }, katak: { w: 1600, h: 900 }, banding: { w: 1600, h: 880 } } as const;

export const KurangScene: React.FC = () => {
  const lab = useKurang((s) => s.lab);
  return (
    <Stage world={WORLD[lab]} bg={MEJA_BG()}>
      {lab === 'ambil' && <AmbilLab />}
      {lab === 'katak' && <KatakLab />}
      {lab === 'banding' && <BandingLab />}
    </Stage>
  );
};
