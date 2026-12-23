import { createStore } from './createStore';

/* ============================================================================
 * Global UI state: navigation, camera, HUD and the top-right cluster (PRD §4).
 * One ink-blue accent for every control; only the washi tape changes colour
 * per module.
 * ========================================================================== */

export type ModuleId = 'bentuk' | 'pengaruh' | 'gesma' | 'laporan';
export const MODULES: Array<{ id: ModuleId; label: string; tape: string; subs: Array<{ id: string; label: string }> }> = [
  { id: 'bentuk', label: '5 Bentuk Gaya', tape: '#93b1cc', subs: [{ id: 'otot', label: 'Otot' }, { id: 'gesek', label: 'Gesek' }, { id: 'magnet', label: 'Magnet' }, { id: 'gravitasi', label: 'Gravitasi' }, { id: 'pegas', label: 'Pegas' }] },
  { id: 'pengaruh', label: 'Pengaruh Gaya', tape: '#dfbf73', subs: [{ id: 'gerak', label: 'Mulai Bergerak' }, { id: 'henti', label: 'Berhenti' }, { id: 'arah', label: 'Berbelok' }, { id: 'ubah', label: 'Berubah Bentuk' }] },
  { id: 'gesma', label: 'Gesek & Magnet', tape: '#d89a86', subs: [{ id: 'lintasan', label: 'Lintasan' }, { id: 'rem', label: 'Ban & Rem' }, { id: 'uji', label: 'Uji Magnet' }, { id: 'kutub', label: 'Dua Kutub' }, { id: 'harian', label: 'Sehari-hari' }] },
  { id: 'laporan', label: 'Laporan', tape: '#97b4a0', subs: [{ id: 'tulis', label: 'Laporanku' }, { id: 'pilah', label: 'Manfaat & Kerugian' }] },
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
  /** show the force arrows */
  panah: boolean;
  /** full-screen presentation of the reports */
  presentasi: boolean;
  muted: boolean;
  notice: { text: string; at: number } | null;
  mutu: 'tinggi' | 'rendah';
}
export const uiStore = createStore<UiState>(
  {
    activeModule: 'bentuk',
    sub: { bentuk: 'otot', pengaruh: 'gerak', gesma: 'lintasan', laporan: 'tulis' },
    pandang: 'iso',
    pandangNo: 0,
    showHud: true,
    inspectorOpen: true,
    panah: true,
    presentasi: false,
    muted: false,
    notice: null,
    mutu: 'tinggi',
  },
  'gayalab3d_ui_v1',
  (s) => ({ activeModule: s.activeModule, sub: s.sub, muted: s.muted, mutu: s.mutu, panah: s.panah }),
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
