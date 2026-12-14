import { createStore } from './createStore';
import { registerReset } from './uiStore';
import { DifusiParams, NORMAL, PRESETS, PresetId, sanitize } from '../math/difusi';

/* ============================================================================
 * Modul 3 — Lab Difusi & Pertukaran Gas: state.
 * ========================================================================== */

export type DifusiZone = 'alveolus' | 'jaringan' | 'keduanya';

export interface DifusiState extends DifusiParams {
  zone: DifusiZone;
  running: boolean;
  /** simulation speed multiplier */
  speed: number;
  /** show concentration labels & diffusion arrows on the stage */
  labels: boolean;
  /** bumped to restart the particle simulation */
  simNonce: number;
}

const initial: DifusiState = {
  ...NORMAL,
  zone: 'keduanya',
  running: true,
  speed: 1,
  labels: true,
  simNonce: 0,
};

export const difusiStore = createStore<DifusiState>(initial, 'respirolab_difusi_v1', (s) => ({
  luas: s.luas,
  tebal: s.tebal,
  po2: s.po2,
  hb: s.hb,
  aliran: s.aliran,
  zone: s.zone,
  speed: s.speed,
  labels: s.labels,
}));

// repair anything odd that came back from localStorage
difusiStore.set((s) => ({ ...sanitize(s), running: true }));

export const useDifusi = difusiStore.use;
export const getDifusi = difusiStore.get;
export const setDifusi = difusiStore.set;

export const paramsOf = (s: DifusiState): DifusiParams => ({ luas: s.luas, tebal: s.tebal, po2: s.po2, hb: s.hb, aliran: s.aliran });

export function applyPreset(id: PresetId) {
  const p = PRESETS.find((x) => x.id === id);
  if (p) setDifusi({ ...p.params });
}

export function restartSim() {
  setDifusi((s) => ({ simNonce: s.simNonce + 1 }));
}

registerReset('difusi', () => setDifusi((s) => ({ ...initial, simNonce: s.simNonce + 1 })));
