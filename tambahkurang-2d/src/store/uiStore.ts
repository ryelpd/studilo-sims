import { createStore } from './createStore';

/* ============================================================================
 * Global UI state: navigation, HUD cards and the top-right cluster (PRD §4):
 * Suara Narator (Putar Ulang / Mute), Reset Meja, Fullscreen, Hide HUD. Each module keeps its own store.
 * ========================================================================== */

export type ModuleId = 'tambah' | 'lompat' | 'kurang' | 'cerita';

export const MODULES: Array<{ id: ModuleId; label: string; no: number; color: string; tint: string; tape: string }> = [
  { id: 'tambah', label: 'Tambah +', no: 1, color: '#16a34a', tint: '#dcfce7', tape: 'rgba(74, 222, 128, 0.7)' },
  { id: 'lompat', label: 'Lompat & =', no: 2, color: '#0284c7', tint: '#e0f2fe', tape: 'rgba(56, 189, 248, 0.7)' },
  { id: 'kurang', label: 'Kurang −', no: 3, color: '#e11d48', tint: '#ffe4e6', tape: 'rgba(251, 113, 133, 0.7)' },
  { id: 'cerita', label: 'Cerita', no: 4, color: '#d97706', tint: '#fef3c7', tape: 'rgba(251, 191, 36, 0.75)' },
];

export const MODULE = Object.fromEntries(MODULES.map((m) => [m.id, m])) as Record<ModuleId, (typeof MODULES)[number]>;

export interface PlaneSize {
  w: number;
  h: number;
  /** width left of the inspector card */
  freeW: number;
  /** top of the free area (below the HUD) */
  top?: number;
}

export interface UiState {
  activeModule: ModuleId;
  showHud: boolean;
  inspectorOpen: boolean;
  plane: PlaneSize;
  zoom: number;
  pan: { x: number; y: number };
  resetNonce: number;
  /** narrator muted */
  muted: boolean;
  /** gentle notice bubble (shown for a moment) */
  notice: { text: string; at: number } | null;
}

const initial: UiState = {
  activeModule: 'tambah',
  showHud: true,
  inspectorOpen: true,
  plane: { w: 1280, h: 800, freeW: 946 },
  zoom: 1,
  pan: { x: 0, y: 0 },
  resetNonce: 0,
  muted: false,
  notice: null,
};

export const uiStore = createStore<UiState>(initial, 'tambahkurang_ui_v1', (s) => ({ activeModule: s.activeModule, muted: s.muted }));

export const useUi = uiStore.use;
export const setUi = uiStore.set;
export const getUi = uiStore.get;

export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 4;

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

/** Friendly bounce message (no penalty). */
export function notify(text: string) {
  setUi({ notice: { text, at: Date.now() } });
}

/** Gentle limit message (PRD §2): the + button bounces at ten. */
export const LIMIT_TEXT = 'Sudah pas sepuluh!';
