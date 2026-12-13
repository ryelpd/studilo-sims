import React, { useMemo } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  FlaskConical,
  Hammer,
  SlidersHorizontal,
} from "lucide-react";
import {
  DIGESTIVE_STAGES,
  MEAL_SAMPLES,
  type DigestiveStage,
} from "../data/digestiveData";
import {
  computeStageSimulation,
  type SimulationOverrides,
} from "../logic/simulationEngine";

export type SplitViewMode = "split" | "mekanis" | "kimiawi";

interface DigestionSimulatorModuleProps {
  mealId: string;
  onChangeMealId: (id: string) => void;
  stageIndex: number;
  isPlaying: boolean;
  speed: number;
  splitMode: SplitViewMode;
  overrides: SimulationOverrides;
  onToggleOverride: (key: keyof SimulationOverrides) => void;
  onResetOverrides: () => void;
  visitedStageIds: string[];
  onOpenJournal: () => void;
  inspectorOpen: boolean;
}

export const DigestionSimulatorModule: React.FC<DigestionSimulatorModuleProps> = ({
  mealId,
  onChangeMealId,
  stageIndex,
  isPlaying,
  speed,
  splitMode,
  overrides,
  onToggleOverride,
  onResetOverrides,
  visitedStageIds,
  onOpenJournal,
  inspectorOpen,
}) => {
  const stage: DigestiveStage = DIGESTIVE_STAGES[stageIndex] ?? DIGESTIVE_STAGES[0];
  const meal = useMemo(
    () => MEAL_SAMPLES.find((m) => m.id === mealId) ?? MEAL_SAMPLES[0],
    [mealId]
  );

  const metrics = useMemo(
    () => computeStageSimulation(mealId, stageIndex, overrides),
    [mealId, stageIndex, overrides]
  );

  const animDuration = `${(2.4 / speed).toFixed(2)}s`;
  const activeOverrideCount = Object.values(overrides).filter(Boolean).length;

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div
        className={`h-full w-full overflow-y-auto lab-scroll pt-20 pb-32 px-5 md:px-8 transition-[padding] duration-200 ${
          inspectorOpen ? "lg:pr-[360px]" : "lg:pr-8"
        }`}
      >
        <div className="mx-auto max-w-5xl flex flex-col gap-4">
          {/* Header & Meal Selector */}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-teal-700">
                Modul 3 · Tahap {stageIndex + 1}/6 · {stage.organ} · {stage.phLabel} · {stage.durationLabel}
              </p>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                Perjalanan Makanan: Mekanis vs Kimiawi
              </h1>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="meal-sample-select" className="text-xs font-medium text-slate-600">
                Sampel:
              </label>
              <select
                id="meal-sample-select"
                value={mealId}
                onChange={(e) => onChangeMealId(e.target.value)}
                className="text-xs font-semibold bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 shadow-xs focus:outline-2 focus:outline-teal-600"
              >
                {MEAL_SAMPLES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Active What-If Banner if any override enabled */}
          {metrics.activeImpacts.length > 0 && (
            <div
              data-testid="what-if-impact-banner"
              className="p-3 rounded-xl bg-amber-50 border border-amber-300 flex items-start gap-2.5"
            >
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-0.5 text-xs text-amber-950">
                <p className="font-bold">
                  Eksperimen What-If Aktif ({activeOverrideCount} gangguan mekanisme):
                </p>
                {metrics.activeImpacts.map((imp, idx) => (
                  <p key={idx}>{imp}</p>
                ))}
              </div>
            </div>
          )}

          {/* Dual-View 2D Mechanical vs Chemical Panels */}
          <div
            className={`grid gap-4 ${
              splitMode === "split" ? "grid-cols-1 xl:grid-cols-2" : "grid-cols-1"
            }`}
          >
            {/* LEFT PANEL: Pencernaan Mekanis (Perubahan Fisik) */}
            {(splitMode === "split" || splitMode === "mekanis") && (
              <section
                aria-label="Panel Pencernaan Mekanis"
                className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <span className="w-8 h-8 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700">
                        <Hammer className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-[11px] font-semibold text-sky-700">
                          Pencernaan Mekanis · Perubahan Fisik
                        </p>
                        <h2 className="text-sm font-bold text-slate-900">
                          {stage.mechanicalTitle}
                        </h2>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                      Ø {metrics.particleSizeMm} mm
                    </span>
                  </div>

                  {/* Interactive 2D Mechanical SVG Animation Stage */}
                  <div
                    data-testid="mechanical-stage-canvas"
                    className="mt-3 rounded-xl bg-[#F8FAFC] border border-slate-200/80 h-44 flex items-center justify-center overflow-hidden px-2"
                  >
                    <MechanicalStageSvg
                      stageId={stage.id}
                      isPlaying={isPlaying}
                      animDuration={animDuration}
                      skipChewing={overrides.skipChewing}
                      disableBile={overrides.disableBile}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-slate-500">
                    <span>Luas bidang sentuh enzim: <strong className="text-slate-800">{metrics.surfaceAreaFactor}×</strong></span>
                    <span className="text-sky-700 font-sans font-semibold">Struktur molekul tetap</span>
                  </div>

                  <p className="text-xs text-slate-700 leading-relaxed mt-2">
                    {stage.mechanicalProcess}
                  </p>
                </div>
              </section>
            )}

            {/* RIGHT PANEL: Pencernaan Kimiawi (Perubahan Molekul oleh Enzim) */}
            {(splitMode === "split" || splitMode === "kimiawi") && (
              <section
                aria-label="Panel Pencernaan Kimiawi"
                className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <span className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                        <FlaskConical className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-[11px] font-semibold text-emerald-700">
                          Pencernaan Kimiawi · Enzim &amp; pH Optimal
                        </p>
                        <h2 className="text-sm font-bold text-slate-900">
                          {stage.chemicalTitle}
                        </h2>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-semibold text-emerald-800 tabular-nums whitespace-nowrap">
                      pH {stage.optimalPh.toFixed(1)}
                    </span>
                  </div>

                  {/* Interactive 2D Molecular Cleavage SVG Animation Stage */}
                  <div
                    data-testid="chemical-stage-canvas"
                    className="mt-3 rounded-xl bg-[#F8FAFC] border border-slate-200/80 h-44 flex items-center justify-center overflow-hidden px-2"
                  >
                    <ChemicalStageSvg
                      stageId={stage.id}
                      isPlaying={isPlaying}
                      animDuration={animDuration}
                      overrides={overrides}
                    />
                  </div>
                  <p className="mt-2 text-[11px] font-mono text-slate-500 truncate">
                    Kelenjar terkait: <strong className="text-slate-700">{stage.accessoryGland}</strong>
                  </p>

                  <p className="text-xs text-slate-700 leading-relaxed mt-2">
                    {stage.chemicalSummary}
                  </p>
                </div>

                {/* Enzyme List */}
                <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5">
                  {stage.acidNote && (
                    <p className="text-[11px] font-medium text-red-700">
                      Asam: {stage.acidNote}
                    </p>
                  )}
                  {stage.bileNote && (
                    <p className="text-[11px] font-medium text-amber-700">
                      Getah: {stage.bileNote}
                    </p>
                  )}
                  {stage.enzymes.length > 0 ? (
                    stage.enzymes.map((enz) => (
                      <div
                        key={enz.name}
                        className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200/80"
                      >
                        <strong className="text-emerald-800">{enz.name}</strong>
                        <span className="text-slate-600">
                          {enz.substrate} → <strong className="text-slate-900">{enz.product}</strong>
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      Tidak ada sekresi enzim baru pada tahap {stage.organ.toLowerCase()}.
                    </p>
                  )}
                </div>
              </section>
            )}
          </div>

          {/* Quantitative Breakdown & Absorption Progress Strip */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-xs font-bold text-slate-900">
                  Pemecahan Molekul ({meal.name}) &amp; Penyerapan di Vili Usus Halus
                </h3>
                <p className="text-[11px] text-slate-500">
                  Transformasi zat: {stage.substanceTransform}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-600 tabular-nums">
                  Organ diamati: <strong>{visitedStageIds.length}/6</strong>
                </span>
                <button
                  type="button"
                  onClick={onOpenJournal}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Buka Jurnal Refleksi
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <MetricProgressBar
                label="Amilum → Glukosa"
                value={metrics.carbDigestedPct}
                colorHex="#D97706"
              />
              <MetricProgressBar
                label="Protein → Asam Amino"
                value={metrics.proteinDigestedPct}
                colorHex="#0F766E"
              />
              <MetricProgressBar
                label="Lemak → Asam Lemak"
                value={metrics.fatDigestedPct}
                colorHex="#CA8A04"
              />
              <MetricProgressBar
                label="Efisiensi Serap Vili"
                value={metrics.villiAbsorptionPct}
                colorHex="#0284C7"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Right Floating Inspector: What-If Controls */}
      {inspectorOpen && (
        <aside
          aria-label="Panel Eksperimen What-If Mekanis dan Enzim"
          className="fixed bottom-20 left-4 right-4 lg:left-auto lg:top-20 lg:bottom-24 lg:right-5 lg:w-[328px] max-h-[38vh] lg:max-h-none frosted-hud border border-slate-200/90 rounded-2xl shadow-lg p-4 overflow-y-auto lab-scroll z-20"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/80">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-teal-700" aria-hidden="true" />
              <h3 className="text-sm font-bold text-slate-900">
                Eksperimen What-If
              </h3>
            </div>
            {activeOverrideCount > 0 && (
              <button
                type="button"
                onClick={onResetOverrides}
                className="text-xs font-semibold text-teal-700 hover:text-teal-900"
              >
                Normalisasi
              </button>
            )}
          </div>

          <p className="text-xs text-slate-600 mt-2.5 leading-relaxed">
            Nonaktifkan sementara satu mekanisme mekanis atau enzim untuk mengamati dampaknya terhadap ukuran partikel dan penyerapan sari makanan di vili usus halus.
          </p>

          <div className="mt-3 space-y-2">
            <WhatIfToggle
              label="Lewati Pengunyahan Mekanis"
              detail="Makanan langsung ditelan besar tanpa dilumat gigi"
              checked={overrides.skipChewing}
              onToggle={() => onToggleOverride("skipChewing")}
            />
            <WhatIfToggle
              label="Nonaktifkan Enzim Amilase"
              detail="Amilum tidak dipotong menjadi maltosa/glukosa"
              checked={overrides.disableAmylase}
              onToggle={() => onToggleOverride("disableAmylase")}
            />
            <WhatIfToggle
              label="Kurangi Asam Lambung (HCl)"
              detail="Aktivasi pepsinogen menjadi pepsin menurun"
              checked={overrides.disableHcl}
              onToggle={() => onToggleOverride("disableHcl")}
            />
            <WhatIfToggle
              label="Hambat Cairan Empedu (Hati)"
              detail="Lemak tidak teremulsi menjadi butiran halus"
              checked={overrides.disableBile}
              onToggle={() => onToggleOverride("disableBile")}
            />
            <WhatIfToggle
              label="Nonaktifkan Enzim Lipase"
              detail="Lemak gagal dipecah menjadi asam lemak & gliserol"
              checked={overrides.disableLipase}
              onToggle={() => onToggleOverride("disableLipase")}
            />
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200/80">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <CheckCircle2
                className={`w-4 h-4 ${
                  visitedStageIds.length >= 3 ? "text-teal-600" : "text-slate-400"
                }`}
              />
              <span>
                Progres Pengamatan ({visitedStageIds.length}/3 organ minimum)
              </span>
            </div>
            <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
              {visitedStageIds.length >= 3
                ? "Kamu sudah mengamati minimal 3 organ! Buka Jurnal Refleksi untuk meninjau tabel ringkasan dan menulis pemahamanmu."
                : "Jalankan simulasi atau pilih minimal 3 organ di timeline bawah sebelum mengisi Jurnal Refleksi."}
            </p>
          </div>
        </aside>
      )}
    </div>
  );
};

const MetricProgressBar: React.FC<{
  label: string;
  value: number;
  colorHex: string;
}> = ({ label, value, colorHex }) => (
  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
    <div className="flex items-center justify-between gap-1 text-[11px]">
      <span className="font-medium text-slate-700 truncate">{label}</span>
      <span className="font-mono font-bold text-slate-900 tabular-nums">{value}%</span>
    </div>
    <div className="h-2 rounded-full bg-slate-200 mt-1.5 overflow-hidden">
      <div
        className="h-full rounded-full transition-all duration-300"
        style={{ width: `${value}%`, backgroundColor: colorHex }}
      />
    </div>
  </div>
);

const WhatIfToggle: React.FC<{
  label: string;
  detail: string;
  checked: boolean;
  onToggle: () => void;
}> = ({ label, detail, checked, onToggle }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={onToggle}
    className={`w-full text-left p-2.5 rounded-xl border transition-colors flex items-start justify-between gap-3 ${
      checked
        ? "bg-amber-50 border-amber-400 text-slate-900"
        : "bg-white border-slate-200 text-slate-800 hover:bg-slate-50"
    }`}
  >
    <div>
      <p className="text-xs font-semibold">{label}</p>
      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{detail}</p>
    </div>
    <span
      className={`mt-0.5 w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
        checked ? "bg-amber-600 justify-end" : "bg-slate-300 justify-start"
      }`}
      aria-hidden="true"
    >
      <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
    </span>
  </button>
);

const MechanicalStageSvg: React.FC<{
  stageId: string;
  isPlaying: boolean;
  animDuration: string;
  skipChewing: boolean;
  disableBile: boolean;
}> = ({ stageId, isPlaying, animDuration, skipChewing, disableBile }) => {
  if (stageId === "mulut") {
    return (
      <svg viewBox="0 0 360 190" className="w-full h-full max-w-md" aria-label="Animasi pengunyahan gigi">
        {/* Upper teeth */}
        <g>
          {isPlaying && !skipChewing && (
            <animateTransform
              attributeName="transform"
              type="translate"
              values="0 0; 0 14; 0 0"
              dur={animDuration}
              repeatCount="indefinite"
            />
          )}
          {[85, 125, 165, 205, 245].map((x) => (
            <rect key={x} x={x} y="24" width="32" height="32" rx="7" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.4" />
          ))}
        </g>
        {/* Food bolus chunks */}
        {skipChewing ? (
          <rect x="132" y="76" width="96" height="38" rx="14" fill="#F59E0B" stroke="#1E293B" strokeWidth="2.4" />
        ) : (
          <g>
            <circle cx="122" cy="95" r="13" fill="#F59E0B" stroke="#1E293B" strokeWidth="2" />
            <circle cx="155" cy="90" r="10" fill="#FBBF24" stroke="#1E293B" strokeWidth="2" />
            <circle cx="188" cy="97" r="12" fill="#F59E0B" stroke="#1E293B" strokeWidth="2" />
            <circle cx="222" cy="91" r="10" fill="#FBBF24" stroke="#1E293B" strokeWidth="2" />
          </g>
        )}
        {/* Lower teeth */}
        <g>
          {isPlaying && !skipChewing && (
            <animateTransform
              attributeName="transform"
              type="translate"
              values="0 0; 0 -14; 0 0"
              dur={animDuration}
              repeatCount="indefinite"
            />
          )}
          {[85, 125, 165, 205, 245].map((x) => (
            <rect key={x} x={x} y="134" width="32" height="32" rx="7" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.4" />
          ))}
        </g>
        <text x="180" y="182" textAnchor="middle" fontSize="11" fontWeight="600" fill="#475569">
          {skipChewing ? "Pengunyahan dilewati — bongkahan tetap besar" : "Gigi memotong & melumat makanan menjadi potongan halus"}
        </text>
      </svg>
    );
  }

  if (stageId === "kerongkongan") {
    return (
      <svg viewBox="0 0 360 190" className="w-full h-full max-w-md" aria-label="Animasi peristaltik kerongkongan">
        <path d="M30 56 C100 56, 120 78, 160 78 C200 78, 220 50, 330 56" fill="none" stroke="#0284C7" strokeWidth="10" strokeLinecap="round" />
        <path d="M30 134 C100 134, 120 112, 160 112 C200 112, 220 140, 330 134" fill="none" stroke="#0284C7" strokeWidth="10" strokeLinecap="round" />
        <ellipse cx="185" cy="95" rx={skipChewing ? 34 : 22} ry={skipChewing ? 22 : 16} fill="#F59E0B" stroke="#1E293B" strokeWidth="2.4">
          {isPlaying && (
            <animate attributeName="cx" values="145;255;145" dur={animDuration} repeatCount="indefinite" />
          )}
        </ellipse>
        <text x="180" y="176" textAnchor="middle" fontSize="11" fontWeight="600" fill="#475569">
          Gelombang peristaltik mendorong bolus menuju lambung
        </text>
      </svg>
    );
  }

  if (stageId === "lambung") {
    return (
      <svg viewBox="0 0 360 190" className="w-full h-full max-w-md" aria-label="Animasi pengadukan otot lambung">
        <path
          d="M150 26 C220 28, 255 78, 232 132 C210 172, 130 166, 118 118 C110 86, 136 68, 146 26 Z"
          fill="#FEE2E2"
          stroke="#1E293B"
          strokeWidth="3"
        />
        <g>
          {isPlaying && (
            <animateTransform
              attributeName="transform"
              type="rotate"
              values="0 178 105; 18 178 105; -18 178 105; 0 178 105"
              dur={animDuration}
              repeatCount="indefinite"
            />
          )}
          <circle cx="165" cy="108" r={skipChewing ? 15 : 8} fill="#D97706" stroke="#1E293B" strokeWidth="1.8" />
          <circle cx="192" cy="98" r={skipChewing ? 14 : 8} fill="#F59E0B" stroke="#1E293B" strokeWidth="1.8" />
          <circle cx="180" cy="122" r={skipChewing ? 13 : 7} fill="#B45309" stroke="#1E293B" strokeWidth="1.8" />
        </g>
        <text x="180" y="182" textAnchor="middle" fontSize="11" fontWeight="600" fill="#475569">
          Otot dinding lambung meremas &amp; mengaduk bolus menjadi kimus
        </text>
      </svg>
    );
  }

  if (stageId === "usus_halus") {
    return (
      <svg viewBox="0 0 360 190" className="w-full h-full max-w-md" aria-label="Emulsifikasi fisik lemak oleh empedu">
        {/* Big fat globule vs emulsified micro-droplets */}
        <circle cx="95" cy="92" r="34" fill="#FACC15" stroke="#1E293B" strokeWidth="2.4" />
        <text x="95" y="96" textAnchor="middle" fontSize="11" fontWeight="700" fill="#713F12">
          Lemak Besar
        </text>
        <path d="M142 92 H198" stroke="#0284C7" strokeWidth="3" strokeDasharray="6 4" />
        {disableBile ? (
          <>
            <circle cx="255" cy="92" r="31" fill="#FACC15" stroke="#DC2626" strokeWidth="2.6" strokeDasharray="5 3" />
            <text x="255" y="142" textAnchor="middle" fontSize="11" fontWeight="700" fill="#DC2626">
              Empedu terhambat: gagal emulsi
            </text>
          </>
        ) : (
          <g>
            {[
              [232, 74],
              [262, 68],
              [286, 84],
              [240, 106],
              [270, 108],
              [256, 88],
            ].map(([cx, cy], i) => (
              <circle key={i} cx={cx} cy={cy} r="9" fill="#FDE047" stroke="#15803D" strokeWidth="2" />
            ))}
            <text x="258" y="142" textAnchor="middle" fontSize="11" fontWeight="600" fill="#15803D">
              Emulsi tetesan lemak mikro
            </text>
          </g>
        )}
        <text x="180" y="178" textAnchor="middle" fontSize="11" fontWeight="600" fill="#475569">
          Cairan empedu memecah gumpalan lemak secara fisik (emulsifikasi)
        </text>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 360 190" className="w-full h-full max-w-md" aria-label="Pemadatan sisa di usus besar dan rektum">
      <rect x="44" y="54" width="272" height="72" rx="34" fill="#F1F5F9" stroke="#0F766E" strokeWidth="4" />
      <rect x="80" y="72" width="76" height="36" rx="14" fill="#A16207" opacity="0.65" />
      <rect x="194" y="74" width="84" height="32" rx="12" fill="#78350F" stroke="#1E293B" strokeWidth="2" />
      <path d="M120 44 V24 M150 44 V24 M210 44 V24" stroke="#0284C7" strokeWidth="3" strokeLinecap="round" />
      <text x="180" y="160" textAnchor="middle" fontSize="11" fontWeight="600" fill="#0284C7">
        Air diserap kembali ↑ — ampas memadat secara mekanis
      </text>
    </svg>
  );
};

const ChemicalStageSvg: React.FC<{
  stageId: string;
  isPlaying: boolean;
  animDuration: string;
  overrides: SimulationOverrides;
}> = ({ stageId, isPlaying, animDuration, overrides }) => {
  if (stageId === "mulut") {
    const blocked = overrides.disableAmylase;
    return (
      <svg viewBox="0 0 360 190" className="w-full h-full max-w-md" aria-label="Pemotongan amilum oleh amilase">
        {/* Long starch chain */}
        <g>
          {[60, 92, 124, 156].map((x) => (
            <circle key={x} cx={x} cy="72" r="13" fill="#F59E0B" stroke="#1E293B" strokeWidth="2" />
          ))}
          <text x="108" y="45" textAnchor="middle" fontSize="11" fontWeight="700" fill="#92400E">
            Rantai Amilum
          </text>
        </g>

        {/* Enzyme Pac-Man icon */}
        <g opacity={blocked ? 0.35 : 1}>
          <path d="M198 72 L222 58 A24 24 0 1 0 222 86 Z" fill="#059669" stroke="#1E293B" strokeWidth="2.2">
            {isPlaying && !blocked && (
              <animateTransform attributeName="transform" type="translate" values="0 0; -14 0; 0 0" dur={animDuration} repeatCount="indefinite" />
            )}
          </path>
          <text x="198" y="114" textAnchor="middle" fontSize="11" fontWeight="700" fill={blocked ? "#DC2626" : "#065F46"}>
            {blocked ? "Amilase Nonaktif" : "Enzim Amilase"}
          </text>
        </g>

        {/* Resulting Maltose pairs */}
        {!blocked && (
          <g>
            <circle cx="268" cy="64" r="11" fill="#FDE047" stroke="#1E293B" strokeWidth="2" />
            <circle cx="290" cy="64" r="11" fill="#FDE047" stroke="#1E293B" strokeWidth="2" />
            <circle cx="268" cy="96" r="11" fill="#FDE047" stroke="#1E293B" strokeWidth="2" />
            <circle cx="290" cy="96" r="11" fill="#FDE047" stroke="#1E293B" strokeWidth="2" />
            <text x="279" y="128" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0F172A">
              Maltosa (2 unit)
            </text>
          </g>
        )}
        <text x="180" y="176" textAnchor="middle" fontSize="11" fontWeight="600" fill="#475569">
          Amilum + Amilase (pH 7,0) → Maltosa
        </text>
      </svg>
    );
  }

  if (stageId === "lambung") {
    const lowAcid = overrides.disableHcl;
    return (
      <svg viewBox="0 0 360 190" className="w-full h-full max-w-md" aria-label="HCl dan Pepsin memecah protein">
        {/* Protein chain */}
        {[58, 86, 114, 142].map((x) => (
          <rect key={x} x={x - 10} y="66" width="22" height="22" rx="5" fill="#0D9488" stroke="#1E293B" strokeWidth="2" />
        ))}
        <text x="100" y="50" textAnchor="middle" fontSize="11" fontWeight="700" fill="#115E59">
          Rantai Protein
        </text>
        {/* HCl badge */}
        <circle cx="195" cy="48" r="17" fill={lowAcid ? "#E2E8F0" : "#FEE2E2"} stroke={lowAcid ? "#94A3B8" : "#DC2626"} strokeWidth="2" />
        <text x="195" y="52" textAnchor="middle" fontSize="10" fontWeight="700" fill={lowAcid ? "#64748B" : "#B91C1C"}>
          HCl
        </text>
        {/* Pepsin */}
        <path d="M195 96 L216 84 A20 20 0 1 0 216 108 Z" fill="#059669" stroke="#1E293B" strokeWidth="2" opacity={lowAcid ? 0.4 : 1} />
        <text x="195" y="132" textAnchor="middle" fontSize="11" fontWeight="700" fill="#065F46">
          {lowAcid ? "Pepsin Lemah" : "Pepsin Aktif"}
        </text>
        {/* Peptone fragments */}
        <rect x="256" y="64" width="20" height="20" rx="5" fill="#5EEAD4" stroke="#1E293B" strokeWidth="2" />
        <rect x="282" y="64" width="20" height="20" rx="5" fill="#5EEAD4" stroke="#1E293B" strokeWidth="2" />
        <rect x="268" y="96" width="20" height="20" rx="5" fill="#5EEAD4" stroke="#1E293B" strokeWidth="2" />
        <text x="278" y="134" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0F172A">
          Pepton
        </text>
        <text x="180" y="176" textAnchor="middle" fontSize="11" fontWeight="600" fill="#475569">
          HCl (pH 2,0) mengaktifkan Pepsin → Protein dipecah jadi Pepton
        </text>
      </svg>
    );
  }

  if (stageId === "usus_halus") {
    return (
      <svg viewBox="0 0 420 185" className="w-full h-full max-w-lg" aria-label="Enzim pankreas memecah zat gizi menjadi monomer siap serap">
        {/* 3 parallel reactions with generous non-overlapping spacing */}
        <g fontSize="11.5" fontWeight="700">
          <circle cx="32" cy="44" r="11" fill="#F59E0B" stroke="#1E293B" strokeWidth="1.8" />
          <text x="52" y="48" fill={overrides.disableAmylase ? "#DC2626" : "#0F172A"}>
            Amilase → Glukosa {overrides.disableAmylase ? "(Terhambat)" : "✓"}
          </text>

          <rect x="22" y="78" width="20" height="20" rx="4" fill="#0D9488" stroke="#1E293B" strokeWidth="1.8" />
          <text x="52" y="92" fill="#0F172A">
            Tripsin → Asam Amino ✓
          </text>

          <polygon points="32,122 44,142 20,142" fill="#EAB308" stroke="#1E293B" strokeWidth="1.8" />
          <text x="52" y="134" fill={overrides.disableLipase ? "#DC2626" : "#0F172A"}>
            Lipase → Asam Lemak + Gliserol
          </text>
          <text x="52" y="150" fontSize="10.5" fill={overrides.disableLipase ? "#DC2626" : "#047857"}>
            {overrides.disableLipase ? "Status: Nonaktif (gagal diserap vili)" : "Status: Aktif terserap pembuluh kil ✓"}
          </text>
        </g>

        {/* Flow arrow */}
        <path d="M294 92 H326" stroke="#0284C7" strokeWidth="2.5" strokeDasharray="5 3" />
        {/* Villi absorption target cleanly separated on right */}
        <path d="M338 148 C338 56, 362 56, 362 148 C362 56, 386 56, 386 148" fill="#FECDD3" stroke="#1E293B" strokeWidth="2.2" />
        <text x="362" y="168" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#9F1239">
          Vili Usus
        </text>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 360 190" className="w-full h-full max-w-md" aria-label="Tahap tanpa enzim baru">
      <circle cx="180" cy="82" r="42" fill="#ECFDF5" stroke="#059669" strokeWidth="2.4" strokeDasharray="6 4" />
      <text x="180" y="78" textAnchor="middle" fontSize="12" fontWeight="700" fill="#065F46">
        {stageId === "usus_besar" ? "Bakteri E. coli" : "Jalur Transport"}
      </text>
      <text x="180" y="96" textAnchor="middle" fontSize="11" fill="#047857">
        {stageId === "usus_besar" ? "Sintesis Vit. K & Serap Air" : "Tidak ada enzim baru"}
      </text>
      <text x="180" y="162" textAnchor="middle" fontSize="11" fontWeight="600" fill="#475569">
        {stageId === "usus_besar"
          ? "Pembusukan sisa serat oleh mikrobiota kolon"
          : "Pencernaan kimiawi utama berlangsung di Mulut, Lambung & Usus Halus"}
      </text>
    </svg>
  );
};
