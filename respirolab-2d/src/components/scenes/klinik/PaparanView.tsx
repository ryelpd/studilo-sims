import React, { useRef, useState } from 'react';
import { useFrame } from '../../canvas/Stage';
import { AIR, SMOKING, computePaparan, doseRates, formatTime, sliderToYears } from '../../../math/paparan';
import { getKlinik, setKlinik, useKlinik } from '../../../store/klinikStore';
import { Box, INK, Label, MUTED } from './common';
import { DarahPanel, PaparanAnim, ParuPanel, TrakeaPanel } from './paparanPanels';
import { Dasbor } from './Dasbor';

/* ============================================================================
 * Modul 4B — Simulator Dampak Rokok & Polusi (time-lapse). World 1600 × 1000.
 * ========================================================================== */

export const WORLD_4B = { w: 1600, h: 1000 };

/** seconds for the whole Hari 1 → Tahun 10 time-lapse */
const TIMELAPSE_S = 24;
const MAX_IRRITANT = SMOKING.berat.irritant + AIR.tinggi.irritant;
const MAX_CO = SMOKING.berat.co + AIR.tinggi.co;

export const PaparanView: React.FC = () => {
  const smoking = useKlinik((s) => s.smoking);
  const air = useKlinik((s) => s.air);
  const u = useKlinik((s) => s.u);
  const recoveryOn = useKlinik((s) => s.recoveryOn);
  const stopYearRaw = useKlinik((s) => s.stopYear);
  const years = sliderToYears(u);
  const stopYear = recoveryOn ? stopYearRaw : null;
  const r = computePaparan({ smoking, air, years, stopYear });

  const anim = useRef<PaparanAnim>({ t: 0, ciliaPhase: 0, mucusShift: 0, bloodShift: 0 });
  const live = useRef(r);
  live.current = r;
  const [, force] = useState(0);

  useFrame((dt) => {
    const a = anim.current;
    const cur = live.current;
    const act = cur.cilia_activity_pct / 100;
    a.t += dt;
    a.ciliaPhase += dt * Math.PI * 2 * 1.3 * (0.15 + 0.85 * act);
    a.mucusShift += dt * 46 * act * act;
    a.bloodShift += dt * 60;
    const st = getKlinik();
    if (st.playing) {
      const nu = Math.min(1, st.u + dt / TIMELAPSE_S);
      setKlinik(nu >= 1 ? { u: 1, playing: false } : { u: nu });
    }
    force((n) => (n + 1) % 1e6);
  });

  const rates = doseRates(smoking, air);
  const smokeNow = r.exposed ? rates.irritant / MAX_IRRITANT : 0;
  const coNow = r.exposed ? rates.co / MAX_CO : 0;
  const props = { r, anim: anim.current, smokeNow, coNow, smoker: smoking !== 'bebas' };

  const panelY = 78;
  const panelH = 470;
  const pw = 500;
  const boxes: Box[] = [25, 550, 1075].map((x) => ({ x, y: panelY, w: pw, h: panelH }));
  const stopped = stopYear !== null && years >= stopYear;
  const scenario = `${SMOKING[smoking].label} · ${AIR[air].label.split(' (')[0]} (AQI ${AIR[air].aqi})`;

  return (
    <g>
      {/* header */}
      <Label x={25} y={38} text={formatTime(years)} color={INK} filled size={24} anchor="start" />
      <text x={200} y={46} fontSize={21} fontWeight={700} fill={MUTED}>
        {scenario}
      </text>
      {stopped ? (
        <Label x={1575} y={38} text={`Berhenti terpapar sejak ${formatTime(stopYear!)}`} color="#15803d" filled size={19} anchor="end" />
      ) : r.exposed ? (
        <Label x={1575} y={38} text="Masih terpapar" color="#dc2626" filled size={19} anchor="end" />
      ) : (
        <Label x={1575} y={38} text="Udara bersih, tanpa asap" color="#15803d" filled size={19} anchor="end" />
      )}

      <TrakeaPanel box={boxes[0]} {...props} />
      <ParuPanel box={boxes[1]} {...props} />
      <DarahPanel box={boxes[2]} {...props} />
      <Dasbor box={{ x: 25, y: 566, w: 1550, h: 414 }} smoking={smoking} air={air} years={years} stopYear={stopYear} r={r} />
    </g>
  );
};
