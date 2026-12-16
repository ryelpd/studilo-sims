import { createStore } from './createStore';
import { registerReset } from './uiStore';
import type { Clarity, MirrorKind } from '../science/optics';

/* ============================================================================
 * Modul 2 — Studio Bayangan & Eksperimen Cermin.
 *  2A Panggung Bayangan: exp 'jarak' (torch + object on a rail), 'matahari'
 *     (school yard, sun arc by hour), 'bahan' (dark / frosted / clear object)
 *  2B Ruang Cermin: flat / convex / concave mirror, toy on a track.
 * ========================================================================== */

export type BayanganSub = 'a' | 'b';
export type ShadowExp = 'jarak' | 'matahari' | 'bahan';
export type PuppetShape = 'wayang' | 'kubus' | 'bola';
export type MirrorToy = 'robot' | 'bebek' | 'kartu';

export interface BayanganState {
  sub: BayanganSub;
  exp: ShadowExp;
  torchOn: boolean;
  /** torch body centre along the rail (m, rig-local) */
  torchX: number;
  /** object centre along the rail (m, rig-local) */
  objX: number;
  shape: PuppetShape;
  material: Clarity;
  /** hour of the day 6 … 18 */
  hour: number;
  mirror: MirrorKind;
  toy: MirrorToy;
  /** toy distance in front of the mirror (m) */
  toyD: number;
}

const initial: BayanganState = {
  sub: 'a',
  exp: 'jarak',
  torchOn: true,
  torchX: -0.6,
  objX: 0.0,
  shape: 'wayang',
  material: 'gelap',
  hour: 7,
  mirror: 'datar',
  toy: 'robot',
  toyD: 0.32,
};

export const bayanganStore = createStore<BayanganState>(initial, 'cahayalab3d_bayangan_v1');
export const useBayangan = bayanganStore.use;
export const setBayangan = bayanganStore.set;
export const getBayangan = bayanganStore.get;
registerReset('bayangan', () => bayanganStore.reset());
