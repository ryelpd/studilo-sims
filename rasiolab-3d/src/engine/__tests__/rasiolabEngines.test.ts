import { describe, expect, it } from 'vitest';
import { COMPARE_PAIRS } from '../../data/ratioData';
import { buildRatioTable, evaluateCafeMix, gcd, simplifyRatio } from '../ratioEngine';
import { evaluateUnitRateScenario } from '../unitRateEngine';
import { buildProportionExportPayload, solveProportion } from '../proportionEngine';

describe('RasioLab 3D Math Engines', () => {
  it('computes GCD and simplifies part-to-part & part-to-whole ratios cleanly', () => {
    expect(gcd(6, 9)).toBe(3);
    const s = simplifyRatio(6, 9);
    expect(s.gcdFactor).toBe(3);
    expect(s.simpleA).toBe(2);
    expect(s.simpleB).toBe(3);
    expect(s.whole).toBe(15);
    expect(Object.keys(COMPARE_PAIRS)).toHaveLength(4);
  });

  it('distinguishes additive (+2 -> 4:5) from multiplicative (x2 -> 4:6) in Kafe Takar', () => {
    const additive = evaluateCafeMix(4, 5, 2, 3);
    expect(additive.status).toBe('too_sweet');
    expect(additive.scaleMultiplier).toBeNull();

    const mult = evaluateCafeMix(6, 9, 2, 3);
    expect(mult.status).toBe('equivalent');
    expect(mult.scaleMultiplier).toBe(3);
    expect(mult.sweetnessPct).toBe(mult.refSweetnessPct);

    const table = buildRatioTable(4, 6);
    expect(table[0]).toEqual({ multiplier: 1, a: 2, b: 3 });
    expect(table[4]).toEqual({ multiplier: 5, a: 10, b: 15 });
  });

  it('computes unit rates accurately for shopping, speed, and garden scenarios', () => {
    const shop = evaluateUnitRateScenario('shopping', 10);
    expect(shop.leftUnitRate).toBe(4000);
    expect(shop.rightUnitRate).toBe(3500);
    expect(shop.betterSide).toBe('right');
    expect(shop.savingsOrDiff).toBe(5000);

    const speed = evaluateUnitRateScenario('speed', 1);
    expect(speed.leftUnitRate).toBe(6);
    expect(speed.rightUnitRate).toBe(7);

    const garden = evaluateUnitRateScenario('garden', 1);
    expect(garden.leftUnitRate).toBe(3);
    expect(garden.rightUnitRate).toBe(2);
    expect(garden.betterSide).toBe('left');
  });

  it('solves proportions up to 1000 with both multiplier and unit-rate paths', () => {
    const res = solveProportion(4, 12, 20, 1, 'd');
    expect(res.solvedValue).toBe(60);
    expect(res.isExactWhole).toBe(true);
    expect(res.factorSteps).toHaveLength(2);
    expect(res.unitRateSteps).toHaveLength(2);

    const payload = buildProportionExportPayload(res, 'Nadia', 'Resep Klepon');
    expect(payload.module_id).toBe('MAT-SD6-RASIO-PROPORSI-3D');
    expect(payload.proportion_sandbox.resolved_value).toBe(60);
  });
});
