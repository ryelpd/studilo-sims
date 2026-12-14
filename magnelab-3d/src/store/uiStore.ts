import { createStore } from './createStore';

/* ============================================================================
 * Global UI state: active module, HUD cards and the top-right cluster's
 * global overlays (PRD §4): garis gaya magnet (B), kaidah tangan kanan 3D,
 * X-ray / domain magnet, kualitas grafis PBR. Each module keeps its own store
 * and reacts to these flags where they make sense.
 * ========================================================================== */

export type ModuleId = 'kutub' | 'elektro' | 'induksi' | 'trafo';

export const MODULES: Array<{ id: ModuleId; label: string; no: number }> = [
  { id: 'kutub', label: 'Kutub & Bumi', no: 1 },
  { id: 'elektro', label: 'Elektromagnet & Lorentz', no: 2 },
  { id: 'induksi', label: 'Induksi & Generator', no: 3 },
  { id: 'trafo', label: 'Transformator & Kasus Nyata', no: 4 },
];

export type Quality = 'high' | 'balanced';

export interface UiState {
  activeModule: ModuleId;
  showHud: boolean;
  inspectorOpen: boolean;
  /** overlay garis gaya magnet B */
  fieldLines: boolean;
  /** asisten kaidah tangan kanan 3D */
  rightHand: boolean;
  /** mode X-ray / domain magnet elementer */
  xray: boolean;
  /** kualitas grafis PBR (auto-falls back to balanced under ~45 fps) */
  quality: Quality;
  /** quality was lowered automatically (shown as a hint in the HUD) */
  autoBalanced: boolean;
  /** "Tabel Data Eksperimen" modal */
  dataOpen: boolean;
  /** bump to fly the camera back to the scene's framing */
  cameraNonce: number;
  /** true while an object is being dragged (orbit camera is locked) */
  dragging: boolean;
}

const initial: UiState = {
  activeModule: 'kutub',
  showHud: true,
  inspectorOpen: true,
  fieldLines: true,
  rightHand: false,
  xray: false,
  quality: 'high',
  autoBalanced: false,
  dataOpen: false,
  cameraNonce: 0,
  dragging: false,
};

export const uiStore = createStore<UiState>(initial, 'magnelab3d_ui_v1', (s) => ({
  activeModule: s.activeModule,
  inspectorOpen: s.inspectorOpen,
  fieldLines: s.fieldLines,
  rightHand: s.rightHand,
  xray: s.xray,
  quality: s.quality,
}));
export const useUi = uiStore.use;
export const setUi = uiStore.set;
export const getUi = uiStore.get;

export function setModule(id: ModuleId) {
  setUi({ activeModule: id, cameraNonce: getUi().cameraNonce + 1 });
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

/**
 * Modules say which global overlays mean something in their current view;
 * the HUD greys out the rest and shows the hint as a tooltip.
 */
export type Overlay = 'fieldLines' | 'rightHand' | 'xray';
const overlaySupport: Partial<Record<ModuleId, Partial<Record<Overlay, string>>>> = {};
const overlayStore = createStore<{ v: number }>({ v: 0 });
export function setOverlaySupport(id: ModuleId, support: Partial<Record<Overlay, string>>) {
  overlaySupport[id] = support;
  overlayStore.set((s) => ({ v: s.v + 1 }));
}
export function useOverlayHint(id: ModuleId, o: Overlay): string | undefined {
  overlayStore.use((s) => s.v);
  return overlaySupport[id]?.[o];
}
