import { describe, expect, it } from 'vitest';
import { numberToIndonesianWords, valueOfPieces } from './bilangan';
import { KASUS_PENTING, PIECE_GROUPS, bacaNote, belasanSum, nameParts, nameText, pieceIsWhole, piecesOf, sideBySide } from './baca';

describe('nameParts', () => {
  it('colours tens and ones', () => {
    expect(nameParts(73)).toEqual([
      { text: 'tujuh puluh', place: 'puluhan' },
      { text: 'tiga', place: 'satuan' },
    ]);
    expect(nameParts(40)).toEqual([{ text: 'empat puluh', place: 'puluhan' }]);
    expect(nameParts(100)).toEqual([{ text: 'seratus', place: 'ratusan' }]);
    expect(nameParts(6)).toEqual([{ text: 'enam', place: 'satuan' }]);
  });
  it('splits belasan into ones + belas', () => {
    expect(nameParts(12).map((p) => p.place)).toEqual(['satuan', 'puluhan']);
    expect(nameParts(11)[1].glue).toBe(true);
  });
  it('joins back to the baku name for every number', () => {
    for (let n = 0; n <= 100; n++) expect(nameText(n)).toBe(numberToIndonesianWords(n));
  });
});

describe('piecesOf', () => {
  it('round-trips through valueOfPieces for 1…100', () => {
    for (let n = 1; n <= 100; n++) {
      const { p, s } = piecesOf(n);
      expect(valueOfPieces(p, s)).toBe(n);
    }
  });
  it('gives whole pieces for belasan and seratus', () => {
    expect(piecesOf(12)).toEqual({ p: 'dua belas', s: null });
    expect(piecesOf(100)).toEqual({ p: 'seratus', s: null });
    expect(piecesOf(58)).toEqual({ p: 'lima puluh', s: 'delapan' });
    expect(pieceIsWhole('sebelas')).toBe(true);
    expect(pieceIsWhole('empat puluh')).toBe(false);
  });
  it('groups every piece exactly once', () => {
    expect(PIECE_GROUPS.belasan).toHaveLength(10);
    expect(PIECE_GROUPS.puluhan).toHaveLength(9);
    expect(PIECE_GROUPS.satuan).toHaveLength(9);
  });
});

describe('mistakes and notes', () => {
  it('shows the side-by-side mistake', () => {
    expect(sideBySide(46)).toBe('406');
    expect(sideBySide(12)).toBe('102');
    expect(sideBySide(40)).toBeNull();
    expect(sideBySide(7)).toBeNull();
    expect(sideBySide(100)).toBeNull();
  });
  it('explains belasan as 10 + n', () => {
    expect(belasanSum(11)).toBe('sebelas = 10 + 1');
    expect(belasanSum(19)).toBe('sembilan belas = 10 + 9');
    expect(belasanSum(20)).toBeNull();
  });
  it('has a note for every number and the PRD presets', () => {
    for (let n = 0; n <= 100; n++) expect(bacaNote(n).length).toBeGreaterThan(10);
    expect(bacaNote(46)).toContain('bukan 406');
    expect(KASUS_PENTING.map((k) => k.n)).toEqual([11, 12, 19, 20, 40, 58, 99, 100]);
  });
});
