import { createStore } from './createStore';

/* ============================================================================
 * Global UI state: navigation, HUD cards and the top-right cluster (PRD §4):
 * Suara Narator (Putar Ulang / Mute), Mode X-Ray 3D, Reset Meja, Fullscreen,
 * Hide HUD. Each module keeps its own store.
 * ========================================================================== */

export type ModuleId = 'ciri' | 'banding' | 'susun' | 'kelompok';

export const MODULES: Array<{ id: ModuleId; label: string; no: number; color: string; tint: string; tape: string }> = [
  { id: 'ciri', label: 'Ciri Bentuk', no: 1, color: '#0284c7', tint: '#e0f2fe', tape: 'rgba(56, 189, 248, 0.7)' },
  { id: 'banding', label: 'Banding 2D–3D', no: 2, color: '#db2777', tint: '#fce7f3', tape: 'rgba(244, 114, 182, 0.7)' },
  { id: 'susun', label: 'Susun & Urai', no: 3, color: '#16a34a', tint: '#dcfce7', tape: 'rgba(74, 222, 128, 0.7)' },
  { id: 'kelompok', label: 'Kelompok & Urut', no: 4, color: '#d97706', tint: '#fef3c7', tape: 'rgba(251, 191, 36, 0.75)' },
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
  /** see-through 3D solids (back edges and hidden faces visible) */
  xray: boolean;
  /** gentle notice bubble (shown for a moment) */
  notice: { text: string; at: number } | null;
}

const initial: UiState = {
  activeModule: 'ciri',
  showHud: true,
  inspectorOpen: true,
  plane: { w: 1280, h: 800, freeW: 926 },
  zoom: 1,
  pan: { x: 0, y: 0 },
  resetNonce: 0,
  muted: false,
  xray: false,
  notice: null,
};

export const uiStore = createStore<UiState>(initial, 'bentuklab_ui_v1', (s) => ({ activeModule: s.activeModule, muted: s.muted, xray: s.xray }));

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
