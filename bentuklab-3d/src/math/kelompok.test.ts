import { describe, expect, it } from 'vitest';
import { BINS, RULES, SETS, SIZE_GAP, binCounts, binOf, firstBreak, fits, isSorted, podiumNote, randomSizes } from './kelompok';
import { SOLIDS } from './solids';

describe('rak kelompok', () => {
  it('every solid has exactly one bin under each rule', () => {
    for (const r of RULES) for (const s of SOLIDS) expect(BINS[r].filter((b) => fits(r, b.id, s))).toHaveLength(1);
  });
  it('sorts by sides and rolling', () => {
    expect(binOf('sisi', 'kubus')).toBe('datar');
    expect(binOf('sisi', 'tabung')).toBe('lengkung');
    expect(binOf('sifat', 'bola')).toBe('gelinding');
    expect(binOf('sifat', 'balok')).toBe('diam');
  });
  it('sets have 8–12 objects, unique ids, every shape bin used, ≤3 per shape bin', () => {
    for (const set of SETS) {
      expect(set.length).toBeGreaterThanOrEqual(8);
      expect(set.length).toBeLessThanOrEqual(12);
      expect(new Set(set.map((i) => i.uid)).size).toBe(set.length);
      for (const b of BINS.bentuk) {
        const c = set.filter((i) => binOf('bentuk', i.solid) === b.id).length;
        expect(c).toBeGreaterThan(0);
        expect(c).toBeLessThanOrEqual(3);
      }
    }
  });
  it('limas: Limas bin, flat sides only, does not roll', () => {
    expect(BINS.bentuk).toHaveLength(6);
    for (const s of ['limas_segitiga', 'limas_segiempat', 'limas_segilima', 'limas_segienam'] as const) {
      expect(binOf('bentuk', s)).toBe('limas');
      expect(binOf('sisi', s)).toBe('datar');
      expect(binOf('sifat', s)).toBe('diam');
    }
  });
  it('counts bins', () => {
    expect(binCounts('sisi', { a: 'datar', b: 'datar', c: 'lengkung', d: null })).toEqual({ datar: 2, lengkung: 1 });
  });
});

describe('podium urutkan', () => {
  it('random sizes are distinct, spaced and not already sorted', () => {
    for (let seed = 1; seed < 60; seed++) {
      for (const n of [3, 4, 5]) {
        const s = randomSizes(n, seed);
        expect(s).toHaveLength(n);
        const sorted = [...s].sort((a, b) => a - b);
        for (let i = 1; i < n; i++) expect(sorted[i] - sorted[i - 1]).toBeGreaterThanOrEqual(SIZE_GAP - 0.002);
        expect(isSorted(s, 'naik') || isSorted(s, 'turun')).toBe(false);
      }
    }
  });
  it('finds the first break', () => {
    expect(firstBreak([1, 2, 3], 'naik')).toBeNull();
    expect(firstBreak([1, 3, 2], 'naik')).toBe(1);
    expect(firstBreak([1, null, 0.5], 'naik')).toBeNull();
    expect(firstBreak([3, 2, 1], 'turun')).toBeNull();
  });
  it('notes stay neutral', () => {
    const n = podiumNote([1, 0.8, null], 'naik', true);
    expect(n).toContain('garis');
    expect(n.toLowerCase()).not.toContain('salah');
    expect(podiumNote([0.6, 0.8, 1], 'naik', true)).toContain('anak tangga');
  });
});
