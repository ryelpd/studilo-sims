import React, { useMemo } from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  HeartPulse,
  ShieldCheck,
} from "lucide-react";
import {
  DISORDERS_DATA,
  GENERATED_ASSETS,
  type DisorderInfo,
} from "../data/digestiveData";
import {
  evaluateDigestiveCare,
  type CareHabits,
} from "../logic/simulationEngine";

export type ClinicSubMode = "gangguan" | "perawatan";

interface ClinicCareModuleProps {
  subMode: ClinicSubMode;
  selectedDisorderId: string;
  onSelectDisorder: (id: string) => void;
  careHabits: CareHabits;
  onChangeHabit: <K extends keyof CareHabits>(key: K, value: CareHabits[K]) => void;
  timeLapseMonth: number;
  onChangeTimeLapse: (month: number) => void;
  inspectorOpen: boolean;
}

export const ClinicCareModule: React.FC<ClinicCareModuleProps> = ({
  subMode,
  selectedDisorderId,
  onSelectDisorder,
  careHabits,
  onChangeHabit,
  timeLapseMonth,
  onChangeTimeLapse,
  inspectorOpen,
}) => {
  const disorder: DisorderInfo = useMemo(
    () =>
      DISORDERS_DATA.find((d) => d.id === selectedDisorderId) ?? DISORDERS_DATA[0],
    [selectedDisorderId]
  );

  const careOutcome = useMemo(
    () => evaluateDigestiveCare(careHabits, timeLapseMonth),
    [careHabits, timeLapseMonth]
  );

  const timeLabel =
    timeLapseMonth <= 0.5
      ? "Minggu 1"
      : timeLapseMonth <= 1.2
        ? "Bulan 1"
        : timeLapseMonth <= 2.2
          ? "Bulan 2"
          : "Bulan 3";

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div
        className={`h-full w-full overflow-y-auto lab-scroll pt-20 pb-24 px-5 md:px-8 transition-[padding] duration-200 ${
          inspectorOpen ? "lg:pr-[360px]" : "lg:pr-8"
        }`}
      >
        {subMode === "gangguan" ? (
          <div className="mx-auto max-w-5xl flex flex-col gap-6">
            <div>
              <p className="text-xs font-medium text-teal-700">
                Modul 4 · Sub-Modul 4A · Explorer Gangguan &amp; Penyakit Pencernaan
              </p>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 mt-1">
                Klinik Identifikasi 7 Gangguan Sistem Pencernaan
              </h1>
            </div>

            {/* 7 Disorder Selector Strip */}
            <div className="flex flex-wrap gap-2">
              {DISORDERS_DATA.map((item) => {
                const active = item.id === disorder.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectDisorder(item.id)}
                    aria-pressed={active}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
                      active
                        ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                        : "bg-white text-slate-700 border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    {item.name}
                  </button>
                );
              })}
            </div>

            {/* Visual Pathology & Anatomy Split */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
              <div className="xl:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div>
                      <p className="text-xs text-slate-500">
                        Organ terdampak: <strong className="text-slate-800">{disorder.affectedOrganLabel}</strong>
                      </p>
                      <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                        {disorder.name}
                      </h2>
                    </div>
                    <span className="text-xs font-semibold text-red-700 whitespace-nowrap">
                      {disorder.severityLabel}
                    </span>
                  </div>

                  {/* Direct 2D Pathology Illustration */}
                  <div
                    data-testid="disorder-visual-canvas"
                    className="mt-4 rounded-xl bg-[#F8FAFC] border border-slate-200/80 aspect-[4/3] overflow-hidden flex items-center justify-center p-3"
                  >
                    {disorder.visualFocus === "gastritis" ? (
                      <div className="relative w-full h-full">
                        <img
                          src={GENERATED_ASSETS.clinicGastritis}
                          alt="Perbandingan mukosa lambung sehat vs gastritis dan tukak lambung"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                        <span className="absolute bottom-2 left-3 bg-white/90 px-2 py-0.5 rounded-md text-[11px] font-semibold text-teal-800 border border-slate-200">
                          Kiri: Mukosa Sehat
                        </span>
                        <span className="absolute bottom-2 right-3 bg-white/90 px-2 py-0.5 rounded-md text-[11px] font-semibold text-red-700 border border-slate-200">
                          Kanan: Gastritis &amp; Tukak
                        </span>
                      </div>
                    ) : (
                      <DisorderVectorPlate focus={disorder.visualFocus} />
                    )}
                  </div>
                </div>

                <p className="text-xs text-slate-700 mt-4 leading-relaxed">
                  <strong>Dampak Fisiologis:</strong> {disorder.physiologicalImpact}
                </p>
              </div>

              {/* Clinical Breakdown Card */}
              <div className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-red-600" aria-hidden="true" />
                    Penyebab Utama
                  </h3>
                  <ul className="mt-2 space-y-1.5">
                    {disorder.causes.map((c, idx) => (
                      <li key={idx} className="text-xs text-slate-700 leading-relaxed">
                        {idx + 1}. {c}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t border-slate-100">
                  <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Activity className="w-4 h-4 text-amber-600" aria-hidden="true" />
                    Gejala yang Diamati
                  </h3>
                  <ul className="mt-2 space-y-1.5">
                    {disorder.symptoms.map((s, idx) => (
                      <li key={idx} className="text-xs text-slate-700 leading-relaxed">
                        • {s}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t border-slate-100">
                  <h3 className="text-xs font-bold text-teal-800 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-teal-700" aria-hidden="true" />
                    Langkah Pencegahan
                  </h3>
                  <ul className="mt-2 space-y-1.5">
                    {disorder.preventionTips.map((tip, idx) => (
                      <li key={idx} className="text-xs text-slate-700 leading-relaxed">
                        • {tip}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Sub-Modul 4B: Digestive Care Simulator (Time-Lapse) */
          <div className="mx-auto max-w-5xl flex flex-col gap-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-teal-700">
                  Modul 4 · Sub-Modul 4B · Digestive Care Simulator ({timeLabel})
                </p>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 mt-1">
                  Simulasi Kebiasaan Harian &amp; Perawatan Pencernaan
                </h1>
              </div>

              {/* Time-Lapse Selector */}
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-slate-200 shadow-xs">
                {[
                  { label: "Minggu 1", value: 0.25 },
                  { label: "Bulan 1", value: 1 },
                  { label: "Bulan 2", value: 2 },
                  { label: "Bulan 3", value: 3 },
                ].map((step) => (
                  <button
                    key={step.label}
                    type="button"
                    onClick={() => onChangeTimeLapse(step.value)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      Math.abs(timeLapseMonth - step.value) < 0.2
                        ? "bg-teal-700 text-white"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {step.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Visual Organ Health Transition Stage */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <HeartPulse className="w-5 h-5 text-teal-700" aria-hidden="true" />
                  <div>
                    <p className="text-xs text-slate-500">
                      Proyeksi Kondisi Saluran Cerna — {timeLabel}
                    </p>
                    <h2 className="text-base font-bold text-slate-900">
                      {careOutcome.overallLabel}
                    </h2>
                  </div>
                </div>
                <span className="text-xs font-mono text-slate-600 tabular-nums">
                  Air: {careHabits.waterLiters.toFixed(1)} L/hari
                </span>
              </div>

              {/* 4 Visual Organ Indicators */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
                <HealthOrganCard
                  title="Mukosa Lambung"
                  score={careOutcome.mucosaScore}
                  status={careOutcome.mucosaStatus}
                  visual="mucosa"
                />
                <HealthOrganCard
                  title="Gerak Usus Besar"
                  score={careOutcome.colonScore}
                  status={careOutcome.colonStatus}
                  visual="colon"
                />
                <HealthOrganCard
                  title="Mikrobiota Usus"
                  score={careOutcome.microbiotaScore}
                  status={careOutcome.microbiotaStatus}
                  visual="microbiota"
                />
                <HealthOrganCard
                  title="Kesehatan Gigi"
                  score={careOutcome.dentalScore}
                  status={careOutcome.dentalStatus}
                  visual="dental"
                />
              </div>

              {/* Personalized Care Guidance */}
              <div className="p-4 rounded-xl bg-teal-50/70 border border-teal-200">
                <h3 className="text-xs font-bold text-teal-950 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-teal-700" aria-hidden="true" />
                  Panduan Perawatan Personal Berdasarkan Kebiasaanmu
                </h3>
                <ul className="mt-2 space-y-1.5">
                  {careOutcome.guidance.map((tip, idx) => (
                    <li key={idx} className="text-xs text-slate-800 leading-relaxed">
                      • {tip}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right Floating Inspector */}
      {inspectorOpen && (
        <aside
          aria-label={
            subMode === "gangguan"
              ? "Ringkasan Klinik Gangguan"
              : "6 Tuas Kebiasaan Harian Perawatan Pencernaan"
          }
          className="fixed bottom-20 left-4 right-4 lg:left-auto lg:top-20 lg:bottom-24 lg:right-5 lg:w-[328px] max-h-[40vh] lg:max-h-none frosted-hud border border-slate-200/90 rounded-2xl shadow-lg p-4 overflow-y-auto lab-scroll z-20"
        >
          {subMode === "gangguan" ? (
            <div className="space-y-3">
              <p className="text-xs font-medium text-teal-700">
                Peta Lokasi Organ Terdampak
              </p>
              <h3 className="text-base font-bold text-slate-900">
                {disorder.name}
              </h3>

              {/* Mini Anatomical Target Map */}
              <div className="relative rounded-xl border border-slate-200 bg-[#F8FAFC] aspect-[3/4] max-h-[250px] mx-auto overflow-hidden">
                <img
                  src={GENERATED_ASSETS.anatomyBase}
                  alt={`Peta lokasi organ terdampak ${disorder.affectedOrganLabel}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain opacity-90"
                />
                {(() => {
                  const coords: Record<string, { x: number; y: number }> = {
                    mulut: { x: 43, y: 15 },
                    hati_empedu: { x: 40, y: 52 },
                    lambung: { x: 58, y: 54 },
                    usus_halus: { x: 51, y: 73 },
                    usus_besar: { x: 34, y: 74 },
                  };
                  const pt = coords[disorder.affectedOrganId] ?? { x: 52, y: 60 };
                  return (
                    <span
                      style={{
                        left: `${pt.x}%`,
                        top: `${pt.y}%`,
                        borderColor: disorder.organAccentHex,
                        backgroundColor: `${disorder.organAccentHex}28`,
                      }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full border-3 shadow-sm"
                      aria-hidden="true"
                    />
                  );
                })()}
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <p className="font-semibold text-slate-900">Organ Target</p>
                <p className="text-slate-600 mt-0.5">{disorder.affectedOrganLabel}</p>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Lanjutkan ke <strong>Sub-Modul 4B · Simulator Perawatan</strong> di bilah bawah untuk menguji bagaimana 6 kebiasaan harian melindungi organ ini selama 3 bulan.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              <div>
                <p className="text-xs font-medium text-teal-700">
                  6 Tuas Perawatan Harian
                </p>
                <h3 className="text-sm font-bold text-slate-900 mt-0.5">
                  Atur Kebiasaan &amp; Amati Dampak
                </h3>
              </div>

              <HabitSlider
                id="habit-meal"
                label="Pola & Jadwal Makan"
                value={careHabits.mealRegularity}
                min={1}
                max={5}
                step={1}
                displayValue={
                  careHabits.mealRegularity <= 2
                    ? "Sering telat/lewat"
                    : careHabits.mealRegularity === 3
                      ? "Cukup teratur"
                      : "Teratur 3× sehari"
                }
                onChange={(v) => onChangeHabit("mealRegularity", v)}
              />

              <HabitSlider
                id="habit-fiber"
                label="Keseimbangan Serat & Gizi"
                value={careHabits.fiberBalance}
                min={1}
                max={5}
                step={1}
                displayValue={
                  careHabits.fiberBalance <= 2
                    ? "Ultra-proses dominan"
                    : careHabits.fiberBalance === 3
                      ? "Sedang"
                      : "Sayur & buah cukup"
                }
                onChange={(v) => onChangeHabit("fiberBalance", v)}
              />

              <HabitSlider
                id="habit-water"
                label="Asupan Air Putih"
                value={careHabits.waterLiters}
                min={0.5}
                max={2.5}
                step={0.1}
                displayValue={`${careHabits.waterLiters.toFixed(1)} L/hari`}
                onChange={(v) => onChangeHabit("waterLiters", v)}
              />

              <HabitSlider
                id="habit-chew"
                label="Kebiasaan Mengunyah"
                value={careHabits.chewingPace}
                min={1}
                max={5}
                step={1}
                displayValue={
                  careHabits.chewingPace <= 2
                    ? "Terburu-buru"
                    : careHabits.chewingPace === 3
                      ? "Sedang"
                      : "Pelan & halus"
                }
                onChange={(v) => onChangeHabit("chewingPace", v)}
              />

              <HabitSlider
                id="habit-hygiene"
                label="Kebersihan & Cuci Tangan"
                value={careHabits.foodHygiene}
                min={1}
                max={5}
                step={1}
                displayValue={
                  careHabits.foodHygiene <= 2
                    ? "Kurang higienis"
                    : careHabits.foodHygiene === 3
                      ? "Kadang cuci tangan"
                      : "Higienis & cuci tangan"
                }
                onChange={(v) => onChangeHabit("foodHygiene", v)}
              />

              <HabitSlider
                id="habit-oral"
                label="Kebersihan Mulut & Aktivitas"
                value={careHabits.oralAndActivity}
                min={1}
                max={5}
                step={1}
                displayValue={
                  careHabits.oralAndActivity <= 2
                    ? "Jarang sikat & pasif"
                    : careHabits.oralAndActivity === 3
                      ? "Cukup aktif"
                      : "Rutin sikat & aktif"
                }
                onChange={(v) => onChangeHabit("oralAndActivity", v)}
              />
            </div>
          )}
        </aside>
      )}
    </div>
  );
};

const HabitSlider: React.FC<{
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  displayValue: string;
  onChange: (val: number) => void;
}> = ({ id, label, value, min, max, step, displayValue, onChange }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between gap-2 text-xs">
      <label htmlFor={id} className="font-semibold text-slate-800">
        {label}
      </label>
      <span className="font-mono text-[11px] text-teal-800 font-semibold tabular-nums">
        {displayValue}
      </span>
    </div>
    <input
      id={id}
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-teal-700"
    />
  </div>
);

const HealthOrganCard: React.FC<{
  title: string;
  score: number;
  status: string;
  visual: "mucosa" | "colon" | "microbiota" | "dental";
}> = ({ title, score, status, visual }) => {
  const tone =
    score >= 75
      ? { bar: "#059669", text: "text-emerald-800", bg: "bg-emerald-50/60 border-emerald-200" }
      : score >= 52
        ? { bar: "#D97706", text: "text-amber-800", bg: "bg-amber-50/60 border-amber-200" }
        : { bar: "#DC2626", text: "text-red-800", bg: "bg-red-50/60 border-red-200" };

  return (
    <div className={`p-3.5 rounded-xl border ${tone.bg} flex flex-col justify-between`}>
      <div>
        <div className="flex items-center justify-between gap-1">
          <p className="text-xs font-bold text-slate-900">{title}</p>
          <span className="text-xs font-mono font-bold text-slate-800 tabular-nums">
            {score}%
          </span>
        </div>

        {/* Simple dynamic mini visual indicator */}
        <svg viewBox="0 0 120 42" className="w-full h-10 my-2" aria-hidden="true">
          {visual === "mucosa" && (
            <>
              <path
                d="M8 30 Q30 12 60 24 T112 22"
                fill="none"
                stroke={tone.bar}
                strokeWidth="7"
                strokeLinecap="round"
              />
              {score < 55 && (
                <circle cx="66" cy="24" r="5" fill="#DC2626" stroke="#FFFFFF" strokeWidth="1.5" />
              )}
            </>
          )}
          {visual === "colon" && (
            <>
              <rect x="10" y="14" width="100" height="16" rx="8" fill="#FFFFFF" stroke={tone.bar} strokeWidth="2.4" />
              <circle cx="34" cy="22" r="4.5" fill={tone.bar} />
              <circle cx="60" cy="22" r="4.5" fill={tone.bar} />
              <circle cx="86" cy="22" r="4.5" fill={tone.bar} />
            </>
          )}
          {visual === "microbiota" && (
            <>
              {[22, 46, 70, 94].map((x, idx) => (
                <ellipse
                  key={x}
                  cx={x}
                  cy={idx % 2 === 0 ? 18 : 26}
                  rx="8"
                  ry="4"
                  fill={idx < Math.ceil(score / 25) ? "#059669" : "#CBD5E1"}
                />
              ))}
            </>
          )}
          {visual === "dental" && (
            <>
              <path
                d="M44 10 C44 6, 76 6, 76 10 L73 32 C72 37, 65 37, 63 30 L57 30 C55 37, 48 37, 47 32 Z"
                fill="#FFFFFF"
                stroke="#1E293B"
                strokeWidth="2"
              />
              {score < 58 && <circle cx="64" cy="17" r="4" fill="#7C2D12" />}
            </>
          )}
        </svg>
      </div>

      <div>
        <div className="h-1.5 rounded-full bg-white/80 overflow-hidden mb-1.5">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${score}%`, backgroundColor: tone.bar }}
          />
        </div>
        <p className={`text-[11px] font-semibold ${tone.text}`}>{status}</p>
      </div>
    </div>
  );
};

const DisorderVectorPlate: React.FC<{
  focus: DisorderInfo["visualFocus"];
}> = ({ focus }) => {
  switch (focus) {
    case "diare":
      return (
        <svg viewBox="0 0 380 260" className="w-full h-full" aria-label="Ilustrasi diare pada kolon">
          <rect x="44" y="64" width="292" height="106" rx="48" fill="#E0F2FE" stroke="#0284C7" strokeWidth="4" />
          <path d="M84 118 Q130 92 178 118 T276 118" fill="none" stroke="#0284C7" strokeWidth="10" strokeLinecap="round" />
          <path d="M272 118 L298 118" stroke="#DC2626" strokeWidth="6" strokeLinecap="round" />
          <circle cx="136" cy="96" r="7" fill="#DC2626" />
          <circle cx="212" cy="134" r="7" fill="#DC2626" />
          <text x="190" y="212" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0F172A">
            Peristaltik Terlalu Cepat · Air Tidak Terserap Optimal
          </text>
        </svg>
      );
    case "konstipasi":
      return (
        <svg viewBox="0 0 380 260" className="w-full h-full" aria-label="Ilustrasi konstipasi sembelit">
          <rect x="44" y="64" width="292" height="106" rx="48" fill="#FEF3C7" stroke="#B45309" strokeWidth="4" />
          {[112, 162, 212, 260].map((cx) => (
            <polygon
              key={cx}
              points={`${cx - 18},110 ${cx},92 ${cx + 18},112 ${cx + 12},138 ${cx - 14},136`}
              fill="#78350F"
              stroke="#1E293B"
              strokeWidth="2.4"
            />
          ))}
          <text x="190" y="212" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0F172A">
            Penyerapan Air Berlebih · Feses Kering &amp; Mengeras
          </text>
        </svg>
      );
    case "apendisitis":
      return (
        <svg viewBox="0 0 380 260" className="w-full h-full" aria-label="Ilustrasi radang usus buntu apendisitis">
          <path d="M120 44 V148 C120 176, 178 176, 178 148 V44" fill="#FDE68A" stroke="#1E293B" strokeWidth="3.5" />
          {/* Inflamed appendix */}
          <path d="M158 168 C178 198, 224 216, 252 198 C264 190, 256 172, 238 176 C214 180, 186 168, 174 156" fill="#EF4444" stroke="#991B1B" strokeWidth="3.5" />
          <circle cx="192" cy="176" r="9" fill="#78350F" stroke="#FFFFFF" strokeWidth="2" />
          <text x="190" y="236" textAnchor="middle" fontSize="13" fontWeight="700" fill="#991B1B">
            Sumbatan Pangkal Umbai Cacing → Pembengkakan &amp; Radang
          </text>
        </svg>
      );
    case "karies":
      return (
        <svg viewBox="0 0 380 260" className="w-full h-full" aria-label="Ilustrasi karies gigi">
          <path d="M132 58 C132 34, 248 34, 248 58 L238 174 C234 202, 206 202, 198 164 L182 164 C174 202, 146 202, 142 174 Z" fill="#FFFFFF" stroke="#1E293B" strokeWidth="3.5" />
          {/* Dentin + Pulp */}
          <path d="M158 92 C158 76, 222 76, 222 92 L214 152 H166 Z" fill="#FEF3C7" stroke="#D97706" strokeWidth="2" />
          {/* Caries cavity */}
          <path d="M204 42 C222 46, 236 62, 230 84 C214 90, 196 76, 198 54 Z" fill="#451A03" stroke="#DC2626" strokeWidth="2.4" />
          <text x="190" y="230" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0F172A">
            Asam Bakteri Mengikis Email Menembus Dentin Gigi
          </text>
        </svg>
      );
    case "hepatitis":
      return (
        <svg viewBox="0 0 380 260" className="w-full h-full" aria-label="Ilustrasi peradangan hati hepatitis">
          <path d="M74 152 C74 74, 180 54, 294 74 C272 134, 214 166, 114 176 Z" fill="#CA8A04" stroke="#1E293B" strokeWidth="3.5" />
          <circle cx="152" cy="118" r="14" fill="#DC2626" opacity="0.65" />
          <circle cx="206" cy="108" r="18" fill="#DC2626" opacity="0.55" />
          <circle cx="178" cy="144" r="12" fill="#DC2626" opacity="0.6" />
          <text x="190" y="218" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0F172A">
            Peradangan Sel Hati · Gangguan Sekresi Empedu &amp; Detoksifikasi
          </text>
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 380 260" className="w-full h-full" aria-label="Ilustrasi ketidakseimbangan nutrisi">
          <line x1="70" y1="154" x2="310" y2="112" stroke="#1E293B" strokeWidth="5" strokeLinecap="round" />
          <polygon points="190,134 170,192 210,192" fill="#475569" />
          <rect x="78" y="102" width="54" height="44" rx="8" fill="#DC2626" stroke="#1E293B" strokeWidth="2.4" />
          <text x="105" y="128" textAnchor="middle" fontSize="10" fontWeight="700" fill="#FFFFFF">Gula/Lemak</text>
          <rect x="252" y="76" width="44" height="30" rx="8" fill="#059669" stroke="#1E293B" strokeWidth="2.4" />
          <text x="274" y="95" textAnchor="middle" fontSize="10" fontWeight="700" fill="#FFFFFF">Serat</text>
          <text x="190" y="226" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0F172A">
            Ketidakseimbangan Asupan Energi &amp; Zat Gizi Jangka Panjang
          </text>
        </svg>
      );
  }
};
