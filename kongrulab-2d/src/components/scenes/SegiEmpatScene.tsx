import React, { useEffect } from 'react';
import { PlaneCanvas } from '../canvas/PlaneCanvas';
import { frameSegiEmpat, stopImpit, useSE } from '../../store/segiEmpatStore';
import { ShakeStyle } from './segiempat/quadParts';
import { SyaratLab } from './segiempat/SyaratLab';
import { BuktiLab } from './segiempat/BuktiLab';

/* ============================================================================
 * Modul 3 — Lab Kekongruenan & Pembuktian Segi Empat.
 *   3A: Eksperimen Syarat Ganda (penyangkal: hanya sisi / hanya sudut)
 *   3B: Interactive Proof Workspace (pencocokan, diagonal, gerak kaku)
 * ========================================================================== */

export const SegiEmpatScene: React.FC = () => {
  const sub = useSE((s) => s.sub);
  useEffect(() => {
    frameSegiEmpat();
    return () => stopImpit();
  }, []);
  return (
    <PlaneCanvas>
      <ShakeStyle />
      {sub === 'syarat' ? <SyaratLab /> : <BuktiLab />}
    </PlaneCanvas>
  );
};
