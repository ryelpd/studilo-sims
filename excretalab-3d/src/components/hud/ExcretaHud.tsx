import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BookmarkPlus,
  ChevronLeft,
  ChevronRight,
  Compass,
  Droplets,
  Eye,
  EyeOff,
  FlaskConical,
  HeartPulse,
  Layers,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Scan,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Table2,
} from 'lucide-react';
import { BreathAnalogy, SimSpeed, useExcreta } from '../../store/ExcretaContext';
import {
  ClinicSubId,
  computeAlveolarGasExchange,
  computeLifestyleImpact,
  computeSweatThermoregulation,
  computeUrineProduction,
  EXCRETORY_ORGANS,
  ModuleId,
  NEPHRON_STAGES,
  NephronStageId,
  OrganFocusId,
  PATHOLOGY_PRESETS,
  PathologyId,
  PathwaySubId,
  WasteTag,
} from '../../biology/excretionEngine';

const MODULES: { id: ModuleId; label: string }[] = [
  { id: 'anatomi', label: '1. Anatomi' },
  { id: 'jalur', label: '2. Jalur Ekskresi' },
  { id: 'nefron', label: '3. Nefron' },
  { id: 'klinik', label: '4. Klinik & Gaya Hidup' },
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

export const ExcretaHud: React.FC = () => {
  const ctx = useExcreta();
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [loggedToast, setLoggedToast] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const selectedOrganSpec =
    EXCRETORY_ORGANS[(ctx.selectedStructureId as keyof typeof EXCRETORY_ORGANS) || 'ginjal'] ??
    EXCRETORY_ORGANS.ginjal;

  const sweatInfo = useMemo(
    () => computeSweatThermoregulation(ctx.ambientTempC, ctx.activityLevel),
    [ctx.ambientTempC, ctx.activityLevel],
  );
  const alveolarInfo = useMemo(() => computeAlveolarGasExchange(ctx.activityLevel), [ctx.activityLevel]);
  const urineProd = useMemo(
    () =>
      computeUrineProduction({
        waterIntakeL: ctx.waterIntakeL,
        adhLevel01: ctx.adhLevel,
        ambientTempC: ctx.nephronTempC,
        saltCaffeine01: ctx.saltCaffeine,
        stressAdrenaline01: ctx.stressAdrenaline,
      }),
    [ctx.waterIntakeL, ctx.adhLevel, ctx.nephronTempC, ctx.saltCaffeine, ctx.stressAdrenaline],
  );
  const pathologySpec = PATHOLOGY_PRESETS[ctx.activePathology];
  const lifestyleInfo = useMemo(
    () => computeLifestyleImpact(ctx.habits, ctx.lifestyleMonths),
    [ctx.habits, ctx.lifestyleMonths],
  );

  const handleFullscreen = async () => {
    try {
      if (document.fullscreenEnabled && !document.fullscreenElement && document.documentElement.requestFullscreen) {
        await Promise.race([
          document.documentElement.requestFullscreen(),
          new Promise<void>((resolve) => window.setTimeout(resolve, 200)),
        ]);
        if (document.fullscreenElement) return;
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await Promise.race([
          document.exitFullscreen(),
          new Promise<void>((resolve) => window.setTimeout(resolve, 200)),
        ]);
        if (!document.fullscreenElement) return;
      }
    } catch {
      // Fallback when embedded webview/iframe blocks native Fullscreen API
    }
    const nextFocus = !focusMode;
    setFocusMode(nextFocus);
    setInspectorOpen(!nextFocus);
    ctx.setShowLegend(!nextFocus);
  };

  const handleLog = () => {
    if (ctx.activeModule === 'anatomi') {
      ctx.addLog({
        module: '1. Anatomi',
        subLab: `${selectedOrganSpec.name}`,
        parameters: `Mode=${ctx.xrayMode ? 'X-Ray' : 'Normal'}, Kupas=${Math.round(ctx.layerPeel * 100)}%`,
        measurement: selectedOrganSpec.wasteOutput,
        summary: selectedOrganSpec.roleSummary,
      });
    } else if (ctx.activeModule === 'jalur') {
      ctx.addLog({
        module: '2. Jalur Ekskresi',
        subLab: ctx.pathwaySub === 'urine' ? 'Urine' : ctx.pathwaySub === 'keringat' ? 'Keringat' : 'Paru-paru',
        parameters: `Suhu=${ctx.ambientTempC} C, Aktivitas=${['Istirahat', 'Jalan', 'Berlari'][ctx.activityLevel]}`,
        measurement:
          ctx.pathwaySub === 'keringat'
            ? `Laju Keringat: ${sweatInfo.sweatRateMlHr} mL/jam`
            : ctx.pathwaySub === 'paru'
              ? `CO2: ${alveolarInfo.co2ExhaleRate} mL/menit (${alveolarInfo.breathRatePerMin} napas/mnt)`
              : `Katup Sfingter: ${ctx.sphincterOpen ? 'Terbuka (Berkemih)' : 'Tertutup (Menampung)'}`,
        summary: ctx.pathwaySub === 'keringat' ? sweatInfo.description : selectedOrganSpec.roleSummary,
      });
    } else if (ctx.activeModule === 'nefron') {
      ctx.addLog({
        module: '3. Simulator Nefron',
        subLab: `Tahap: ${ctx.nephronStage.toUpperCase()}`,
        parameters: `Air=${ctx.waterIntakeL.toFixed(1)}L, ADH=${Math.round(ctx.adhLevel * 100)}%, Suhu=${ctx.nephronTempC} C`,
        measurement: `${urineProd.volumeMlPerDay} mL/hari (${urineProd.urineColorLabel})`,
        summary: urineProd.summary,
      });
    } else if (ctx.clinicSub === 'penyakit') {
      ctx.addLog({
        module: '4. Klinik Gangguan',
        subLab: pathologySpec.name,
        parameters: `Benedict: ${pathologySpec.benedictResult} | Biuret: ${pathologySpec.biuretResult}`,
        measurement: `Homeostasis: ${pathologySpec.homeostasis.overallHealthPct}% | Toksin: ${pathologySpec.homeostasis.bloodToxinPct}%`,
        summary: pathologySpec.mechanism,
      });
    } else {
      ctx.addLog({
        module: '4. Gaya Hidup Sehat',
        subLab: `Simulasi Bulan ke-${ctx.lifestyleMonths}`,
        parameters: `Air=${ctx.habits.waterL}L, Rokok=${Math.round(ctx.habits.smokePollution01 * 100)}%`,
        measurement: `Skor Homeostasis: ${lifestyleInfo.homeostasisScorePct}%`,
        summary: lifestyleInfo.recommendations[0],
      });
    }
    setLoggedToast(true);
    window.setTimeout(() => setLoggedToast(false), 1500);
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
              <HeartPulse className="h-4 w-4 text-rose-600" />
              <span>Simulasi Organ Ekskresi & Filtrasi Nefron</span>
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
          {ctx.activeModule === 'anatomi' && (
            <div className="frosted-hud flex w-fit flex-wrap items-center gap-1 rounded-xl p-1">
              {(
                [
                  { id: 'torso', label: 'Torso Lengkap' },
                  { id: 'ginjal', label: 'Bedah Ginjal' },
                  { id: 'kulit', label: 'Penampang Kulit' },
                  { id: 'paru_paru', label: 'Alveolus Paru' },
                  { id: 'hati', label: 'Hati & Empedu' },
                ] as { id: OrganFocusId; label: string }[]
              ).map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    ctx.setActiveOrgan(o.id);
                    if (o.id !== 'torso') ctx.setSelectedStructureId(o.id);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    ctx.activeOrgan === o.id ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-200/60'
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          )}

          {ctx.activeModule === 'anatomi' && ctx.activeOrgan === 'torso' && (
            <a
              href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html"
              target="_blank"
              rel="noreferrer"
              className="pointer-events-auto w-fit rounded-md bg-white/60 px-2 py-0.5 text-[10px] text-slate-500 hover:text-slate-700"
            >
              Model organ: BodyParts3D, © The Database Center for Life Science, CC BY 4.0
            </a>
          )}

          {ctx.activeModule === 'jalur' && (
            <div className="frosted-hud flex w-fit items-center gap-1 rounded-xl p-1">
              {(
                [
                  { id: 'urine', label: '2A. Jalur Urine' },
                  { id: 'keringat', label: '2B. Keringat & Suhu' },
                  { id: 'paru', label: '2C. Difusi CO2 & H2O' },
                ] as { id: PathwaySubId; label: string }[]
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => ctx.setPathwaySub(p.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    ctx.pathwaySub === p.id ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-200/60'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          )}

          {ctx.activeModule === 'klinik' && (
            <div className="frosted-hud flex w-fit items-center gap-1 rounded-xl p-1">
              {(
                [
                  { id: 'penyakit', label: '4A/4B. Gangguan & Homeostasis' },
                  { id: 'gaya_hidup', label: '4C. Sandbox Gaya Hidup (6 Bulan)' },
                ] as { id: ClinicSubId; label: string }[]
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => ctx.setClinicSub(c.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    ctx.clinicSub === c.id ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-200/60'
                  }`}
                >
                  {c.label}
                </button>
              ))}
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
              onClick={() => ctx.setXrayMode(!ctx.xrayMode)}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                ctx.xrayMode ? 'bg-cyan-600 text-white' : 'text-slate-700 hover:bg-slate-200/60'
              }`}
              title="Mode X-Ray / Cutaway"
            >
              <Scan className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">X-Ray</span>
            </button>

            <button
              type="button"
              onClick={() => ctx.setShowLegend(!ctx.showLegend)}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                ctx.showLegend ? 'bg-indigo-600 text-white' : 'text-slate-700 hover:bg-slate-200/60'
              }`}
              title="Legenda Partikel"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Legenda</span>
            </button>

            <button
              type="button"
              onClick={() => ctx.setShowLogModal(true)}
              className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200/60"
            >
              <Table2 className="h-3.5 w-3.5 text-sky-600" />
              <span className="hidden sm:inline">Catatan</span>
              <span className="rounded-full bg-sky-100 px-1.5 font-mono-tech text-[10px] font-bold text-sky-800">
                {ctx.logs.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                ctx.resetCurrentModule();
                setFocusMode(false);
                setInspectorOpen(true);
                ctx.setShowLegend(true);
              }}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200/60 hover:text-slate-900"
              title="Reset Kamera & Parameter"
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
              title={isFullscreen || focusMode ? 'Keluar Layar Penuh / Mode Fokus' : 'Layar Penuh'}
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

      {/* === MIDDLE ROW: LEFT LEGEND + RIGHT COLLAPSIBLE INSPECTOR === */}
      <div className="my-auto flex items-end justify-between gap-4">
        {/* Particle Legend Card */}
        <div>
          {ctx.showLegend && (
            <div className="frosted-hud pointer-events-auto w-48 space-y-1.5 rounded-2xl p-3 text-[11px] sm:w-56">
              <div className="font-bold uppercase tracking-wide text-slate-700">Legenda Partikel Ekskresi</div>
              {[
                { color: '#ef4444', label: 'Sel Darah Merah & Protein' },
                { color: '#10b981', label: 'Glukosa & Asam Amino' },
                { color: '#38bdf8', label: 'Air (H2O) / Keringat' },
                { color: '#eab308', label: 'Garam Mineral (Na+)' },
                { color: '#8b5cf6', label: 'Urea / CO2 / Bilirubin' },
              ].map((p) => (
                <div key={p.label} className="flex items-center gap-2 text-slate-700">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
                  <span>{p.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Inspector */}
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
            <aside className="frosted-hud lab-scroll max-h-[67vh] w-[316px] space-y-3.5 overflow-y-auto rounded-2xl p-4">
              {/* MODUL 1 INSPECTOR */}
              {ctx.activeModule === 'anatomi' && (
                <>
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                      Struktur & Zat Sisa (TP 1–2)
                    </h3>
                    <Layers className="h-4 w-4 text-sky-600" />
                  </div>

                  <SliderRow
                    label="Kupas Lapisan (Layer Peel 3D)"
                    valueText={`${Math.round(ctx.layerPeel * 100)}%`}
                    min={0}
                    max={1}
                    step={0.05}
                    value={ctx.layerPeel}
                    onChange={ctx.setLayerPeel}
                  />

                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-700">Sorot Cepat Berdasarkan Zat Sisa</span>
                    <div className="flex flex-wrap gap-1">
                      {(
                        [
                          { id: 'all', label: 'Semua' },
                          { id: 'urine', label: 'Urine' },
                          { id: 'keringat', label: 'Keringat' },
                          { id: 'gas', label: 'CO2 & H2O' },
                          { id: 'empedu', label: 'Empedu & Urea' },
                        ] as { id: WasteTag; label: string }[]
                      ).map((tag) => (
                        <button
                          key={tag.id}
                          type="button"
                          onClick={() => {
                            ctx.setWasteFilter(tag.id);
                            if (tag.id === 'keringat') {
                              ctx.setActiveOrgan('kulit');
                              ctx.setSelectedStructureId('kulit');
                            } else if (tag.id === 'urine' && ctx.activeOrgan === 'kulit') {
                              ctx.setActiveOrgan('torso');
                              ctx.setSelectedStructureId('ginjal');
                            } else if (tag.id === 'gas' && ctx.activeOrgan === 'kulit') {
                              ctx.setActiveOrgan('paru_paru');
                              ctx.setSelectedStructureId('paru_paru');
                            } else if (tag.id === 'empedu' && ctx.activeOrgan === 'kulit') {
                              ctx.setActiveOrgan('hati');
                              ctx.setSelectedStructureId('hati');
                            }
                          }}
                          className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                            ctx.wasteFilter === tag.id
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {tag.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Quick 7-Organ Selector */}
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-700">Pilih Komponen (atau klik di 3D)</span>
                    <div className="flex flex-wrap gap-1">
                      {Object.values(EXCRETORY_ORGANS).map((o) => (
                        <button
                          key={o.organId}
                          type="button"
                          onClick={() => {
                            ctx.setSelectedStructureId(o.organId);
                            if (o.organId === 'kulit') {
                              ctx.setActiveOrgan('kulit');
                            } else if (ctx.activeOrgan !== 'torso') {
                              if (o.organId === 'ginjal' || o.organId === 'paru_paru' || o.organId === 'hati') {
                                ctx.setActiveOrgan(o.organId);
                              } else {
                                ctx.setActiveOrgan('torso');
                              }
                            }
                          }}
                          className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                            selectedOrganSpec.organId === o.organId
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {o.name.split(' (')[0]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-100/90 p-3 text-xs">
                    <div className="font-bold text-slate-900">{selectedOrganSpec.name}</div>
                    <div className="mt-0.5 text-[11px] font-semibold text-emerald-700">
                      Zat Sisa: {selectedOrganSpec.wasteOutput}
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-slate-700">{selectedOrganSpec.roleSummary}</p>
                    <div className="mt-2 space-y-1 border-t border-slate-200 pt-2">
                      {selectedOrganSpec.subStructures.map((sub) => (
                        <div key={sub.id} className="text-[11px] text-slate-600">
                          <strong className="text-slate-800">{sub.label}:</strong> {sub.detail}
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* MODUL 2 INSPECTOR */}
              {ctx.activeModule === 'jalur' && (
                <>
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                      Jalur Pengeluaran Zat Sisa (TP 3)
                    </h3>
                    <Activity className="h-4 w-4 text-sky-600" />
                  </div>

                  {ctx.pathwaySub === 'urine' && (
                    <div className="space-y-3">
                      <p className="text-[11px] leading-relaxed text-slate-600">
                        Darah masuk lewat arteri renalis ke ginjal → urine menetes peristaltik melewati ureter → tertampung
                        di kandung kemih → keluar lewat uretra saat katup sfingter terbuka.
                      </p>
                      <button
                        type="button"
                        onClick={() => ctx.setSphincterOpen(!ctx.sphincterOpen)}
                        className={`w-full rounded-xl px-3 py-2 text-xs font-bold text-white transition ${
                          ctx.sphincterOpen ? 'bg-amber-600 hover:bg-amber-700' : 'bg-sky-600 hover:bg-sky-700'
                        }`}
                      >
                        {ctx.sphincterOpen ? 'Tutup Katup Sfingter (Menampung)' : 'Buka Katup Sfingter (Keluar Urine)'}
                      </button>
                    </div>
                  )}

                  {ctx.pathwaySub === 'keringat' && (
                    <div className="space-y-3">
                      <SliderRow
                        label="Suhu Lingkungan"
                        valueText={`${ctx.ambientTempC} C`}
                        min={15}
                        max={40}
                        step={1}
                        value={ctx.ambientTempC}
                        onChange={ctx.setAmbientTempC}
                      />
                      <div className="space-y-1">
                        <span className="text-xs font-semibold text-slate-700">Aktivitas Fisik</span>
                        <div className="grid grid-cols-3 gap-1">
                          {(['Istirahat', 'Jalan', 'Berlari'] as const).map((lbl, idx) => (
                            <button
                              key={lbl}
                              type="button"
                              onClick={() => ctx.setActivityLevel(idx as 0 | 1 | 2)}
                              className={`rounded-lg py-1 text-xs font-semibold ${
                                ctx.activityLevel === idx ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-2.5 text-xs">
                        <div>
                          <span className="text-[10px] font-semibold uppercase text-slate-500">Laju Keringat</span>
                          <p className="font-mono-tech font-bold text-sky-700">{sweatInfo.sweatRateMlHr} mL/jam</p>
                        </div>
                        <div>
                          <span className="text-[10px] font-semibold uppercase text-slate-500">Suhu Tubuh</span>
                          <p className="font-mono-tech font-bold text-slate-900">{sweatInfo.bodyTempC} C</p>
                        </div>
                      </div>
                      <p className="text-[11px] leading-relaxed text-slate-600">{sweatInfo.description}</p>
                    </div>
                  )}

                  {ctx.pathwaySub === 'paru' && (
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <span className="text-xs font-semibold text-slate-700">Laju Respirasi / Aktivitas</span>
                        <div className="grid grid-cols-3 gap-1">
                          {(['Istirahat', 'Jalan', 'Berlari'] as const).map((lbl, idx) => (
                            <button
                              key={lbl}
                              type="button"
                              onClick={() => ctx.setActivityLevel(idx as 0 | 1 | 2)}
                              className={`rounded-lg py-1 text-xs font-semibold ${
                                ctx.activityLevel === idx ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <span className="text-xs font-semibold text-slate-700">Uji Analogi Ekspirasi</span>
                        <div className="grid grid-cols-3 gap-1">
                          {(
                            [
                              { id: 'none', label: 'Alveolus' },
                              { id: 'cermin', label: 'Cermin (H2O)' },
                              { id: 'air_kapur', label: 'Air Kapur (CO2)' },
                            ] as { id: BreathAnalogy; label: string }[]
                          ).map((a) => (
                            <button
                              key={a.id}
                              type="button"
                              onClick={() => ctx.setBreathAnalogy(a.id)}
                              className={`rounded-lg px-1.5 py-1 text-[11px] font-semibold ${
                                ctx.breathAnalogy === a.id ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {a.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-100 p-2.5 text-xs">
                        <div className="font-mono-tech font-bold text-slate-900">
                          {alveolarInfo.breathRatePerMin} napas/mnt | CO2: {alveolarInfo.co2ExhaleRate} mL/mnt
                        </div>
                        <p className="mt-1 text-[11px] text-slate-600">
                          {ctx.breathAnalogy === 'cermin'
                            ? 'Embun di cermin membuktikan paru-paru mengeluarkan uap air (H2O).'
                            : ctx.breathAnalogy === 'air_kapur'
                              ? 'Air kapur Ca(OH)2 berubah keruh karena bereaksi dengan gas CO2 hasil ekskresi.'
                              : 'CO2 dan H2O berdifusi dari kapiler darah ke rongga alveolus untuk diembuskan keluar.'}
                        </p>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* MODUL 3 INSPECTOR */}
              {ctx.activeModule === 'nefron' && (
                <>
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                      Faktor Produksi Urine (TP 4)
                    </h3>
                    <Droplets className="h-4 w-4 text-sky-600" />
                  </div>

                  <SliderRow
                    label="Air yang Diminum"
                    valueText={`${ctx.waterIntakeL.toFixed(1)} L/hari`}
                    min={0.5}
                    max={3.5}
                    step={0.1}
                    value={ctx.waterIntakeL}
                    onChange={ctx.setWaterIntakeL}
                  />
                  <SliderRow
                    label="Hormon ADH"
                    valueText={`${Math.round(ctx.adhLevel * 100)}%`}
                    min={0}
                    max={1}
                    step={0.05}
                    value={ctx.adhLevel}
                    onChange={ctx.setAdhLevel}
                  />
                  <SliderRow
                    label="Suhu Lingkungan"
                    valueText={`${ctx.nephronTempC} C`}
                    min={15}
                    max={40}
                    step={1}
                    value={ctx.nephronTempC}
                    onChange={ctx.setNephronTempC}
                  />
                  <SliderRow
                    label="Konsumsi Garam & Kafein"
                    valueText={`${Math.round(ctx.saltCaffeine * 100)}%`}
                    min={0}
                    max={1}
                    step={0.05}
                    value={ctx.saltCaffeine}
                    onChange={ctx.setSaltCaffeine}
                  />
                  <SliderRow
                    label="Aktivitas / Stres (Adrenalin)"
                    valueText={`${Math.round(ctx.stressAdrenaline * 100)}%`}
                    min={0}
                    max={1}
                    step={0.05}
                    value={ctx.stressAdrenaline}
                    onChange={ctx.setStressAdrenaline}
                  />

                  <div className="rounded-xl bg-slate-100 p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">Volume: {urineProd.volumeMlPerDay} mL/hari</span>
                      <span
                        className="h-4 w-8 rounded-full border border-slate-300"
                        style={{ backgroundColor: urineProd.urineColorHex }}
                        title={urineProd.urineColorLabel}
                      />
                    </div>
                    <p className="mt-0.5 text-[11px] font-semibold text-amber-800">{urineProd.urineColorLabel}</p>
                    <div className="mt-2 grid grid-cols-3 gap-1 font-mono-tech text-[10px] text-slate-700">
                      <div className="rounded bg-white px-1.5 py-1 text-center">Air {urineProd.waterPct}%</div>
                      <div className="rounded bg-white px-1.5 py-1 text-center">Urea {urineProd.ureaPct}%</div>
                      <div className="rounded bg-white px-1.5 py-1 text-center">Garam {urineProd.saltPct}%</div>
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-600">{urineProd.summary}</p>
                  </div>

                  {ctx.nephronStage !== 'all' && (
                    <div className="rounded-xl bg-sky-50 p-2.5 text-[11px] text-sky-950">
                      {(() => {
                        const st = NEPHRON_STAGES.find((n) => n.stage === ctx.nephronStage)!;
                        return (
                          <>
                            <div className="font-bold">{st.title}</div>
                            <div className="font-semibold text-sky-800">
                              {st.location} → {st.output}
                            </div>
                            <p className="mt-1">{st.description}</p>
                          </>
                        );
                      })()}
                    </div>
                  )}
                </>
              )}

              {/* MODUL 4 INSPECTOR */}
              {ctx.activeModule === 'klinik' && ctx.clinicSub === 'penyakit' && (
                <>
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                      Klinik Patologi & Homeostasis (TP 5–6)
                    </h3>
                    <Stethoscope className="h-4 w-4 text-rose-600" />
                  </div>

                  <div className="grid grid-cols-2 gap-1">
                    {(Object.keys(PATHOLOGY_PRESETS) as PathologyId[]).map((pid) => (
                      <button
                        key={pid}
                        type="button"
                        onClick={() => ctx.setActivePathology(pid)}
                        className={`rounded-lg px-2 py-1 text-left text-[11px] font-semibold transition ${
                          ctx.activePathology === pid
                            ? 'bg-rose-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {PATHOLOGY_PRESETS[pid].name.split(' (')[0]}
                      </button>
                    ))}
                  </div>

                  <div className="rounded-xl bg-slate-100 p-2.5 text-xs">
                    <div className="font-bold text-slate-900">{pathologySpec.name}</div>
                    <p className="mt-1 text-[11px] text-slate-700">
                      <strong>Penyebab:</strong> {pathologySpec.cause}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-700">
                      <strong>Mekanisme:</strong> {pathologySpec.mechanism}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {pathologySpec.symptoms.map((sym) => (
                        <span key={sym} className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                          {sym}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* 4 Homeostasis Indicators */}
                  <div className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-2.5 text-[11px]">
                    <div className="flex items-center gap-1 font-bold text-slate-800">
                      <FlaskConical className="h-3.5 w-3.5 text-sky-600" />
                      Dasbor Homeostasis & Uji Lab Urine
                    </div>
                    {[
                      { label: 'Racun & Urea Darah', val: pathologySpec.homeostasis.bloodToxinPct, badHigh: true },
                      { label: 'Keseimbangan Cairan', val: pathologySpec.homeostasis.fluidBalancePct, badHigh: false },
                      { label: 'Stabilitas Suhu & pH', val: pathologySpec.homeostasis.tempPhStabilityPct, badHigh: false },
                    ].map((bar) => (
                      <div key={bar.label} className="space-y-0.5">
                        <div className="flex justify-between font-mono-tech text-[10px]">
                          <span>{bar.label}</span>
                          <span className="font-bold">{bar.val}%</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className={`h-full ${
                              bar.badHigh
                                ? bar.val > 45
                                  ? 'bg-rose-500'
                                  : 'bg-emerald-500'
                                : bar.val < 60
                                  ? 'bg-rose-500'
                                  : 'bg-emerald-500'
                            }`}
                            style={{ width: `${bar.val}%` }}
                          />
                        </div>
                      </div>
                    ))}
                    <div className="mt-1.5 border-t border-slate-100 pt-1.5 font-mono-tech text-[10px] text-slate-700">
                      <div>Benedict (Glukosa): {pathologySpec.benedictResult}</div>
                      <div>Biuret (Protein): {pathologySpec.biuretResult}</div>
                    </div>
                  </div>
                </>
              )}

              {ctx.activeModule === 'klinik' && ctx.clinicSub === 'gaya_hidup' && (
                <>
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                      Pola Hidup Sehat (TP 7)
                    </h3>
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  </div>

                  <SliderRow
                    label="Time-Lapse Simulasi"
                    valueText={ctx.lifestyleMonths <= 1 ? 'Hari 1–30' : `Bulan ke-${ctx.lifestyleMonths}`}
                    min={1}
                    max={6}
                    step={1}
                    value={ctx.lifestyleMonths}
                    onChange={ctx.setLifestyleMonths}
                  />
                  <SliderRow
                    label="Asupan Air Putih Harian"
                    valueText={`${ctx.habits.waterL.toFixed(1)} L`}
                    min={0.5}
                    max={2.5}
                    step={0.1}
                    value={ctx.habits.waterL}
                    onChange={(v) => ctx.setHabits((h) => ({ ...h, waterL: v }))}
                  />
                  <SliderRow
                    label="Menahan Buang Air Kecil"
                    valueText={`${Math.round(ctx.habits.holdUrine01 * 100)}%`}
                    min={0}
                    max={1}
                    step={0.1}
                    value={ctx.habits.holdUrine01}
                    onChange={(v) => ctx.setHabits((h) => ({ ...h, holdUrine01: v }))}
                  />
                  <SliderRow
                    label="Kadar Garam/Gula & Olahan"
                    valueText={`${Math.round(ctx.habits.saltySweetDiet01 * 100)}%`}
                    min={0}
                    max={1}
                    step={0.1}
                    value={ctx.habits.saltySweetDiet01}
                    onChange={(v) => ctx.setHabits((h) => ({ ...h, saltySweetDiet01: v }))}
                  />
                  <SliderRow
                    label="Kebersihan Kulit & Pakaian"
                    valueText={`${Math.round(ctx.habits.skinHygiene01 * 100)}%`}
                    min={0}
                    max={1}
                    step={0.1}
                    value={ctx.habits.skinHygiene01}
                    onChange={(v) => ctx.setHabits((h) => ({ ...h, skinHygiene01: v }))}
                  />
                  <SliderRow
                    label="Olahraga & Istirahat Cukup"
                    valueText={`${Math.round(ctx.habits.exerciseRest01 * 100)}%`}
                    min={0}
                    max={1}
                    step={0.1}
                    value={ctx.habits.exerciseRest01}
                    onChange={(v) => ctx.setHabits((h) => ({ ...h, exerciseRest01: v }))}
                  />
                  <SliderRow
                    label="Paparan Asap Rokok & Polusi"
                    valueText={`${Math.round(ctx.habits.smokePollution01 * 100)}%`}
                    min={0}
                    max={1}
                    step={0.1}
                    value={ctx.habits.smokePollution01}
                    onChange={(v) => ctx.setHabits((h) => ({ ...h, smokePollution01: v }))}
                  />

                  <div className="rounded-xl bg-emerald-50 p-2.5 text-xs text-emerald-950">
                    <div className="flex items-center justify-between font-bold">
                      <span>Skor Kesehatan Ekskresi</span>
                      <span className="font-mono-tech text-sm">{lifestyleInfo.homeostasisScorePct}%</span>
                    </div>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px]">
                      {lifestyleInfo.recommendations.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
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
          <button
            type="button"
            onClick={() => ctx.setIsPlaying(!ctx.isPlaying)}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-white transition ${
              ctx.isPlaying ? 'bg-slate-900 hover:bg-slate-800' : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            {ctx.isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {ctx.isPlaying ? 'Jeda Aliran' : 'Putar Aliran'}
          </button>

          <div className="flex items-center gap-0.5 rounded-xl bg-slate-100 p-0.5">
            {([0.5, 1, 2] as SimSpeed[]).map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => ctx.setSimSpeed(spd)}
                className={`rounded-lg px-2 py-1 font-mono-tech text-[11px] font-bold transition ${
                  ctx.simSpeed === spd ? 'bg-sky-600 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>

          {ctx.activeModule === 'nefron' && (
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-0.5">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'filtrasi', label: '1. Filtrasi' },
                  { id: 'reabsorpsi', label: '2. Reabsorpsi' },
                  { id: 'augmentasi', label: '3. Augmentasi' },
                ] as { id: NephronStageId; label: string }[]
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => ctx.setNephronStage(st.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    ctx.nephronStage === st.id ? 'bg-amber-500 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          )}

          {ctx.activeModule === 'jalur' && ctx.pathwaySub === 'urine' && (
            <button
              type="button"
              onClick={() => ctx.setSphincterOpen(!ctx.sphincterOpen)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold text-white ${
                ctx.sphincterOpen ? 'bg-amber-600' : 'bg-sky-600'
              }`}
            >
              {ctx.sphincterOpen ? 'Tutup Katup Uretra' : 'Buka Katup Uretra'}
            </button>
          )}

          <button
            type="button"
            onClick={handleLog}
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
