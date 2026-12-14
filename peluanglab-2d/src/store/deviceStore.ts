import { createStore } from './createStore';
import {
  DEFAULT_CFG,
  buildEvent,
  presetEvents,
  quantities,
  type DeviceCfg,
  type DeviceKind,
  type EventSpec,
} from '../math/devices';

/* ============================================================================
 * The active random device, shared by Modul 1–3 (picked in the top-left pill),
 * plus the event statements A and B. Changing the device re-seeds A and B
 * with that device's first presets so they always fit its quantities.
 * ========================================================================== */

export interface DeviceState {
  cfg: DeviceCfg;
  eventA: EventSpec;
  eventB: EventSpec;
}

function defaults(cfg: DeviceCfg): { eventA: EventSpec; eventB: EventSpec } {
  const p = presetEvents(cfg);
  return { eventA: p[0].spec, eventB: (p[1] ?? p[0]).spec };
}

const initial: DeviceState = { cfg: DEFAULT_CFG, ...defaults(DEFAULT_CFG) };

export const deviceStore = createStore<DeviceState>(initial, 'peluanglab2d_device_v1');
export const useDevice = deviceStore.use;
export const getDevice = deviceStore.get;

/** Keep A/B valid when the device changes (unknown quantity → reset to presets). */
function sanitize(cfg: DeviceCfg, a: EventSpec, b: EventSpec) {
  const ids = quantities(cfg).map((q) => q.id);
  const d = defaults(cfg);
  return { eventA: ids.includes(a.q) ? a : d.eventA, eventB: ids.includes(b.q) ? b : d.eventB };
}

export function setKind(kind: DeviceKind) {
  const cfg = { ...getDevice().cfg, kind };
  deviceStore.set({ cfg, ...defaults(cfg) });
}

/** Patch the active device's own settings, e.g. updateCfg({ dadu: { count: 1, sides: 6 } }). */
export function updateCfg(patch: Partial<Omit<DeviceCfg, 'kind'>>) {
  const s = getDevice();
  const cfg = { ...s.cfg, ...patch };
  deviceStore.set({ cfg, ...sanitize(cfg, s.eventA, s.eventB) });
}

export function setEventA(spec: EventSpec) {
  deviceStore.set({ eventA: spec });
}
export function setEventB(spec: EventSpec) {
  deviceStore.set({ eventB: spec });
}

export function resetDevice() {
  deviceStore.set({ cfg: DEFAULT_CFG, ...defaults(DEFAULT_CFG) });
}

/** Convenience for components: built events of the current state. */
export const eventsOf = (s: DeviceState) => ({ A: buildEvent(s.cfg, s.eventA), B: buildEvent(s.cfg, s.eventB) });
