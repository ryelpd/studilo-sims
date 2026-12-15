import { describe, expect, it } from 'vitest';
import { REACTIONS, appleBrowning, balanceReport, blendHex, caoDeltaT, caoTemp, getReaction, heatWater, mgLeft, mixTemp, permanganateLeft, sideAtoms, startCoefs, subscriptLesson, suspended, syrupFraction } from './ciri';

describe('reaction library', () => {
  it('every stored balanced set really balances and is the simplest', () => {
    for (const rx of REACTIONS) {
      const r = balanceReport(rx, rx.balanced);
      expect(r.balanced, rx.id).toBe(true);
      expect(r.simplest, rx.id).toBe(true);
      expect(r.massLeft).toBeCloseTo(r.massRight, 6);
    }
  });

  it('Mg + 2HCl → MgCl2 + H2 (PRD m1_equation_balancer)', () => {
    const rx = getReaction('mg_hcl');
    expect(rx.balanced).toEqual([1, 2, 1, 1]);
    expect(rx.reactants.map((s) => s.state)).toEqual(['s', 'aq']);
    expect(rx.products.map((s) => s.state)).toEqual(['aq', 'g']);
  });

  it('start coefficients (all 1) are not balanced for Mg + HCl', () => {
    const rx = getReaction('mg_hcl');
    const r = balanceReport(rx, startCoefs(rx));
    expect(r.balanced).toBe(false);
    expect(r.elements.find((e) => e.el === 'Cl')).toMatchObject({ left: 1, right: 2, ok: false });
  });

  it('a multiple of the balanced set is balanced but not simplest', () => {
    const rx = getReaction('h2_o2');
    const r = balanceReport(rx, [4, 2, 4]);
    expect(r.balanced).toBe(true);
    expect(r.simplest).toBe(false);
  });

  it('counts atoms with parentheses', () => {
    expect(sideAtoms([{ f: 'Pb(NO3)2', state: 'aq', name: '' }], [1])).toEqual({ Pb: 1, N: 2, O: 6 });
    expect(sideAtoms([{ f: 'Ca(OH)2', state: 'aq', name: '' }], [3])).toEqual({ Ca: 3, O: 6, H: 6 });
  });

  it('changing an index makes another substance', () => {
    expect(subscriptLesson('H2O').changed).toBe('H2O2');
    expect(subscriptLesson('CO2').changed).toBe('CO');
  });
});

describe('1A observation models', () => {
  it('Mg ribbon shrinks monotonically', () => {
    expect(mgLeft(0)).toBe(1);
    expect(mgLeft(10)).toBeLessThan(mgLeft(5));
    expect(mgLeft(60)).toBeLessThan(0.01);
  });
  it('water on a Bunsen never exceeds 100 °C', () => {
    expect(heatWater(25, 5)).toBe(55);
    expect(heatWater(25, 100)).toBe(100);
  });
  it('quicklime slaking heats 50 g water from 25 °C to about 80 °C with 10 g CaO', () => {
    expect(caoDeltaT(10, 50)).toBeCloseTo(55.5, 0);
    expect(caoTemp(25, 10, 50, 60)).toBeGreaterThan(79);
    expect(caoTemp(25, 10, 50, 60)).toBeLessThanOrEqual(100);
  });
  it('mixing hot and cold water gives the weighted mean (no new substance)', () => {
    expect(mixTemp(50, 80, 50, 20)).toBe(50);
  });
  it('permanganate decolourises in an S-shape', () => {
    expect(permanganateLeft(0)).toBe(1);
    expect(permanganateLeft(3)).toBeGreaterThan(0.85);
    expect(permanganateLeft(14)).toBeLessThan(0.02);
  });
  it('sand settles and syrup only dilutes', () => {
    expect(suspended(0, 3)).toBe(1);
    expect(suspended(12, 3)).toBeLessThan(0.02);
    expect(syrupFraction(10, 90)).toBeCloseTo(0.1);
    expect(appleBrowning(60)).toBeGreaterThan(0.9);
  });
  it('blends colours', () => {
    expect(blendHex('#000000', '#ffffff', 0.5)).toBe('#808080');
  });
});
