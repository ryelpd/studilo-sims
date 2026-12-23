import { createStore } from './createStore';

/* ============================================================================
 * Global UI state: navigation, camera, HUD and the top-right cluster (PRD §4).
 * One ink-blue accent for every control; only the washi tape changes colour
 * per module.
 * ========================================================================== */

export type ModuleId = 'sumber' | 'ubah' | 'coba' | 'foto';
export const MODULES: Array<{ id: ModuleId; label: string; tape: string; subs: Array<{ id: string; label: string }> }> = [
  { id: 'sumber', label: 'Sumber Energi', tape: '#dfbf73', subs: [{ id: 'peta', label: 'Rumah & Taman' }, { id: 'rak', label: 'Rak Kelompok' }] },
  { id: 'ubah', label: 'Perubahan Energi', tape: '#93b1cc', subs: [{ id: 'mesin', label: 'Mesin Energi' }, { id: 'rantai', label: 'Susun Rantai' }] },
  { id: 'coba', label: 'Percobaan', tape: '#d89a86', subs: [{ id: 'spiral', label: 'Spiral' }, { id: 'karet', label: 'Karet' }, { id: 'baterai', label: 'Baterai' }, { id: 'angin', label: 'Kincir & Mobil' }] },
  { id: 'foto', label: 'Fotosintesis', tape: '#97b4a0', subs: [{ id: 'lab', label: 'Eksperimen' }, { id: 'kartu', label: 'Kartu Presentasi' }] },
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
  /** show the coloured energy particles */
  partikel: boolean;
  muted: boolean;
  notice: { text: string; at: number } | null;
  mutu: 'tinggi' | 'rendah';
}
export const uiStore = createStore<UiState>(
  {
    activeModule: 'sumber',
    sub: { sumber: 'peta', ubah: 'mesin', coba: 'spiral', foto: 'lab' },
    pandang: 'iso',
    pandangNo: 0,
    showHud: true,
    inspectorOpen: true,
    partikel: true,
    muted: false,
    notice: null,
    mutu: 'tinggi',
  },
  'energilab3d_ui_v1',
  (s) => ({ activeModule: s.activeModule, sub: s.sub, muted: s.muted, mutu: s.mutu, partikel: s.partikel }),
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
