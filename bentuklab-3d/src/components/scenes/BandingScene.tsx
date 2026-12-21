import React from 'react';
import { useBanding } from '../../store/bandingStore';
import { MejaBanding } from './banding/MejaBanding';
import { PapanUji } from './banding/PapanUji';

/* ============================================================================
 * Modul 2 "Meja Banding 2D vs 3D & Papan Uji Gelinding" (PRD §3, Indikator 2).
 * 2A Meja Banding Berdampingan · 2B Papan Uji Sifat Fisik (+ Uji Tumpuk).
 * ========================================================================== */

export const BandingScene: React.FC = () => {
  const lab = useBanding((s) => s.lab);
  return lab === 'meja' ? <MejaBanding /> : <PapanUji />;
};
