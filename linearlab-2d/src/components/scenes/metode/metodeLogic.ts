import { useMemo } from 'react';
import { toNumber } from '../../../math/fraction';
import { LinearSystem, analyzeSystem, linePoints } from '../../../math/spldv';
import {
  FracPoint,
  GraphWork,
  computeGraphWork,
  easiestIsolation,
  eliminationWalk,
  fracInput,
  graphPointSpecs,
  nextGraphCell,
  niceAlt,
  specPoint,
  substitutionWalk,
  suggestElimination,
  targetCoefs,
} from '../../../math/methodSteps';
import { animateBoardView, getLinear, setLinear } from '../../../store/linearStore';
import { getMethod, setGraphInput, setMethod, useMethod } from '../../../store/methodStore';
import { fitViewInRect, workRect } from './layout';

/* ============================================================================
 * Derived state + actions of Modul 2 shared by the canvas boards, the
 * inspector panel and the dock.
 * ========================================================================== */

export function useGraphWork(): GraphWork {
  const system = useMethod((s) => s.system);
  const inputs = useMethod((s) => s.graphInputs);
  return useMemo(() => computeGraphWork(system, inputs), [system, inputs]);
}

export const toXY = (p: FracPoint): [number, number] => [toNumber(p.x), toNumber(p.y)];

/** Points that should be visible on the graph tab. */
export function graphFramePoints(sys: LinearSystem, work: GraphWork): Array<[number, number]> {
  const pts: Array<[number, number]> = [[0, 0]];
  const mine = work.eqs.flatMap((q) => q.points.filter((p): p is FracPoint => !!p));
  if (mine.length) {
    pts.push(...mine.map(toXY));
    if (work.inter && work.inter !== 'same') {
      const [x, y] = toXY(work.inter);
      const scale = Math.max(...pts.map(([a, b]) => Math.max(Math.abs(a), Math.abs(b))), 1);
      if (Math.abs(x) < scale * 4 && Math.abs(y) < scale * 4) pts.push([x, y]);
    }
    return pts;
  }
  // nothing typed yet: frame the true points so the scale already suits the system
  const alt = niceAlt(sys);
  for (const e of [sys.eq1, sys.eq2]) {
    const specs = graphPointSpecs(e, alt);
    if (specs) pts.push(...specs.map((s) => toXY(specPoint(s, s.answer))));
    else {
      const lp = linePoints(e);
      if (lp) pts.push(...lp);
    }
  }
  return pts;
}

/** Points that frame both lines and the solution (comparison view). */
export function systemFramePoints(sys: LinearSystem): Array<[number, number]> {
  const pts: Array<[number, number]> = [[0, 0]];
  const alt = niceAlt(sys);
  for (const e of [sys.eq1, sys.eq2]) {
    const specs = graphPointSpecs(e, alt);
    if (specs) pts.push(...specs.map((s) => toXY(specPoint(s, s.answer))));
  }
  const a = analyzeSystem(sys);
  if (a.solution) pts.push(toXY(a.solution));
  return pts;
}

export function frameGraph(points: Array<[number, number]>, rectOverride?: { y: number; h: number }) {
  const { plane, showHud } = getLinear();
  const rect = { ...workRect(plane, showHud), ...(rectOverride ?? {}) };
  animateBoardView(fitViewInRect(points, rect, plane, 6));
}

/** Pans / zooms the board to the intersection of the student's lines (or the true solution). */
export function centerOnIntersection() {
  const { methodTab } = getLinear();
  const sys = getMethod().system;
  if (methodTab === 'grafik') {
    const work = computeGraphWork(sys, getMethod().graphInputs);
    if (work.inter && work.inter !== 'same') {
      const [x, y] = toXY(work.inter);
      const pts = graphFramePoints(sys, work);
      const span = Math.max(...pts.map(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - y))), 1);
      // zoom in around the intersection, keeping some context
      frameGraph([
        [x - span * 0.35, y - span * 0.35],
        [x + span * 0.35, y + span * 0.35],
      ]);
      setMethod({ lens: [x, y], showLens: true });
      return;
    }
    frameGraph(graphFramePoints(sys, work));
    return;
  }
  if (methodTab !== 'banding') setLinear({ methodTab: 'banding' });
  setMethod({ showCompare: true });
}

/* ----------------------------------------------------------- next steps */

function graphNext() {
  const st = getMethod();
  const work = computeGraphWork(st.system, st.graphInputs);
  const cell = nextGraphCell(work);
  if (cell) {
    const spec = work.eqs[cell[0]].specs?.[cell[1]];
    if (spec) setGraphInput(cell[0], cell[1], fracInput(spec.answer));
    return;
  }
  centerOnIntersection();
}

function subNext() {
  const st = getMethod();
  if (!st.subChoice) {
    const e = easiestIsolation(st.system);
    if (e) setMethod({ subChoice: { from: e.from, v: e.v }, subDropped: false, subShown: 0, subHint: null });
    return;
  }
  const walk = substitutionWalk(st.system, st.subChoice.from, st.subChoice.v);
  if (!walk) return;
  if (walk.hasTarget && !st.subDropped) {
    setMethod((s) => ({ subAutoNonce: s.subAutoNonce + 1, subHint: null }));
    return;
  }
  if (st.subShown < walk.rows.length) setMethod({ subShown: st.subShown + 1 });
}

function elimNext() {
  const st = getMethod();
  const sug = suggestElimination(st.system, st.elimTarget ?? undefined);
  if (!st.elimTarget) {
    if (sug) setMethod((s) => ({ elimTarget: sug.target, elimOp: null, elimShown: 0, elimNonce: s.elimNonce + 1 }));
    return;
  }
  const rel = targetCoefs(st.system, st.elimTarget, st.k1, st.k2).relation;
  if (rel === 'different') {
    if (sug && sug.target === st.elimTarget) setMethod((s) => ({ k1: sug.k1, k2: sug.k2, elimOp: null, elimShown: 0, elimNonce: s.elimNonce + 1 }));
    return;
  }
  const good = rel === 'opposite' ? '+' : '-';
  if (st.elimOp !== good) {
    setMethod((s) => ({ elimOp: good, elimShown: 0, elimNonce: s.elimNonce + 1 }));
    return;
  }
  const walk = eliminationWalk(st.system, st.elimTarget, st.k1, st.k2, good);
  if (walk.type === 'unique' && st.elimShown < ELIM_REVEAL) setMethod({ elimShown: st.elimShown + 1 });
}

/** Rows revealed after the cancel-out (value, back substitution, HP). */
export const ELIM_REVEAL = 3;

export function metodeNextStep() {
  const tab = getLinear().methodTab;
  if (tab === 'grafik') graphNext();
  else if (tab === 'substitusi') subNext();
  else if (tab === 'eliminasi') elimNext();
}

/** True when the current tab has nothing left for "Langkah Berikutnya". */
export function useNextDone(tab: string): boolean {
  const st = useMethod((s) => s);
  const work = useGraphWork();
  return useMemo(() => {
    if (tab === 'grafik') {
      if (nextGraphCell(work)) return false;
      if (!work.inter || work.inter === 'same') return true;
      return lensOn(st.lens, work.inter);
    }
    if (tab === 'substitusi') {
      if (!st.subChoice) return false;
      const w = substitutionWalk(st.system, st.subChoice.from, st.subChoice.v);
      if (!w) return true;
      return (!w.hasTarget || st.subDropped) && st.subShown >= w.rows.length;
    }
    if (tab === 'eliminasi') {
      if (!st.elimTarget || !st.elimOp) return false;
      const w = eliminationWalk(st.system, st.elimTarget, st.k1, st.k2, st.elimOp);
      if (w.type === 'not-cancelled') return false;
      return w.type !== 'unique' || st.elimShown >= ELIM_REVEAL;
    }
    return true;
  }, [tab, st, work]);
}

/** Lens is exactly on the point. */
export function lensOn(lens: [number, number] | null, p: FracPoint | 'same' | null): boolean {
  if (!lens || !p || p === 'same') return false;
  const [x, y] = toXY(p);
  return Math.abs(lens[0] - x) <= 1e-9 * Math.max(1, Math.abs(x)) && Math.abs(lens[1] - y) <= 1e-9 * Math.max(1, Math.abs(y));
}
