import { createStore } from './createStore';
import { registerReset } from './uiStore';
import type { SolidId } from '../math/solids';
import { PAIRS, type ItemId, type Outcome, type RampAngle, type StackResult } from '../math/banding';

/* ============================================================================
 * Modul 2 state: 2A Meja Banding (pair, view) and 2B Papan Uji (board slots,
 * angle, release, results, tower).
 * ========================================================================== */

export type BandingLab = 'meja' | 'gelinding';
export type BandingView = 'miring' | 'samping' | 'atas';
export type UjiZone = 'papan' | 'tumpuk';

export interface RampResult {
  id: SolidId;
  angle: RampAngle;
  outcome: Outcome;
}

export interface TowerPiece {
  id: SolidId;
  /** Date.now() when it was put down (drives the drop animation) */
  at: number;
  /** small yaw for a hand-built look */
  yaw: number;
}

export interface FallenPiece {
  id: SolidId;
  at: number;
  /** height it fell from */
  from: number;
  /** resting slot on the table */
  slot: number;
  result: StackResult;
}

export interface BandingState {
  lab: BandingLab;
  left: ItemId;
  right: ItemId;
  view: BandingView;
  spin: boolean;
  /** bumps to put both stages back to the start pose */
  poseNonce: number;
  zone: UjiZone;
  angle: RampAngle;
  /** three lanes at the top of the board */
  slots: Array<SolidId | null>;
  /** Date.now() of Lepaskan! (null: waiting at the top) */
  releasedAt: number | null;
  /** results of the latest release (shown as cards) */
  results: RampResult[];
  /** every distinct result seen (inspector list) */
  log: RampResult[];
  tower: TowerPiece[];
  fallen: FallenPiece[];
  /** last stacking try */
  lastStack: { id: SolidId; result: StackResult; at: number } | null;
  stackLog: Array<{ id: SolidId; result: StackResult }>;
}

const initial: BandingState = {
  lab: 'meja',
  left: PAIRS[0].left,
  right: PAIRS[0].right,
  view: 'miring',
  spin: false,
  poseNonce: 0,
  zone: 'papan',
  angle: 'curam',
  slots: ['bola', null, 'kubus'],
  releasedAt: null,
  results: [],
  log: [],
  tower: [],
  fallen: [],
  lastStack: null,
  stackLog: [],
};

export const bandingStore = createStore<BandingState>(initial, 'bentuklab_banding_v1', (s) => ({
  lab: s.lab,
  left: s.left,
  right: s.right,
  view: s.view,
  zone: s.zone,
  angle: s.angle,
  slots: s.slots,
  log: s.log,
  stackLog: s.stackLog,
}));

export const useBanding = bandingStore.use;
export const setBanding = bandingStore.set;
export const getBanding = bandingStore.get;

registerReset('banding', () => {
  const s = getBanding();
  setBanding({ ...initial, lab: s.lab, zone: s.zone, poseNonce: s.poseNonce + 1 });
});
