import { createStore } from './createStore';

/* ============================================================================
 * Global UI state: navigation, camera, HUD and the top-right cluster (PRD §4).
 * One ink-blue accent for every control; only the washi tape changes colour
 * per module.
 * ========================================================================== */

export type ModuleId = 'banding' | 'rawat' | 'peta' | 'denah';
export const MODULES: Array<{ id: ModuleId; label: string; tape: string; subs: Array<{ id: string; label: string }> }> = [
  { id: 'banding', label: 'Sehat vs Kotor', tape: '#a3c39a', subs: [{ id: 'banding', label: 'Sehat vs Kotor' }] },
  { id: 'rawat', label: 'Rawat Rumah', tape: '#dfbf73', subs: [{ id: 'ruang', label: 'Ruang Keluarga' }, { id: 'halaman', label: 'Halaman Rumah' }] },
  { id: 'peta', label: 'Peta Sekitar', tape: '#93b1cc', subs: [{ id: 'peta', label: 'Peta Sekitar' }] },
  { id: 'denah', label: 'Gambar Denah', tape: '#d9a48f', subs: [{ id: 'denah', label: 'Gambar Denah' }] },
];
export const MODULE = Object.fromEntries(MODULES.map((m) => [m.id, m])) as Record<ModuleId, (typeof MODULES)[number]>;

export type Pandang = 'depan' | 'atas' | 'samping';
export interface UiState {
  activeModule: ModuleId;
  /** open sub-lab per module */
  sub: Record<ModuleId, string>;
  pandang: Pandang;
  /** changes whenever the camera must fly to its preset again */
  pandangNo: number;
  showHud: boolean;
  inspectorOpen: boolean;
  muted: boolean;
  notice: { text: string; at: number } | null;
  mutu: 'tinggi' | 'rendah';
}
export const uiStore = createStore<UiState>(
  {
    activeModule: 'banding',
    sub: { banding: 'banding', rawat: 'ruang', peta: 'peta', denah: 'denah' },
    pandang: 'depan',
    pandangNo: 0,
    showHud: true,
    inspectorOpen: true,
    muted: false,
    notice: null,
    mutu: 'tinggi',
  },
  'rumahceria_ui_v1',
  (s) => ({ activeModule: s.activeModule, sub: s.sub, muted: s.muted, mutu: s.mutu }),
);
export const useUi = uiStore.use;
export const setUi = uiStore.set;
export const getUi = uiStore.get;

export const setPandang = (pandang: Pandang) => setUi((s) => ({ pandang, pandangNo: s.pandangNo + 1 }));
export function setModule(id: ModuleId) {
  setUi((s) => ({ activeModule: id, notice: null, inspectorOpen: window.innerWidth > 1100 && s.inspectorOpen }));
  setPandang('depan');
}
export function setSub(id: string) {
  setUi((s) => ({ sub: { ...s.sub, [s.activeModule]: id }, notice: null }));
  setPandang('depan');
}
/** Friendly message (no penalty). */
export function notify(text: string) {
  setUi({ notice: { text, at: Date.now() } });
}
