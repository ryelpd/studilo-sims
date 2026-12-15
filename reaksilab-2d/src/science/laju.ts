/* ============================================================================
 * Modul 4 — Laju Reaksi: kinetics model for the dual-beaker fair test.
 *
 * Gas volume follows P(t) = Pmax · (1 − e^(−k·t)) (PRD §3 M4): steep at the
 * start, flattening smoothly as the limiting reactant is used up.
 *
 *  Reaksi 1 (konsentrasi, luas permukaan, suhu)
 *    CaCO3(s) + 2HCl(aq) → CaCl2(aq) + H2O(l) + CO2(g)
 *    0,25 g marmer (≈ 2,5 mmol) + 50 mL HCl (HCl selalu berlebih) →
 *    Pmax = n(CaCO3) · Vm ≈ 61 mL CO2 (Vm = 24,5 L/mol, gas dibaca pada 25 °C).
 *    k = k_ref · f_bentuk · ([HCl] / 1 M) · Arrhenius(T; Ea = 53 kJ/mol)
 *    → laju ±2× setiap kenaikan 10 °C di sekitar suhu kamar.
 *    k_ref = 0,045 s⁻¹ (bongkahan, 1,0 M, 25 °C), serbuk halus ≈ 0,160 s⁻¹
 *    (selaras contoh skema `m4_kinetics_fair_test` di PRD).
 *
 *  Reaksi 2 (katalis)
 *    2H2O2(aq) → 2H2O(l) + O2(g), katalis MnO2(s) atau KI (ion I⁻)
 *    6 mL H2O2 3 % diencerkan menjadi 50 mL → Pmax ≈ 65 mL O2.
 *    Same pre-exponential factor A for every path; the catalyst only lowers
 *    Ea: tanpa katalis 75 kJ/mol, KI 56 kJ/mol, MnO2 53,5 kJ/mol.
 * ========================================================================== */

export type Factor = 'konsentrasi' | 'luas_permukaan' | 'suhu' | 'katalis';
export type Form = 'bongkahan' | 'kepingan' | 'serbuk_halus';
export type Catalyst = 'tanpa' | 'MnO2' | 'KI';
export type ReactionId = 'caco3_hcl' | 'h2o2';

export interface Setup {
  form: Form;
  /** HCl concentration (M) */
  hclM: number;
  tempC: number;
  catalyst: Catalyst;
}

export const R = 8.314; // J/(mol·K)
export const T_REF_K = 298.15;
/** molar gas volume at 25 °C, 1 atm (L/mol); the gas in the syringe is read at room temperature */
export const VM_L = 24.5;
/** volume mark used for Δt (mL) */
export const TARGET_ML = 50;
/** gas syringe capacity (mL) */
export const SYRINGE_ML = 80;

export const FACTORS: Array<{ id: Factor; label: string; short: string }> = [
  { id: 'konsentrasi', label: 'Konsentrasi larutan', short: 'Konsentrasi' },
  { id: 'luas_permukaan', label: 'Luas permukaan bidang sentuh', short: 'Luas permukaan' },
  { id: 'suhu', label: 'Suhu larutan', short: 'Suhu' },
  { id: 'katalis', label: 'Katalis', short: 'Katalis' },
];

export const FORMS: Array<{ id: Form; label: string }> = [
  { id: 'bongkahan', label: 'Bongkahan' },
  { id: 'kepingan', label: 'Kepingan' },
  { id: 'serbuk_halus', label: 'Serbuk halus' },
];

export const HCL_LEVELS = [0.5, 1.0, 2.0] as const;
export const TEMP_MIN = 20;
export const TEMP_MAX = 70;

export const CATALYSTS: Array<{ id: Catalyst; label: string }> = [
  { id: 'tanpa', label: 'Tanpa katalis' },
  { id: 'MnO2', label: 'MnO₂' },
  { id: 'KI', label: 'KI' },
];

export function reactionOf(factor: Factor): ReactionId {
  return factor === 'katalis' ? 'h2o2' : 'caco3_hcl';
}

/* ------------------------------------------------------------ amounts --- */

export const MARBLE_G = 0.25;
export const M_CACO3 = 100.09;
export const HCL_ML = 50;
/** H2O2 3 % (w/v) used, diluted to 50 mL */
export const H2O2_STOCK_ML = 6;
export const H2O2_PERCENT = 3;
export const M_H2O2 = 34.01;

/** maximum gas volume (mL) for a reaction, from the limiting reactant */
export function pmax(reaction: ReactionId, hclM = 1): number {
  if (reaction === 'h2o2') {
    const nH2O2 = (H2O2_STOCK_ML * H2O2_PERCENT) / 100 / M_H2O2; // g → mol
    return (nH2O2 / 2) * VM_L * 1000; // 2 H2O2 → 1 O2
  }
  const nCaCO3 = MARBLE_G / M_CACO3;
  const nHCl = (HCL_ML / 1000) * hclM;
  const nCO2 = Math.min(nCaCO3, nHCl / 2); // CaCO3 : HCl = 1 : 2
  return nCO2 * VM_L * 1000;
}

/** true when HCl is in excess (CaCO3 limits the gas volume) */
export function hclInExcess(hclM: number): boolean {
  return (HCL_ML / 1000) * hclM > 2 * (MARBLE_G / M_CACO3);
}

/* ------------------------------------------------------------- rate k --- */

export const K_REF = 0.045; // s⁻¹ — bongkahan, 1,0 M, 25 °C
export const EA_CACO3 = 53_000; // J/mol → ≈ 2× per 10 °C near room temperature
/** relative exposed surface of equal-mass marble (chips ~1,9×, fine powder ~3,6× a single lump) */
export const FORM_FACTOR: Record<Form, number> = { bongkahan: 1, kepingan: 1.9, serbuk_halus: 3.56 };

export const EA_H2O2: Record<Catalyst, number> = { tanpa: 75_000, KI: 56_000, MnO2: 53_500 };
/** uncatalysed H2O2 decomposition at 25 °C (s⁻¹): practically no gas within minutes */
export const K_H2O2_UNCAT_25 = 2e-5;
/** one pre-exponential factor for every path → only Ea differs */
export const A_H2O2 = K_H2O2_UNCAT_25 / Math.exp(-EA_H2O2.tanpa / (R * T_REF_K));

export const toK = (c: number) => c + 273.15;

/** Arrhenius factor relative to 25 °C: k(T) / k(25 °C) */
export function arrhenius(tempC: number, ea: number): number {
  return Math.exp((-ea / R) * (1 / toK(tempC) - 1 / T_REF_K));
}

export function kRate(reaction: ReactionId, s: Setup): number {
  if (reaction === 'h2o2') return A_H2O2 * Math.exp(-EA_H2O2[s.catalyst] / (R * toK(s.tempC)));
  return K_REF * FORM_FACTOR[s.form] * (s.hclM / 1.0) * arrhenius(s.tempC, EA_CACO3);
}

/** activation energy (kJ/mol) of the path used */
export function activationKJ(reaction: ReactionId, s: Setup): number {
  return (reaction === 'h2o2' ? EA_H2O2[s.catalyst] : EA_CACO3) / 1000;
}

/* -------------------------------------------------------------- curve --- */

/** P(t) = Pmax (1 − e^(−kt)) in mL */
export function volumeAt(t: number, k: number, pm: number): number {
  if (t <= 0) return 0;
  return pm * (1 - Math.exp(-k * t));
}

/** instantaneous rate dP/dt = k · Pmax · e^(−kt) in mL/s */
export function rateAt(t: number, k: number, pm: number): number {
  return k * pm * Math.exp(-k * Math.max(0, t));
}

/** time (s) to collect `v` mL; Infinity if the volume can never be reached */
export function timeToVolume(v: number, k: number, pm: number): number {
  if (v <= 0) return 0;
  if (v >= pm || k <= 0) return Infinity;
  return -Math.log(1 - v / pm) / k;
}

/** average rate (mL/s) over the time needed to collect `v` mL */
export function averageRate(v: number, k: number, pm: number): number {
  const t = timeToVolume(v, k, pm);
  return Number.isFinite(t) && t > 0 ? v / t : 0;
}

/** fraction of the limiting reactant already used at time t (0–1) */
export function progress(t: number, k: number): number {
  return t <= 0 ? 0 : 1 - Math.exp(-k * t);
}

/** half-life of the reactant (s) */
export function halfLife(k: number): number {
  return k > 0 ? Math.LN2 / k : Infinity;
}

/* ------------------------------------------------- collision theory --- */

/**
 * Relative collision frequency (1 = 1,0 M, kepingan, 25 °C): number of acid
 * particles per volume × exposed surface × mean particle speed (∝ √T).
 */
export function collisionIndex(reaction: ReactionId, s: Setup): number {
  const speed = Math.sqrt(toK(s.tempC) / T_REF_K);
  if (reaction === 'h2o2') return speed; // same H2O2 concentration; the catalyst changes Ea, not the collision count
  return (s.hclM / 1.0) * (FORM_FACTOR[s.form] / FORM_FACTOR.kepingan) * speed;
}

/** fraction of collisions energetic enough (E ≥ Ea), Boltzmann factor e^(−Ea/RT) */
export function boltzmannFraction(eaJ: number, tempC: number): number {
  return Math.exp(-eaJ / (R * toK(tempC)));
}

/* Visual particle model for the Lensa Molekul. Real Boltzmann fractions are
 * ~10⁻⁹, far too small to see, so the lens uses a scaled energy model:
 * particle energies have the scale `visualMeanEnergy(T)` and a
 * collision is effective when E ≥ Ea_vis (energies follow Maxwell–Boltzmann). It keeps the trends: hotter → more
 * energetic particles (≈ 2× effective per +10 °C near room temperature),
 * catalyst → lower threshold. Speeds are exaggerated for visibility. */
export const EA_VIS_CACO3 = 1;
export const EA_VIS_H2O2: Record<Catalyst, number> = { tanpa: 3.4, KI: 1.15, MnO2: 0.9 };

export function visualMeanEnergy(tempC: number): number {
  return 0.4 * (1 + (tempC - 25) / 25);
}

export function visualEa(reaction: ReactionId, s: Setup): number {
  return reaction === 'h2o2' ? EA_VIS_H2O2[s.catalyst] : EA_VIS_CACO3;
}

/** complementary error function (Abramowitz–Stegun 7.1.26, |ε| < 1,5·10⁻⁷) */
export function erfc(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * z);
  const y = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-z * z);
  return x >= 0 ? y : 2 - y;
}

/** Maxwell–Boltzmann energy distribution (3D) with mean energy 1,5·m: density at E */
export function mbDensity(e: number, m: number): number {
  if (e <= 0) return 0;
  return (2 / Math.sqrt(Math.PI)) * Math.sqrt(e) * m ** -1.5 * Math.exp(-e / m);
}

/** share of particles with energy ≥ a (Maxwell–Boltzmann tail) */
export function mbTail(a: number, m: number): number {
  const x = Math.max(0, a / m);
  return erfc(Math.sqrt(x)) + 2 * Math.sqrt(x / Math.PI) * Math.exp(-x);
}

/** share of particles above the visual Ea threshold */
export function visualEffectiveFraction(reaction: ReactionId, s: Setup): number {
  return mbTail(visualEa(reaction, s), visualMeanEnergy(s.tempC));
}

/** sample one particle energy from the Maxwell–Boltzmann distribution (Gamma(3/2, m)) */
export function sampleEnergy(m: number, rnd: () => number = Math.random): number {
  const u1 = Math.max(1e-9, rnd());
  const u2 = rnd();
  const g = Math.sqrt(-2 * Math.log(Math.max(1e-9, rnd()))) * Math.cos(2 * Math.PI * u2);
  return m * (-Math.log(u1) + 0.5 * g * g);
}

/** relative particle speed for the lens (exaggerated, 1 at 25 °C) */
export function visualSpeed(tempC: number): number {
  return Math.sqrt(visualMeanEnergy(tempC) / visualMeanEnergy(25));
}

/** number of acid particles drawn in the lens for a concentration (density ∝ M) */
export function acidParticles(hclM: number): number {
  return Math.round(Math.min(130, Math.max(16, 56 * hclM)));
}

/* ------------------------------------------------- fair-test summary --- */

export interface BeakerResult {
  k: number;
  pmax: number;
  /** Δt to 50 mL (s), Infinity if not reachable */
  t50: number;
  /** average rate to 50 mL (mL/s) */
  avgRate: number;
  /** initial rate k·Pmax (mL/s) */
  initialRate: number;
}

export function beakerResult(reaction: ReactionId, s: Setup): BeakerResult {
  const k = kRate(reaction, s);
  const pm = pmax(reaction, s.hclM);
  return { k, pmax: pm, t50: timeToVolume(TARGET_ML, k, pm), avgRate: averageRate(TARGET_ML, k, pm), initialRate: k * pm };
}

/** value of the independent variable for a beaker, as text */
export function independentValue(factor: Factor, s: Setup): string {
  switch (factor) {
    case 'konsentrasi':
      return `HCl ${fmt(s.hclM, 1)} M`;
    case 'luas_permukaan':
      return FORMS.find((f) => f.id === s.form)!.label;
    case 'suhu':
      return `${Math.round(s.tempC)} °C`;
    case 'katalis':
      return s.catalyst === 'tanpa' ? 'Tanpa katalis' : s.catalyst === 'MnO2' ? 'MnO₂' : 'KI';
  }
}

/** the controlled variables (equal in A and B) for a factor, as text */
export function controlledText(factor: Factor, s: Setup): string {
  const parts: string[] = [];
  if (factor === 'katalis') {
    parts.push(`H₂O₂ ${H2O2_PERCENT}% ${H2O2_STOCK_ML} mL (jadi 50 mL)`);
    parts.push(`${Math.round(s.tempC)} °C`);
    return parts.join('; ');
  }
  if (factor !== 'luas_permukaan') parts.push(`marmer ${MARBLE_G.toString().replace('.', ',')} g ${FORMS.find((f) => f.id === s.form)!.label.toLowerCase()}`);
  else parts.push(`marmer ${MARBLE_G.toString().replace('.', ',')} g`);
  if (factor !== 'konsentrasi') parts.push(`HCl ${fmt(s.hclM, 1)} M ${HCL_ML} mL`);
  else parts.push(`HCl ${HCL_ML} mL`);
  if (factor !== 'suhu') parts.push(`${Math.round(s.tempC)} °C`);
  parts.push('tanpa katalis');
  return parts.join('; ');
}

/** Indonesian decimal comma */
export function fmt(v: number, digits = 1): string {
  if (!Number.isFinite(v)) return '–';
  return v.toFixed(digits).replace('.', ',');
}
