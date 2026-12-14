import { useEffect } from 'react';
import { createStore } from './createStore';
import { BoardView, MAX_SPAN, MIN_SPAN, getGeo } from './geoStore';
import { Pt, SHAPE_PRESETS, ShapeKind, Transform, TransformKind, defaultTransform } from '../math/transform';
import { BatikGen, Cushion, DenahMode, RobotMove, batikCopies } from '../math/scenarios';

/* ============================================================================
 * Modul 3 state: the transformation chain of the "Studio Komposisi" and the
 * parameters of the four real-world scenarios. Persisted under its own key.
 * ========================================================================== */

export type ScenarioId = 'studio' | 'robot' | 'batik' | 'denah' | 'biliar';

export interface Step {
  id: number;
  t: Transform;
}

export interface KompState {
  scenario: ScenarioId;
  /** animation progress 0..1 of the active scenario */
  progress: number;
  playing: boolean;
  /** bumped whenever the canvas should re-frame the scene */
  frameNonce: number;

  // studio
  shape: ShapeKind;
  pre: Pt[];
  steps: Step[];
  selected: number;
  showSwap: boolean;
  nextId: number;

  // robot
  robotLevel: number;
  robotMoves: RobotMove[];

  // batik
  batikGen: BatikGen;
  batikA: number;
  batikB: number;

  // denah & foto
  denahMode: DenahMode;
  denahK: number;
  denahCenter: 'O' | 'A';
  denahAnswer: string;
  denahChecked: boolean;

  // biliar
  ball: Pt;
  pocket: number;
  cushions: Cushion[];
}

export const MAX_STEPS = 3;
export const MIN_STEPS = 2;
export const MAX_ROBOT_MOVES = 10;

const initialSteps = (): Step[] => [
  { id: 1, t: { kind: 'refleksi', mirror: 'sumbu-y', h: -1, k: -1 } },
  { id: 2, t: { kind: 'rotasi', center: 'O', cx: -1, cy: -1, deg: 90 } },
];

const initial: KompState = {
  scenario: 'studio',
  progress: 1,
  playing: false,
  frameNonce: 0,
  shape: 'segitiga',
  pre: SHAPE_PRESETS.segitiga,
  steps: initialSteps(),
  selected: 0,
  showSwap: false,
  nextId: 3,
  robotLevel: 0,
  robotMoves: [],
  batikGen: 'refleksi',
  batikA: 4,
  batikB: 4,
  denahMode: 'denah',
  denahK: 2,
  denahCenter: 'O',
  denahAnswer: '',
  denahChecked: false,
  ball: { x: 2, y: 3 },
  pocket: 4,
  cushions: ['bawah'],
};

export const kompStore = createStore<KompState>(initial, 'transgeolab_komposisi_v1', (s) => ({
  scenario: s.scenario,
  shape: s.shape,
  pre: s.pre,
  steps: s.steps,
  nextId: s.nextId,
  robotLevel: s.robotLevel,
  robotMoves: s.robotMoves,
  batikGen: s.batikGen,
  batikA: s.batikA,
  batikB: s.batikB,
  denahMode: s.denahMode,
  denahK: s.denahK,
  denahCenter: s.denahCenter,
  ball: s.ball,
  pocket: s.pocket,
  cushions: s.cushions,
}));

export const useKomp = kompStore.use;
export const setKomp = kompStore.set;
export const getKomp = kompStore.get;

/** Progress shown when a scenario is (re)entered: plans start at the beginning, results are shown complete. */
const restProgress = (s: ScenarioId) => (s === 'robot' || s === 'biliar' ? 0 : 1);

export function setScenario(scenario: ScenarioId) {
  setKomp((s) => ({ scenario, progress: restProgress(scenario), playing: false, frameNonce: s.frameNonce + 1 }));
}

export function requestFrame() {
  setKomp((s) => ({ frameNonce: s.frameNonce + 1 }));
}

/** Restart the scenario's data (keeps the chosen scenario). */
export function resetKomposisiState() {
  setKomp((s) => ({ ...initial, steps: initialSteps(), scenario: s.scenario, progress: restProgress(s.scenario), frameNonce: s.frameNonce + 1 }));
}

/* ------------------------------------------------------------------ studio */

export function patchStep(i: number, patch: Partial<Transform>) {
  setKomp((s) => ({
    steps: s.steps.map((st, j) => (j === i ? { ...st, t: { ...st.t, ...patch } as Transform } : st)),
    progress: 1,
    playing: false,
  }));
}

export function setStepKind(i: number, kind: TransformKind) {
  setKomp((s) => ({
    steps: s.steps.map((st, j) => (j === i && st.t.kind !== kind ? { ...st, t: defaultTransform(kind) } : st)),
    selected: i,
    progress: 1,
    playing: false,
  }));
}

export function addStep() {
  setKomp((s) => {
    if (s.steps.length >= MAX_STEPS) return {};
    return {
      steps: [...s.steps, { id: s.nextId, t: { kind: 'translasi', a: 2, b: -3 } as Transform }],
      nextId: s.nextId + 1,
      selected: s.steps.length,
      progress: 1,
      playing: false,
    };
  });
}

export function removeStep(i: number) {
  setKomp((s) => {
    if (s.steps.length <= MIN_STEPS) return {};
    const steps = s.steps.filter((_, j) => j !== i);
    return { steps, selected: Math.min(s.selected, steps.length - 1), progress: 1, playing: false };
  });
}

export function moveStep(i: number, dir: -1 | 1) {
  setKomp((s) => {
    const j = i + dir;
    if (j < 0 || j >= s.steps.length) return {};
    const steps = [...s.steps];
    [steps[i], steps[j]] = [steps[j], steps[i]];
    return { steps, selected: j, progress: 1, playing: false };
  });
}

export function loadChain(ts: Transform[]) {
  setKomp((s) => ({
    steps: ts.map((t, i) => ({ id: s.nextId + i, t })),
    nextId: s.nextId + ts.length,
    selected: 0,
    progress: 1,
    playing: false,
    frameNonce: s.frameNonce + 1,
  }));
}

export function setPreVertex(i: number, p: Pt) {
  setKomp((s) => ({ pre: s.pre.map((v, j) => (j === i ? p : v)), progress: 1, playing: false }));
}

export function setPreShape(shape: ShapeKind) {
  setKomp((s) => ({ shape, pre: SHAPE_PRESETS[shape], progress: 1, playing: false, frameNonce: s.frameNonce + 1 }));
}

/* ------------------------------------------------------------ animation */

/** Seconds for the whole animation of the active scenario. */
export function animSeconds(s: KompState): number {
  switch (s.scenario) {
    case 'studio':
      return 1.6 * s.steps.length;
    case 'robot':
      return 0.9 * Math.max(1, s.robotMoves.length);
    case 'batik':
      return Math.min(9, Math.max(2, 0.3 * batikCopies(s.batikGen, s.batikA, s.batikB).length));
    case 'denah':
      return 1.8;
    case 'biliar':
      return 1.1 * (s.cushions.length + 1);
  }
}

/** Play from the start (or resume when paused mid-way). */
export function togglePlay() {
  const s = getKomp();
  if (s.playing) setKomp({ playing: false });
  else setKomp({ playing: true, progress: s.progress >= 1 ? 0 : s.progress });
}

/** Drives `progress` while `playing`; mount once in the Modul 3 scene. */
export function useKompAnimation() {
  const playing = useKomp((s) => s.playing);
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = getKomp();
      if (!s.playing) return;
      const p = Math.min(1, s.progress + dt / animSeconds(s));
      setKomp(p >= 1 ? { progress: 1, playing: false } : { progress: p });
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);
}

/* ---------------------------------------------------------------- framing */

/** Screen margins kept clear of the HUD: top pill / bottom dock. */
export const SAFE_TOP = 124;
export const SAFE_BOTTOM = 96;

/** View that fits the points inside the free area, clear of the top pill and the dock. */
export function frameSafe(points: Pt[], padPx = 48, maxPpu = Infinity): BoardView {
  const { w, h, freeW } = getGeo().plane;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of points) {
    x0 = Math.min(x0, p.x);
    x1 = Math.max(x1, p.x);
    y0 = Math.min(y0, p.y);
    y1 = Math.max(y1, p.y);
  }
  if (!Number.isFinite(x0)) return { cx: 1, cy: 1, spanX: 24 };
  const availW = Math.max(120, (freeW || w) - 2 * padPx - 30);
  const availH = Math.max(120, h - SAFE_TOP - SAFE_BOTTOM - 2 * padPx);
  const ppu = Math.min(maxPpu, availW / Math.max(1, x1 - x0), availH / Math.max(1, y1 - y0));
  const spanX = Math.min(MAX_SPAN, Math.max(MIN_SPAN, (freeW || w) / ppu));
  const realPpu = (freeW || w) / spanX;
  const desiredY = SAFE_TOP + (h - SAFE_TOP - SAFE_BOTTOM) / 2;
  // a little extra room on the left for the y tick labels
  return { cx: (x0 + x1) / 2 - 10 / realPpu, cy: (y0 + y1) / 2 + (desiredY - h / 2) / realPpu, spanX };
}
