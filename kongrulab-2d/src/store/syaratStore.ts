import { createStore } from './createStore';
import { animateBoardView, frameView, registerReset } from './geoStore';
import { P, Pt, RigidFit } from '../math/geom';
import {
  ElemKey,
  PRESETS,
  PresetId,
  Tri,
  Vals,
  anchorFit,
  closingIndex,
  constrainRef,
  defaultRef,
  expOriginX,
  expTriangle,
  framePoints,
  measure,
  solutions,
  trackRange,
} from '../math/syarat';

/* ============================================================================
 * Modul 2 — Lab Uji Dalil Kekongruenan Segitiga: state + actions.
 * Persistent part (preset, ABC per preset, edited locks, free-point position)
 * lives in `syaratStore`; animations (Uji Impit, Ayun Jangka) in `syaratAnim`.
 * ========================================================================== */

const ALL: PresetId[] = ['sss', 'sas', 'asa', 'aas', 'hl', 'aaa', 'ssa'];
const per = <T>(f: (id: PresetId) => T) => Object.fromEntries(ALL.map((id) => [id, f(id)])) as Record<PresetId, T>;

export interface SyaratState {
  preset: PresetId;
  refs: Record<PresetId, Tri>;
  /** edited lock values; null = copied live from ABC */
  locks: Record<PresetId, Vals | null>;
  /** free-point track parameter (° on circle tracks, cm on rays) */
  t: Record<PresetId, number>;
  /** solution index the free point is snapped to (keeps it closed when values change) */
  at: Record<PresetId, number | null>;
  showGhosts: boolean;
}

/** A starting position that does NOT close, so the student has to search. */
export function startT(id: PresetId, v: Vals): number {
  const sols = solutions(id, v);
  switch (id) {
    case 'sss':
      return sols && sols.length ? sols[0] + 45 : 100;
    case 'sas':
      return v.alpha + 45 > 175 ? v.alpha - 30 : v.alpha + 45;
    case 'aaa':
      return v.c * 1.35;
    case 'ssa': {
      const [, hi] = trackRange(id, v);
      return Math.min(hi, sols && sols.length ? Math.max(...sols) + 1.8 : hi * 0.8);
    }
    default: {
      const s = sols && sols.length ? sols[0] : trackRange(id, v)[1] * 0.5;
      return s * 0.6;
    }
  }
}

const initial: SyaratState = {
  preset: 'sss',
  refs: per(defaultRef),
  locks: per(() => null),
  t: per((id) => startT(id, measure(defaultRef(id)))),
  at: per(() => null),
  showGhosts: true,
};

export const syaratStore = createStore<SyaratState>(initial, 'kongrulab_syarat_v1');
export const useSyarat = syaratStore.use;
export const getSyarat = syaratStore.get;
const setSyarat = syaratStore.set;

/* ---------------------------------------------------------- derived data */

export function valsOf(s: SyaratState, id: PresetId = s.preset): Vals {
  const l = s.locks[id];
  if (l) return l;
  const v = measure(s.refs[id]);
  if (id === 'hl') v.alpha = 90;
  return v;
}

/** Effective track parameter (follows the snapped solution). */
export function tOf(s: SyaratState, id: PresetId = s.preset): number {
  const i = s.at[id];
  if (i !== null) {
    const sols = solutions(id, valsOf(s, id));
    if (sols && sols[i] !== undefined) return sols[i];
  }
  return s.t[id];
}

export function expOrigin(s: SyaratState, id: PresetId = s.preset): Pt {
  return P(expOriginX(id, s.refs[id], valsOf(s, id)), 0);
}

export function expTri(s: SyaratState, id: PresetId = s.preset, t = tOf(s, id)): Tri {
  return expTriangle(id, valsOf(s, id), t, expOrigin(s, id));
}

/* ------------------------------------------------------------ animation */

export interface ImpitState {
  src: Tri;
  fit: RigidFit;
  /** 0 → 1 */
  p: number;
  done: boolean;
}

export interface SweepState {
  p: number;
  done: boolean;
  /** compass arc (target circle) or moving free point */
  mode: 'compass' | 'free';
}

interface AnimState {
  impit: ImpitState | null;
  sweep: SweepState | null;
}

export const syaratAnim = createStore<AnimState>({ impit: null, sweep: null });
export const useSyaratAnim = syaratAnim.use;

let raf = 0;
function stopRaf() {
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
}

export function clearAnims() {
  stopRaf();
  const a = syaratAnim.get();
  if (a.impit || a.sweep) syaratAnim.set({ impit: null, sweep: null });
}

function run(duration: number, step: (p: number) => void, end: () => void) {
  stopRaf();
  const t0 = performance.now();
  const tick = (now: number) => {
    const p = Math.min(1, (now - t0) / duration);
    step(p);
    if (p < 1) raf = requestAnimationFrame(tick);
    else {
      raf = 0;
      end();
    }
  };
  raf = requestAnimationFrame(tick);
}

/** Uji Impit: rigid motion of DEF onto ABC (geser → putar → balik). */
export function playImpit() {
  const s = getSyarat();
  const src = expTri(s);
  const fit = anchorFit(src, s.refs[s.preset]);
  syaratAnim.set({ sweep: null, impit: { src, fit, p: 0, done: false } });
  run(
    fit.flip ? 3400 : 2600,
    (p) => syaratAnim.set((a) => (a.impit ? { impit: { ...a.impit, p } } : {})),
    () => syaratAnim.set((a) => (a.impit ? { impit: { ...a.impit, p: 1, done: true } } : {})),
  );
}

export function toggleImpit() {
  if (syaratAnim.get().impit) clearAnims();
  else playImpit();
}

/** Ayun Jangka (compass target) or sweep of the free point along its track. */
export function playSweep() {
  const id = getSyarat().preset;
  const mode: SweepState['mode'] = PRESETS[id].targetShape === 'circle' ? 'compass' : 'free';
  syaratAnim.set({ impit: null, sweep: { p: 0, done: false, mode } });
  run(
    mode === 'compass' ? 3200 : 4200,
    (p) => syaratAnim.set((a) => (a.sweep ? { sweep: { ...a.sweep, p } } : {})),
    () => syaratAnim.set((a) => (a.sweep ? { sweep: { ...a.sweep, p: 1, done: true } } : {})),
  );
}

/* --------------------------------------------------------------- actions */

export function frameSyarat(id: PresetId = getSyarat().preset) {
  const s = getSyarat();
  animateBoardView(frameView(framePoints(id, s.refs[id], valsOf(s, id)), 14));
}

export function setPreset(id: PresetId) {
  clearAnims();
  setSyarat({ preset: id });
  frameSyarat(id);
}

/** Move the free point to track parameter t (snapping handled by caller). */
export function setFree(t: number, at: number | null) {
  clearAnims();
  const id = getSyarat().preset;
  setSyarat((s) => ({ t: { ...s.t, [id]: t }, at: { ...s.at, [id]: at } }));
}

export function goToSolution(i: number) {
  const s = getSyarat();
  const sols = solutions(s.preset, valsOf(s));
  if (!sols || sols[i] === undefined) return;
  setFree(sols[i], i);
}

/** Perbesaran k for Sd-Sd-Sd (E = D + k·c). */
export function setScaleK(k: number) {
  const s = getSyarat();
  const v = valsOf(s);
  setFree(v.c * k, null);
}

export function setLock(key: ElemKey, value: number) {
  clearAnims();
  const s = getSyarat();
  const id = s.preset;
  const v = { ...valsOf(s) };
  v[key] = value;
  // Sd-Sd-Sd / Sd-Sd-S: the third angle follows
  if (id === 'aaa' || id === 'aas') v.gamma = 180 - v.alpha - v.beta;
  // a closed triangle stays closed (re-solved) while the values change
  const ci = closingIndex(id, valsOf(s), tOf(s));
  const at = id === 'aaa' ? null : (s.at[id] ?? (ci >= 0 ? ci : null));
  setSyarat((st) => ({ locks: { ...st.locks, [id]: v }, at: { ...st.at, [id]: at } }));
}

/** Copy the locks again from ABC. */
export function copyFromRef() {
  clearAnims();
  const id = getSyarat().preset;
  setSyarat((s) => ({ locks: { ...s.locks, [id]: null } }));
}

export function dragRef(idx: number, p: Pt) {
  clearAnims();
  const id = getSyarat().preset;
  setSyarat((s) => ({ refs: { ...s.refs, [id]: constrainRef(id, s.refs[id], idx, p) } }));
}

export function toggleGhosts() {
  setSyarat((s) => ({ showGhosts: !s.showGhosts }));
}

/** Reset the active preset: default ABC, locks copied, free point back to start. */
export function resetSyarat() {
  clearAnims();
  const id = getSyarat().preset;
  const ref = defaultRef(id);
  setSyarat((s) => ({
    refs: { ...s.refs, [id]: ref },
    locks: { ...s.locks, [id]: null },
    t: { ...s.t, [id]: startT(id, measure(ref)) },
    at: { ...s.at, [id]: null },
  }));
  frameSyarat(id);
}

registerReset('syarat', resetSyarat);

