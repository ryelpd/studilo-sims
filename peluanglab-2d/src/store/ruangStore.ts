import { createStore } from './createStore';
import { roll, type Outcome } from '../math/devices';
import { cryptoRng } from '../math/random';
import { getDevice, deviceStore, setEventA } from './deviceStore';
import { buildEvent, presetEvents } from '../math/devices';
import { registerReset } from './uiStore';

/* ============================================================================
 * Modul 1 — Ruang Sampel & Skala Kejadian.
 *   1A: generator titik sampel (device + S in three views, Lempar 1×, click a
 *       sample point to see the device in that state)
 *   1B: skala kemungkinan 0–1 with an event statement; Uji Mustahil / Pasti.
 * ========================================================================== */

export type RuangSub = '1a' | '1b';

export interface RuangState {
  sub: RuangSub;
  /** outcome shown on the device */
  outcome: Outcome | null;
  /** bumps on every Lempar (animation trigger) */
  nonce: number;
  /** outcome id flashed in S after the device settles */
  flashId: string | null;
  /** 1B: result of the last trial vs event A */
  lastHit: boolean | null;
}

const initial: RuangState = { sub: '1a', outcome: null, nonce: 0, flashId: null, lastHit: null };

export const ruangStore = createStore<RuangState>(initial, 'peluanglab2d_ruang_v1', (s) => ({ sub: s.sub }));
export const useRuang = ruangStore.use;
export const setRuang = ruangStore.set;

export function throwOnce() {
  const o = roll(getDevice().cfg, cryptoRng);
  ruangStore.set((s) => ({ outcome: o, nonce: s.nonce + 1, flashId: null, lastHit: null }));
}

/** Called by the scene when the animation lands. */
export function settle() {
  const s = ruangStore.get();
  if (!s.outcome) return;
  const d = getDevice();
  const hit = buildEvent(d.cfg, d.eventA).test(s.outcome);
  ruangStore.set({ flashId: s.outcome.id, lastHit: hit });
}

export function pickOutcome(o: Outcome) {
  ruangStore.set({ outcome: o, flashId: o.id, lastHit: null });
}

export function loadPreset(tag: 'mustahil' | 'pasti') {
  const p = presetEvents(getDevice().cfg).find((x) => x.tag === tag);
  if (p) setEventA(p.spec);
  ruangStore.set({ lastHit: null });
}

// a different device invalidates the shown outcome
let lastCfg = getDevice().cfg;
deviceStore.subscribe(() => {
  const c = getDevice().cfg;
  if (c !== lastCfg) {
    lastCfg = c;
    ruangStore.set({ outcome: null, flashId: null, lastHit: null });
  }
});

registerReset('ruang', () => ruangStore.set({ outcome: null, flashId: null, lastHit: null }));
