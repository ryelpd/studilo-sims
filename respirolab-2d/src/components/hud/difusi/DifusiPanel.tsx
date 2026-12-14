import React, { useMemo } from 'react';
import { Droplets, HeartPulse, Info, Layers, Lightbulb, Mountain, Pause, Play, RotateCcw, Rows2, Tags, Wind } from 'lucide-react';
import { DifusiParams, NORMAL, PRESETS, RANGES, computeDifusi, explain, fmt, matchPreset } from '../../../math/difusi';
import { DifusiZone, applyPreset, paramsOf, restartSim, setDifusi, useDifusi } from '../../../store/difusiStore';
import { KatexMath } from '../KatexMath';
import { DockButton, Section } from '../ui';
import { MeterBar, SpO2Gauge } from './SpO2Gauge';

/* ============================================================================
 * Modul 3 — Lab Difusi & Pertukaran Gas: nav (presets), inspector, dock.
 * ========================================================================== */

const useResult = () => {
  const luas = useDifusi((s) => s.luas);
  const tebal = useDifusi((s) => s.tebal);
  const po2 = useDifusi((s) => s.po2);
  const hb = useDifusi((s) => s.hb);
  const aliran = useDifusi((s) => s.aliran);
  return useMemo(() => computeDifusi({ luas, tebal, po2, hb, aliran }), [luas, tebal, po2, hb, aliran]);
};

/* --------------------------------------------------------------- presets */

const PRESET_COLOR: Record<string, string> = {
  normal: '#16a34a',
  emfisema: '#7c3aed',
  edema: '#0284c7',
  dataran: '#b45309',
  anemia: '#e11d48',
};

export const DifusiNav: React.FC = () => {
  const s = useDifusi((st) => st);
  const active = matchPreset(paramsOf(s));
  return (
    <div className="frosted-hud flex max-w-[calc(100vw-2rem)] items-center gap-1 overflow-x-auto rounded-2xl p-1">
      <span className="shrink-0 px-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">Kondisi</span>
      {PRESETS.map((p) => (
        <button
          key={p.id}
          type="button"
          title={p.note}
          onClick={() => applyPreset(p.id)}
          className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${active === p.id ? 'text-white shadow' : 'text-slate-600 hover:bg-slate-100'}`}
          style={active === p.id ? { background: PRESET_COLOR[p.id] } : undefined}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
};

/* --------------------------------------------------------------- sliders */

const FactorSlider: React.FC<{
  n: number;
  title: string;
  icon: React.ReactNode;
  k: keyof DifusiParams;
  value: number;
  display: string;
  left: string;
  right: string;
  color: string;
  /** slider runs from "normal" (left) to "terganggu" (right) */
  invert?: boolean;
  small?: boolean;
}> = ({ n, title, icon, k, value, display, left, right, color, invert, small }) => {
  const rg = RANGES[k];
  const pos = invert ? rg.max + rg.min - value : value;
  const changed = Math.abs(value - NORMAL[k]) > 1e-6;
  return (
    <div className={small ? 'mt-2 rounded-xl bg-slate-50 p-2' : ''}>
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className={`flex items-center gap-1.5 font-bold text-slate-800 ${small ? 'text-[12px]' : 'text-[13px]'}`}>
          {n > 0 && (
            <span className="flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ background: color }}>
              {n}
            </span>
          )}
          {icon}
          {title}
        </span>
        <span className={`shrink-0 whitespace-nowrap rounded-lg px-1.5 py-0.5 text-[12.5px] font-extrabold tabular-nums ${changed ? 'bg-amber-50 text-amber-700' : 'text-slate-700'}`}>{display}</span>
      </div>
      <input
        type="range"
        aria-label={title}
        min={rg.min}
        max={rg.max}
        step={rg.step}
        value={pos}
        onChange={(e) => {
          const v = Number(e.target.value);
          const raw = invert ? rg.max + rg.min - v : v;
          const val = Math.round(raw / rg.step) * rg.step;
          setDifusi({ [k]: Number(val.toFixed(2)) } as Partial<DifusiParams>);
        }}
        className="h-1.5 w-full cursor-pointer"
        style={{ accentColor: color }}
      />
      <div className="mt-0.5 flex justify-between text-[10.5px] font-semibold text-slate-500">
        <span>{left}</span>
        <span>{right}</span>
      </div>
    </div>
  );
};

const Factors: React.FC = () => {
  const s = useDifusi((st) => st);
  return (
    <Section title="Faktor Efisiensi Difusi" accent="#0284c7">
      <div className="space-y-3">
        <FactorSlider
          n={1}
          k="luas"
          title="Luas Permukaan Alveolus"
          icon={<Layers className="h-3.5 w-3.5 text-violet-600" />}
          value={s.luas}
          display={`${fmt(s.luas)} %`}
          left="Normal (±70 m²)"
          right="Menyempit / rusak"
          color="#7c3aed"
          invert
        />
        <FactorSlider
          n={2}
          k="tebal"
          title="Tebal Membran / Cairan"
          icon={<Droplets className="h-3.5 w-3.5 text-sky-600" />}
          value={s.tebal}
          display={`${fmt(s.tebal, 1)} µm`}
          left="Tipis 0,5 µm (normal)"
          right="Menebal (cairan/lendir)"
          color="#0284c7"
        />
        <FactorSlider
          n={3}
          k="po2"
          title="Tekanan Parsial O₂"
          icon={<Mountain className="h-3.5 w-3.5 text-amber-600" />}
          value={s.po2}
          display={`${fmt(s.po2)} mmHg`}
          left="Udara segar"
          right="Pengap / dataran tinggi"
          color="#d97706"
          invert
        />
        <div>
          <FactorSlider
            n={4}
            k="hb"
            title="Kadar Hemoglobin"
            icon={<HeartPulse className="h-3.5 w-3.5 text-rose-600" />}
            value={s.hb}
            display={`${fmt(s.hb, 1)} g/dL`}
            left="Normal (12–16)"
            right="Anemia"
            color="#e11d48"
            invert
          />
          <FactorSlider
            n={0}
            small
            k="aliran"
            title="Kecepatan aliran darah"
            icon={<Wind className="h-3.5 w-3.5 text-rose-500" />}
            value={s.aliran}
            display={`${fmt(s.aliran)} %`}
            left="Lambat"
            right="Cepat"
            color="#fb7185"
          />
        </div>
      </div>
      <p className="mt-2 text-[11px] leading-snug text-slate-500">Geser ke kanan = kondisi makin terganggu. Pilih juga kondisi siap pakai di bawah menu modul.</p>
    </Section>
  );
};

/* ------------------------------------------------------------- indicators */

const Indicators: React.FC = () => {
  const r = useResult();
  const lajuColor = r.laju >= 80 ? '#0284c7' : r.laju >= 45 ? '#d97706' : '#dc2626';
  const delColor = r.delivery >= 85 ? '#16a34a' : r.delivery >= 60 ? '#d97706' : '#dc2626';
  return (
    <Section title="Indikator Pertukaran Gas" accent="#dc2626">
      <SpO2Gauge value={r.spo2} status={r.status} />
      <div className="mt-3 space-y-2">
        <MeterBar label="Laju difusi O₂ (membran)" value={r.laju} max={110} color={lajuColor} />
        <MeterBar label="O₂ terkirim ke jaringan" value={r.delivery} max={160} color={delColor} />
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[11px]">
        <div className="rounded-lg bg-slate-50 p-1.5">
          <div className="font-semibold text-slate-500">PaO₂</div>
          <div className="text-[13px] font-extrabold tabular-nums text-slate-800">{fmt(r.pao2)} mmHg</div>
        </div>
        <div className="rounded-lg bg-slate-50 p-1.5">
          <div className="font-semibold text-slate-500">ΔP O₂</div>
          <div className="text-[13px] font-extrabold tabular-nums text-slate-800">{fmt(r.dP)} mmHg</div>
        </div>
        <div className="rounded-lg bg-slate-50 p-1.5">
          <div className="font-semibold text-slate-500">O₂ darah</div>
          <div className="text-[13px] font-extrabold tabular-nums text-slate-800">{fmt(r.cao2, 1)} mL/dL</div>
        </div>
      </div>
    </Section>
  );
};

const Fick: React.FC = () => {
  const r = useResult();
  return (
    <Section title="Hukum Difusi (Fick)" accent="#0f172a">
      <div className="py-1 text-center text-[15px]">
        <KatexMath tex={'\\text{Laju difusi} \\propto \\dfrac{A \\cdot \\Delta P}{T}'} display />
      </div>
      <ul className="space-y-0.5 text-[12px] leading-snug text-slate-600">
        <li>
          <b className="text-violet-700">A</b> = luas permukaan: <b className="tabular-nums">{fmt(r.aRel * 100)} %</b> dari normal
        </li>
        <li>
          <b className="text-amber-700">ΔP</b> = selisih tekanan O₂ alveolus − darah: <b className="tabular-nums">{fmt(r.params.po2)} − 40 = {fmt(r.dP)} mmHg</b>
        </li>
        <li>
          <b className="text-sky-700">T</b> = tebal membran: <b className="tabular-nums">{fmt(r.params.tebal, 1)} µm</b>
        </li>
      </ul>
      <div className="mt-2 rounded-xl bg-slate-50 p-2 text-center text-[13px] tabular-nums">
        <KatexMath
          tex={`\\dfrac{${fmt(r.aRel, 2)} \\times ${fmt(r.dPRel, 2)}}{${fmt(r.tRel, 1)}} \\times 100\\% = \\mathbf{${fmt(r.laju, 0)}\\,\\%}`}
        />
      </div>
      <p className="mt-1 text-[11px] text-slate-500">Angka relatif terhadap paru normal (A = 1, ΔP = 1, T = 1).</p>
    </Section>
  );
};

const WhatHappens: React.FC = () => {
  const r = useResult();
  const lines = explain(r);
  return (
    <Section title="Apa yang terjadi?" accent="#f59e0b">
      <ul className="space-y-1.5 text-[12.5px] leading-snug text-slate-700">
        {lines.map((t, i) => (
          <li key={i} className="flex gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
    </Section>
  );
};

const AnemiaNote: React.FC = () => {
  const hb = useDifusi((s) => s.hb);
  const strong = hb < 12;
  return (
    <div className={`flex gap-2 rounded-2xl p-3 text-[12px] leading-snug ring-1 ${strong ? 'bg-rose-50 text-rose-900 ring-rose-200' : 'bg-sky-50 text-sky-900 ring-sky-200'}`}>
      <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" />
      <div>
        <b>Tahukah kamu?</b> SpO₂ mengukur <i>persentase</i> Hb yang membawa O₂, bukan <i>jumlah</i> O₂. Pada anemia, Hb yang sedikit itu tetap jenuh (SpO₂ ≈ 97 %), tetapi total O₂ yang diangkut ke jaringan turun hampir separuh. Karena itu penderita anemia bisa tampak pucat dan cepat lelah walau oksimeternya normal.
      </div>
    </div>
  );
};

export const DifusiPanel: React.FC = () => (
  <div className="space-y-3">
    <Indicators />
    <Factors />
    <Fick />
    <WhatHappens />
    <AnemiaNote />
    <p className="flex gap-1.5 px-1 text-[10.5px] leading-snug text-slate-400">
      <Info className="mt-0.5 h-3 w-3 shrink-0" />
      Model disederhanakan untuk pembelajaran; angka bersifat ilustratif.
    </p>
  </div>
);

/* ------------------------------------------------------------------ dock */

const ZONES: Array<{ id: DifusiZone; label: string; icon: React.ReactNode }> = [
  { id: 'alveolus', label: 'Zona Alveolus', icon: <Wind className="h-4 w-4" /> },
  { id: 'jaringan', label: 'Zona Jaringan', icon: <HeartPulse className="h-4 w-4" /> },
  { id: 'keduanya', label: 'Keduanya', icon: <Rows2 className="h-4 w-4" /> },
];

const SPEEDS = [0.5, 1, 2];

export const DifusiDock: React.FC = () => {
  const zone = useDifusi((s) => s.zone);
  const running = useDifusi((s) => s.running);
  const speed = useDifusi((s) => s.speed);
  const labels = useDifusi((s) => s.labels);
  return (
    <>
      {ZONES.map((z) => (
        <DockButton key={z.id} active={zone === z.id} onClick={() => setDifusi({ zone: z.id })} title={`Tampilkan ${z.label}`}>
          {z.icon} {z.label}
        </DockButton>
      ))}
      <span className="mx-1 h-6 w-px bg-slate-200" />
      <DockButton primary onClick={() => setDifusi({ running: !running })} title={running ? 'Jeda simulasi' : 'Jalankan simulasi'}>
        {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {running ? 'Jeda' : 'Jalankan'}
      </DockButton>
      {SPEEDS.map((v) => (
        <DockButton key={v} active={speed === v} onClick={() => setDifusi({ speed: v })} title={`Kecepatan ${fmt(v, v % 1 ? 1 : 0)}×`}>
          {fmt(v, v % 1 ? 1 : 0)}×
        </DockButton>
      ))}
      <span className="mx-1 h-6 w-px bg-slate-200" />
      <DockButton active={labels} onClick={() => setDifusi({ labels: !labels })} title="Tampilkan/sembunyikan label konsentrasi & panah difusi">
        <Tags className="h-4 w-4" /> Label
      </DockButton>
      <DockButton onClick={restartSim} title="Ulangi partikel dari awal">
        <RotateCcw className="h-4 w-4" /> Ulangi
      </DockButton>
    </>
  );
};
