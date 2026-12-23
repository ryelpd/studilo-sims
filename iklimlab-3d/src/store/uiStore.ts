import { createStore } from './createStore';

/* ============================================================================
 * Global UI state: navigation, camera, HUD and the top-right cluster (PRD §4).
 * One ink-blue accent for every control; only the washi tape changes colour
 * per module.
 * ========================================================================== */

export type ModuleId = 'iklim' | 'kaca' | 'co2' | 'kota';
export const MODULES: Array<{ id: ModuleId; label: string; tape: string; subs: Array<{ id: string; label: string }> }> = [
  { id: 'iklim', label: 'Zona Iklim', tape: '#93b1cc', subs: [{ id: 'zona', label: 'Peta Zona Iklim' }, { id: 'dampak', label: 'Dampak Suhu Bumi' }] },
  { id: 'kaca', label: 'Rumah Kaca', tape: '#dfbf73', subs: [{ id: 'toples', label: 'Dua Toples' }, { id: 'faktor', label: 'Papan Faktor' }] },
  { id: 'co2', label: 'Detektor CO₂', tape: '#b3a3cf', subs: [{ id: 'lensa', label: 'Lensa CO₂' }, { id: 'imbang', label: 'Keseimbangan Udara' }] },
  { id: 'kota', label: 'Pencemaran Karbon', tape: '#97b4a0', subs: [{ id: 'diorama', label: 'Kota & Desa' }, { id: 'laporan', label: 'Laporanku' }] },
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
    activeModule: 'iklim',
    sub: { iklim: 'zona', kaca: 'toples', co2: 'lensa', kota: 'diorama' },
    pandang: 'iso',
    pandangNo: 0,
    showHud: true,
    inspectorOpen: true,
    muted: false,
    notice: null,
    mutu: 'tinggi',
  },
  'iklimlab3d_ui_v1',
  (s) => ({ activeModule: s.activeModule, sub: s.sub, muted: s.muted, mutu: s.mutu }),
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
