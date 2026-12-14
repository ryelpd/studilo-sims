import { createStore } from './createStore';
import { registerReset } from './uiStore';
import { addObservation } from './recordsStore';
import {
  MAT_IDS,
  MAT_NAME,
  MEDIUM_NAME,
  TYNDALL_LABEL,
  afterAdd,
  classify,
  emptySim,
  liquidMl,
  mlOf,
  saturation,
  settledSim,
  tyndall,
  zeroAmounts,
  type Amounts,
  type Cfg,
  type MatId,
  type Medium,
  type Sim,
} from '../math/campuran';
import { MATS } from '../data/campuran';

/* ============================================================================
 * Modul 3 state. `campuranStore` = what the student set up (persisted);
 * `simStore` = the running mixture (dissolved grams, suspended fractions,
 * time since stirring) — updated every frame, never persisted.
 * ========================================================================== */

export type Speed = 1 | 10 | 60;

export interface CampuranState {
  medium: Medium;
  sdm: Amounts;
  /** material selected for the takaran slider */
  active: MatId;
  speed: Speed;
  laser: boolean;
  /** laser height as fraction of the liquid column (0 = bottom) */
  laserH: number;
  /** stirring until this performance.now() timestamp (0 = not stirring) */
  stirUntil: number;
  /** last pour, for the pour animation */
  pour: { id: MatId; at: number; n: number } | null;
  /** short feedback message */
  toast: { text: string; at: number } | null;
}

/** beaker capacity (mL) — 200 mL medium in a 400 mL beaker */
export const BEAKER_ML = 400;
const MAX_LIQUID_ML = 390;

const initial: CampuranState = {
  medium: 'air',
  sdm: zeroAmounts(),
  active: 'garam',
  speed: 1,
  laser: false,
  laserH: 0.5,
  stirUntil: 0,
  pour: null,
  toast: null,
};

export const campuranStore = createStore<CampuranState>(initial, 'materilab2d_campuran_v1', (s) => ({
  medium: s.medium,
  sdm: s.sdm,
  active: s.active,
  speed: s.speed,
  laser: s.laser,
  laserH: s.laserH,
}));
export const useCampuran = campuranStore.use;
export const getCampuran = campuranStore.get;
const set = campuranStore.set;

export const cfgOf = (s: Pick<CampuranState, 'medium' | 'sdm'> = getCampuran()): Cfg => ({ medium: s.medium, sdm: s.sdm });

// the running mixture starts settled (e.g. after a reload)
export const simStore = createStore<Sim>(settledSim(cfgOf()));
export const useSim = simStore.use;
export const getSim = simStore.get;
export const setSim = (s: Sim) => simStore.set(s);

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const toast = (text: string) => set({ toast: { text, at: now() } });

/** Pour `n` sdm of a material into the beaker. */
export function addMat(id: MatId, n = 1) {
  const s = getCampuran();
  const max = MATS[id].maxSdm;
  const room = max - s.sdm[id];
  let add = Math.min(n, room);
  if (add <= 0) {
    toast(`${MAT_NAME[id]} sudah mencapai takaran maksimum (${max} sdm).`);
    set({ active: id });
    return;
  }
  const ml = mlOf(id, 1);
  if (ml > 0) {
    const free = MAX_LIQUID_ML - liquidMl(cfgOf(s));
    add = Math.min(add, Math.floor(free / ml));
    if (add <= 0) {
      toast('Gelas kimia hampir penuh — kosongkan dulu atau kurangi takaran.');
      return;
    }
  }
  setSim(afterAdd(cfgOf(s), getSim(), id, add));
  set({ sdm: { ...s.sdm, [id]: s.sdm[id] + add }, active: id, pour: { id, at: now(), n: add }, toast: null });
}

/** Slider: set the takaran of a material directly. */
export function setSdm(id: MatId, n: number) {
  const s = getCampuran();
  const v = Math.max(0, Math.min(MATS[id].maxSdm, Math.round(n * 2) / 2));
  const d = v - s.sdm[id];
  if (d > 0) {
    const ml = mlOf(id, d);
    if (ml > 0 && liquidMl(cfgOf(s)) + ml > MAX_LIQUID_ML) {
      toast('Gelas kimia hampir penuh.');
      return;
    }
    setSim(afterAdd(cfgOf(s), getSim(), id, d));
    set({ sdm: { ...s.sdm, [id]: v }, active: id, pour: { id, at: now(), n: d } });
  } else if (d < 0) {
    const sim = getSim();
    const sdm = { ...s.sdm, [id]: v };
    const eq = saturation(id, s.medium, v).eqDissolvedG;
    setSim({ ...sim, dissolved: { ...sim.dissolved, [id]: Math.min(sim.dissolved[id], eq) }, susp: v === 0 ? { ...sim.susp, [id]: 0 } : sim.susp });
    set({ sdm, active: id });
  }
}

export const removeMat = (id: MatId) => setSdm(id, 0);
export const setActive = (id: MatId) => set({ active: id });

export function setMedium(m: Medium) {
  if (getCampuran().medium === m) return;
  set({ medium: m, sdm: zeroAmounts(), stirUntil: 0, pour: null, toast: { text: `Medium diganti: gelas diisi 200 mL ${MEDIUM_NAME[m].toLowerCase()} baru.`, at: now() } });
  setSim(emptySim());
}

export function emptyBeaker() {
  set({ sdm: zeroAmounts(), stirUntil: 0, pour: null, toast: { text: 'Gelas dikosongkan dan diisi ulang 200 mL medium.', at: now() } });
  setSim(emptySim());
}

export const STIR_MS = 4000;
export function toggleStir() {
  const s = getCampuran();
  set({ stirUntil: s.stirUntil > now() ? 0 : now() + STIR_MS });
}
export const isStirring = (s: CampuranState = getCampuran()) => s.stirUntil > now();

export const setSpeed = (speed: Speed) => set({ speed });
export const toggleLaser = () => set((s) => ({ laser: !s.laser }));
export const setLaserH = (h: number) => set({ laserH: Math.max(0.02, Math.min(0.98, h)) });

/** Sample name like "Air + Garam (2 sdm) + Pasir (1 sdm)". */
export function sampleName(cfg: Cfg = cfgOf()): string {
  const parts = MAT_IDS.filter((id) => cfg.sdm[id] > 0).map((id) => `${MAT_NAME[id]} (${fmtSdm(cfg.sdm[id])} sdm)`);
  return [`${MEDIUM_NAME[cfg.medium]} 200 mL`, ...parts].join(' + ');
}
export const fmtSdm = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ','));

export function recordObservation() {
  const s = getCampuran();
  const cfg = cfgOf(s);
  const sim = getSim();
  const cl = classify(cfg);
  const kind = cl.golongan === 'zat murni' ? 'Zat tunggal' : cl.label.replace(' · ', ' — ');
  const tests: string[] = [`Diamati ${fmtTime(sim.t)} setelah diaduk`];
  const results: string[] = [cl.tampak];
  let verdict: string | undefined;
  if (s.laser) {
    const ty = tyndall(cfg, sim, s.laserH);
    tests.push('Senter Tyndall');
    results.push(ty.text);
    verdict = `Uji Tyndall: ${TYNDALL_LABEL[ty.verdict]}`;
  }
  const notes = MAT_IDS.filter((id) => cfg.sdm[id] > 0)
    .map((id) => {
      const sat = saturation(id, cfg.medium, cfg.sdm[id]);
      if (sat.status === 'tak jenuh' || sat.status === 'jenuh' || sat.status === 'lewat jenuh')
        return `${MAT_NAME[id]}: ${sat.conc.toFixed(1).replace('.', ',')} g/100 mL (${sat.status})`;
      return `${MAT_NAME[id]}: ${sat.status}`;
    })
    .join('; ');
  addObservation({ module: 'campuran', sample: sampleName(cfg), kind, test: tests.join(' + '), result: results.join(' '), verdict, note: notes || undefined });
  toast('Pengamatan dicatat ke Tabel Data.');
}

export function fmtTime(sec: number): string {
  if (sec >= 3600) return `${Math.floor(sec / 3600)} jam ${String(Math.floor((sec % 3600) / 60)).padStart(2, '0')} mnt`;
  const m = Math.floor(sec / 60);
  const ss = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

registerReset('campuran', () => {
  campuranStore.reset();
  setSim(emptySim());
});
