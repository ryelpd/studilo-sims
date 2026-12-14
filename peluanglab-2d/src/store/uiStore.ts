import { createStore } from './createStore';
import type { ProbFormat } from '../math/fraction';

/* ============================================================================
 * Global UI state: navigation, stage pan/zoom, HUD cards, the sample-space view
 * mode (Himpunan | Tabel | Diagram Pohon) and the value format (Pecahan |
 * Desimal | Persen). Each module keeps its own store.
 * ========================================================================== */

export type ModuleId = 'ruang' | 'teoretis' | 'relatif' | 'statistika';

export const MODULES: Array<{ id: ModuleId; label: string; no: number }> = [
  { id: 'ruang', label: 'Ruang Sampel & Batas', no: 1 },
  { id: 'teoretis', label: 'Peluang & Frekuensi Harapan', no: 2 },
  { id: 'relatif', label: 'Frekuensi Relatif', no: 3 },
  { id: 'statistika', label: 'Peluang Data Statistika', no: 4 },
];

export type SampleView = 'himpunan' | 'tabel' | 'pohon';

export interface PlaneSize {
  w: number;
  h: number;
  /** width left of the inspector card */
  freeW: number;
}

export interface UiState {
  activeModule: ModuleId;
  sampleView: SampleView;
  probFormat: ProbFormat;
  showHud: boolean;
  inspectorOpen: boolean;
  plane: PlaneSize;
  /** user zoom on top of the fit-to-free-area scale (1 = fitted) */
  zoom: number;
  /** user pan in screen px */
  pan: { x: number; y: number };
  resetNonce: number;
}

const initial: UiState = {
  activeModule: 'ruang',
  sampleView: 'tabel',
  probFormat: 'pecahan',
  showHud: true,
  inspectorOpen: true,
  plane: { w: 1280, h: 800, freeW: 926 },
  zoom: 1,
  pan: { x: 0, y: 0 },
  resetNonce: 0,
};

export const uiStore = createStore<UiState>(initial, 'peluanglab2d_ui_v1', (s) => ({
  activeModule: s.activeModule,
  sampleView: s.sampleView,
  probFormat: s.probFormat,
}));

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
