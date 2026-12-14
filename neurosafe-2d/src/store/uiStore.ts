import { createStore } from './createStore';
import type { NervousEffect } from '../science/substances';

/* ============================================================================
 * Global UI state: navigation, stage pan/zoom, HUD cards, the nervous-system
 * effect filter (Stimulan | Depresan | Halusinogen) from the top-right cluster
 * and the "Ringkasan Tabel Klasifikasi" modal. Each module keeps its own store.
 * ========================================================================== */

export type ModuleId = 'mekanisme' | 'macam' | 'dampak' | 'pencegahan';

export const MODULES: Array<{ id: ModuleId; label: string; no: number }> = [
  { id: 'mekanisme', label: 'Mekanisme Adiksi', no: 1 },
  { id: 'macam', label: 'Macam & Contoh', no: 2 },
  { id: 'dampak', label: 'Dampak Penggunaan', no: 3 },
  { id: 'pencegahan', label: 'Upaya Pencegahan', no: 4 },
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
  /** global "Filter Efek Saraf"; null = semua */
  effect: NervousEffect | null;
  /** "Ringkasan Tabel Klasifikasi" modal */
  tableOpen: boolean;
}

const initial: UiState = {
  activeModule: 'mekanisme',
  showHud: true,
  inspectorOpen: true,
  plane: { w: 1280, h: 800, freeW: 926 },
  zoom: 1,
  pan: { x: 0, y: 0 },
  resetNonce: 0,
  effect: null,
  tableOpen: false,
};

export const uiStore = createStore<UiState>(initial, 'neurosafe2d_ui_v1', (s) => ({ activeModule: s.activeModule, effect: s.effect }));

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

export function setEffect(e: NervousEffect | null) {
  setUi((s) => ({ effect: s.effect === e ? null : e }));
}
