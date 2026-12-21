import React from 'react';
import { useCiri } from '../../store/ciriStore';
import { DatarStage } from './ciri/DatarStage';
import { RuangTable } from './ciri/RuangTable';

/* ============================================================================
 * Modul 1 "Inspektor Ciri Bangun Datar & Bangun Ruang" (PRD §3, Indikator 1):
 * 1A is a 2D paper stage, 1B the 3D table with a turntable.
 * ========================================================================== */

export const CiriScene: React.FC = () => {
  const sub = useCiri((s) => s.sub);
  return sub === 'datar' ? <DatarStage /> : <RuangTable />;
};
