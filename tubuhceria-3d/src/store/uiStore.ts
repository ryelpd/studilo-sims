import { createStore } from './createStore';

/* ============================================================================
 * Global UI state: navigation, camera, HUD and the top-right cluster (PRD §4).
 * One ink-blue accent for every control; only the washi tape changes colour
 * per module.
 * ========================================================================== */

export type ModuleId = 'kenali' | 'guna' | 'gerak' | 'poster';
export type AnakId = 'budi' | 'siti';
export const MODULES: Array<{ id: ModuleId; label: string; tape: string; subs: Array<{ id: string; label: string }> }> = [
  { id: 'kenali', label: 'Kenali', tape: '#93b1cc', subs: [{ id: 'kenali', label: 'Kenali' }] },
  { id: 'guna', label: 'Kegunaan', tape: '#dfbf73', subs: [{ id: 'guna', label: 'Kegunaan' }] },
  { id: 'gerak', label: 'Ayo Gerak', tape: '#a3c39a', subs: [{ id: 'gerak', label: 'Ayo Gerak' }] },
  { id: 'poster', label: 'Posterku', tape: '#d9a48f', subs: [{ id: 'tubuh', label: 'Seluruh Tubuh' }, { id: 'wajah', label: 'Wajahku' }] },
];
export const MODULE = Object.fromEntries(MODULES.map((m) => [m.id, m])) as Record<ModuleId, (typeof MODULES)[number]>;

export type Pandang = 'depan' | 'atas' | 'samping';
export interface UiState {
  activeModule: ModuleId;
  /** open sub-lab per module */
  sub: Record<ModuleId, string>;
  /** the child on the stage */
  anak: AnakId;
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
    activeModule: 'kenali',
    sub: { kenali: 'kenali', guna: 'guna', gerak: 'gerak', poster: 'tubuh' },
    anak: 'budi',
    pandang: 'depan',
    pandangNo: 0,
    showHud: true,
    inspectorOpen: true,
    muted: false,
    notice: null,
    mutu: 'tinggi',
  },
  'tubuhceria_ui_v1',
  (s) => ({ activeModule: s.activeModule, sub: s.sub, anak: s.anak, muted: s.muted, mutu: s.mutu }),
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
