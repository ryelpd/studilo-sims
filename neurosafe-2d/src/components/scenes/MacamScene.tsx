import React from 'react';
import { Stage } from '../canvas/Stage';
import { useMacam } from '../../store/macamStore';
import { MacamDefs, WORLD } from './macam/common';
import { PetaView } from './macam/PetaView';
import { SortirView } from './macam/SortirView';
import { SarafView } from './macam/SarafView';

/* ============================================================================
 * Modul 2 — Katalog & Klasifikasi Zat Adiktif serta Contohnya (TP 2 & TP 4).
 * Sub-modes: Peta Klasifikasi · Sortir Contoh · Efek pada Saraf.
 * ========================================================================== */

export const MacamScene: React.FC = () => {
  const mode = useMacam((s) => s.mode);
  return (
    <Stage world={WORLD}>
      <MacamDefs />
      {mode === 'peta' && <PetaView />}
      {mode === 'sortir' && <SortirView />}
      {mode === 'saraf' && <SarafView />}
    </Stage>
  );
};
