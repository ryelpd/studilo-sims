import { createStore } from './createStore';
import { logData } from './dataLog';
import { registerReset, setMicroHint } from './uiStore';
import {
  FACTORS,
  TARGET_ML,
  beakerResult,
  controlledText,
  fmt,
  independentValue,
  pmax,
  reactionOf,
  volumeAt,
  type Catalyst,
  type Factor,
  type Form,
  type Setup,
} from '../science/laju';

/* ============================================================================
 * Modul 4 store — Dual-Beaker Fair Test. Field names follow the PRD schema
 * `m4_kinetics_fair_test` (independent_variable, controlled_variables,
 * beaker_a, beaker_b). Staging: the student fills Wadah A and B (control
 * reagents go into both at once, the independent variable per beaker), then
 * one button drops both solids together with one stopwatch.
 * ========================================================================== */

export type BeakerId = 'a' | 'b';
export type Phase = 'staging' | 'dropping' | 'running' | 'done';

export interface BeakerState {
  /** marble form in the hanging vial (null = not yet staged) */
  form: Form | null;
  /** HCl in the flask (M), null = empty */
  hcl_concentration_m: number | null;
  temperature_c: number;
  /** H2O2 solution in the flask (catalyst sub-experiment) */
  h2o2: boolean;
  catalyst: Catalyst;
  /** filled after a run */
  k_rate_const: number | null;
  time_to_50ml_sec: number | null;
}

export interface ControlledVariables {
  hcl_concentration_m: number;
  temperature_c: number;
  form: Form;
  catalyst: boolean;
}

export interface FairTestRecord {
  no: number;
  factor: Factor;
  a: string;
  b: string;
  control: string;
  t50a: number | null;
  t50b: number | null;
  ratea: number;
  rateb: number;
  ka: number;
  kb: number;
  duration: number;
}

export type Selection =
  | { kind: 'beaker'; id: BeakerId }
  | { kind: 'syringe'; id: BeakerId }
  | { kind: 'hotplate'; id: BeakerId }
  | { kind: 'stopwatch' }
  | { kind: 'shelf'; item: ShelfItemId }
  | null;

export type ShelfItemId =
  | 'marmer_bongkahan'
  | 'marmer_kepingan'
  | 'marmer_serbuk'
  | 'hcl_0.5'
  | 'hcl_1'
  | 'hcl_2'
  | 'h2o2'
  | 'mno2'
  | 'ki';

export interface LajuState {
  independent_variable: Factor;
  controlled_variables: ControlledVariables;
  beaker_a: BeakerState;
  beaker_b: BeakerState;
  phase: Phase;
  /** seconds since the solids dropped */
  t: number;
  /** drop animation 0–1 */
  drop: number;
  speed: number;
  selected: Selection;
  results: FairTestRecord[];
  /** short message on the stage (e.g. "Variabel kontrol diisikan ke A dan B") */
  toast: { text: string; at: number } | null;
}

const emptyBeaker = (c: ControlledVariables): BeakerState => ({
  form: null,
  hcl_concentration_m: null,
  temperature_c: c.temperature_c,
  h2o2: false,
  catalyst: 'tanpa',
  k_rate_const: null,
  time_to_50ml_sec: null,
});

const CONTROL0: ControlledVariables = { hcl_concentration_m: 1.0, temperature_c: 25, form: 'kepingan', catalyst: false };

const initial: LajuState = {
  independent_variable: 'luas_permukaan',
  controlled_variables: CONTROL0,
  beaker_a: emptyBeaker(CONTROL0),
  beaker_b: emptyBeaker(CONTROL0),
  phase: 'staging',
  t: 0,
  drop: 0,
  speed: 1,
  selected: null,
  results: [],
  toast: null,
};

export const lajuStore = createStore<LajuState>(initial, 'reaksilab2d_laju_v1', (s) => ({
  independent_variable: s.independent_variable,
  controlled_variables: s.controlled_variables,
  beaker_a: s.beaker_a,
  beaker_b: s.beaker_b,
  speed: s.speed,
  results: s.results,
  // a run in progress is resumed as "staging" (reaction state is not persisted)
  phase: s.phase === 'done' ? 'done' : 'staging',
  t: s.phase === 'done' ? s.t : 0,
  drop: s.phase === 'done' ? 1 : 0,
}));

export const useLaju = lajuStore.use;
export const getLaju = lajuStore.get;
export const setLaju = lajuStore.set;

/* ---------------------------------------------------------- helpers --- */

export const beakerKey = (id: BeakerId) => (id === 'a' ? 'beaker_a' : 'beaker_b') as 'beaker_a' | 'beaker_b';
export const BEAKER_NAME: Record<BeakerId, string> = { a: 'Wadah A', b: 'Wadah B' };
export const BEAKER_COLOR: Record<BeakerId, string> = { a: '#2563eb', b: '#ea580c' };

/** the effective setup of a beaker (missing values fall back to the controls) */
export function setupOf(s: LajuState, id: BeakerId): Setup {
  const b = s[beakerKey(id)];
  const c = s.controlled_variables;
  return {
    form: b.form ?? c.form,
    hclM: b.hcl_concentration_m ?? c.hcl_concentration_m,
    tempC: b.temperature_c,
    catalyst: b.catalyst,
  };
}

export function isReady(s: LajuState, id: BeakerId): boolean {
  const b = s[beakerKey(id)];
  return reactionOf(s.independent_variable) === 'h2o2' ? b.h2o2 : b.form !== null && b.hcl_concentration_m !== null;
}

export function bothReady(s: LajuState) {
  return isReady(s, 'a') && isReady(s, 'b');
}

export function volumeOf(s: LajuState, id: BeakerId): number {
  if (s.phase !== 'running' && s.phase !== 'done') return 0;
  const r = beakerResult(reactionOf(s.independent_variable), setupOf(s, id));
  return volumeAt(s.t, r.k, r.pmax);
}

export function isLocked(s: LajuState) {
  return s.phase !== 'staging';
}

function toast(text: string) {
  setLaju({ toast: { text, at: performance.now() } });
}

/* --------------------------------------------------------- actions --- */

export function setFactor(f: Factor) {
  const s = getLaju();
  if (isLocked(s) && s.phase !== 'done') return;
  const c: ControlledVariables = { ...s.controlled_variables, catalyst: false };
  setLaju({
    independent_variable: f,
    controlled_variables: c,
    beaker_a: emptyBeaker(c),
    beaker_b: emptyBeaker(c),
    phase: 'staging',
    t: 0,
    drop: 0,
    selected: null,
  });
  updateHint();
}

/** change a controlled value: applies to A and B at once (that is what "locked" means) */
export function setControl(patch: Partial<ControlledVariables>) {
  const s = getLaju();
  if (isLocked(s)) return;
  const c = { ...s.controlled_variables, ...patch };
  const apply = (b: BeakerState): BeakerState => ({
    ...b,
    form: b.form !== null && patch.form && s.independent_variable !== 'luas_permukaan' ? patch.form : b.form,
    hcl_concentration_m: b.hcl_concentration_m !== null && patch.hcl_concentration_m && s.independent_variable !== 'konsentrasi' ? patch.hcl_concentration_m : b.hcl_concentration_m,
    temperature_c: patch.temperature_c !== undefined && s.independent_variable !== 'suhu' ? patch.temperature_c : b.temperature_c,
  });
  setLaju({ controlled_variables: c, beaker_a: apply(s.beaker_a), beaker_b: apply(s.beaker_b) });
}

export function patchBeaker(id: BeakerId, patch: Partial<BeakerState>) {
  const s = getLaju();
  if (isLocked(s)) return;
  const k = beakerKey(id);
  setLaju({ [k]: { ...s[k], ...patch } } as Partial<LajuState>);
}

export function setTemperature(id: BeakerId, tempC: number) {
  const s = getLaju();
  if (isLocked(s)) return;
  const t = Math.round(Math.min(70, Math.max(20, tempC)));
  if (s.independent_variable === 'suhu') patchBeaker(id, { temperature_c: t });
  else setControl({ temperature_c: t });
}

/** what a shelf item means for the current experiment */
export function shelfInfo(s: LajuState, item: ShelfItemId): { visible: boolean; role: 'bebas' | 'kontrol' | 'terkunci' } {
  const f = s.independent_variable;
  const c = s.controlled_variables;
  if (item.startsWith('marmer')) {
    if (f === 'katalis') return { visible: false, role: 'terkunci' };
    if (f === 'luas_permukaan') return { visible: true, role: 'bebas' };
    return { visible: true, role: FORM_OF[item] === c.form ? 'kontrol' : 'terkunci' };
  }
  if (item.startsWith('hcl')) {
    if (f === 'katalis') return { visible: false, role: 'terkunci' };
    if (f === 'konsentrasi') return { visible: true, role: 'bebas' };
    return { visible: true, role: HCL_OF[item] === c.hcl_concentration_m ? 'kontrol' : 'terkunci' };
  }
  if (f !== 'katalis') return { visible: false, role: 'terkunci' };
  if (item === 'h2o2') return { visible: true, role: 'kontrol' };
  return { visible: true, role: 'bebas' };
}

export const FORM_OF: Partial<Record<ShelfItemId, Form>> = { marmer_bongkahan: 'bongkahan', marmer_kepingan: 'kepingan', marmer_serbuk: 'serbuk_halus' };
export const HCL_OF: Partial<Record<ShelfItemId, number>> = { 'hcl_0.5': 0.5, hcl_1: 1.0, hcl_2: 2.0 };

/** drop a shelf item onto a beaker (drag & drop or the inspector buttons) */
export function placeItem(item: ShelfItemId, id: BeakerId): boolean {
  const s = getLaju();
  if (isLocked(s)) {
    toast('Reaksi sedang berjalan — tekan “Ulangi” untuk menyiapkan lagi.');
    return false;
  }
  const info = shelfInfo(s, item);
  if (!info.visible) return false;
  if (info.role === 'terkunci') {
    toast('Variabel kontrol terkunci: A dan B harus memakai bahan yang sama.');
    return false;
  }
  const both = info.role === 'kontrol';
  const targets: BeakerId[] = both ? ['a', 'b'] : [id];
  const patch: Partial<BeakerState> = {};
  if (FORM_OF[item]) patch.form = FORM_OF[item]!;
  if (HCL_OF[item]) patch.hcl_concentration_m = HCL_OF[item]!;
  if (item === 'h2o2') patch.h2o2 = true;
  if (item === 'mno2') patch.catalyst = 'MnO2';
  if (item === 'ki') patch.catalyst = 'KI';
  const next: Partial<LajuState> = {};
  for (const t of targets) next[beakerKey(t)] = { ...s[beakerKey(t)], ...patch };
  setLaju(next);
  if (both) toast('Variabel kontrol → diisikan sama ke Wadah A dan Wadah B.');
  return true;
}

export function removeCatalyst(id: BeakerId) {
  patchBeaker(id, { catalyst: 'tanpa' });
}

export function emptyBeakers() {
  const s = getLaju();
  setLaju({ beaker_a: emptyBeaker(s.controlled_variables), beaker_b: emptyBeaker(s.controlled_variables), phase: 'staging', t: 0, drop: 0 });
}

/** quick preset: a typical contrast for the current factor */
export function autoPrepare() {
  const s = getLaju();
  if (isLocked(s)) return;
  const c = s.controlled_variables;
  const base = (): BeakerState => ({ ...emptyBeaker(c), form: c.form, hcl_concentration_m: c.hcl_concentration_m });
  let a = base();
  let b = base();
  switch (s.independent_variable) {
    case 'konsentrasi':
      a = { ...a, hcl_concentration_m: 0.5 };
      b = { ...b, hcl_concentration_m: 2.0 };
      break;
    case 'luas_permukaan':
      a = { ...a, form: 'bongkahan' };
      b = { ...b, form: 'serbuk_halus' };
      break;
    case 'suhu':
      a = { ...a, temperature_c: 25 };
      b = { ...b, temperature_c: 45 };
      break;
    case 'katalis':
      a = { ...emptyBeaker(c), h2o2: true, catalyst: 'tanpa' };
      b = { ...emptyBeaker(c), h2o2: true, catalyst: 'MnO2' };
      break;
  }
  setLaju({ beaker_a: a, beaker_b: b });
  toast('Wadah A dan B disiapkan — tekan “Mulai Reaksi Bersamaan”.');
}

export function startReaction() {
  const s = getLaju();
  if (s.phase !== 'staging' || !bothReady(s)) return;
  setLaju({ phase: 'dropping', drop: 0, t: 0, selected: s.selected });
}

/** max run length (s) */
export const T_MAX = 240;

/** advance the run by a frame (called from the scene's rAF loop) */
export function tick(dt: number) {
  const s = getLaju();
  if (s.phase === 'dropping') {
    const d = Math.min(1, s.drop + dt / 0.6);
    setLaju(d >= 1 ? { drop: 1, phase: 'running', t: 0 } : { drop: d });
    return;
  }
  if (s.phase !== 'running') return;
  const t = s.t + dt * s.speed;
  const reaction = reactionOf(s.independent_variable);
  const ra = beakerResult(reaction, setupOf(s, 'a'));
  const rb = beakerResult(reaction, setupOf(s, 'b'));
  // done when both have (nearly) stopped, or the time limit is reached
  const settled = (r: typeof ra) => volumeAt(t, r.k, r.pmax) >= r.pmax * 0.985;
  if ((settled(ra) && settled(rb)) || t >= T_MAX) finish(Math.min(t, T_MAX));
  else setLaju({ t });
}

/** stop the run now (and log what was observed) */
export function stopReaction() {
  const s = getLaju();
  if (s.phase === 'running') finish(s.t);
  else if (s.phase === 'dropping') setLaju({ phase: 'staging', drop: 0, t: 0 });
}

function finish(t: number) {
  const s = getLaju();
  const reaction = reactionOf(s.independent_variable);
  const f = s.independent_variable;
  const sa = setupOf(s, 'a');
  const sb = setupOf(s, 'b');
  const ra = beakerResult(reaction, sa);
  const rb = beakerResult(reaction, sb);
  const seen = (x: number) => (x <= t ? x : null);
  const t50a = seen(ra.t50);
  const t50b = seen(rb.t50);
  const control = controlledText(f, { ...sa, tempC: f === 'suhu' ? s.controlled_variables.temperature_c : sa.tempC });
  const rec: FairTestRecord = {
    no: (s.results[s.results.length - 1]?.no ?? 0) + 1,
    factor: f,
    a: independentValue(f, sa),
    b: independentValue(f, sb),
    control,
    t50a,
    t50b,
    ratea: t50a ? ra.avgRate : volumeAt(t, ra.k, ra.pmax) / Math.max(t, 1e-6),
    rateb: t50b ? rb.avgRate : volumeAt(t, rb.k, rb.pmax) / Math.max(t, 1e-6),
    ka: ra.k,
    kb: rb.k,
    duration: t,
  };
  setLaju({
    phase: 'done',
    t,
    results: [...s.results, rec].slice(-40),
    beaker_a: { ...s.beaker_a, k_rate_const: round(ra.k, 4), time_to_50ml_sec: t50a === null ? null : round(t50a, 1) },
    beaker_b: { ...s.beaker_b, k_rate_const: round(rb.k, 4), time_to_50ml_sec: t50b === null ? null : round(t50b, 1) },
  });
  const label = FACTORS.find((x) => x.id === f)!.label;
  for (const [id, r, t50, setup] of [
    ['a', ra, t50a, sa],
    ['b', rb, t50b, sb],
  ] as const) {
    logData('laju', 'Uji adil laju reaksi (fair test)', {
      'Uji ke': rec.no,
      Wadah: id.toUpperCase(),
      'Variabel bebas': label,
      'Nilai variabel bebas': independentValue(f, setup),
      'Variabel kontrol': control,
      'Δt ke 50 mL (s)': t50 === null ? `belum tercapai (> ${fmt(t, 0)} s)` : round(t50, 1),
      'Laju rata-rata (mL/s)': round(t50 === null ? volumeAt(t, r.k, r.pmax) / Math.max(t, 1e-6) : r.avgRate, 2),
      'k (1/s)': round(r.k, 4),
      'Volume gas akhir (mL)': round(volumeAt(t, r.k, r.pmax), 1),
    });
  }
}

/** back to staging with the same reagents (fresh flasks) */
export function repeatTest() {
  const s = getLaju();
  setLaju({
    phase: 'staging',
    t: 0,
    drop: 0,
    beaker_a: { ...s.beaker_a, k_rate_const: null, time_to_50ml_sec: null },
    beaker_b: { ...s.beaker_b, k_rate_const: null, time_to_50ml_sec: null },
  });
}

export function clearResults() {
  setLaju({ results: [] });
}

export function select(sel: Selection) {
  setLaju({ selected: sel });
}

const round = (v: number, d: number) => Math.round(v * 10 ** d) / 10 ** d;

/** PRD JSON (m4_kinetics_fair_test) of the current state */
export function toSchema(s: LajuState) {
  const reaction = reactionOf(s.independent_variable);
  const beaker = (id: BeakerId) => {
    const b = s[beakerKey(id)];
    const r = beakerResult(reaction, setupOf(s, id));
    return {
      form: b.form,
      hcl_concentration_m: b.hcl_concentration_m,
      temperature_c: b.temperature_c,
      catalyst: b.catalyst === 'tanpa' ? false : b.catalyst,
      k_rate_const: round(r.k, 4),
      time_to_50ml_sec: Number.isFinite(r.t50) ? round(r.t50, 1) : null,
    };
  };
  return {
    independent_variable: s.independent_variable,
    controlled_variables: {
      hcl_concentration_m: s.controlled_variables.hcl_concentration_m,
      temperature_c: s.controlled_variables.temperature_c,
      catalyst: false,
    },
    beaker_a: beaker('a'),
    beaker_b: beaker('b'),
    pmax_ml: round(pmax(reaction, s.controlled_variables.hcl_concentration_m), 1),
    target_ml: TARGET_ML,
  };
}

/* ------------------------------------------------- micro-view hint --- */

const HINTS: Record<Factor, string> = {
  konsentrasi: 'Lensa Molekul: partikel HCl lebih rapat → tumbukan dengan permukaan marmer lebih sering (kilat = tumbukan efektif).',
  luas_permukaan: 'Lensa Molekul: serbuk memaparkan lebih banyak partikel permukaan CaCO₃ untuk ditumbuk sekaligus.',
  suhu: 'Lensa Molekul: partikel lebih cepat & berenergi → lebih banyak tumbukan melampaui energi aktivasi (Ea).',
  katalis: 'Lensa Molekul: katalis menurunkan Ea (diagram bukit) dan tetap utuh dari awal hingga akhir.',
};

export function updateHint() {
  setMicroHint('laju', HINTS[getLaju().independent_variable]);
}

export function resetLaju() {
  const s = getLaju();
  setLaju({ ...initial, results: s.results, speed: s.speed, independent_variable: s.independent_variable });
  updateHint();
}

registerReset('laju', resetLaju);
updateHint();
