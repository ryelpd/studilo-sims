import React from 'react';
import { Stage } from '../canvas/Stage';
import { useTeoretis } from '../../store/teoretisStore';
import { Komparator } from './teoretis/Komparator';
import { FrekuensiHarapan } from './teoretis/FrekuensiHarapan';

/* ============================================================================
 * Modul 2 — Lab Peluang Teoretis & Frekuensi Harapan (world 1600 × 1000).
 *   2A: Komparator Peluang Teoretis · 2B: Simulator Frekuensi Harapan
 * ========================================================================== */

const WORLD = { w: 1600, h: 1000 };

export const TeoretisScene: React.FC = () => {
  const sub = useTeoretis((s) => s.sub);
  return <Stage world={WORLD}>{sub === '2a' ? <Komparator /> : <FrekuensiHarapan />}</Stage>;
};
