import { createStore } from './createStore';

/* ============================================================================
 * Global UI state: navigation, stage pan/zoom, HUD cards and the global
 * "Lensa Partikel" (micro-view) toggle. Each module keeps its own store.
 * ========================================================================== */

export type ModuleId = 'partikel' | 'senyawa' | 'campuran' | 'pemisahan';

export const MODULES: Array<{ id: ModuleId; label: string; no: number }> = [
  { id: 'partikel', label: 'Partikel', no: 1 },
  { id: 'senyawa', label: 'Senyawa', no: 2 },
  { id: 'campuran', label: 'Campuran', no: 3 },
  { id: 'pemisahan', label: 'Pemisahan & Dampak', no: 4 },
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
  legendOpen: boolean;
  dataOpen: boolean;
  /** Lensa Partikel (micro-view) on/off — every module honours it */
  microView: boolean;
  plane: PlaneSize;
  /** user zoom on top of the fit-to-free-area scale (1 = fitted) */
  zoom: number;
  /** user pan in screen px */
  pan: { x: number; y: number };
  resetNonce: number;
}

const initial: UiState = {
  activeModule: 'partikel',
  showHud: true,
  inspectorOpen: true,
  legendOpen: false,
  dataOpen: false,
  microView: true,
  plane: { w: 1280, h: 800, freeW: 926 },
  zoom: 1,
  pan: { x: 0, y: 0 },
  resetNonce: 0,
};

export const uiStore = createStore<UiState>(initial, 'materilab2d_ui_v1', (s) => ({ activeModule: s.activeModule, microView: s.microView }));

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
