import { createStore } from './createStore';

/* ============================================================================
 * Global UI state (PRD §4): active module, HUD cards and the top-right
 * cluster: Sakelar Lampu Ruangan (Terang / Gelap), Mode Jejak Sinar (asap
 * optik: berkas sinar terlihat), Kualitas Grafis PBR, reset, fullscreen and
 * hide HUD. Each module keeps its own store (src/store/<module>Store.ts).
 * ========================================================================== */

export type ModuleId = 'sifat' | 'bayangan' | 'warna' | 'manfaat';

export interface ModuleMeta {
  id: ModuleId;
  no: number;
  label: string;
  /** crayon colour of the module (pill, tape, highlighter, primary buttons) */
  color: string;
  /** light tint of the same colour (chips, cards) */
  tint: string;
}

export const MODULES: ModuleMeta[] = [
  { id: 'sifat', no: 1, label: 'Sifat Cahaya', color: '#f59e0b', tint: '#fef3c7' },
  { id: 'bayangan', no: 2, label: 'Bayangan & Cermin', color: '#7c3aed', tint: '#ede9fe' },
  { id: 'warna', no: 3, label: 'Cahaya & Warna', color: '#e11d74', tint: '#fce7f3' },
  { id: 'manfaat', no: 4, label: 'Pemanfaatan Cahaya', color: '#059669', tint: '#d1fae5' },
];
export const moduleMeta = (id: ModuleId) => MODULES.find((m) => m.id === id)!;

export type Room = 'terang' | 'gelap';
export type Quality = 'high' | 'balanced';

export interface UiState {
  activeModule: ModuleId;
  showHud: boolean;
  inspectorOpen: boolean;
  /** Sakelar Lampu Ruangan: Ruang Terang (#F8FAFC) or Ruang Gelap Optik (#0F172A) */
  room: Room;
  /** Mode Jejak Sinar / asap optik: light paths drawn as visible beams */
  rays: boolean;
  /** kualitas grafis PBR (auto-falls back to balanced under ~45 fps) */
  quality: Quality;
  /** quality was lowered automatically (shown as a hint in the HUD) */
  autoBalanced: boolean;
  /** "Catatan Percobaan" modal */
  dataOpen: boolean;
  /** bump to fly the camera back to the scene's framing */
  cameraNonce: number;
  /** true while an object is being dragged (orbit camera is locked) */
  dragging: boolean;
}

const initial: UiState = {
  activeModule: 'sifat',
  showHud: true,
  inspectorOpen: true,
  room: 'terang',
  rays: true,
  quality: 'high',
  autoBalanced: false,
  dataOpen: false,
  cameraNonce: 0,
  dragging: false,
};

export const uiStore = createStore<UiState>(initial, 'cahayalab3d_ui_v1', (s) => ({
  activeModule: s.activeModule,
  inspectorOpen: s.inspectorOpen,
  rays: s.rays,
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

/** Each experiment suggests the room it works best in (PRD §4); students can still flip it. */
export function setRoom(room: Room) {
  if (getUi().room !== room) setUi({ room });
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
