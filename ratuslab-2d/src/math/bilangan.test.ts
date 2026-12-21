import { describe, expect, it } from 'vitest';
import {
  bundleCountSteps,
  compareStepwise,
  decompose,
  expandedForm,
  expandedWords,
  isOrdered,
  lineWindow,
  neighbours,
  numberToIndonesianWords as w,
  skipSeries,
  swapDigits,
  ticks,
  valueOfPieces,
  wordParts,
} from './bilangan';

describe('numberToIndonesianWords', () => {
  it('follows baku Indonesian rules', () => {
    expect(w(0)).toBe('nol');
    expect(w(1)).toBe('satu');
    expect(w(10)).toBe('sepuluh');
    expect(w(11)).toBe('sebelas');
    expect(w(12)).toBe('dua belas');
    expect(w(19)).toBe('sembilan belas');
    expect(w(20)).toBe('dua puluh');
    expect(w(40)).toBe('empat puluh');
    expect(w(42)).toBe('empat puluh dua');
    expect(w(58)).toBe('lima puluh delapan');
    expect(w(99)).toBe('sembilan puluh sembilan');
    expect(w(100)).toBe('seratus');
  });
  it('tags parts with their place', () => {
    expect(wordParts(73)).toEqual([
      { text: 'tujuh puluh', place: 'puluhan' },
      { text: 'tiga', place: 'satuan' },
    ]);
    expect(wordParts(100)[0].place).toBe('ratusan');
    expect(wordParts(15)[0].place).toBe('puluhan');
  });
  it('clamps to the lab range', () => {
    expect(w(150)).toBe('seratus');
    expect(w(-3)).toBe('nol');
  });
});

describe('place value', () => {
  it('decomposes and expands', () => {
    expect(decompose(57)).toEqual({ ratusan: 0, puluhan: 5, satuan: 7 });
    expect(decompose(100)).toEqual({ ratusan: 1, puluhan: 0, satuan: 0 });
    expect(expandedForm(57)).toBe('50 + 7');
    expect(expandedForm(40)).toBe('40');
    expect(expandedForm(40, true)).toBe('40 + 0');
    expect(expandedForm(100)).toBe('100');
    expect(expandedWords(46)).toBe('4 puluhan + 6 satuan');
  });
  it('swaps digits', () => {
    expect(swapDigits(38)).toBe(83);
    expect(swapDigits(83)).toBe(38);
    expect(swapDigits(5)).toBe(50);
    expect(swapDigits(40)).toBe(4);
    expect(swapDigits(100)).toBeNull();
  });
});

describe('comparison', () => {
  it('checks tens first', () => {
    const c = compareStepwise(47, 52);
    expect(c.op).toBe('<');
    expect(c.deciding).toBe('puluhan');
    expect(c.steps).toHaveLength(1);
    expect(c.sentence).toBe('47 lebih kecil dari 52');
  });
  it('moves to ones when tens are equal', () => {
    const c = compareStepwise(64, 69);
    expect(c.deciding).toBe('satuan');
    expect(c.steps.map((s) => s.place)).toEqual(['puluhan', 'satuan']);
  });
  it('handles 100 and equality', () => {
    expect(compareStepwise(100, 99).deciding).toBe('ratusan');
    const e = compareStepwise(38, 38);
    expect(e.op).toBe('=');
    expect(e.deciding).toBeNull();
  });
  it('orders', () => {
    expect(isOrdered([19, 28, 42, 60, 75], 'naik')).toBe(true);
    expect(isOrdered([75, 60, 42], 'turun')).toBe(true);
    expect(isOrdered([28, 19], 'naik')).toBe(false);
  });
});

describe('number line', () => {
  it('zooms to a tens range', () => {
    expect(lineWindow(10, 47)).toEqual({ step: 10, from: 0, to: 100 });
    expect(lineWindow(1, 47)).toEqual({ step: 1, from: 40, to: 50 });
    expect(lineWindow(1, 100)).toEqual({ step: 1, from: 90, to: 100 });
    expect(ticks(lineWindow(1, 47))).toHaveLength(11);
  });
});

describe('hundred chart', () => {
  it('makes skip patterns', () => {
    expect(skipSeries(5).slice(0, 4)).toEqual([5, 10, 15, 20]);
    expect(skipSeries(10)).toHaveLength(10);
    expect(skipSeries(2)).toHaveLength(50);
    expect(skipSeries(1)).toHaveLength(100);
  });
  it('finds neighbours inside the chart', () => {
    expect(neighbours(45)).toEqual({ kiri: 44, kanan: 46, atas: 35, bawah: 55 });
    expect(neighbours(11)).toEqual({ kiri: null, kanan: 12, atas: 1, bawah: 21 });
    expect(neighbours(10)).toEqual({ kiri: 9, kanan: null, atas: null, bawah: 20 });
    expect(neighbours(100)).toEqual({ kiri: 99, kanan: null, atas: 90, bawah: null });
  });
  it('counts with bundles', () => {
    expect(bundleCountSteps(43)).toEqual([10, 20, 30, 40, 41, 42, 43]);
    expect(bundleCountSteps(7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
});

describe('word pieces', () => {
  it('builds values', () => {
    expect(valueOfPieces('empat puluh', 'dua')).toBe(42);
    expect(valueOfPieces('sebelas', 'dua')).toBe(11);
    expect(valueOfPieces('seratus', null)).toBe(100);
    expect(valueOfPieces(null, 'tujuh')).toBe(7);
  });
});
