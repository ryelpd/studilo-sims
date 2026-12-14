import React, { useRef, useState } from 'react';
import { Stage, useFrame } from '../canvas/Stage';
import { Callout, Pill } from '../canvas/parts';
import { useUi } from '../../store/uiStore';
import { campuranStore, cfgOf, getCampuran, getSim, isStirring, setSim, useCampuran } from '../../store/campuranStore';
import { PROPS, TYNDALL_LABEL, classify, profile, step, tyndall, type MatId } from '../../math/campuran';
import { KIND_COLOR } from '../../theme';
import { BEAKER, LENS, WORLD } from './campuran/layout';
import { Beaker, BeakerDefs, yOfFrac } from './campuran/Beaker';
import { LaserPointer, MediumJug, Pour, Shelf, TimerArt } from './campuran/Bench';
import { LensCanvas, LensFrame } from './campuran/Lens';

/* ============================================================================
 * Modul 3 — Lab Campuran Homogen & Heterogen (TP 3 & 4).
 * Mixing bench: medium jug, 400 mL beaker with 200 mL medium, material shelf
 * (drag & drop), stirring rod, settling timer, laser pointer (Tyndall), and
 * the Lensa Partikel slice of the beaker.
 * ========================================================================== */

const SED_LABEL: Record<MatId, string> = {
  garam: 'Kristal garam',
  gula: 'Kristal gula',
  sirup: 'Sirup',
  kopi: 'Ampas kopi',
  pasir: 'Endapan pasir',
  minyak: 'Minyak',
  susu: 'Susu',
  tepung: 'Endapan tepung',
};
const SHORT: Record<MatId, string> = { garam: 'Garam', gula: 'Gula', sirup: 'Sirup', kopi: 'Kopi', pasir: 'Pasir', minyak: 'Minyak', susu: 'Susu', tepung: 'Tepung' };

export const CampuranScene: React.FC = () => {
  const st = useCampuran((s) => s);
  const micro = useUi((s) => s.microView);
  const [, setFrame] = useState(0);
  const tRef = useRef(0);
  const phase = useRef(0);

  useFrame((dt, t) => {
    const s = getCampuran();
    const stirring = isStirring(s);
    if (s.stirUntil && !stirring) campuranStore.set({ stirUntil: 0 });
    if (s.toast && performance.now() - s.toast.at > 4000) campuranStore.set({ toast: null });
    setSim(step(cfgOf(s), getSim(), dt * s.speed, stirring, dt));
    if (stirring) phase.current += dt * 7;
    tRef.current = t;
    setFrame((f) => (f + 1) % 1e6);
  });

  const cfg = cfgOf(st);
  const sim = getSim();
  const t = tRef.current;
  const now = performance.now();
  const stirring = st.stirUntil > now;
  const pf = profile(cfg, sim);
  const cl = classify(cfg);
  const ty = st.laser ? tyndall(cfg, sim, st.laserH, pf) : null;
  const y = (f: number) => yOfFrac(pf, f);

  // callouts on the right wall of the beaker
  const notes: Array<{ y: number; text: string; color: string }> = [];
  if (pf.topLayer.ids.length) notes.push({ y: (y(1) + y(pf.topLayer.y0)) / 2, text: `${SHORT[pf.topLayer.ids[0]]} mengapung`, color: '#a16207' });
  if (pf.bottomLayer.ids.length) notes.push({ y: (y(pf.bottomLayer.y0) + y(pf.bottomLayer.y1)) / 2, text: `${SHORT[pf.bottomLayer.ids[0]]} tenggelam`, color: '#b91c1c' });
  const mainMid = (y(pf.main.y0) + y(pf.main.y1)) / 2;
  const tall = pf.clouds.filter((c) => !c.cairan && c.y1 - c.y0 > 0.12);
  if (tall.length) notes.push({ y: (y(tall[0].y0) + y(tall[0].y1)) / 2, text: `${SHORT[tall[0].id]} melayang`, color: '#b45309' });
  else if (cl.jenis !== 'kosong') {
    const drops = pf.clouds.some((c) => c.cairan && c.y1 - c.y0 > 0.15);
    notes.push({
      y: mainMid,
      text:
        cl.jenis === 'zat murni'
          ? `${st.medium === 'air' ? 'Air' : 'Minyak'} saja`
          : pf.colloid.length
            ? 'Keruh merata'
            : drops
              ? 'Tetes tersebar'
              : pf.sediment.y1 > 0.004 || pf.topLayer.ids.length || pf.bottomLayer.ids.length
                ? `${st.medium === 'air' ? 'Air' : 'Minyak'} jernih`
                : 'Bening & merata',
      color: pf.colloid.length ? KIND_COLOR.koloid : '#0369a1',
    });
  }
  const sedParts = [...pf.sediment.parts].sort((a, b) => PROPS[a.id][cfg.medium].tau - PROPS[b.id][cfg.medium].tau);
  let acc = 0;
  for (const p of sedParts) {
    const f0 = acc / pf.columnMl;
    acc += p.ml;
    if (p.ml > 0.6) notes.push({ y: (y(f0) + y(acc / pf.columnMl)) / 2, text: SED_LABEL[p.id], color: '#57534e' });
  }
  notes.sort((a, b) => a.y - b.y);
  const placed: number[] = [];
  for (let i = 0; i < notes.length; i++) placed.push(Math.max(notes[i].y, i ? placed[i - 1] + 40 : -Infinity));
  // push up from the bottom if the stack overflows below the beaker
  for (let i = notes.length - 1; i >= 0; i--) {
    const limit = i === notes.length - 1 ? BEAKER.glassBottom + 10 : placed[i + 1] - 40;
    if (placed[i] > limit) placed[i] = limit;
  }

  const clColor = cl.golongan === 'zat murni' ? '#475569' : cl.jenis === 'koloid' ? KIND_COLOR.koloid : cl.golongan === 'homogen' ? KIND_COLOR.homogen : KIND_COLOR.heterogen;
  const toast = st.toast && now - st.toast.at < 4000 ? st.toast.text : null;

  return (
    <Stage world={WORLD} overlay={micro ? <LensCanvas /> : undefined}>
      <defs>
        <BeakerDefs />
      </defs>

      <MediumJug medium={st.medium} />
      <TimerArt simT={sim.t} speed={st.speed} running={!stirring} />

      {/* classification headline */}
      <Pill x={588} y={40} text={cl.label} color={clColor} filled size={22} />
      {ty && <Pill x={588} y={88} text={`Uji Tyndall: ${ty.where === 'endapan' ? 'terhalang endapan' : TYNDALL_LABEL[ty.verdict]} · cahaya tembus ${Math.round(ty.transmit * 100)}%`} color="#b91c1c" size={20} />}
      {stirring && <Pill x={BEAKER.cx} y={BEAKER.glassTop - 26} text="Mengaduk…" color="#0f766e" size={18} />}

      <Beaker cfg={cfg} pf={pf} t={t} stirring={stirring} stirPhase={phase.current} laser={ty ? { h: st.laserH, result: ty } : null} />
      <LaserPointer on={st.laser} pf={pf} h={st.laserH} result={ty} t={t} />

      {notes.map((n, i) => (
        <Callout key={n.text + i} from={[BEAKER.right - 14, n.y]} to={[BEAKER.glassRight + 34, placed[i]]} text={n.text} color={n.color} size={18} />
      ))}

      <Pour pour={st.pour} now={now} surfaceY={y(1)} />

      {micro ? (
        <LensFrame title="Lensa Partikel · tidak sesuai skala" />
      ) : (
        <g pointerEvents="none">
          <circle cx={LENS.x} cy={LENS.y} r={LENS.r} fill="#f1f5f9" stroke="#cbd5e1" strokeWidth={3} strokeDasharray="12 10" />
          <text x={LENS.x} y={LENS.y - 6} fontSize={22} fontWeight={800} fill="#64748b" textAnchor="middle">
            Lensa Partikel mati
          </text>
          <text x={LENS.x} y={LENS.y + 24} fontSize={18} fontWeight={600} fill="#94a3b8" textAnchor="middle">
            Nyalakan dari tombol di kanan atas
          </text>
        </g>
      )}

      <Shelf sdm={st.sdm} active={st.active} toast={toast} />
    </Stage>
  );
};
