import { useMemo } from 'react';
import { createStore } from './createStore';
import { animateBoardView, frameView, registerReset } from './geoStore';
import { Pt, QuadProps, centroid, quadProperties } from '../math/geom';
import { DEFS, DefKey, ShapeDef, ShapeId, TrapType, defKeyOf, initialTheta, vertices } from '../math/istimewa';

/* ============================================================================
 * Modul 4 — Segi Empat Istimewa: active shape, its parameters θ per family,
 * probe toggles, symmetry animations, overlays (hierarchy tree, comparison
 * matrix) and the student's matrix notes (persisted in localStorage).
 * ========================================================================== */

export interface Probes {
  sisi: boolean;
  sudut: boolean;
  diagonal: boolean;
  simetri: boolean;
}

export type AnimKind = 'lipat' | 'putar';
export type OverlayKind = 'pohon' | 'banding';

export interface IstimewaState {
  shape: ShapeId;
  trap: TrapType;
  thetas: Partial<Record<DefKey, number[]>>;
  probes: Probes;
  snap: boolean;
  anim: { kind: AnimKind; start: number; key: DefKey } | null;
  overlay: OverlayKind | null;
  compare: DefKey[];
  notes: string;
  announce: { text: string; id: number } | null;
}

const initial: IstimewaState = {
  shape: 'jajar-genjang',
  trap: 'sama-kaki',
  thetas: {},
  probes: { sisi: true, sudut: false, diagonal: false, simetri: false },
  snap: true,
  anim: null,
  overlay: null,
  compare: ['jajar-genjang', 'belah-ketupat', 'persegi'],
  notes: '',
  announce: null,
};

export const istimewaStore = createStore<IstimewaState>(initial, 'kongrulab_istimewa_v1', (s) => ({
  shape: s.shape,
  trap: s.trap,
  probes: s.probes,
  snap: s.snap,
  compare: s.compare,
  notes: s.notes,
}));

export const useIstimewa = istimewaStore.use;
export const setIstimewa = istimewaStore.set;
export const getIstimewa = istimewaStore.get;

/** Where every shape starts (centroid). */
export const SHAPE_CENTER: Pt = { x: 6, y: 3 };

export const activeKey = (s: IstimewaState = getIstimewa()) => defKeyOf(s.shape, s.trap);

export function thetaOf(key: DefKey, s: IstimewaState = getIstimewa()): number[] {
  return s.thetas[key] ?? initialTheta(DEFS[key], SHAPE_CENTER);
}

export function setTheta(key: DefKey, theta: number[]) {
  setIstimewa((s) => ({ thetas: { ...s.thetas, [key]: theta } }));
}

/** Frame the board on the active shape. */
export function frameActive() {
  const key = activeKey();
  animateBoardView(frameView(vertices(DEFS[key], thetaOf(key)), 16));
}

export function selectShape(shape: ShapeId, trap?: TrapType) {
  setIstimewa((s) => ({ shape, trap: trap ?? s.trap, anim: null, announce: null }));
  frameActive();
}

export function selectKey(key: DefKey) {
  if (key === 'trapesium-sama-kaki') selectShape('trapesium', 'sama-kaki');
  else if (key === 'trapesium-siku-siku') selectShape('trapesium', 'siku-siku');
  else if (key === 'trapesium') selectShape('trapesium', 'sembarang');
  else selectShape(key);
}

export function toggleProbe(k: keyof Probes) {
  setIstimewa((s) => ({ probes: { ...s.probes, [k]: !s.probes[k] } }));
}

export function startAnim(kind: AnimKind) {
  const s = getIstimewa();
  if (s.anim?.kind === kind) {
    stopAnim();
    return;
  }
  const key = activeKey(s);
  setIstimewa({ anim: { kind, start: performance.now(), key }, overlay: null });
  if (kind === 'putar') {
    // the turning shape sweeps its circumscribed circle: keep all of it in view
    const pts = vertices(DEFS[key], thetaOf(key, s));
    const c = centroid(pts);
    const r = Math.max(...pts.map((p) => Math.hypot(p.x - c.x, p.y - c.y)));
    animateBoardView(frameView([{ x: c.x - r, y: c.y - r }, { x: c.x + r, y: c.y + r }], 16));
  }
}
export function stopAnim() {
  const wasTurning = getIstimewa().anim?.kind === 'putar';
  setIstimewa({ anim: null });
  if (wasTurning) frameActive();
}

export function toggleOverlay(kind: OverlayKind) {
  setIstimewa((s) => ({ overlay: s.overlay === kind ? null : kind, anim: null }));
}

export function toggleCompare(key: DefKey) {
  setIstimewa((s) => {
    if (s.compare.includes(key)) return s.compare.length <= 2 ? {} : { compare: s.compare.filter((k) => k !== key) };
    // max 3: drop the oldest choice
    const next = [...s.compare, key];
    return { compare: next.length > 3 ? next.slice(next.length - 3) : next };
  });
}

let announceId = 0;
export function announce(text: string) {
  setIstimewa({ announce: { text, id: ++announceId } });
}

/** Restore the active shape to its default form. */
export function resetActiveShape() {
  const key = activeKey();
  setIstimewa((s) => {
    const thetas = { ...s.thetas };
    delete thetas[key];
    return { thetas, anim: null, announce: null };
  });
  frameActive();
}

export function resetIstimewa() {
  setIstimewa({ thetas: {}, anim: null, overlay: null, announce: null });
  frameActive();
}
registerReset('istimewa', resetIstimewa);

/** Active family, its θ, vertices and live properties. */
export function useActiveShape(): { key: DefKey; def: ShapeDef; theta: number[]; pts: Pt[]; props: QuadProps } {
  const shape = useIstimewa((s) => s.shape);
  const trap = useIstimewa((s) => s.trap);
  const key = defKeyOf(shape, trap);
  const stored = useIstimewa((s) => s.thetas[key]);
  return useMemo(() => {
    const def = DEFS[key];
    const theta = stored ?? initialTheta(def, SHAPE_CENTER);
    const pts = vertices(def, theta);
    return { key, def, theta, pts, props: quadProperties(pts) };
  }, [key, stored]);
}
