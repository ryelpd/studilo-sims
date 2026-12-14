import { describe, expect, it } from 'vitest';
import { div, frac, fracTex, fromNumber, fracText } from './fraction';
import {
  CASE_PRESETS,
  analyzeSystem,
  eliminate,
  eliminationSteps,
  eqText,
  intercepts,
  isolate,
  satisfies,
  substitutionSteps,
  suggestMultipliers,
} from './spldv';

const SHOP = { eq1: { a: 3, b: 2, c: 19000 }, eq2: { a: 2, b: 4, c: 18000 } };

describe('fraction', () => {
  it('reduces and normalises sign', () => {
    expect(frac(6, -8)).toEqual({ n: -3, d: 4 });
    expect(fromNumber(0.25)).toEqual({ n: 1, d: 4 });
    expect(fromNumber(-1.5)).toEqual({ n: -3, d: 2 });
    expect(fracText(div(frac(1), frac(3)))).toBe('1/3');
    expect(fracTex(frac(-5, 7))).toBe('-\\frac{5}{7}');
  });
});

describe('analyzeSystem', () => {
  it('solves the PRD school-shop example exactly', () => {
    const r = analyzeSystem(SHOP);
    expect(r.type).toBe('unique');
    expect(r.D).toEqual({ n: 8, d: 1 });
    expect(r.solution).toEqual({ x: { n: 5000, d: 1 }, y: { n: 2000, d: 1 } });
  });

  it('keeps exact fractions such as 1/3 and 5/7', () => {
    const r = analyzeSystem({ eq1: { a: 3, b: 0, c: 1 }, eq2: { a: 0, b: 7, c: 5 } });
    expect(r.solution).toEqual({ x: { n: 1, d: 3 }, y: { n: 5, d: 7 } });
  });

  it('classifies the three case presets', () => {
    expect(analyzeSystem(CASE_PRESETS.unique).type).toBe('unique');
    expect(analyzeSystem(CASE_PRESETS.none).type).toBe('none');
    expect(analyzeSystem(CASE_PRESETS.infinite).type).toBe('infinite');
  });

  it('reports undefined ratios when a coefficient of eq2 is 0', () => {
    const r = analyzeSystem({ eq1: { a: 1, b: 1, c: 2 }, eq2: { a: 0, b: 1, c: 1 } });
    expect(r.ratios.a.value).toBeNull();
    expect(r.type).toBe('unique');
  });

  it('flags degenerate equations', () => {
    expect(analyzeSystem({ eq1: { a: 0, b: 0, c: 2 }, eq2: { a: 1, b: 1, c: 1 } }).type).toBe('degenerate');
  });

  it('handles decimal coefficients', () => {
    const r = analyzeSystem({ eq1: { a: 0.5, b: 1, c: 3 }, eq2: { a: 1, b: -1, c: 0 } });
    expect(r.solution).toEqual({ x: { n: 2, d: 1 }, y: { n: 2, d: 1 } });
  });
});

describe('helpers', () => {
  it('formats equations', () => {
    expect(eqText({ a: 3, b: 2, c: 19000 })).toBe('3x + 2y = 19000');
    expect(eqText({ a: 1, b: -1, c: 1 })).toBe('x - y = 1');
    expect(eqText({ a: 0, b: -2, c: 4 })).toBe('-2y = 4');
  });

  it('computes intercepts', () => {
    const i = intercepts({ a: 3, b: 2, c: 19000 });
    expect(i.x).toEqual({ n: 19000, d: 3 });
    expect(i.y).toEqual({ n: 9500, d: 1 });
    expect(intercepts({ a: 0, b: 2, c: 4 }).x).toBeNull();
  });

  it('checks the probe point', () => {
    expect(satisfies(SHOP.eq1, 5000, 2000)).toBe(true);
    expect(satisfies(SHOP.eq1, 5000, 2001)).toBe(false);
  });
});

describe('substitution', () => {
  it('isolates a variable', () => {
    const iso = isolate(SHOP, 1, 'y')!;
    expect(iso.k).toEqual({ n: -3, d: 2 });
    expect(iso.m).toEqual({ n: 9500, d: 1 });
  });

  it('reaches the same solution from every starting choice', () => {
    for (const from of [1, 2] as const)
      for (const v of ['x', 'y'] as const) {
        const r = substitutionSteps(SHOP, from, v)!;
        expect(r.type).toBe('unique');
        expect(r.solution).toEqual({ x: { n: 5000, d: 1 }, y: { n: 2000, d: 1 } });
      }
  });

  it('detects parallel and coincident systems', () => {
    expect(substitutionSteps(CASE_PRESETS.none, 1, 'x')!.type).toBe('none');
    expect(substitutionSteps(CASE_PRESETS.infinite, 1, 'x')!.type).toBe('infinite');
  });
});

describe('elimination', () => {
  it('suggests lcm multipliers', () => {
    expect(suggestMultipliers(SHOP, 'x')).toEqual({ k1: 2, k2: 3 });
    expect(suggestMultipliers(SHOP, 'y')).toEqual({ k1: 2, k2: 1 });
  });

  it('cancels the target variable with the right operation', () => {
    const r = eliminate(SHOP, 'x', 2, 3, '-');
    expect(r.cancelled).toBe(true);
    expect(r.recommendedOp).toBe('-');
    expect(r.combined.b).toEqual({ n: -8, d: 1 });
    expect(eliminate(SHOP, 'x', 2, 3, '+').cancelled).toBe(false);
    expect(eliminate(CASE_PRESETS.unique, 'y', 1, 1, '+').cancelled).toBe(true);
  });

  it('matches the Cramer solution', () => {
    for (const t of ['x', 'y'] as const) {
      expect(eliminationSteps(SHOP, t)!.solution).toEqual({ x: { n: 5000, d: 1 }, y: { n: 2000, d: 1 } });
    }
    expect(eliminationSteps(CASE_PRESETS.none, 'x')!.type).toBe('none');
  });
});
