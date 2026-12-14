import { describe, expect, it } from 'vitest';
import { DEFAULT_CFG, buildEvent, eventOutcomes, sampleSpace, type DeviceCfg } from './devices';
import { mulberry32 } from './random';
import { N_MAX, N_MIN, clampN, compareEvents, dotGrid, expectedFrequency, hitsAt, ratioIsRounded, ratioText, simulate } from './teoretis';

const cfg = (patch: Partial<DeviceCfg>): DeviceCfg => ({ ...DEFAULT_CFG, ...patch });

describe('compareEvents', () => {
  it('2 dice: sum 7 vs sum 2 → A, 6 times', () => {
    const c = compareEvents(6, 1, 36);
    expect(c.verdict).toBe('A');
    expect(c.pA).toBeCloseTo(1 / 6);
    expect(c.pB).toBeCloseTo(1 / 36);
    expect(c.ratio).toEqual([6, 1]);
    expect(ratioText(c)).toBe('6');
    expect(ratioIsRounded(c)).toBe(false);
  });
  it('B larger, non-integer ratio', () => {
    const c = compareEvents(3, 7, 36);
    expect(c.verdict).toBe('B');
    expect(c.ratio).toEqual([7, 3]);
    expect(ratioText(c)).toBe('2,33');
    expect(ratioIsRounded(c)).toBe(true);
  });
  it('ratio 3/2 is exactly 1,5', () => {
    const c = compareEvents(6, 4, 36);
    expect(ratioText(c)).toBe('1,5');
    expect(ratioIsRounded(c)).toBe(false);
  });
  it('equal and zero cases', () => {
    expect(compareEvents(3, 3, 6).verdict).toBe('sama');
    expect(compareEvents(3, 3, 6).ratioValue).toBe(1);
    const z = compareEvents(0, 2, 6);
    expect(z.verdict).toBe('B');
    expect(z.ratio).toBeNull();
    expect(ratioText(z)).toBeNull();
    const zz = compareEvents(0, 0, 6);
    expect(zz.verdict).toBe('sama');
    expect(zz.ratio).toBeNull();
  });
});

describe('expectedFrequency', () => {
  it('1/6 × 300 = 50', () => {
    const e = expectedFrequency(1, 6, 300);
    expect(e.isInteger).toBe(true);
    expect(e.value).toBe(50);
    expect(e.frac).toEqual([50, 1]);
  });
  it('6/36 × 300 = 50 (unsimplified P)', () => {
    expect(expectedFrequency(6, 36, 300).value).toBe(50);
  });
  it('1/36 × 300 = 25/3 ≈ 8', () => {
    const e = expectedFrequency(1, 36, 300);
    expect(e.isInteger).toBe(false);
    expect(e.frac).toEqual([25, 3]);
    expect(e.rounded).toBe(8);
  });
  it('impossible and certain events', () => {
    expect(expectedFrequency(0, 6, 120).value).toBe(0);
    expect(expectedFrequency(6, 6, 120).value).toBe(120);
    expect(expectedFrequency(1, 0, 120).value).toBe(0);
  });
});

describe('simulate', () => {
  const two = cfg({ kind: 'dadu', dadu: { count: 2, sides: 6 } });
  const ev = buildEvent(two, { q: 'jumlah', rel: 'eq', v: 7 });

  it('returns n outcomes, consistent counts and cumulative hits', () => {
    const r = simulate(two, 600, mulberry32(7), ev.test);
    expect(r.n).toBe(600);
    expect(r.outcomes).toHaveLength(600);
    expect(Object.values(r.counts).reduce((a, b) => a + b, 0)).toBe(600);
    expect(r.hits).toBe(r.outcomes.filter(ev.test).length);
    expect(r.cumHits[599]).toBe(r.hits);
    expect(hitsAt(r, 0)).toBe(0);
    expect(hitsAt(r, 600)).toBe(r.hits);
    expect(hitsAt(r, 10_000)).toBe(r.hits);
    for (let i = 1; i < 600; i++) expect(r.cumHits[i] - r.cumHits[i - 1]).toBeGreaterThanOrEqual(0);
  });

  it('is deterministic for a seeded rng', () => {
    const a = simulate(two, 120, mulberry32(42), ev.test);
    const b = simulate(two, 120, mulberry32(42), ev.test);
    expect(a.outcomes.map((o) => o.id)).toEqual(b.outcomes.map((o) => o.id));
  });

  it('relative frequency approaches P(A) for large n', () => {
    const r = simulate(two, 1200, mulberry32(2024), ev.test);
    expect(Math.abs(r.hits / 1200 - 1 / 6)).toBeLessThan(0.04);
  });

  it('only produces outcomes of the sample space (marbles without replacement)', () => {
    const counts = { ...DEFAULT_CFG.kelereng.counts, merah: 2, biru: 1, hijau: 0 };
    const m = cfg({ kind: 'kelereng', kelereng: { counts, draws: 2, replace: false } });
    const ids = new Set(sampleSpace(m).map((o) => o.id));
    const r = simulate(m, 300, mulberry32(3), () => true);
    expect(r.hits).toBe(300);
    expect(Object.keys(r.counts).every((id) => ids.has(id))).toBe(true);
  });

  it('impossible event is never hit', () => {
    const one = cfg({ kind: 'dadu', dadu: { count: 1, sides: 6 } });
    const imp = buildEvent(one, { q: 'mata', rel: 'eq', v: 7 });
    expect(eventOutcomes(sampleSpace(one), imp)).toHaveLength(0);
    expect(simulate(one, 1200, mulberry32(1), imp.test).hits).toBe(0);
  });
});

describe('helpers', () => {
  it('clampN', () => {
    expect(clampN(5)).toBe(N_MIN);
    expect(clampN(5000)).toBe(N_MAX);
    expect(clampN(299.6)).toBe(300);
    expect(clampN(Number.NaN)).toBe(N_MIN);
  });
  it('dotGrid fits all dots', () => {
    for (const n of [12, 60, 300, 1200]) {
      const g = dotGrid(n, 480, 300);
      expect(g.cols * g.rows).toBeGreaterThanOrEqual(n);
      expect(g.cols * g.cell).toBeLessThanOrEqual(480 + 1e-9);
      expect(g.rows * g.cell).toBeLessThanOrEqual(300 + 1e-9);
    }
  });
});
