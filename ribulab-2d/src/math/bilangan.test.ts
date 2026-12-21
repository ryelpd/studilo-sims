import { describe, expect, it } from 'vitest';
import {
  allArrangements,
  compareStepwise,
  decompose,
  digitInfo,
  expandedForm,
  expandedWords,
  formatNumber,
  isOrdered,
  largestFrom,
  lineWindow,
  numberToIndonesianWords as w,
  smallestFrom,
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
    expect(w(45)).toBe('empat puluh lima');
    expect(w(100)).toBe('seratus');
    expect(w(105)).toBe('seratus lima');
    expect(w(111)).toBe('seratus sebelas');
    expect(w(205)).toBe('dua ratus lima');
    expect(w(210)).toBe('dua ratus sepuluh');
    expect(w(305)).toBe('tiga ratus lima');
    expect(w(400)).toBe('empat ratus');
    expect(w(405)).toBe('empat ratus lima');
    expect(w(709)).toBe('tujuh ratus sembilan');
    expect(w(742)).toBe('tujuh ratus empat puluh dua');
    expect(w(999)).toBe('sembilan ratus sembilan puluh sembilan');
    expect(w(1000)).toBe('seribu');
  });
  it('tags parts with their place', () => {
    expect(wordParts(405)).toEqual([
      { text: 'empat ratus', place: 'ratusan' },
      { text: 'lima', place: 'satuan' },
    ]);
    expect(wordParts(1000)[0].place).toBe('ribuan');
  });
  it('clamps to the lab range', () => {
    expect(w(1500)).toBe('seribu');
    expect(w(-3)).toBe('nol');
  });
});

describe('place value', () => {
  it('decomposes and expands', () => {
    expect(decompose(684)).toEqual({ ribuan: 0, ratusan: 6, puluhan: 8, satuan: 4 });
    expect(decompose(1000)).toEqual({ ribuan: 1, ratusan: 0, puluhan: 0, satuan: 0 });
    expect(expandedForm(684)).toBe('600 + 80 + 4');
    expect(expandedForm(405)).toBe('400 + 5');
    expect(expandedForm(405, true)).toBe('400 + 0 + 5');
    expect(expandedForm(1000)).toBe('1.000');
    expect(expandedWords(684)).toBe('6 ratusan + 8 puluhan + 4 satuan');
  });
  it('separates place from digit value', () => {
    expect(digitInfo(472, 'ratusan')).toEqual({ digit: 4, value: 400, placeLabel: 'Ratusan' });
    expect(digitInfo(684, 'puluhan').value).toBe(80);
  });
  it('formats the thousands dot', () => {
    expect(formatNumber(1000)).toBe('1.000');
    expect(formatNumber(999)).toBe('999');
  });
});

describe('compareStepwise', () => {
  it('stops at the first different place', () => {
    const c = compareStepwise(348, 384);
    expect(c.op).toBe('<');
    expect(c.deciding).toBe('puluhan');
    expect(c.steps.map((s) => s.place)).toEqual(['ratusan', 'puluhan']);
    expect(c.sentence).toBe('348 lebih kecil dari 384');
  });
  it('does not fall for the biggest-digit trap', () => {
    const c = compareStepwise(298, 301);
    expect(c.op).toBe('<');
    expect(c.deciding).toBe('ratusan');
  });
  it('handles equality and 1.000', () => {
    expect(compareStepwise(505, 505).op).toBe('=');
    expect(compareStepwise(505, 505).deciding).toBeNull();
    const c = compareStepwise(1000, 999);
    expect(c.op).toBe('>');
    expect(c.deciding).toBe('ribuan');
    expect(c.sentence).toBe('1.000 lebih besar dari 999');
  });
});

describe('ordering & number line', () => {
  it('checks order', () => {
    expect(isOrdered([180, 390, 405, 425, 750], 'naik')).toBe(true);
    expect(isOrdered([750, 425, 405], 'turun')).toBe(true);
    expect(isOrdered([390, 180], 'naik')).toBe(false);
  });
  it('picks zoom windows', () => {
    expect(lineWindow(100, 390)).toEqual({ step: 100, from: 0, to: 1000 });
    expect(lineWindow(10, 390)).toEqual({ step: 10, from: 300, to: 400 });
    expect(lineWindow(1, 390)).toEqual({ step: 1, from: 380, to: 400 });
    expect(lineWindow(1, 386)).toEqual({ step: 1, from: 380, to: 400 });
    expect(lineWindow(10, 1000).to).toBe(1000);
    expect(ticks(lineWindow(10, 345))).toHaveLength(11);
  });
});

describe('digit cards', () => {
  it('builds largest and smallest', () => {
    expect(largestFrom([3, 0, 7])).toBe(730);
    expect(smallestFrom([3, 0, 7])).toBe(307);
    expect(smallestFrom([0, 0, 5])).toBe(500);
    expect(allArrangements([3, 0, 7])).toEqual([307, 370, 703, 730]);
  });
});

describe('word pieces', () => {
  it('reads picked names', () => {
    expect(valueOfPieces('tujuh ratus', 'empat puluh', 'dua')).toBe(742);
    expect(valueOfPieces('enam ratus', null, 'delapan')).toBe(608);
    expect(valueOfPieces('seratus', 'sebelas', null)).toBe(111);
    expect(valueOfPieces(null, 'dua belas', null)).toBe(12);
  });
});
