import { describe, expect, it } from 'vitest';
import { compareStepwise, numberToIndonesianWords } from './bilangan';
import { CARD_SETS, PAIRS, betweenText, chainWords, checkOrder, lineHint, pairHint, randomSet, shuffleUnordered, snapOnLine, spoken, spreadX, stackLevels, stepChip, stepSentence, tweenWindow } from './banding';

/** Small deterministic PRNG for the random helpers. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

describe('stepSentence', () => {
  it('stops at the tens when they differ', () => {
    const cmp = compareStepwise(47, 52);
    expect(cmp.steps).toHaveLength(1);
    expect(stepSentence(cmp, 0, 47, 52)).toBe('Puluhan: 47 punya 4 puluhan, 52 punya 5 puluhan. Berbeda! Jadi 47 lebih kecil dari 52.');
    expect(stepChip(cmp.steps[0])).toBe('4 < 5');
  });
  it('moves on to the ones when the tens are the same', () => {
    const cmp = compareStepwise(64, 69);
    expect(cmp.steps).toHaveLength(2);
    expect(stepSentence(cmp, 0, 64, 69)).toContain('Sama! Lanjut cek satuan.');
    expect(stepSentence(cmp, 1, 64, 69)).toContain('Jadi 64 lebih kecil dari 69.');
  });
  it('says "sama dengan" for equal numbers', () => {
    const cmp = compareStepwise(25, 25);
    expect(stepSentence(cmp, 1, 25, 25)).toContain('Jadi 25 sama dengan 25.');
    expect(stepChip(cmp.steps[1])).toBe('5 = 5');
  });
  it('starts with the hundreds for 100', () => {
    const cmp = compareStepwise(90, 100);
    expect(cmp.steps[0].place).toBe('ratusan');
    expect(stepSentence(cmp, 0, 90, 100)).toBe('Ratusan: 90 punya 0 ratusan, 100 punya 1 ratusan. Berbeda! Jadi 90 lebih kecil dari 100.');
  });
  it('is empty past the last step', () => {
    expect(stepSentence(compareStepwise(3, 8), 5, 3, 8)).toBe('');
  });
});

describe('spoken', () => {
  it('reads numerals as words', () => {
    expect(spoken('47 lebih kecil dari 52')).toBe('empat puluh tujuh lebih kecil dari lima puluh dua');
    expect(spoken('Puluhan: 11 punya 1 puluhan')).toBe('Puluhan: sebelas punya satu puluhan');
  });
});

describe('pairs', () => {
  it('has the PRD examples with hints', () => {
    expect(PAIRS.map((p) => `${p.a}-${p.b}`)).toEqual(['47-52', '64-69', '38-83', '90-100', '25-25']);
    expect(pairHint(38, 83)).toContain('tertukar');
    expect(pairHint(1, 2)).toBeNull();
  });
});

describe('checkOrder', () => {
  it('accepts an ascending rail', () => {
    const r = checkOrder([19, 28, 42, 60, 75], 'naik');
    expect(r.ordered && r.allPlaced).toBe(true);
    expect(r.chain).toBe('19 < 28 < 42 < 60 < 75');
  });
  it('finds the first pair out of order, gently', () => {
    const r = checkOrder([19, 42, 28, null], 'naik');
    expect(r.wrong).toEqual([1, 2]);
    expect(r.text).toBe('Lihat talinya: 28 ada di kiri 42. Coba tukar?');
    expect(r.text.toLowerCase()).not.toContain('salah');
  });
  it('works from largest to smallest', () => {
    expect(checkOrder([75, 60, 60, 19], 'turun').ordered).toBe(true);
    expect(checkOrder([75, 60, 60, 19], 'turun').chain).toBe('75 > 60 = 60 > 19');
    expect(checkOrder([60, 75], 'turun').wrong).toEqual([0, 1]);
  });
  it('handles an empty rail', () => {
    const r = checkOrder([null, null, null], 'naik');
    expect(r.placed).toHaveLength(0);
    expect(r.text).toContain('Geser kartu');
  });
});

describe('chainWords', () => {
  it('reads the chain aloud in baku words', () => {
    expect(chainWords([19, 28, 100], numberToIndonesianWords)).toBe('sembilan belas, lebih kecil dari dua puluh delapan, lebih kecil dari seratus');
  });
});

describe('number-line helpers', () => {
  it('snaps a card close to its point', () => {
    expect(snapOnLine(42, 44, 3)).toBe(42);
    expect(snapOnLine(42, 47, 3)).toBe(47);
    expect(snapOnLine(42, 120, 0)).toBe(100);
  });
  it('describes neighbourhoods', () => {
    expect(betweenText(42)).toBe('42 ada di antara 40 dan 50.');
    expect(betweenText(60)).toContain('tepat');
    expect(betweenText(100)).toContain('ujung kanan');
    expect(lineHint(42, 42)).toContain('sudah tepat');
    expect(lineHint(42, 30)).toContain('ke kanan');
    expect(lineHint(42, 55)).toContain('ke kiri');
  });
  it('stacks labels that are too close', () => {
    expect(stackLevels([0, 50, 300], 100, 3)).toEqual([0, 1, 0]);
    expect(stackLevels([0, 10, 20, 30], 100, 2)[3]).toBeLessThan(2);
  });
  it('spreads crowded labels apart, keeping their order', () => {
    expect(spreadX([100, 400], 130)).toEqual([100, 400]);
    const s = spreadX([500, 505, 510], 130, 0, 1000);
    expect(s[1] - s[0]).toBeGreaterThanOrEqual(129.9);
    expect(s[2] - s[1]).toBeGreaterThanOrEqual(129.9);
    expect((s[0] + s[2]) / 2).toBeCloseTo(505, 0);
    const e = spreadX([5, 0], 130, 0, 1000);
    expect(e[1]).toBeGreaterThanOrEqual(0);
    expect(e[0] - e[1]).toBeGreaterThanOrEqual(129.9);
  });
  it('tweens a zoom keeping the fixed point', () => {
    const w0 = { from: 0, to: 100 };
    const w1 = { from: 40, to: 50 };
    expect(tweenWindow(w0, w1, 0)).toEqual(w0);
    const end = tweenWindow(w0, w1, 1);
    expect(end.from).toBeCloseTo(40);
    expect(end.to).toBeCloseTo(50);
    const pan = tweenWindow({ from: 40, to: 50 }, { from: 50, to: 60 }, 0.5);
    expect(pan).toEqual({ from: 45, to: 55 });
  });
});

describe('card sets', () => {
  it('stay within 1…100 and are distinct', () => {
    for (const s of CARD_SETS) {
      expect(new Set(s.values).size).toBe(s.values.length);
      expect(s.values.every((v) => v >= 0 && v <= 100)).toBe(true);
    }
    expect(CARD_SETS[0].values).toEqual([28, 75, 42, 19, 60]);
  });
  it('random sets are distinct, in range and not already sorted', () => {
    for (let seed = 1; seed < 40; seed++) {
      const r = seeded(seed);
      for (const n of [3, 4, 5]) {
        const s = randomSet(n, r);
        expect(s).toHaveLength(n);
        expect(new Set(s).size).toBe(n);
        expect(s.every((v) => v >= 1 && v <= 100)).toBe(true);
        const asc = s.every((v, i) => i === 0 || v >= s[i - 1]);
        const desc = s.every((v, i) => i === 0 || v <= s[i - 1]);
        expect(asc || desc).toBe(false);
      }
    }
  });
  it('shuffle keeps the values', () => {
    expect(shuffleUnordered([1, 2, 3, 4], seeded(3)).sort((a, b) => a - b)).toEqual([1, 2, 3, 4]);
  });
});
