/* ============================================================================
 * Modul 2 — Asam-Basa & Tanah: samples, honest dilution, ion counts for the
 * Lensa Ion, indicator read-outs and the soil / river ecology model.
 *
 *  - strong acids / bases (aki, hujan asam, NaOH) use the shared net-excess
 *    model (`dilute` from ph.ts): 10× water → pH moves exactly 1 unit toward 7.
 *  - weak acids / bases (lemon, cuka, soda kue, obat maag, air sabun, air laut)
 *    are solved from their Ka / Kb with water's own ions (charge balance), so a
 *    10× dilution moves them LESS than 1 unit (≈ 0,5) — and never past 7.
 * ========================================================================== */

import { KW, cFromPh, cabbage, ghs, hFromPh, hibiscus, litmus, ohFromPh, turmeric, universal, type Swatch } from './ph';

export type SampleId = 'aki' | 'lemon' | 'cuka' | 'hujan' | 'aquades' | 'laut' | 'soda_kue' | 'obat_maag' | 'sabun' | 'naoh';
export type Strength = 'kuat' | 'lemah' | 'netral';
export type Conductivity = 'kuat' | 'sedang' | 'lemah' | 'sangat lemah';

export interface Sample {
  id: SampleId;
  /** full name on the rack */
  name: string;
  /** short label (≤ 12 chars) */
  short: string;
  ph: number;
  strength: Strength;
  /** Ka (acids) or Kb (bases) for weak species */
  k?: number;
  /** main substance */
  zat: string;
  /** chemical formula for <Formula> */
  formula: string;
  /** natural look of the liquid (before any indicator) */
  look: { hex: string; opacity: number; cloudy?: number };
  conductivity: Conductivity;
  /** where it is found / context */
  context: string;
}

export const SAMPLES: Sample[] = [
  { id: 'aki', name: 'Asam lambung / air aki', short: 'Asam aki', ph: 1, strength: 'kuat', zat: 'asam sulfat (aki) · asam klorida (lambung)', formula: 'H2SO4', look: { hex: '#e9f1f6', opacity: 0.35 }, conductivity: 'kuat', context: 'Cairan aki kendaraan berisi H₂SO₄; lambung menghasilkan HCl untuk mencerna makanan.' },
  { id: 'lemon', name: 'Air jeruk lemon', short: 'Lemon', ph: 2.3, strength: 'lemah', k: 7.4e-4, zat: 'asam sitrat', formula: 'C6H8O7', look: { hex: '#f7ec9a', opacity: 0.55, cloudy: 0.2 }, conductivity: 'lemah', context: 'Asam sitrat membuat rasa masam pada jeruk dan lemon.' },
  { id: 'cuka', name: 'Cuka dapur', short: 'Cuka', ph: 3, strength: 'lemah', k: 1.8e-5, zat: 'asam asetat', formula: 'CH3COOH', look: { hex: '#f3f0dc', opacity: 0.35 }, conductivity: 'lemah', context: 'Cuka dapur ≈ 5% asam asetat, dipakai untuk masakan dan acar.' },
  { id: 'hujan', name: 'Hujan asam / tanah gambut', short: 'Hujan asam', ph: 4.5, strength: 'kuat', zat: 'asam sulfat & asam nitrat encer', formula: 'HNO3', look: { hex: '#dfe8ee', opacity: 0.35 }, conductivity: 'lemah', context: 'Gas SO₂ dan NOₓ dari pabrik & kendaraan larut dalam air hujan. Air rawa gambut juga masam (pH ≈ 4,5).' },
  { id: 'aquades', name: 'Air murni / tanah netral', short: 'Air murni', ph: 7, strength: 'netral', zat: 'air murni (aquades)', formula: 'H2O', look: { hex: '#e4f2fb', opacity: 0.3 }, conductivity: 'sangat lemah', context: 'Air suling: jumlah ion H⁺ sama dengan OH⁻. Tanah subur netral juga ber-pH ≈ 7.' },
  { id: 'laut', name: 'Air laut', short: 'Air laut', ph: 8, strength: 'lemah', k: 2.3e-8, zat: 'garam & ion bikarbonat', formula: 'HCO3-', look: { hex: '#9fd6d4', opacity: 0.5 }, conductivity: 'kuat', context: 'Air laut sedikit basa karena ion karbonat/bikarbonat; garamnya membuat daya hantar listrik kuat.' },
  { id: 'soda_kue', name: 'Larutan soda kue', short: 'Soda kue', ph: 8.5, strength: 'lemah', k: 2.3e-8, zat: 'natrium bikarbonat', formula: 'NaHCO3', look: { hex: '#f1f5f9', opacity: 0.45, cloudy: 0.25 }, conductivity: 'sedang', context: 'Soda kue (NaHCO₃) untuk mengembangkan kue; larutannya basa lemah.' },
  { id: 'obat_maag', name: 'Obat maag (antasida)', short: 'Obat maag', ph: 10, strength: 'lemah', k: 1e-5, zat: 'magnesium hidroksida', formula: 'Mg(OH)2', look: { hex: '#f8fafc', opacity: 0.85, cloudy: 0.7 }, conductivity: 'lemah', context: 'Antasida berisi Mg(OH)₂ / Al(OH)₃ untuk menetralkan kelebihan asam lambung.' },
  { id: 'sabun', name: 'Air sabun', short: 'Air sabun', ph: 11, strength: 'lemah', k: 2.1e-4, zat: 'garam asam lemak (sabun)', formula: 'C17H35COONa', look: { hex: '#eef6ee', opacity: 0.6, cloudy: 0.45 }, conductivity: 'sedang', context: 'Sabun bersifat basa; terasa licin di kulit.' },
  { id: 'naoh', name: 'Larutan NaOH', short: 'NaOH', ph: 13.5, strength: 'kuat', zat: 'natrium hidroksida (soda api)', formula: 'NaOH', look: { hex: '#eef2f6', opacity: 0.35 }, conductivity: 'kuat', context: 'Soda api: pembersih saluran pipa, bahan sabun. Basa kuat yang kaustik.' },
];

export const SAMPLE_BY_ID = Object.fromEntries(SAMPLES.map((s) => [s.id, s])) as Record<SampleId, Sample>;

export const isAcidPh = (ph: number) => ph < 6.95;
export const isBasePh = (ph: number) => ph > 7.05;

/** Broad category for the accessibility labels. */
export function kategori(ph: number): 'Asam' | 'Netral' | 'Basa' {
  if (ph < 6.5) return 'Asam';
  if (ph <= 7.5) return 'Netral';
  return 'Basa';
}

export function sampleKind(s: Sample): string {
  if (s.strength === 'netral') return 'netral';
  return `${isAcidPh(s.ph) ? 'asam' : 'basa'} ${s.strength}`;
}

/* ----------------------------------------------------------- weak species -- */

/**
 * [X] of a monoprotic weak acid (X = H⁺) of formal concentration c with
 * constant k, including water's own ions: x − c·k/(k + x) − Kw/x = 0.
 * The same equation gives [OH⁻] of a weak base (k = Kb). Bisection in log space.
 */
export function weakIon(c: number, k: number): number {
  let lo = -15;
  let hi = 1;
  const f = (lx: number) => {
    const x = 10 ** lx;
    return x - (c * k) / (k + x) - KW / x;
  };
  for (let i = 0; i < 90; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) > 0) hi = mid;
    else lo = mid;
  }
  return 10 ** ((lo + hi) / 2);
}

/** Formal concentration that gives ion concentration x (inverse of weakIon). */
export const weakC = (x: number, k: number) => ((x - KW / x) * (k + x)) / k;

/**
 * Strong acid / base of concentration c with water's ions. Same maths as the
 * shared `phFromC`, but solved for the majority ion so pH 13,5 keeps full
 * float precision (no cancellation).
 */
export function strongPh(c: number, acid: boolean): number {
  const x = (c + Math.sqrt(c * c + 4 * KW)) / 2;
  return acid ? -Math.log10(x) : 14 + Math.log10(x);
}

/** Formal concentration (mol/L) of the stock sample. */
export function stockC(s: Sample): number {
  if (s.strength === 'netral') return 0;
  if (s.strength === 'kuat') return Math.abs(cFromPh(s.ph));
  const x = isAcidPh(s.ph) ? hFromPh(s.ph) : ohFromPh(s.ph);
  return weakC(x, s.k!);
}

/** pH after diluting the stock sample by `factor` (1 = undiluted). */
export function dilutedPh(s: Sample, factor: number): number {
  if (s.strength === 'netral') return 7;
  if (s.strength === 'kuat') return strongPh(stockC(s) / factor, isAcidPh(s.ph));
  const c = stockC(s) / factor;
  const x = weakIon(c, s.k!);
  const p = -Math.log10(x);
  return isAcidPh(s.ph) ? p : 14 - p;
}

/** Dilution series: step n = 10ⁿ× (n = 0 … steps). */
export function dilutionSeries(s: Sample, steps: number) {
  return Array.from({ length: steps + 1 }, (_, n) => {
    const factor = 10 ** n;
    const ph = dilutedPh(s, factor);
    return { n, factor, ph, h: hFromPh(ph), oh: ohFromPh(ph) };
  });
}

/* ------------------------------------------------------------- ion lens ---- */

/**
 * Particles for the Lensa Ion. The lens shows `total` ions; their split follows
 * the true ratio [H⁺] : [OH⁻] = 10^(14 − 2·pH), so one pH unit changes the
 * ratio 100× and the minority ion vanishes quickly (`trace` = fewer than one
 * dot would be honest).
 */
export function ionCounts(ph: number, total = 160) {
  const logRatio = 14 - 2 * ph; // log10([H+]/[OH-])
  const r = 10 ** logRatio;
  const fh = r / (1 + r);
  const h = Math.round(total * fh);
  const oh = total - h;
  const traceH = h === 0;
  const traceOh = oh === 0;
  return { h, oh, logRatio, traceH, traceOh };
}

/** How many times more H⁺ (or OH⁻) than pure water: 10^|7 − pH|. */
export const timesVsWater = (ph: number) => 10 ** Math.abs(7 - ph);

/** Pretty power of ten: 10^-3 → "10⁻³", with mantissa if needed: "3,2 × 10⁻⁵". */
const SUP: Record<string, string> = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
export const sup = (n: number | string) =>
  String(n)
    .split('')
    .map((c) => SUP[c] ?? c)
    .join('');
export function sci(x: number, digits = 1): string {
  if (x === 0) return '0';
  let e = Math.floor(Math.log10(x) + 1e-9);
  let m = x / 10 ** e;
  if (Number(m.toFixed(digits)) >= 10) {
    e += 1;
    m /= 10;
  }
  if (Math.abs(m - 1) < 0.05) return `10${sup(e)}`;
  return `${m.toFixed(digits).replace('.', ',')} × 10${sup(e)}`;
}
/** Indonesian thousands formatting for big integers (10000 → "10.000"). */
export const big = (n: number) => Math.round(n).toLocaleString('id-ID');
export const fmt = (x: number, d = 1) => x.toFixed(d).replace('.', ',');

/* ------------------------------------------------------------ indicators --- */

export interface IndicatorSet {
  lakmusMerah: Swatch;
  lakmusBiru: Swatch;
  universal: Swatch;
  kubis: Swatch;
  kunyit: Swatch;
  sepatu: Swatch;
}

export function indicators(ph: number): IndicatorSet {
  return { lakmusMerah: litmus('merah', ph), lakmusBiru: litmus('biru', ph), universal: universal(ph), kubis: cabbage(ph), kunyit: turmeric(ph), sepatu: hibiscus(ph) };
}

/** Conclusion from the two litmus papers. */
export function litmusVerdict(ph: number): string {
  const r = litmus('merah', ph).hex !== litmus('merah', 7).hex;
  const b = litmus('biru', ph).hex !== litmus('biru', 7).hex;
  if (b) return 'Asam — lakmus biru menjadi merah';
  if (r) return 'Basa — lakmus merah menjadi biru';
  return 'Netral — kedua lakmus tidak berubah';
}

/** Universal indicator pad → nearest whole pH on the colour chart. */
export const universalReading = (ph: number) => Math.max(0, Math.min(14, Math.round(ph)));

/** Deterministic pH-meter reading (1 decimal). */
export const meterReading = (ph: number) => Math.round(ph * 10) / 10;

export type NaturalId = 'kubis' | 'kunyit' | 'sepatu';
export const NATURAL: Record<NaturalId, { name: string; zat: string; whole: string; cut: string; extract: string; colour: (ph: number) => Swatch; note: string }> = {
  kubis: { name: 'Kubis ungu', zat: 'antosianin', whole: 'kubis', cut: 'kubis_iris', extract: '#6d3fb8', colour: cabbage, note: 'Paling peka: merah (asam kuat) → ungu (netral) → hijau / kuning (basa kuat).' },
  kunyit: { name: 'Kunyit', zat: 'kurkumin', whole: 'kunyit', cut: 'kunyit_iris', extract: '#f5b70f', colour: turmeric, note: 'Tetap kuning dalam asam & netral, menjadi merah kecokelatan dalam basa.' },
  sepatu: { name: 'Bunga sepatu', zat: 'antosianin', whole: 'sepatu', cut: 'sepatu_kelopak', extract: '#9b4d86', colour: hibiscus, note: 'Merah/merah muda dalam asam, keunguan dekat netral, hijau–kuning dalam basa.' },
};

/* ------------------------------------------------------ safety & properties */

export interface Props {
  rasa: string;
  sentuhan: string;
  bahaya: string;
  hantar: string;
}

export function properties(s: Sample, ph = s.ph): Props {
  const g = ghs(ph);
  const acid = isAcidPh(ph);
  const base = isBasePh(ph);
  return {
    rasa: acid ? 'masam' : base ? 'pahit' : 'tawar',
    sentuhan: base ? (ph >= 12 ? 'licin, lalu panas & melepuh' : 'licin seperti sabun') : acid ? (ph <= 2 ? 'perih, membakar kulit' : 'tidak licin') : 'biasa (tidak licin)',
    bahaya:
      g === 'korosif'
        ? acid
          ? 'Korosif: merusak logam & membakar kulit'
          : 'Kaustik: merusak kulit & melarutkan lemak'
        : g === 'iritan'
          ? 'Iritan: dapat membuat kulit & mata perih'
          : 'Relatif aman, tetap hindari mata',
    hantar: { kuat: 'kuat (elektrolit kuat)', sedang: 'sedang', lemah: 'lemah (elektrolit lemah)', 'sangat lemah': 'hampir tidak menghantar' }[s.conductivity],
  };
}

export const LAMP: Record<Conductivity, number> = { kuat: 1, sedang: 0.62, lemah: 0.3, 'sangat lemah': 0.04 };

/* --------------------------------------------------------- soil & river ---- */

export type SoilId = 'tanah_masam' | 'tanah_netral' | 'sungai_basa';

export interface SoilSample {
  id: SoilId;
  name: string;
  short: string;
  ph: number;
  kind: 'tanah' | 'sungai';
  cause: string;
  /** extract look in the beaker */
  look: { hex: string; opacity: number; sediment: string };
}

export const SOILS: SoilSample[] = [
  { id: 'tanah_masam', name: 'Tanah Masam', short: 'Tanah masam', ph: 4.5, kind: 'tanah', cause: 'Terdampak hujan asam dan pemakaian pupuk kimia (amonium) berlebihan.', look: { hex: '#c9b48a', opacity: 0.55, sediment: '#7a5f43' } },
  { id: 'tanah_netral', name: 'Tanah Netral Subur', short: 'Tanah subur', ph: 6.8, kind: 'tanah', cause: 'Kaya humus, diberi kompos, tidak terkena pencemaran.', look: { hex: '#b59a72', opacity: 0.55, sediment: '#4a3524' } },
  { id: 'sungai_basa', name: 'Air Sungai Tercemar Limbah Basa', short: 'Sungai tercemar', ph: 10.5, kind: 'sungai', cause: 'Limbah deterjen/sabun dan soda api dari pabrik dibuang ke sungai tanpa diolah.', look: { hex: '#cfe0dc', opacity: 0.6, sediment: '#8b8f86' } },
];
export const SOIL_BY_ID = Object.fromEntries(SOILS.map((s) => [s.id, s])) as Record<SoilId, SoilSample>;

const sig = (x: number) => 1 / (1 + Math.exp(-x));
const bell = (ph: number, mid: number, sd: number) => Math.exp(-0.5 * ((ph - mid) / sd) ** 2);

/** Nutrient availability 0–1 (classic soil-pH availability chart, simplified). */
export function nutrients(ph: number) {
  const n = bell(ph, 6.8, 1.5);
  const p = bell(ph, 6.5, 1.0);
  const k = bell(ph, 7.0, 1.8);
  return { n, p, k, total: (n + p + k) / 3 };
}
/** Earthworm activity 0–1 (prefer pH 5,5–8). */
export const worms = (ph: number) => sig((ph - 5.0) / 0.35) * sig((8.6 - ph) / 0.4);
/** Soil microbe (bacteria) activity 0–1 (prefer pH 6–8). */
export const microbes = (ph: number) => sig((ph - 5.3) / 0.4) * sig((9.2 - ph) / 0.4);
/** Plant health 0–1: nutrients + root damage at extreme pH. */
export const plants = (ph: number) => Math.min(1, nutrients(ph).total * 1.15) * sig((ph - 3.8) / 0.4) * sig((9.5 - ph) / 0.4);
/** Fish / river life 0–1 (prefer pH 6,5–8,5). */
export const fish = (ph: number) => sig((ph - 5.2) / 0.4) * sig((9.4 - ph) / 0.3);

export type Level = 'baik' | 'terganggu' | 'buruk';
export const level = (v: number): Level => (v >= 0.6 ? 'baik' : v >= 0.3 ? 'terganggu' : 'buruk');
export const LEVEL_TEXT: Record<Level, { label: string; color: string }> = {
  baik: { label: 'Baik', color: '#16a34a' },
  terganggu: { label: 'Terganggu', color: '#d97706' },
  buruk: { label: 'Terhambat', color: '#dc2626' },
};

export interface Impact {
  id: string;
  label: string;
  value: number;
}

export function impacts(s: SoilSample, ph = s.ph): Impact[] {
  if (s.kind === 'sungai')
    return [
      { id: 'ikan', label: 'Kesehatan ikan & hewan air', value: fish(ph) },
      { id: 'mikroba', label: 'Aktivitas mikroba pengurai', value: microbes(ph) },
      { id: 'tanaman', label: 'Tanaman tepi sungai', value: plants(ph) },
    ];
  return [
    { id: 'hara', label: 'Ketersediaan unsur hara', value: nutrients(ph).total },
    { id: 'cacing', label: 'Aktivitas cacing tanah', value: worms(ph) },
    { id: 'mikroba', label: 'Aktivitas mikroba tanah', value: microbes(ph) },
    { id: 'tanaman', label: 'Kesehatan tanaman', value: plants(ph) },
  ];
}

/** One-line status for the PRD record (`soil_ecology_status`). */
export function ecologyStatus(s: SoilSample, ph = s.ph): string {
  if (s.kind === 'sungai') {
    const f = level(fish(ph));
    return f === 'baik' ? 'Air sungai layak bagi ikan & mikroba' : f === 'terganggu' ? 'Ikan & mikroba sungai mulai terganggu' : 'Ikan & hewan air sulit bertahan hidup; mikroba pengurai terhambat';
  }
  const h = level(nutrients(ph).total);
  const w = level(Math.min(worms(ph), microbes(ph)));
  const hara = h === 'baik' ? 'Ketersediaan hara tinggi' : h === 'terganggu' ? 'Ketersediaan hara sedang' : 'Ketersediaan hara rendah';
  const bio = w === 'baik' ? 'cacing & mikroba aktif' : w === 'terganggu' ? 'aktivitas cacing & mikroba berkurang' : 'aktivitas cacing & mikroba terhambat';
  return `${hara}; ${bio}`;
}

/** The PRD `m2_acid_base_soil` record for a measured pH. */
export function record(sampleId: string, ph: number, ecology: string | null) {
  const ind = indicators(ph);
  return {
    sample_id: sampleId,
    ph_value: Math.round(ph * 10) / 10,
    h_ion_molarity: Number(hFromPh(ph).toPrecision(3)),
    ghs_pictogram: ghs(ph),
    indicators: {
      red_litmus: ind.lakmusMerah.name.replace(' (tetap)', ''),
      blue_litmus: ind.lakmusBiru.name.replace(' (tetap)', ''),
      universal_hex: ind.universal.hex.toUpperCase(),
      purple_cabbage_hex: ind.kubis.hex.toUpperCase(),
    },
    soil_ecology_status: ecology ?? '',
  };
}
export type M2Record = ReturnType<typeof record>;
