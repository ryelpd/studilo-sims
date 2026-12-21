import { createStore } from './createStore';

/* ============================================================================
 * Global UI state: navigation, HUD cards and the top-right cluster (PRD §4):
 * Suara Pelafalan (Auto / Manual), Ganti Benda (Stik / Kelereng / Kancing /
 * Blok), Kode Warna Nilai Tempat, Reset Meja, Fullscreen, Hide HUD.
 * Each module keeps its own store.
 * ========================================================================== */

export type ModuleId = 'papan' | 'baca' | 'nilai' | 'banding';

export const MODULES: Array<{ id: ModuleId; label: string; no: number; color: string; tint: string; tape: string }> = [
  { id: 'papan', label: 'Papan 100', no: 1, color: '#0284c7', tint: '#e0f2fe', tape: 'rgba(56, 189, 248, 0.7)' },
  { id: 'baca', label: 'Baca & Tulis', no: 2, color: '#ea580c', tint: '#ffedd5', tape: 'rgba(251, 146, 60, 0.72)' },
  { id: 'nilai', label: 'Nilai Tempat', no: 3, color: '#16a34a', tint: '#dcfce7', tape: 'rgba(74, 222, 128, 0.7)' },
  { id: 'banding', label: 'Banding & Urut', no: 4, color: '#7c3aed', tint: '#ede9fe', tape: 'rgba(167, 139, 250, 0.7)' },
];

/** Concrete objects used for counting and place value (Ganti Benda). */
export type BendaId = 'stik' | 'kelereng' | 'kancing' | 'blok';
export const BENDA: Array<{ id: BendaId; label: string; one: string; ten: string }> = [
  { id: 'stik', label: 'Stik Es Krim', one: 'stik', ten: 'ikat' },
  { id: 'kelereng', label: 'Kelereng', one: 'kelereng', ten: 'kantong' },
  { id: 'kancing', label: 'Kancing', one: 'kancing', ten: 'kartu' },
  { id: 'blok', label: 'Blok Dienes', one: 'kubus', ten: 'batang' },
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
  /** read every new number aloud automatically */
  autoSpeak: boolean;
  /** place-value colour coding on cards, blocks and digits */
  colorCode: boolean;
  /** concrete object on the tables (Modul 1 & 3) */
  benda: BendaId;
  /** gentle "batas laboratorium" notice (shown for a moment) */
  notice: { text: string; at: number } | null;
}

const initial: UiState = {
  activeModule: 'papan',
  showHud: true,
  inspectorOpen: true,
  plane: { w: 1280, h: 800, freeW: 926 },
  zoom: 1,
  pan: { x: 0, y: 0 },
  resetNonce: 0,
  autoSpeak: false,
  colorCode: true,
  benda: 'stik',
  notice: null,
};

export const uiStore = createStore<UiState>(initial, 'ratuslab2d_ui_v1', (s) => ({ activeModule: s.activeModule, autoSpeak: s.autoSpeak, colorCode: s.colorCode, benda: s.benda }));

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

/** Friendly bounce message, e.g. when a value would pass 100 (no penalty). */
export function notify(text: string) {
  setUi({ notice: { text, at: Date.now() } });
}

export const LIMIT_TEXT = 'Sudah pas 100! Yuk amati 10 ikat sepuluhnya.';
