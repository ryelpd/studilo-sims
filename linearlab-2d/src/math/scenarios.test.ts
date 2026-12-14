import { describe, expect, it } from 'vitest';
import { frac } from './fraction';
import { analyzeSystem } from './spldv';
import {
  DEFAULT_PARAMS,
  SCENARIO_IDS,
  ScenarioId,
  ScenarioParams,
  absurdParams,
  buildScenario,
  checkRow,
  checkVars,
  contextCheck,
  expectedRows,
  parseNum,
  randomParams,
  relationEq,
} from './scenarios';

/** deterministic LCG for reproducible random cases */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const params = (id: ScenarioId, p: ScenarioParams[ScenarioId]): ScenarioParams => ({ ...DEFAULT_PARAMS, [id]: p });

function solve(id: ScenarioId, p: ScenarioParams, swap = false) {
  const model = buildScenario(id, p);
  const [u1, u2] = model.unknowns;
  const vars = swap ? { x: u2.id, y: u1.id } : { x: u1.id, y: u2.id };
  const rows = expectedRows(model, vars)!;
  const analysis = analyzeSystem({ eq1: rows[0], eq2: rows[1] });
  return { model, vars, rows, analysis, report: contextCheck(model, vars, analysis) };
}

describe('parseNum', () => {
  it('reads Indonesian thousands, decimals and fractions', () => {
    expect(parseNum('19000')).toBe(19000);
    expect(parseNum('19.000')).toBe(19000);
    expect(parseNum('Rp1.250.000')).toBe(1250000);
    expect(parseNum('-1,5')).toBe(-1.5);
    expect(parseNum('2.5')).toBe(2.5);
    expect(parseNum('3/4')).toBe(0.75);
    expect(parseNum('')).toBeNull();
    expect(parseNum('-')).toBeNull();
    expect(parseNum('abc')).toBeNull();
    expect(parseNum('1/0')).toBeNull();
  });
});

describe('koperasi (PRD example)', () => {
  it('builds 3x + 2y = 19000 and 2x + 4y = 18000 with solution (5000, 2000)', () => {
    const { rows, analysis, report } = solve('koperasi', DEFAULT_PARAMS);
    expect(rows[0]).toEqual({ a: 3, b: 2, c: 19000 });
    expect(rows[1]).toEqual({ a: 2, b: 4, c: 18000 });
    expect(analysis.solution).toEqual({ x: frac(5000), y: frac(2000) });
    expect(report.verdict).toBe('masuk-akal');
    expect(report.items.filter((i) => i.title.startsWith('Cocok')).every((i) => i.tone === 'good')).toBe(true);
  });

  it('swaps coefficients when x and y are swapped, values map back to the story', () => {
    const { rows, report } = solve('koperasi', DEFAULT_PARAMS, true);
    expect(rows[0]).toEqual({ a: 2, b: 3, c: 19000 });
    expect(report.values).toEqual([frac(5000), frac(2000)]);
  });

  it('flags a negative price as tidak masuk akal', () => {
    const { report } = solve('koperasi', params('koperasi', absurdParams('koperasi')));
    expect(report.values).toEqual([frac(5000), frac(-3000)]);
    expect(report.verdict).toBe('tidak-masuk-akal');
  });

  it('flags fractional rupiah as kurang realistis', () => {
    const p = params('koperasi', { s1: { buku: 1, pensil: 1, total: 3001 }, s2: { buku: 1, pensil: -1, total: 1000 } });
    const { report } = solve('koperasi', p);
    expect(report.values).toEqual([frac(4001, 2), frac(2001, 2)]);
    expect(report.verdict).toBe('kurang-realistis');
  });

  it('reports proportional receipts as tidak dapat ditentukan', () => {
    const p = params('koperasi', { s1: { buku: 2, pensil: 1, total: 10000 }, s2: { buku: 4, pensil: 2, total: 20000 } });
    const { analysis, report } = solve('koperasi', p);
    expect(analysis.type).toBe('infinite');
    expect(report.verdict).toBe('tidak-tentu');
  });
});

describe('parkir', () => {
  it('default: 8 mobil and 10 motor', () => {
    const { rows, report } = solve('parkir', DEFAULT_PARAMS);
    expect(rows).toEqual([
      { a: 1, b: 1, c: 18 },
      { a: 4, b: 2, c: 52 },
    ]);
    expect(report.values).toEqual([frac(8), frac(10)]);
    expect(report.verdict).toBe('masuk-akal');
  });
  it('negative motorbikes are tidak masuk akal', () => {
    const { report } = solve('parkir', params('parkir', absurdParams('parkir')));
    expect(report.values).toEqual([frac(15), frac(-5)]);
    expect(report.verdict).toBe('tidak-masuk-akal');
  });
  it('half vehicles are tidak masuk akal', () => {
    const { report } = solve('parkir', params('parkir', { kendaraan: 20, roda: 51 }));
    expect(report.values).toEqual([frac(11, 2), frac(29, 2)]);
    expect(report.verdict).toBe('tidak-masuk-akal');
    expect(report.items.some((i) => i.tone === 'bad' && i.title.includes('bukan bilangan bulat'))).toBe(true);
  });
});

describe('tiket', () => {
  it('default: 12 dewasa and 13 anak', () => {
    const { report } = solve('tiket', DEFAULT_PARAMS);
    expect(report.values).toEqual([frac(12), frac(13)]);
    expect(report.verdict).toBe('masuk-akal');
  });
  it('fractional visitors are tidak masuk akal', () => {
    const { report } = solve('tiket', params('tiket', absurdParams('tiket')));
    expect(report.values).toEqual([frac(21, 2), frac(19, 2)]);
    expect(report.verdict).toBe('tidak-masuk-akal');
  });
});

describe('teka-teki umur & bilangan', () => {
  it('relationEq standard forms', () => {
    expect(relationEq({ kind: 'jumlah', k: 1, n: 0, s: 50 })).toEqual([1, 1, 50]);
    expect(relationEq({ kind: 'selisih', k: 1, n: 0, s: 26 })).toEqual([1, -1, 26]);
    expect(relationEq({ kind: 'kelipatan', k: 3, n: 0, s: 2 })).toEqual([1, -3, 2]);
    // (A − 5) = 4(B − 5) → A − 4B = −15
    expect(relationEq({ kind: 'lalu', k: 4, n: 5, s: 0 })).toEqual([1, -4, -15]);
    // (A + 6) = 2(B + 6) → A − 2B = 6
    expect(relationEq({ kind: 'akan', k: 2, n: 6, s: 0 })).toEqual([1, -2, 6]);
    expect(relationEq({ kind: 'kombinasi', k: 2, n: 3, s: 27 })).toEqual([2, 3, 27]);
  });
  it('default: Ayah 37, Budi 13 and the story statements verify', () => {
    const { report } = solve('teka', DEFAULT_PARAMS);
    expect(report.values).toEqual([frac(37), frac(13)]);
    expect(report.verdict).toBe('masuk-akal');
  });
  it('negative age is tidak masuk akal', () => {
    const { report } = solve('teka', params('teka', absurdParams('teka', 'umur')));
    expect(report.values).toEqual([frac(25), frac(-5)]);
    expect(report.verdict).toBe('tidak-masuk-akal');
  });
  it('person not yet born n years ago is flagged', () => {
    // A + B = 40, 10 tahun lalu A = 3B → A − 3B = −20 → B = 15, A = 25: fine; with n = 20 → B − 20 < 0
    const p = params('teka', { mode: 'umur', r1: { kind: 'jumlah', k: 1, n: 0, s: 40 }, r2: { kind: 'lalu', k: 3, n: 20, s: 0 } });
    const { report } = solve('teka', p);
    // A − 3B = −40 → 4B = 80 → B = 20, A = 20 ; 20 years ago both were 0 (ok) but father == son age → warn
    expect(report.values).toEqual([frac(20), frac(20)]);
    expect(report.verdict).toBe('kurang-realistis');
    const p2 = params('teka', { mode: 'umur', r1: { kind: 'jumlah', k: 1, n: 0, s: 40 }, r2: { kind: 'lalu', k: 2, n: 30, s: 0 } });
    // A − 2B = −30 → 3B = 70 → B = 70/3 : B − 30 < 0
    const r2 = solve('teka', p2).report;
    expect(r2.verdict).toBe('tidak-masuk-akal');
    expect(r2.items.some((i) => i.title === '30 tahun yang lalu' && i.tone === 'bad')).toBe(true);
  });
  it('bilangan mode requires integers', () => {
    const { report } = solve('teka', params('teka', absurdParams('teka', 'bilangan')));
    expect(report.values).toEqual([frac(25, 2), frac(9, 2)]);
    expect(report.verdict).toBe('tidak-masuk-akal');
  });
});

describe('step 1: variable assignment', () => {
  const model = buildScenario('koperasi', DEFAULT_PARAMS);
  it('accepts both orders of the two unknowns', () => {
    expect(checkVars(model, { x: 'hargaBuku', y: 'hargaPensil' }).ok).toBe(true);
    expect(checkVars(model, { x: 'hargaPensil', y: 'hargaBuku' }).ok).toBe(true);
  });
  it('rejects known quantities, duplicates and blanks', () => {
    expect(checkVars(model, { x: 'totalStruk', y: 'hargaPensil' })).toMatchObject({ x: 'known', y: 'ok', ok: false });
    expect(checkVars(model, { x: 'hargaBuku', y: 'hargaBuku' })).toMatchObject({ x: 'same', y: 'same', ok: false });
    expect(checkVars(model, { x: null, y: 'hargaBuku' })).toMatchObject({ x: 'empty', ok: false });
    expect(expectedRows(model, { x: 'totalStruk', y: 'hargaPensil' })).toBeNull();
  });
});

describe('step 2: row checking', () => {
  const exp = { a: 3, b: 2, c: 19000 };
  it('exact, empty, wrong fields', () => {
    expect(checkRow(exp, { a: 3, b: 2, c: 19000 }).status).toBe('benar');
    expect(checkRow(exp, { a: 3, b: null, c: 19000 })).toMatchObject({ status: 'empty', fields: ['ok', 'empty', 'ok'] });
    expect(checkRow(exp, { a: 2, b: 3, c: 19000 })).toMatchObject({ status: 'salah', fields: ['bad', 'bad', 'ok'] });
  });
  it('proportional rows are setara', () => {
    const r = checkRow(exp, { a: 6, b: 4, c: 38000 });
    expect(r.status).toBe('setara');
    expect(r.factor).toEqual(frac(2));
    expect(checkRow(exp, { a: -3, b: -2, c: -19000 }).status).toBe('setara');
    expect(checkRow({ a: 1, b: -4, c: 0 }, { a: 2, b: -8, c: 0 }).status).toBe('setara');
    expect(checkRow({ a: 1, b: -4, c: 0 }, { a: 2, b: -8, c: 1 }).status).toBe('salah');
    expect(checkRow(exp, { a: 0, b: 0, c: 0 }).status).toBe('salah');
  });
});

describe('random cases', () => {
  it('always give a unique, sensible solution', () => {
    const rng = seeded(42);
    for (const id of SCENARIO_IDS) {
      for (let i = 0; i < 60; i++) {
        const mode = i % 2 === 0 ? 'umur' : 'bilangan';
        const p = params(id, randomParams(id, rng, mode));
        const { analysis, report } = solve(id, p);
        expect(analysis.type).toBe('unique');
        expect(report.verdict, `${id} #${i} ${JSON.stringify(p[id])}`).toBe('masuk-akal');
        expect(report.values!.every((v) => v.d === 1)).toBe(true);
      }
    }
  });
});
