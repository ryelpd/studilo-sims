import { createStore } from './createStore';

/* ============================================================================
 * Global UI state: navigation, camera, HUD and the top-right cluster (PRD §4).
 * One ink-blue accent for every control; only the washi tape changes colour
 * per module.
 * ========================================================================== */

export type ModuleId = 'indra' | 'benda' | 'peristiwa' | 'kartu';
export const MODULES: Array<{ id: ModuleId; label: string; tape: string; subs: Array<{ id: string; label: string }> }> = [
  { id: 'indra', label: '5 Indra', tape: '#93b1cc', subs: [{ id: 'indra', label: '5 Indra' }] },
  { id: 'benda', label: 'Uji Benda', tape: '#dfbf73', subs: [{ id: 'benda', label: 'Uji Benda' }] },
  { id: 'peristiwa', label: 'Peristiwa', tape: '#a3c39a', subs: [{ id: 'hujan', label: 'Hujan Turun' }, { id: 'dapur', label: 'Ibu Memasak' }, { id: 'taman', label: 'Pagi di Taman' }] },
  { id: 'kartu', label: 'Kartuku', tape: '#d9a48f', subs: [{ id: 'kartu', label: 'Kartuku' }] },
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
    activeModule: 'indra',
    sub: { indra: 'indra', benda: 'benda', peristiwa: 'hujan', kartu: 'kartu' },
    pandang: 'depan',
    pandangNo: 0,
    showHud: true,
    inspectorOpen: true,
    muted: false,
    notice: null,
    mutu: 'tinggi',
  },
  'indraceria_ui_v1',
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
