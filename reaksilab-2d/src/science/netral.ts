import { bromothymol, cFromPh, mixHex, mixPh, phFromC, type Swatch } from './ph';

/* ============================================================================
 * Modul 3 — Netralisasi & Kalor (TP 7, TP 8). Pure maths, no React.
 *
 * 3A Titrasi: strong acid in the flask, base added step by step.
 *  - Lab: HCl(aq) + NaOH(aq) from the burette, pH from moles (mixPh, the
 *    volume grows with every drop) → S-curve, equivalence where
 *    n(HCl) = n(NaOH), i.e. V = Ca·Va / Cb (25 mL 0,1 M + 0,1 M → 25,0 mL).
 *  - Contextual presets (dolomit, antasida, pasta gigi): the acid is written
 *    as its strong-acid equivalent (from its starting pH); the base is a
 *    solid that dissolves only while there is acid to react with. Past the
 *    equivalence point the extra solid stays undissolved, so the pH levels
 *    off at the base's saturation pH (`phMax`, e.g. 8,3 for carbonate) —
 *    that is why weak / sparingly soluble bases are safe for soil, stomach
 *    and teeth. Solids add no volume.
 *
 * 3B Termokimia: q = m·c·ΔT with ΔH per mol (system), so
 *    ΔT_lingkungan = −n·ΔH / (m_air · 4,18 J g⁻¹ °C⁻¹).
 *    NaOH(s) 6,4 g in 100 g water: 25 → 42 °C; NH4NO3 18,2 g: 25 → 11 °C.
 * ========================================================================== */

/* ---------------------------------------------------------------- 3A --- */

export type PresetId = 'lab' | 'dolomit' | 'antasida' | 'pasta';

export interface EqTerm {
  f: string;
  coef?: number;
  state: 's' | 'l' | 'g' | 'aq';
}

export interface Preset {
  id: PresetId;
  /** chip label */
  label: string;
  /** what is in the flask */
  sample: string;
  /** short flask caption */
  sampleShort: string;
  /** what is added */
  reagent: string;
  reagentFormula: string;
  /** dose unit (x-axis) */
  unit: string;
  /** short axis label */
  axis: string;
  /** dock step sizes */
  steps: number[];
  /** dose at the equivalence point (lab: computed from the concentrations) */
  eqDose: number;
  /** x-axis maximum */
  maxDose: number;
  /** starting pH of the sample (presets) */
  ph0: number;
  /** saturation pH of the (weak / sparingly soluble) base */
  phMax: number;
  /** tint of the sample itself (mixed under the indicator colour) */
  tint: string;
  /** how strongly the sample tint shows (0 = clear) */
  tintAmount: number;
  reactants: EqTerm[];
  products: EqTerm[];
  /** ions that do not react (Lensa Molekul) */
  spectators: string;
  /** base particle in the lens */
  baseIon: string;
  /** vignettes before / after (sheet m3-vignette) */
  before?: string;
  after?: string;
  context: string;
}

export const PRESETS: Record<PresetId, Preset> = {
  lab: {
    id: 'lab',
    label: 'Lab: HCl + NaOH',
    sample: 'HCl 0,1 M + Bromtimol Biru',
    sampleShort: 'HCl',
    reagent: 'NaOH 0,1 M',
    reagentFormula: 'NaOH',
    unit: 'mL',
    axis: 'Volume NaOH ditambahkan (mL)',
    steps: [1, 0.1],
    eqDose: 25,
    maxDose: 50,
    ph0: 1,
    phMax: 14,
    tint: '#ffffff',
    tintAmount: 0,
    reactants: [
      { f: 'HCl', state: 'aq' },
      { f: 'NaOH', state: 'aq' },
    ],
    products: [
      { f: 'NaCl', state: 'aq' },
      { f: 'H2O', state: 'l' },
    ],
    spectators: 'Na⁺ dan Cl⁻',
    baseIon: 'OH-',
    context: 'Asam kuat dinetralkan basa kuat: H⁺ dari asam bergabung dengan OH⁻ dari basa membentuk air; Na⁺ dan Cl⁻ tetap sebagai garam terlarut.',
  },
  dolomit: {
    id: 'dolomit',
    label: 'Pengapuran Tanah',
    sample: 'Larutan tanah masam (pH 4,5)',
    sampleShort: 'Larutan tanah masam',
    reagent: 'Kapur dolomit',
    reagentFormula: 'CaMg(CO3)2',
    unit: 'ton/ha',
    axis: 'Dolomit ditaburkan (ton/ha)',
    steps: [0.5, 0.1],
    eqDose: 2,
    maxDose: 4,
    ph0: 4.5,
    phMax: 8.3,
    tint: '#8a6a45',
    tintAmount: 0.22,
    reactants: [
      { f: 'CaMg(CO3)2', state: 's' },
      { f: 'H+', coef: 4, state: 'aq' },
    ],
    products: [
      { f: 'Ca2+', state: 'aq' },
      { f: 'Mg2+', state: 'aq' },
      { f: 'H2O', coef: 2, state: 'l' },
      { f: 'CO2', coef: 2, state: 'g' },
    ],
    spectators: 'Ca²⁺, Mg²⁺ dan SO₄²⁻',
    baseIon: 'CO3^2-',
    before: 'tanah_masam',
    after: 'tanah_subur',
    context:
      'Tanah masam (hujan asam / pupuk berlebih) mengikat hara dan mengusir cacing. Kapur dolomit menetralkan H⁺ tanah; pH naik ke 6–7, hara tersedia lagi dan organisme tanah kembali.',
  },
  antasida: {
    id: 'antasida',
    label: 'Obat Maag',
    sample: 'Kelebihan asam lambung HCl (pH 1,2)',
    sampleShort: 'Cairan lambung (HCl)',
    reagent: 'Tablet antasida',
    reagentFormula: 'Mg(OH)2',
    unit: 'tablet',
    axis: 'Tablet antasida dikunyah (tablet)',
    steps: [0.5, 0.25],
    eqDose: 2,
    maxDose: 4,
    ph0: 1.2,
    phMax: 8.5,
    tint: '#f6d58a',
    tintAmount: 0.25,
    reactants: [
      { f: 'Mg(OH)2', state: 's' },
      { f: 'HCl', coef: 2, state: 'aq' },
    ],
    products: [
      { f: 'MgCl2', state: 'aq' },
      { f: 'H2O', coef: 2, state: 'l' },
    ],
    spectators: 'Mg²⁺ dan Cl⁻',
    baseIon: 'OH-',
    before: 'lambung_asam',
    after: 'lambung_netral',
    context:
      'Maag: asam lambung HCl berlebih mengiritasi dinding lambung. Antasida (Mg(OH)₂, Al(OH)₃) adalah basa lemah yang sukar larut, menetralkan kelebihan HCl tanpa membuat lambung sangat basa.',
  },
  pasta: {
    id: 'pasta',
    label: 'Pasta Gigi',
    sample: 'Asam sisa makanan di mulut (pH 4,8)',
    sampleShort: 'Asam sisa makanan',
    reagent: 'Pasta gigi (basa lemah)',
    reagentFormula: 'CaCO3',
    unit: 'g',
    axis: 'Pasta gigi dipakai (g)',
    steps: [0.25, 0.1],
    eqDose: 1,
    maxDose: 2,
    ph0: 4.8,
    phMax: 8.5,
    tint: '#e8f1ea',
    tintAmount: 0.3,
    reactants: [
      { f: 'CaCO3', state: 's' },
      { f: 'H+', coef: 2, state: 'aq' },
    ],
    products: [
      { f: 'Ca2+', state: 'aq' },
      { f: 'H2O', state: 'l' },
      { f: 'CO2', state: 'g' },
    ],
    spectators: 'Ca²⁺ dan ion laktat',
    baseIon: 'CO3^2-',
    before: 'gigi_asam',
    after: 'gigi_sehat',
    context:
      'Bakteri mengubah sisa gula menjadi asam laktat; di bawah pH 5,5 email gigi mulai larut (karies). Pasta gigi bersifat basa lemah sehingga menetralkan asam dan melindungi email.',
  },
};

export const PRESET_ORDER: PresetId[] = ['lab', 'dolomit', 'antasida', 'pasta'];

export interface LabParams {
  /** HCl molarity in the flask */
  acidM: number;
  /** HCl volume in the flask (mL) */
  acidMl: number;
  /** NaOH molarity in the burette */
  baseM: number;
}

export const DEFAULT_LAB: LabParams = { acidM: 0.1, acidMl: 25, baseM: 0.1 };
export const BURET_ML = 50;

/** Equivalence volume of NaOH (mL): n(HCl) = n(NaOH). */
export const eqVolume = (p: LabParams) => (p.acidM * p.acidMl) / p.baseM;

/** Dose at the equivalence point for a preset (lab depends on the concentrations). */
export const eqDoseOf = (id: PresetId, lab: LabParams) => (id === 'lab' ? eqVolume(lab) : PRESETS[id].eqDose);

/** x-axis maximum. */
export const maxDoseOf = (id: PresetId, _lab?: LabParams) => (id === 'lab' ? BURET_ML : PRESETS[id].maxDose);

/** pH after adding `dose` of base (mL for the lab, preset units otherwise). */
export function phAt(id: PresetId, dose: number, lab: LabParams = DEFAULT_LAB): number {
  if (id === 'lab') return mixPh(lab.acidM, lab.acidMl, lab.baseM, Math.max(0, dose));
  const p = PRESETS[id];
  const c0 = cFromPh(p.ph0);
  const c = c0 * (1 - Math.max(0, dose) / p.eqDose);
  // the solid dissolves only until the solution reaches its saturation pH
  return Math.min(p.phMax, phFromC(c));
}

/** Fraction of the acid neutralised (0…1, can exceed 1 = excess base added). */
export const neutralised = (id: PresetId, dose: number, lab: LabParams = DEFAULT_LAB) => Math.max(0, dose) / eqDoseOf(id, lab);

/** Undissolved base left over (preset units) — only weak / sparingly soluble bases. */
export const residue = (id: PresetId, dose: number) => (id === 'lab' ? 0 : Math.max(0, dose - PRESETS[id].eqDose));

/** Total flask volume (mL) for the lab; presets keep a fixed sample volume. */
export const flaskVolume = (id: PresetId, dose: number, lab: LabParams = DEFAULT_LAB) => (id === 'lab' ? lab.acidMl + Math.max(0, dose) : 100);

export type Zone = 'asam' | 'lonjakan' | 'basa';
/** Titration zone around the equivalence point (±4 % of the equivalence dose). */
export function zoneOf(dose: number, eq: number): Zone {
  if (dose < eq * 0.96) return 'asam';
  if (dose <= eq * 1.04) return 'lonjakan';
  return 'basa';
}

export const ZONE_LABEL: Record<Zone, string> = {
  asam: 'Asam (H⁺ berlebih)',
  lonjakan: 'Lonjakan tajam di titik netral',
  basa: 'Kelebihan basa',
};

/** Sampled S-curve from 0 to `upTo` (inclusive), dense around the equivalence point. */
export function curve(id: PresetId, upTo: number, lab: LabParams = DEFAULT_LAB, n = 220): Array<[number, number]> {
  const eq = eqDoseOf(id, lab);
  const xs = new Set<number>();
  for (let i = 0; i <= n; i++) xs.add((upTo * i) / n);
  // extra points through the jump so the vertical rise stays crisp
  for (let k = -40; k <= 40; k++) {
    const x = eq * (1 + k * 0.001);
    if (x >= 0 && x <= upTo) xs.add(x);
  }
  return [...xs].sort((a, b) => a - b).map((x) => [x, phAt(id, x, lab)]);
}

/** Flask colour: bromothymol blue over the sample's own tint. */
export function flaskColor(id: PresetId, ph: number): Swatch {
  const ind = bromothymol(ph);
  const p = PRESETS[id];
  return { hex: p.tintAmount > 0 ? mixHex(ind.hex, p.tint, p.tintAmount) : ind.hex, name: ind.name };
}

export type Health = 'buruk' | 'sedang' | 'baik' | 'berlebih';

/** Context status of a preset at a given pH. */
export function presetStatus(id: PresetId, ph: number): { level: Health; text: string; w: number } {
  const sm = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  switch (id) {
    case 'dolomit':
      if (ph < 5.5) return { level: 'buruk', text: 'Tanah masam: hara (P, Ca, Mg) terikat, Al³⁺ meracuni akar, cacing tanah menjauh.', w: sm(4.6, 6.2, ph) };
      if (ph <= 7.5) return { level: 'baik', text: 'Tanah subur kembali: hara tersedia, akar sehat, cacing & mikroba tanah aktif lagi.', w: 1 };
      return { level: 'berlebih', text: 'Kapur berlebih: tanah agak basa, Fe, Mn dan Zn sukar diserap. Sisa dolomit tidak larut.', w: 0.75 };
    case 'antasida':
      if (ph < 2) return { level: 'buruk', text: 'Asam lambung berlebih: dinding lambung teriritasi, terasa perih dan panas di ulu hati.', w: sm(1.3, 3.2, ph) };
      if (ph < 6) return { level: 'sedang', text: 'Kelebihan asam berkurang: perih mereda. Lambung tetap perlu sedikit asam untuk mencerna.', w: sm(1.3, 3.2, ph) };
      if (ph <= 7.5) return { level: 'baik', text: 'Semua HCl sudah dinetralkan menjadi garam MgCl₂ + air.', w: 1 };
      return { level: 'berlebih', text: 'Antasida berlebih: sisa tablet tidak larut. Minum obat sesuai dosis, jangan berlebihan.', w: 0.85 };
    case 'pasta':
      if (ph < 5.5) return { level: 'buruk', text: 'pH di bawah 5,5: email gigi mulai larut (demineralisasi), bakteri memicu karies.', w: sm(4.9, 6.2, ph) };
      if (ph <= 7.5) return { level: 'baik', text: 'Asam sisa makanan ternetralkan: email gigi aman dan bisa menguat kembali.', w: 1 };
      return { level: 'berlebih', text: 'Pasta gigi berlebih tidak menambah perlindungan — cukup sebesar biji kacang polong.', w: 1 };
    default:
      if (ph < 6.5) return { level: 'buruk', text: 'Masih asam: H⁺ lebih banyak daripada OH⁻ yang ditambahkan.', w: 0 };
      if (ph <= 7.5) return { level: 'baik', text: 'Titik netral: H⁺ dan OH⁻ habis bereaksi menjadi air; tersisa garam NaCl.', w: 1 };
      return { level: 'berlebih', text: 'Kelebihan basa: OH⁻ tidak lagi punya pasangan H⁺.', w: 1 };
  }
}

/**
 * Particle counts for the Lensa Molekul (N acid units in the view).
 *  h: H⁺ left, base: free base ions (excess, lab only), water: H₂O formed,
 *  spect: spectator cations from the base, anion: spectator anions of the acid,
 *  solid: undissolved base clumps (presets past equivalence).
 */
export function lensCounts(id: PresetId, f: number, N = 14) {
  const added = Math.round(Math.min(2.2, Math.max(0, f)) * N);
  const reacted = Math.min(added, N);
  const extra = Math.max(0, added - N);
  const perCation = id === 'lab' ? 1 : id === 'dolomit' ? 2 : 2; // Na⁺ : 1 OH⁻; Mg²⁺ : 2 OH⁻; Ca²⁺ : 2 H⁺ per CO₃²⁻
  return {
    h: N - reacted,
    anion: N,
    water: reacted,
    spect: Math.ceil(reacted / perCation) + (id === 'lab' ? extra : 0),
    base: id === 'lab' ? extra : 0,
    solid: id === 'lab' ? 0 : Math.min(8, Math.ceil(extra / 2)),
  };
}

/* ---------------------------------------------------------------- 3B --- */

export type ThermoId = 'naoh' | 'netralisasi' | 'nh4no3' | 'urea';
export type ThermoSide = 'exo' | 'endo';

export interface ThermoReagent {
  id: ThermoId;
  side: ThermoSide;
  label: string;
  /** what is dragged into the cup */
  item: string;
  /** molar mass g/mol (solids) */
  M: number;
  /** ΔH of the system, kJ per mol of reagent */
  dH: number;
  /** default amount: grams of solid, or mol for the neutralisation */
  mass: number;
  massMin: number;
  massMax: number;
  reactants: EqTerm[];
  products: EqTerm[];
  /** level labels in the energy diagram */
  levelR: string;
  levelP: string;
}

export const WATER_G = 100;
export const C_WATER = 4.18;
export const T0 = 25;

export const THERMO: Record<ThermoId, ThermoReagent> = {
  naoh: {
    id: 'naoh',
    side: 'exo',
    label: 'Pelarutan NaOH(s)',
    item: 'naoh',
    M: 40.0,
    dH: -44.5,
    mass: 6.4,
    massMin: 1,
    massMax: 9,
    reactants: [{ f: 'NaOH', state: 's' }],
    products: [
      { f: 'Na+', state: 'aq' },
      { f: 'OH-', state: 'aq' },
    ],
    levelR: 'NaOH(s)',
    levelP: 'Na⁺(aq) + OH⁻(aq)',
  },
  netralisasi: {
    id: 'netralisasi',
    side: 'exo',
    label: 'Netralisasi HCl + NaOH',
    item: 'gelas',
    M: 40.0,
    dH: -57.0,
    // 50 mL NaOH 2,5 M poured into 50 mL HCl 2,5 M → 0,125 mol (5,0 g NaOH)
    mass: 5.0,
    massMin: 1,
    massMax: 7,
    reactants: [
      { f: 'HCl', state: 'aq' },
      { f: 'NaOH', state: 'aq' },
    ],
    products: [
      { f: 'NaCl', state: 'aq' },
      { f: 'H2O', state: 'l' },
    ],
    levelR: 'HCl(aq) + NaOH(aq)',
    levelP: 'NaCl(aq) + H₂O(l)',
  },
  nh4no3: {
    id: 'nh4no3',
    side: 'endo',
    label: 'Pelarutan NH₄NO₃(s)',
    item: 'nh4no3',
    M: 80.04,
    dH: 25.7,
    mass: 18.2,
    massMin: 2,
    massMax: 30,
    reactants: [{ f: 'NH4NO3', state: 's' }],
    products: [
      { f: 'NH4^+', state: 'aq' },
      { f: 'NO3^-', state: 'aq' },
    ],
    levelR: 'NH₄NO₃(s)',
    levelP: 'NH₄⁺(aq) + NO₃⁻(aq)',
  },
  urea: {
    id: 'urea',
    side: 'endo',
    label: 'Pelarutan Urea CO(NH₂)₂(s)',
    item: 'urea',
    M: 60.06,
    dH: 15.4,
    mass: 22.8,
    massMin: 2,
    massMax: 30,
    reactants: [{ f: 'CO(NH2)2', state: 's' }],
    products: [{ f: 'CO(NH2)2', state: 'aq' }],
    levelR: 'CO(NH₂)₂(s)',
    levelP: 'CO(NH₂)₂(aq)',
  },
};

/** mol of reagent for an amount in grams (the neutralisation's "mass" is grams of NaOH reacting). */
export const molOf = (r: ThermoReagent, grams: number) => grams / r.M;

/** Heat released (+) or absorbed (−) by the system, in J. */
export const heatToSurroundings = (r: ThermoReagent, grams: number) => -molOf(r, grams) * r.dH * 1000;

/** Temperature change of the surroundings (water, glass, thermometer), °C. */
export const deltaT = (r: ThermoReagent, grams: number, waterG = WATER_G) => heatToSurroundings(r, grams) / (waterG * C_WATER);

/** Dissolution / reaction progress 0…1 after `t` seconds (first order, τ = 2,6 s). */
export const TAU = 2.6;
export const progressAt = (t: number) => (t <= 0 ? 0 : 1 - Math.exp(-t / TAU));
/** Seconds until the reaction is practically complete (99,5 %). */
export const DONE_T = -TAU * Math.log(0.005);

/** Thermometer reading t seconds after the reagent was added. */
export const tempAt = (r: ThermoReagent, grams: number, t: number) => T0 + deltaT(r, grams) * progressAt(t);

/** Heat-flow direction as in the PRD schema. */
export const heatFlow = (r: ThermoReagent) => (r.dH < 0 ? 'system_to_surroundings' : 'surroundings_to_system');

/** Indonesian decimal format. */
export const fmt = (v: number, d = 1) => v.toFixed(d).replace('.', ',');
