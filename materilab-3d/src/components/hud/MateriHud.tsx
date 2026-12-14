import React, { useMemo, useState } from 'react';
import {
  Atom,
  Beaker,
  BookmarkPlus,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  Filter,
  Flame,
  Flashlight,
  Globe2,
  HeartPulse,
  Magnet,
  Maximize2,
  Microscope,
  Play,
  RotateCcw,
  RotateCw,
  Table2,
  Timer,
} from 'lucide-react';
import { useMateri } from '../../store/MateriContext';
import {
  COMPOUNDS_M1,
  CompoundM1Id,
  countElementsInCompound,
  DAILY_COMPOUNDS,
  DailyCompoundId,
  ELEMENTS_M1,
  ElementSampleId,
  evaluateImpactMetrics,
  evaluateMixture,
  evaluateQuickTest,
  evaluateSeparation,
  IMPACT_CASES,
  ImpactCaseId,
  MIXTURES_M1,
  MixtureM1Id,
  ModuleId,
  SEPARATION_CASES,
  SEPARATION_METHODS,
  SeparationCaseId,
  SeparationMethodId,
  SOLUTES,
  SoluteId,
  SOLVENTS,
  SolventId,
} from '../../chemistry/chemistryEngine';

const MODULES: { id: ModuleId; label: string }[] = [
  { id: 'partikel', label: '1. Partikel' },
  { id: 'senyawa', label: '2. Senyawa' },
  { id: 'campuran', label: '3. Campuran' },
  { id: 'pemisahan', label: '4. Pemisahan & Dampak' },
];

const SliderRow: React.FC<{
  label: string;
  valueText: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
}> = ({ label, valueText, min, max, step, value, onChange }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-xs">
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

/** Step-by-step guide + per-container conclusion for the heating test. */
const HeatTestCard: React.FC = () => {
  const ctx = useMateri();
  const step = ctx.heatStep;
  const rows: { label: string; kind: 'unsur' | 'senyawa' | 'campuran'; id: string; tone: string }[] = [
    { label: `Wadah 1 · ${ELEMENTS_M1[ctx.selectedElement].formula}`, kind: 'unsur', id: ctx.selectedElement, tone: 'text-sky-800' },
    { label: `Wadah 2 · ${COMPOUNDS_M1[ctx.selectedCompoundM1].formula}`, kind: 'senyawa', id: ctx.selectedCompoundM1, tone: 'text-violet-800' },
    { label: `Wadah 3 · ${MIXTURES_M1[ctx.selectedMixtureM1].formula}`, kind: 'campuran', id: ctx.selectedMixtureM1, tone: 'text-emerald-800' },
  ];
  const hints = [
    'Pembakar Bunsen dinyalakan di bawah ketiga wadah.',
    'Wadah dipanaskan. Perhatikan termometer: partikel bergerak makin cepat (lihat lensa).',
    'Amati: apakah zat terurai atau komponennya terpisah? Air mendidih tetap 100 °C.',
    'Hanya campuran yang komponennya bisa dipisah secara fisika (di sini: air garam).',
  ];
  return (
    <div className="space-y-2 rounded-xl bg-amber-50 p-2.5 text-[11px] leading-relaxed text-slate-700">
      <div className="flex items-center justify-between">
        <strong className="text-amber-900">Uji Pemanasan</strong>
        <span className="font-bold text-amber-700">Langkah {Math.min(step + 1, 4)}/4</span>
      </div>
      <ol className="grid grid-cols-4 gap-1">
        {['Nyalakan', 'Panaskan', 'Amati', 'Simpulkan'].map((s, i) => (
          <li
            key={s}
            className={`rounded-md px-1 py-1 text-center text-[10px] font-bold ${
              i < step ? 'bg-amber-200 text-amber-900' : i === step ? 'bg-amber-600 text-white' : 'bg-white text-slate-400'
            }`}
          >
            {i + 1}. {s}
          </li>
        ))}
      </ol>
      <p className="text-amber-900">{hints[Math.min(step, 3)]}</p>
      {step >= 3 && (
        <ul className="space-y-1.5 border-t border-amber-200 pt-2">
          {rows.map((r) => {
            const ev = evaluateQuickTest(r.kind, r.id as never, 'heat');
            return (
              <li key={r.label}>
                <span className={`font-bold ${r.tone}`}>{r.label}:</span>{' '}
                <span className={ev.separated ? 'font-bold text-emerald-700' : 'font-bold text-slate-500'}>
                  {ev.separated ? 'TERPISAH' : 'TIDAK terpisah/terurai'}
                </span>
                <span className="block text-slate-600">{ev.summary}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export const MateriHud: React.FC = () => {
  const ctx = useMateri();
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [loggedToast, setLoggedToast] = useState(false);

  const mixEval = useMemo(
    () => evaluateMixture(ctx.solvent, ctx.solute, ctx.scoops, ctx.isStirring, ctx.settleSec),
    [ctx.solvent, ctx.solute, ctx.scoops, ctx.isStirring, ctx.settleSec],
  );

  const dailySpec = DAILY_COMPOUNDS[ctx.selectedDailyCompound];
  const dailyCounts = useMemo(() => countElementsInCompound(dailySpec), [dailySpec]);
  const quickMixEval = useMemo(
    () => evaluateQuickTest('campuran', ctx.selectedMixtureM1, ctx.quickTest),
    [ctx.selectedMixtureM1, ctx.quickTest],
  );

  const sepEval = useMemo(
    () => evaluateSeparation(ctx.sepCase, ctx.sepMethod),
    [ctx.sepCase, ctx.sepMethod],
  );

  const impactMetrics = useMemo(
    () => evaluateImpactMetrics(ctx.impactCase, ctx.impactIntensity, ctx.mitigationLevel),
    [ctx.impactCase, ctx.impactIntensity, ctx.mitigationLevel],
  );

  const handleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  };

  const handleLogObservation = () => {
    if (ctx.activeModule === 'partikel') {
      ctx.addLog({
        module: '1. Lab Partikel',
        subLab: `${ctx.selectedElement} | ${ctx.selectedCompoundM1} | ${MIXTURES_M1[ctx.selectedMixtureM1].name}`,
        parameters: `Rasio Campuran: ${Math.round(ctx.mixtureRatio * 100)}%, Uji Cepat: ${ctx.quickTest}`,
        measurement: quickMixEval.separated ? 'Campuran Terpisah Secara Fisika' : 'Rasio Senyawa Terkunci',
        conclusion: quickMixEval.summary,
      });
    } else if (ctx.activeModule === 'senyawa') {
      ctx.addLog({
        module: '2. Bedah Senyawa',
        subLab: `${dailySpec.name} (${dailySpec.formula})`,
        parameters: Object.entries(dailyCounts)
          .map(([sym, info]) => `${sym}=${info.count}`)
          .join(', '),
        measurement: dailySpec.bondType,
        conclusion: dailySpec.humanUses,
      });
    } else if (ctx.activeModule === 'campuran') {
      ctx.addLog({
        module: '3. Lab Campuran',
        subLab: `${SOLUTES[ctx.solute].name} dalam ${ctx.solvent === 'air' ? 'Air' : 'Minyak'}`,
        parameters: `Takaran=${ctx.scoops}, Pengendapan=${ctx.settleSec}s, Tyndall=${ctx.tyndallOn ? 'On' : 'Off'}`,
        measurement: `${mixEval.categoryLabel} (Tyndall: ${mixEval.tyndallEffect})`,
        conclusion: mixEval.explanation,
      });
    } else if (ctx.m4View === 'pemisahan') {
      ctx.addLog({
        module: '4. Pemisahan Campuran',
        subLab: `${SEPARATION_CASES[ctx.sepCase].label} -> ${SEPARATION_METHODS[ctx.sepMethod].name}`,
        parameters: `Progres=${Math.round(ctx.sepProgress * 100)}%`,
        measurement: sepEval.effective ? `Berhasil (${sepEval.targetRecovered})` : 'Gagal / Tidak Efektif',
        conclusion: sepEval.microExplanation,
      });
    } else {
      const imp = IMPACT_CASES[ctx.impactCase];
      ctx.addLog({
        module: '4. Manfaat & Dampak',
        subLab: imp.title,
        parameters: `Intensitas=${Math.round(ctx.impactIntensity * 100)}%, Mitigasi=${Math.round(ctx.mitigationLevel * 100)}%`,
        measurement: `Skor Kualitas: ${impactMetrics.qualityScorePct}% (${impactMetrics.statusLabel})`,
        conclusion: imp.mechanism,
      });
    }
    setLoggedToast(true);
    window.setTimeout(() => setLoggedToast(false), 1600);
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
        {/* Top-Left Module Pill + Sub-Switcher */}
        <div className="pointer-events-auto flex flex-col gap-2">
          <div className="frosted-hud flex flex-wrap items-center gap-1 rounded-2xl p-1.5">
            <div className="mr-1 flex items-center gap-1.5 px-2.5 py-1 text-xs font-extrabold tracking-tight text-slate-900">
              <Atom className="h-4 w-4 text-sky-600" />
              <span>Simulasi Klasifikasi Unsur, Senyawa & Campuran</span>
            </div>
            {MODULES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => ctx.setActiveModule(m.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  ctx.activeModule === m.id
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Sub-Lab Pill */}
          {ctx.activeModule === 'senyawa' && (
            <div className="frosted-hud flex w-fit flex-wrap items-center gap-1 rounded-xl p-1">
              {(Object.keys(DAILY_COMPOUNDS) as DailyCompoundId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => ctx.setSelectedDailyCompound(id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    ctx.selectedDailyCompound === id
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-600 hover:bg-slate-200/60'
                  }`}
                >
                  {DAILY_COMPOUNDS[id].formula}
                </button>
              ))}
            </div>
          )}

          {ctx.activeModule === 'pemisahan' && (
            <div className="frosted-hud flex w-fit items-center gap-1 rounded-xl p-1">
              <button
                type="button"
                onClick={() => ctx.setM4View('pemisahan')}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  ctx.m4View === 'pemisahan' ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-200/60'
                }`}
              >
                <Filter className="h-3.5 w-3.5" />
                5 Metode Pemisahan (TP 5)
              </button>
              <button
                type="button"
                onClick={() => ctx.setM4View('dampak')}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  ctx.m4View === 'dampak' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-200/60'
                }`}
              >
                <Globe2 className="h-3.5 w-3.5" />
                Manfaat & Dampak (TP 6)
              </button>
            </div>
          )}
        </div>

        {/* Top-Right Compact Toolbar */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <div className="frosted-hud flex items-center gap-0.5 rounded-xl p-1 text-xs font-semibold">
            <Compass className="mx-1.5 h-3.5 w-3.5 text-slate-500" />
            {(
              [
                { id: 'iso', label: 'Isometrik' },
                { id: 'front', label: 'Depan' },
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

          <div className="frosted-hud flex items-center gap-1 rounded-xl p-1">
            <button
              type="button"
              onClick={() => ctx.setMicroView(!ctx.microView)}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                ctx.microView ? 'bg-sky-600 text-white' : 'text-slate-700 hover:bg-slate-200/60'
              }`}
              title="Lensa Partikel (Micro-View)"
            >
              <Microscope className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Lensa Partikel</span>
            </button>

            <button
              type="button"
              onClick={() => ctx.setShowLogModal(true)}
              className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200/60"
            >
              <Table2 className="h-3.5 w-3.5 text-sky-600" />
              <span className="hidden sm:inline">Tabel Data</span>
              <span className="rounded-full bg-sky-100 px-1.5 font-mono-tech text-[10px] font-bold text-sky-800">
                {ctx.logs.length}
              </span>
            </button>

            <button
              type="button"
              onClick={ctx.resetCurrentModule}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200/60 hover:text-slate-900"
              title="Reset Modul"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={handleFullscreen}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200/60 hover:text-slate-900"
              title="Layar Penuh"
            >
              <Maximize2 className="h-3.5 w-3.5" />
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

      {/* === RIGHT COLLAPSIBLE INSPECTOR === */}
      <div className="my-auto flex justify-end">
        <div className="pointer-events-auto flex items-start gap-1.5">
          <button
            type="button"
            onClick={() => setInspectorOpen(!inspectorOpen)}
            className="frosted-hud mt-2 rounded-xl p-2 text-slate-700 hover:bg-white"
            title={inspectorOpen ? 'Tutup Inspector' : 'Buka Inspector'}
          >
            {inspectorOpen ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>

          {inspectorOpen && (
            <aside className="frosted-hud lab-scroll max-h-[68vh] w-[312px] space-y-3.5 overflow-y-auto rounded-2xl p-4">
              {/* MODUL 1 INSPECTOR */}
              {ctx.activeModule === 'partikel' && (
                <>
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                      Komparator 3 Wadah (TP 1)
                    </h3>
                    <Atom className="h-4 w-4 text-sky-600" />
                  </div>

                  {/* Selectors for the 3 vessels */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-sky-800">Wadah 1 — Unsur Murni</span>
                    <div className="grid grid-cols-4 gap-1">
                      {(Object.keys(ELEMENTS_M1) as ElementSampleId[]).map((id) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => ctx.setSelectedElement(id)}
                          className={`rounded-lg py-1 text-xs font-bold ${
                            ctx.selectedElement === id
                              ? 'bg-sky-600 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {id}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-violet-800">Wadah 2 — Senyawa (Rasio Terkunci)</span>
                    <div className="grid grid-cols-3 gap-1">
                      {(Object.keys(COMPOUNDS_M1) as CompoundM1Id[]).map((id) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => ctx.setSelectedCompoundM1(id)}
                          className={`rounded-lg py-1 text-xs font-bold ${
                            ctx.selectedCompoundM1 === id
                              ? 'bg-violet-600 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {id}
                        </button>
                      ))}
                    </div>
                    <p className="rounded-lg bg-violet-50 px-2.5 py-1.5 text-[11px] text-violet-900">
                      <strong>{COMPOUNDS_M1[ctx.selectedCompoundM1].lockedRatioText}:</strong>{' '}
                      {COMPOUNDS_M1[ctx.selectedCompoundM1].propertyComparison}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-emerald-800">Wadah 3 — Campuran (Rasio Bebas)</span>
                    <div className="grid grid-cols-3 gap-1">
                      {(Object.keys(MIXTURES_M1) as MixtureM1Id[]).map((id) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => ctx.setSelectedMixtureM1(id)}
                          className={`rounded-lg px-1.5 py-1 text-[11px] font-bold ${
                            ctx.selectedMixtureM1 === id
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {MIXTURES_M1[id].formula}
                        </button>
                      ))}
                    </div>
                    <SliderRow
                      label={MIXTURES_M1[ctx.selectedMixtureM1].ratioLabel}
                      valueText={`${Math.round(ctx.mixtureRatio * 100)}%`}
                      min={0.15}
                      max={0.85}
                      step={0.05}
                      value={ctx.mixtureRatio}
                      onChange={ctx.setMixtureRatio}
                    />
                  </div>

                  {ctx.quickTest === 'heat' ? (
                    <HeatTestCard />
                  ) : (
                    <div className="rounded-xl bg-slate-100 p-2.5 text-[11px] leading-relaxed text-slate-700">
                      <strong>Hasil Uji ({ctx.quickTest === 'none' ? 'Siap' : 'magnet'}):</strong> {quickMixEval.summary}
                    </div>
                  )}
                </>
              )}

              {/* MODUL 2 INSPECTOR */}
              {ctx.activeModule === 'senyawa' && (
                <>
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                      Bedah Senyawa (TP 2)
                    </h3>
                    <button
                      type="button"
                      onClick={() => ctx.setAutoRotateMolecule(!ctx.autoRotateMolecule)}
                      className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                        ctx.autoRotateMolecule ? 'bg-sky-100 text-sky-800' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {ctx.autoRotateMolecule ? 'Putar: On' : 'Putar: Off'}
                    </button>
                  </div>

                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      {dailySpec.name} ({dailySpec.formula})
                    </h4>
                    <p className="text-[11px] font-medium text-sky-700">{dailySpec.bondType}</p>
                    <p className="mt-1 text-[11px] text-slate-600">{dailySpec.macroDescription}</p>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-slate-700">
                      Komposisi Atom (Klik untuk sorot di 3D)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(dailyCounts).map(([sym, info]) => {
                        const active = ctx.highlightedElement === sym;
                        return (
                          <button
                            key={sym}
                            type="button"
                            onClick={() => ctx.setHighlightedElement(active ? null : sym)}
                            className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-semibold transition ${
                              active
                                ? 'border-amber-500 bg-amber-50 text-amber-900'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span
                              className="h-2.5 w-2.5 rounded-full border border-slate-400"
                              style={{ backgroundColor: info.color }}
                            />
                            {info.count} {sym}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="rounded-xl bg-emerald-50 p-2.5 text-[11px] text-emerald-950">
                      <span className="flex items-center gap-1 font-bold text-emerald-800">
                        <HeartPulse className="h-3.5 w-3.5" />
                        Kegunaan bagi Manusia
                      </span>
                      <p className="mt-1 leading-relaxed">{dailySpec.humanUses}</p>
                    </div>
                    <div className="rounded-xl bg-sky-50 p-2.5 text-[11px] text-sky-950">
                      <span className="flex items-center gap-1 font-bold text-sky-800">
                        <Globe2 className="h-3.5 w-3.5" />
                        Peran & Dampak Lingkungan
                      </span>
                      <p className="mt-1 leading-relaxed">{dailySpec.environmentImpact}</p>
                    </div>
                  </div>
                </>
              )}

              {/* MODUL 3 INSPECTOR */}
              {ctx.activeModule === 'campuran' && (
                <>
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                      Lab Homogen & Heterogen (TP 3–4)
                    </h3>
                    <Beaker className="h-4 w-4 text-sky-600" />
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-700">Pelarut / Medium (200 mL)</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {SOLVENTS.map((sv) => (
                        <button
                          key={sv.id}
                          type="button"
                          onClick={() => ctx.setSolvent(sv.id as SolventId)}
                          className={`rounded-lg px-2 py-1.5 text-xs font-semibold ${
                            ctx.solvent === sv.id
                              ? 'bg-sky-600 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {sv.id === 'air' ? 'Air Murni' : 'Minyak Jernih'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-700">Pilih Bahan Dicampurkan</span>
                    <div className="grid grid-cols-2 gap-1">
                      {(Object.keys(SOLUTES) as SoluteId[]).map((id) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => ctx.setSolute(id)}
                          className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                            ctx.solute === id
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {SOLUTES[id].name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <SliderRow
                    label="Konsentrasi / Takaran"
                    valueText={`${ctx.scoops} sendok`}
                    min={1}
                    max={10}
                    step={1}
                    value={ctx.scoops}
                    onChange={ctx.setScoops}
                  />

                  <SliderRow
                    label="Timer Pengendapan"
                    valueText={`${ctx.settleSec} dtk`}
                    min={0}
                    max={600}
                    step={30}
                    value={ctx.settleSec}
                    onChange={ctx.setSettleSec}
                  />

                  <div className="rounded-xl bg-slate-100 p-2.5 text-xs">
                    <div className="font-bold text-slate-900">{mixEval.categoryLabel}</div>
                    <div className="mt-1 font-mono-tech text-[11px] font-semibold text-emerald-700">
                      Efek Tyndall:{' '}
                      {mixEval.tyndallEffect === 'positif_kuat'
                        ? 'Positif Kuat (Menghamburkan Cahaya)'
                        : mixEval.tyndallEffect === 'negatif'
                          ? 'Negatif (Tembus Jernih)'
                          : 'Terhalang Kekeruhan'}
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{mixEval.explanation}</p>
                  </div>
                </>
              )}

              {/* MODUL 4 INSPECTOR */}
              {ctx.activeModule === 'pemisahan' && ctx.m4View === 'pemisahan' && (
                <>
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                      Uji Pemisahan Campuran (TP 5)
                    </h3>
                    <Filter className="h-4 w-4 text-sky-600" />
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-700">1. Pilih Kasus Campuran</span>
                    <div className="space-y-1">
                      {(Object.keys(SEPARATION_CASES) as SeparationCaseId[]).map((cid) => (
                        <button
                          key={cid}
                          type="button"
                          onClick={() => ctx.setSepCase(cid)}
                          className={`w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold ${
                            ctx.sepCase === cid
                              ? 'bg-sky-600 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {SEPARATION_CASES[cid].label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-700">2. Pilih Metode Pemisahan</span>
                    <div className="space-y-1">
                      {(Object.keys(SEPARATION_METHODS) as SeparationMethodId[]).map((mid) => (
                        <button
                          key={mid}
                          type="button"
                          onClick={() => ctx.setSepMethod(mid)}
                          className={`w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold ${
                            ctx.sepMethod === mid
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {SEPARATION_METHODS[mid].name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div
                    className={`rounded-xl p-2.5 text-xs ${
                      sepEval.effective ? 'bg-emerald-50 text-emerald-950' : 'bg-rose-50 text-rose-950'
                    }`}
                  >
                    <div className="font-bold">
                      {sepEval.effective
                        ? `Metode Tepat (${sepEval.recoveryPct}% Terpisah)`
                        : 'Metode Tidak Cocok'}
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed">{sepEval.microExplanation}</p>
                  </div>
                </>
              )}

              {ctx.activeModule === 'pemisahan' && ctx.m4View === 'dampak' && (
                <>
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                      Studi Kasus Manfaat & Dampak (TP 6)
                    </h3>
                    <Globe2 className="h-4 w-4 text-emerald-600" />
                  </div>

                  <div className="space-y-1">
                    {(Object.keys(IMPACT_CASES) as ImpactCaseId[]).map((id) => {
                      const item = IMPACT_CASES[id];
                      const active = ctx.impactCase === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => ctx.setImpactCase(id)}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold ${
                            active ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          <span>{item.title}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                              item.category === 'manfaat'
                                ? 'bg-emerald-500/20 text-emerald-700'
                                : 'bg-rose-500/20 text-rose-700'
                            }`}
                          >
                            {item.category}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <SliderRow
                    label={IMPACT_CASES[ctx.impactCase].intensityLabel}
                    valueText={`${Math.round(ctx.impactIntensity * 100)}%`}
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={ctx.impactIntensity}
                    onChange={ctx.setImpactIntensity}
                  />
                  <SliderRow
                    label={IMPACT_CASES[ctx.impactCase].mitigationLabel}
                    valueText={`${Math.round(ctx.mitigationLevel * 100)}%`}
                    min={0}
                    max={1}
                    step={0.05}
                    value={ctx.mitigationLevel}
                    onChange={ctx.setMitigationLevel}
                  />

                  <div className="rounded-xl bg-slate-100 p-2.5 text-xs">
                    <div className="flex items-center justify-between font-bold text-slate-900">
                      <span>{impactMetrics.statusLabel}</span>
                      <span className="font-mono-tech text-sky-700">{impactMetrics.qualityScorePct}%</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600">{IMPACT_CASES[ctx.impactCase].mechanism}</p>
                  </div>
                </>
              )}
            </aside>
          )}
        </div>
      </div>

      {/* === BOTTOM-CENTER FLOATING DOCK === */}
      <div className="flex justify-center">
        <div className="pointer-events-auto frosted-hud flex flex-wrap items-center justify-center gap-1.5 rounded-2xl px-3 py-2">
          {ctx.activeModule === 'partikel' && (
            <>
              <button
                type="button"
                onClick={() => ctx.setQuickTest(ctx.quickTest === 'magnet' ? 'none' : 'magnet')}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  ctx.quickTest === 'magnet' ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Magnet className="h-3.5 w-3.5" />
                Uji Magnet
              </button>
              <button
                type="button"
                onClick={() => ctx.setQuickTest(ctx.quickTest === 'heat' ? 'none' : 'heat')}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  ctx.quickTest === 'heat' ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                {ctx.quickTest === 'heat' ? 'Matikan Pembakar' : 'Uji Pemanasan'}
              </button>
              {ctx.quickTest === 'heat' && (
                <button
                  type="button"
                  onClick={ctx.restartHeat}
                  className="flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  Ulangi Animasi
                </button>
              )}
            </>
          )}

          {ctx.activeModule === 'senyawa' && (
            <button
              type="button"
              onClick={() => ctx.setAutoRotateMolecule(!ctx.autoRotateMolecule)}
              className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              <RotateCw className="h-3.5 w-3.5" />
              {ctx.autoRotateMolecule ? 'Hentikan Putaran Molekul' : 'Putar Model Molekul'}
            </button>
          )}

          {ctx.activeModule === 'campuran' && (
            <>
              <button
                type="button"
                onClick={() => {
                  ctx.setIsStirring(!ctx.isStirring);
                  if (!ctx.isStirring) ctx.setSettleSec(0);
                }}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  ctx.isStirring ? 'bg-sky-600 text-white' : 'bg-slate-900 text-white hover:bg-slate-800'
                }`}
              >
                <RotateCw className="h-3.5 w-3.5" />
                {ctx.isStirring ? 'Berhenti Aduk' : 'Aduk Campuran'}
              </button>
              <button
                type="button"
                onClick={() => {
                  ctx.setIsStirring(false);
                  ctx.setSettleSec(300);
                }}
                className="flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
              >
                <Timer className="h-3.5 w-3.5 text-amber-600" />
                Percepat Pengendapan
              </button>
              <button
                type="button"
                onClick={() => ctx.setTyndallOn(!ctx.tyndallOn)}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  ctx.tyndallOn ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Flashlight className="h-3.5 w-3.5" />
                Senter Tyndall
              </button>
            </>
          )}

          {ctx.activeModule === 'pemisahan' && ctx.m4View === 'pemisahan' && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (ctx.sepProgress >= 1) ctx.setSepProgress(0);
                  ctx.setSepRunning(!ctx.sepRunning);
                }}
                className="flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-600"
              >
                <Play className="h-3.5 w-3.5" />
                {ctx.sepRunning ? 'Berhenti' : ctx.sepProgress >= 1 ? 'Ulangi Pemisahan' : 'Jalankan Pemisahan'}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleLogObservation}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            {loggedToast ? 'Tercatat!' : 'Catat ke Tabel'}
          </button>
        </div>
      </div>
    </div>
  );
};
