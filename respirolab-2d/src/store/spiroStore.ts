import { createStore } from './createStore';
import { registerReset } from './uiStore';
import { addFreqRecord, addSpiroRecord, type Activity, type AgeGroup, type Posture, type Sex } from './recordsStore';
import {
  breathRate,
  interpretSpiro,
  peaksBetween,
  perMinute,
  profileById,
  sampleTest,
  testDuration,
  testResult,
  totalCapacity,
  vitalCapacity,
  type ProfileId,
  type TestId,
  type Volumes,
} from '../math/spiro';

/* ============================================================================
 * Modul 2 — Lab Frekuensi & Spirometer Sederhana.
 *  2A ('freq'): subject factors, 60 s stopwatch, breath counter.
 *  2B ('spiro'): profile, the four blow tests, spirogram trace.
 * ========================================================================== */

export type SubLab = 'freq' | 'spiro';
export type Speed = 1 | 2 | 4;

export const STOPWATCH_S = 60;

export interface TraceSeg {
  test: TestId;
  /** start on the spirogram time axis (s) */
  t0: number;
}

export interface SpiroState {
  sub: SubLab;
  // 2A
  activity: Activity;
  age: AgeGroup;
  sex: Sex;
  tempC: number;
  posture: Posture;
  autoCount: boolean;
  speed: Speed;
  swRunning: boolean;
  /** simulated seconds on the stopwatch */
  swElapsed: number;
  count: number;
  /** measurement number (seed for natural variation) */
  trial: number;
  freqSaved: boolean;
  // 2B
  profile: ProfileId;
  measured: Partial<Record<TestId, number>>;
  test: TestId | null;
  testT: number;
  /** bottle reading (mL of air) */
  bottleMl: number;
  trace: TraceSeg[];
  spiroSaved: boolean;
}

const freqRuntimeInit = {
  activity: 'istirahat' as Activity,
  age: 'remaja' as AgeGroup,
  sex: 'laki-laki' as Sex,
  tempC: 36.5,
  posture: 'duduk' as Posture,
  autoCount: false,
  speed: 1 as Speed,
};

const initial: SpiroState = {
  sub: 'freq',
  ...freqRuntimeInit,
  swRunning: false,
  swElapsed: 0,
  count: 0,
  trial: 1,
  freqSaved: false,
  profile: 'remaja',
  measured: {},
  test: null,
  testT: 0,
  bottleMl: 0,
  trace: [],
  spiroSaved: false,
};

export const spiroStore = createStore<SpiroState>(initial, 'respirolab_spiro_v1', (s) => ({
  sub: s.sub,
  activity: s.activity,
  age: s.age,
  sex: s.sex,
  tempC: s.tempC,
  posture: s.posture,
  autoCount: s.autoCount,
  speed: s.speed,
  trial: s.trial,
  profile: s.profile,
}));

export const useSpiro = spiroStore.use;
export const getSpiro = spiroStore.get;
export const setSpiro = spiroStore.set;

/**
 * Non-reactive per-frame state for the scene (breath phase, sim clock, tap
 * marks). Read inside useFrame; never drives React directly.
 */
export const freqRuntime = {
  /** breath phase in cycles (monotonic) */
  phase: 0,
  /** sim clock (s, monotonic) */
  simT: 0,
  /** sim time when the stopwatch started (for the trace) */
  swStartT: 0,
  /** sim times of counted breaths (taps or auto peaks) in this run */
  marks: [] as number[],
};

/* ------------------------------------------------------------------ 2A -- */

export const currentRate = (s: SpiroState = getSpiro()) =>
  breathRate({ activity: s.activity, age: s.age, sex: s.sex, tempC: s.tempC, posture: s.posture }, s.trial);

export function setFactor(patch: Partial<Pick<SpiroState, 'activity' | 'age' | 'sex' | 'tempC' | 'posture'>>) {
  setSpiro(patch);
}

export function resetStopwatch() {
  freqRuntime.marks = [];
  setSpiro({ swRunning: false, swElapsed: 0, count: 0, freqSaved: false });
}

export function toggleStopwatch() {
  const s = getSpiro();
  if (s.swRunning) {
    setSpiro({ swRunning: false });
    return;
  }
  if (s.swElapsed >= STOPWATCH_S || s.swElapsed === 0) {
    freqRuntime.marks = [];
    freqRuntime.swStartT = freqRuntime.simT;
    setSpiro({ swRunning: true, swElapsed: 0, count: 0, freqSaved: false, trial: s.trial + 1 });
    return;
  }
  setSpiro({ swRunning: true });
}

export function tapBreath() {
  const s = getSpiro();
  if (!s.swRunning || s.autoCount) return;
  freqRuntime.marks.push(freqRuntime.simT);
  setSpiro({ count: s.count + 1 });
}

export function setAutoCount(on: boolean) {
  setSpiro({ autoCount: on });
}

export const freqDone = (s: SpiroState) => !s.swRunning && s.swElapsed >= STOPWATCH_S;
export const freqCanSave = (s: SpiroState) => !s.swRunning && s.swElapsed >= 10 && s.count > 0 && !s.freqSaved;
export const freqResult = (s: SpiroState) => perMinute(s.count, Math.min(STOPWATCH_S, s.swElapsed));

export function saveFreq() {
  const s = getSpiro();
  if (!freqCanSave(s)) return;
  addFreqRecord({
    activity: s.activity,
    age: s.age,
    sex: s.sex,
    tempC: Math.round(s.tempC * 10) / 10,
    posture: s.posture,
    bpm: freqResult(s),
    seconds: Math.round(Math.min(STOPWATCH_S, s.swElapsed)),
  });
  setSpiro({ freqSaved: true });
}

/** Advance the breathing model by `dtReal` seconds (scaled by the speed). */
export function tickFreq(dtReal: number) {
  const s = getSpiro();
  const dt = dtReal * s.speed;
  const rate = currentRate(s).raw;
  const p0 = freqRuntime.phase;
  const p1 = p0 + (dt * rate) / 60;
  freqRuntime.phase = p1;
  freqRuntime.simT += dt;
  if (!s.swRunning) return;
  const elapsed = Math.min(STOPWATCH_S, s.swElapsed + dt);
  let count = s.count;
  if (s.autoCount) {
    const n = peaksBetween(p0, p1);
    if (n > 0) {
      count += n;
      for (let i = 0; i < n; i++) freqRuntime.marks.push(freqRuntime.simT);
    }
  }
  setSpiro({ swElapsed: elapsed, count, swRunning: elapsed < STOPWATCH_S });
}

/* ------------------------------------------------------------------ 2B -- */

export const profileVolumes = (s: SpiroState = getSpiro()): Volumes => profileById(s.profile).vol;

export const traceEnd = (trace: TraceSeg[]) => (trace.length ? trace[trace.length - 1].t0 + testDuration(trace[trace.length - 1].test) : 0);

export function setProfile(id: ProfileId) {
  setSpiro({ profile: id, measured: {}, test: null, testT: 0, bottleMl: 0, trace: [], spiroSaved: false });
}

export function clearSpiro() {
  setSpiro({ measured: {}, test: null, testT: 0, bottleMl: 0, trace: [], spiroSaved: false });
}

export function runTest(id: TestId) {
  const s = getSpiro();
  if (s.test) return;
  // keep the spirogram readable: start a fresh chart after ~90 s of traces
  const trace = traceEnd(s.trace) > 75 ? [] : s.trace;
  setSpiro({ test: id, testT: 0, trace: [...trace, { test: id, t0: traceEnd(trace) }], spiroSaved: false });
}

/** Seconds of the bottle refill animation at the start of each test. */
export const REFILL_S = 0.8;
let refillFrom = 0;

export function tickSpiro(dt: number) {
  const s = getSpiro();
  if (!s.test) return;
  if (s.testT === 0) refillFrom = s.bottleMl;
  const v = profileVolumes(s);
  const dur = testDuration(s.test);
  const t = Math.min(dur, s.testT + dt);
  const smp = sampleTest(s.test, v, t);
  const bottle = t < REFILL_S ? refillFrom * (1 - t / REFILL_S) : smp.bottle;
  if (t >= dur) {
    setSpiro({ test: null, testT: 0, bottleMl: smp.bottle, measured: { ...s.measured, [s.test]: testResult(s.test, v) } });
  } else {
    setSpiro({ testT: t, bottleMl: bottle });
  }
}

export const spiroComplete = (m: SpiroState['measured']) => m.vt !== undefined && m.vci !== undefined && m.vce !== undefined && m.vr !== undefined;

export function measuredVolumes(m: SpiroState['measured']): Volumes | null {
  return spiroComplete(m) ? { vt: m.vt!, vci: m.vci!, vce: m.vce!, vr: m.vr! } : null;
}

export function saveSpiro() {
  const s = getSpiro();
  const v = measuredVolumes(s.measured);
  if (!v || s.spiroSaved) return;
  const p = profileById(s.profile);
  addSpiroRecord({
    profile: p.label,
    vt: v.vt,
    vci: v.vci,
    vce: v.vce,
    vr: v.vr,
    kv: vitalCapacity(v),
    ktp: totalCapacity(v),
    interpretation: interpretSpiro(p, v).summary,
  });
  setSpiro({ spiroSaved: true });
}

/* --------------------------------------------------------------- reset -- */

registerReset('spirometer', () => {
  freqRuntime.marks = [];
  setSpiro((s) => ({ ...initial, sub: s.sub, trial: s.trial + 1 }));
});
