import { createStore } from './createStore';

/* ============================================================================
 * Global UI state: navigation, HUD and the top-right cluster (PRD §4).
 * One ink-blue accent for every control; green / orange are reserved for
 * puluhan / satuan. Only the washi tape changes per module.
 * ========================================================================== */

export type ModuleId = 'hitung' | 'banding' | 'operasi' | 'cerita';

export const MODULES: Array<{ id: ModuleId; label: string; no: number; tape: string }> = [
  { id: 'hitung', label: 'Hitung & Nilai', no: 1, tape: 'rgba(222, 184, 96, 0.86)' },
  { id: 'banding', label: 'Banding & Urut', no: 2, tape: 'rgba(132, 168, 199, 0.86)' },
  { id: 'operasi', label: 'Tambah & Kurang', no: 3, tape: 'rgba(214, 143, 122, 0.86)' },
  { id: 'cerita', label: 'Soal Cerita', no: 4, tape: 'rgba(150, 180, 143, 0.88)' },
];
export const MODULE = Object.fromEntries(MODULES.map((m) => [m.id, m])) as Record<ModuleId, (typeof MODULES)[number]>;

export interface PlaneSize {
  w: number;
  h: number;
  freeW: number;
  top?: number;
}

export interface UiState {
  activeModule: ModuleId;
  showHud: boolean;
  inspectorOpen: boolean;
  plane: PlaneSize;
  zoom: number;
  pan: { x: number; y: number };
  muted: boolean;
  notice: { text: string; at: number } | null;
}

const initial: UiState = {
  activeModule: 'hitung',
  showHud: true,
  inspectorOpen: true,
  plane: { w: 1280, h: 800, freeW: 946 },
  zoom: 1,
  pan: { x: 0, y: 0 },
  muted: false,
  notice: null,
};

export const uiStore = createStore<UiState>(initial, 'belasanlab_ui_v1', (s) => ({ activeModule: s.activeModule, muted: s.muted }));
export const useUi = uiStore.use;
export const setUi = uiStore.set;
export const getUi = uiStore.get;

export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 4;

const resetters: Partial<Record<ModuleId, () => void>> = {};
export function registerReset(id: ModuleId, fn: () => void) {
  resetters[id] = fn;
}
export function resetModule() {
  resetters[getUi().activeModule]?.();
}
export function setModule(id: ModuleId) {
  setUi({ activeModule: id });
}

/** Friendly message (no penalty). */
export function notify(text: string) {
  setUi({ notice: { text, at: Date.now() } });
}
export const LIMIT_TEXT = 'Sudah pas dua puluh!';
