import { describe, expect, it } from 'vitest';
import {
  basketSlot,
  cleanTaken,
  countBackWords,
  frogTrail,
  frogTrailForward,
  hopPoint,
  nextToTake,
  partsText,
  reverseParts,
  reverseSpoken,
  rowX,
  selisih,
  selisihParts,
  selisihReverseParts,
  selisihSpoken,
  subParts,
  takeAway,
  takeSpoken,
  traySlot,
} from './kurang';

describe('3A petik & ambil', () => {
  it('builds the live sentence, including − 0 and habis', () => {
    expect(partsText(subParts(8, 3))).toBe('8 − 3 = 5');
    expect(partsText(subParts(8, 0))).toBe('8 − 0 = 8');
    expect(partsText(subParts(6, 6))).toBe('6 − 6 = 0');
    expect(subParts(8, 3).map((p) => p.role)).toEqual(['awal', 'op', 'ambil', 'op', 'sisa']);
    expect(takeAway(6, 6)).toEqual({ start: 6, taken: 6, remaining: 0, habis: true });
    expect(takeAway(4, 9).taken).toBe(4);
  });
  it('kebalikan turns 8 − 3 = 5 into 5 + 3 = 8', () => {
    expect(partsText(reverseParts(8, 3))).toBe('5 + 3 = 8');
    expect(reverseSpoken(8, 3)).toContain('lima tambah tiga sama dengan delapan');
  });
  it('speaks the result and says habis at zero', () => {
    expect(takeSpoken(8, 3)).toBe('delapan kurang tiga sama dengan lima. Sisa lima.');
    expect(takeSpoken(3, 3)).toContain('Habis');
  });
  it('takes the last object still on the tray', () => {
    expect(nextToTake([], 8)).toBe(7);
    expect(nextToTake([7, 6], 8)).toBe(5);
    expect(nextToTake([0, 1, 2], 3)).toBeNull();
  });
  it('cleans taken lists', () => {
    expect(cleanTaken([7, 7, 2, 12, -1, 1.5], 8)).toEqual([7, 2]);
  });
  it('lays the tray out like a ten-frame', () => {
    expect(traySlot(0, 10)).toEqual({ x: -300, y: -79 });
    expect(traySlot(9, 10)).toEqual({ x: 300, y: 79 });
    expect(traySlot(5, 7).x).toBe(-300);
    expect(traySlot(1, 3)).toEqual({ x: 0, y: 0 });
    expect(basketSlot(0).y).toBeLessThan(basketSlot(5).y);
  });
});

describe('3B katak lompat mundur', () => {
  it('counts back and stops softly at 0', () => {
    expect(frogTrail(8, 3)).toEqual([7, 6, 5]);
    expect(frogTrail(2, 5)).toEqual([1, 0]);
    expect(frogTrailForward(5, 3)).toEqual([6, 7, 8]);
    expect(countBackWords(8, 3)).toBe('delapan… tujuh, enam, lima');
    expect(countBackWords(4, 0)).toBe('empat');
  });
  it('hops along a parabola', () => {
    expect(hopPoint(100, 0, 500, 80, 0)).toEqual({ x: 100, y: 500 });
    expect(hopPoint(100, 0, 500, 80, 0.5)).toEqual({ x: 50, y: 420 });
  });
});

describe('3C bandingkan barisan', () => {
  it('finds pairs and the difference', () => {
    expect(selisih(8, 5)).toMatchObject({ paired: 5, extra: 3, more: 'atas', big: 8, small: 5 });
    expect(selisih(2, 7).more).toBe('bawah');
    expect(selisih(4, 4).more).toBeNull();
  });
  it('writes 8 − 5 = 3 with the longer row first', () => {
    expect(partsText(selisihParts(8, 5))).toBe('8 − 5 = 3');
    expect(partsText(selisihParts(3, 9))).toBe('9 − 3 = 6');
    expect(selisihParts(3, 9)[0].role).toBe('b');
    expect(partsText(selisihReverseParts(8, 5))).toBe('5 + 3 = 8');
  });
  it('speaks the selisih', () => {
    expect(selisihSpoken(8, 5, 'apel merah', 'apel hijau')).toContain('tiga apel merah yang tidak punya pasangan');
    expect(selisihSpoken(4, 4, 'a', 'b')).toContain('sama banyak');
  });
  it('lines rows up in columns, or spreads them loose', () => {
    expect(rowX(3, 8, true, 100, 120, 1000)).toBe(460);
    expect(rowX(4, 5, false, 100, 120, 1000)).toBe(1100);
    expect(rowX(0, 1, false, 100, 120, 1000)).toBe(100);
  });
});
