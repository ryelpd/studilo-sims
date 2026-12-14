import { createStore } from './createStore';
import { registerReset, resetView } from './uiStore';
import type { DisorderId } from '../data/gangguan';
import { DISORDER_IDS } from '../data/gangguan';
import type { AirLevel, SmokingLevel } from '../math/paparan';

/* ============================================================================
 * Modul 4 — Klinik Gangguan, Rokok & Polusi Udara.
 * 4A: split-view explorer of 6 disorders. 4B: time-lapse exposure simulator.
 * ========================================================================== */

export type KlinikSub = '4a' | '4b';

export interface KlinikState {
  sub: KlinikSub;
  disorder: DisorderId;
  /** 4A: asthma attack on (true) or relieved (false) */
  asmaSerangan: boolean;
  /** 4A: overlay animations running */
  animate: boolean;
  /** 4A: bump to replay the onset animation */
  replay: number;
  smoking: SmokingLevel;
  air: AirLevel;
  /** 4B timeline slider position 0..1 (Hari 1 · Tahun 1 · Tahun 5 · Tahun 10) */
  u: number;
  playing: boolean;
  recoveryOn: boolean;
  stopYear: number;
}

const initial: KlinikState = {
  sub: '4a',
  disorder: 'asma',
  asmaSerangan: true,
  animate: true,
  replay: 0,
  smoking: 'berat',
  air: 'tinggi',
  u: 2 / 3,
  playing: false,
  recoveryOn: false,
  stopYear: 3,
};

export const klinikStore = createStore<KlinikState>(initial, 'respirolab_klinik_v1', (s) => ({
  sub: s.sub,
  disorder: s.disorder,
  asmaSerangan: s.asmaSerangan,
  smoking: s.smoking,
  air: s.air,
  u: s.u,
  recoveryOn: s.recoveryOn,
  stopYear: s.stopYear,
}));

// guard against stale/corrupt persisted values
{
  const s = klinikStore.get();
  if (!DISORDER_IDS.includes(s.disorder)) klinikStore.set({ disorder: 'asma' });
  if (!(s.u >= 0 && s.u <= 1)) klinikStore.set({ u: initial.u });
}

export const useKlinik = klinikStore.use;
export const setKlinik = klinikStore.set;
export const getKlinik = klinikStore.get;

export function selectDisorder(id: DisorderId) {
  if (getKlinik().sub !== '4a') setSub('4a');
  setKlinik((s) => ({ disorder: id, replay: s.replay + 1 }));
}

export function stepDisorder(d: number) {
  const i = DISORDER_IDS.indexOf(getKlinik().disorder);
  selectDisorder(DISORDER_IDS[(i + d + DISORDER_IDS.length) % DISORDER_IDS.length]);
}

export function togglePlay() {
  setKlinik((s) => (s.playing ? { playing: false } : { playing: true, u: s.u >= 1 ? 0 : s.u }));
}

registerReset('klinik', () => klinikStore.set({ ...initial, replay: klinikStore.get().replay + 1 }));

export function setSub(sub: KlinikSub) {
  if (getKlinik().sub === sub) return;
  setKlinik({ sub, playing: false });
  resetView();
}
