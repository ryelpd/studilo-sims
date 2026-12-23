import { createStore } from './createStore';

/* ============================================================================
 * Global UI state: navigation, camera, HUD and the top-right cluster (PRD §4).
 * One ink-blue accent for every control; only the washi tape changes colour
 * per module.
 * ========================================================================== */

export type ModuleId = 'susun' | 'tampak' | 'peta' | 'kota';
export const MODULES: Array<{ id: ModuleId; label: string; tape: string; subs: Array<{ id: string; label: string }> }> = [
  { id: 'susun', label: 'Konstruksi & Urai', tape: '#93b1cc', subs: [{ id: 'susun', label: 'Konstruksi & Urai' }] },
  { id: 'tampak', label: 'Depan-Atas-Samping', tape: '#e0958c', subs: [{ id: 'tampak', label: 'Depan-Atas-Samping' }] },
  { id: 'peta', label: 'Peta Berpetak', tape: '#a3c39a', subs: [{ id: 'peta', label: 'Peta Berpetak' }] },
  { id: 'kota', label: 'Kota Mini', tape: '#dfbf73', subs: [{ id: 'kota', label: 'Kota Mini' }] },
];
export const MODULE = Object.fromEntries(MODULES.map((m) => [m.id, m])) as Record<ModuleId, (typeof MODULES)[number]>;

/** `samping` = from the right; `bebas` = turned by hand */
export type Pandang = 'iso' | 'depan' | 'atas' | 'samping' | 'kiri' | 'bebas';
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
  /** see-through outer cubes */
  xray: boolean;
  notice: { text: string; at: number } | null;
  mutu: 'tinggi' | 'rendah';
}
export const uiStore = createStore<UiState>(
  {
    activeModule: 'susun',
    sub: { susun: 'susun', tampak: 'tampak', peta: 'peta', kota: 'kota' },
    pandang: 'iso',
    pandangNo: 0,
    showHud: true,
    inspectorOpen: true,
    muted: false,
    xray: false,
    notice: null,
    mutu: 'tinggi',
  },
  'kubuslab_ui_v1',
  (s) => ({ activeModule: s.activeModule, sub: s.sub, muted: s.muted, mutu: s.mutu }),
);
export const useUi = uiStore.use;
export const setUi = uiStore.set;
export const getUi = uiStore.get;

export const setPandang = (pandang: Pandang) => setUi((s) => ({ pandang, pandangNo: s.pandangNo + 1 }));
export function setModule(id: ModuleId) {
  setUi((s) => ({ activeModule: id, notice: null, xray: false, inspectorOpen: window.innerWidth > 1100 && s.inspectorOpen }));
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
