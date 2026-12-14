import { describe, expect, it } from 'vitest';
import { frac } from '../../../math/fraction';
import { DEFAULT_PARAMS, absurdParams } from '../../../math/scenarios';
import { deriveMasalah, freshProgress, type ModelState, type ScenarioProgress } from '../../../store/modelStore';
import { makePlaneMap } from '../../canvas/PlaneCanvas';
import {
  artState,
  drawableSplit,
  fitView,
  fracStr,
  framePoints,
  graphEquations,
  gridFit,
  iconRun,
  parenStr,
  pointText,
  productText,
  relationCheckText,
  stripTokens,
  valueOk,
  valueText,
  wrapText,
} from './artModel';

const state = (scenario: ModelState['scenario'], patch: Partial<ScenarioProgress>, params = DEFAULT_PARAMS) => ({
  scenario,
  params,
  progress: {
    koperasi: freshProgress(),
    parkir: freshProgress(),
    tiket: freshProgress(),
    teka: freshProgress(),
    [scenario]: { ...freshProgress(), ...patch },
  },
});

describe('number text', () => {
  it('formats exact values Indonesian-style with a real minus sign', () => {
    expect(fracStr(frac(5000))).toBe('5.000');
    expect(fracStr(frac(-3))).toBe('−3');
    expect(fracStr(frac(21, 2))).toBe('21/2');
    expect(fracStr(frac(-19000, 3))).toBe('−19.000/3');
    expect(parenStr(frac(-5))).toBe('(−5)');
    expect(parenStr(frac(5))).toBe('5');
  });

  it('prints prices with Rp and checks sensible values', () => {
    expect(valueText({ kind: 'price' }, frac(5000))).toBe('Rp5.000');
    expect(valueText({ kind: 'price' }, frac(-3000))).toBe('−Rp3.000');
    expect(valueText({ kind: 'count' }, frac(21, 2))).toBe('21/2');
    expect(valueOk({ kind: 'price' }, frac(0))).toBe(false);
    expect(valueOk({ kind: 'count' }, frac(0))).toBe(true);
    expect(valueOk({ kind: 'count' }, frac(21, 2))).toBe(false);
    expect(valueOk({ kind: 'number' }, frac(-4))).toBe(true);
  });

  it('builds product and point labels exactly', () => {
    expect(productText(3, { kind: 'price' }, frac(5000))).toEqual({ expr: '3 × Rp5.000', result: frac(15000) });
    expect(productText(2, { kind: 'price' }, frac(-3000)).expr).toBe('2 × (−Rp3.000)');
    expect(pointText(frac(5000), frac(2000))).toBe('(5.000, 2.000)');
  });
});

describe('icon runs and grids', () => {
  it('draws up to 8 icons, then summarises with ×n', () => {
    expect(iconRun(3)).toEqual({ icons: 3, capped: false, label: '×3', valid: true });
    expect(iconRun(8).capped).toBe(false);
    expect(iconRun(12)).toEqual({ icons: 5, capped: true, label: '×12', valid: true });
    expect(iconRun(2.5)).toMatchObject({ icons: 2, valid: false, label: '×2,5' });
    expect(iconRun(-3)).toMatchObject({ icons: 0, valid: false });
  });

  it('balances items over rows and reports the overflow', () => {
    expect(gridFit(18, 12, 3, 6)).toEqual({ rows: 2, perRow: 9, shown: 18, hidden: 0 });
    expect(gridFit(5, 12, 3, 6)).toEqual({ rows: 1, perRow: 5, shown: 5, hidden: 0 });
    expect(gridFit(30, 12, 3, 6)).toEqual({ rows: 3, perRow: 10, shown: 30, hidden: 0 });
    expect(gridFit(40, 12, 3, 6)).toEqual({ rows: 3, perRow: 12, shown: 36, hidden: 4 });
    expect(gridFit(-2, 12, 3).rows).toBe(0);
  });

  it('only draws a split of whole, non-negative counts matching the total', () => {
    expect(drawableSplit([frac(8), frac(10)], 18)).toEqual([8, 10]);
    expect(drawableSplit([frac(15), frac(-5)], 10)).toBeNull();
    expect(drawableSplit([frac(21, 2), frac(19, 2)], 20)).toBeNull();
    expect(drawableSplit(null, 10)).toBeNull();
  });
});

describe('text helpers', () => {
  it('wraps by words and ellipsises extra lines', () => {
    expect(wrapText('satu dua tiga empat', 9)).toEqual(['satu dua', 'tiga', 'empat']);
    expect(wrapText('satu dua tiga empat lima', 9, 2)).toEqual(['satu dua', 'tiga…']);
  });

  it('turns typed rows into strip tokens', () => {
    const t = (a: string, b: string, c: string) => stripTokens({ a, b, c }).map((k) => k.t).join(' ');
    expect(t('3', '2', '19000')).toBe('3 x + 2 y = 19000');
    expect(t('1', '-4', '-15')).toBe('x − 4 y = −15');
    expect(t('-1', '1', '8')).toBe('− x + y = 8');
    expect(t('', '', '')).toBe('□ x + □ y = □');
  });

  it('substitutes solved values into teka-teki clues', () => {
    expect(relationCheckText({ kind: 'jumlah', k: 1, n: 0, s: 50 }, frac(37), frac(13))).toBe('37 + 13 = 50');
    expect(relationCheckText({ kind: 'lalu', k: 4, n: 5, s: 0 }, frac(37), frac(13))).toBe('37 − 5 = 32;  4 × (13 − 5) = 32');
    expect(relationCheckText({ kind: 'selisih', k: 1, n: 0, s: 30 }, frac(25), frac(-5))).toBe('25 − (−5) = 30');
  });
});

describe('art state', () => {
  it('links variables, shows strips from step 2 and answers once solved', () => {
    const vars = { x: 'hargaBuku', y: 'hargaPensil' };
    const s1 = artState(deriveMasalah(state('koperasi', { vars })));
    expect(s1.varOf).toEqual({ hargaBuku: 'x', hargaPensil: 'y' });
    expect(s1.strips).toBeNull();
    expect(s1.values).toBeNull();

    const rows: ScenarioProgress['rows'] = [
      { a: '3', b: '2', c: '19000' },
      { a: '2', b: '4', c: '18.000' },
    ];
    const s2 = artState(deriveMasalah(state('koperasi', { vars, rows, step: 2 })));
    expect(s2.strips?.map((s) => s.status)).toEqual(['benar', 'benar']);

    const s3 = artState(deriveMasalah(state('koperasi', { vars, rows, step: 3, method: 'eliminasi', revealed: 99 })));
    expect(s3.values).toEqual([frac(5000), frac(2000)]);
    expect(s3.verdict).toBe('masuk-akal');
    expect(s3.stmtOk).toEqual([true, true]);
  });

  it('gives a reason for a context that does not make sense', () => {
    const params = { ...DEFAULT_PARAMS, parkir: absurdParams('parkir') };
    const rows: ScenarioProgress['rows'] = [
      { a: '1', b: '1', c: '10' },
      { a: '4', b: '2', c: '50' },
    ];
    const d = deriveMasalah(state('parkir', { vars: { x: 'mobil', y: 'motor' }, rows, step: 3, method: 'substitusi', revealed: 99 }, params));
    const a = artState(d);
    expect(a.values).toEqual([frac(15), frac(-5)]);
    expect(a.verdict).toBe('tidak-masuk-akal');
    expect(a.reason).toMatch(/negatif/);
  });

  it('ignores a known quantity picked as a variable', () => {
    const a = artState(deriveMasalah(state('parkir', { vars: { x: 'totalRoda', y: 'motor' } })));
    expect(a.varOf).toEqual({ motor: 'y' });
  });
});

describe('graph framing', () => {
  it('draws only correct rows and frames intercepts, origin and intersection', () => {
    const vars = { x: 'hargaBuku', y: 'hargaPensil' };
    const d = deriveMasalah(
      state('koperasi', {
        vars,
        step: 2,
        rows: [
          { a: '3', b: '2', c: '19000' },
          { a: '2', b: '5', c: '18000' },
        ],
      }),
    );
    const eqs = graphEquations(d);
    expect(eqs[0]).toEqual({ a: 3, b: 2, c: 19000 });
    expect(eqs[1]).toBeNull();
    expect(framePoints(eqs, null)).toEqual([
      [19000 / 3, 0],
      [0, 9500],
      [0, 0],
    ]);
    expect(framePoints([null, null], null)).toEqual([]);
  });

  it('fits the points inside the HUD-safe box of the free area', () => {
    const plane = { w: 1365, h: 937, freeW: 1001 };
    const ins = { top: 132, bottom: 104, left: 56, right: 40 };
    const pts: Array<[number, number]> = [
      [0, 0],
      [9000, 0],
      [0, 9500],
      [5000, 2000],
    ];
    const v = fitView(pts, plane, ins);
    const map = makePlaneMap(v, plane.w, plane.h, plane.freeW);
    for (const [x, y] of pts) {
      const [px, py] = map.toPx(x, y);
      expect(px).toBeGreaterThanOrEqual(ins.left - 1e-6);
      expect(px).toBeLessThanOrEqual(plane.freeW - ins.right + 1e-6);
      expect(py).toBeGreaterThanOrEqual(ins.top - 1e-6);
      expect(py).toBeLessThanOrEqual(plane.h - ins.bottom + 1e-6);
    }
    // small stories keep a readable minimum zoom
    expect(fitView([[0, 0], [1, 1]], plane, ins).spanX).toBe(8);
  });
});
