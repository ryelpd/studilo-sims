import type { HorizonId } from './horizons';

/* ============================================================================
 * Modul 2 — Jaring kehidupan organisme tanah & daur ulang hara (TP 4, TP 7).
 * Pure model: populasi 4 kelompok organisme, laju penguraian serasah,
 * porositas/aerasi, infiltrasi dan ketersediaan hara (N, P, K) untuk kondisi
 * sehat dan gangguan "what-if" (pestisida kimia berlebih, pemadatan tanah).
 * Nilai relatif (1 = tanah sehat) atau satuan nyata yang wajar untuk tanah
 * lempung berhumus.
 * ========================================================================== */

export type OrgGroupId = 'cacing' | 'dekomposer' | 'rhizobium' | 'mikoriza';

export interface OrgGroup {
  id: OrgGroupId;
  no: number;
  label: string;
  short: string;
  contoh: string;
  peran: string;
  dampak: string;
  /** where it works most */
  horizon: string;
  color: string;
}

export const ORG_GROUPS: OrgGroup[] = [
  {
    id: 'cacing',
    no: 1,
    label: 'Cacing Tanah & Arthropoda',
    short: 'Cacing & serangga tanah',
    contoh: 'Cacing tanah, ekor pegas (Collembola), tungau, semut',
    peran: 'Mencacah serasah daun menjadi potongan kecil dan menggali terowongan (biopori). Biopori menambah aerasi (udara masuk) dan menjadi jalur masuk air hujan ke dalam tanah.',
    dampak: 'Tanpa mereka serasah menumpuk utuh, biopori tertutup, dan air hujan sulit meresap.',
    horizon: 'Horizon O & A',
    color: '#ea580c',
  },
  {
    id: 'dekomposer',
    no: 2,
    label: 'Jamur & Bakteri Dekomposer',
    short: 'Jamur & bakteri pengurai',
    contoh: 'Hifa jamur pengurai, bakteri pengurai',
    peran: 'Menguraikan sisa makhluk hidup yang mati (serasah, ranting, bangkai) menjadi humus dan senyawa anorganik sederhana (mineral N, P, K) — inilah daur ulang materi.',
    dampak: 'Tanpa pengurai, hara terkunci di serasah dan tidak kembali ke tanah.',
    horizon: 'Horizon O',
    color: '#7c3aed',
  },
  {
    id: 'rhizobium',
    no: 3,
    label: 'Bakteri Penambat Nitrogen',
    short: 'Rhizobium (bintil akar)',
    contoh: 'Rhizobium pada bintil akar kacang-kacangan',
    peran: 'Hidup di bintil akar tanaman kacang-kacangan dan mengikat nitrogen bebas (N₂) dari udara tanah menjadi senyawa nitrogen (amonium → nitrat) yang dapat diserap tanaman.',
    dampak: 'Bintil akar berhenti aktif (pucat), tanaman kekurangan nitrogen.',
    horizon: 'Horizon A',
    color: '#e11d48',
  },
  {
    id: 'mikoriza',
    no: 4,
    label: 'Fungi Mikoriza',
    short: 'Mikoriza (simbiosis akar)',
    contoh: 'Hifa jamur yang bersimbiosis dengan akar tanaman',
    peran: 'Bersimbiosis dengan akar: hifanya menjalar jauh di antara pori tanah sehingga memperluas jangkauan penyerapan air dan fosfor (P). Tanaman memberi gula hasil fotosintesis sebagai imbalan.',
    dampak: 'Jangkauan akar menyempit; serapan air dan fosfor turun.',
    horizon: 'Horizon A',
    color: '#ca8a04',
  },
];

export const ORG_BY_ID = Object.fromEntries(ORG_GROUPS.map((g) => [g.id, g])) as Record<OrgGroupId, OrgGroup>;

export interface Disturbance {
  /** Semprot Pestisida Kimia Berlebih */
  pestisida: boolean;
  /** Pemadatan Tanah oleh Alat Berat */
  pemadatan: boolean;
}

export const DISTURBANCES: Array<{ id: keyof Disturbance; label: string; desc: string }> = [
  {
    id: 'pestisida',
    label: 'Semprot Pestisida Kimia Berlebih',
    desc: 'Pestisida kimia berlebih ikut membunuh organisme bukan sasaran: cacing, serangga tanah, jamur, dan bakteri. Serasah tidak lagi diurai dan biopori tidak dirawat.',
  },
  {
    id: 'pemadatan',
    label: 'Pemadatan Tanah oleh Alat Berat',
    desc: 'Roda alat berat menekan tanah: agregat remuk, pori-pori (rongga udara & air) menyempit. Cacing sulit menggali, akar dan mikroba kekurangan oksigen, air hujan menggenang.',
  },
];

/** Fraction of each population that survives a disturbance. */
export const PEST_SURVIVAL: Record<OrgGroupId, number> = { cacing: 0.12, dekomposer: 0.35, rhizobium: 0.3, mikoriza: 0.25 };
export const COMPACT_SURVIVAL: Record<OrgGroupId, number> = { cacing: 0.3, dekomposer: 0.55, rhizobium: 0.6, mikoriza: 0.45 };

export type SoilHealth = 'sehat' | 'terganggu' | 'rusak';

export interface BioState {
  /** population relative to healthy soil, 0–1 */
  pop: Record<OrgGroupId, number>;
  /** litter decomposition rate relative to healthy soil, 0–1 */
  decomposition: number;
  /** decomposition practically stopped */
  halted: boolean;
  /** weeks for fresh leaf litter to break down (capped at 52) */
  litterWeeks: number;
  /** total pore space, % of soil volume */
  porosity: number;
  /** air-filled pores (aerasi), % volume */
  air: number;
  /** water-holding pores, % volume */
  water: number;
  /** earthworm burrows per m² */
  biopores: number;
  /** infiltration rate, mm/jam */
  infiltration: number;
  /** nutrient availability relative to healthy soil, 0–1 */
  nutrients: { N: number; P: number; K: number };
  health: SoilHealth;
}

const GROUP_IDS: OrgGroupId[] = ['cacing', 'dekomposer', 'rhizobium', 'mikoriza'];

/** Healthy loam reference values. */
export const HEALTHY = { porosity: 50, air: 25, water: 25, biopores: 150, infiltration: 80, litterWeeks: 6 } as const;

const r2 = (v: number) => Math.round(v * 100) / 100;
const r1 = (v: number) => Math.round(v * 10) / 10;

export function soilBiology(d: Disturbance): BioState {
  const pop = {} as Record<OrgGroupId, number>;
  for (const id of GROUP_IDS) pop[id] = r2((d.pestisida ? PEST_SURVIVAL[id] : 1) * (d.pemadatan ? COMPACT_SURVIVAL[id] : 1));

  // pores: soil matrix + earthworm macropores (biopori), crushed by compaction
  const matrixAir = d.pemadatan ? 9 : 20;
  const matrixWater = d.pemadatan ? 21 : 24;
  const bioporeFrac = pop.cacing * (d.pemadatan ? 0.3 : 1);
  const macro = 6 * bioporeFrac;
  const air = matrixAir + macro * (5 / 6);
  const water = matrixWater + macro * (1 / 6);
  const porosity = air + water;

  // decomposition: shredders + decomposers, slowed by poor aeration
  const aerFactor = Math.sqrt(Math.min(1, air / 20));
  const decomposition = Math.min(1, (0.4 * pop.cacing + 0.6 * pop.dekomposer) * aerFactor);
  const halted = decomposition < 0.35;
  const litterWeeks = Math.min(52, Math.round(HEALTHY.litterWeeks / Math.max(decomposition, 0.04)));

  const infiltration = HEALTHY.infiltration * Math.pow(porosity / HEALTHY.porosity, 3) * (0.4 + 0.6 * bioporeFrac);

  const nutrients = {
    N: r2(0.15 + 0.45 * pop.rhizobium + 0.4 * decomposition),
    P: r2(0.15 + 0.45 * pop.mikoriza + 0.4 * decomposition),
    K: r2(0.35 + 0.65 * decomposition),
  };

  const meanPop = GROUP_IDS.reduce((a, id) => a + pop[id], 0) / GROUP_IDS.length;
  const idx = (meanPop + Math.min(1, air / HEALTHY.air)) / 2;
  const health: SoilHealth = idx >= 0.8 ? 'sehat' : idx >= 0.4 ? 'terganggu' : 'rusak';

  return {
    pop,
    decomposition: r2(decomposition),
    halted,
    litterWeeks,
    porosity: r1(porosity),
    air: r1(air),
    water: r1(water),
    biopores: Math.round(HEALTHY.biopores * bioporeFrac),
    infiltration: r1(infiltration),
    nutrients,
    health,
  };
}

export const HEALTH_LABEL: Record<SoilHealth, string> = { sehat: 'Tanah sehat', terganggu: 'Terganggu', rusak: 'Rusak berat' };

/** Steps of the nutrient cycle shown in the micro-diorama. */
export const CYCLE_STEPS = [
  { id: 'serasah', label: 'Serasah', desc: 'Daun gugur dan ranting menumpuk di horizon O.' },
  { id: 'pengurai', label: 'Dicacah & diurai', desc: 'Cacing/arthropoda mencacah, jamur & bakteri menguraikan.' },
  { id: 'hara', label: 'Humus & mineral N·P·K', desc: 'Hasil penguraian: humus dan unsur hara anorganik.' },
  { id: 'serap', label: 'Diserap akar', desc: 'Akar (dibantu mikoriza & bintil akar) menyerap hara dan air.' },
  { id: 'tumbuhan', label: 'Tumbuhan', desc: 'Hara dipakai tumbuhan untuk tumbuh; daun tua gugur kembali menjadi serasah.' },
] as const;

/** Typical depth ranges (cm) and relative root / life density per horizon (Modul 2A). */
export const HORIZON_PROFILE: Record<HorizonId, { depth: string; akar: number; organisme: number; organik: number }> = {
  O: { depth: '0 – 5 cm', akar: 0.55, organisme: 1, organik: 1 },
  A: { depth: '5 – 30 cm', akar: 1, organisme: 0.8, organik: 0.45 },
  B: { depth: '30 – 90 cm', akar: 0.4, organisme: 0.18, organik: 0.12 },
  C: { depth: '90 – 150 cm', akar: 0.06, organisme: 0.04, organik: 0.02 },
  R: { depth: '> 150 cm', akar: 0, organisme: 0, organik: 0 },
};

/** Indonesian number format with decimal comma. */
export function fmt(v: number, digits = 1) {
  return v.toLocaleString('id-ID', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}
