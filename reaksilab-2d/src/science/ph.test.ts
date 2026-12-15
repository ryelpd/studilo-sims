import { describe, expect, it } from 'vitest';
import { bromothymol, cFromPh, dilute, ghs, litmus, mixPh, phFromC, universal } from './ph';

describe('pH core', () => {
  it('strong acid / base pH', () => {
    expect(phFromC(0.1)).toBeCloseTo(1, 2);
    expect(phFromC(-0.01)).toBeCloseTo(12, 2);
    expect(phFromC(0)).toBeCloseTo(7, 5);
  });
  it('10× dilution moves pH by 1 toward 7 and never crosses 7', () => {
    expect(dilute(1, 10)).toBeCloseTo(2, 2);
    expect(dilute(13, 10)).toBeCloseTo(12, 2);
    let p = 3;
    for (let i = 0; i < 12; i++) p = dilute(p, 10);
    expect(p).toBeLessThan(7);
    expect(p).toBeGreaterThan(6.9);
    expect(cFromPh(4.5)).toBeGreaterThan(0);
  });
  it('titration 25 mL 0.1 M HCl with 0.1 M NaOH', () => {
    expect(mixPh(0.1, 25, 0.1, 0)).toBeCloseTo(1, 2);
    expect(mixPh(0.1, 25, 0.1, 25)).toBeCloseTo(7, 3);
    expect(mixPh(0.1, 25, 0.1, 24.9)).toBeLessThan(5);
    expect(mixPh(0.1, 25, 0.1, 25.1)).toBeGreaterThan(9);
  });
  it('indicators and GHS', () => {
    expect(litmus('biru', 2).name).toBe('merah');
    expect(litmus('merah', 12).name).toBe('biru');
    expect(litmus('merah', 7).name).toContain('tetap');
    expect(universal(7).name).toBe('hijau');
    expect(bromothymol(4).name).toBe('kuning');
    expect(bromothymol(10).name).toBe('biru');
    expect(ghs(1)).toBe('korosif');
    expect(ghs(13.5)).toBe('korosif');
    expect(ghs(7)).toBe('none');
  });
});

describe('strong-base precision', () => {
  it('keeps pH 13.5 exact through cFromPh', () => {
    expect(phFromC(cFromPh(13.5))).toBeCloseTo(13.5, 6);
  });
});
