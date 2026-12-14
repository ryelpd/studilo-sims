import { createStore } from './createStore';

/* ============================================================================
 * Global UI state: active module, HUD cards, global toggles (micro lens, data
 * table) and per-module reset hooks. Each module keeps its own store.
 * ========================================================================== */

export type ModuleId = 'pembentukan' | 'horizon' | 'uji' | 'konservasi';

export const MODULES: Array<{ id: ModuleId; label: string; no: number }> = [
  { id: 'pembentukan', label: 'Pembentukan Tanah', no: 1 },
  { id: 'horizon', label: 'Horizon & Organisme', no: 2 },
  { id: 'uji', label: 'Uji Fisik & Kimia', no: 3 },
  { id: 'konservasi', label: 'Solusi Konservasi', no: 4 },
];

export interface UiState {
  activeModule: ModuleId;
  showHud: boolean;
  inspectorOpen: boolean;
  /** "Kaca Pembesar Mikro" — modules that support a micro view react to it */
  lens: boolean;
  /** "Tabel Data Praktikum" modal */
  dataOpen: boolean;
  /** bump to fly the camera back to the scene's framing */
  cameraNonce: number;
}

const initial: UiState = {
  activeModule: 'pembentukan',
  showHud: true,
  inspectorOpen: true,
  lens: false,
  dataOpen: false,
  cameraNonce: 0,
};

export const uiStore = createStore<UiState>(initial, 'terralab3d_ui_v1', (s) => ({ activeModule: s.activeModule, inspectorOpen: s.inspectorOpen }));
export const useUi = uiStore.use;
export const setUi = uiStore.set;
export const getUi = uiStore.get;

export function setModule(id: ModuleId) {
  setUi({ activeModule: id, lens: false, cameraNonce: getUi().cameraNonce + 1 });
}

export function recenterCamera() {
  setUi((s) => ({ cameraNonce: s.cameraNonce + 1 }));
}

/** Per-module reset functions (registered by each module's store at load). */
const resetters: Partial<Record<ModuleId, () => void>> = {};
export function registerReset(id: ModuleId, fn: () => void) {
  resetters[id] = fn;
}
export function resetModule() {
  resetters[getUi().activeModule]?.();
  recenterCamera();
}

/** Modules tell the HUD whether the micro lens means something here. */
const lensSupport: Partial<Record<ModuleId, string>> = {};
export function registerLens(id: ModuleId, hint: string) {
  lensSupport[id] = hint;
}
export function lensHint(id: ModuleId): string | undefined {
  return lensSupport[id];
}
