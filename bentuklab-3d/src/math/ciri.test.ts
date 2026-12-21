import { describe, expect, it } from 'vitest';
import { INSPECT_FLATS } from './shapes';
import { SOLIDS, SOLID } from './solids';
import { boxNetExtent, coneHalfAngle, coneNet, faceOrder, hasNet, netSentence, flatCountSentence, flatCountTotal, normDeg, poseNote, posePoints, solidCountSentence, solidCountTotal } from './ciri';

describe('1A flat shapes', () => {
  it('counts sides and corners', () => {
    expect(flatCountTotal('segitiga', 'sisi')).toBe(3);
    expect(flatCountTotal('segi_enam', 'sudut')).toBe(6);
    expect(flatCountTotal('lingkaran', 'sisi')).toBe(1);
    expect(flatCountTotal('lingkaran', 'sudut')).toBe(0);
  });
  it('says the right sentence', () => {
    expect(flatCountSentence('segitiga', 'sisi')).toBe('Segitiga punya 3 sisi lurus!');
    expect(flatCountSentence('lingkaran', 'sisi')).toContain('sisi lengkung');
    expect(flatCountSentence('lingkaran', 'sudut')).toContain('tidak punya sudut');
    for (const id of INSPECT_FLATS) expect(flatCountSentence(id, 'sudut').length).toBeGreaterThan(10);
  });
  it('keeps the name after turning', () => {
    expect(poseNote('segitiga', 0, false)).toBeNull();
    expect(poseNote('segitiga', 45, false)).toBe('Bentuknya tetap segitiga, hanya posisinya miring.');
    expect(poseNote('persegi', 360, true)).toContain('terbalik');
    expect(poseNote('lingkaran', 90, false)).toContain('tetap lingkaran');
    expect(normDeg(-45)).toBe(315);
  });
  it('flips a triangle upside down', () => {
    const up = posePoints('segitiga', 0, 0, 100, 0, 1);
    const down = posePoints('segitiga', 0, 0, 100, 0, -1);
    expect(up[0][1]).toBeLessThan(0);
    expect(down[0][1]).toBeGreaterThan(0);
  });
});

describe('1B solids', () => {
  it('counts match the data', () => {
    for (const id of SOLIDS) {
      const s = SOLID[id];
      expect(solidCountTotal(id, 'sisi')).toBe(faceOrder(id).length);
      expect(solidCountTotal(id, 'sisi')).toBe(s.sisiDatar + s.sisiLengkung);
    }
    expect(solidCountTotal('kubus', 'rusuk')).toBe(12);
    expect(solidCountTotal('kerucut', 'titik')).toBe(1);
    expect(solidCountTotal('bola', 'rusuk')).toBe(0);
  });
  it('sentences', () => {
    expect(solidCountSentence('tabung', 'sisi')).toBe('Tabung punya 2 sisi datar dan 1 sisi lengkung!');
    expect(solidCountSentence('bola', 'titik')).toContain('tidak punya');
    expect(solidCountSentence('kerucut', 'titik')).toContain('titik puncak');
  });
  it('limas', () => {
    expect(solidCountTotal('limas_segiempat', 'sisi')).toBe(5);
    expect(solidCountTotal('limas_segiempat', 'rusuk')).toBe(8);
    expect(solidCountTotal('limas_segiempat', 'titik')).toBe(5);
    expect(faceOrder('limas_segienam')).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(solidCountSentence('limas_segitiga', 'sisi')).toBe('Limas Segitiga punya 4 sisi datar: 3 segitiga dan 1 alas segitiga!');
    expect(netSentence('limas_segilima')).toBe('Jaring limas segilima: 1 alas segilima dan 5 segitiga.');
    expect(hasNet('limas_segitiga')).toBe(true);
  });
  it('nets', () => {
    expect(boxNetExtent(1, 1, 1).x).toBe(3);
    const { s, theta } = coneNet(0.55, 1.25);
    expect(s).toBeCloseTo(1.3657, 3);
    expect(theta).toBeLessThan(Math.PI * 2);
    expect(coneHalfAngle(theta, theta)).toBeCloseTo(Math.PI / 2, 5);
    expect(Math.sin(coneHalfAngle(theta, Math.PI * 2)) * s).toBeCloseTo(0.55, 5);
  });
});
