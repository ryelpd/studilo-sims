import { createStore } from './createStore';

/* ============================================================================
 * Global UI state: navigation, camera, HUD and the top-right cluster (PRD §4).
 * One ink-blue accent for every control; only the washi tape changes colour
 * per module.
 * ========================================================================== */

export type ModuleId = 'galeri' | 'ciri' | 'susun' | 'urai';
export const MODULES: Array<{ id: ModuleId; label: string; tape: string; subs: Array<{ id: string; label: string }> }> = [
  { id: 'galeri', label: 'Identifikasi', tape: '#dfbf73', subs: [{ id: 'galeri', label: 'Galeri Bangun' }, { id: 'pilah', label: 'Papan Pilah' }] },
  { id: 'ciri', label: 'Ciri & Sifat', tape: '#97b4a0', subs: [{ id: 'inspektor', label: 'Inspektor Ciri' }, { id: 'geoboard', label: 'Tarik Titik' }] },
  { id: 'susun', label: 'Susun Multi-Cara', tape: '#93b1cc', subs: [{ id: 'poligon', label: 'Poligon' }, { id: 'tangram', label: 'Tangram' }] },
  { id: 'urai', label: 'Urai Multi-Cara', tape: '#d89a86', subs: [{ id: 'tunggal', label: 'Satu Bangun' }, { id: 'gabungan', label: 'Bangun Gabungan' }] },
];
export const MODULE = Object.fromEntries(MODULES.map((m) => [m.id, m])) as Record<ModuleId, (typeof MODULES)[number]>;

export type Pandang = 'iso' | 'atas';
export interface UiState {
  activeModule: ModuleId;
  /** open sub-lab per module */
  sub: Record<ModuleId, string>;
  pandang: Pandang;
  /** changes whenever the camera must fly to its preset again */
  pandangNo: number;
  /** dots on the work sheets */
  grid: boolean;
  showHud: boolean;
  inspectorOpen: boolean;
  muted: boolean;
  notice: { text: string; at: number } | null;
  mutu: 'tinggi' | 'rendah';
}
export const uiStore = createStore<UiState>(
  {
    activeModule: 'galeri',
    sub: { galeri: 'galeri', ciri: 'inspektor', susun: 'poligon', urai: 'tunggal' },
    pandang: 'iso',
    pandangNo: 0,
    grid: true,
    showHud: true,
    inspectorOpen: true,
    muted: false,
    notice: null,
    mutu: 'tinggi',
  },
  'geometrilab_ui_v1',
  (s) => ({ activeModule: s.activeModule, sub: s.sub, muted: s.muted, grid: s.grid, mutu: s.mutu }),
);
export const useUi = uiStore.use;
export const setUi = uiStore.set;
export const getUi = uiStore.get;

export const setPandang = (pandang: Pandang) => setUi((s) => ({ pandang, pandangNo: s.pandangNo + 1 }));
export function setModule(id: ModuleId) {
  setUi({ activeModule: id });
  setPandang('iso');
}
export function setSub(id: string) {
  setUi((s) => ({ sub: { ...s.sub, [s.activeModule]: id } }));
  setPandang('iso');
}
/** Friendly message (no penalty). */
export function notify(text: string) {
  setUi({ notice: { text, at: Date.now() } });
}
