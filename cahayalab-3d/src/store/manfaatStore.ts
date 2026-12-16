import { createStore } from './createStore';
import { registerReset } from './uiStore';

/* ============================================================================
 * Modul 4 — Bengkel Pemanfaatan Cahaya Sehari-hari. Four stations:
 *  1 periskop   two flat mirrors in a cardboard tube (angles 0–90°, 5° steps)
 *  2 spion      convex road mirror vs flat mirror + torch with/without reflector
 *  3 lup        magnifying glass dragged over tiny text / an ant on a leaf
 *  4 matahari   sunlight → solar panel → garden lamp; water plant → O₂ bubbles
 * ========================================================================== */

export type ManfaatStation = 'periskop' | 'spion' | 'lup' | 'matahari';
export type SpionPart = 'spion' | 'senter';

export interface ManfaatState {
  station: ManfaatStation;
  /* 1 — periskop: mirror tilt from horizontal (deg) */
  top: number;
  bottom: number;
  /** big "Jendela Pengintip" window in the room */
  viewOpen: boolean;
  /* 2 — spion & senter */
  part: SpionPart;
  mirror: 'cembung' | 'datar';
  reflector: 'cekung' | 'tanpa';
  torchOn: boolean;
  /** red car currently visible in the road mirror (set by the scene) */
  carSeen: boolean;
  /* 3 — lup: position on the table (m) and height above the paper (cm) */
  lupX: number;
  lupZ: number;
  lupH: number;
  /* 4 — matahari: sunlight 0…1 and the cloud's x position (m) */
  sun: number;
  cloudX: number;
}

export const MANFAAT_INITIAL: ManfaatState = {
  station: 'periskop',
  top: 20,
  bottom: 70,
  viewOpen: false,
  part: 'spion',
  mirror: 'cembung',
  reflector: 'cekung',
  torchOn: true,
  carSeen: false,
  lupX: -0.25,
  lupZ: 0.0,
  lupH: 5,
  sun: 0.8,
  cloudX: 0.35,
};

/** where the magnifier goes for "Lihat Tulisan" / "Lihat Semut" */
export const LUP_SPOTS = { tulisan: [-0.25, 0.0] as const, semut: [0.2, 0.05] as const };

export const manfaatStore = createStore<ManfaatState>(MANFAAT_INITIAL, 'cahayalab3d_manfaat_v1', (s) => {
  // carSeen is live scene state, not a setting
  const { carSeen: _c, ...rest } = s;
  void _c;
  return rest;
});
export const useManfaat = manfaatStore.use;
export const setManfaat = manfaatStore.set;
export const getManfaat = manfaatStore.get;
registerReset('manfaat', () => manfaatStore.set({ ...MANFAAT_INITIAL, station: manfaatStore.get().station, part: manfaatStore.get().part }));
