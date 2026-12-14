/* ============================================================================
 * Modul 4B — model dampak asap rokok & polusi udara (ilustratif, SMP).
 *
 * Pure functions. Two exposure levers (smoking level, air quality) give
 * per-year "dose rates"; effects accumulate with exposure time and recover
 * at their own pace after exposure stops:
 *   - silia      : acute slowdown (hours) + chronic loss; regrow in weeks–months
 *   - tar/jelaga : deposits in lung tissue; cleared very slowly
 *   - COHb       : steady state within hours; back to normal in ~1 day
 *   - KV turun   : mostly permanent (emfisema), a small part reversible
 *   - risiko     : bronkitis turun dalam 1–2 tahun, kanker turun perlahan,
 *                  emfisema tidak pulih
 *
 * Calibrated so the PRD example holds: aktif_berat + AQI 165 + 5 tahun →
 * silia 25 %, tar 68 %, COHb 12 %, KV turun 22 %.
 * ========================================================================== */

export type SmokingLevel = 'bebas' | 'pasif' | 'ringan' | 'berat';
export type AirLevel = 'bersih' | 'sedang' | 'tinggi';

export const SMOKING_LEVELS: SmokingLevel[] = ['bebas', 'pasif', 'ringan', 'berat'];
export const AIR_LEVELS: AirLevel[] = ['bersih', 'sedang', 'tinggi'];

export interface SmokingInfo {
  label: string;
  short: string;
  note: string;
  /** irritant dose rate (cilia, airway & alveolar damage) per year */
  irritant: number;
  /** tar deposition rate per year */
  tar: number;
  /** steady-state COHb added on top of the baseline, % */
  co: number;
}

export interface AirInfo {
  label: string;
  short: string;
  /** representative AQI (US EPA scale) */
  aqi: number;
  /** PM2.5 µg/m³ that gives this AQI */
  pm25: number;
  category: string;
  tone: 'good' | 'warn' | 'bad';
  irritant: number;
  /** soot / black-carbon deposition rate per year */
  soot: number;
  co: number;
}

export const SMOKING: Record<SmokingLevel, SmokingInfo> = {
  bebas: { label: 'Bebas Asap', short: 'Bebas asap', note: 'Tidak merokok dan tidak menghirup asap rokok orang lain.', irritant: 0, tar: 0, co: 0 },
  pasif: { label: 'Perokok Pasif', short: 'Perokok pasif', note: 'Sering menghirup asap rokok orang lain di rumah/kendaraan.', irritant: 0.25, tar: 0.15, co: 1 },
  ringan: { label: 'Perokok Aktif Ringan', short: 'Perokok ringan', note: '± 1–10 batang per hari.', irritant: 0.55, tar: 0.5, co: 4 },
  berat: { label: 'Perokok Aktif Berat', short: 'Perokok berat', note: '± 20 batang (1 bungkus) atau lebih per hari.', irritant: 1, tar: 1, co: 9.5 },
};

export const AIR: Record<AirLevel, AirInfo> = {
  bersih: { label: 'Udara Bersih', short: 'Udara bersih', aqi: 30, pm25: 5, category: 'Baik', tone: 'good', irritant: 0, soot: 0, co: 0 },
  sedang: { label: 'Polusi Sedang (Jalan Raya)', short: 'Polusi sedang', aqi: 95, pm25: 33, category: 'Sedang', tone: 'warn', irritant: 0.2, soot: 0.12, co: 0.8 },
  tinggi: { label: 'Polusi Tinggi (Asap Industri / Karhutla)', short: 'Polusi tinggi', aqi: 165, pm25: 76, category: 'Tidak Sehat', tone: 'bad', irritant: 0.45, soot: 0.35, co: 2 },
};

/** normal COHb of a non-smoker in clean air (from the body's own CO), % */
export const COHB_BASE = 0.5;
/** normal vital capacity of a 14-year-old (PRD spirometry example), mL */
export const KV_NORMAL_ML = 3500;

/* ------------------------------------------------------------ calibration */
const REF_YEARS = 5;
const REF_IRRITANT = SMOKING.berat.irritant + AIR.tinggi.irritant; // 1.45
const REF_TAR = SMOKING.berat.tar + AIR.tinggi.soot; // 1.35

/** acute cilia slowdown per unit irritant while smoke is present */
const ACUTE_CILIA = 0.15;
/** chronic cilia loss rate (solved from cilia = 25 % at the reference) */
const K_CILIA = -Math.log(0.25 / (1 - ACUTE_CILIA * REF_IRRITANT)) / (REF_IRRITANT * REF_YEARS);
/** tar deposition rate (solved from tar = 68 % at the reference) */
const K_TAR = -Math.log(1 - 0.68) / (REF_TAR * REF_YEARS);
/** maximum vital-capacity loss in this model, % */
const KV_MAX_DROP = 60;
/** KV damage rate (solved from KV drop = 22 % at the reference) */
const K_KV = -Math.log(1 - 22 / KV_MAX_DROP) / (REF_IRRITANT * REF_YEARS);
/** share of the KV loss that is inflammation/mucus and recovers after quitting */
const KV_REVERSIBLE = 0.35;

/* ---------------------------------------------------------- recovery pace */
const YEAR_H = 365 * 24;
/** cilia regrow: time constant ≈ 3 months */
const TAU_CILIA_Y = 0.25;
/** acute irritation fades within ≈ 2 days */
const TAU_ACUTE_Y = 2 / 365;
/** COHb half-life ≈ 5 hours */
const COHB_HALF_H = 5;
/** tar/soot pigment is cleared very slowly by macrophages */
const TAU_TAR_Y = 20;
/** reversible part of KV loss recovers in ≈ 1 year */
const TAU_KV_Y = 1;
const TAU_BRONKITIS_Y = 1.5;
const TAU_KANKER_Y = 12;

export interface PaparanInput {
  smoking: SmokingLevel;
  air: AirLevel;
  /** time since the start, years (Hari 1 ≈ 1/365) */
  years: number;
  /** exposure stops at this year (Simulasi Pemulihan); null/undefined = never */
  stopYear?: number | null;
}

export interface Risks {
  bronkitis: number;
  emfisema: number;
  kanker: number;
}

export interface PaparanResult {
  cilia_activity_pct: number;
  tar_deposition_pct: number;
  co_hemoglobin_binding_pct: number;
  vital_capacity_drop_pct: number;
  vital_capacity_ml: number;
  /** O₂ delivered to tissue relative to a healthy body, % */
  o2_delivery_pct: number;
  /** extra mucus piled up in the trachea, 0–100 */
  mucus_pct: number;
  /** risk index 0–100 */
  risks: Risks;
  /** still breathing smoke / polluted air at this moment */
  exposed: boolean;
  /** years of exposure so far */
  exposureYears: number;
}

export const RISK_BASE: Risks = { bronkitis: 4, emfisema: 2, kanker: 1 };

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Irritant & tar dose rates of a lever combination (per year). */
export function doseRates(smoking: SmokingLevel, air: AirLevel) {
  const s = SMOKING[smoking];
  const a = AIR[air];
  return { irritant: s.irritant + a.irritant, tar: s.tar + a.soot, co: s.co + a.co };
}

function riskAt(dose: number): Risks {
  return {
    bronkitis: RISK_BASE.bronkitis + 86 * (1 - Math.exp(-dose / 4)),
    emfisema: RISK_BASE.emfisema + 88 * (1 - Math.exp(-Math.pow(dose / 8, 1.5))),
    kanker: RISK_BASE.kanker + 79 * (1 - Math.exp(-Math.pow(dose / 14, 2))),
  };
}

export function computePaparan(input: PaparanInput): PaparanResult {
  const t = Math.max(0, input.years);
  const stop = input.stopYear ?? null;
  const exposed = stop === null || t < stop;
  const s = exposed ? t : Math.max(0, stop);
  const after = t - s;
  const r = doseRates(input.smoking, input.air);

  // smoke arrives within minutes; Hari 1 already shows the acute effects
  const onset = 1 - Math.exp(-s * YEAR_H * 2);

  // ---- silia
  const acuteNow = ACUTE_CILIA * r.irritant * onset * (exposed ? 1 : Math.exp(-after / TAU_ACUTE_Y));
  const chronicAtStop = 1 - Math.exp(-K_CILIA * r.irritant * s);
  const chronic = chronicAtStop * Math.exp(-after / TAU_CILIA_Y);
  const cilia = 100 * (1 - acuteNow) * (1 - chronic);

  // ---- tar
  const tarAtStop = 1 - Math.exp(-K_TAR * r.tar * s);
  const tar = 100 * tarAtStop * Math.exp(-after / TAU_TAR_Y);

  // ---- CO-hemoglobin (steady state within hours)
  const coRamp = 1 - Math.exp(-(s * YEAR_H) / 3);
  const coDecay = exposed ? 1 : Math.pow(0.5, (after * YEAR_H) / COHB_HALF_H);
  const cohb = COHB_BASE + r.co * coRamp * coDecay;

  // ---- vital capacity
  const kvAtStop = KV_MAX_DROP * (1 - Math.exp(-K_KV * r.irritant * s));
  const kvDrop = kvAtStop * (1 - KV_REVERSIBLE) + kvAtStop * KV_REVERSIBLE * Math.exp(-after / TAU_KV_Y);

  // ---- O₂ delivery & mucus
  const o2 = 100 - 1.5 * (cohb - COHB_BASE) - 0.2 * kvDrop;
  const mucus = clamp((100 - cilia) * 0.7 + (exposed ? 20 * r.irritant * onset : 0), 0, 100);

  // ---- risks
  const dose = r.irritant * s;
  const atStop = riskAt(dose);
  const risks: Risks = {
    bronkitis: RISK_BASE.bronkitis + (atStop.bronkitis - RISK_BASE.bronkitis) * Math.exp(-after / TAU_BRONKITIS_Y),
    emfisema: atStop.emfisema, // kerusakan dinding alveolus permanen
    kanker: RISK_BASE.kanker + (atStop.kanker - RISK_BASE.kanker) * Math.exp(-after / TAU_KANKER_Y),
  };

  return {
    cilia_activity_pct: clamp(cilia, 0, 100),
    tar_deposition_pct: clamp(tar, 0, 100),
    co_hemoglobin_binding_pct: clamp(cohb, 0, 100),
    vital_capacity_drop_pct: clamp(kvDrop, 0, 100),
    vital_capacity_ml: KV_NORMAL_ML * (1 - kvDrop / 100),
    o2_delivery_pct: clamp(o2, 0, 100),
    mucus_pct: mucus,
    risks,
    exposed: exposed && (r.irritant > 0 || r.co > 0),
    exposureYears: s,
  };
}

export function riskLevel(v: number): { label: string; tone: 'good' | 'warn' | 'bad' } {
  if (v < 15) return { label: 'Rendah', tone: 'good' };
  if (v < 40) return { label: 'Sedang', tone: 'warn' };
  if (v < 70) return { label: 'Tinggi', tone: 'bad' };
  return { label: 'Sangat tinggi', tone: 'bad' };
}

/* ------------------------------------------------------------- timeline
 * Slider position u ∈ [0, 1] with evenly spaced ticks Hari 1 · Tahun 1 ·
 * Tahun 5 · Tahun 10. The first segment is geometric so the first days
 * and weeks get room too.
 * --------------------------------------------------------------------- */

export const DAY_Y = 1 / 365;
export const TIMELINE_TICKS: Array<{ u: number; years: number; label: string }> = [
  { u: 0, years: DAY_Y, label: 'Hari 1' },
  { u: 1 / 3, years: 1, label: 'Tahun 1' },
  { u: 2 / 3, years: 5, label: 'Tahun 5' },
  { u: 1, years: 10, label: 'Tahun 10' },
];

export function sliderToYears(u: number): number {
  const v = clamp(u, 0, 1);
  if (v <= 1 / 3) return DAY_Y * Math.pow(365, v * 3);
  if (v <= 2 / 3) return 1 + (v - 1 / 3) * 3 * 4;
  return 5 + (v - 2 / 3) * 3 * 5;
}

export function yearsToSlider(y: number): number {
  if (y <= DAY_Y) return 0;
  if (y <= 1) return Math.log(y / DAY_Y) / Math.log(365) / 3;
  if (y <= 5) return 1 / 3 + (y - 1) / 12;
  return Math.min(1, 2 / 3 + (y - 5) / 15);
}

/** id-ID number with up to `digits` decimals */
export function fmtId(v: number, digits = 0): string {
  return v.toLocaleString('id-ID', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

/** "Hari 12", "Bulan 7", "Tahun 3,4" */
export function formatTime(years: number): string {
  const days = Math.round(years * 365);
  if (days < 45) return `Hari ${Math.max(1, days)}`;
  const months = Math.round(years * 12);
  if (months < 12) return `Bulan ${months}`;
  return `Tahun ${fmtId(Math.round(years * 10) / 10, 1)}`;
}
