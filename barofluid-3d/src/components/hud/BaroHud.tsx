import React, { useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BookmarkPlus,
  ChevronLeft,
  ChevronRight,
  Compass,
  Droplets,
  Eye,
  EyeOff,
  Gauge,
  Hand,
  HeartPulse,
  Maximize2,
  MoveDown,
  RotateCcw,
  Sparkles,
  Table2,
  Trash2,
  Waves,
  Wind,
} from 'lucide-react';
import { actions, BaroState, getBaro, setBaro, useBaro } from '../../store/baroStore';
import {
  archimedes,
  atmosphereAt,
  bloodPressure,
  BOYLE_RANGE_ML,
  BOYLE_V0_ML,
  boylePressureKPa,
  bubbleAtDepth,
  CAR_MASS_KG,
  FLUIDS,
  FluidId,
  fmt,
  fmtPa,
  G,
  hotAirBalloon,
  hydrostatic,
  jetFromHole,
  korotkoff,
  manometerDeltaCm,
  MATERIALS,
  MaterialId,
  ModuleId,
  pascal,
  seaLandBreeze,
  SOLID_OBJECTS,
  solidPressure,
  SolidObjectId,
  steelVsHull,
  submarine,
  TANK,
  uTubeTwoLiquids,
  xylemTransport,
} from '../../physics/fluidEngine';

/* ============================================================================
 * Small UI parts
 * ========================================================================== */

const MODULES: { id: ModuleId; label: string; tp: string }[] = [
  { id: 'padat', label: 'Padat', tp: 'TP 1' },
  { id: 'hidro', label: 'Hidrostatis & Pascal', tp: 'TP 2–3' },
  { id: 'archimedes', label: 'Archimedes', tp: 'TP 2 & 4' },
  { id: 'udara', label: 'Udara & Boyle', tp: 'TP 5 & 7' },
  { id: 'bio', label: 'Bio-Fluida', tp: 'TP 6' },
];

const Seg = <T extends string>({
  options,
  value,
  onChange,
  tone = 'sky',
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  tone?: 'sky' | 'slate';
}) => (
  <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${Math.min(options.length, 3)}, minmax(0, 1fr))` }}>
    {options.map((o) => (
      <button
        key={o.id}
        type="button"
        onClick={() => onChange(o.id)}
        className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold leading-tight transition ${
          value === o.id
            ? tone === 'sky'
              ? 'bg-sky-600 text-white shadow-sm'
              : 'bg-slate-900 text-white shadow-sm'
            : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/80'
        }`}
      >
        {o.label}
      </button>
    ))}
  </div>
);

const Slider: React.FC<{
  label: string;
  valueText: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
}> = ({ label, valueText, min, max, step, value, onChange }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-[11px]">
      <span className="font-medium text-slate-700">{label}</span>
      <span className="font-mono-tech font-semibold text-sky-700">{valueText}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-sky-600"
    />
  </div>
);

const Toggle: React.FC<{ label: string; on: boolean; onChange: (v: boolean) => void }> = ({ label, on, onChange }) => (
  <button
    type="button"
    onClick={() => onChange(!on)}
    className="flex w-full items-center justify-between rounded-lg bg-slate-100/80 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200/80"
  >
    <span>{label}</span>
    <span className={`relative h-4 w-7 rounded-full transition ${on ? 'bg-sky-600' : 'bg-slate-300'}`}>
      <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all ${on ? 'left-3.5' : 'left-0.5'}`} />
    </span>
  </button>
);

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="space-y-1.5">
    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{title}</div>
    {children}
  </div>
);

/** Formula / measurement card: rows of [label, value]. */
const Readout: React.FC<{
  title: string;
  formula?: React.ReactNode;
  rows: [React.ReactNode, string][];
  note?: string;
  tone?: 'sky' | 'emerald' | 'amber' | 'rose';
}> = ({ title, formula, rows, note, tone = 'sky' }) => {
  const tones = {
    sky: 'border-sky-200 bg-sky-50/80 text-sky-900',
    emerald: 'border-emerald-200 bg-emerald-50/80 text-emerald-900',
    amber: 'border-amber-200 bg-amber-50/80 text-amber-900',
    rose: 'border-rose-200 bg-rose-50/80 text-rose-900',
  } as const;
  return (
    <div className={`rounded-xl border p-2.5 ${tones[tone]}`}>
      <div className="flex items-baseline justify-between gap-2">
        <div className="text-[11px] font-bold">{title}</div>
        {formula && <div className="font-serif text-[12px] italic">{formula}</div>}
      </div>
      <div className="mt-1.5 space-y-0.5">
        {rows.map(([k, v], i) => (
          <div key={i} className="flex items-baseline justify-between gap-2 text-[11px]">
            <span className="text-slate-600">{k}</span>
            <span className="font-mono-tech font-semibold text-slate-900">{v}</span>
          </div>
        ))}
      </div>
      {note && <p className="mt-1.5 text-[10.5px] leading-snug text-slate-600">{note}</p>}
    </div>
  );
};

const DockButton: React.FC<{
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
  tone?: 'dark' | 'light' | 'amber' | 'sky' | 'rose';
  active?: boolean;
}> = ({ onClick, icon, children, tone = 'light', active }) => {
  const tones = {
    dark: 'bg-slate-900 text-white hover:bg-slate-800',
    light: 'bg-slate-100 text-slate-700 hover:bg-slate-200',
    amber: 'bg-amber-500 text-white hover:bg-amber-600',
    sky: 'bg-sky-600 text-white hover:bg-sky-700',
    rose: 'bg-rose-600 text-white hover:bg-rose-700',
  } as const;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${active ? tones.sky : tones[tone]}`}
    >
      {icon}
      {children}
    </button>
  );
};

const FLUID_OPTS = (Object.keys(FLUIDS) as FluidId[]).map((id) => ({ id, label: FLUIDS[id].name }));
const ATM = (s: BaroState) => s;

/* ============================================================================
 * P–V chart (Boyle) — one series, recessive axes, current point + recorded samples
 * ========================================================================== */

const PVChart: React.FC<{ volume: number; samples: { v: number; p: number }[] }> = ({ volume, samples }) => {
  const W = 268;
  const H = 150;
  const pad = { l: 34, r: 8, t: 10, b: 26 };
  const [v0, v1] = BOYLE_RANGE_ML;
  const pMax = 420;
  const x = (v: number) => pad.l + ((v - v0) / (v1 - v0)) * (W - pad.l - pad.r);
  const y = (p: number) => H - pad.b - (p / pMax) * (H - pad.t - pad.b);
  const pts: string[] = [];
  for (let v = v0; v <= v1; v += 1) pts.push(`${x(v).toFixed(1)},${y(boylePressureKPa(v)).toFixed(1)}`);
  const p = boylePressureKPa(volume);
  const [hover, setHover] = useState<{ v: number; p: number } | null>(null);
  return (
    <div className="rounded-xl border border-slate-200 bg-white/80 p-2">
      <div className="mb-1 flex items-center justify-between text-[11px]">
        <span className="font-bold text-slate-800">Grafik P–V (suhu tetap)</span>
        <span className="text-slate-500">{samples.length} titik tercatat</span>
      </div>
      <svg
        width={W}
        height={H}
        className="block"
        onMouseMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const v = v0 + ((e.clientX - r.left - pad.l) / (W - pad.l - pad.r)) * (v1 - v0);
          if (v >= v0 && v <= v1) setHover({ v, p: boylePressureKPa(v) });
          else setHover(null);
        }}
        onMouseLeave={() => setHover(null)}
      >
        {[0, 100, 200, 300, 400].map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#e2e8f0" strokeWidth={1} />
            <text x={pad.l - 5} y={y(t) + 3} textAnchor="end" fontSize={9} fill="#64748b">
              {t}
            </text>
          </g>
        ))}
        {[20, 40, 60, 80, 100, 120].map((t) => (
          <text key={t} x={x(t)} y={H - pad.b + 12} textAnchor="middle" fontSize={9} fill="#64748b">
            {t}
          </text>
        ))}
        <text x={(W + pad.l) / 2} y={H - 3} textAnchor="middle" fontSize={9} fill="#475569">
          Volume V (mL)
        </text>
        <text x={9} y={(H - pad.b + pad.t) / 2} textAnchor="middle" fontSize={9} fill="#475569" transform={`rotate(-90 9 ${(H - pad.b + pad.t) / 2})`}>
          P (kPa)
        </text>
        <polyline points={pts.join(' ')} fill="none" stroke="#0284c7" strokeWidth={2} strokeLinejoin="round" />
        {samples.map((s, i) => (
          <circle key={i} cx={x(s.v)} cy={y(s.p)} r={4} fill="#0284c7" stroke="#ffffff" strokeWidth={2} />
        ))}
        <line x1={x(volume)} x2={x(volume)} y1={y(p)} y2={H - pad.b} stroke="#94a3b8" strokeDasharray="3 3" />
        <circle cx={x(volume)} cy={y(p)} r={5} fill="#f59e0b" stroke="#ffffff" strokeWidth={2} />
        {hover && (
          <g>
            <line x1={x(hover.v)} x2={x(hover.v)} y1={pad.t} y2={H - pad.b} stroke="#cbd5e1" />
            <rect x={Math.min(x(hover.v) + 6, W - 96)} y={pad.t} width={88} height={30} rx={6} fill="#0f172a" opacity={0.88} />
            <text x={Math.min(x(hover.v) + 12, W - 90)} y={pad.t + 12} fontSize={9.5} fill="#ffffff">
              V = {fmt(hover.v, 0)} mL
            </text>
            <text x={Math.min(x(hover.v) + 12, W - 90)} y={pad.t + 24} fontSize={9.5} fill="#ffffff">
              P = {fmt(hover.p, 1)} kPa
            </text>
          </g>
        )}
      </svg>
      <div className="mt-1 flex items-center gap-3 text-[10px] text-slate-500">
        <span className="flex items-center gap-1">
          <span className="inline-block h-0.5 w-4 rounded bg-sky-600" /> P·V = konstan
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-full bg-amber-500" /> keadaan sekarang
        </span>
      </div>
    </div>
  );
};

/* ============================================================================
 * Inspector panels per module
 * ========================================================================== */

const PadatPanel: React.FC = () => {
  const obj = useBaro((s) => s.padatObject);
  const mass = useBaro((s) => s.padatMassKg);
  const contact = useBaro((s) => s.padatContact);
  const heat = useBaro((s) => s.padatHeatmap);
  const spec = SOLID_OBJECTS[obj];
  const c = spec.contacts[Math.min(contact, spec.contacts.length - 1)];
  const r = solidPressure(mass, c.areaCm2);
  const others = spec.contacts.map((o) => ({ o, p: solidPressure(mass, o.areaCm2).pressurePa }));
  return (
    <>
      <Section title="1. Benda Uji">
        <Seg<SolidObjectId>
          options={[
            { id: 'balok', label: 'Balok Baja' },
            { id: 'paku', label: 'Paku' },
            { id: 'sepatu', label: 'Sepatu' },
          ]}
          value={obj}
          onChange={actions.setPadatObject}
        />
      </Section>
      <Section title="2. Bidang Tekan (A)">
        <div className="grid gap-1">
          {spec.contacts.map((o, i) => (
            <button
              key={o.id}
              type="button"
              onClick={() => setBaro({ padatContact: i })}
              className={`rounded-lg px-2.5 py-1.5 text-left text-[11px] font-semibold transition ${
                i === contact ? 'bg-slate-900 text-white' : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/80'
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </Section>
      <Slider
        label={spec.massLabel}
        valueText={`${fmt(mass, spec.massStep < 1 ? 1 : 0)} kg`}
        min={spec.massRange[0]}
        max={spec.massRange[1]}
        step={spec.massStep}
        value={mass}
        onChange={(v) => setBaro({ padatMassKg: v })}
      />
      <Toggle label="Heatmap Tekanan (Pa)" on={heat} onChange={(v) => setBaro({ padatHeatmap: v })} />
      <Readout
        title="Tekanan pada Plastisin"
        formula={
          <>
            P = F / A
          </>
        }
        rows={[
          ['Gaya F = m · g', `${fmt(r.forceN, 1)} N`],
          ['Luas bidang tekan A', `${fmt(c.areaCm2, c.areaCm2 < 1 ? 2 : 0)} cm² = ${r.areaM2.toExponential(1).replace('.', ',')} m²`],
          ['Tekanan P', fmtPa(r.pressurePa)],
        ]}
        note={r.verdict}
      />
      <div className="rounded-xl border border-slate-200 bg-white/70 p-2">
        <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">Bandingkan (gaya sama)</div>
        {others.map(({ o, p }) => {
          const max = Math.max(...others.map((x) => x.p));
          return (
            <div key={o.id} className="mb-1 last:mb-0">
              <div className="flex justify-between text-[10.5px] text-slate-600">
                <span>{o.label.split(' (')[0]}</span>
                <span className="font-mono-tech font-semibold text-slate-800">{fmtPa(p)}</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-100">
                <div
                  className={`h-1.5 rounded-full ${o.id === c.id ? 'bg-amber-500' : 'bg-slate-400'}`}
                  style={{ width: `${Math.max(3, (Math.log10(p) / Math.log10(max)) * 100)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
};

const HidroPanel: React.FC = () => {
  const s = useBaro(ATM);
  const fluid = FLUIDS[s.hidroFluid];
  if (s.hidroSub === 'hidrostatis') {
    const depth = s.probeDepthCm / 100;
    const ph = hydrostatic(fluid.density, depth);
    return (
      <>
        <Section title="Jenis Fluida (ρ)">
          <Seg<FluidId> options={FLUID_OPTS} value={s.hidroFluid} onChange={(v) => setBaro({ hidroFluid: v })} />
        </Section>
        <Slider
          label="Kedalaman Sensor Manometer (h)"
          valueText={`${fmt(s.probeDepthCm, 0)} cm`}
          min={0}
          max={40}
          step={1}
          value={s.probeDepthCm}
          onChange={(v) => setBaro({ probeDepthCm: v })}
        />
        <Toggle label="Mode Bendungan (penampang)" on={s.damView} onChange={(v) => setBaro({ damView: v })} />
        <Readout
          title="Tekanan Hidrostatis"
          formula="Pₕ = ρ · g · h"
          rows={[
            ['ρ fluida', `${fmt(fluid.density)} kg/m³`],
            ['h (kedalaman)', `${fmt(depth, 2)} m`],
            ['Pₕ', fmtPa(ph)],
            ['Selisih manometer air', `${fmt(manometerDeltaCm(ph), 1)} cm`],
          ]}
          note="Seret corong sensor naik-turun di dalam tangki. Semakin dalam, tekanan makin besar."
        />
        <Readout
          title="Pancaran Lubang (Torricelli)"
          formula="v = √(2gh)"
          tone="emerald"
          rows={TANK.holeHeights.map((y, i) => {
            const d = TANK.waterHeight - y;
            const j = jetFromHole(d, y + TANK.standHeight);
            return [`Lubang h${i + 1} (dalam ${fmt(d * 100)} cm)`, `${fmt(j.speed, 2)} m/s · ${fmt(j.range * 100)} cm`];
          })}
          note="Lubang paling dalam memancar paling deras dan paling jauh."
        />
      </>
    );
  }
  if (s.hidroSub === 'bejana') {
    const u = uTubeTwoLiquids(s.oilColumnCm);
    return (
      <>
        <Section title="Percobaan">
          <Seg
            options={[
              { id: 'satu', label: 'Satu Zat Cair' },
              { id: 'dua', label: 'Pipa U: Air + Minyak' },
            ]}
            value={s.bejanaMode}
            onChange={(v) => setBaro({ bejanaMode: v })}
          />
        </Section>
        {s.bejanaMode === 'satu' ? (
          <>
            <Slider
              label="Jumlah Air Dituang"
              valueText={`${Math.round(s.bejanaFill * 100)}%`}
              min={0.15}
              max={0.95}
              step={0.01}
              value={s.bejanaFill}
              onChange={(v) => setBaro({ bejanaFill: v })}
            />
            <Readout
              title="Hukum Bejana Berhubungan"
              rows={[['Tinggi permukaan di semua tabung', 'SAMA']]}
              note="Tekanan di dasar yang sama harus sama (P = ρgh), jadi tinggi permukaan zat cair sejenis selalu sejajar, apa pun bentuk tabungnya."
            />
          </>
        ) : (
          <>
            <Slider
              label="Tinggi Kolom Minyak (hₘ)"
              valueText={`${fmt(s.oilColumnCm, 1)} cm`}
              min={0}
              max={15}
              step={0.5}
              value={s.oilColumnCm}
              onChange={(v) => setBaro({ oilColumnCm: v })}
            />
            <Readout
              title="Pipa U Dua Zat Cair"
              formula="ρₘ · hₘ = ρₐ · hₐ"
              rows={[
                ['ρ minyak / ρ air', '800 / 1.000 kg/m³'],
                ['hₘ (minyak)', `${fmt(s.oilColumnCm, 1)} cm`],
                ['hₐ (air di atas batas)', `${fmt(u.waterAboveInterfaceCm, 1)} cm`],
                ['Selisih permukaan', `${fmt(u.levelDifferenceCm, 1)} cm`],
              ]}
              note="Permukaan tidak sejajar karena massa jenis berbeda: kolom minyak harus lebih tinggi untuk memberi tekanan yang sama."
            />
          </>
        )}
      </>
    );
  }
  const p = pascal(s.pascalF1, s.pascalA1, s.pascalA2);
  return (
    <>
      <Slider
        label="Luas Piston Kecil (A₁)"
        valueText={`${fmt(s.pascalA1)} cm²`}
        min={2}
        max={50}
        step={1}
        value={s.pascalA1}
        onChange={(v) => setBaro({ pascalA1: v })}
      />
      <Slider
        label="Luas Piston Besar (A₂)"
        valueText={`${fmt(s.pascalA2)} cm²`}
        min={100}
        max={1000}
        step={10}
        value={s.pascalA2}
        onChange={(v) => setBaro({ pascalA2: v })}
      />
      <Slider
        label="Gaya Tekan (F₁)"
        valueText={`${fmt(s.pascalF1)} N`}
        min={10}
        max={500}
        step={5}
        value={s.pascalF1}
        onChange={(v) => setBaro({ pascalF1: v })}
      />
      <Readout
        title="Hukum Pascal"
        formula="F₁/A₁ = F₂/A₂"
        tone={p.canLift ? 'emerald' : 'amber'}
        rows={[
          ['Tekanan oli P = F₁/A₁', fmtPa(p.pressurePa)],
          ['Gaya angkat F₂ = P · A₂', `${fmt(p.f2N)} N`],
          [`Berat mobil (${fmt(CAR_MASS_KG)} kg)`, `${fmt(p.loadN)} N`],
          ['Keuntungan mekanis A₂/A₁', `${fmt(p.mechanicalAdvantage, 0)}×`],
          ['F₁ minimum', `${fmt(p.requiredF1N, 1)} N`],
          ['Naik per langkah 10 cm', `${fmt(p.liftPerCmPush * 10, 2)} cm`],
          ['Tinggi angkat', `${fmt(s.pascalLiftCm, 1)} cm (${fmt(s.pascalStrokes)} langkah)`],
        ]}
        note={
          p.canLift
            ? 'F₂ lebih besar dari berat mobil: tekan pompa berulang kali untuk mengangkat.'
            : 'Gaya belum cukup. Perbesar F₁, perkecil A₁, atau perbesar A₂.'
        }
      />
    </>
  );
};

const ArchPanel: React.FC = () => {
  const s = useBaro(ATM);
  if (s.archSub === 'archimedes') {
    const r = archimedes(s.archMaterial, s.archFluid, s.archDip);
    const m = MATERIALS[s.archMaterial];
    return (
      <>
        <Section title="Material Balok (125 cm³)">
          <div className="grid grid-cols-2 gap-1">
            {(Object.keys(MATERIALS) as MaterialId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setBaro({ archMaterial: id })}
                className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold transition ${
                  s.archMaterial === id ? 'bg-slate-900 text-white' : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/80'
                }`}
              >
                {MATERIALS[id].name}
                <span className="block text-[9.5px] font-normal opacity-75">{fmt(MATERIALS[id].density)} kg/m³</span>
              </button>
            ))}
          </div>
        </Section>
        <Section title="Fluida">
          <Seg<FluidId> options={FLUID_OPTS} value={s.archFluid} onChange={(v) => setBaro({ archFluid: v })} />
        </Section>
        <Slider
          label="Turunkan Balok ke Fluida"
          valueText={`${Math.round(s.archDip * 100)}%`}
          min={0}
          max={1}
          step={0.01}
          value={s.archDip}
          onChange={(v) => setBaro({ archDip: v })}
        />
        <Readout
          title="Hukum Archimedes"
          formula="Fₐ = ρ_f · g · V_bt = w_u − w_f"
          tone={r.state === 'tenggelam' ? 'sky' : 'emerald'}
          rows={[
            ['Berat di udara w_u', `${fmt(r.weightAirN, 3)} N`],
            ['Berat dalam fluida w_f', `${fmt(r.weightFluidN, 3)} N`],
            ['Volume air tumpah V_bt', `${fmt(r.displacedCm3, 1)} cm³`],
            ['Fₐ = ρ_f g V_bt', `${fmt(r.buoyancyN, 3)} N`],
            ['w_u − w_f', `${fmt(r.weightAirN - r.weightFluidN, 3)} N`],
          ]}
          note={
            r.state === 'terapung'
              ? `${m.name} (ρ ${fmt(m.density)}) lebih ringan dari fluida: terapung dengan ${Math.round(r.floatFraction * 100)}% volume tercelup${r.slack ? ' — tali neraca kendur.' : '.'}`
              : `${m.name} lebih rapat dari fluida: tenggelam. Gaya apung hanya mengurangi beratnya.`
          }
        />
      </>
    );
  }
  const sub = submarine(s.ballastPct);
  const ship = steelVsHull();
  return (
    <>
      <Section title="Teknologi">
        <Seg
          options={[
            { id: 'kapalSelam', label: 'Kapal Selam' },
            { id: 'kapal', label: 'Baja vs Lambung Kapal' },
          ]}
          value={s.tekView}
          onChange={(v) => setBaro({ tekView: v })}
        />
      </Section>
      {s.tekView === 'kapalSelam' ? (
        <>
          <Slider
            label="Isi Tangki Pemberat (Ballast)"
            valueText={`${fmt(s.ballastPct, 0)}%`}
            min={0}
            max={100}
            step={0.5}
            value={s.ballastPct}
            onChange={(v) => setBaro({ ballastPct: v })}
          />
          <Readout
            title={`Kapal Selam: ${sub.state.toUpperCase()}`}
            formula="ρ_kapal vs ρ_air laut"
            tone={sub.state === 'terapung' ? 'emerald' : sub.state === 'melayang' ? 'sky' : 'amber'}
            rows={[
              ['Massa total (4.500 kg + ballast)', `${fmt(sub.massKg)} kg`],
              ['Volume lambung', '5 m³'],
              ['ρ rata-rata kapal', `${fmt(sub.density)} kg/m³`],
              ['ρ air laut', '1.025 kg/m³'],
              ['Berat w', `${fmt(sub.weightN)} N`],
              ['Gaya apung maks. Fₐ', `${fmt(sub.buoyancyMaxN)} N`],
              ['Ballast untuk melayang', `${fmt(sub.neutralPct, 1)}%`],
            ]}
            note="Air laut masuk ke tangki → ρ kapal naik → tenggelam. Udara bertekanan mendorong air keluar → ρ turun → terapung."
          />
        </>
      ) : (
        <Readout
          title="Baja 2.000 kg: Balok vs Lambung"
          rows={[
            ['Volume balok baja', `${fmt(ship.blockVolume, 2)} m³`],
            ['ρ balok', `${fmt(ship.blockDensity)} kg/m³ → ${ship.blockState}`],
            ['Volume lambung (berongga)', '6 m³'],
            ['ρ rata-rata lambung', `${fmt(ship.hullDensity)} kg/m³ → ${ship.hullState}`],
            ['Bagian lambung tercelup', `${Math.round(ship.hullDraftFraction * 100)}%`],
          ]}
          note="Massa sama, tetapi rongga udara di lambung memperbesar volume sehingga massa jenis rata-rata kapal lebih kecil dari air."
          tone="emerald"
        />
      )}
    </>
  );
};

const UdaraPanel: React.FC = () => {
  const s = useBaro(ATM);
  if (s.udaraSub === 'boyle') {
    const p = boylePressureKPa(s.boyleVolumeMl);
    return (
      <>
        <Section title="Alat">
          <Seg
            options={[
              { id: 'piston', label: 'Ruang Piston' },
              { id: 'suntik', label: 'Jarum Suntik' },
              { id: 'pompa', label: 'Pompa Sepeda' },
            ]}
            value={s.boyleApp}
            onChange={(v) => setBaro({ boyleApp: v })}
          />
        </Section>
        <Slider
          label="Volume Gas (V)"
          valueText={`${fmt(s.boyleVolumeMl, 0)} mL`}
          min={BOYLE_RANGE_ML[0]}
          max={BOYLE_RANGE_ML[1]}
          step={1}
          value={s.boyleVolumeMl}
          onChange={(v) => setBaro({ boyleVolumeMl: v })}
        />
        <Readout
          title="Hukum Boyle"
          formula="P₁ · V₁ = P₂ · V₂"
          rows={[
            ['Keadaan awal P₁ · V₁', `101,3 kPa × ${BOYLE_V0_ML} mL`],
            ['Tekanan P₂', `${fmt(p, 1)} kPa (${fmt(p / 101.325, 2)} atm)`],
            ['P₂ · V₂', `${fmt(p * s.boyleVolumeMl, 0)} kPa·mL`],
          ]}
          note="Seret batang piston. Volume kecil → molekul lebih sering menumbuk dinding → tekanan naik."
        />
        <PVChart volume={s.boyleVolumeMl} samples={s.boyleSamples} />
      </>
    );
  }
  const atm = atmosphereAt(s.altitudeM);
  return (
    <>
      <Section title="Peristiwa">
        <Seg
          options={[
            { id: 'ketinggian', label: 'Ketinggian' },
            { id: 'angin', label: 'Angin Darat–Laut' },
            { id: 'balon', label: 'Balon Udara' },
            { id: 'gelembung', label: 'Gelembung Laut' },
          ]}
          value={s.atmosView}
          onChange={(v) => setBaro({ atmosView: v })}
        />
      </Section>
      {s.atmosView === 'ketinggian' && (
        <>
          <Slider
            label="Ketinggian dari Permukaan Laut"
            valueText={`${fmt(s.altitudeM)} m`}
            min={0}
            max={5000}
            step={50}
            value={s.altitudeM}
            onChange={(v) => setBaro({ altitudeM: v })}
          />
          <Readout
            title="Tekanan Atmosfer"
            rows={[
              ['Barometer raksa', `${fmt(atm.pressureCmHg, 1)} cmHg`],
              ['Tekanan', `${fmt(atm.pressurePa / 1000, 1)} kPa (${fmt(atm.pressureAtm, 2)} atm)`],
              ['Suhu udara', `${fmt(atm.temperatureC, 1)} °C`],
              ['Titik didih air', `${fmt(atm.boilingPointC, 1)} °C`],
              ['Aturan praktis (−1 cmHg/100 m)', `${fmt(atm.ruleOfThumbCmHg, 1)} cmHg`],
            ]}
            note="Makin tinggi, lapisan udara di atas makin tipis sehingga tekanan turun. Aturan praktis hanya cocok dekat permukaan laut."
          />
        </>
      )}
      {s.atmosView === 'angin' &&
        (() => {
          const b = seaLandBreeze(s.dayTime);
          return (
            <>
              <Seg
                options={[
                  { id: 'siang', label: 'Siang Hari' },
                  { id: 'malam', label: 'Malam Hari' },
                ]}
                value={s.dayTime}
                onChange={(v) => setBaro({ dayTime: v })}
              />
              <Readout
                title={b.wind === 'angin laut' ? 'Angin Laut (siang)' : 'Angin Darat (malam)'}
                rows={[
                  ['Suhu daratan', `${b.landC} °C`],
                  ['Suhu lautan', `${b.seaC} °C`],
                  ['Tekanan rendah di atas', b.lowOver],
                  ['Arah angin permukaan', b.direction > 0 ? 'laut → darat' : 'darat → laut'],
                ]}
                note="Udara di atas permukaan yang lebih panas memuai dan naik sehingga tekanannya rendah; udara bergerak dari tekanan tinggi ke tekanan rendah."
              />
            </>
          );
        })()}
      {s.atmosView === 'balon' &&
        (() => {
          const b = hotAirBalloon(s.balloonTempC);
          return (
            <>
              <Slider
                label="Suhu Udara dalam Balon"
                valueText={`${fmt(s.balloonTempC)} °C`}
                min={15}
                max={120}
                step={1}
                value={s.balloonTempC}
                onChange={(v) => setBaro({ balloonTempC: v })}
              />
              <Readout
                title={b.rises ? 'Balon Naik' : 'Balon Belum Naik'}
                formula="Fₐ = (ρ_luar − ρ_dalam) g V"
                tone={b.rises ? 'emerald' : 'amber'}
                rows={[
                  ['ρ udara luar', `${fmt(b.rhoOut, 3)} kg/m³`],
                  ['ρ udara dalam', `${fmt(b.rhoIn, 3)} kg/m³`],
                  ['Gaya angkat (2.800 m³)', `${fmt(b.liftN)} N`],
                  ['Berat balon + muatan', `${fmt(650 * G)} N`],
                  ['Gaya total', `${fmt(b.netN)} N`],
                ]}
                note="Pemanasan membuat udara memuai sehingga massa jenisnya turun."
              />
            </>
          );
        })()}
      {s.atmosView === 'gelembung' && (
        <Readout
          title="Gelembung dari Dasar Laut"
          formula="V ∝ 1 / P"
          rows={[0, 10, 20, 30].map((d) => {
            const b = bubbleAtDepth(d);
            return [`Kedalaman ${d} m`, `${fmtPa(b.pressurePa)} · r ${fmt(b.radiusMm, 1)} mm`] as [string, string];
          }).concat([['Gelembung diamati', `${fmt(s.bubbleDepthM, 1)} m · r ${fmt(bubbleAtDepth(s.bubbleDepthM).radiusMm, 1)} mm`]])}
          note="Mendekati permukaan, tekanan air berkurang sehingga gelembung udara memuai (Hukum Boyle)."
        />
      )}
    </>
  );
};

const BioPanel: React.FC = () => {
  const s = useBaro(ATM);
  if (s.bioSub === 'darah') {
    const bp = bloodPressure(s.plaquePct, s.heartRate);
    const phase = korotkoff(s.cuffMmHg, bp.systolic, bp.diastolic);
    const phaseText = {
      tertutup: 'Arteri tertutup manset — darah berhenti, tidak ada bunyi.',
      turbulen: 'Darah menyembur melewati celah: bunyi "dug" (Korotkoff) terdengar.',
      lancar: 'Aliran kembali lancar, bunyi menghilang.',
    }[phase];
    return (
      <>
        <Slider
          label="Penyempitan Pembuluh (Plak)"
          valueText={`${fmt(s.plaquePct)}%`}
          min={0}
          max={70}
          step={1}
          value={s.plaquePct}
          onChange={(v) => setBaro({ plaquePct: v })}
        />
        <Slider
          label="Denyut Jantung"
          valueText={`${fmt(s.heartRate)} bpm`}
          min={50}
          max={140}
          step={1}
          value={s.heartRate}
          onChange={(v) => setBaro({ heartRate: v })}
        />
        <Readout
          title={`Tekanan Darah: ${bp.category}`}
          tone={bp.category === 'Normal' ? 'emerald' : bp.category === 'Hipertensi' ? 'rose' : 'amber'}
          rows={[
            ['Sistolik (kontraksi)', `${fmt(bp.systolic)} mmHg`],
            ['Diastolik (relaksasi)', `${fmt(bp.diastolic)} mmHg`],
            ['Lumen tersisa', `${Math.round(bp.lumenFraction * 100)}% diameter`],
            ['Kecepatan di penyempitan', `${fmt(bp.speedRatio, 1)}× normal`],
          ]}
          note="Sistem peredaran tertutup: tekanan pompa jantung diteruskan ke seluruh pembuluh (Pascal). Penyempitan memaksa jantung memompa lebih kuat."
        />
        <Readout
          title={`Tensimeter: ${fmt(s.cuffMmHg)} mmHg`}
          tone="sky"
          rows={[['Fase', phase.toUpperCase()]]}
          note={phaseText}
        />
      </>
    );
  }
  const x = xylemTransport({
    rootPressure: s.rootPressure,
    capillary: s.capillary,
    transpiration: s.transpiration,
    sunlight: s.sunlight,
    humidity: s.humidity,
  });
  return (
    <>
      <Section title="Mekanisme Pengangkutan Air">
        <div className="space-y-1">
          <Toggle label="Tekanan Akar (osmosis)" on={s.rootPressure} onChange={(v) => setBaro({ rootPressure: v })} />
          <Toggle label="Kapilaritas Xilem (adhesi & kohesi)" on={s.capillary} onChange={(v) => setBaro({ capillary: v })} />
          <Toggle label="Daya Isap Daun (transpirasi)" on={s.transpiration} onChange={(v) => setBaro({ transpiration: v })} />
        </div>
      </Section>
      <Slider
        label="Intensitas Cahaya Matahari"
        valueText={`${Math.round(s.sunlight * 100)}%`}
        min={0}
        max={1}
        step={0.01}
        value={s.sunlight}
        onChange={(v) => setBaro({ sunlight: v })}
      />
      <Slider
        label="Kelembapan Udara"
        valueText={`${Math.round(s.humidity * 100)}%`}
        min={0}
        max={1}
        step={0.01}
        value={s.humidity}
        onChange={(v) => setBaro({ humidity: v })}
      />
      <Readout
        title="Daya Angkat Air (model sederhana)"
        tone="emerald"
        rows={[
          ['Tekanan akar', `${fmt(x.rootKPa)} kPa → ±${fmt(x.rootM, 1)} m`],
          ['Kapilaritas (pembuluh 20 µm)', `±${fmt(x.capM, 2)} m`],
          ['Tarikan transpirasi', `${fmt(x.pullMPa, 2)} MPa → ±${fmt(x.pullM, 0)} m`],
          ['Laju aliran relatif', `${Math.round(x.flow * 100)}%`],
        ]}
        note="Transpirasi di stomata menciptakan tekanan negatif yang menarik kolom air (kohesi) dari akar sampai daun."
      />
    </>
  );
};

/* ============================================================================
 * Sub-lab switchers + dock actions + log entries
 * ========================================================================== */

const SubSwitch: React.FC = () => {
  const m = useBaro((s) => s.activeModule);
  const hidroSub = useBaro((s) => s.hidroSub);
  const archSub = useBaro((s) => s.archSub);
  const udaraSub = useBaro((s) => s.udaraSub);
  const bioSub = useBaro((s) => s.bioSub);
  const pill = (active: boolean) =>
    `flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
      active ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-200/60'
    }`;
  const items: { key: string; label: string; active: boolean; on: () => void }[] =
    m === 'hidro'
      ? [
          { key: 'h', label: '2A Hidrostatis & Bendungan', active: hidroSub === 'hidrostatis', on: () => setBaro({ hidroSub: 'hidrostatis' }) },
          { key: 'b', label: '2B Bejana Berhubungan', active: hidroSub === 'bejana', on: () => setBaro({ hidroSub: 'bejana' }) },
          { key: 'p', label: '2C Dongkrak Hidrolik', active: hidroSub === 'pascal', on: () => setBaro({ hidroSub: 'pascal' }) },
        ]
      : m === 'archimedes'
        ? [
            { key: 'a', label: '3A Percobaan Archimedes', active: archSub === 'archimedes', on: () => setBaro({ archSub: 'archimedes' }) },
            { key: 't', label: '3B Teknologi Apung', active: archSub === 'teknologi', on: () => setBaro({ archSub: 'teknologi' }) },
          ]
        : m === 'udara'
          ? [
              { key: 'b', label: '4A Hukum Boyle', active: udaraSub === 'boyle', on: () => setBaro({ udaraSub: 'boyle' }) },
              { key: 'a', label: '4B Atmosfer & Alam', active: udaraSub === 'atmosfer', on: () => setBaro({ udaraSub: 'atmosfer' }) },
            ]
          : m === 'bio'
            ? [
                { key: 'd', label: '5A Peredaran Darah', active: bioSub === 'darah', on: () => setBaro({ bioSub: 'darah' }) },
                { key: 'x', label: '5B Xilem Tumbuhan', active: bioSub === 'xilem', on: () => setBaro({ bioSub: 'xilem' }) },
              ]
            : [];
  if (!items.length) return null;
  return (
    <div className="frosted-hud flex w-fit flex-wrap items-center gap-1 rounded-xl p-1">
      {items.map((it) => (
        <button key={it.key} type="button" onClick={it.on} className={pill(it.active)}>
          {it.label}
        </button>
      ))}
    </div>
  );
};

function buildLog(s: BaroState): Omit<import('../../store/baroStore').ObservationLog, 'id' | 'timestamp'> {
  switch (s.activeModule) {
    case 'padat': {
      const spec = SOLID_OBJECTS[s.padatObject];
      const c = spec.contacts[s.padatContact];
      const r = solidPressure(s.padatMassKg, c.areaCm2);
      return {
        module: '1. Tekanan Zat Padat',
        subLab: `${spec.name} — ${c.label}`,
        parameters: `m=${fmt(s.padatMassKg, 1)} kg, F=${fmt(r.forceN, 1)} N, A=${fmt(c.areaCm2, 2)} cm²`,
        measurement: `P = ${fmtPa(r.pressurePa)}`,
        conclusion: r.verdict,
      };
    }
    case 'hidro': {
      if (s.hidroSub === 'hidrostatis') {
        const f = FLUIDS[s.hidroFluid];
        const ph = hydrostatic(f.density, s.probeDepthCm / 100);
        return {
          module: '2A. Tekanan Hidrostatis',
          subLab: f.name,
          parameters: `rho=${fmt(f.density)} kg/m³, h=${fmt(s.probeDepthCm)} cm`,
          measurement: `Ph = ${fmtPa(ph)} (manometer ${fmt(manometerDeltaCm(ph), 1)} cm)`,
          conclusion: 'Tekanan hidrostatis sebanding dengan massa jenis dan kedalaman.',
        };
      }
      if (s.hidroSub === 'bejana') {
        const u = uTubeTwoLiquids(s.oilColumnCm);
        return s.bejanaMode === 'satu'
          ? {
              module: '2B. Bejana Berhubungan',
              subLab: 'Satu zat cair, 5 bentuk tabung',
              parameters: `Isi ${Math.round(s.bejanaFill * 100)}%`,
              measurement: 'Permukaan sejajar di semua tabung',
              conclusion: 'Zat cair sejenis dalam bejana berhubungan memiliki permukaan sama tinggi.',
            }
          : {
              module: '2B. Pipa U Dua Zat Cair',
              subLab: 'Air + minyak',
              parameters: `h minyak=${fmt(s.oilColumnCm, 1)} cm`,
              measurement: `h air=${fmt(u.waterAboveInterfaceCm, 1)} cm, selisih ${fmt(u.levelDifferenceCm, 1)} cm`,
              conclusion: 'rho1·h1 = rho2·h2; zat cair lebih ringan membentuk kolom lebih tinggi.',
            };
      }
      const p = pascal(s.pascalF1, s.pascalA1, s.pascalA2);
      return {
        module: '2C. Hukum Pascal',
        subLab: 'Dongkrak hidrolik',
        parameters: `F1=${fmt(s.pascalF1)} N, A1=${fmt(s.pascalA1)} cm², A2=${fmt(s.pascalA2)} cm²`,
        measurement: `P=${fmtPa(p.pressurePa)}, F2=${fmt(p.f2N)} N, ${p.canLift ? 'mobil terangkat' : 'tidak cukup'}`,
        conclusion: 'Tekanan pada zat cair tertutup diteruskan ke segala arah sama besar.',
      };
    }
    case 'archimedes': {
      if (s.archSub === 'archimedes') {
        const r = archimedes(s.archMaterial, s.archFluid, s.archDip);
        return {
          module: '3A. Hukum Archimedes',
          subLab: `${MATERIALS[s.archMaterial].name} dalam ${FLUIDS[s.archFluid].name}`,
          parameters: `Tercelup ${Math.round(r.submerged * 100)}%`,
          measurement: `wu=${fmt(r.weightAirN, 3)} N, wf=${fmt(r.weightFluidN, 3)} N, Vbt=${fmt(r.displacedCm3, 1)} cm³, Fa=${fmt(r.buoyancyN, 3)} N`,
          conclusion: `Benda ${r.state}; Fa = berat zat cair yang dipindahkan.`,
        };
      }
      const sub = submarine(s.ballastPct);
      return {
        module: '3B. Teknologi Apung',
        subLab: s.tekView === 'kapalSelam' ? 'Kapal selam' : 'Baja vs lambung kapal',
        parameters: `Ballast ${fmt(s.ballastPct, 1)}%`,
        measurement: `rho kapal=${fmt(sub.density)} kg/m³ → ${sub.state}`,
        conclusion: 'Mengatur massa jenis rata-rata menentukan terapung, melayang atau tenggelam.',
      };
    }
    case 'udara': {
      if (s.udaraSub === 'boyle') {
        const p = boylePressureKPa(s.boyleVolumeMl);
        return {
          module: '4A. Hukum Boyle',
          subLab: s.boyleApp === 'piston' ? 'Ruang piston' : s.boyleApp === 'suntik' ? 'Jarum suntik' : 'Pompa sepeda',
          parameters: `V=${fmt(s.boyleVolumeMl)} mL`,
          measurement: `P=${fmt(p, 1)} kPa, PV=${fmt(p * s.boyleVolumeMl)} kPa·mL`,
          conclusion: 'Pada suhu tetap, tekanan gas berbanding terbalik dengan volumenya.',
        };
      }
      const atm = atmosphereAt(s.altitudeM);
      return {
        module: '4B. Tekanan Atmosfer',
        subLab: s.atmosView,
        parameters: `Ketinggian ${fmt(s.altitudeM)} m, suhu balon ${fmt(s.balloonTempC)} °C, ${s.dayTime}`,
        measurement: `${fmt(atm.pressureCmHg, 1)} cmHg, air mendidih ${fmt(atm.boilingPointC, 1)} °C`,
        conclusion: 'Tekanan udara turun dengan ketinggian; perbedaan tekanan menggerakkan udara.',
      };
    }
    case 'bio': {
      if (s.bioSub === 'darah') {
        const bp = bloodPressure(s.plaquePct, s.heartRate);
        return {
          module: '5A. Peredaran Darah',
          subLab: 'Jantung, arteri & tensimeter',
          parameters: `Plak ${fmt(s.plaquePct)}%, denyut ${fmt(s.heartRate)} bpm`,
          measurement: `${fmt(bp.systolic)}/${fmt(bp.diastolic)} mmHg (${bp.category})`,
          conclusion: 'Penyempitan pembuluh menaikkan tekanan darah.',
        };
      }
      const x = xylemTransport(s);
      return {
        module: '5B. Transportasi Xilem',
        subLab: 'Akar–batang–daun',
        parameters: `Cahaya ${Math.round(s.sunlight * 100)}%, lembap ${Math.round(s.humidity * 100)}%`,
        measurement: `Akar ${fmt(x.rootM, 1)} m, kapiler ${fmt(x.capM, 2)} m, transpirasi ${fmt(x.pullM, 0)} m`,
        conclusion: 'Daya isap daun (transpirasi) adalah penggerak utama naiknya air.',
      };
    }
  }
}

/** One 10 cm stroke of the small piston: the large piston rises by A1/A2 × 10 cm (volume conservation). */
function pascalStroke(st: BaroState) {
  const p = pascal(st.pascalF1, st.pascalA1, st.pascalA2);
  if (!p.canLift) return st.pascalLiftCm;
  return Math.min(25, st.pascalLiftCm + p.liftPerCmPush * 10);
}

const Dock: React.FC = () => {
  const s = useBaro(ATM);
  const pumping = s.pascalPumping && s.activeModule === 'hidro' && s.hidroSub === 'pascal';
  useEffect(() => {
    if (!pumping) return;
    const id = window.setInterval(() => {
      const st = getBaro();
      const lift = pascalStroke(st);
      setBaro({ pascalStrokes: st.pascalStrokes + 1, pascalLiftCm: lift, pascalPumping: lift < 25 && pascal(st.pascalF1, st.pascalA1, st.pascalA2).canLift });
    }, 200);
    return () => window.clearInterval(id);
  }, [pumping]);
  const [logged, setLogged] = useState(false);
  const log = () => {
    actions.addLog(buildLog(getBaro()));
    setLogged(true);
    window.setTimeout(() => setLogged(false), 1500);
  };
  let ctx: React.ReactNode = null;
  if (s.activeModule === 'padat') {
    ctx = (
      <>
        <DockButton
          tone="dark"
          icon={s.padatPressed ? <ArrowUpFromLine className="h-3.5 w-3.5" /> : <ArrowDownToLine className="h-3.5 w-3.5" />}
          onClick={() => setBaro({ padatPressed: !s.padatPressed })}
        >
          {s.padatPressed ? 'Angkat Beban' : 'Letakkan Beban'}
        </DockButton>
        <DockButton icon={<Sparkles className="h-3.5 w-3.5" />} active={s.padatHeatmap} onClick={() => setBaro({ padatHeatmap: !s.padatHeatmap })}>
          Heatmap
        </DockButton>
      </>
    );
  } else if (s.activeModule === 'hidro') {
    if (s.hidroSub === 'hidrostatis')
      ctx = (
        <>
          <DockButton tone="sky" active={s.jetsOpen} icon={<Droplets className="h-3.5 w-3.5" />} onClick={() => setBaro({ jetsOpen: !s.jetsOpen })}>
            {s.jetsOpen ? 'Tutup Lubang' : 'Uji Pancuran'}
          </DockButton>
          <DockButton icon={<Waves className="h-3.5 w-3.5" />} active={s.damView} onClick={() => setBaro({ damView: !s.damView })}>
            Bendungan
          </DockButton>
        </>
      );
    else if (s.hidroSub === 'pascal') {
      ctx = (
        <>
          <DockButton
            tone="amber"
            icon={<MoveDown className="h-3.5 w-3.5" />}
            onClick={() => setBaro((st) => ({ pascalStrokes: st.pascalStrokes + 1, pascalLiftCm: pascalStroke(st) }))}
          >
            Tekan Piston
          </DockButton>
          <DockButton icon={<Gauge className="h-3.5 w-3.5" />} active={s.pascalPumping} onClick={() => setBaro({ pascalPumping: !s.pascalPumping })}>
            {s.pascalPumping ? 'Berhenti Pompa' : 'Pompa Otomatis'}
          </DockButton>
          <DockButton icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => setBaro({ pascalLiftCm: 0, pascalStrokes: 0, pascalPumping: false })}>
            Turunkan
          </DockButton>
        </>
      );
    }
  } else if (s.activeModule === 'archimedes') {
    if (s.archSub === 'archimedes')
      ctx = (
        <>
          <DockButton tone="dark" icon={<ArrowDownToLine className="h-3.5 w-3.5" />} onClick={() => setBaro({ archDip: 1 })}>
            Celupkan Penuh
          </DockButton>
          <DockButton icon={<ArrowUpFromLine className="h-3.5 w-3.5" />} onClick={() => setBaro({ archDip: 0 })}>
            Angkat
          </DockButton>
        </>
      );
    else if (s.tekView === 'kapalSelam') {
      const neutral = submarine(0).neutralPct;
      ctx = (
        <>
          <DockButton tone="sky" icon={<Droplets className="h-3.5 w-3.5" />} onClick={() => setBaro((st) => ({ ballastPct: Math.min(100, st.ballastPct + 10) }))}>
            Buka Katup Ballast
          </DockButton>
          <DockButton icon={<Wind className="h-3.5 w-3.5" />} onClick={() => setBaro((st) => ({ ballastPct: Math.max(0, st.ballastPct - 10) }))}>
            Semburkan Udara
          </DockButton>
          <DockButton icon={<Gauge className="h-3.5 w-3.5" />} onClick={() => setBaro({ ballastPct: Math.round(neutral * 2) / 2 })}>
            Trim Melayang
          </DockButton>
        </>
      );
    }
  } else if (s.activeModule === 'udara') {
    if (s.udaraSub === 'boyle')
      ctx = (
        <>
          <DockButton tone="sky" icon={<Hand className="h-3.5 w-3.5" />} onClick={actions.recordBoyleSample}>
            Catat Titik P–V
          </DockButton>
          {s.boyleSamples.length > 0 && (
            <DockButton icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setBaro({ boyleSamples: [] })}>
              Hapus Titik
            </DockButton>
          )}
        </>
      );
  } else if (s.activeModule === 'bio' && s.bioSub === 'darah') {
    ctx = (
      <>
        <DockButton
          tone="rose"
          icon={<HeartPulse className="h-3.5 w-3.5" />}
          onClick={() => setBaro((st) => ({ cuffMmHg: Math.min(200, st.cuffMmHg + 20), cuffDeflating: false }))}
        >
          Pompa Tensimeter
        </DockButton>
        <DockButton icon={<Wind className="h-3.5 w-3.5" />} active={s.cuffDeflating} onClick={() => setBaro({ cuffDeflating: !s.cuffDeflating })}>
          {s.cuffDeflating ? 'Tutup Katup' : 'Buka Katup'}
        </DockButton>
      </>
    );
  }
  return (
    <div className="pointer-events-none flex justify-center">
      <div className="frosted-hud pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-2xl p-1.5">
        {ctx}
        <DockButton icon={<Compass className="h-3.5 w-3.5" />} active={s.showVectors} onClick={() => setBaro({ showVectors: !s.showVectors })}>
          Vektor
        </DockButton>
        <button
          type="button"
          onClick={log}
          className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
        >
          <BookmarkPlus className="h-3.5 w-3.5" />
          {logged ? 'Tercatat!' : 'Catat ke Tabel'}
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * HUD root
 * ========================================================================== */

const INSPECTOR_TITLES: Record<ModuleId, string> = {
  padat: 'Lab Tekanan Zat Padat (TP 1)',
  hidro: 'Hidrostatis, Bejana & Pascal',
  archimedes: 'Archimedes & Teknologi Apung',
  udara: 'Tekanan Udara & Hukum Boyle',
  bio: 'Bio-Fluida (TP 6)',
};

export const BaroHud: React.FC = () => {
  const showHud = useBaro((s) => s.showHud);
  const activeModule = useBaro((s) => s.activeModule);
  const cameraPreset = useBaro((s) => s.cameraPreset);
  const quality = useBaro((s) => s.quality);
  const logCount = useBaro((s) => s.logs.length);
  const [open, setOpen] = useState(true);

  if (!showHud) {
    return (
      <div className="no-print pointer-events-none fixed inset-0 z-30 flex items-start justify-end p-4">
        <button
          type="button"
          onClick={() => setBaro({ showHud: true })}
          className="frosted-hud pointer-events-auto flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-white"
        >
          <Eye className="h-4 w-4 text-sky-600" />
          Tampilkan HUD
        </button>
      </div>
    );
  }

  const fullscreen = () => {
    if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.();
    else void document.exitFullscreen?.();
  };

  return (
    <div className="no-print pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-3 sm:p-4">
      {/* Top bar */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="pointer-events-auto flex flex-col gap-2">
          <div className="frosted-hud flex flex-wrap items-center gap-1 rounded-2xl p-1.5">
            <div className="mr-1 flex items-center gap-1.5 px-2.5 py-1 text-xs font-extrabold tracking-tight text-slate-900">
              <Gauge className="h-4 w-4 text-sky-600" />
              <span>Simulasi Tekanan Zat, Fluida & Hukum Pascal</span>
            </div>
            {MODULES.map((m, i) => (
              <button
                key={m.id}
                type="button"
                onClick={() => actions.setModule(m.id)}
                title={m.tp}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  activeModule === m.id ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                }`}
              >
                {i + 1}. {m.label}
              </button>
            ))}
          </div>
          <SubSwitch />
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <div className="frosted-hud flex items-center gap-0.5 rounded-xl p-1 text-xs font-semibold">
            <Compass className="mx-1.5 h-3.5 w-3.5 text-slate-500" />
            {(
              [
                { id: 'front', label: 'Depan' },
                { id: 'iso', label: 'Isometrik' },
                { id: 'cutaway', label: 'Cutaway' },
              ] as const
            ).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => actions.setCamera(c.id)}
                className={`rounded-lg px-2 py-1 transition ${cameraPreset === c.id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-200/70'}`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <div className="frosted-hud flex items-center gap-0.5 rounded-xl p-1 text-xs font-semibold">
            <Sparkles className="mx-1.5 h-3.5 w-3.5 text-slate-500" />
            {(
              [
                { id: 'high', label: 'High PBR' },
                { id: 'balanced', label: 'Balanced' },
                { id: 'lite', label: 'Lite' },
              ] as const
            ).map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => setBaro({ quality: q.id })}
                className={`rounded-lg px-2 py-1 transition ${quality === q.id ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-200/70'}`}
              >
                {q.label}
              </button>
            ))}
          </div>
          <div className="frosted-hud flex items-center gap-1 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setBaro({ showLogModal: true })}
              className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200/60"
            >
              <Table2 className="h-3.5 w-3.5 text-sky-600" />
              <span className="hidden sm:inline">Tabel Data</span>
              <span className="rounded-full bg-sky-100 px-1.5 font-mono-tech text-[10px] font-bold text-sky-800">{logCount}</span>
            </button>
            <button type="button" onClick={actions.resetModule} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200/60" title="Reset Modul">
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={fullscreen} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200/60" title="Layar Penuh">
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={() => setBaro({ showHud: false })} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200/60" title="Sembunyikan HUD">
              <EyeOff className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Right inspector */}
      <div className="pointer-events-none absolute right-4 top-24 bottom-24 flex items-start">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="frosted-hud pointer-events-auto mr-2 mt-2 rounded-lg p-1.5 text-slate-600 hover:bg-white"
          title={open ? 'Tutup Inspector' : 'Buka Inspector'}
        >
          {open ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
        {open && (
          <div
            className="pointer-events-auto flex max-h-full w-[320px] flex-col overflow-hidden rounded-2xl border border-white/60 shadow-xl"
            style={{ background: 'rgba(255,255,255,0.85)', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)' }}
          >
            <div className="border-b border-slate-200/70 px-4 py-2.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-800">
              {INSPECTOR_TITLES[activeModule]}
            </div>
            <div className="lab-scroll space-y-3 overflow-y-auto px-4 py-3">
              {activeModule === 'padat' && <PadatPanel />}
              {activeModule === 'hidro' && <HidroPanel />}
              {activeModule === 'archimedes' && <ArchPanel />}
              {activeModule === 'udara' && <UdaraPanel />}
              {activeModule === 'bio' && <BioPanel />}
            </div>
          </div>
        )}
      </div>

      <Dock />
    </div>
  );
};
