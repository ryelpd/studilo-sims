import { describe, expect, it } from 'vitest';
import { frac } from './fraction';
import { analyzeSystem } from './spldv';
import {
  checkAnswer,
  compareSummaries,
  computeGraphWork,
  easiestIsolation,
  fracInput,
  fracLabel,
  graphMethodSteps,
  lensFineStep,
  matchMultipliers,
  nextGraphCell,
  suggestElimination,
  eliminationWalk,
  graphPointSpecs,
  intersectLines,
  isolationOptions,
  parseNumberInput,
  specPoint,
  stepMultiplier,
  substitutionWalk,
  targetCoefs,
} from './methodSteps';

const SHOP = { eq1: { a: 3, b: 2, c: 19000 }, eq2: { a: 2, b: 4, c: 18000 } };
const SMALL = { eq1: { a: 2, b: 3, c: 12 }, eq2: { a: 1, b: -1, c: 1 } };
const FRACT = { eq1: { a: 1, b: 1, c: 3 }, eq2: { a: 3, b: -1, c: 2 } };
const PARALLEL = { eq1: { a: 1, b: 2, c: 4 }, eq2: { a: 2, b: 4, c: 12 } };
const SAME = { eq1: { a: 1, b: 2, c: 4 }, eq2: { a: 2, b: 4, c: 8 } };

describe('parseNumberInput', () => {
  it('reads integers, decimals, fractions and thousands marks', () => {
    expect(parseNumberInput('6')).toEqual(frac(6));
    expect(parseNumberInput('-2,5')).toEqual(frac(-5, 2));
    expect(parseNumberInput('19000/3')).toEqual(frac(19000, 3));
    expect(parseNumberInput('19.000')).toEqual(frac(19000));
    expect(parseNumberInput('6.333,33')).toEqual(frac(633333, 100));
    expect(parseNumberInput('−2/3')).toEqual(frac(-2, 3));
    expect(parseNumberInput('0.5')).toEqual(frac(1, 2));
    expect(parseNumberInput('abc')).toBeNull();
    expect(parseNumberInput('1/0')).toBeNull();
  });
});

describe('checkAnswer', () => {
  it('accepts exact values and correct roundings', () => {
    expect(checkAnswer('19000/3', frac(19000, 3)).status).toBe('exact');
    expect(checkAnswer('6333,33', frac(19000, 3)).status).toBe('approx');
    expect(checkAnswer('6333,3', frac(19000, 3)).status).toBe('approx');
    expect(checkAnswer('6333', frac(19000, 3)).status).toBe('wrong');
    expect(checkAnswer('6333,34', frac(19000, 3)).status).toBe('wrong');
    expect(checkAnswer('', frac(1)).status).toBe('empty');
    expect(checkAnswer('x', frac(1)).status).toBe('invalid');
    expect(checkAnswer('0,67', frac(2, 3)).status).toBe('approx');
  });
});

describe('graphPointSpecs', () => {
  it('uses both intercepts for a general line', () => {
    const s = graphPointSpecs(SHOP.eq1, 2)!;
    expect(s[0].answer).toEqual(frac(19000, 3));
    expect(s[1].answer).toEqual(frac(9500));
  });
  it('picks an alternative point for horizontal, vertical and origin lines', () => {
    const h = graphPointSpecs({ a: 0, b: 2, c: 6 }, 2)!;
    expect(h.map((p) => p.kind)).toEqual(['yint', 'alt']);
    expect(specPoint(h[1], h[1].answer)).toEqual({ x: frac(2), y: frac(3) });
    const v = graphPointSpecs({ a: 3, b: 0, c: 6 }, 5)!;
    expect(specPoint(v[1], v[1].answer)).toEqual({ x: frac(2), y: frac(5) });
    const o = graphPointSpecs({ a: 2, b: 3, c: 0 }, 2)!;
    expect(specPoint(o[1], o[1].answer)).toEqual({ x: frac(3), y: frac(-2) });
    expect(graphPointSpecs({ a: 0, b: 0, c: 1 }, 2)).toBeNull();
  });
  it('intersecting the intercept lines gives the Cramer solution', () => {
    for (const sys of [SHOP, SMALL, FRACT]) {
      const [p1, q1] = graphPointSpecs(sys.eq1, 2)!.map((s) => specPoint(s, s.answer));
      const [p2, q2] = graphPointSpecs(sys.eq2, 2)!.map((s) => specPoint(s, s.answer));
      expect(intersectLines(p1, q1, p2, q2)).toEqual(analyzeSystem(sys).solution);
    }
  });
  it('detects parallel and coincident student lines', () => {
    const pts = (sys: typeof PARALLEL) =>
      [sys.eq1, sys.eq2].flatMap((e) => graphPointSpecs(e, 2)!.map((s) => specPoint(s, s.answer)));
    const [a, b, c, d] = pts(PARALLEL);
    expect(intersectLines(a, b, c, d)).toBeNull();
    const [e, f, g, h] = pts(SAME);
    expect(intersectLines(e, f, g, h)).toBe('same');
  });
});

describe('substitution', () => {
  it('marks a coefficient ±1 as the easiest isolation', () => {
    expect(easiestIsolation(SMALL)).toMatchObject({ from: 2, v: 'x' });
    expect(easiestIsolation(SHOP)).toMatchObject({ from: 2, v: 'x' });
    expect(isolationOptions(SHOP).every((o) => o.possible)).toBe(true);
  });
  it('walks the shop example to (5000, 2000)', () => {
    const w = substitutionWalk(SHOP, 2, 'x')!;
    expect(w.solution).toEqual({ x: frac(5000), y: frac(2000) });
    expect(w.rows.map((r) => r.id)).toEqual(['r1', 'r2', 'r3', 'r4', 'hp']);
    expect(w.targetBefore.toks.some((t) => t.target === 'var-x')).toBe(true);
    expect(w.targetAfter.toks.some((t) => t.key === 'sub-block')).toBe(true);
    expect(w.steps.length).toBe(w.rows.length + 2);
  });
  it('gives the same answer for every possible choice', () => {
    for (const sys of [SHOP, SMALL, FRACT]) {
      const sol = analyzeSystem(sys).solution;
      for (const o of isolationOptions(sys).filter((q) => q.possible)) {
        expect(substitutionWalk(sys, o.from, o.v)!.solution).toEqual(sol);
      }
    }
  });
  it('ends with 0 = k / 0 = 0 for parallel and coincident lines', () => {
    expect(substitutionWalk(PARALLEL, 1, 'x')!.type).toBe('none');
    expect(substitutionWalk(SAME, 1, 'x')!.type).toBe('infinite');
  });
});

describe('elimination', () => {
  it('detects equal / opposite target coefficients', () => {
    expect(targetCoefs(SMALL, 'x', 1, 2).relation).toBe('equal');
    expect(targetCoefs(SMALL, 'x', 1, -2).relation).toBe('opposite');
    expect(targetCoefs(SMALL, 'y', 1, 3).relation).toBe('opposite');
    expect(targetCoefs(SMALL, 'y', 1, 1).relation).toBe('different');
  });
  it('solves with the student multipliers and operation', () => {
    const w = eliminationWalk(SMALL, 'x', 1, 2, '-');
    expect(w.type).toBe('unique');
    expect(w.solution).toEqual({ x: frac(3), y: frac(2) });
    const w2 = eliminationWalk(SHOP, 'y', 2, 1, '-');
    expect(w2.solution).toEqual({ x: frac(5000), y: frac(2000) });
    const w3 = eliminationWalk(FRACT, 'y', 1, 1, '+');
    expect(w3.solution).toEqual({ x: frac(5, 4), y: frac(7, 4) });
  });
  it('reports a wrong operation and the special cases', () => {
    expect(eliminationWalk(SMALL, 'x', 1, 2, '+').type).toBe('not-cancelled');
    expect(eliminationWalk(PARALLEL, 'x', 2, 1, '-').type).toBe('none');
    expect(eliminationWalk(SAME, 'x', 2, 1, '-').type).toBe('infinite');
  });
  it('steps multipliers skipping zero', () => {
    expect(stepMultiplier(1, -1)).toBe(-1);
    expect(stepMultiplier(-1, 1)).toBe(1);
    expect(stepMultiplier(12, 1)).toBe(12);
  });
});

describe('graph work', () => {
  it('plots the student points and intersects their lines', () => {
    const w = computeGraphWork(SHOP, [
      ['19000/3', '9500'],
      ['9000', '4500'],
    ]);
    expect(w.allFilled).toBe(true);
    expect(w.allCorrect).toBe(true);
    expect(w.inter).toEqual({ x: frac(5000), y: frac(2000) });
    expect(nextGraphCell(w)).toBeNull();
  });
  it('accepts a rounded decimal but still plots the exact point', () => {
    const w = computeGraphWork(SHOP, [
      ['6333,33', '9500'],
      ['9000', '4500'],
    ]);
    expect(w.eqs[0].checks[0].status).toBe('approx');
    expect(w.eqs[0].points[0]).toEqual({ x: frac(19000, 3), y: frac(0) });
  });
  it('uses wrong answers for the drawn line and finds the next cell to fix', () => {
    const w = computeGraphWork(SMALL, [
      ['6', '5'],
      ['', ''],
    ]);
    expect(w.eqs[0].checks[1].status).toBe('wrong');
    expect(w.eqs[0].points[1]).toEqual({ x: frac(0), y: frac(5) });
    expect(w.allFilled).toBe(false);
    expect(nextGraphCell(w)).toEqual([0, 1]);
  });
});

describe('labels and lens grid', () => {
  it('formats exact values', () => {
    expect(fracInput(frac(19000, 3))).toBe('19000/3');
    expect(fracLabel(frac(19000, 3))).toBe('19.000/3');
    expect(fracLabel(frac(-7, 4))).toBe('−7/4');
    expect(fracLabel(frac(5000))).toBe('5.000');
  });
  it('picks a fine step that puts the point on grid lines', () => {
    expect(lensFineStep({ x: frac(5, 4), y: frac(7, 4) }, 1)).toBeCloseTo(0.25);
    expect(lensFineStep({ x: frac(5, 3), y: frac(4, 3) }, 1)).toBeCloseTo(1 / 3);
    expect(lensFineStep({ x: frac(3), y: frac(2) }, 1)).toBeCloseTo(0.2);
    expect(lensFineStep({ x: frac(5000), y: frac(2000) }, 2000)).toBeCloseTo(1000);
    expect(lensFineStep({ x: frac(1, 13), y: frac(0) }, 1)).toBeCloseTo(0.1);
  });
});

describe('comparison helpers', () => {
  it('graph method steps reach the same solution', () => {
    for (const sys of [SHOP, SMALL, FRACT]) {
      expect(graphMethodSteps(sys).solution).toEqual(analyzeSystem(sys).solution);
    }
    expect(graphMethodSteps(PARALLEL).type).toBe('none');
    expect(graphMethodSteps(SAME).type).toBe('infinite');
  });
  it('suggests small multipliers and the operation that cancels', () => {
    expect(matchMultipliers(SHOP, 'x')).toEqual({ k1: 2, k2: 3 });
    expect(matchMultipliers(SHOP, 'y')).toEqual({ k1: 2, k2: 1 });
    expect(suggestElimination(SHOP)).toEqual({ target: 'y', k1: 2, k2: 1, op: '-' });
    expect(suggestElimination(SMALL, 'y')).toEqual({ target: 'y', k1: 1, k2: 3, op: '+' });
    for (const sys of [SHOP, SMALL, FRACT]) {
      const s = suggestElimination(sys)!;
      expect(eliminationWalk(sys, s.target, s.k1, s.k2, s.op).solution).toEqual(analyzeSystem(sys).solution);
    }
  });
});

describe('compareSummaries', () => {
  const none = { graphDone: false, sub: null, subDone: false, elim: null, elimDone: false };
  it('all three methods give the same solution', () => {
    for (const sys of [SHOP, SMALL, FRACT, { eq1: { a: 0, b: 2, c: 4 }, eq2: { a: 3, b: 0, c: 6 } }, { eq1: { a: 1.5, b: 2, c: 7 }, eq2: { a: 2, b: -1, c: 2 } }]) {
      const sol = analyzeSystem(sys).solution;
      const s = compareSummaries(sys, none);
      expect(s.map((m) => m.id)).toEqual(['grafik', 'substitusi', 'eliminasi']);
      for (const m of s) expect(m.solution).toEqual(sol);
    }
  });
  it("uses the student's own elimination when finished", () => {
    const s = compareSummaries(SHOP, { ...none, elim: { target: 'x', k1: 2, k2: 3, op: '-' }, elimDone: true });
    expect(s[2].mine).toBe(true);
    expect(s[2].steps[0].tex).toContain('6x');
  });
  it('agrees on parallel and coincident systems', () => {
    expect(compareSummaries(PARALLEL, none).map((m) => m.type)).toEqual(['none', 'none', 'none']);
    expect(compareSummaries(SAME, none).map((m) => m.type)).toEqual(['infinite', 'infinite', 'infinite']);
  });
  it('scales decimal coefficients to integer multipliers', () => {
    expect(matchMultipliers({ eq1: { a: 1.5, b: 1, c: 1 }, eq2: { a: 2, b: 1, c: 1 } }, 'x')).toEqual({ k1: 4, k2: 3 });
  });
});
