import { describe, expect, it } from 'vitest';
import { clampObject, fmtHour, materialShadow, MIRROR_F, mirrorStory, mirrorView, partOfDay, RIG, shadowRig, sizeWords, sunDirection, sunWords } from './bayangan';

describe('panggung bayangan', () => {
  it('shadow grows when the object moves toward the torch', () => {
    const near = shadowRig(-0.6, -0.3);
    const far = shadowRig(-0.6, 0.5);
    expect(near.scale).toBeGreaterThan(far.scale);
    expect(far.scale).toBeGreaterThan(1);
    expect(near.lightToObject + near.objectToScreen).toBeCloseTo(near.lightToScreen);
  });
  it('soft rim is wider when the object is near the torch', () => {
    expect(shadowRig(-0.6, -0.3).rim).toBeGreaterThan(shadowRig(-0.6, 0.5).rim);
  });
  it('object stays between lens and screen', () => {
    const lens = -0.6 + RIG.lensOffset;
    expect(clampObject(-0.6, -2)).toBeCloseTo(lens + RIG.minGap);
    expect(clampObject(-0.6, 5)).toBeCloseTo(RIG.screenX - RIG.screenGap);
  });
  it('lit circle fits the screen', () => {
    expect(shadowRig(RIG.torchMin, 0).spotR).toBeLessThan(RIG.screenH / 2);
  });
  it('kid words', () => {
    expect(sizeWords(3.04)).toBe('Bayangan 3× lebih besar dari benda');
    expect(sizeWords(2.5)).toBe('Bayangan 2,5× lebih besar dari benda');
    expect(sizeWords(1.01)).toContain('hampir sama');
  });
  it('materials: dark > frosted > clear', () => {
    const g = materialShadow('gelap').darkness;
    const b = materialShadow('buram').darkness;
    const c = materialShadow('bening').darkness;
    expect(g).toBe(1);
    expect(b).toBeGreaterThan(c);
    expect(c).toBeLessThan(0.1);
  });
});

describe('matahari', () => {
  it('sun rises in the east and sets in the west', () => {
    expect(sunDirection(7)[0]).toBeGreaterThan(0.5);
    expect(sunDirection(17)[0]).toBeLessThan(-0.5);
    expect(sunDirection(12)[1]).toBeGreaterThan(0.95);
  });
  it('shadow long in the morning, short at noon, opposite the sun', () => {
    const pagi = sunWords(7);
    const siang = sunWords(12);
    const sore = sunWords(16);
    expect(pagi.length).toBeGreaterThan(siang.length * 5);
    expect(pagi.sunSide).toBe('Timur');
    expect(pagi.shadowSide).toBe('Barat');
    expect(sore.shadowSide).toBe('Timur');
    expect(siang.lengthWord).toContain('pendek');
  });
  it('formats hours', () => {
    expect(fmtHour(7)).toBe('07.00');
    expect(fmtHour(12.5)).toBe('12.30');
    expect(partOfDay(7)).toBe('Pagi');
    expect(partOfDay(16)).toBe('Sore');
  });
});

describe('ruang cermin', () => {
  it('flat mirror: upright, same size, swapped', () => {
    const v = mirrorView('datar', 0.3);
    expect(v.text).toBe('Tegak, sama besar');
    expect(v.flipped).toBe(true);
  });
  it('convex mirror: always upright and smaller', () => {
    for (const d of [0.08, 0.3, 0.7]) {
      const v = mirrorView('cembung', d);
      expect(v.upright).toBe(true);
      expect(v.size).toBeLessThan(1);
    }
  });
  it('concave mirror: near → upright bigger, far → inverted, focus → blurry', () => {
    expect(mirrorView('cekung', 0.1).text).toBe('Tegak, lebih besar');
    expect(mirrorView('cekung', 0.6).upright).toBe(false);
    expect(mirrorView('cekung', MIRROR_F).none).toBe(true);
    expect(mirrorView('cekung', MIRROR_F * 1.05).blur).toBeGreaterThan(0.5);
    expect(mirrorView('cekung', 0.6).blur).toBe(0);
    expect(mirrorStory('cekung', 0.6)).toContain('terbalik');
  });
});
