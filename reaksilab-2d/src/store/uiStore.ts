import { createStore } from './createStore';

/* ============================================================================
 * Global UI state: navigation, stage pan/zoom, HUD cards and the top-right
 * cluster's global toggles (PRD §4): Lensa Molekul (Micro-View), Label
 * Aksesibilitas Warna, Tabel Data & Ekspor. Each module keeps its own store.
 * ========================================================================== */

export type ModuleId = 'ciri' | 'asambasa' | 'netral' | 'laju';

export const MODULES: Array<{ id: ModuleId; label: string; no: number }> = [
  { id: 'ciri', label: 'Ciri & Persamaan', no: 1 },
  { id: 'asambasa', label: 'Asam-Basa & Tanah', no: 2 },
  { id: 'netral', label: 'Netralisasi & Kalor', no: 3 },
  { id: 'laju', label: 'Laju Reaksi', no: 4 },
];

export interface PlaneSize {
  w: number;
  h: number;
  /** width left of the inspector card */
  freeW: number;
}

export interface UiState {
  activeModule: ModuleId;
  showHud: boolean;
  inspectorOpen: boolean;
  plane: PlaneSize;
  /** user zoom on top of the fit-to-free-area scale (1 = fitted) */
  zoom: number;
  /** user pan in screen px */
  pan: { x: number; y: number };
  resetNonce: number;
  /** "Lensa Molekul" (Micro-View): modules show particles / bonds / ions */
  micro: boolean;
  /** "Label Aksesibilitas Warna": text labels next to every colour cue */
  colorLabels: boolean;
  /** "Tabel Data & Ekspor" modal */
  dataOpen: boolean;
}

const initial: UiState = {
  activeModule: 'ciri',
  showHud: true,
  inspectorOpen: true,
  plane: { w: 1280, h: 800, freeW: 926 },
  zoom: 1,
  pan: { x: 0, y: 0 },
  resetNonce: 0,
  micro: false,
  colorLabels: false,
  dataOpen: false,
};

export const uiStore = createStore<UiState>(initial, 'reaksilab2d_ui_v1', (s) => ({ activeModule: s.activeModule, micro: s.micro, colorLabels: s.colorLabels }));

export const useUi = uiStore.use;
export const setUi = uiStore.set;
export const getUi = uiStore.get;

export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 4;

export function resetView() {
  setUi({ zoom: 1, pan: { x: 0, y: 0 } });
}

export function zoomBy(factor: number) {
  setUi((s) => ({ zoom: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, s.zoom * factor)) }));
}

/** Per-module reset functions (registered by each module at load). */
const resetters: Partial<Record<ModuleId, () => void>> = {};
export function registerReset(id: ModuleId, fn: () => void) {
  resetters[id] = fn;
}
export function resetModule() {
  const s = getUi();
  resetters[s.activeModule]?.();
  setUi({ zoom: 1, pan: { x: 0, y: 0 }, resetNonce: s.resetNonce + 1 });
}

export function setModule(id: ModuleId) {
  setUi({ activeModule: id, zoom: 1, pan: { x: 0, y: 0 } });
}

/** Modules say whether the Lensa Molekul means something in the current view (tooltip hint). */
const microStore = createStore<{ hints: Partial<Record<ModuleId, string>> }>({ hints: {} });
export function setMicroHint(id: ModuleId, hint: string | null) {
  microStore.set((s) => ({ hints: { ...s.hints, [id]: hint ?? undefined } }));
}
export function useMicroHint(id: ModuleId): string | undefined {
  return microStore.use((s) => s.hints[id]);
}
