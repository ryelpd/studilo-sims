import { createStore } from './createStore';
import { ElimOp, LinearSystem, Var } from '../math/spldv';
import { systemKey } from '../math/methodSteps';

/* ============================================================================
 * Modul 2 — Lab 3 Metode Penyelesaian. One SPLDV is shared by every tab.
 * Custom systems and the student's step notes persist in localStorage.
 * ========================================================================== */

export type MetodePresetId = 'kecil' | 'koperasi' | 'pecahan' | 'sejajar' | 'berimpit' | 'kustom';

export const METODE_PRESETS: Array<{ id: Exclude<MetodePresetId, 'kustom'>; label: string; hint: string; system: LinearSystem }> = [
  { id: 'kecil', label: 'Bilangan Kecil', hint: 'Jawaban bulat', system: { eq1: { a: 2, b: 3, c: 12 }, eq2: { a: 1, b: -1, c: 1 } } },
  {
    id: 'koperasi',
    label: 'Koperasi Sekolah',
    hint: 'Buku & pensil (Rp)',
    system: { eq1: { a: 3, b: 2, c: 19000 }, eq2: { a: 2, b: 4, c: 18000 } },
  },
  { id: 'pecahan', label: 'Jawaban Pecahan', hint: 'x, y pecahan', system: { eq1: { a: 1, b: 1, c: 3 }, eq2: { a: 3, b: -1, c: 2 } } },
  { id: 'sejajar', label: 'Sejajar', hint: 'Tidak ada solusi', system: { eq1: { a: 1, b: 2, c: 4 }, eq2: { a: 2, b: 4, c: 12 } } },
  { id: 'berimpit', label: 'Berimpit', hint: 'Tak berhingga', system: { eq1: { a: 1, b: 2, c: 4 }, eq2: { a: 2, b: 4, c: 8 } } },
];

export interface SavedSystem {
  id: string;
  name: string;
  system: LinearSystem;
}

export interface MethodState {
  system: LinearSystem;
  presetId: MetodePresetId;
  customSystems: SavedSystem[];
  /** step notes per system (key = systemKey) */
  notes: Record<string, string>;

  // 2A Grafik — typed answers per equation: [point A, point B]
  graphInputs: [[string, string], [string, string]];
  showLens: boolean;
  /** lens centre in graph units (null = place it next to the intersection) */
  lens: [number, number] | null;

  // 2B Substitusi
  subChoice: { from: 1 | 2; v: Var } | null;
  subDropped: boolean;
  /** how many post-drop rows are revealed */
  subShown: number;
  subHint: string | null;
  /** increments when the block should fly to its target automatically */
  subAutoNonce: number;

  // 2C Eliminasi
  elimTarget: Var | null;
  k1: number;
  k2: number;
  elimOp: ElimOp | null;
  elimNonce: number;
  elimShown: number;

  // Bandingkan overlay
  showCompare: boolean;
}

const EMPTY_INPUTS: MethodState['graphInputs'] = [
  ['', ''],
  ['', ''],
];

const stepsReset = {
  graphInputs: EMPTY_INPUTS,
  showLens: true,
  lens: null,
  subChoice: null,
  subDropped: false,
  subShown: 0,
  subHint: null,
  elimTarget: null,
  k1: 1,
  k2: 1,
  elimOp: null,
  elimShown: 0,
} satisfies Partial<MethodState>;

const initial: MethodState = {
  system: METODE_PRESETS[0].system,
  presetId: 'kecil',
  customSystems: [],
  notes: {},
  subAutoNonce: 0,
  elimNonce: 0,
  showCompare: true,
  ...stepsReset,
};

export const methodStore = createStore<MethodState>(initial, 'linearlab_metode_v1', (s) => ({
  system: s.system,
  presetId: s.presetId,
  customSystems: s.customSystems,
  notes: s.notes,
}));

export const useMethod = methodStore.use;
export const setMethod = methodStore.set;
export const getMethod = methodStore.get;

/** Clears the work of every tab (keeps the system, saved systems and notes). */
export function resetMethodSteps() {
  setMethod((s) => ({ ...stepsReset, elimNonce: s.elimNonce + 1 }));
}

export function setGraphInput(eq: 0 | 1, pt: 0 | 1, text: string) {
  setMethod((s) => {
    const next = s.graphInputs.map((r) => [...r]) as MethodState['graphInputs'];
    next[eq][pt] = text;
    return { graphInputs: next };
  });
}

export function resetGraph() {
  setMethod({ graphInputs: EMPTY_INPUTS, lens: null });
}

export function resetSubstitution() {
  setMethod({ subChoice: null, subDropped: false, subShown: 0, subHint: null });
}

export function resetElimination() {
  setMethod((s) => ({ elimTarget: null, k1: 1, k2: 1, elimOp: null, elimShown: 0, elimNonce: s.elimNonce + 1 }));
}

/** Changing the target or a multiplier clears the chosen operation. */
export function setElimSetup(patch: Partial<Pick<MethodState, 'elimTarget' | 'k1' | 'k2'>>) {
  setMethod((s) => ({ ...patch, elimOp: null, elimShown: 0, elimNonce: s.elimNonce + 1 }));
}

export function setElimOp(op: ElimOp) {
  setMethod((s) => ({ elimOp: op, elimShown: 0, elimNonce: s.elimNonce + 1 }));
}

export function setMethodSystem(system: LinearSystem, presetId: MetodePresetId) {
  setMethod({ system, presetId, ...stepsReset });
}

export function setNote(sys: LinearSystem, text: string) {
  const key = systemKey(sys);
  setMethod((s) => ({ notes: { ...s.notes, [key]: text } }));
}

export function saveCustomSystem(name: string, system: LinearSystem) {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  setMethod((s) => ({
    customSystems: [{ id, name, system }, ...s.customSystems.filter((c) => systemKey(c.system) !== systemKey(system))].slice(0, 12),
  }));
}

export function deleteCustomSystem(id: string) {
  setMethod((s) => ({ customSystems: s.customSystems.filter((c) => c.id !== id) }));
}
