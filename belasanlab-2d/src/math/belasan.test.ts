import { describe, expect, it } from 'vitest';
import { cellOf, compare, expanded, isOrdered, makeTen, numberWord, placeValue, randomCards, spokenOf } from './belasan';
import { SCENES, STORIES, resultOf, storiesOf } from './cerita';

describe('bilangan 0–20', () => {
  it('names the numbers', () => {
    expect([10, 11, 12, 16, 19, 20].map(numberWord)).toEqual(['sepuluh', 'sebelas', 'dua belas', 'enam belas', 'sembilan belas', 'dua puluh']);
    expect(spokenOf('15 − 7 = 8')).toBe('lima belas kurang tujuh sama dengan delapan');
  });
  it('splits into puluhan and satuan', () => {
    expect(placeValue(16)).toEqual({ puluhan: 1, satuan: 6 });
    expect(placeValue(20)).toEqual({ puluhan: 2, satuan: 0 });
    expect(expanded(14)).toBe('14 = 10 + 4');
  });
  it('fills the first ten-frame before the second', () => {
    expect(cellOf(9)).toEqual({ frame: 0, row: 1, col: 4 });
    expect(cellOf(10)).toEqual({ frame: 1, row: 0, col: 0 });
  });
});

describe('banding & urut', () => {
  it('compares two groups', () => {
    expect(compare(13, 17)).toMatchObject({ id: 'lebih_sedikit', symbol: '<', diff: 4, paired: 13 });
    expect(compare(17, 13)).toMatchObject({ id: 'lebih_banyak', symbol: '>' });
    expect(compare(12, 12)).toMatchObject({ id: 'sama_banyak', symbol: '=', diff: 0 });
  });
  it('checks an order both ways', () => {
    expect(isOrdered([12, 15, 18, 19], 'naik')).toBe(true);
    expect(isOrdered([12, 15, 18, 19], 'turun')).toBe(false);
    expect(isOrdered([19, 12], 'turun')).toBe(true);
  });
  it('deals different, unsorted cards', () => {
    for (const count of [3, 4, 5])
      for (let k = 0; k < 200; k++) {
        const c = randomCards(count);
        expect(new Set(c).size).toBe(count);
        expect(c.every((n) => n >= 1 && n <= 20)).toBe(true);
        expect(isOrdered(c, 'naik') || isOrdered(c, 'turun')).toBe(false);
      }
  });
});

describe('tambah & cerita', () => {
  it('makes ten first', () => {
    expect(makeTen(8, 5)).toEqual({ toTen: 2, rest: 3, crosses: true });
    expect(makeTen(12, 5)).toEqual({ toTen: 0, rest: 5, crosses: false });
    expect(makeTen(4, 3)).toEqual({ toTen: 3, rest: 0, crosses: false });
  });
  it('every story stays within 0–20 and names its own numbers', () => {
    for (const s of STORIES) {
      const r = resultOf(s, s.sign, s.b);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThanOrEqual(20);
      expect(s.lines[0]).toContain(String(s.a));
      expect(s.lines[1]).toContain(String(s.b));
    }
    for (const sc of SCENES) expect(new Set(storiesOf(sc).map((s) => s.sign)).size).toBe(2);
  });
});
