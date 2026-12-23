import { createStore } from './createStore';

/* ============================================================================
 * Global UI state: navigation, camera, HUD and the top-right cluster (PRD §4).
 * One ink-blue accent for every control; only the washi tape changes colour
 * per module.
 * ========================================================================== */

export type ModuleId = 'hayati' | 'atlas' | 'sda' | 'ekonomi';
export const MODULES: Array<{ id: ModuleId; label: string; tape: string; subs: Array<{ id: string; label: string }> }> = [
  { id: 'hayati', label: 'Tingkat Hayati', tape: '#97b4a0', subs: [{ id: 'gen', label: 'Gen' }, { id: 'jenis', label: 'Jenis' }, { id: 'ekosistem', label: 'Ekosistem' }] },
  { id: 'atlas', label: 'Atlas Hayati', tape: '#93b1cc', subs: [{ id: 'atlas', label: 'Peta Flora & Fauna' }] },
  { id: 'sda', label: 'Lab SDA', tape: '#dfbf73', subs: [{ id: 'peta', label: 'Peta SDA' }, { id: 'pilah', label: 'Meja Pilah' }] },
  { id: 'ekonomi', label: 'Usaha & Ekonomi', tape: '#d9a48f', subs: [{ id: 'bentang', label: 'Bentang Alam' }, { id: 'rantai', label: 'Rantai Ekonomi' }, { id: 'laporan', label: 'Laporanku' }] },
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
  /** Wallace and Weber lines on the atlas */
  garis: boolean;
  showHud: boolean;
  inspectorOpen: boolean;
  muted: boolean;
  notice: { text: string; at: number } | null;
  mutu: 'tinggi' | 'rendah';
}
export const uiStore = createStore<UiState>(
  {
    activeModule: 'hayati',
    sub: { hayati: 'gen', atlas: 'atlas', sda: 'peta', ekonomi: 'bentang' },
    garis: true,
    pandang: 'iso',
    pandangNo: 0,
    showHud: true,
    inspectorOpen: true,
    muted: false,
    notice: null,
    mutu: 'tinggi',
  },
  'nusantaralab3d_ui_v1',
  (s) => ({ activeModule: s.activeModule, sub: s.sub, garis: s.garis, muted: s.muted, mutu: s.mutu }),
);
export const useUi = uiStore.use;
export const setUi = uiStore.set;
export const getUi = uiStore.get;

export const setPandang = (pandang: Pandang) => setUi((s) => ({ pandang, pandangNo: s.pandangNo + 1 }));
export function setModule(id: ModuleId) {
  setUi({ activeModule: id, notice: null });
  setPandang('iso');
}
export function setSub(id: string) {
  setUi((s) => ({ sub: { ...s.sub, [s.activeModule]: id }, notice: null }));
  setPandang('iso');
}
/** Friendly message (no penalty). */
export function notify(text: string) {
  setUi({ notice: { text, at: Date.now() } });
}
