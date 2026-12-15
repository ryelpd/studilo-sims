import { countAtoms, type State } from '../components/chem/Formula';

/* ============================================================================
 * Modul 1 — Ciri reaksi kimia & persamaan kimia (pure chemistry / maths).
 *  - Reaction library for the equation decoder (correct formulas, states and
 *    the smallest whole-number balanced coefficients).
 *  - Atom bookkeeping for the "Timbangan Jumlah Atom" (Hukum Kekekalan Massa).
 *  - Locked-subscript explanations (changing an index = a different substance).
 *  - Simple, dt-free observation models for the four 1A stations.
 * ========================================================================== */

export interface Species {
  f: string;
  state: State;
  /** Indonesian name */
  name: string;
}

export interface Reaction {
  id: string;
  title: string;
  reactants: Species[];
  products: Species[];
  /** smallest whole-number coefficients, reactants then products */
  balanced: number[];
  /** short everyday / lab context */
  context: string;
}

export const REACTIONS: Reaction[] = [
  {
    id: 'mg_hcl',
    title: 'Magnesium + asam klorida',
    reactants: [
      { f: 'Mg', state: 's', name: 'magnesium' },
      { f: 'HCl', state: 'aq', name: 'asam klorida' },
    ],
    products: [
      { f: 'MgCl2', state: 'aq', name: 'magnesium klorida' },
      { f: 'H2', state: 'g', name: 'gas hidrogen' },
    ],
    balanced: [1, 2, 1, 1],
    context: 'Pita Mg larut dalam HCl sambil melepaskan gelembung gas hidrogen.',
  },
  {
    id: 'h2_o2',
    title: 'Pembakaran hidrogen',
    reactants: [
      { f: 'H2', state: 'g', name: 'gas hidrogen' },
      { f: 'O2', state: 'g', name: 'gas oksigen' },
    ],
    products: [{ f: 'H2O', state: 'l', name: 'air' }],
    balanced: [2, 1, 2],
    context: 'Bunyi "pop" saat lidi menyala didekatkan ke gas hidrogen: hidrogen bereaksi dengan oksigen membentuk air.',
  },
  {
    id: 'ch4_o2',
    title: 'Pembakaran metana (gas alam)',
    reactants: [
      { f: 'CH4', state: 'g', name: 'metana' },
      { f: 'O2', state: 'g', name: 'gas oksigen' },
    ],
    products: [
      { f: 'CO2', state: 'g', name: 'karbon dioksida' },
      { f: 'H2O', state: 'g', name: 'uap air' },
    ],
    balanced: [1, 2, 1, 2],
    context: 'Nyala biru kompor gas / pembakar Bunsen.',
  },
  {
    id: 'pb_ki',
    title: 'Timbal(II) nitrat + kalium iodida',
    reactants: [
      { f: 'Pb(NO3)2', state: 'aq', name: 'timbal(II) nitrat' },
      { f: 'KI', state: 'aq', name: 'kalium iodida' },
    ],
    products: [
      { f: 'PbI2', state: 's', name: 'timbal(II) iodida (endapan kuning)' },
      { f: 'KNO3', state: 'aq', name: 'kalium nitrat' },
    ],
    balanced: [1, 2, 1, 2],
    context: 'Dua larutan bening bercampur → endapan kuning terang.',
  },
  {
    id: 'caco3_hcl',
    title: 'Batu kapur + asam klorida',
    reactants: [
      { f: 'CaCO3', state: 's', name: 'kalsium karbonat (batu kapur)' },
      { f: 'HCl', state: 'aq', name: 'asam klorida' },
    ],
    products: [
      { f: 'CaCl2', state: 'aq', name: 'kalsium klorida' },
      { f: 'H2O', state: 'l', name: 'air' },
      { f: 'CO2', state: 'g', name: 'karbon dioksida' },
    ],
    balanced: [1, 2, 1, 1, 1],
    context: 'Kepingan marmer/batu kapur berbuih saat ditetesi asam.',
  },
  {
    id: 'cao_h2o',
    title: 'Kapur tohor + air',
    reactants: [
      { f: 'CaO', state: 's', name: 'kalsium oksida (kapur tohor)' },
      { f: 'H2O', state: 'l', name: 'air' },
    ],
    products: [{ f: 'Ca(OH)2', state: 'aq', name: 'kalsium hidroksida (air kapur)' }],
    balanced: [1, 1, 1],
    context: 'Kapur tohor disiram air → panas sekali (reaksi eksoterm).',
  },
];

export function getReaction(id: string): Reaction {
  return REACTIONS.find((r) => r.id === id) ?? REACTIONS[0];
}

export const STATE_INFO: Record<State, { label: string; desc: string }> = {
  s: { label: 'padat (solid)', desc: 'zat berwujud padat, misalnya logam, serbuk atau endapan' },
  l: { label: 'cair (liquid)', desc: 'zat cair murni, misalnya air' },
  g: { label: 'gas', desc: 'zat berwujud gas, misalnya gelembung yang lepas ke udara' },
  aq: { label: 'larutan dalam air (aqueous)', desc: 'zat yang larut di dalam air' },
};

/** relative atomic masses (Ar) used for the balance's mass reading */
export const AR: Record<string, number> = { H: 1, C: 12, N: 14, O: 16, Mg: 24, Cl: 35.5, K: 39, Ca: 40, I: 127, Pb: 207 };

export type AtomTally = Record<string, number>;

/** Total atoms on one side for the given coefficients. */
export function sideAtoms(species: Species[], coefs: number[]): AtomTally {
  const out: AtomTally = {};
  species.forEach((s, i) => {
    const k = coefs[i] ?? 0;
    for (const [el, n] of Object.entries(countAtoms(s.f))) out[el] = (out[el] ?? 0) + n * k;
  });
  return out;
}

export function sideMass(t: AtomTally): number {
  return Object.entries(t).reduce((s, [el, n]) => s + (AR[el] ?? 0) * n, 0);
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

export interface BalanceReport {
  left: AtomTally;
  right: AtomTally;
  /** elements in order of first appearance */
  elements: Array<{ el: string; left: number; right: number; ok: boolean }>;
  massLeft: number;
  massRight: number;
  balanced: boolean;
  /** balanced and coefficients share no common factor */
  simplest: boolean;
}

/** coefs = reactant coefficients followed by product coefficients */
export function balanceReport(rx: Reaction, coefs: number[]): BalanceReport {
  const nr = rx.reactants.length;
  const left = sideAtoms(rx.reactants, coefs.slice(0, nr));
  const right = sideAtoms(rx.products, coefs.slice(nr));
  const order: string[] = [];
  for (const s of [...rx.reactants, ...rx.products]) for (const el of Object.keys(countAtoms(s.f))) if (!order.includes(el)) order.push(el);
  const elements = order.map((el) => ({ el, left: left[el] ?? 0, right: right[el] ?? 0, ok: (left[el] ?? 0) === (right[el] ?? 0) }));
  const balanced = coefs.every((c) => c > 0) && elements.every((e) => e.ok);
  const g = coefs.reduce((a, b) => gcd(a, b), 0);
  return { left, right, elements, massLeft: sideMass(left), massRight: sideMass(right), balanced, simplest: balanced && g === 1 };
}

/** Coefficients a learner starts from (all 1). */
export function startCoefs(rx: Reaction): number[] {
  return rx.balanced.map(() => 1);
}

export const COEF_MIN = 1;
export const COEF_MAX = 9;

/* ------------------------------------------------------ locked subscripts --- */

export interface SubscriptLesson {
  /** the formula learners might write by changing the index */
  changed: string;
  /** what that formula really is */
  meaning: string;
}

/** What happens if a learner changes the index of `f` (to "balance" it the wrong way). */
export function subscriptLesson(f: string): SubscriptLesson {
  const known: Record<string, SubscriptLesson> = {
    H2O: { changed: 'H2O2', meaning: 'hidrogen peroksida — cairan pemutih/antiseptik, bukan air!' },
    O2: { changed: 'O3', meaning: 'ozon — gas lain yang berbau tajam, bukan oksigen yang kita hirup.' },
    CO2: { changed: 'CO', meaning: 'karbon monoksida — gas beracun, bukan karbon dioksida.' },
    H2: { changed: 'H3', meaning: 'rumus itu tidak ada sebagai zat stabil; gas hidrogen selalu H₂.' },
    HCl: { changed: 'HCl2', meaning: 'rumus itu tidak ada; asam klorida selalu HCl.' },
    MgCl2: { changed: 'MgCl', meaning: 'rumus itu bukan zat stabil; magnesium klorida selalu MgCl₂.' },
    CH4: { changed: 'CH3', meaning: 'itu bukan metana lagi (gugus CH₃ tidak stabil sendirian).' },
    'Pb(NO3)2': { changed: 'Pb(NO2)2', meaning: 'timbal(II) nitrit — zat lain, bukan timbal(II) nitrat.' },
    KI: { changed: 'KI3', meaning: 'kalium triiodida — zat lain berwarna cokelat, bukan kalium iodida.' },
    PbI2: { changed: 'PbI4', meaning: 'rumus itu bukan endapan kuning PbI₂ yang teramati.' },
    KNO3: { changed: 'KNO2', meaning: 'kalium nitrit — zat lain (pengawet daging), bukan kalium nitrat.' },
    CaCO3: { changed: 'CaCO2', meaning: 'rumus itu tidak ada; batu kapur selalu CaCO₃.' },
    CaCl2: { changed: 'CaCl', meaning: 'rumus itu bukan zat stabil; kalsium klorida selalu CaCl₂.' },
    CaO: { changed: 'CaO2', meaning: 'kalsium peroksida — zat lain, bukan kapur tohor.' },
    'Ca(OH)2': { changed: 'CaOH', meaning: 'rumus itu bukan air kapur; kalsium hidroksida selalu Ca(OH)₂.' },
  };
  return known[f] ?? { changed: f, meaning: 'mengubah indeks berarti menulis zat yang berbeda.' };
}

/* ------------------------------------------------- 1A observation models --- */

/** Mg ribbon fraction left after t s in excess HCl (first order in the surface). */
export function mgLeft(t: number, k = 0.11): number {
  return t <= 0 ? 1 : Math.exp(-k * t);
}

/** H₂ bubble rate (bubbles per second) ∝ −d(Mg)/dt. */
export function mgBubbleRate(t: number, k = 0.11, peak = 46): number {
  if (t <= 0) return 0;
  const r = peak * Math.exp(-k * t);
  return r < 1.2 ? 0 : r;
}

/** Heating water on a Bunsen: °C after t s of heating (fast-forward), capped at 100 °C. */
export function heatWater(T0: number, t: number, rate = 6): number {
  return Math.min(100, T0 + rate * Math.max(0, t));
}

/** Vapour bubble rate in boiling water (only when it actually boils). */
export function boilBubbleRate(T: number): number {
  if (T >= 100) return 34;
  if (T >= 92) return ((T - 92) / 8) * 14;
  return 0;
}

/** PbI₂ precipitate formed (0–1 of the final amount) after t s. */
export function precipitateFormed(t: number, k = 0.9): number {
  return t <= 0 ? 0 : 1 - Math.exp(-k * t);
}

/** Fraction of a precipitate / sand still suspended (cloudy) after settling for t s. */
export function suspended(t: number, tau: number): number {
  return t <= 0 ? 1 : Math.exp(-t / tau);
}

/** Purple MnO₄⁻ left when acidified KMnO₄ is decolourised by oxalic acid (autocatalytic, S-shaped). */
export function permanganateLeft(t: number, t50 = 6, w = 1.4): number {
  if (t <= 0) return 1;
  const s = (x: number) => 1 / (1 + Math.exp((x - t50) / w));
  return Math.max(0, Math.min(1, s(t) / s(0)));
}

/** Browning of a cut apple (0 fresh … 1 fully brown) after `min` minutes in air. */
export function appleBrowning(min: number, tau = 22): number {
  return min <= 0 ? 0 : 1 - Math.exp(-min / tau);
}

/** Syrup concentration (relative to the bottle) after mixing vSyrup mL into vWater mL. */
export function syrupFraction(vSyrup: number, vWater: number): number {
  const v = vSyrup + vWater;
  return v <= 0 ? 0 : vSyrup / v;
}

/**
 * Temperature rise when CaO is slaked: CaO(s) + H₂O(l) → Ca(OH)₂ , ΔH ≈ −65 kJ/mol.
 * q = n·65 kJ heats the water (c = 4,18 J g⁻¹ °C⁻¹); steam caps it at 100 °C.
 */
export const CAO_DH_KJ = 65;
export const M_CAO = 56;
export function caoDeltaT(gramCaO: number, gramWater: number): number {
  const q = (gramCaO / M_CAO) * CAO_DH_KJ * 1000;
  return q / (gramWater * 4.18);
}

export function caoTemp(T0: number, gramCaO: number, gramWater: number, t: number, k = 0.22): number {
  if (t <= 0) return T0;
  return Math.min(100, T0 + caoDeltaT(gramCaO, gramWater) * (1 - Math.exp(-k * t)));
}

/** Mixing hot and cold water (no reaction): T = Σ m·T / Σ m. */
export function mixTemp(m1: number, T1: number, m2: number, T2: number): number {
  return (m1 * T1 + m2 * T2) / (m1 + m2);
}

/** Linear blend of two hex colours (t = 0 → a, 1 → b). */
export function blendHex(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const A = p(a);
  const B = p(b);
  const k = Math.max(0, Math.min(1, t));
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('');
}
