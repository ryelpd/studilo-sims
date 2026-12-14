import { describe, expect, it } from 'vitest';
import { DEFAULT_CFG, buildEvent, eventOutcomes, presetEvents, roll, sampleSpace, type DeviceCfg } from './devices';
import { likelihood, probTex, probText, simplify } from './fraction';
import { mulberry32, pickWeighted } from './random';

const cfg = (patch: Partial<DeviceCfg>): DeviceCfg => ({ ...DEFAULT_CFG, ...patch });

describe('sample spaces', () => {
  it('coins: 2, 4, 8 outcomes', () => {
    expect(sampleSpace(cfg({ kind: 'koin', koin: { count: 1 } })).map((o) => o.label)).toEqual(['A', 'G']);
    expect(sampleSpace(cfg({ kind: 'koin', koin: { count: 2 } }))).toHaveLength(4);
    expect(sampleSpace(cfg({ kind: 'koin', koin: { count: 3 } }))).toHaveLength(8);
  });
  it('dice: 6, 36, polyhedral', () => {
    expect(sampleSpace(cfg({ kind: 'dadu', dadu: { count: 1, sides: 6 } }))).toHaveLength(6);
    expect(sampleSpace(cfg({ kind: 'dadu', dadu: { count: 2, sides: 6 } }))).toHaveLength(36);
    expect(sampleSpace(cfg({ kind: 'dadu', dadu: { count: 1, sides: 12 } }))).toHaveLength(12);
  });
  it('marbles with and without replacement', () => {
    const counts = { ...DEFAULT_CFG.kelereng.counts, merah: 2, biru: 1, hijau: 0 };
    expect(sampleSpace(cfg({ kind: 'kelereng', kelereng: { counts, draws: 2, replace: true } }))).toHaveLength(9);
    expect(sampleSpace(cfg({ kind: 'kelereng', kelereng: { counts, draws: 2, replace: false } }))).toHaveLength(6);
  });
});

describe('events', () => {
  const two = cfg({ kind: 'dadu', dadu: { count: 2, sides: 6 } });
  const S = sampleSpace(two);
  it('sum 7 has 6 outcomes, sum 2 has 1', () => {
    expect(eventOutcomes(S, buildEvent(two, { q: 'jumlah', rel: 'eq', v: 7 }))).toHaveLength(6);
    expect(eventOutcomes(S, buildEvent(two, { q: 'jumlah', rel: 'eq', v: 2 }))).toHaveLength(1);
  });
  it('preset mustahil / pasti are 0 and n(S)', () => {
    for (const c of [two, cfg({ kind: 'koin', koin: { count: 3 } }), cfg({ kind: 'spinner' }), cfg({ kind: 'kelereng' }), cfg({ kind: 'dadu', dadu: { count: 1, sides: 6 } })]) {
      const sp = sampleSpace(c);
      for (const p of presetEvents(c)) {
        const nA = eventOutcomes(sp, buildEvent(c, p.spec)).length;
        if (p.tag === 'mustahil') expect(nA).toBe(0);
        if (p.tag === 'pasti') expect(nA).toBe(sp.length);
      }
    }
  });
  it('label reads naturally', () => {
    expect(buildEvent(two, { q: 'jumlah', rel: 'eq', v: 7 }).label).toBe('Jumlah mata dadu sama dengan 7');
  });
});

describe('fractions & likelihood', () => {
  it('simplifies and formats', () => {
    expect(simplify(6, 36)).toEqual([1, 6]);
    expect(probText(6, 36, 'pecahan')).toBe('1/6');
    expect(probText(6, 36, 'persen')).toBe('16,67%');
    expect(probTex(6, 36, 'pecahan')).toBe('\\tfrac{6}{36} = \\tfrac{1}{6}');
  });
  it('likelihood words', () => {
    expect(likelihood(0)).toBe('mustahil');
    expect(likelihood(0.5)).toBe('seimbang');
    expect(likelihood(1)).toBe('pasti');
  });
});

describe('randomness', () => {
  it('roll is roughly uniform (seeded)', () => {
    const rng = mulberry32(7);
    const c = cfg({ kind: 'dadu', dadu: { count: 1, sides: 6 } });
    const f = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 6000; i++) f[Number(roll(c, rng).parts[0].v) - 1]++;
    for (const x of f) expect(Math.abs(x - 1000)).toBeLessThan(120);
  });
  it('no repeats without replacement', () => {
    const rng = mulberry32(3);
    const c = cfg({ kind: 'kelereng', kelereng: { counts: { ...DEFAULT_CFG.kelereng.counts }, draws: 2, replace: false } });
    for (let i = 0; i < 200; i++) {
      const o = roll(c, rng);
      expect(o.parts[0].v).not.toBe(o.parts[1].v);
    }
  });
  it('weighted pick', () => {
    const rng = mulberry32(11);
    let a = 0;
    for (let i = 0; i < 4000; i++) if (pickWeighted(rng, [3, 1]) === 0) a++;
    expect(a / 4000).toBeGreaterThan(0.7);
    expect(a / 4000).toBeLessThan(0.8);
  });
});
