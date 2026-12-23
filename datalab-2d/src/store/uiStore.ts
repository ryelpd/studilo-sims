import { createStore } from './createStore';

/* ============================================================================
 * Global UI state: navigation, camera, HUD and the top-right cluster (PRD §4).
 * One ink-blue accent for every control; only the washi tape changes colour
 * per module.
 * ========================================================================== */

export type ModuleId = 'tabel' | 'gambar' | 'batang' | 'analisis';
export const MODULES: Array<{ id: ModuleId; label: string; tape: string; subs: Array<{ id: string; label: string }> }> = [
  { id: 'tabel', label: 'Tabel', tape: '#dfbf73', subs: [{ id: 'pilah', label: 'Pilah Data' }, { id: 'frekuensi', label: 'Tabel Frekuensi' }] },
  { id: 'gambar', label: 'Diagram Gambar', tape: '#97b4a0', subs: [{ id: 'susun', label: 'Susun dari Tabel' }, { id: 'hubung', label: 'Terhubung' }] },
  { id: 'batang', label: 'Diagram Batang', tape: '#93b1cc', subs: [{ id: 'susun', label: 'Susun dari Tabel' }, { id: 'hubung', label: 'Terhubung' }] },
  { id: 'analisis', label: 'Analisis & Survei', tape: '#d89a86', subs: [{ id: 'lensa', label: 'Lensa Analisis' }, { id: 'survei', label: 'Survei Kelas' }] },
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
  showHud: boolean;
  inspectorOpen: boolean;
  muted: boolean;
  notice: { text: string; at: number } | null;
  mutu: 'tinggi' | 'rendah';
}
export const uiStore = createStore<UiState>(
  {
    activeModule: 'tabel',
    sub: { tabel: 'pilah', gambar: 'susun', batang: 'susun', analisis: 'lensa' },
    pandang: 'iso',
    pandangNo: 0,
    showHud: true,
    inspectorOpen: true,
    muted: false,
    notice: null,
    mutu: 'tinggi',
  },
  'datalab2d_ui_v1',
  (s) => ({ activeModule: s.activeModule, sub: s.sub, muted: s.muted, mutu: s.mutu }),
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
