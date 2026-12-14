/* ============================================================================
 * Modul 3 — Lab Praktikum Sifat Fisik & Kimia Tanah (TP 5 & TP 6).
 * Pure data + models (no three.js): 4 soil samples (PRD JSON schema), USDA
 * texture triangle, sedimentation, percolation, plant support, pH tests,
 * N-P-K availability vs pH and long-term fertilisation comparison.
 * ========================================================================== */

export type SampleId = 'pasir' | 'lempung' | 'liat' | 'humus';
export type Level = 'Rendah' | 'Sedang' | 'Tinggi';

export interface SoilSample {
  id: SampleId;
  name: string;
  short: string;
  color: string;
  desc: string;
  physical: {
    sandPct: number;
    siltPct: number;
    clayPct: number;
    organicMatterPct: number;
    /** seconds until the water that can pass has passed (stopwatch) */
    percolationSec: number;
    /** mL of the 100 mL poured that the soil keeps */
    waterRetainedMl: number;
  };
  chemical: { ph: number };
  biological: { earthworm: Level; decomposer: 'Lambat' | 'Sedang' | 'Aktif' };
}

export const SAMPLE_IDS: SampleId[] = ['pasir', 'lempung', 'liat', 'humus'];

export const SAMPLES: Record<SampleId, SoilSample> = {
  pasir: {
    id: 'pasir',
    name: 'Tanah Berpasir',
    short: 'Berpasir',
    color: '#c99a4b',
    desc: 'Butiran kasar dan lepas, pori besar. Air dan hara cepat lolos ke bawah.',
    physical: { sandPct: 88, siltPct: 7, clayPct: 5, organicMatterPct: 0.8, percolationSec: 14, waterRetainedMl: 18 },
    chemical: { ph: 5.2 },
    biological: { earthworm: 'Rendah', decomposer: 'Lambat' },
  },
  lempung: {
    id: 'lempung',
    name: 'Tanah Lempung (Loam)',
    short: 'Lempung',
    color: '#8a6a48',
    desc: 'Campuran pasir, debu, dan liat yang seimbang. Gembur, cukup menyimpan air dan udara.',
    physical: { sandPct: 42, siltPct: 38, clayPct: 20, organicMatterPct: 2.6, percolationSec: 36, waterRetainedMl: 46 },
    chemical: { ph: 6.3 },
    biological: { earthworm: 'Sedang', decomposer: 'Sedang' },
  },
  liat: {
    id: 'liat',
    name: 'Tanah Liat',
    short: 'Liat',
    color: '#a85f44',
    desc: 'Butiran sangat halus dan lengket, pori sangat kecil. Air lambat meresap dan mudah menggenang.',
    physical: { sandPct: 15, siltPct: 25, clayPct: 60, organicMatterPct: 1.8, percolationSec: 150, waterRetainedMl: 80 },
    chemical: { ph: 7.9 },
    biological: { earthworm: 'Rendah', decomposer: 'Lambat' },
  },
  humus: {
    id: 'humus',
    name: 'Tanah Berhumus (Lempung Berhumus)',
    short: 'Berhumus',
    color: '#3f2e22',
    desc: 'Lempung kaya bahan organik: remah, gelap, menyimpan air sekaligus beraerasi baik.',
    physical: { sandPct: 40, siltPct: 40, clayPct: 20, organicMatterPct: 5.5, percolationSec: 42, waterRetainedMl: 64 },
    chemical: { ph: 6.6 },
    biological: { earthworm: 'Tinggi', decomposer: 'Aktif' },
  },
};

/* ------------------------------------------------------------ helpers --- */

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export function smoothstep(a: number, b: number, x: number) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
/** Indonesian decimal format: 6.6 → "6,6". */
export function fmt(v: number, digits = 1) {
  return v.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/* ------------------------------------------- USDA texture triangle --- */

export type TextureClass =
  | 'pasir'
  | 'pasir_berlempung'
  | 'lempung_berpasir'
  | 'lempung'
  | 'lempung_berdebu'
  | 'debu'
  | 'lempung_liat_berpasir'
  | 'lempung_berliat'
  | 'lempung_liat_berdebu'
  | 'liat_berpasir'
  | 'liat_berdebu'
  | 'liat';

/** Class polygons as [sand %, clay %] vertices (silt = 100 − sand − clay). */
export const TEXTURE_CLASSES: Array<{ id: TextureClass; label: string; en: string; poly: Array<[number, number]> }> = [
  { id: 'liat', label: 'Liat', en: 'Clay', poly: [[0, 100], [0, 60], [20, 40], [45, 40], [45, 55]] },
  { id: 'liat_berdebu', label: 'Liat Berdebu', en: 'Silty clay', poly: [[0, 60], [0, 40], [20, 40]] },
  { id: 'liat_berpasir', label: 'Liat Berpasir', en: 'Sandy clay', poly: [[45, 55], [45, 35], [65, 35]] },
  { id: 'lempung_berliat', label: 'Lempung Berliat', en: 'Clay loam', poly: [[20, 40], [45, 40], [45, 27], [20, 27]] },
  { id: 'lempung_liat_berdebu', label: 'Lempung Liat Berdebu', en: 'Silty clay loam', poly: [[0, 40], [20, 40], [20, 27], [0, 27]] },
  { id: 'lempung_liat_berpasir', label: 'Lempung Liat Berpasir', en: 'Sandy clay loam', poly: [[45, 35], [65, 35], [80, 20], [52, 20], [45, 27]] },
  { id: 'lempung', label: 'Lempung', en: 'Loam', poly: [[45, 27], [23, 27], [43, 7], [52, 7], [52, 20]] },
  { id: 'lempung_berdebu', label: 'Lempung Berdebu', en: 'Silt loam', poly: [[23, 27], [0, 27], [0, 12], [8, 12], [20, 0], [50, 0], [43, 7]] },
  { id: 'debu', label: 'Debu', en: 'Silt', poly: [[0, 12], [0, 0], [20, 0], [8, 12]] },
  { id: 'lempung_berpasir', label: 'Lempung Berpasir', en: 'Sandy loam', poly: [[52, 20], [80, 20], [85, 15], [70, 0], [50, 0], [43, 7], [52, 7]] },
  { id: 'pasir_berlempung', label: 'Pasir Berlempung', en: 'Loamy sand', poly: [[70, 0], [85, 15], [90, 10], [85, 0]] },
  { id: 'pasir', label: 'Pasir', en: 'Sand', poly: [[85, 0], [90, 10], [100, 0]] },
];

/** USDA texture class from sand / silt / clay % (normalised to 100). */
export function textureClass(sandIn: number, siltIn: number, clayIn: number): TextureClass {
  const sum = sandIn + siltIn + clayIn || 1;
  const sand = (sandIn / sum) * 100;
  const silt = (siltIn / sum) * 100;
  const clay = (clayIn / sum) * 100;
  if (silt + 1.5 * clay < 15) return 'pasir';
  if (silt + 2 * clay < 30) return 'pasir_berlempung';
  if (clay >= 40 && silt >= 40) return 'liat_berdebu';
  if (clay >= 35 && sand > 45) return 'liat_berpasir';
  if (clay >= 40) return 'liat';
  if (clay >= 27 && sand <= 20) return 'lempung_liat_berdebu';
  if (clay >= 27 && sand <= 45) return 'lempung_berliat';
  if (clay >= 20 && silt < 28 && sand > 45) return 'lempung_liat_berpasir';
  if (silt >= 80 && clay < 12) return 'debu';
  if (silt >= 50) return 'lempung_berdebu';
  if (clay >= 7 && silt >= 28 && sand <= 52) return 'lempung';
  return 'lempung_berpasir';
}

export function textureLabel(c: TextureClass) {
  return TEXTURE_CLASSES.find((t) => t.id === c)!.label;
}

/** Position in a unit-side triangle: sand corner bottom-left, silt bottom-right, clay top. */
export function triangleXY(sand: number, clay: number): [number, number] {
  const silt = 100 - sand - clay;
  const h = Math.sqrt(3) / 2;
  return [(silt + clay / 2) / 100, h * (1 - clay / 100)];
}

/* ------------------------------------------------- sedimentation --- */

/** Settling clock: u (0…1 of the accelerated run) → hours since shaking. */
export const settleHours = (u: number) => 24 * Math.pow(clamp01(u), 3);

export function hoursLabel(h: number) {
  if (h < 1 / 60) return `${Math.round(h * 3600)} detik`;
  if (h < 1) return `${Math.round(h * 60)} menit`;
  return `${fmt(h, h < 10 ? 1 : 0)} jam`;
}

/**
 * Fraction (0…1) of each particle size settled after `h` hours (Stokes: big
 * grains fall first). Sand ≈ 1 min, silt ≈ 2 h, clay ≈ 1 day.
 */
export function settled(h: number) {
  return {
    sand: smoothstep(0, 0.025, h),
    silt: smoothstep(0.01, 2.2, h),
    clay: smoothstep(1.5, 24, h),
  };
}

/** Sedimentation readout for a sample at u (0…1). */
export function sediment(sample: SoilSample, u: number) {
  const h = settleHours(u);
  const s = settled(h);
  const p = sample.physical;
  const layers = { sand: (p.sandPct / 100) * s.sand, silt: (p.siltPct / 100) * s.silt, clay: (p.clayPct / 100) * s.clay };
  const suspended = (p.siltPct * (1 - s.silt) * 0.7 + p.clayPct * (1 - s.clay) * 1.2 + p.sandPct * (1 - s.sand) * 0.3) / 100;
  return {
    hours: h,
    settled: s,
    layers,
    turbidity: clamp01(suspended * 1.6),
    /** settled layer thickness as % of the whole sample (what is read off the tube so far) */
    readPct: { sand: layers.sand * 100, silt: layers.silt * 100, clay: layers.clay * 100 },
    complete: u >= 0.999,
  };
}

/* ---------------------------------------------------- percolation --- */

export const POUR_ML = 100;

/** State of one funnel `s` stopwatch-seconds after 100 mL was poured. */
export function percolation(sample: SoilSample, s: number) {
  const T = sample.physical.percolationSec;
  const P = POUR_ML - sample.physical.waterRetainedMl;
  const infilT = T * 0.55;
  const infiltrated = POUR_ML * (1 - Math.pow(1 - clamp01(s / infilT), 1.6));
  const x = clamp01((s - 0.08 * T) / (0.92 * T));
  const passed = P * (1 - Math.pow(1 - x, 2));
  const dx = 1e-3 * T;
  const x2 = clamp01((s + dx - 0.08 * T) / (0.92 * T));
  const flow = (P * (1 - Math.pow(1 - x2, 2)) - passed) / dx;
  return {
    head: Math.max(0, POUR_ML - infiltrated),
    passed,
    retained: Math.max(0, infiltrated - passed),
    flow: Math.max(0, flow),
    done: s >= T,
  };
}

/** Stopwatch time when every funnel has finished. */
export const PERC_MAX_SEC = Math.max(...SAMPLE_IDS.map((id) => SAMPLES[id].physical.percolationSec));

/** "01:23,4" stopwatch format. */
export function stopwatch(s: number) {
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${String(m).padStart(2, '0')}:${r.toFixed(1).padStart(4, '0').replace('.', ',')}`;
}

/* --------------------------------------------------------- pH tests --- */

export const PH_MIN = 4;
export const PH_MAX = 9;

export type PhCategory = 'Sangat masam' | 'Masam' | 'Agak masam' | 'Netral' | 'Agak basa' | 'Basa';

export const PH_CATEGORIES: Array<{ label: PhCategory; max: number }> = [
  { label: 'Sangat masam', max: 4.5 },
  { label: 'Masam', max: 5.5 },
  { label: 'Agak masam', max: 6.5 },
  { label: 'Netral', max: 7.5 },
  { label: 'Agak basa', max: 8.5 },
  { label: 'Basa', max: Infinity },
];

export function phCategory(ph: number): PhCategory {
  return PH_CATEGORIES.find((c) => ph < c.max)!.label;
}

const UNIVERSAL: Array<[number, [number, number, number]]> = [
  [4, [214, 46, 38]],
  [5, [238, 120, 36]],
  [6, [236, 200, 40]],
  [7, [76, 170, 72]],
  [8, [30, 130, 150]],
  [9, [58, 66, 160]],
];

/** Universal indicator colour (hex) for a pH. */
export function universalColor(ph: number) {
  const p = Math.min(PH_MAX, Math.max(PH_MIN, ph));
  let i = 0;
  while (i < UNIVERSAL.length - 2 && p > UNIVERSAL[i + 1][0]) i++;
  const [a, ca] = UNIVERSAL[i];
  const [b, cb] = UNIVERSAL[i + 1];
  const t = (p - a) / (b - a);
  const c = ca.map((v, k) => Math.round(v + (cb[k] - v) * t));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}

export const LITMUS_RED = '#d9534f';
export const LITMUS_BLUE = '#3f6fc4';

/** Red & blue litmus strips after dipping. */
export function litmus(ph: number) {
  const mix = (a: string, b: string, t: number) => {
    const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
    const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
    return '#' + pa.map((v, k) => Math.round(v + (pb[k] - v) * t).toString(16).padStart(2, '0')).join('');
  };
  const blueToRed = 1 - smoothstep(5.2, 6.6, ph); // blue strip turns red in acid
  const redToBlue = smoothstep(7.3, 8.3, ph); // red strip turns blue in base
  const conclusion = blueToRed > 0.5 ? 'Asam' : redToBlue > 0.5 ? 'Basa' : 'Netral';
  return {
    blueStrip: mix(LITMUS_BLUE, LITMUS_RED, blueToRed),
    redStrip: mix(LITMUS_RED, LITMUS_BLUE, redToBlue),
    blueChanged: blueToRed > 0.5,
    redChanged: redToBlue > 0.5,
    conclusion: conclusion as 'Asam' | 'Netral' | 'Basa',
  };
}

/* ------------------------------------- N-P-K availability vs pH --- */

export type Nutrient = 'N' | 'P' | 'K';

export const NUTRIENTS: Array<{ id: Nutrient; label: string; color: string; lo: number; hi: number; wl: number; wh: number; min: number; note: string }> = [
  { id: 'N', label: 'Nitrogen (N)', color: '#7c3aed', lo: 6.0, hi: 7.6, wl: 2.2, wh: 2.6, min: 0.18, note: 'Mikroba pengubah N lambat bekerja di tanah masam.' },
  { id: 'P', label: 'Fosfor (P)', color: '#2563eb', lo: 6.0, hi: 7.2, wl: 1.6, wh: 1.6, min: 0.12, note: 'Terikat Fe/Al di tanah masam dan Ca di tanah basa.' },
  { id: 'K', label: 'Kalium (K)', color: '#d97706', lo: 6.0, hi: 7.8, wl: 2.0, wh: 3.0, min: 0.25, note: 'Mudah tercuci dari tanah masam berpasir.' },
];

/** Relative availability (0…1) of a macro nutrient at a pH: maximal ≈ 6,0–7,2. */
export function availability(n: Nutrient, ph: number) {
  const d = NUTRIENTS.find((x) => x.id === n)!;
  const band = smoothstep(d.lo - d.wl, d.lo, ph) * (1 - smoothstep(d.hi, d.hi + d.wh, ph));
  return d.min + (1 - d.min) * band;
}

export const levelOf = (v: number): Level => (v >= 0.72 ? 'Tinggi' : v >= 0.42 ? 'Sedang' : 'Rendah');

/** Nutrient test result of a sample: supply (organic matter, clay) × pH availability. */
export function nutrients(sample: SoilSample) {
  const { organicMatterPct: om, clayPct: clay } = sample.physical;
  const ph = sample.chemical.ph;
  const supply: Record<Nutrient, number> = {
    N: clamp01(0.25 + om * 0.13),
    P: clamp01(0.35 + om * 0.1),
    K: clamp01(0.3 + clay * 0.012 + om * 0.05),
  };
  const out = {} as Record<Nutrient, { value: number; level: Level; avail: number }>;
  (['N', 'P', 'K'] as Nutrient[]).forEach((n) => {
    const avail = availability(n, ph);
    const value = clamp01(supply[n] * avail);
    out[n] = { value, level: levelOf(value), avail };
  });
  return out;
}

/* -------------------------------------------- plant support (3A-3) --- */

export interface PlantResponse {
  day: number;
  heightCm: number;
  rootDepthCm: number;
  vigor: number;
  stress: number;
  drought: number;
  hypoxia: number;
  rootRot: number;
  moisture: number;
  aeration: number;
  waterlogged: boolean;
  status: string;
  tone: 'good' | 'warn' | 'bad';
}

/** Plant growth on a sample after `day` days (same species, same watering). */
export function plantResponse(sample: SoilSample, day: number): PlantResponse {
  const p = sample.physical;
  const moisture = p.waterRetainedMl / 100;
  const aeration = 1 - clamp01((p.clayPct - 20) / 40) * 0.85;
  const drought = clamp01((0.4 - moisture) / 0.4);
  const hypoxia = clamp01((0.45 - aeration) / 0.45);
  const n = nutrients(sample);
  const fert = (n.N.value + n.P.value + n.K.value) / 3;
  const stressMax = clamp01(drought * 1.1 + hypoxia);
  const stress = stressMax * smoothstep(3, 18, day);
  const g = 1 - Math.exp(-day / 10);
  const suit = (1 - 0.8 * stressMax) * (0.55 + 0.45 * fert);
  const heightCm = 4 + 41 * g * suit;
  const rootDepthCm = Math.min(28, 3 + 22 * g * (1 - 0.75 * hypoxia) * (1 + 0.35 * drought) * (0.7 + 0.3 * fert));
  const rootRot = hypoxia * smoothstep(5, 20, day);
  const vigor = clamp01(1 - 0.9 * stress);
  let status: string;
  let tone: PlantResponse['tone'] = 'good';
  if (day >= 8 && drought > 0.3) {
    status = 'Layu kekeringan';
    tone = 'bad';
  } else if (day >= 8 && hypoxia > 0.3) {
    status = 'Akar membusuk (tergenang)';
    tone = 'bad';
  } else if (stress > 0.12) {
    status = 'Mulai tertekan';
    tone = 'warn';
  } else if (day < 3) {
    status = 'Bibit baru ditanam';
  } else {
    status = suit >= 0.85 ? 'Tumbuh optimal' : 'Tumbuh baik';
  }
  return { day, heightCm, rootDepthCm, vigor, stress, drought, hypoxia, rootRot, moisture, aeration, waterlogged: hypoxia > 0.3, status, tone };
}

export function plantSupport(sample: SoilSample): 'Optimal' | 'Baik' | 'Kurang' {
  const r = plantResponse(sample, 30);
  if (r.tone === 'bad') return 'Kurang';
  return r.status === 'Tumbuh optimal' ? 'Optimal' : 'Baik';
}

/** PRD §5 JSON record of a sample. */
export function sampleRecord(sample: SoilSample) {
  const p = sample.physical;
  const n = nutrients(sample);
  return {
    module_id: 'IPA-SMP-TANAH-3D',
    soil_sample_lab: {
      sample_name: sample.name,
      physical_properties: {
        sand_pct: p.sandPct,
        silt_pct: p.siltPct,
        clay_pct: p.clayPct,
        organic_matter_pct: p.organicMatterPct,
        water_percolation_sec: p.percolationSec,
        water_retained_ml: p.waterRetainedMl,
        texture_class: textureLabel(textureClass(p.sandPct, p.siltPct, p.clayPct)),
      },
      chemical_properties: {
        ph_value: sample.chemical.ph,
        ph_category: phCategory(sample.chemical.ph),
        nutrient_availability: { nitrogen: n.N.level, phosphorus: n.P.level, potassium: n.K.level },
      },
      biological_indicators: {
        earthworm_density: sample.biological.earthworm,
        decomposer_activity: sample.biological.decomposer,
        plant_support_status: plantSupport(sample),
      },
    },
  };
}

/* ------------------------------------ long-term sustainability (3B) --- */

export type Practice = 'kimia' | 'organik';

export const PRACTICES: Record<Practice, { label: string; short: string; color: string; desc: string }> = {
  kimia: {
    label: 'Pupuk kimia tunggal terus-menerus',
    short: 'Pupuk kimia tunggal',
    color: '#dc2626',
    desc: 'Hanya pupuk urea/ZA tiap musim, sisa panen dibakar/diangkut, tanpa bahan organik.',
  },
  organik: {
    label: 'Pemupukan organik berimbang',
    short: 'Organik berimbang',
    color: '#16a34a',
    desc: 'Kompos/pupuk kandang + pupuk anorganik dosis tepat, sisa tanaman dikembalikan ke tanah.',
  },
};

export interface LongTermState {
  year: number;
  ph: number;
  organicPct: number;
  compaction: number;
  structure: string;
  worms: number;
  yieldTon: number;
}

/** Simulated soil data after `year` years (0…10) of a fertilisation practice. */
export function longTerm(practice: Practice, yearIn: number): LongTermState {
  const y = Math.min(10, Math.max(0, yearIn));
  if (practice === 'kimia') {
    const compaction = Math.min(0.9, 0.1 + 0.075 * y);
    return {
      year: y,
      ph: 6.4 - 0.13 * y,
      organicPct: 3.0 * Math.exp(-0.065 * y),
      compaction,
      structure: structureLabel(compaction),
      worms: Math.round(24 * Math.exp(-0.22 * y)),
      yieldTon: 6 + 0.35 * y - 0.065 * y * y,
    };
  }
  const compaction = 0.1 * Math.exp(-y / 5);
  return {
    year: y,
    ph: 6.4 + 0.3 * (1 - Math.exp(-y / 3)),
    organicPct: 3.0 + 0.2 * y,
    compaction,
    structure: y >= 4 ? 'Sangat remah' : structureLabel(compaction),
    worms: Math.round(24 + 4.2 * y),
    yieldTon: 5.5 + 1.3 * (1 - Math.exp(-y / 3.5)),
  };
}

export function structureLabel(compaction: number) {
  return compaction < 0.25 ? 'Remah (gembur)' : compaction < 0.55 ? 'Agak padat' : 'Padat / mengeras';
}
