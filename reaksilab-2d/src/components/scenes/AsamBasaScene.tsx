import React, { useEffect } from 'react';
import { Stage } from '../canvas/Stage';
import { setMicroHint, useUi } from '../../store/uiStore';
import { useAsamBasa } from '../../store/asambasaStore';
import { AsamBasaDefs, WORLD } from './asambasa/common';
import { SkalaView } from './asambasa/SkalaView';
import { IndikatorView } from './asambasa/IndikatorView';
import { TanahView } from './asambasa/TanahView';

/* ============================================================================
 * Modul 2 — Lab Asam–Basa, Skala pH, Indikator & Tanah (TP 4, 5, 6).
 * Sub-labs: 2A Pita Skala pH & Lensa Ion · 2B Stasiun Uji 4 Indikator ·
 * 2C pH Tanah, Organisme & Lingkungan.
 * ========================================================================== */

const HINTS = {
  skala: 'Lensa Ion: rasio ion H⁺ dan OH⁻ — tiap 1 satuan pH = 10× lipat',
  indikator: 'Lensa Molekul tidak dipakai di stasiun indikator — buka 2A untuk Lensa Ion',
  tanah: 'Lensa: mikroba tanah/air dan ion H⁺ / OH⁻ di air tanah',
} as const;

export const AsamBasaScene: React.FC = () => {
  const mode = useAsamBasa((s) => s.mode);
  const nonce = useUi((s) => s.resetNonce);
  useEffect(() => {
    setMicroHint('asambasa', HINTS[mode]);
  }, [mode]);
  return (
    <Stage world={WORLD}>
      <AsamBasaDefs />
      <g key={nonce}>
        {mode === 'skala' && <SkalaView />}
        {mode === 'indikator' && <IndikatorView />}
        {mode === 'tanah' && <TanahView />}
      </g>
    </Stage>
  );
};
