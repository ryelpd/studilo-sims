import { describe, expect, it } from 'vitest';
import { SPECTRUM } from './optics';
import { explainColor, isDark, isDim, seenLabel, newtonSeen, newtonSpeedWord, PRISM, seenBeam, seenName, traceDrop, tracePrism, waterIndex } from './warna';

describe('prism bench', () => {
  it('slider 0 gives a full Me-Ji-Ku-Hi-Bi-Ni-U band on the screen, red least bent', () => {
    const t = tracePrism(0);
    expect(t.status).toBe('pelangi');
    const across = t.rays.map((r) => r.across);
    // monotonic order across the screen
    const dir = Math.sign(across[6] - across[0]);
    for (let i = 1; i < 7; i++) expect(Math.sign(across[i] - across[i - 1])).toBe(dir);
    // band is a few centimetres wide
    expect(Math.abs(across[6] - across[0])).toBeGreaterThan(0.05);
    expect(Math.abs(across[6] - across[0])).toBeLessThan(0.3);
  });
  it('turning the prism far one way reflects the light inside', () => {
    expect(tracePrism(30).status).toBe('pantul');
    expect(tracePrism(30).rays.every((r) => r.tir > 0)).toBe(true);
  });
  it('a middle angle splits only part of the colours', () => {
    expect(['sebagian', 'pantul']).toContain(tracePrism(15).status);
  });
  it('the range of good angles is wide enough to find', () => {
    let ok = 0;
    for (let a = PRISM.minDeg; a <= PRISM.maxDeg; a += 5) if (tracePrism(a).status === 'pelangi') ok++;
    expect(ok).toBeGreaterThanOrEqual(5);
  });
});

describe('raindrop', () => {
  it('sends red back at ~42° and violet at a smaller angle', () => {
    const red = traceDrop(waterIndex(SPECTRUM[0].nm));
    const violet = traceDrop(waterIndex(SPECTRUM[6].nm));
    expect(red.angle).toBeGreaterThan(38);
    expect(red.angle).toBeLessThan(45);
    expect(violet.angle).toBeLessThan(red.angle);
  });
});

describe('newton disc', () => {
  it('describes speed and blending', () => {
    expect(newtonSpeedWord(0)).toBe('Diam');
    expect(newtonSpeedWord(1)).toBe('Pelan');
    expect(newtonSeen(1)).toMatch(/jelas/);
    expect(newtonSeen(13)).toMatch(/putih/);
  });
});

describe('object colours', () => {
  it('red apple goes dark under green light, stays red under red light', () => {
    expect(seenName('apel', 'putih')).toBe('Merah');
    expect(seenName('apel', 'merah')).toBe('Merah');
    expect(isDark('apel', 'hijau')).toBe(true);
    expect(explainColor('apel', 'hijau')).toMatch(/tidak punya warna merah/);
    expect(seenBeam('apel', 'hijau').dark).toBe(true);
  });
  it('white paper takes the colour of the light', () => {
    expect(seenName('kertas', 'putih')).toBe('Putih');
    expect(seenName('kertas', 'biru')).toBe('Biru');
    expect(seenBeam('kertas', 'putih').hex).toBe('#ffffff');
  });
  it('leaf under blue and block under red look dark', () => {
    expect(isDark('daun', 'biru')).toBe(true);
    expect(isDark('balok', 'merah')).toBe(true);
  });
  it('blue block under green light looks dim green', () => {
    expect(isDim('balok', 'hijau')).toBe(true);
    expect(seenLabel('balok', 'hijau')).toBe('Hijau redup');
    expect(seenLabel('apel', 'putih')).toBe('Merah');
  });
});
