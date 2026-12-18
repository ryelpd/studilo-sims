import { describe, expect, it } from 'vitest';
import {
  addRationals,
  addSubOutcome,
  compareTenths,
  convertToTenths,
  divIntByRational,
  divRationalByInt,
  formatMixed,
  mulRationalByInt,
  subRationals,
} from '../rationalEngine';

describe('rationalEngine (exact integer arithmetic)', () => {
  it('adds and subtracts fractions with common denominator LCM', () => {
    const sum = addRationals({ num: 1, den: 2 }, { num: 1, den: 3 });
    expect(sum.commonDen).toBe(6);
    expect(sum.simplified).toEqual({ num: 5, den: 6 });

    const improper = addRationals({ num: 3, den: 4 }, { num: 2, den: 4 });
    expect(formatMixed(improper.simplified)).toBe('1 1/4');

    const diff = subRationals({ num: 3, den: 4 }, { num: 1, den: 3 });
    expect(diff.commonDen).toBe(12);
    expect(diff.simplified).toEqual({ num: 5, den: 12 });
  });

  it('multiplies fractions by whole numbers accurately', () => {
    const res1 = mulRationalByInt({ num: 2, den: 3 }, 4);
    expect(res1.simplified).toEqual({ num: 8, den: 3 });
    expect(formatMixed(res1.simplified)).toBe('2 2/3');

    const res2 = mulRationalByInt({ num: 2, den: 3 }, 6);
    expect(res2.simplified).toEqual({ num: 4, den: 1 });
    expect(formatMixed(res2.simplified)).toBe('4');
  });

  it('divides fractions by whole numbers and whole numbers by fractions', () => {
    const partitive = divRationalByInt({ num: 3, den: 4 }, 2);
    expect(partitive.simplified).toEqual({ num: 3, den: 8 });

    const measurement1 = divIntByRational(3, { num: 1, den: 2 });
    expect(measurement1.simplified).toEqual({ num: 6, den: 1 });

    const measurement2 = divIntByRational(2, { num: 3, den: 4 });
    expect(formatMixed(measurement2.simplified)).toBe('2 2/3');
  });

  it('converts fractions to tenths without floating-point drift and compares decimals', () => {
    const c1 = convertToTenths(0, { num: 3, den: 5 });
    expect(c1.isExactFactorOfTen).toBe(true);
    expect(c1.decimalId).toBe('0,6');
    expect(c1.satuan).toBe(0);
    expect(c1.persepuluhan).toBe(6);

    const c2 = convertToTenths(1, { num: 1, den: 2 });
    expect(c2.decimalId).toBe('1,5');
    expect(c2.satuan).toBe(1);
    expect(c2.persepuluhan).toBe(5);

    const c3 = convertToTenths(0, { num: 1, den: 4 });
    expect(c3.isExactFactorOfTen).toBe(false);
    expect(c3.approxTenths).toBe(3);

    expect(compareTenths(16, 24)).toBe('<');
    expect(compareTenths(15, 15)).toBe('=');
    expect(compareTenths(23, 18)).toBe('>');
  });

  it('describes the combined add/subtract result the scenes lay out (whole units + remainder)', () => {
    // 1/2 + 1/3 = 3/6 + 2/6 = 5/6 : under one whole, 5 sixths filled
    const sum = addSubOutcome('add', { num: 1, den: 2 }, { num: 1, den: 3 }, false);
    expect(sum).toMatchObject({ resDen: 6, resNum: 5, wholeCount: 0, remNum: 5 });

    // 3/4 + 3/4 = 6/4 unsimplified (one whole + 2 quarters) but 3/2 once simplified
    const raw = addSubOutcome('add', { num: 3, den: 4 }, { num: 3, den: 4 }, false);
    expect(raw).toMatchObject({ resDen: 4, resNum: 6, wholeCount: 1, remNum: 2 });
    const simple = addSubOutcome('add', { num: 3, den: 4 }, { num: 3, den: 4 }, true);
    expect(simple).toMatchObject({ resDen: 2, resNum: 3, wholeCount: 1, remNum: 1 });

    // 1 1/2 takes two vessels (a whole and a half); 1/2 + 1/2 = 1 takes one; 1 + 1 takes two wholes
    expect(raw.pieces).toBe(2);
    expect(addSubOutcome('add', { num: 1, den: 2 }, { num: 1, den: 2 }, false)).toMatchObject({ wholeCount: 1, remNum: 0, pieces: 1 });
    expect(addSubOutcome('add', { num: 2, den: 2 }, { num: 3, den: 3 }, false)).toMatchObject({ wholeCount: 2, remNum: 0, pieces: 2 });
    expect(sum.pieces).toBe(1);

    // 1/2 − 1/3 = 1/6
    const diff = addSubOutcome('sub', { num: 1, den: 2 }, { num: 1, den: 3 }, true);
    expect(diff).toMatchObject({ resDen: 6, resNum: 1, wholeCount: 0, remNum: 1 });

    // taking away more than there is never goes below empty
    const under = addSubOutcome('sub', { num: 1, den: 4 }, { num: 3, den: 4 }, false);
    expect(under.resNum).toBe(0);
    expect(under.wholeCount).toBe(0);
    expect(under.shortfall).toBe(true);
    expect(under.takenNum).toBe(1); // all of A is used up, B still wants 2 more
  });

  it('tells subtraction which pieces were taken away and when there is not enough', () => {
    // 1/2 − 1/3 on sixths: 3 pieces, 2 taken, 1 left
    const sub = addSubOutcome('sub', { num: 1, den: 2 }, { num: 1, den: 3 }, false);
    expect(sub).toMatchObject({ resDen: 6, remNum: 1, takenNum: 2, shortfall: false });

    // simplified 3/4 − 1/4 = 1/2: B (1/4) is half a piece of the 1/2 result, so nothing is ghosted
    const simplified = addSubOutcome('sub', { num: 3, den: 4 }, { num: 1, den: 4 }, true);
    expect(simplified).toMatchObject({ resDen: 2, resNum: 1, takenNum: 0, shortfall: false });

    // adding never takes anything
    expect(addSubOutcome('add', { num: 1, den: 2 }, { num: 1, den: 3 }, false).takenNum).toBe(0);

    // 1/3 − 1/2 does not fit: nothing left, and the sign of the answer is kept when written
    const short = addSubOutcome('sub', { num: 1, den: 3 }, { num: 1, den: 2 }, true);
    expect(short).toMatchObject({ resNum: 0, shortfall: true });
    expect(formatMixed(short.calc.simplified)).toBe('-1/6');
    expect(formatMixed({ num: -7, den: 6 })).toBe('-1 1/6');
    expect(formatMixed({ num: 0, den: 5 })).toBe('0');
  });
});
