import { describe, expect, it } from 'vitest';
import {
  buildAddTrace,
  buildDivTrace,
  buildMulTrace,
  buildSubTrace,
  makeGreedyRupiah,
  sumRupiah,
} from '../operationTrace';
import {
  formatIdNumber,
  getDigitsMap,
  getZeroPlaceholders,
  terbilangId,
} from '../terbilang';

describe('terbilang & place value engine', () => {
  it('spells Indonesian numbers up to 1.000.000 accurately including zeros', () => {
    expect(terbilangId(405_070)).toBe('empat ratus lima ribu tujuh puluh');
    expect(terbilangId(308_015)).toBe('tiga ratus delapan ribu lima belas');
    expect(terbilangId(1_000_000)).toBe('satu juta');
    expect(terbilangId(1_111)).toBe('seribu seratus sebelas');
    expect(formatIdNumber(745_250)).toBe('745.250');

    expect(getZeroPlaceholders(405_070)).toEqual(['puluhan_ribu', 'ratusan', 'satuan']);
    expect(getDigitsMap(405_070).ratusan_ribu).toBe(4);
  });

  it('computes addition carry and subtraction borrowing across zeros', () => {
    const add = buildAddTrace(485_750, 264_500);
    expect(add.result).toBe(750_250);
    expect(add.carries.some((c) => c > 0)).toBe(true);

    const sub = buildSubTrace(500_000, 124_750);
    expect(sub.result).toBe(375_250);
    expect(sub.borrowingAcrossZeros).toBe(true);
  });

  it('keeps intermediate zeros and only regroups when the column is reached', () => {
    const sub = buildSubTrace(500_000, 124_750);
    expect(sub.steps.map(step => step.highlightCol)).toEqual([6, 5, 4, 3, 2, 1]);
    expect(sub.steps[0].topDigits).toEqual([0, 5, 0, 0, 0, 0, 0]);
    expect(sub.steps[1].topDigits).toEqual([0, 4, 9, 9, 9, 10, 0]);
    expect(buildSubTrace(0, 0).steps).toHaveLength(1);
    expect(buildAddTrace(999_999, 1).steps).toHaveLength(7);
    expect(buildAddTrace(101, 1).steps).toHaveLength(3);
  });

  it('identifies the source only on the step that exchanges disks', () => {
    const across = buildSubTrace(500_000, 124_750).steps;
    expect(across.map(step => step.exchangeFrom)).toEqual([undefined, 1, undefined, undefined, undefined, undefined]);
    expect(buildSubTrace(32, 8).steps[0].exchangeFrom).toBe(5);
    expect(buildSubTrace(1_000_000, 1).steps[0].exchangeFrom).toBe(0);
    expect(buildAddTrace(98, 7).steps.map(step => step.exchangeFrom)).toEqual([6, 5, undefined]);
  });

  it('computes area model multiplication and porogapit division up to 1.000.000', () => {
    const mul = buildMulTrace(2_450, 25);
    expect(mul.result).toBe(61_250);
    expect(mul.partsA).toEqual([2000, 400, 50]);
    expect(mul.partsB).toEqual([20, 5]);

    const div1 = buildDivTrace(648_000, 4);
    expect(div1.quotient).toBe(162_000);
    expect(div1.remainder).toBe(0);

    const div2 = buildDivTrace(156_250, 25);
    expect(div2.quotient).toBe(6_250);
    expect(div2.remainder).toBe(0);
  });

  it('decomposes Rupiah amounts flexibly and sums bills accurately', () => {
    const greedy = makeGreedyRupiah(275_500);
    expect(sumRupiah(greedy)).toBe(275_500);
    expect(greedy[100_000]).toBe(2);
    expect(greedy[50_000]).toBe(1);
    expect(greedy[20_000]).toBe(1);
    expect(greedy[5_000]).toBe(1);
    expect(greedy[500]).toBe(1);
  });
});
