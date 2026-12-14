import { createStore } from './createStore';
import { registerReset } from './uiStore';
import { neuro, type ActivityId, type NeuroState } from '../science/mekanisme';

/* ============================================================================
 * Modul 1 state. "pulse" is a nonce: every bump fires one release burst in
 * the synapse animation (an activity, a dose). The 1B timeline steps write
 * uses / stopped / cleanDays directly.
 * ========================================================================== */

export type Sub = '1a' | '1b';
export type PartId = 'prasinaps' | 'vesikel' | 'celah' | 'reseptor' | 'transporter' | 'pascasinaps' | 'jalur';
export type StepId = 'awal' | 'rutin' | 'lama' | 'putus' | 'pulih';

export const STEPS: Array<{ id: StepId; label: string; sub: string; uses: number; exposed: boolean; stopped: boolean; cleanDays: number }> = [
  { id: 'awal', label: 'Pemakaian Awal', sub: 'pemakaian ke-1', uses: 0, exposed: true, stopped: false, cleanDays: 0 },
  { id: 'rutin', label: 'Pemakaian Rutin', sub: '± 10 kali · adiksi mulai', uses: 10, exposed: true, stopped: false, cleanDays: 0 },
  { id: 'lama', label: 'Jangka Panjang', sub: '± 30 kali · toleransi', uses: 30, exposed: true, stopped: false, cleanDays: 0 },
  { id: 'putus', label: 'Berhenti Mendadak', sub: 'hari ke-1 · putus zat', uses: 30, exposed: false, stopped: true, cleanDays: 1 },
  { id: 'pulih', label: 'Masa Pemulihan', sub: '± 4 bulan bersih', uses: 30, exposed: false, stopped: true, cleanDays: 120 },
];

export interface MekanismeState {
  sub: Sub;
  activity: ActivityId | null;
  exposed: boolean;
  dose: number;
  uses: number;
  stopped: boolean;
  cleanDays: number;
  step: StepId | null;
  part: PartId | null;
  pulse: number;
  /** felt signal (% of normal) of every exposure so far, for the tolerance chart */
  history: number[];
}

const initial: MekanismeState = {
  sub: '1a',
  activity: 'olahraga',
  exposed: false,
  dose: 0.7,
  uses: 0,
  stopped: false,
  cleanDays: 0,
  step: null,
  part: null,
  pulse: 0,
  history: [],
};

export const mekanismeStore = createStore<MekanismeState>(initial, 'neurosafe2d_mekanisme_v1', (s) => ({
  sub: s.sub,
  activity: s.activity,
  dose: s.dose,
  uses: s.uses,
  exposed: s.exposed,
  stopped: s.stopped,
  cleanDays: s.cleanDays,
  step: s.step,
  history: s.history,
}));
export const useMekanisme = mekanismeStore.use;
export const setMekanisme = mekanismeStore.set;
export const getMekanisme = mekanismeStore.get;

registerReset('mekanisme', () => mekanismeStore.set({ ...initial, sub: mekanismeStore.get().sub, pulse: mekanismeStore.get().pulse + 1 }));

export const stateOf = (s: Pick<MekanismeState, 'exposed' | 'dose' | 'uses' | 'cleanDays' | 'stopped'>): NeuroState =>
  neuro({ exposed: s.exposed, dose: s.dose, uses: s.uses, cleanDays: s.cleanDays, stopped: s.stopped });

/** Aktivitas sehat: dopamin alami (paparan dimatikan). */
export function doActivity(id: ActivityId) {
  setMekanisme((s) => ({ activity: id, exposed: false, step: null, pulse: s.pulse + 1 }));
}

/** Satu kali paparan zat adiktif (menambah hitungan pemakaian). */
export function expose() {
  setMekanisme((s) => {
    const next = { ...s, exposed: true, stopped: false, cleanDays: 0, activity: null };
    const felt = stateOf(next).signal;
    return { exposed: true, stopped: false, cleanDays: 0, activity: null, step: null, uses: s.uses + 1, pulse: s.pulse + 1, history: [...s.history, Math.round(felt)].slice(-40) };
  });
}

/** Pemakaian berulang cepat (+n kali) untuk melihat toleransi. */
export function repeatUses(n: number) {
  setMekanisme((s) => {
    const hist = [...s.history];
    for (let k = 0; k < n; k++) hist.push(Math.round(stateOf({ ...s, exposed: true, stopped: false, cleanDays: 0, uses: s.uses + k }).signal));
    return { exposed: true, stopped: false, cleanDays: 0, activity: null, step: null, uses: s.uses + n, pulse: s.pulse + 1, history: hist.slice(-40) };
  });
}

/** Hentikan paparan mendadak — uji putus zat. */
export function stopExposure() {
  setMekanisme((s) => ({ exposed: false, stopped: s.uses > 0, cleanDays: 0, activity: null, step: null, pulse: s.pulse + 1 }));
}

export function goStep(id: StepId) {
  const st = STEPS.find((x) => x.id === id)!;
  setMekanisme((s) => {
    const hist: number[] = [];
    const n = Math.max(1, st.uses + (st.exposed ? 1 : 0));
    for (let k = 0; k < n; k++) hist.push(Math.round(stateOf({ exposed: true, dose: s.dose, stopped: false, cleanDays: 0, uses: k }).signal));
    return { step: id, uses: st.uses, exposed: st.exposed, stopped: st.stopped, cleanDays: st.cleanDays, activity: st.exposed ? null : 'teman', pulse: s.pulse + 1, history: hist };
  });
}
