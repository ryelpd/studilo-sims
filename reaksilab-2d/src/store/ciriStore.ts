import { createStore } from './createStore';
import { logData } from './dataLog';
import { REACTIONS, balanceReport, getReaction, startCoefs, type Reaction } from '../science/ciri';
import type { State } from '../components/chem/Formula';

/* ============================================================================
 * Modul 1 "Ciri & Persamaan" store.
 *  - persisted (reaksilab2d_ciri_v1): sub-lab, station, comparison toggles,
 *    the PRD `m1_equation_balancer` record and per-reaction coefficients.
 *  - runtime (not persisted): the 1A station procedures and their timers,
 *    advanced by the scene's frame loop (`tickRun`).
 * ========================================================================== */

export type SubLab = '1A' | '1B';
export type StationId = 'gas' | 'endapan' | 'warna' | 'suhu';
export const STATIONS: Array<{ id: StationId; no: number; label: string; short: string }> = [
  { id: 'gas', no: 1, label: 'Pembentukan Gas', short: 'Gas' },
  { id: 'endapan', no: 2, label: 'Pembentukan Endapan', short: 'Endapan' },
  { id: 'warna', no: 3, label: 'Perubahan Warna', short: 'Warna' },
  { id: 'suhu', no: 4, label: 'Perubahan Suhu', short: 'Suhu' },
];

/** what a learner clicked on in the equation */
export type EqPart = 'reaktan' | 'produk' | 'panah' | 'koefisien' | 'indeks' | 'wujud' | 'plus';
export interface EqInspect {
  part: EqPart;
  /** species index (reactants then products) */
  sp?: number;
  /** token index within the formula (for indeks) */
  tok?: number;
}

export interface BalancerSpecies {
  formula: string;
  state: State;
  coefficient: number;
  subscripts_locked: true;
}
export interface M1EquationBalancer {
  reaction_id: string;
  reactants: BalancerSpecies[];
  products: BalancerSpecies[];
  is_balanced: boolean;
}

export interface CiriState {
  subLab: SubLab;
  station: StationId;
  /** "Uji Pembanding Perubahan Fisika" per station */
  compare: Record<StationId, boolean>;
  /** station 3 variant */
  warnaVariant: 'kmno4' | 'apel';
  /** selected object on the 1A bench (fills the inspector) */
  selected: string | null;
  /** 1B */
  reactionId: string;
  coefs: Record<string, number[]>;
  inspect: EqInspect | null;
  /** coefficient changes per reaction since the last balance (for the log) */
  attempts: Record<string, number>;
  m1_equation_balancer: M1EquationBalancer;
  /** dock "Langkah berikutnya": the bench of that kind performs its next step */
  stepReq: { kind: 'kimia' | 'fisika'; n: number };
}

function record(rx: Reaction, coefs: number[]): M1EquationBalancer {
  const nr = rx.reactants.length;
  return {
    reaction_id: rx.id,
    reactants: rx.reactants.map((s, i) => ({ formula: s.f, state: s.state, coefficient: coefs[i], subscripts_locked: true })),
    products: rx.products.map((s, i) => ({ formula: s.f, state: s.state, coefficient: coefs[nr + i], subscripts_locked: true })),
    is_balanced: balanceReport(rx, coefs).balanced,
  };
}

const initialCoefs = Object.fromEntries(REACTIONS.map((r) => [r.id, startCoefs(r)]));

const initial: CiriState = {
  subLab: '1A',
  station: 'gas',
  compare: { gas: false, endapan: false, warna: false, suhu: false },
  warnaVariant: 'kmno4',
  selected: null,
  reactionId: 'mg_hcl',
  coefs: initialCoefs,
  inspect: null,
  attempts: {},
  m1_equation_balancer: record(REACTIONS[0], initialCoefs.mg_hcl),
  stepReq: { kind: 'kimia', n: 0 },
};

export const ciriStore = createStore<CiriState>(initial, 'reaksilab2d_ciri_v1', (s) => ({
  subLab: s.subLab,
  station: s.station,
  compare: s.compare,
  warnaVariant: s.warnaVariant,
  reactionId: s.reactionId,
  coefs: s.coefs,
  m1_equation_balancer: s.m1_equation_balancer,
}));
export const useCiri = ciriStore.use;
export const setCiri = ciriStore.set;
export const getCiri = ciriStore.get;

export function currentCoefs(s: CiriState = getCiri()): number[] {
  const rx = getReaction(s.reactionId);
  const c = s.coefs[rx.id];
  return c && c.length === rx.balanced.length ? c : startCoefs(rx);
}

export function setCoef(sp: number, value: number) {
  const before = getCiri();
  const rx = getReaction(before.reactionId);
  const wasBalanced = balanceReport(rx, currentCoefs(before)).balanced;
  setCiri((s) => {
    const c = [...currentCoefs(s)];
    c[sp] = Math.max(1, Math.min(9, Math.round(value)));
    return {
      coefs: { ...s.coefs, [rx.id]: c },
      attempts: { ...s.attempts, [rx.id]: (s.attempts[rx.id] ?? 0) + 1 },
      m1_equation_balancer: record(rx, c),
      inspect: { part: 'koefisien', sp },
    };
  });
  const after = getCiri();
  const c = currentCoefs(after);
  const rep = balanceReport(rx, c);
  if (rep.balanced && !wasBalanced) {
    const nr = rx.reactants.length;
    const SUB = '₀₁₂₃₄₅₆₇₈₉';
    const uni = (f: string) => f.replace(/([A-Za-z)])(\d+)/g, (_, a: string, d: string) => a + [...d].map((k) => SUB[+k]).join(''));
    const side = (arr: Reaction['reactants'], off: number) => arr.map((x, i) => `${c[off + i] === 1 ? '' : c[off + i]}${uni(x.f)}(${x.state})`).join(' + ');
    logData('ciri', '1B Penyetaraan persamaan', {
      Reaksi: rx.title,
      Persamaan: `${side(rx.reactants, 0)} → ${side(rx.products, nr)}`,
      Koefisien: c.join(' : '),
      'Perubahan koefisien': after.attempts[rx.id] ?? 0,
      'Paling sederhana': rep.simplest ? 'Ya' : 'Belum (bisa dibagi)',
      'Atom kiri = kanan': rep.elements.map((e) => `${e.el} ${e.left}`).join(', '),
    });
    setCiri((s) => ({ attempts: { ...s.attempts, [rx.id]: 0 } }));
  }
}

export function pickReaction(id: string) {
  setCiri((s) => {
    const rx = getReaction(id);
    return { reactionId: rx.id, inspect: null, m1_equation_balancer: record(rx, s.coefs[rx.id] ?? startCoefs(rx)) };
  });
}

export function resetCoefs() {
  setCiri((s) => {
    const rx = getReaction(s.reactionId);
    const c = startCoefs(rx);
    return { coefs: { ...s.coefs, [rx.id]: c }, attempts: { ...s.attempts, [rx.id]: 0 }, m1_equation_balancer: record(rx, c), inspect: null };
  });
}

export function requestStep(kind: 'kimia' | 'fisika') {
  setCiri((s) => ({ stepReq: { kind, n: s.stepReq.n + 1 } }));
}

/* ------------------------------------------------------------- runtime --- */

export interface RunState {
  /* station 1 — gas */
  hcl: boolean;
  mg: boolean;
  mgT: number;
  popT: number; // seconds since the burning-splint "pop" (-1 = never)
  burner: boolean;
  boilT: number; // seconds of heating
  waterT: number; // °C of the water on the burner
  /* station 2 — endapan */
  pb: boolean;
  ki: boolean;
  ppT: number;
  sand: boolean;
  stirT: number; // seconds since the stirring finished (-1 = not stirred)
  sandT: number; // seconds since the sand was added
  /* station 3 — warna */
  kmno4: boolean;
  oks: boolean;
  oksT: number;
  apelCut: boolean;
  apelMin: number; // simulated minutes in air
  syrupMl: number;
  waterMl: number;
  /* station 4 — suhu */
  cao: boolean;
  caoT: number;
  mixed: boolean;
  mixT: number;
  /** stations already logged (so each observation is logged once) */
  logged: string[];
}

export const RUN0: RunState = {
  hcl: false,
  mg: false,
  mgT: 0,
  popT: -1,
  burner: false,
  boilT: 0,
  waterT: 25,
  pb: false,
  ki: false,
  ppT: 0,
  sand: false,
  stirT: -1,
  sandT: 0,
  kmno4: false,
  oks: false,
  oksT: 0,
  apelCut: false,
  apelMin: 0,
  syrupMl: 0,
  waterMl: 100,
  cao: false,
  caoT: 0,
  mixed: false,
  mixT: 0,
  logged: [],
};

export const runStore = createStore<RunState>({ ...RUN0 });
export const useRun = runStore.use;
export const setRun = runStore.set;
export const getRun = runStore.get;

export function resetCiri() {
  runStore.set({ ...RUN0, logged: [] });
  setCiri({ selected: null, inspect: null });
}
