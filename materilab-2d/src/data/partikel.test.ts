import { describe, expect, it } from 'vitest';
import { SAMPLES, SAMPLES_BY_KIND, combine, heatOutcome, lensSpecies, magnetOutcome, ratioSpecies, reactantAtoms } from './partikel';

describe('perbandingan tetap senyawa', () => {
  it('H₂O at exactly 2 : 1 leaves nothing over', () => {
    const c = combine('H2O', 2, 39);
    expect(c).toMatchObject({ a: 26, b: 13, products: 13, leftA: 0, leftB: 0, exact: true });
  });
  it('extra hydrogen stays as unbound H₂, water is still 2 : 1', () => {
    const c = combine('H2O', 3, 40);
    expect(c.products).toBe(10);
    expect(c.leftA).toBe(10);
    expect(c.leftMolA).toBe(5);
    expect(c.leftB).toBe(0);
    expect(c.exact).toBe(false);
  });
  it('extra oxygen stays as O₂', () => {
    const c = combine('H2O', 1, 24);
    expect(c.products).toBe(6);
    expect(c.leftB).toBe(6);
    expect(c.leftMolB).toBe(3);
  });
  it('NaCl is 1 : 1 and CO₂ is 1 : 2', () => {
    expect(combine('NaCl', 1, 48).exact).toBe(true);
    expect(combine('CO2', 0.5, 27).exact).toBe(true);
    const co = combine('CO2', 1, 24);
    expect(co.products).toBe(6);
    expect(co.leftA).toBe(6); // 6 C left
  });
  it('reactantAtoms keeps the asked ratio', () => {
    const [a, b] = reactantAtoms(2, 39);
    expect(a / b).toBeCloseTo(2);
  });
  it('a changed ratio shows product + leftover particles in the lens', () => {
    const sp = ratioSpecies('H2O', 3);
    expect(sp.map((x) => x.mol)).toEqual(['H2O', 'H2']);
  });
});

describe('uji fisik', () => {
  it('magnet separates iron from sulfur only while it is a mixture', () => {
    expect(magnetOutcome('besibelerang', false).verdict).toBe('Terpisah secara fisik');
    expect(magnetOutcome('besibelerang', true).title).toMatch(/Tidak tertarik/);
    expect(magnetOutcome('Fe', false).title).toBe('Tertarik magnet');
    expect(magnetOutcome('NaCl', false).title).toMatch(/Tidak/);
  });
  it('heating separates salt water physically but cannot decompose compounds', () => {
    expect(heatOutcome('airgaram', false).verdict).toBe('Terpisah secara fisik');
    for (const id of SAMPLES_BY_KIND.senyawa) expect(heatOutcome(id, false).verdict).toBe('Tidak terurai');
    expect(heatOutcome('besibelerang', false).verdict).toBe('Perubahan kimia');
  });
  it('only iron-bearing samples are magnetic', () => {
    expect(Object.values(SAMPLES).filter((s) => s.magnetic).map((s) => s.id)).toEqual(['Fe', 'besibelerang']);
  });
});

describe('lensa partikel', () => {
  it('every sample has particles', () => {
    for (const id of Object.keys(SAMPLES) as Array<keyof typeof SAMPLES>) {
      const sp = lensSpecies(id, { ratio: 0.5, heated: false, reacted: false, magnetPulled: 0 });
      expect(sp.length).toBeGreaterThan(0);
      expect(sp.every((x) => x.count >= 0)).toBe(true);
    }
  });
  it('FeS is a strict alternating lattice; Fe + S a grain mixture', () => {
    expect(lensSpecies('besibelerang', { ratio: 0.5, heated: false, reacted: true, magnetPulled: 0 })[0].mix).toMatchObject({ alt: 'S', frac: 0.5 });
    expect(lensSpecies('besibelerang', { ratio: 0.5, heated: false, reacted: false, magnetPulled: 0 })[0].mix?.grain).toBeGreaterThan(0);
  });
});
