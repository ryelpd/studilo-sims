import React, { useEffect } from 'react';
import { Stage, useFrame } from '../canvas/Stage';
import { registerReset, setMicroHint, useUi } from '../../store/uiStore';
import { resetCiri, useCiri, STATIONS } from '../../store/ciriStore';
import { ObservationLab } from './ciri/ObservationLab';
import { EquationLab } from './ciri/EquationLab';
import { tickRun } from './ciri/stations';
import { checkLogs } from './ciri/logs';

/* ============================================================================
 * Modul 1 — Ciri & Persamaan (PRD §3 Modul 1).
 *  1A: four observation stations (gas, endapan, warna, suhu) each with an
 *      "Uji Pembanding Perubahan Fisika" counterexample and the Lensa Molekul.
 *  1B: equation decoder & balancer with the atom-count balance.
 * ========================================================================== */

registerReset('ciri', resetCiri);

const Ticker: React.FC = () => {
  useFrame((dt) => {
    tickRun(dt);
    checkLogs();
  });
  return null;
};

export const CiriScene: React.FC = () => {
  const subLab = useCiri((s) => s.subLab);
  const station = useCiri((s) => s.station);
  const nonce = useUi((s) => s.resetNonce);
  useEffect(() => {
    const st = STATIONS.find((s) => s.id === station)!;
    setMicroHint(
      'ciri',
      subLab === '1A'
        ? `Lensa Molekul — stasiun ${st.no} (${st.label}): ikatan putus & terbentuk (kimia) vs molekul tetap utuh (fisika)`
        : 'Lensa Molekul — label lambang unsur pada setiap atom model molekul',
    );
    return () => setMicroHint('ciri', null);
  }, [subLab, station]);
  return (
    <Stage world={{ w: 1600, h: 1000 }}>
      <Ticker />
      <g key={`${subLab}-${nonce}`}>{subLab === '1A' ? <ObservationLab /> : <EquationLab />}</g>
    </Stage>
  );
};
