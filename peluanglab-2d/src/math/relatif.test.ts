import { describe, expect, it } from 'vitest';
import { DEFAULT_CFG, type DeviceCfg } from './devices';
import { mulberry32 } from './random';
import {
  DENSE_N,
  MAX_POINTS,
  RECENT_N,
  emptyLog,
  frRange,
  linearTicks,
  logMax,
  logTicks,
  niceMax,
  observation,
  plotSeries,
  recordTrials,
  stableFrom,
  symSignature,
  symmetricTrials,
  tallyLayout,
  validLog,
  wrapText,
  type SeriesPoint,
} from './relatif';
import { EMPIRICAL_INFO, empiricalTrial, randomHidden, trueProbs, validHidden, type HiddenParams } from './empiris';

const cfg = (patch: Partial<DeviceCfg>): DeviceCfg => ({ ...DEFAULT_CFG, ...patch });
const die1 = cfg({ kind: 'dadu', dadu: { count: 1, sides: 6 } });

describe('trial log', () => {
  it('accumulates counts, n and f(A)', () => {
    const l = recordTrials(emptyLog(3), [0, 1, 1, 2, 1], [false, true, true, false, true]);
    expect(l.counts).toEqual([1, 3, 1]);
    expect(l.n).toBe(5);
    expect(l.hits).toBe(3);
    expect(l.series).toEqual([
      [1, 0],
      [2, 1],
      [3, 2],
      [4, 2],
      [5, 3],
    ]);
    expect(l.recent).toEqual([0, 1, 1, 2, 1]);
  });

  it('does not mutate the previous log', () => {
    const a = emptyLog(2);
    const b = recordTrials(a, [0], [true]);
    expect(a.n).toBe(0);
    expect(a.counts).toEqual([0, 0]);
    expect(b.n).toBe(1);
  });

  it('keeps the series bounded, dense at the start and ending at n', () => {
    const rng = mulberry32(7);
    let l = emptyLog(2);
    for (let b = 0; b < 40; b++) {
      const cats = Array.from({ length: 500 }, () => (rng() < 0.3 ? 0 : 1));
      l = recordTrials(l, cats, cats.map((c) => c === 0));
    }
    expect(l.n).toBe(20000);
    expect(l.series.length).toBeLessThanOrEqual(MAX_POINTS);
    expect(l.series.slice(0, DENSE_N).map((p) => p[0])).toEqual(Array.from({ length: DENSE_N }, (_, i) => i + 1));
    const pts = plotSeries(l);
    expect(pts[pts.length - 1]).toEqual([20000, l.hits]);
    // n strictly increasing
    for (let i = 1; i < pts.length; i++) expect(pts[i][0]).toBeGreaterThan(pts[i - 1][0]);
    expect(l.recent).toHaveLength(RECENT_N);
  });

  it('validates persisted logs', () => {
    const l = recordTrials(emptyLog(2), [0, 1], [true, false]);
    expect(validLog(l, 2)).toBe(true);
    expect(validLog(l, 3)).toBe(false);
    expect(validLog({ ...l, n: 5 }, 2)).toBe(false);
    expect(validLog(null, 2)).toBe(false);
  });
});

describe('symmetric trials (law of large numbers)', () => {
  it('f_r of "mata dadu 6" converges to 1/6 in 5000 seeded trials', () => {
    const b = symmetricTrials(die1, { q: 'mata', rel: 'eq', v: 6 }, 5000, mulberry32(2024));
    const l = recordTrials(emptyLog(6), b.cats, b.hits);
    expect(l.n).toBe(5000);
    expect(Math.abs(l.hits / l.n - 1 / 6)).toBeLessThan(0.02);
    // the hit count equals the count of the face-6 sample point
    expect(l.hits).toBe(l.counts[5]);
    // every sample point appears roughly n/6 times
    for (const c of l.counts) expect(Math.abs(c / 5000 - 1 / 6)).toBeLessThan(0.025);
    expect(b.last).not.toBeNull();
  });

  it('two dice: sum 7 converges to 6/36 and categories index the 36 sample points', () => {
    const two = cfg({ kind: 'dadu', dadu: { count: 2, sides: 6 } });
    const b = symmetricTrials(two, { q: 'jumlah', rel: 'eq', v: 7 }, 5000, mulberry32(99));
    expect(b.cats.every((c) => c >= 0 && c < 36)).toBe(true);
    const l = recordTrials(emptyLog(36), b.cats, b.hits);
    expect(Math.abs(l.hits / l.n - 1 / 6)).toBeLessThan(0.02);
  });

  it('early f_r swings more than late f_r', () => {
    const coin = cfg({ kind: 'koin', koin: { count: 1 } });
    const b = symmetricTrials(coin, { q: 'nA', rel: 'eq', v: 1 }, 3000, mulberry32(5));
    const l = recordTrials(emptyLog(2), b.cats, b.hits);
    const early = frRange(l.series, 1, 10)!;
    const late = frRange(l.series, 1500, 3000)!;
    expect(early[1] - early[0]).toBeGreaterThan(late[1] - late[0]);
    expect(stableFrom(plotSeries(l), 0.5, 0.05)).not.toBeNull();
  });

  it('signature changes with device settings and event', () => {
    const a = symSignature(die1, { q: 'mata', rel: 'eq', v: 6 });
    expect(symSignature(die1, { q: 'mata', rel: 'eq', v: 5 })).not.toBe(a);
    expect(symSignature(cfg({ kind: 'dadu', dadu: { count: 1, sides: 8 } }), { q: 'mata', rel: 'eq', v: 6 })).not.toBe(a);
    expect(symSignature({ ...die1, koin: { count: 3 } }, { q: 'mata', rel: 'eq', v: 6 })).toBe(a);
  });
});

describe('empirical devices', () => {
  const H: HiddenParams = { paku: 0.62, tutup: 0.35, roda: [150, 105, 65, 40] };

  it('hidden parameters are plausible and valid', () => {
    const rng = mulberry32(1);
    for (let i = 0; i < 200; i++) {
      const h = randomHidden(rng);
      expect(h.paku).toBeGreaterThanOrEqual(0.58);
      expect(h.paku).toBeLessThanOrEqual(0.66);
      expect(h.tutup).toBeGreaterThanOrEqual(0.31);
      expect(h.tutup).toBeLessThanOrEqual(0.39);
      expect(h.roda.reduce((a, b) => a + b, 0)).toBe(360);
      expect(Math.min(...h.roda)).toBeGreaterThan(0);
      expect(validHidden(h)).toBe(true);
    }
    expect(validHidden({ paku: 2, tutup: 0.3, roda: [360] })).toBe(false);
  });

  it('thumbtack and bottle cap converge to their hidden probabilities', () => {
    for (const kind of ['paku', 'tutup'] as const) {
      const rng = mulberry32(kind === 'paku' ? 11 : 12);
      const cats = Array.from({ length: 5000 }, () => empiricalTrial(kind, H, rng));
      const l = recordTrials(emptyLog(2), cats, cats.map((c) => c === 0));
      expect(Math.abs(l.hits / l.n - H[kind])).toBeLessThan(0.025);
    }
  });

  it('unequal spinner lands in a sector with probability angle / 360', () => {
    const rng = mulberry32(3);
    const cats = Array.from({ length: 6000 }, () => empiricalTrial('roda', H, rng));
    const l = recordTrials(emptyLog(4), cats, cats.map((c) => c === 3));
    const p = trueProbs('roda', H);
    l.counts.forEach((c, i) => expect(Math.abs(c / l.n - p[i])).toBeLessThan(0.025));
    expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
    expect(EMPIRICAL_INFO.roda.cats[0]).toBe('Merah (1)');
  });
});

describe('turus, axes and captions', () => {
  it('groups tallies by five and caps the drawing', () => {
    expect(tallyLayout(0, 6)).toEqual({ groups: [], overflow: 0 });
    expect(tallyLayout(12, 6)).toEqual({ groups: [5, 5, 2], overflow: 0 });
    expect(tallyLayout(30, 6)).toEqual({ groups: [5, 5, 5, 5, 5, 5], overflow: 0 });
    expect(tallyLayout(47, 6)).toEqual({ groups: [5, 5, 5, 5, 5, 5], overflow: 17 });
  });

  it('nice axis maxima and ticks', () => {
    expect(niceMax(0)).toBe(10);
    expect(niceMax(10)).toBe(10);
    expect(niceMax(11)).toBe(20);
    expect(niceMax(130)).toBe(200);
    expect(niceMax(2600)).toBe(5000);
    expect(linearTicks(200)).toEqual([0, 50, 100, 150, 200]);
    expect(linearTicks(500)).toEqual([0, 100, 200, 300, 400, 500]);
    expect(logMax(1)).toBe(10);
    expect(logMax(345)).toBe(500);
    expect(logTicks(1000)).toEqual({ major: [1, 10, 100, 1000], minor: [2, 5, 20, 50, 200, 500] });
    expect(logTicks(2000)).toEqual({ major: [1, 10, 100, 1000, 2000], minor: [2, 5, 20, 50, 200, 500] });
  });

  it('stableFrom finds where the series enters the band for good', () => {
    const s: SeriesPoint[] = [
      [1, 1],
      [2, 1],
      [3, 1],
      [4, 1],
      [5, 1],
      [6, 1],
    ];
    // fr = 1, .5, .333, .25, .2, .1667 → within 0.05 of 0.2 from n = 4
    expect(stableFrom(s, 0.2, 0.05)).toBe(4);
    expect(stableFrom(s, 0.9, 0.05)).toBeNull();
  });

  it('writes Indonesian observations', () => {
    expect(observation([], 0, 0, 1 / 6)[0]).toMatch(/Belum ada percobaan/);
    const b = symmetricTrials(die1, { q: 'mata', rel: 'eq', v: 6 }, 600, mulberry32(8));
    const l = recordTrials(emptyLog(6), b.cats, b.hits);
    const txt = observation(plotSeries(l), l.n, l.hits, 1 / 6).join(' ');
    expect(txt).toMatch(/Pada 20 percobaan awal/);
    expect(txt).toMatch(/Setelah 600 percobaan/);
    expect(txt).toMatch(/P\(A\) = 0,1667/);
    const hid = observation(plotSeries(l), l.n, l.hits, null, 'telentang').join(' ');
    expect(hid).toMatch(/peluang empiris P\(telentang\)/);
    expect(observation([[1, 1]], 1, 1, null)[0]).toMatch(/Baru 1 percobaan/);
  });

  it('wraps text by characters', () => {
    expect(wrapText('satu dua tiga empat lima', 9)).toEqual(['satu dua', 'tiga', 'empat', 'lima']);
  });
});
