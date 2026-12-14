import { createStore } from './createStore';
import { registerReset } from './uiStore';
import type { OrganId } from '../data/organs';
import { ORGANS } from '../data/organs';
import type { BreathMode } from '../math/breath';

/* ============================================================================
 * Modul 1 — Anatomi & Mekanisme Pernapasan.
 * ========================================================================== */

export type AnatomiSub = 'organ' | 'mekanisme';

export interface AnatomiState {
  sub: AnatomiSub;
  /** selected organ (1A); null = overview */
  organ: OrganId | null;
  labels: boolean;
  airflow: boolean;
  ribsVisible: boolean;
  /** 1B */
  mode: BreathMode;
  cycle: number;
  playing: boolean;
  /** seconds per breath */
  period: number;
}

const initial: AnatomiState = {
  sub: 'organ',
  organ: null,
  labels: true,
  airflow: true,
  ribsVisible: false,
  mode: 'gabungan',
  cycle: 0.18,
  playing: true,
  period: 5,
};

export const anatomiStore = createStore<AnatomiState>(initial, 'respirolab_anatomi_v1', (s) => ({
  sub: s.sub,
  organ: s.organ,
  labels: s.labels,
  airflow: s.airflow,
  ribsVisible: s.ribsVisible,
  mode: s.mode,
  period: s.period,
}));

export const useAnatomi = anatomiStore.use;
export const setAnatomi = anatomiStore.set;
export const getAnatomi = anatomiStore.get;

export function stepOrgan(dir: 1 | -1) {
  const cur = getAnatomi().organ;
  const i = cur ? ORGANS.findIndex((o) => o.id === cur) : -1;
  const next = i < 0 ? (dir > 0 ? 0 : ORGANS.length - 1) : (i + dir + ORGANS.length) % ORGANS.length;
  setAnatomi({ organ: ORGANS[next].id });
}

registerReset('anatomi', () => anatomiStore.set({ ...initial, sub: getAnatomi().sub }));
