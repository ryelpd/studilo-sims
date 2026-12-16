import { createStore } from './createStore';
import { registerReset } from './uiStore';
import type { FilterId, ObjectId } from '../science/optics';

/* ============================================================================
 * Modul 3 — Lab Prisma Pelangi & Rahasia Warna Benda.
 *  sub 'urai'  (3A Penguraian Cahaya): act 'prisma' | 'pelangi' | 'newton'
 *  sub 'benda' (3B Mengapa Benda Tampak Berwarna?)
 * ========================================================================== */

export type WarnaSub = 'urai' | 'benda';
export type WarnaAct = 'prisma' | 'pelangi' | 'newton';

export interface WarnaState {
  sub: WarnaSub;
  act: WarnaAct;
  /* prisma */
  prismTorch: boolean;
  /** −40…+40°, 0 = clean spectrum */
  prismAngle: number;
  /* pelangi alami */
  rain: boolean;
  sun: boolean;
  /** show the magnified raindrop model */
  dropModel: boolean;
  /* cakram newton */
  spin: boolean;
  /** rotations per second, 0…NEWTON_MAX_RPS */
  speed: number;
  /* 3B warna benda */
  lampOn: boolean;
  filter: FilterId;
  focus: ObjectId;
}

const initial: WarnaState = {
  sub: 'urai',
  act: 'prisma',
  prismTorch: true,
  prismAngle: 0,
  rain: true,
  sun: true,
  dropModel: true,
  spin: false,
  speed: 1,
  lampOn: true,
  filter: 'putih',
  focus: 'apel',
};

export const warnaStore = createStore<WarnaState>(initial, 'cahayalab3d_warna_v1');
export const useWarna = warnaStore.use;
export const setWarna = warnaStore.set;
export const getWarna = warnaStore.get;
registerReset('warna', () => {
  const { sub, act } = warnaStore.get();
  warnaStore.set({ ...initial, sub, act });
});
