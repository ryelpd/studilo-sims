import { describe, expect, it } from 'vitest';
import { HEALTHY, ORG_GROUPS, fmt, soilBiology } from './organisms';

const healthy = soilBiology({ pestisida: false, pemadatan: false });
const pest = soilBiology({ pestisida: true, pemadatan: false });
const compact = soilBiology({ pestisida: false, pemadatan: true });
const both = soilBiology({ pestisida: true, pemadatan: true });

describe('soilBiology', () => {
  it('healthy soil: full populations, ideal pores (25% air + 25% water)', () => {
    for (const g of ORG_GROUPS) expect(healthy.pop[g.id]).toBe(1);
    expect(healthy.porosity).toBe(HEALTHY.porosity);
    expect(healthy.air).toBe(25);
    expect(healthy.water).toBe(25);
    expect(healthy.decomposition).toBe(1);
    expect(healthy.halted).toBe(false);
    expect(healthy.litterWeeks).toBe(HEALTHY.litterWeeks);
    expect(healthy.infiltration).toBe(HEALTHY.infiltration);
    expect(healthy.nutrients).toEqual({ N: 1, P: 1, K: 1 });
    expect(healthy.health).toBe('sehat');
  });

  it('pesticide crashes populations (earthworms most) and halts decomposition', () => {
    for (const g of ORG_GROUPS) expect(pest.pop[g.id]).toBeLessThan(0.4);
    expect(pest.pop.cacing).toBeLessThan(pest.pop.dekomposer);
    expect(pest.halted).toBe(true);
    expect(pest.litterWeeks).toBeGreaterThan(healthy.litterWeeks * 3);
    expect(pest.biopores).toBeLessThan(healthy.biopores * 0.2);
    expect(pest.nutrients.N).toBeLessThan(0.6);
  });

  it('compaction shrinks air and water pores and slows infiltration', () => {
    expect(compact.porosity).toBeLessThan(healthy.porosity * 0.7);
    expect(compact.air).toBeLessThan(12);
    expect(compact.water).toBeLessThan(healthy.water);
    expect(compact.infiltration).toBeLessThan(healthy.infiltration * 0.2);
    expect(compact.pop.cacing).toBeLessThan(0.5);
    expect(compact.halted).toBe(true);
    // compaction hurts pores far more than pesticide does
    expect(compact.air).toBeLessThan(pest.air);
  });

  it('both disturbances are worse than either alone', () => {
    for (const g of ORG_GROUPS) {
      expect(both.pop[g.id]).toBeLessThanOrEqual(Math.min(pest.pop[g.id], compact.pop[g.id]));
    }
    expect(both.decomposition).toBeLessThan(Math.min(pest.decomposition, compact.decomposition));
    expect(both.health).toBe('rusak');
    expect(pest.health).toBe('terganggu');
    expect(compact.health).toBe('terganggu');
  });

  it('values stay in range', () => {
    for (const s of [healthy, pest, compact, both]) {
      expect(s.decomposition).toBeGreaterThanOrEqual(0);
      expect(s.decomposition).toBeLessThanOrEqual(1);
      expect(s.litterWeeks).toBeLessThanOrEqual(52);
      expect(s.air + s.water).toBeCloseTo(s.porosity, 0);
      for (const v of Object.values(s.nutrients)) {
        expect(v).toBeGreaterThan(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('fmt', () => {
  it('uses a decimal comma', () => {
    expect(fmt(12.5)).toBe('12,5');
    expect(fmt(3)).toBe('3');
  });
});
