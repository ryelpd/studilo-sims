import { createStore } from './createStore';
import { registerReset } from './uiStore';
import { PROFILE, type GroupId, type OrganId, type ProfileId } from '../science/dampak';

/* Modul 3 — Dampak Penggunaan: state (persisted except the play flag). */

export type DampakView = 'pemindai' | 'komparator';
export type HarianId = 'nikotin' | 'alkohol' | 'inhalansia';

export interface DampakState {
  view: DampakView;
  group: GroupId;
  harian: HarianId;
  /** exposure slider 0 (Jangka Pendek) … 1 (Jangka Panjang) */
  t: number;
  /** selected organ in the body scanner */
  organ: OrganId | null;
  /** comparator week cursor 0…12 */
  week: number;
  playing: boolean;
}

const initial: DampakState = {
  view: 'pemindai',
  group: 'harian',
  harian: 'nikotin',
  t: 0,
  organ: null,
  week: 6,
  playing: false,
};

export const dampakStore = createStore<DampakState>(initial, 'neurosafe2d_dampak_v1', ({ playing: _p, ...rest }) => rest);
export const useDampak = dampakStore.use;
export const setDampak = dampakStore.set;
export const getDampak = dampakStore.get;

/** The active substance profile. */
export const profileOf = (s: Pick<DampakState, 'group' | 'harian'>): ProfileId => (s.group === 'narkotika' ? 'narkotika' : s.harian);
export const useProfile = () => useDampak(profileOf);
export const profileColor = (p: ProfileId) => PROFILE[p].color;

registerReset('dampak', () => dampakStore.reset());
