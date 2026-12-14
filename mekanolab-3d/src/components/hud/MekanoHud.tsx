import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookmarkPlus,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  Gauge,
  Maximize2,
  Minimize2,
  MoveRight,
  Pause,
  Play,
  RotateCcw,
  Ruler,
  SkipForward,
  Sparkles,
  Table2,
} from 'lucide-react';
import {
  EnergySubId,
  LabKmSubId,
  QualityPreset,
  SimSpeed,
  useMekano,
  WorkSubId,
} from '../../store/MekanoContext';
import {
  computeEnergyChain,
  computeInclinedPlaneMA,
  computeLeverBalance,
  computeMechanicalEnergy,
  computePhotosynthesis,
  computePowerComparison,
  computePulleyMA,
  computeWorkScenario,
  ENERGY_FORM_COLORS,
  EnergyConverterId,
  EnergyOutputId,
  EnergySourceId,
  MechanicalArenaId,
  ModuleId,
  PulleyMATypeId,
  SIMPLE_MACHINE_CATALOG,
  SimpleMachineStationId,
  WORK_SCENARIO_META,
  WorkScenarioId,
} from '../../physics/mekanoEngine';

/* ============================================================================
 * Studio HUD Design Primitives (matched with BaroFluid 3D / MateriLab 3D)
 * ========================================================================== */

const MODULES: { id: ModuleId; label: string; tp: string }[] = [
  { id: 'usaha', label: 'Usaha & Daya', tp: 'TP 1–4' },
  { id: 'energi', label: 'Energi', tp: 'TP 5–7' },
  { id: 'pesawat', label: 'Pesawat Sederhana', tp: 'TP 8' },
  { id: 'lab_km', label: 'Lab KM', tp: 'TP 9' },
];

const INSPECTOR_TITLES: Record<ModuleId, string> = {
  usaha: 'Lab Usaha, Gaya & Daya (TP 1–4)',
  energi: 'Transformasi Energi & Fotosintesis (TP 5–7)',
  pesawat: 'Eksplorasi Pesawat Sederhana (TP 8)',
  lab_km: 'Lab Keuntungan Mekanik Kuantitatif (TP 9)',
};

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="space-y-1.5">
    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{title}</div>
    {children}
  </div>
);

const Seg = <T extends string>({
  options,
  value,
  onChange,
  tone = 'sky',
  cols,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  tone?: 'sky' | 'slate';
  cols?: number;
}) => (
  <div
    className="grid gap-1"
    style={{ gridTemplateColumns: `repeat(${cols ?? Math.min(options.length, 3)}, minmax(0, 1fr))` }}
  >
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
    className="flex w-full items-center justify-between rounded-lg bg-slate-100/80 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-200/80"
  >
    <span>{label}</span>
    <span className={`relative h-4 w-7 rounded-full transition ${on ? 'bg-sky-600' : 'bg-slate-300'}`}>
      <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all ${on ? 'left-3.5' : 'left-0.5'}`} />
    </span>
  </button>
);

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

const LiveEnergyMiniChart: React.FC<{ epJ: number; ekJ: number; thermalJ: number; emJ: number }> = ({
  epJ,
  ekJ,
  thermalJ,
  emJ,
}) => {
  const total = Math.max(1, emJ);
  const epFrac = epJ / total;
  const ekFrac = ekJ / total;
  const thFrac = thermalJ / total;
  const C = 2 * Math.PI * 20;
  const epDash = epFrac * C;
  const ekDash = ekFrac * C;
  const thDash = thFrac * C;

  return (
    <div className="rounded-xl border border-slate-200 bg-white/85 p-2.5 text-[11px]">
      <div className="mb-2 flex items-center justify-between font-bold text-slate-800">
        <span>Diagram Energi Mekanik</span>
        <span className="font-mono-tech text-slate-600">Em = {emJ} J</span>
      </div>
      <div className="flex items-center gap-3">
        <div className="flex-1 space-y-1.5">
          {[
            { label: 'Ep', val: epJ, frac: epFrac, cls: 'bg-blue-500', txt: 'text-blue-700' },
            { label: 'Ek', val: ekJ, frac: ekFrac, cls: 'bg-emerald-500', txt: 'text-emerald-700' },
            { label: 'Kalor', val: thermalJ, frac: thFrac, cls: 'bg-orange-500', txt: 'text-orange-700' },
          ].map((b) => (
            <div key={b.label} className="space-y-0.5">
              <div className="flex justify-between font-mono-tech text-[10px]">
                <span className={`font-bold ${b.txt}`}>{b.label}</span>
                <span>{b.val} J</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div className={`h-full ${b.cls}`} style={{ width: `${Math.round(b.frac * 100)}%` }} />
              </div>
            </div>
          ))}
        </div>
        <svg viewBox="0 0 54 54" className="h-14 w-14 shrink-0 -rotate-90">
          <circle cx="27" cy="27" r="20" fill="none" stroke="#e2e8f0" strokeWidth="10" />
          <circle cx="27" cy="27" r="20" fill="none" stroke="#3b82f6" strokeWidth="10" strokeDasharray={`${epDash} ${C}`} />
          <circle
            cx="27"
            cy="27"
            r="20"
            fill="none"
            stroke="#10b981"
            strokeWidth="10"
            strokeDasharray={`${ekDash} ${C}`}
            strokeDashoffset={-epDash}
          />
          <circle
            cx="27"
            cy="27"
            r="20"
            fill="none"
            stroke="#f97316"
            strokeWidth="10"
            strokeDasharray={`${thDash} ${C}`}
            strokeDashoffset={-(epDash + ekDash)}
          />
        </svg>
      </div>
    </div>
  );
};

/* ============================================================================
 * Main HUD Root
 * ========================================================================== */

export const MekanoHud: React.FC = () => {
  const ctx = useMekano();
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [loggedToast, setLoggedToast] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleFullscreen = async () => {
    try {
      if (document.fullscreenEnabled && !document.fullscreenElement && document.documentElement.requestFullscreen) {
        await Promise.race([
          document.documentElement.requestFullscreen(),
          new Promise<void>((r) => window.setTimeout(r, 200)),
        ]);
        if (document.fullscreenElement) return;
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await Promise.race([
          document.exitFullscreen(),
          new Promise<void>((r) => window.setTimeout(r, 200)),
        ]);
        if (!document.fullscreenElement) return;
      }
    } catch {
      // Fallback for embedded previews
    }
    const nextFocus = !focusMode;
    setFocusMode(nextFocus);
    setInspectorOpen(!nextFocus);
  };

  const workRes = useMemo(
    () =>
      computeWorkScenario({
        scenario: ctx.workScenario,
        pushForceN: ctx.pushForceN,
        angleDeg: ctx.angleDeg,
        frictionN: ctx.frictionN,
        massKg: ctx.workMassKg,
        distanceM: ctx.workDistanceM,
      }),
    [ctx.workScenario, ctx.pushForceN, ctx.angleDeg, ctx.frictionN, ctx.workMassKg, ctx.workDistanceM],
  );

  const powerRes = useMemo(
    () =>
      computePowerComparison({
        massKg: ctx.workMassKg,
        heightM: ctx.powerHeightM,
        timeSlowS: ctx.powerTimeSlowS,
        timeFastS: ctx.powerTimeFastS,
      }),
    [ctx.workMassKg, ctx.powerHeightM, ctx.powerTimeSlowS, ctx.powerTimeFastS],
  );

  const chainRes = useMemo(
    () => computeEnergyChain(ctx.energySource, ctx.energyConverter, ctx.energyOutput),
    [ctx.energySource, ctx.energyConverter, ctx.energyOutput],
  );

  const mechRes = useMemo(
    () =>
      computeMechanicalEnergy({
        arena: ctx.mechArena,
        massKg: ctx.mechMassKg,
        initialHeightM: ctx.mechHeightM,
        gravity: ctx.mechGravity,
        phase01: ctx.liveMechPhase,
        frictionOn: ctx.mechFrictionOn,
        decayCycles: ctx.liveDecayCycles,
      }),
    [ctx.mechArena, ctx.mechMassKg, ctx.mechHeightM, ctx.mechGravity, ctx.liveMechPhase, ctx.mechFrictionOn, ctx.liveDecayCycles],
  );

  const photoRes = useMemo(
    () => computePhotosynthesis({ lightPct: ctx.lightPct, waterPct: ctx.waterPct, co2Pct: ctx.co2Pct }),
    [ctx.lightPct, ctx.waterPct, ctx.co2Pct],
  );

  const machineSpec =
    SIMPLE_MACHINE_CATALOG.find((m) => m.id === ctx.selectedExampleId) ?? SIMPLE_MACHINE_CATALOG[0];

  const leverRes = useMemo(
    () =>
      computeLeverBalance({
        loadWeightN: ctx.leverLoadN,
        loadArmCm: ctx.leverLoadArmCm,
        effortArmCm: ctx.leverEffortArmCm,
        appliedEffortN: ctx.leverEffortN,
      }),
    [ctx.leverLoadN, ctx.leverLoadArmCm, ctx.leverEffortArmCm, ctx.leverEffortN],
  );

  const inclineRes = useMemo(
    () =>
      computeInclinedPlaneMA({
        loadWeightN: ctx.leverLoadN,
        lengthM: ctx.inclineLengthM,
        heightM: ctx.inclineHeightM,
        frictionCoeff: ctx.inclineFrictionOn ? 0.18 : 0,
      }),
    [ctx.leverLoadN, ctx.inclineLengthM, ctx.inclineHeightM, ctx.inclineFrictionOn],
  );

  const pulleyRes = useMemo(
    () => computePulleyMA(ctx.pulleyLoadN, ctx.pulleyType, ctx.pulleyLiftM),
    [ctx.pulleyLoadN, ctx.pulleyType, ctx.pulleyLiftM],
  );

  const handleRecordTrial = () => {
    if (ctx.activeModule === 'usaha') {
      if (ctx.workSub === 'usaha') {
        ctx.addTrial({
          module: 'usaha',
          experimentType: `work_${ctx.workScenario}`,
          label: workRes.scenarioTitle,
          variables: `F=${ctx.pushForceN} N, theta=${workRes.appliedAngleDeg} deg, s=${workRes.actualDistanceM} m`,
          measurement: `W = ${workRes.workJ} J`,
          formulaSummary: workRes.formulaSteps[workRes.formulaSteps.length - 1],
          xLabel: 'Perpindahan s (m)',
          yLabel: 'Usaha W (J)',
          xValue: workRes.actualDistanceM,
          yValue: workRes.workJ,
        });
      } else {
        ctx.addTrial({
          module: 'usaha',
          experimentType: 'power_comparison',
          label: 'Perbandingan Daya Mesin B',
          variables: `W=${powerRes.workJ} J, t_A=${ctx.powerTimeSlowS} s, t_B=${ctx.powerTimeFastS} s`,
          measurement: `P_B = ${powerRes.powerFastW} W (P_A = ${powerRes.powerSlowW} W)`,
          formulaSummary: powerRes.formulaSteps[2],
          xLabel: 'Waktu t_B (s)',
          yLabel: 'Daya P_B (Watt)',
          xValue: ctx.powerTimeFastS,
          yValue: powerRes.powerFastW,
        });
      }
    } else if (ctx.activeModule === 'energi') {
      if (ctx.energySub === 'rantai') {
        ctx.addTrial({
          module: 'energi',
          experimentType: 'energy_chain',
          label: `${chainRes.stages[0].title} -> ${chainRes.stages[2].title}`,
          variables: `Masukan=${chainRes.inputPowerW} W, Efisiensi=${Math.round(chainRes.efficiency01 * 100)}%`,
          measurement: `Daya Berguna = ${chainRes.usefulPowerW} W`,
          formulaSummary: chainRes.energyEquation,
          xLabel: 'Efisiensi (%)',
          yLabel: 'Daya Berguna (W)',
          xValue: Math.round(chainRes.efficiency01 * 100),
          yValue: chainRes.usefulPowerW,
        });
      } else if (ctx.energySub === 'ek_ep') {
        ctx.addTrial({
          module: 'energi',
          experimentType: `mech_${ctx.mechArena}`,
          label: `Energi (${ctx.mechArena.replace('_', ' ')})`,
          variables: `m=${ctx.mechMassKg} kg, h=${mechRes.heightM} m, v=${mechRes.speedMs} m/s`,
          measurement: `Ep=${mechRes.epJ} J | Ek=${mechRes.ekJ} J`,
          formulaSummary: `Em = ${mechRes.emJ} J (Kalor=${mechRes.thermalJ} J)`,
          xLabel: 'Ketinggian h (m)',
          yLabel: 'Energi Kinetik Ek (J)',
          xValue: mechRes.heightM,
          yValue: mechRes.ekJ,
        });
      } else {
        ctx.addTrial({
          module: 'energi',
          experimentType: 'photosynthesis',
          label: 'Laju Fotosintesis Daun',
          variables: `Cahaya=${ctx.lightPct}%, Air=${ctx.waterPct}%, CO2=${ctx.co2Pct}%`,
          measurement: `Glukosa=${photoRes.glucoseRate} mg/jam (${photoRes.ratePct}%)`,
          formulaSummary: photoRes.energyFlowSummary,
          xLabel: 'Cahaya (%)',
          yLabel: 'Laju Fotosintesis (%)',
          xValue: ctx.lightPct,
          yValue: photoRes.ratePct,
        });
      }
    } else if (ctx.activeModule === 'pesawat') {
      ctx.addTrial({
        module: 'pesawat',
        experimentType: `explore_${ctx.machineStation}`,
        label: machineSpec.name,
        variables: machineSpec.subClass,
        measurement: machineSpec.parts.map((p) => p.label).join(', '),
        formulaSummary: machineSpec.usageNote,
        xLabel: 'Operasi (%)',
        yLabel: 'Jumlah Bagian',
        xValue: Math.round(ctx.machineOperation * 100),
        yValue: machineSpec.parts.length,
      });
    } else if (ctx.labKmSub === 'tuas') {
      ctx.addTrial({
        module: 'lab_km',
        experimentType: 'lever_mechanical_advantage',
        label: 'Lab Tuas',
        variables: `w=${ctx.leverLoadN} N, lb=${ctx.leverLoadArmCm} cm, lk=${ctx.leverEffortArmCm} cm`,
        measurement: `F=${ctx.leverEffortN} N | KM=${leverRes.mechanicalAdvantage}`,
        formulaSummary: leverRes.formulaSteps[2],
        xLabel: 'Lengan Kuasa lk (cm)',
        yLabel: 'Gaya Kuasa F (N)',
        xValue: ctx.leverEffortArmCm,
        yValue: ctx.leverEffortN,
        loadWeightN: ctx.leverLoadN,
        loadArmCm: ctx.leverLoadArmCm,
        effortArmCm: ctx.leverEffortArmCm,
        measuredEffortN: ctx.leverEffortN,
        mechanicalAdvantage: leverRes.mechanicalAdvantage,
        isBalanced: leverRes.isBalanced,
      });
    } else if (ctx.labKmSub === 'bidang_miring') {
      ctx.addTrial({
        module: 'lab_km',
        experimentType: 'inclined_plane_ma',
        label: 'Lab Bidang Miring',
        variables: `w=${ctx.leverLoadN} N, s=${ctx.inclineLengthM} m, h=${inclineRes.clampedHeightM} m`,
        measurement: `F=${inclineRes.actualEffortN} N | KM=${inclineRes.actualMA}`,
        formulaSummary: inclineRes.formulaSteps[0],
        xLabel: 'Panjang Papan s (m)',
        yLabel: 'Keuntungan Mekanik',
        xValue: ctx.inclineLengthM,
        yValue: inclineRes.actualMA,
      });
    } else {
      ctx.addTrial({
        module: 'lab_km',
        experimentType: 'pulley_ma',
        label: pulleyRes.title,
        variables: `w=${ctx.pulleyLoadN} N, h=${ctx.pulleyLiftM} m, Tali=${pulleyRes.supportingStrands}`,
        measurement: `F=${pulleyRes.effortN} N | KM=${pulleyRes.km}`,
        formulaSummary: pulleyRes.formulaSteps[1],
        xLabel: 'Jumlah Tali (KM)',
        yLabel: 'Gaya Kuasa F (N)',
        xValue: pulleyRes.km,
        yValue: pulleyRes.effortN,
      });
    }
    setLoggedToast(true);
    window.setTimeout(() => setLoggedToast(false), 1400);
  };

  if (!ctx.showHud) {
    return (
      <div className="no-print pointer-events-none fixed inset-0 z-30 flex items-start justify-end p-4">
        <button
          type="button"
          onClick={() => ctx.setShowHud(true)}
          className="frosted-hud pointer-events-auto flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-white"
        >
          <Eye className="h-4 w-4 text-sky-600" />
          Tampilkan HUD
        </button>
      </div>
    );
  }

  return (
    <div className="no-print pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-3 sm:p-4">
      {/* === TOP BAR === */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="pointer-events-auto flex flex-col gap-2">
          <div className="frosted-hud flex flex-wrap items-center gap-1 rounded-2xl p-1.5">
            <div className="mr-1 flex items-center gap-1.5 px-2.5 py-1 text-xs font-extrabold tracking-tight text-slate-900">
              <Gauge className="h-4 w-4 text-sky-600" />
              <span>Simulasi Usaha, Energi & Pesawat Sederhana</span>
            </div>
            {MODULES.map((m, i) => (
              <button
                key={m.id}
                type="button"
                onClick={() => ctx.setActiveModule(m.id)}
                title={m.tp}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  ctx.activeModule === m.id
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                }`}
              >
                {i + 1}. {m.label}
              </button>
            ))}
          </div>

          {/* Sub-Lab Switcher */}
          {ctx.activeModule === 'usaha' && (
            <div className="frosted-hud flex w-fit items-center gap-1 rounded-xl p-1">
              {(
                [
                  { id: 'usaha', label: '1A Usaha (W = F·s)' },
                  { id: 'daya', label: '1B Daya (P = W/t)' },
                ] as { id: WorkSubId; label: string }[]
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => ctx.setWorkSub(s.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    ctx.workSub === s.id ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-200/60'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}

          {ctx.activeModule === 'energi' && (
            <div className="frosted-hud flex w-fit flex-wrap items-center gap-1 rounded-xl p-1">
              {(
                [
                  { id: 'rantai', label: '2A Rantai Energi' },
                  { id: 'ek_ep', label: '2B Komparator Ek & Ep' },
                  { id: 'fotosintesis', label: '2C Fotosintesis' },
                ] as { id: EnergySubId; label: string }[]
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => ctx.setEnergySub(s.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    ctx.energySub === s.id ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-200/60'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}

          {ctx.activeModule === 'pesawat' && (
            <div className="frosted-hud flex w-fit flex-wrap items-center gap-1 rounded-xl p-1">
              {(
                [
                  { id: 'tuas', label: 'Tuas (Gol I–III)' },
                  { id: 'bidang_miring', label: 'Bidang Miring' },
                  { id: 'katrol', label: 'Katrol' },
                  { id: 'roda_berporos', label: 'Roda Berporos' },
                ] as { id: SimpleMachineStationId; label: string }[]
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => ctx.setMachineStation(s.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    ctx.machineStation === s.id ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-200/60'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}

          {ctx.activeModule === 'lab_km' && (
            <div className="frosted-hud flex w-fit items-center gap-1 rounded-xl p-1">
              {(
                [
                  { id: 'tuas', label: '4A Meja Tuas' },
                  { id: 'bidang_miring', label: '4B Bidang Miring' },
                  { id: 'katrol', label: '4C Meja Katrol' },
                ] as { id: LabKmSubId; label: string }[]
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => ctx.setLabKmSub(s.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    ctx.labKmSub === s.id ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-200/60'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Top-Right Studio Toolbar */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <div className="frosted-hud flex items-center gap-0.5 rounded-xl p-1 text-xs font-semibold">
            <Compass className="mx-1.5 h-3.5 w-3.5 text-slate-500" />
            {(
              [
                { id: 'front', label: 'Depan' },
                { id: 'iso', label: 'Isometrik' },
                { id: 'top', label: 'Atas' },
              ] as const
            ).map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => ctx.setCameraPreset(cam.id)}
                className={`rounded-lg px-2 py-1 transition ${
                  ctx.cameraPreset === cam.id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {cam.label}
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
              ] as { id: QualityPreset; label: string }[]
            ).map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => ctx.setQuality(q.id)}
                className={`rounded-lg px-2 py-1 transition ${
                  ctx.quality === q.id ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>

          <div className="frosted-hud flex items-center gap-1 rounded-xl p-1">
            <button
              type="button"
              onClick={() => ctx.setShowTools(!ctx.showTools)}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                ctx.showTools ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-700 hover:bg-slate-200/60'
              }`}
              title="Tampilkan Penggaris, Busur & Meteran Lab 3D"
            >
              <Ruler className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Alat Ukur</span>
            </button>

            <button
              type="button"
              onClick={() => ctx.setShowLogModal(true)}
              className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200/60"
            >
              <Table2 className="h-3.5 w-3.5 text-sky-600" />
              <span className="hidden sm:inline">Tabel Data</span>
              <span className="rounded-full bg-sky-100 px-1.5 font-mono-tech text-[10px] font-bold text-sky-800">
                {ctx.trials.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                ctx.resetCurrentModule();
                setFocusMode(false);
                setInspectorOpen(true);
              }}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200/60 hover:text-slate-900"
              title="Reset Modul"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={handleFullscreen}
              className={`rounded-lg p-1.5 transition ${
                isFullscreen || focusMode
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900'
              }`}
              title={isFullscreen || focusMode ? 'Keluar Layar Penuh' : 'Layar Penuh'}
            >
              {isFullscreen || focusMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => ctx.setShowHud(false)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200/60 hover:text-slate-900"
              title="Sembunyikan HUD"
            >
              <EyeOff className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* === RIGHT COLLAPSIBLE INSPECTOR (BaroFluid Style) === */}
      <div className="pointer-events-none absolute right-4 top-24 bottom-24 flex items-start">
        <button
          type="button"
          onClick={() => setInspectorOpen(!inspectorOpen)}
          className="frosted-hud pointer-events-auto mr-2 mt-2 rounded-lg p-1.5 text-slate-600 hover:bg-white"
          title={inspectorOpen ? 'Tutup Inspector' : 'Buka Inspector'}
        >
          {inspectorOpen ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>

        {inspectorOpen && (
          <aside
            className="pointer-events-auto flex max-h-full w-[320px] flex-col overflow-hidden rounded-2xl border border-white/60 shadow-xl"
            style={{ background: 'rgba(255,255,255,0.86)', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)' }}
          >
            <div className="border-b border-slate-200/70 px-4 py-2.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-800">
              {INSPECTOR_TITLES[ctx.activeModule]}
            </div>

            <div className="lab-scroll space-y-3 overflow-y-auto px-4 py-3">
              {/* MODUL 1A */}
              {ctx.activeModule === 'usaha' && ctx.workSub === 'usaha' && (
                <>
                  <Section title="1. Skenario Percobaan">
                    <Seg<WorkScenarioId>
                      cols={2}
                      options={(Object.keys(WORK_SCENARIO_META) as WorkScenarioId[]).map((sid) => ({
                        id: sid,
                        label: WORK_SCENARIO_META[sid].title,
                      }))}
                      value={ctx.workScenario}
                      onChange={ctx.setWorkScenario}
                    />
                  </Section>

                  <Section title="2. Parameter Gaya & Jarak">
                    <Slider
                      label="Gaya Dorong / Tarik (F)"
                      valueText={`${ctx.pushForceN} N`}
                      min={0}
                      max={200}
                      step={5}
                      value={ctx.pushForceN}
                      onChange={ctx.setPushForceN}
                    />
                    {ctx.workScenario === 'tarik_koper' && (
                      <Slider
                        label="Sudut Tarikan (θ)"
                        valueText={`${ctx.angleDeg}°`}
                        min={0}
                        max={85}
                        step={5}
                        value={ctx.angleDeg}
                        onChange={ctx.setAngleDeg}
                      />
                    )}
                    {(ctx.workScenario === 'dorong_kotak' || ctx.workScenario === 'tarik_koper') && (
                      <Slider
                        label="Gaya Gesek Lantai (f)"
                        valueText={`${ctx.frictionN} N`}
                        min={0}
                        max={100}
                        step={5}
                        value={ctx.frictionN}
                        onChange={ctx.setFrictionN}
                      />
                    )}
                    <Slider
                      label="Massa Benda (m)"
                      valueText={`${ctx.workMassKg} kg`}
                      min={2}
                      max={40}
                      step={1}
                      value={ctx.workMassKg}
                      onChange={ctx.setWorkMassKg}
                    />
                    <Slider
                      label="Target Perpindahan (s)"
                      valueText={`${ctx.workDistanceM} m`}
                      min={0}
                      max={20}
                      step={1}
                      value={ctx.workDistanceM}
                      onChange={ctx.setWorkDistanceM}
                    />
                  </Section>

                  <Readout
                    title="Hasil Usaha Mekanik"
                    formula="W = ΣF · s"
                    tone={workRes.isZeroWork ? 'amber' : 'sky'}
                    rows={[
                      ['Gaya efektif (F_eff)', `${workRes.effectiveForceN} N`],
                      ['Gaya lawan (f / w)', `${workRes.opposingForceN} N`],
                      ['Perpindahan aktual (s)', `${workRes.actualDistanceM} m`],
                      ['Usaha total (W)', `${workRes.workJ} J`],
                    ]}
                    note={workRes.isZeroWork ? workRes.zeroWorkReason : workRes.formulaSteps[workRes.formulaSteps.length - 1]}
                  />
                </>
              )}

              {/* MODUL 1B */}
              {ctx.activeModule === 'usaha' && ctx.workSub === 'daya' && (
                <>
                  <Section title="1. Beban & Ketinggian">
                    <Slider
                      label="Massa Beban (A & B)"
                      valueText={`${ctx.workMassKg} kg`}
                      min={2}
                      max={40}
                      step={1}
                      value={ctx.workMassKg}
                      onChange={ctx.setWorkMassKg}
                    />
                    <Slider
                      label="Ketinggian Angkat (h)"
                      valueText={`${ctx.powerHeightM} m`}
                      min={1}
                      max={10}
                      step={0.5}
                      value={ctx.powerHeightM}
                      onChange={ctx.setPowerHeightM}
                    />
                  </Section>

                  <Section title="2. Durasi Mesin Katrol">
                    <Slider
                      label="Waktu Mesin A (t_A)"
                      valueText={`${ctx.powerTimeSlowS} s`}
                      min={2}
                      max={20}
                      step={1}
                      value={ctx.powerTimeSlowS}
                      onChange={ctx.setPowerTimeSlowS}
                    />
                    <Slider
                      label="Waktu Mesin B (t_B)"
                      valueText={`${ctx.powerTimeFastS} s`}
                      min={1}
                      max={15}
                      step={0.5}
                      value={ctx.powerTimeFastS}
                      onChange={ctx.setPowerTimeFastS}
                    />
                  </Section>

                  <Readout
                    title="Perbandingan Daya"
                    formula="P = W / t"
                    tone="emerald"
                    rows={[
                      ['Usaha angkat (W = m·g·h)', `${powerRes.workJ} J`],
                      ['Daya Mesin A (P_A)', `${powerRes.powerSlowW} W`],
                      ['Daya Mesin B (P_B)', `${powerRes.powerFastW} W`],
                    ]}
                    note={powerRes.fasterLabel}
                  />
                </>
              )}

              {/* MODUL 2A */}
              {ctx.activeModule === 'energi' && ctx.energySub === 'rantai' && (
                <>
                  <Section title="1. Sumber Energi">
                    <Seg<EnergySourceId>
                      cols={3}
                      options={[
                        { id: 'matahari', label: 'Matahari' },
                        { id: 'air', label: 'Air' },
                        { id: 'angin', label: 'Angin' },
                        { id: 'baterai', label: 'Baterai' },
                        { id: 'bahan_bakar', label: 'B. Bakar' },
                      ]}
                      value={ctx.energySource}
                      onChange={ctx.setEnergySource}
                    />
                  </Section>

                  <Section title="2. Konverter">
                    <Seg<EnergyConverterId>
                      cols={2}
                      tone="slate"
                      options={[
                        { id: 'panel_surya', label: 'Panel Surya' },
                        { id: 'turbin_generator', label: 'Generator' },
                        { id: 'motor_listrik', label: 'Motor Listrik' },
                        { id: 'elemen_pemanas', label: 'Elemen Panas' },
                      ]}
                      value={ctx.energyConverter}
                      onChange={ctx.setEnergyConverter}
                    />
                  </Section>

                  <Section title="3. Output / Pengguna">
                    <Seg<EnergyOutputId>
                      cols={2}
                      options={[
                        { id: 'lampu', label: 'Lampu Pijar' },
                        { id: 'kipas', label: 'Kipas Angin' },
                        { id: 'speaker', label: 'Speaker' },
                        { id: 'pemanas_air', label: 'Pemanas Air' },
                      ]}
                      value={ctx.energyOutput}
                      onChange={ctx.setEnergyOutput}
                    />
                  </Section>

                  <Readout
                    title="Aliran & Efisiensi Energi"
                    tone={chainRes.compatible ? 'emerald' : 'rose'}
                    rows={
                      chainRes.compatible
                        ? [
                            ['Daya Masukan', `${chainRes.inputPowerW} W`],
                            ['Daya Berguna', `${chainRes.usefulPowerW} W`],
                            ['Rugi Kalor', `${chainRes.heatLossW} W`],
                            ['Efisiensi', `${Math.round(chainRes.efficiency01 * 100)}%`],
                          ]
                        : [['Status Rangkaian', 'Tidak Cocok']]
                    }
                    note={chainRes.compatible ? chainRes.energyEquation : chainRes.hint}
                  />

                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {Object.entries(ENERGY_FORM_COLORS).map(([k, v]) => (
                      <span
                        key={k}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700"
                      >
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: v.hex }} />
                        {v.label}
                      </span>
                    ))}
                  </div>
                </>
              )}

              {/* MODUL 2B */}
              {ctx.activeModule === 'energi' && ctx.energySub === 'ek_ep' && (
                <>
                  <Section title="1. Arena Eksperimen">
                    <Seg<MechanicalArenaId>
                      cols={3}
                      options={[
                        { id: 'skate_ramp', label: 'Lintasan U' },
                        { id: 'apel_jatuh', label: 'Apel Jatuh' },
                        { id: 'bandul', label: 'Bandul' },
                      ]}
                      value={ctx.mechArena}
                      onChange={ctx.setMechArena}
                    />
                  </Section>

                  <Section title="2. Parameter Mekanik">
                    <Slider
                      label="Massa Benda (m)"
                      valueText={`${ctx.mechMassKg} kg`}
                      min={1}
                      max={60}
                      step={1}
                      value={ctx.mechMassKg}
                      onChange={ctx.setMechMassKg}
                    />
                    <Slider
                      label="Ketinggian Awal (h₀)"
                      valueText={`${ctx.mechHeightM} m`}
                      min={1}
                      max={12}
                      step={0.5}
                      value={ctx.mechHeightM}
                      onChange={ctx.setMechHeightM}
                    />
                    <Seg<'9.8' | '10'>
                      cols={2}
                      tone="slate"
                      options={[
                        { id: '9.8', label: 'g = 9,8 m/s²' },
                        { id: '10', label: 'g = 10 m/s²' },
                      ]}
                      value={String(ctx.mechGravity) as '9.8' | '10'}
                      onChange={(v) => ctx.setMechGravity(v === '9.8' ? 9.8 : 10)}
                    />
                    <Toggle label="Gesekan & Rugi Kalor" on={ctx.mechFrictionOn} onChange={ctx.setMechFrictionOn} />
                  </Section>

                  {ctx.showEnergyChart && (
                    <LiveEnergyMiniChart
                      epJ={mechRes.epJ}
                      ekJ={mechRes.ekJ}
                      thermalJ={mechRes.thermalJ}
                      emJ={mechRes.emJ}
                    />
                  )}

                  <Readout
                    title="Kekekalan Energi Mekanik"
                    formula="Em = Ep + Ek"
                    rows={[
                      ['Ketinggian sesaat (h)', `${mechRes.heightM} m`],
                      ['Kecepatan sesaat (v)', `${mechRes.speedMs} m/s`],
                      ['Potensial (Ep)', `${mechRes.epJ} J`],
                      ['Kinetik (Ek)', `${mechRes.ekJ} J`],
                    ]}
                  />
                </>
              )}

              {/* MODUL 2C */}
              {ctx.activeModule === 'energi' && ctx.energySub === 'fotosintesis' && (
                <>
                  <Section title="1. Faktor Lingkungan">
                    <Slider
                      label="Intensitas Cahaya"
                      valueText={`${ctx.lightPct}%`}
                      min={0}
                      max={100}
                      step={5}
                      value={ctx.lightPct}
                      onChange={ctx.setLightPct}
                    />
                    <Slider
                      label="Pasokan Air (H₂O)"
                      valueText={`${ctx.waterPct}%`}
                      min={0}
                      max={100}
                      step={5}
                      value={ctx.waterPct}
                      onChange={ctx.setWaterPct}
                    />
                    <Slider
                      label="Konsentrasi CO₂"
                      valueText={`${ctx.co2Pct}%`}
                      min={0}
                      max={100}
                      step={5}
                      value={ctx.co2Pct}
                      onChange={ctx.setCo2Pct}
                    />
                  </Section>

                  <Readout
                    title="Laju Fotosintesis Daun"
                    formula="6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂"
                    tone={photoRes.isDark ? 'amber' : 'emerald'}
                    rows={[
                      ['Laju Relatif', `${photoRes.ratePct}%`],
                      ['Produksi Glukosa', `${photoRes.glucoseRate} mg/jam`],
                      ['Oksigen (O₂)', `${photoRes.o2Rate} mL/jam`],
                    ]}
                    note={photoRes.energyFlowSummary}
                  />
                </>
              )}

              {/* MODUL 3 */}
              {ctx.activeModule === 'pesawat' && (
                <>
                  <Section title="1. Pilih Contoh Alat">
                    <div className="grid grid-cols-2 gap-1">
                      {SIMPLE_MACHINE_CATALOG.filter((m) => m.station === ctx.machineStation).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => ctx.setSelectedExampleId(m.id)}
                          className={`rounded-lg px-2 py-1.5 text-left text-[11px] font-semibold transition ${
                            ctx.selectedExampleId === m.id
                              ? 'bg-sky-600 text-white shadow-sm'
                              : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/80'
                          }`}
                        >
                          {m.name}
                        </button>
                      ))}
                    </div>
                  </Section>

                  <Section title="2. Kendali Artikulasi">
                    <Slider
                      label="Operasikan Alat Manual"
                      valueText={`${Math.round(ctx.machineOperation * 100)}%`}
                      min={0}
                      max={1}
                      step={0.05}
                      value={ctx.machineOperation}
                      onChange={(v) => {
                        ctx.setIsPlaying(false);
                        ctx.setMachineOperation(v);
                      }}
                    />
                    <Toggle
                      label="Sorot Titik Tumpu / Beban / Kuasa"
                      on={ctx.highlightMachineParts}
                      onChange={ctx.setHighlightMachineParts}
                    />
                  </Section>

                  <Readout
                    title={machineSpec.name}
                    tone="sky"
                    rows={[
                      ['Klasifikasi', machineSpec.subClass],
                      ...machineSpec.parts.map((p): [string, string] => [p.label, p.detail]),
                    ]}
                    note={machineSpec.usageNote}
                  />
                </>
              )}

              {/* MODUL 4A */}
              {ctx.activeModule === 'lab_km' && ctx.labKmSub === 'tuas' && (
                <>
                  <Section title="1. Konfigurasi Tuas">
                    <Slider
                      label="Berat Beban (w)"
                      valueText={`${ctx.leverLoadN} N`}
                      min={20}
                      max={120}
                      step={5}
                      value={ctx.leverLoadN}
                      onChange={ctx.setLeverLoadN}
                    />
                    <Slider
                      label="Lengan Beban (lb)"
                      valueText={`${ctx.leverLoadArmCm} cm`}
                      min={10}
                      max={60}
                      step={5}
                      value={ctx.leverLoadArmCm}
                      onChange={ctx.setLeverLoadArmCm}
                    />
                    <Slider
                      label="Lengan Kuasa (lk)"
                      valueText={`${ctx.leverEffortArmCm} cm`}
                      min={10}
                      max={80}
                      step={5}
                      value={ctx.leverEffortArmCm}
                      onChange={ctx.setLeverEffortArmCm}
                    />
                    <Slider
                      label="Gaya Kuasa Neraca (F)"
                      valueText={`${ctx.leverEffortN} N`}
                      min={5}
                      max={150}
                      step={1}
                      value={ctx.leverEffortN}
                      onChange={ctx.setLeverEffortN}
                    />
                  </Section>

                  <button
                    type="button"
                    onClick={() => ctx.setLeverEffortN(Math.round(leverRes.requiredEffortN))}
                    className="w-full rounded-xl bg-slate-900 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-slate-800"
                  >
                    Setel Gaya Seimbang (F = {leverRes.requiredEffortN} N)
                  </button>

                  <Readout
                    title={leverRes.isBalanced ? 'Status: Seimbang (0°)' : `Status: Miring (${leverRes.tiltDeg}°)`}
                    formula="w · lb = F · lk"
                    tone={leverRes.isBalanced ? 'emerald' : 'amber'}
                    rows={[
                      ['Gaya seimbang ideal', `${leverRes.requiredEffortN} N`],
                      ['Keuntungan Mekanik (KM)', `${leverRes.mechanicalAdvantage}×`],
                      ['Torsi Beban vs Kuasa', `${leverRes.loadTorqueNcm} vs ${leverRes.effortTorqueNcm} N·cm`],
                    ]}
                  />
                </>
              )}

              {/* MODUL 4B */}
              {ctx.activeModule === 'lab_km' && ctx.labKmSub === 'bidang_miring' && (
                <>
                  <Section title="1. Geometri Bidang Miring">
                    <Slider
                      label="Berat Beban (w)"
                      valueText={`${ctx.leverLoadN} N`}
                      min={20}
                      max={120}
                      step={5}
                      value={ctx.leverLoadN}
                      onChange={ctx.setLeverLoadN}
                    />
                    <Slider
                      label="Panjang Papan (s)"
                      valueText={`${ctx.inclineLengthM.toFixed(1)} m`}
                      min={1.5}
                      max={5.0}
                      step={0.5}
                      value={ctx.inclineLengthM}
                      onChange={ctx.setInclineLengthM}
                    />
                    <Slider
                      label="Ketinggian (h)"
                      valueText={`${inclineRes.clampedHeightM} m`}
                      min={0.5}
                      max={2.5}
                      step={0.25}
                      value={ctx.inclineHeightM}
                      onChange={ctx.setInclineHeightM}
                    />
                    <Toggle
                      label="Permukaan Kasar (Gesekan μ = 0,18)"
                      on={ctx.inclineFrictionOn}
                      onChange={ctx.setInclineFrictionOn}
                    />
                  </Section>

                  <Readout
                    title="Hasil Bidang Miring"
                    formula="KM = s / h"
                    tone="sky"
                    rows={[
                      ['Sudut kemiringan (θ)', `${inclineRes.angleDeg}°`],
                      ['Gaya tarik terukur (F)', `${inclineRes.actualEffortN} N`],
                      ['KM Ideal vs Aktual', `${inclineRes.idealMA}× vs ${inclineRes.actualMA}×`],
                    ]}
                    note={inclineRes.formulaSteps[0]}
                  />
                </>
              )}

              {/* MODUL 4C */}
              {ctx.activeModule === 'lab_km' && ctx.labKmSub === 'katrol' && (
                <>
                  <Section title="1. Tipe Sistem Katrol">
                    <Seg<PulleyMATypeId>
                      cols={2}
                      options={[
                        { id: 'tetap', label: 'Tetap (KM=1)' },
                        { id: 'bebas', label: 'Bebas (KM=2)' },
                        { id: 'majemuk_3', label: 'Majemuk 3 Tali' },
                        { id: 'majemuk_4', label: 'Majemuk 4 Tali' },
                      ]}
                      value={ctx.pulleyType}
                      onChange={ctx.setPulleyType}
                    />
                  </Section>

                  <Section title="2. Beban & Tinggi Angkat">
                    <Slider
                      label="Berat Beban (w)"
                      valueText={`${ctx.pulleyLoadN} N`}
                      min={40}
                      max={240}
                      step={10}
                      value={ctx.pulleyLoadN}
                      onChange={ctx.setPulleyLoadN}
                    />
                    <Slider
                      label="Tinggi Angkat (h)"
                      valueText={`${ctx.pulleyLiftM.toFixed(1)} m`}
                      min={0.4}
                      max={2.4}
                      step={0.2}
                      value={ctx.pulleyLiftM}
                      onChange={ctx.setPulleyLiftM}
                    />
                  </Section>

                  <Readout
                    title={pulleyRes.title}
                    formula="F = w / KM"
                    tone="emerald"
                    rows={[
                      ['Jumlah tali penopang', `${pulleyRes.supportingStrands} tali`],
                      ['Keuntungan Mekanik (KM)', `${pulleyRes.km}×`],
                      ['Gaya tarik (F)', `${pulleyRes.effortN} N`],
                      ['Panjang tali ditarik', `${pulleyRes.ropePulledM} m`],
                    ]}
                  />
                </>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* === BOTTOM-CENTER FLOATING DOCK === */}
      <div className="pointer-events-none flex justify-center">
        <div className="frosted-hud pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-2xl p-1.5">
          <button
            type="button"
            onClick={() => ctx.setIsPlaying(!ctx.isPlaying)}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-white transition ${
              ctx.isPlaying ? 'bg-slate-900 hover:bg-slate-800' : 'bg-sky-600 hover:bg-sky-700'
            }`}
          >
            {ctx.isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {ctx.isPlaying ? 'Jeda' : 'Putar'}
          </button>

          <div className="flex items-center gap-0.5 rounded-xl bg-slate-100 p-0.5">
            {([0.25, 1, 2] as SimSpeed[]).map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => ctx.setSimSpeed(spd)}
                className={`rounded-lg px-2 py-1 font-mono-tech text-[11px] font-bold transition ${
                  ctx.simSpeed === spd ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={ctx.triggerStepForward}
            className="flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-200"
            title="Maju 1 Langkah"
          >
            <SkipForward className="h-3.5 w-3.5 text-sky-600" />
            Langkah +
          </button>

          <button
            type="button"
            onClick={() => ctx.setShowVectors(!ctx.showVectors)}
            className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
              ctx.showVectors ? 'bg-sky-600 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <MoveRight className="h-3.5 w-3.5" />
            Vektor
          </button>

          {ctx.activeModule === 'energi' && ctx.energySub === 'ek_ep' && (
            <button
              type="button"
              onClick={() => ctx.setShowEnergyChart(!ctx.showEnergyChart)}
              className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                ctx.showEnergyChart ? 'bg-amber-500 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Grafik
            </button>
          )}

          <button
            type="button"
            onClick={handleRecordTrial}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            {loggedToast ? 'Tercatat!' : 'Catat ke Tabel'}
          </button>
        </div>
      </div>
    </div>
  );
};
