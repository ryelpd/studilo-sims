import React, { useEffect } from 'react';
import { Stage } from '../canvas/Stage';
import { useNetral } from '../../store/netralStore';
import { setMicroHint } from '../../store/uiStore';
import { PRESETS } from '../../science/netral';
import { TitrasiView } from './netral/TitrasiView';
import { KalorView } from './netral/KalorView';

/* ============================================================================
 * Modul 3 — Lab Netralisasi, Aplikasi Lingkungan & Termokimia (TP 7, TP 8).
 *  3A Titrasi Netralisasi Bertahap & Kurva pH (+ 3 preset kontekstual)
 *  3B Komparator Eksoterm & Endoterm (Sistem vs Lingkungan)
 * ========================================================================== */

export const NetralScene: React.FC = () => {
  const sub = useNetral((s) => s.sub);
  const preset = useNetral((s) => s.preset);
  useEffect(() => {
    if (sub === 'kalor') setMicroHint('netral', 'Lensa Molekul: ion zat terlarut di dalam sistem, molekul air (lingkungan) bergerak makin cepat saat suhu naik dan melambat saat suhu turun');
    else if (preset === 'lab') setMicroHint('netral', 'Lensa Molekul: H⁺ + OH⁻ → H₂O; Na⁺ dan Cl⁻ hanya ion penonton');
    else
      setMicroHint(
        'netral',
        `Lensa Molekul: ${PRESETS[preset].baseIon === 'OH-' ? 'OH⁻ dari antasida mengikat H⁺ menjadi H₂O' : 'CO₃²⁻ mengikat 2 H⁺ menjadi H₂O + CO₂'}; ion ${PRESETS[preset].spectators} penonton`,
      );
  }, [sub, preset]);
  return <Stage world={{ w: 1600, h: 1000 }}>{sub === 'kalor' ? <KalorView /> : <TitrasiView />}</Stage>;
};
