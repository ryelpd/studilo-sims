import { createStore } from './createStore';
import { registerReset } from './uiStore';
import { EXAMPLE_BY_ID, addRow, sortFeedback, type SortFeedback, type TableRow } from '../science/macam';
import type { Category } from '../science/substances';

/* ============================================================================
 * Modul 2 — Macam & Contoh. Persists the sort progress and the student's
 * "tabel perbandingan jenis zat" (localStorage: neurosafe2d_macam_v1).
 * ========================================================================== */

export type MacamMode = 'peta' | 'sortir' | 'saraf';

export interface MacamSelection {
  kind: 'substance' | 'example';
  id: string;
}

export interface MacamState {
  mode: MacamMode;
  selected: MacamSelection | null;
  /** example id → bin it was accepted into */
  sorted: Record<string, Category>;
  /** last drop, for the explanatory feedback + bin glow */
  feedback: (SortFeedback & { at: number }) | null;
  table: TableRow[];
}

const initial: MacamState = { mode: 'peta', selected: null, sorted: {}, feedback: null, table: [] };

export const macamStore = createStore<MacamState>(initial, 'neurosafe2d_macam_v1', (s) => ({ mode: s.mode, sorted: s.sorted, table: s.table }));

export const useMacam = macamStore.use;
export const setMacam = macamStore.set;
export const getMacam = macamStore.get;

export const selectSubstance = (id: string) => setMacam({ selected: { kind: 'substance', id } });
export const selectExample = (id: string) => setMacam({ selected: { kind: 'example', id } });

/** Drop an example into a bin: accepted items stay, others return with an explanation. */
export function dropInBin(exampleId: string, bin: Category) {
  const f = sortFeedback(exampleId, bin);
  setMacam((s) => ({
    selected: { kind: 'example', id: exampleId },
    feedback: { ...f, at: performance.now() },
    sorted: f.accepted ? { ...s.sorted, [exampleId]: bin } : s.sorted,
    table: f.accepted ? addRow(s.table, EXAMPLE_BY_ID[exampleId].substance) : s.table,
  }));
}

export function unsort(exampleId: string) {
  setMacam((s) => {
    const next = { ...s.sorted };
    delete next[exampleId];
    return { sorted: next, feedback: null };
  });
}

export const addToTable = (id: string) => setMacam((s) => ({ table: addRow(s.table, id) }));
export const removeFromTable = (id: string) => setMacam((s) => ({ table: s.table.filter((r) => r.id !== id) }));
export const setTableNote = (id: string, note: string) => setMacam((s) => ({ table: s.table.map((r) => (r.id === id ? { ...r, note } : r)) }));

/** Reset clears selection and sort progress; the student's table is kept (cleared from the table section). */
registerReset('macam', () => setMacam({ selected: null, sorted: {}, feedback: null }));
