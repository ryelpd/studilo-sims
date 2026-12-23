import { createStore } from './createStore';

/* ============================================================================
 * Global UI state: navigation, camera, HUD and the top-right cluster (PRD §4).
 * One ink-blue accent for every control; only the washi tape changes colour
 * per module.
 * ========================================================================== */

export type ModuleId = 'identitas' | 'kartu' | 'rumah' | 'cerita';
export const MODULES: Array<{ id: ModuleId; label: string; tape: string; subs: Array<{ id: string; label: string }> }> = [
  { id: 'identitas', label: 'Identitas', tape: '#93b1cc', subs: [{ id: 'identitas', label: 'Identitas' }] },
  { id: 'kartu', label: 'Kartuku', tape: '#a3c39a', subs: [{ id: 'kartu', label: 'Kartuku' }] },
  { id: 'rumah', label: 'Rumah Sayang', tape: '#d9a48f', subs: [{ id: 'rumah', label: 'Rumah Sayang' }] },
  { id: 'cerita', label: 'Ceritaku', tape: '#dfbf73', subs: [{ id: 'cerita', label: 'Ceritaku' }] },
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
    activeModule: 'identitas',
    sub: { identitas: 'identitas', kartu: 'kartu', rumah: 'rumah', cerita: 'cerita' },
    pandang: 'depan',
    pandangNo: 0,
    showHud: true,
    inspectorOpen: true,
    muted: false,
    notice: null,
    mutu: 'tinggi',
  },
  'keluargaceria_ui_v1',
  (s) => ({ activeModule: s.activeModule, sub: s.sub, muted: s.muted, mutu: s.mutu }),
);
export const useUi = uiStore.use;
export const setUi = uiStore.set;
export const getUi = uiStore.get;

export const setPandang = (pandang: Pandang) => setUi((s) => ({ pandang, pandangNo: s.pandangNo + 1 }));
export function setModule(id: ModuleId) {
  // the boxes to write in are in the notebook
  setUi((s) => ({ activeModule: id, notice: null, inspectorOpen: window.innerWidth <= 1100 ? id === 'kartu' : s.inspectorOpen }));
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
