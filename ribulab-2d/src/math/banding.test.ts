import { describe, expect, it } from 'vitest';
import { compareStepwise } from './bilangan';
import { CARD_SETS, checkOrder, fitWindow, randomSet, shuffleUnordered, stackLevels, stepChip, stepSentence, tweenWindow } from './banding';

describe('stepSentence', () => {
  it('walks 348 vs 384: same hundreds, then tens decide', () => {
    const c = compareStepwise(348, 384);
    expect(stepSentence(c, 0, 348, 384)).toBe('Ratusan: 300 dan 300 sama, lanjut ke puluhan!');
    expect(stepSentence(c, 1, 348, 384)).toBe('Puluhan: 40 dan 80 berbeda! 40 lebih kecil dari 80, perbandingan selesai!');
    expect(stepChip(c.steps[1])).toBe('40 < 80');
  });
  it('finishes equal numbers on the ones', () => {
    const c = compareStepwise(505, 505);
    expect(c.steps).toHaveLength(3);
    expect(stepSentence(c, 2, 505, 505)).toContain('505 sama dengan 505');
  });
  it('1000 vs 999 is decided by ribuan', () => {
    const c = compareStepwise(1000, 999);
    expect(stepSentence(c, 0, 1000, 999)).toBe('Ribuan: 1.000 dan 0 berbeda! 1.000 lebih besar dari 0, perbandingan selesai!');
  });
});

describe('checkOrder', () => {
  it('accepts a sorted rail', () => {
    const r = checkOrder([180, 390, 405, 425, 750], 'naik');
    expect(r.ordered && r.allPlaced).toBe(true);
    expect(r.text).toBe('Urutan kartumu sudah sejajar!');
    expect(r.chain).toBe('180 < 390 < 405 < 425 < 750');
  });
  it('points at the first swapped pair, friendly', () => {
    const r = checkOrder([180, 405, 390, 425, 750], 'naik');
    expect(r.wrong).toEqual([1, 2]);
    expect(r.text).toBe('Lihat garisnya: 390 ada di kiri 405, coba tukar.');
  });
  it('works largest → smallest and with gaps', () => {
    expect(checkOrder([750, null, 405, 390], 'turun').text).toBe('Sejauh ini sudah urut! Masih ada kartu di meja.');
    expect(checkOrder([390, 405], 'turun').text).toBe('Lihat garisnya: 405 ada di kanan 390, coba tukar.');
    expect(checkOrder([null, null], 'naik').placed).toHaveLength(0);
  });
});

describe('fitWindow', () => {
  it('fits every preset set inside 0…1000', () => {
    for (const s of CARD_SETS) {
      const w = fitWindow(s);
      expect(w.from).toBeLessThanOrEqual(Math.min(...s));
      expect(w.to).toBeGreaterThanOrEqual(Math.max(...s));
      expect(w.from).toBeGreaterThanOrEqual(0);
      expect(w.to).toBeLessThanOrEqual(1000);
    }
    expect(fitWindow([390, 405, 180, 750, 425])).toEqual({ from: 100, to: 800 });
    expect(fitWindow([299, 301, 310, 290, 309])).toEqual({ from: 280, to: 320 });
  });
});

describe('stackLevels', () => {
  it('lifts close labels to another level', () => {
    expect(stackLevels([100, 110, 400], 50)).toEqual([0, 1, 0]);
  });
});

describe('random sets', () => {
  it('are distinct, in range and not already ordered', () => {
    let seed = 3;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 40; k++) {
      const s = randomSet(5, rand);
      expect(new Set(s).size).toBe(s.length);
      expect(s.every((v) => v > 0 && v <= 1000)).toBe(true);
    }
    const sh = shuffleUnordered([1, 2, 3, 4], rand);
    expect(sh.join() === '1,2,3,4' || sh.join() === '4,3,2,1').toBe(false);
  });
});

describe('tweenWindow', () => {
  it('starts and ends at the given windows', () => {
    const a = { from: 0, to: 1000 };
    const b = { from: 300, to: 400 };
    expect(tweenWindow(a, b, 0).from).toBeCloseTo(0);
    expect(tweenWindow(a, b, 1).from).toBeCloseTo(300);
    expect(tweenWindow(a, b, 1).to).toBeCloseTo(400);
    const m = tweenWindow(a, b, 0.5);
    expect(m.to - m.from).toBeCloseTo(Math.sqrt(1000 * 100));
  });
});
