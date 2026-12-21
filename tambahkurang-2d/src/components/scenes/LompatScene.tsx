import React from 'react';
import { Stage } from '../canvas/Stage';
import { MEJA_BG } from '../kit/Meja';
import { WORLD } from '../../math/lompat';
import { useLompat } from '../../store/lompatStore';
import { Pond } from './lompat/Pond';
import { Balance } from './lompat/Balance';

/* ============================================================================
 * Modul 2 — Katak Lompat Maju & Timbangan "=" (PRD §3 Modul 2, Indikator 2).
 * 2A: the stone path 0–10 with the hopping frog (counting on).
 * 2B: the mini "=" balance with two pans (sama banyak).
 * ========================================================================== */

export const LompatScene: React.FC = () => {
  const mode = useLompat((s) => s.mode);
  return (
    <Stage world={WORLD} bg={MEJA_BG()}>
      {mode === 'lompat' ? <Pond /> : <Balance />}
    </Stage>
  );
};
