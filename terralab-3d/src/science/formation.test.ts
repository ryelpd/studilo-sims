import { describe, expect, it } from 'vitest';
import { REGIONS, formSoil, yearsToProgress } from './formation';

const base = { rain: 2000, temp: 26, organisms: 60, slope: 2, parent: 'vulkanik' as const };

describe('formSoil', () => {
  it('starts as bare rock and thickens with time', () => {
    const p0 = formSoil({ ...base, years: 0 });
    expect(p0.stage).toBe('batuan');
    expect(p0.solum).toBe(0);
    const ts = [100, 500, 1000, 2000].map((years) => formSoil({ ...base, years }).solum);
    for (let i = 1; i < ts.length; i++) expect(ts[i]).toBeGreaterThan(ts[i - 1]);
  });
  it('wetter and warmer climates weather faster', () => {
    const dry = formSoil({ ...base, rain: 800, temp: 15, years: 500 });
    const wet = formSoil({ ...base, rain: 3500, temp: 30, years: 500 });
    expect(wet.progress).toBeGreaterThan(dry.progress);
  });
  it('steep slopes give a thinner solum (erosion)', () => {
    const flat = formSoil({ ...base, slope: 0, years: 1000 });
    const steep = formSoil({ ...base, slope: 35, years: 1000 });
    expect(steep.solum).toBeLessThan(flat.solum * 0.6);
  });
  it('more organisms give a thicker O horizon', () => {
    expect(formSoil({ ...base, organisms: 90, years: 800 }).O).toBeGreaterThan(formSoil({ ...base, organisms: 10, years: 800 }).O);
  });
  it('volcanic forms faster than karst; karst stays thin', () => {
    const v = formSoil({ ...REGIONS.merapi.factors, years: 1000 });
    const k = formSoil({ ...REGIONS.gunungkidul.factors, years: 1000 });
    expect(v.progress).toBeGreaterThan(k.progress);
    expect(k.solum).toBeLessThan(30);
  });
  it('peat accumulates a thick acidic O horizon', () => {
    const g = formSoil({ ...REGIONS.gambut.factors, years: 2000 });
    expect(g.O).toBeGreaterThan(g.A + g.B);
    expect(g.pH).toBeLessThan(4.5);
  });
  it('weathering shares sum to 1 and inverse time works', () => {
    const p = formSoil({ ...base, years: 700 });
    expect(p.weathering.fisik + p.weathering.kimiawi + p.weathering.biologis).toBeCloseTo(1, 6);
    const y = yearsToProgress(base, 0.5);
    expect(formSoil({ ...base, years: y }).progress).toBeCloseTo(0.5, 6);
  });
});
