import React from 'react';
import { Stage } from '../canvas/Stage';
import { usePc } from '../../store/pencegahanStore';
import { PerisaiView } from './pencegahan/PerisaiView';
import { SkenarioView } from './pencegahan/SkenarioView';

/* ============================================================================
 * Modul 4 — Studio Ketahanan Diri & Simulasi Pencegahan (TP 6).
 * 4A Peta Perisai Diri · 4B Simulator Skenario Situasi Sosial.
 * ========================================================================== */

const WORLD = { w: 1600, h: 1000 };

export const PencegahanScene: React.FC = () => {
  const sub = usePc((s) => s.sub);
  return <Stage world={WORLD}>{sub === 'perisai' ? <PerisaiView /> : <SkenarioView />}</Stage>;
};
