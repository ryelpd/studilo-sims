import { createStore } from './createStore';

/* ============================================================================
 * Global UI state: navigation, camera, HUD and the top-right cluster (PRD §4).
 * One ink-blue accent for every control; only the washi tape changes colour
 * per module.
 * ========================================================================== */

export type ModuleId = 'bersih' | 'piring' | 'gerak' | 'disiplin';
export const MODULES: Array<{ id: ModuleId; label: string; tape: string; subs: Array<{ id: string; label: string }> }> = [
  { id: 'bersih', label: 'Bersih Diri', tape: '#93b1cc', subs: [{ id: 'cuci', label: 'Cuci Tangan' }, { id: 'gigi', label: 'Gosok Gigi' }] },
  { id: 'piring', label: 'Isi Piringku', tape: '#a3c39a', subs: [{ id: 'piring', label: 'Isi Piringku' }] },
  { id: 'gerak', label: 'Gerak & Tidur', tape: '#dfbf73', subs: [{ id: 'gerak', label: 'Gerak Ceria' }, { id: 'tidur', label: 'Tidur Cukup' }, { id: 'sampah', label: 'Lingkungan Bersih' }] },
  { id: 'disiplin', label: 'Disiplinku', tape: '#d9a48f', subs: [{ id: 'disiplin', label: 'Disiplinku' }] },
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
  /** the germ lens of module 1 */
  lensa: boolean;
  notice: { text: string; at: number } | null;
  mutu: 'tinggi' | 'rendah';
}
export const uiStore = createStore<UiState>(
  {
    activeModule: 'bersih',
    sub: { bersih: 'cuci', piring: 'piring', gerak: 'gerak', disiplin: 'disiplin' },
    pandang: 'depan',
    pandangNo: 0,
    showHud: true,
    inspectorOpen: true,
    muted: false,
    lensa: true,
    notice: null,
    mutu: 'tinggi',
  },
  'sehatceria_ui_v1',
  (s) => ({ activeModule: s.activeModule, sub: s.sub, muted: s.muted, mutu: s.mutu }),
);
export const useUi = uiStore.use;
export const setUi = uiStore.set;
export const getUi = uiStore.get;

export const setPandang = (pandang: Pandang) => setUi((s) => ({ pandang, pandangNo: s.pandangNo + 1 }));
export function setModule(id: ModuleId) {
  setUi({ activeModule: id, notice: null });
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
