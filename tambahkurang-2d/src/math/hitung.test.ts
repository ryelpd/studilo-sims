import { describe, expect, it } from 'vitest';
import { addExpr, addSpoken, balance, bondPairs, bondsOf, countBack, countOn, difference, numberWord, subExpr, tenFrameCell } from './hitung';

describe('hitung 0–10', () => {
  it('words and sentences', () => {
    expect(numberWord(0)).toBe('nol');
    expect(numberWord(10)).toBe('sepuluh');
    expect(addExpr(4, 3)).toBe('4 + 3 = 7');
    expect(subExpr(8, 3)).toBe('8 − 3 = 5');
    expect(addSpoken(4, 3)).toBe('empat tambah tiga sama dengan tujuh');
  });
  it('number bonds', () => {
    expect(bondsOf(3)).toEqual([[3, 0], [2, 1], [1, 2], [0, 3]]);
    expect(bondPairs(10).map(([a, b]) => `${a}+${b}`)).toEqual(['10+0', '9+1', '8+2', '7+3', '6+4', '5+5']);
  });
  it('counting on and back stay within 0–10', () => {
    expect(countOn(4, 3)).toEqual([5, 6, 7]);
    expect(countOn(9, 3)).toEqual([10]);
    expect(countBack(8, 3)).toEqual([7, 6, 5]);
    expect(countBack(2, 5)).toEqual([1, 0]);
  });
  it('ten frame, difference and balance', () => {
    expect(tenFrameCell(0)).toEqual({ row: 0, col: 0 });
    expect(tenFrameCell(7)).toEqual({ row: 1, col: 2 });
    expect(difference(8, 5)).toEqual({ paired: 5, extra: 3, more: 'atas' });
    expect(balance(4, 4)).toBe(0);
    expect(balance(5, 3)).toBe(-1);
  });
});
