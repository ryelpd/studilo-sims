import { createStore } from './createStore';
import { CYCLE_STAGES, CycleStageId, stageFromPhase } from '../science/hydrology';

export interface CycleState {
  sunPct: number; // 15..100
  windPct: number; // 10..100
  playing: boolean;
  phase: number; // 0..1 continuous loop
  activeStage: CycleStageId;
  trackDroplet: boolean;
}

const initial: CycleState = {
  sunPct: 75,
  windPct: 55,
  playing: true,
  phase: 0.08,
  activeStage: 'evaporasi',
  trackDroplet: false,
};

export const cycleStore = createStore<CycleState>(initial);
export const useCycle = cycleStore.use;

export function jumpToStage(stageId: CycleStageId) {
  const info = CYCLE_STAGES.find((s) => s.id === stageId);
  if (!info) return;
  const mid = (info.phaseRange[0] + info.phaseRange[1]) * 0.5;
  cycleStore.set({ phase: mid, activeStage: stageId });
}

export function stepCycleStage(dir: 1 | -1) {
  const cur = cycleStore.get().activeStage;
  const idx = CYCLE_STAGES.findIndex((s) => s.id === cur);
  const next = CYCLE_STAGES[(idx + dir + CYCLE_STAGES.length) % CYCLE_STAGES.length];
  jumpToStage(next.id);
}

export function advanceCyclePhase(dt: number) {
  const s = cycleStore.get();
  if (!s.playing) return;
  const speed = 0.045 + (s.sunPct / 100) * 0.03 + (s.windPct / 100) * 0.02;
  const phase = (s.phase + dt * speed) % 1;
  const activeStage = stageFromPhase(phase);
  cycleStore.set({ phase, activeStage });
}
