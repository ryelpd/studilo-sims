import { createStore } from './createStore';

/* ============================================================================
 * Global UI state: navigation, camera, HUD and the top-right cluster (PRD §4).
 * One ink-blue accent for every control; only the washi tape changes colour
 * per module.
 * ========================================================================== */

export type ModuleId = 'anatomi' | 'faktor' | 'klinik' | 'sehat';
export const MODULES: Array<{ id: ModuleId; label: string; tape: string; subs: Array<{ id: string; label: string }> }> = [
  { id: 'anatomi', label: 'Anatomi & Napas', tape: '#e0a38c', subs: [{ id: 'anatomi', label: 'Anatomi & Napas' }] },
  { id: 'faktor', label: 'Faktor Napas', tape: '#93b1cc', subs: [{ id: 'faktor', label: 'Faktor Napas' }] },
  { id: 'klinik', label: 'Klinik Gangguan', tape: '#dfbf73', subs: [{ id: 'klinik', label: 'Klinik Gangguan' }] },
  { id: 'sehat', label: 'Jaga Kesehatan', tape: '#a3c39a', subs: [{ id: 'sehat', label: 'Jaga Kesehatan' }] },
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
  /** names of the organs in the scene (PRD §4) */
  label: boolean;
  notice: { text: string; at: number } | null;
  mutu: 'tinggi' | 'rendah';
}
export const uiStore = createStore<UiState>(
  {
    activeModule: 'anatomi',
    sub: { anatomi: 'anatomi', faktor: 'faktor', klinik: 'klinik', sehat: 'sehat' },
    pandang: 'depan',
    pandangNo: 0,
    showHud: true,
    inspectorOpen: true,
    muted: false,
    label: true,
    notice: null,
    mutu: 'tinggi',
  },
  'napaslab_ui_v1',
  (s) => ({ activeModule: s.activeModule, sub: s.sub, muted: s.muted, label: s.label, mutu: s.mutu }),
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
