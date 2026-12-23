import { createStore } from './createStore';

/* ============================================================================
 * Global UI state: navigation, camera, HUD and the top-right cluster (PRD §4).
 * One ink-blue accent for every control; only the washi tape changes colour
 * per module.
 * ========================================================================== */

export type ModuleId = 'berat' | 'ukur' | 'jam' | 'lama';
export const MODULES: Array<{ id: ModuleId; label: string; tape: string; subs: Array<{ id: string; label: string }> }> = [
  { id: 'berat', label: 'Banding Berat', tape: '#93b1cc', subs: [{ id: 'timbang', label: 'Timbang' }, { id: 'urutberat', label: 'Urutkan 3 Benda' }] },
  { id: 'ukur', label: 'Ukur Berat', tape: '#dfbf73', subs: [{ id: 'ukur', label: 'Ukur Berat' }] },
  { id: 'jam', label: 'Baca Jam', tape: '#97b4a0', subs: [{ id: 'putar', label: 'Putar Jarum' }, { id: 'tulis', label: 'Tulis Waktu' }] },
  { id: 'lama', label: 'Lama Kegiatan', tape: '#d9a48f', subs: [{ id: 'banding', label: 'Bandingkan' }, { id: 'urutlama', label: 'Urutkan 3 Kegiatan' }] },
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
    activeModule: 'berat',
    sub: { berat: 'timbang', ukur: 'ukur', jam: 'putar', lama: 'banding' },
    pandang: 'depan',
    pandangNo: 0,
    showHud: true,
    inspectorOpen: true,
    muted: false,
    notice: null,
    mutu: 'tinggi',
  },
  'timbangjam_ui_v1',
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
