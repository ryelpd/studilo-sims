import { describe, expect, it } from 'vitest';
import {
  allocateTokens,
  buildTokens,
  countMask,
  countOneWay,
  drawOne,
  estimateCount,
  expectedFreq,
  gridFit,
  niceAxis,
  prob,
  sanitizeFreq,
  tally,
  twoWayMask,
  twoWayParts,
  twoWayTotals,
} from './statistika';
import { mulberry32 } from './random';
import { probTex, probText } from './fraction';

// rows: jalan kaki, sepeda, diantar, angkutan umum · cols: tepat waktu, terlambat
const CELLS = [
  [32, 4],
  [13, 5],
  [30, 8],
  [17, 11],
];

describe('two-way table', () => {
  it('totals', () => {
    const t = twoWayTotals(CELLS);
    expect(t.rowTot).toEqual([36, 18, 38, 28]);
    expect(t.colTot).toEqual([92, 28]);
    expect(t.total).toBe(120);
  });
  it('single row / single column', () => {
    expect(countMask(CELLS, twoWayMask(4, 2, [1], [], 'dan'))).toBe(18);
    expect(countMask(CELLS, twoWayMask(4, 2, [], [1], 'atau'))).toBe(28);
    expect(probText(18, 120, 'pecahan')).toBe('3/20');
    expect(probTex(18, 120, 'pecahan')).toBe('\\tfrac{18}{120} = \\tfrac{3}{20}');
  });
  it('"dan" is the intersection', () => {
    expect(countMask(CELLS, twoWayMask(4, 2, [1], [1], 'dan'))).toBe(5);
  });
  it('"atau" is the union and matches inclusion–exclusion', () => {
    const nA = countMask(CELLS, twoWayMask(4, 2, [2], [1], 'atau'));
    expect(nA).toBe(30 + 8 + 4 + 5 + 11);
    const p = twoWayParts(CELLS, [2], [1]);
    expect(p).toEqual({ nR: 38, nC: 28, nRC: 8, nUnion: 58 });
    expect(p.nUnion).toBe(nA);
  });
  it('several rows are joined by "atau"', () => {
    expect(countMask(CELLS, twoWayMask(4, 2, [0, 1], [], 'dan'))).toBe(54);
  });
  it('empty selection is empty; all rows = S', () => {
    expect(countMask(CELLS, twoWayMask(4, 2, [], [], 'dan'))).toBe(0);
    expect(countMask(CELLS, twoWayMask(4, 2, [0, 1, 2, 3], [], 'dan'))).toBe(120);
    expect(countMask(CELLS, twoWayMask(4, 2, [], [0, 1], 'dan'))).toBe(120);
  });
});

describe('one-way tables, expected frequency and estimates', () => {
  it('weather: P(hujan) and expected rainy days', () => {
    const cuaca = [11, 8, 7, 4];
    const nA = countOneWay(cuaca, [2, 3]);
    expect(nA).toBe(11);
    expect(prob(nA, 30)).toBeCloseTo(11 / 30);
    expect(expectedFreq(nA, 30, 30)).toBeCloseTo(11);
    expect(expectedFreq(nA, 30, 60)).toBeCloseTo(22);
  });
  it('blood type A atau O', () => {
    const darah = [11, 9, 4, 16];
    expect(countOneWay(darah, [0, 3])).toBe(27);
    expect(probText(27, 40, 'persen')).toBe('67,5%');
  });
  it('harvest estimate', () => {
    expect(estimateCount(30, 80, 2000)).toBe(750);
    expect(estimateCount(0, 0, 2000)).toBe(0);
    expect(probText(30, 80, 'desimal')).toBe('0,375');
  });
  it('sanitizes edited frequencies', () => {
    expect(sanitizeFreq(-3)).toBe(0);
    expect(sanitizeFreq(4.6)).toBe(5);
    expect(sanitizeFreq(Number.NaN)).toBe(0);
    expect(sanitizeFreq(1e9)).toBe(9999);
  });
});

describe('token population & sampler', () => {
  it('one token per individual when small', () => {
    const t = buildTokens(
      [
        { key: 'a', n: 2 },
        { key: 'b', n: 3 },
      ],
      100,
    );
    expect(t.per).toBe(1);
    expect(t.keys).toEqual(['a', 'a', 'b', 'b', 'b']);
  });
  it('scales big populations and keeps tiny groups visible', () => {
    const a = allocateTokens([990, 9, 1], 100);
    expect(a.per).toBe(10);
    expect(a.counts.reduce((s, x) => s + x, 0)).toBe(100);
    expect(a.counts[2]).toBe(1);
    expect(a.counts[1]).toBe(1);
  });
  it('grid fit picks the largest cell', () => {
    const g = gridFit(120, 640, 400);
    expect(g.cols * g.rows).toBeGreaterThanOrEqual(120);
    expect(g.size).toBeCloseTo(Math.min(640 / g.cols, 400 / g.rows));
    expect(g.size).toBeGreaterThan(40);
  });
  it('draws follow the proportions (seeded)', () => {
    const units = [
      { key: 'super', n: 30 },
      { key: 'sedang', n: 38 },
      { key: 'kurang', n: 12 },
    ];
    const tokens = buildTokens(units, 200).keys;
    const rng = mulberry32(7);
    const draws: string[] = [];
    for (let i = 0; i < 8000; i++) {
      const d = drawOne(rng, units, tokens)!;
      expect(tokens[d.token]).toBe(d.unit);
      draws.push(d.unit);
    }
    const t = tally(draws);
    expect(t.super / 8000).toBeCloseTo(30 / 80, 1);
    expect(t.kurang / 8000).toBeCloseTo(12 / 80, 1);
  });
  it('empty population draws nothing', () => {
    expect(drawOne(mulberry32(1), [{ key: 'x', n: 0 }], [])).toBeNull();
  });
  it('nice axis', () => {
    expect(niceAxis(11)).toEqual({ max: 15, step: 5 });
    expect(niceAxis(38)).toEqual({ max: 40, step: 10 });
    expect(niceAxis(0)).toEqual({ max: 5, step: 1 });
  });
});
