import { createStore } from './createStore';

/* ============================================================================
 * Global UI state: navigation, camera, HUD and the top-right cluster (PRD §4).
 * One ink-blue accent for every control; only the washi tape changes colour
 * per module.
 * ========================================================================== */

export type ModuleId = 'ubin' | 'petak' | 'tuang' | 'ukur';
export const MODULES: Array<{ id: ModuleId; label: string; tape: string; subs: Array<{ id: string; label: string }> }> = [
  { id: 'ubin', label: 'Luas Tak Baku', tape: '#dfbf73', subs: [{ id: 'ukur', label: 'Tutup Permukaan' }, { id: 'banding', label: 'Banding 2 Satuan' }] },
  { id: 'petak', label: 'Luas cm²', tape: '#97b4a0', subs: [{ id: 'datar', label: 'Bangun Datar' }, { id: 'alam', label: 'Tak Beraturan' }, { id: 'besar', label: 'Benda Besar (m²)' }] },
  { id: 'tuang', label: 'Volume Tak Baku', tape: '#d89a86', subs: [{ id: 'takar', label: 'Tuang Air' }, { id: 'kubus', label: 'Kubus Satuan' }] },
  { id: 'ukur', label: 'Volume mL & L', tape: '#93b1cc', subs: [{ id: 'gelas', label: 'Gelas Ukur' }, { id: 'bentuk', label: 'Tukar Wadah' }] },
];
export const MODULE = Object.fromEntries(MODULES.map((m) => [m.id, m])) as Record<ModuleId, (typeof MODULES)[number]>;

export type Pandang = 'iso' | 'depan' | 'atas' | 'skala';
export interface UiState {
  activeModule: ModuleId;
  /** open sub-lab per module */
  sub: Record<ModuleId, string>;
  pandang: Pandang;
  /** changes whenever the camera must fly to its preset again */
  pandangNo: number;
  estimasi: boolean;
  showHud: boolean;
  inspectorOpen: boolean;
  muted: boolean;
  notice: { text: string; at: number } | null;
  mutu: 'tinggi' | 'rendah';
}
export const uiStore = createStore<UiState>(
  {
    activeModule: 'ubin',
    sub: { ubin: 'ukur', petak: 'datar', tuang: 'takar', ukur: 'gelas' },
    pandang: 'iso',
    pandangNo: 0,
    estimasi: true,
    showHud: true,
    inspectorOpen: true,
    muted: false,
    notice: null,
    mutu: 'tinggi',
  },
  'luasvollab_ui_v1',
  (s) => ({ activeModule: s.activeModule, sub: s.sub, muted: s.muted, estimasi: s.estimasi, mutu: s.mutu }),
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
