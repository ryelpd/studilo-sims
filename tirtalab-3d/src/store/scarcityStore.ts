import { createStore } from './createStore';
import { ConsumptionMode } from '../science/hydrology';

export type ScarcitySubLab = '3a' | '3b';

export interface ScarcityState {
  subLab: ScarcitySubLab;
  portionStep: number; // 0..3
  mode: ConsumptionMode;
  monthFloat: number; // 0..11.99
  playing: boolean;
}

const initial: ScarcityState = {
  subLab: '3a',
  portionStep: 0,
  mode: 'boros',
  monthFloat: 0,
  playing: false,
};

export const scarcityStore = createStore<ScarcityState>(initial);
export const useScarcity = scarcityStore.use;

export function advanceDroughtMonth(dt: number) {
  const s = scarcityStore.get();
  if (!s.playing || s.subLab !== '3b') return;
  const next = s.monthFloat + dt * 0.9;
  if (next >= 11.95) {
    scarcityStore.set({ monthFloat: 11, playing: false });
  } else {
    scarcityStore.set({ monthFloat: next });
  }
}
