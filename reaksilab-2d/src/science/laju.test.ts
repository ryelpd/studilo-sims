import { describe, expect, it } from 'vitest';
import {
  EA_H2O2,
  K_REF,
  TARGET_ML,
  arrhenius,
  averageRate,
  beakerResult,
  boltzmannFraction,
  collisionIndex,
  hclInExcess,
  kRate,
  mbTail,
  sampleEnergy,
  pmax,
  rateAt,
  timeToVolume,
  visualEffectiveFraction,
  visualSpeed,
  volumeAt,
  type Setup,
} from './laju';

const base: Setup = { form: 'bongkahan', hclM: 1, tempC: 25, catalyst: 'tanpa' };

describe('P(t) = Pmax(1 − e^(−kt))', () => {
  it('starts at 0, approaches Pmax, never exceeds it', () => {
    expect(volumeAt(0, 0.1, 60)).toBe(0);
    expect(volumeAt(1000, 0.1, 60)).toBeCloseTo(60, 6);
    for (let t = 0; t < 200; t += 7) expect(volumeAt(t, 0.05, 60)).toBeLessThanOrEqual(60);
  });
  it('is steep at the start and flattens (not linear)', () => {
    const k = 0.05;
    expect(rateAt(0, k, 60)).toBeCloseTo(3, 6);
    expect(rateAt(30, k, 60)).toBeLessThan(rateAt(0, k, 60) / 4);
    const first = volumeAt(10, k, 60) - volumeAt(0, k, 60);
    const later = volumeAt(60, k, 60) - volumeAt(50, k, 60);
    expect(first).toBeGreaterThan(later * 5);
  });
  it('timeToVolume inverts volumeAt', () => {
    const t = timeToVolume(50, 0.07, 61);
    expect(volumeAt(t, 0.07, 61)).toBeCloseTo(50, 6);
    expect(timeToVolume(70, 0.07, 61)).toBe(Infinity);
    expect(averageRate(50, 0.07, 61)).toBeCloseTo(50 / t, 6);
  });
});

describe('CaCO3 + 2HCl → CaCl2 + H2O + CO2', () => {
  it('0,25 g marble gives ≈ 61 mL CO2 with HCl in excess at every concentration', () => {
    expect(pmax('caco3_hcl', 1)).toBeCloseTo(61.2, 0);
    for (const m of [0.5, 1, 2]) {
      expect(hclInExcess(m)).toBe(true);
      expect(pmax('caco3_hcl', m)).toBeCloseTo(pmax('caco3_hcl', 1), 6);
    }
  });
  it('matches the PRD example (bongkahan 0,045 s⁻¹ ≈ 38 s; serbuk 0,16 s⁻¹ ≈ 11 s to 50 mL)', () => {
    const a = beakerResult('caco3_hcl', base);
    const b = beakerResult('caco3_hcl', { ...base, form: 'serbuk_halus' });
    expect(a.k).toBeCloseTo(K_REF, 6);
    expect(a.t50).toBeGreaterThan(35);
    expect(a.t50).toBeLessThan(41);
    expect(b.k).toBeCloseTo(0.16, 2);
    expect(b.t50).toBeGreaterThan(9.5);
    expect(b.t50).toBeLessThan(12);
  });
  it('rate rises with concentration (first order in HCl)', () => {
    const k05 = kRate('caco3_hcl', { ...base, hclM: 0.5 });
    const k2 = kRate('caco3_hcl', { ...base, hclM: 2 });
    expect(k2 / k05).toBeCloseTo(4, 6);
  });
  it('rate rises with surface area: bongkahan < kepingan < serbuk halus', () => {
    const k = (form: Setup['form']) => kRate('caco3_hcl', { ...base, form });
    expect(k('bongkahan')).toBeLessThan(k('kepingan'));
    expect(k('kepingan')).toBeLessThan(k('serbuk_halus'));
  });
  it('rate about doubles per +10 °C near room temperature (Arrhenius)', () => {
    const r = arrhenius(35, 53_000);
    expect(r).toBeGreaterThan(1.85);
    expect(r).toBeLessThan(2.15);
    expect(kRate('caco3_hcl', { ...base, tempC: 70 })).toBeGreaterThan(10 * kRate('caco3_hcl', base));
    expect(kRate('caco3_hcl', { ...base, tempC: 20 })).toBeLessThan(kRate('caco3_hcl', base));
  });
});

describe('2H2O2 → 2H2O + O2 with a catalyst', () => {
  const h = (catalyst: Setup['catalyst']) => beakerResult('h2o2', { ...base, catalyst });
  it('gives ≈ 65 mL O2 (fits the 80 mL syringe)', () => {
    expect(pmax('h2o2')).toBeGreaterThan(60);
    expect(pmax('h2o2')).toBeLessThan(80);
  });
  it('a catalyst lowers Ea and speeds the reaction enormously', () => {
    expect(EA_H2O2.MnO2).toBeLessThan(EA_H2O2.KI);
    expect(EA_H2O2.KI).toBeLessThan(EA_H2O2.tanpa);
    expect(h('tanpa').t50).toBeGreaterThan(3600); // practically no gas without a catalyst
    expect(h('KI').t50).toBeLessThan(60);
    expect(h('MnO2').t50).toBeLessThan(h('KI').t50);
  });
  it('only Ea changes: same total gas with or without a catalyst', () => {
    expect(h('MnO2').pmax).toBeCloseTo(h('tanpa').pmax, 9);
  });
});

describe('collision theory', () => {
  it('collision frequency grows with concentration, surface and temperature', () => {
    expect(collisionIndex('caco3_hcl', { ...base, hclM: 2 })).toBeGreaterThan(collisionIndex('caco3_hcl', base));
    expect(collisionIndex('caco3_hcl', { ...base, form: 'serbuk_halus' })).toBeGreaterThan(collisionIndex('caco3_hcl', base));
    expect(collisionIndex('caco3_hcl', { ...base, tempC: 60 })).toBeGreaterThan(collisionIndex('caco3_hcl', base));
  });
  it('temperature raises the share of collisions above Ea much more than the collision count', () => {
    const fc = collisionIndex('caco3_hcl', { ...base, tempC: 35 }) / collisionIndex('caco3_hcl', base);
    const fe = boltzmannFraction(53_000, 35) / boltzmannFraction(53_000, 25);
    expect(fc).toBeLessThan(1.02);
    expect(fe).toBeGreaterThan(1.8);
  });
  it('visual lens model keeps the trends', () => {
    expect(visualEffectiveFraction('caco3_hcl', { ...base, tempC: 35 }) / visualEffectiveFraction('caco3_hcl', base)).toBeGreaterThan(1.7);
    expect(visualSpeed(70)).toBeGreaterThan(visualSpeed(25));
    const f = (c: Setup['catalyst']) => visualEffectiveFraction('h2o2', { ...base, catalyst: c });
    expect(f('MnO2')).toBeGreaterThan(f('KI'));
    expect(f('KI')).toBeGreaterThan(20 * f('tanpa'));
  });
  it('Maxwell–Boltzmann tail matches sampled energies', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const n = 20000;
    let above = 0;
    for (let i = 0; i < n; i++) if (sampleEnergy(0.4, rnd) >= 1) above++;
    expect(above / n).toBeCloseTo(mbTail(1, 0.4), 1);
    expect(mbTail(0, 0.4)).toBeCloseTo(1, 6);
  });
  it('the 50 mL mark is below Pmax for both reactions', () => {
    expect(TARGET_ML).toBeLessThan(pmax('caco3_hcl', 1));
    expect(TARGET_ML).toBeLessThan(pmax('h2o2'));
  });
});
