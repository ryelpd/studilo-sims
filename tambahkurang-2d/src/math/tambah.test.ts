import { describe, expect, it } from 'vitest';
import { allFound, bondDone, canAdd, circleSlots, mergedCell, moveOne, pairKey, pairList, pileSlots, randomSplit, sides, stepLeft, stepRight, tapTarget, topLeft } from './tambah';

describe('Gabung Bersama', () => {
  it('keeps the total at most ten', () => {
    expect(canAdd(4, 5)).toBe(true);
    expect(canAdd(6, 4)).toBe(false);
    expect(canAdd(10, 0)).toBe(false);
  });

  it('reads the baskets left to right', () => {
    expect(sides(4, 3, false)).toMatchObject({ left: 4, right: 3, leftG: 'A' });
    expect(sides(4, 3, true)).toMatchObject({ left: 3, right: 4, leftG: 'B' });
  });

  it('fills the ten-frame with the left basket first', () => {
    expect(mergedCell('A', 0, 4, 3, false)).toMatchObject({ idx: 0, row: 0, col: 0 });
    expect(mergedCell('B', 0, 4, 3, false)).toMatchObject({ idx: 4, row: 0, col: 4 });
    expect(mergedCell('B', 2, 4, 3, false)).toMatchObject({ idx: 6, row: 1, col: 1 });
    // swapped: B (3) first, then A continues at cell 3
    expect(mergedCell('B', 0, 4, 3, true).idx).toBe(0);
    expect(mergedCell('A', 0, 4, 3, true).idx).toBe(3);
  });

  it('piles up to ten in a basket', () => {
    expect(pileSlots(0)).toHaveLength(0);
    expect(pileSlots(10)).toHaveLength(10);
    expect(pileSlots(5)[4][1]).toBeLessThan(0);
  });
});

describe('Pohon Pasangan Bilangan', () => {
  const b = { n: 7, left: 0, right: 0 };

  it('steps take from the top first, then from the other branch', () => {
    let s = stepLeft(b);
    expect(s).toEqual({ n: 7, left: 1, right: 0 });
    for (let i = 0; i < 6; i++) s = stepRight(s);
    expect(bondDone(s)).toBe(true);
    expect(s).toEqual({ n: 7, left: 1, right: 6 });
    s = stepLeft(s);
    expect(s).toEqual({ n: 7, left: 2, right: 5 });
    expect(stepRight({ n: 3, left: 0, right: 3 })).toEqual({ n: 3, left: 0, right: 3 });
  });

  it('moves single objects and never below zero', () => {
    expect(moveOne(b, 'top', 'left')).toEqual({ n: 7, left: 1, right: 0 });
    expect(moveOne(b, 'left', 'right')).toBe(b);
    expect(moveOne({ n: 2, left: 2, right: 0 }, 'top', 'right').right).toBe(0);
    expect(topLeft({ n: 7, left: 2, right: 1 })).toBe(4);
  });

  it('tapping sends a top object to the smaller branch, branch objects hop across', () => {
    expect(tapTarget({ n: 5, left: 0, right: 0 }, 'top')).toBe('left');
    expect(tapTarget({ n: 5, left: 2, right: 1 }, 'top')).toBe('right');
    expect(tapTarget(b, 'left')).toBe('right');
  });

  it('lists the pairs including n + 0', () => {
    expect(pairKey(3, 4)).toBe('4+3');
    expect(pairList(7, []).map((p) => p.key)).toEqual(['7+0', '6+1', '5+2', '4+3']);
    expect(pairList(10, []).map((p) => p.key)).toContain('5+5');
    expect(allFound(2, ['2+0'])).toBe(false);
    expect(allFound(2, ['2+0', '1+1'])).toBe(true);
  });

  it('random splits are complete', () => {
    const r = randomSplit(9, { n: 9, left: 4, right: 5 }, () => 0.5);
    expect(r.left + r.right).toBe(9);
    expect(r.left).not.toBe(4);
  });

  it('packs up to ten objects in a circle', () => {
    for (let n = 0; n <= 10; n++) expect(circleSlots(n)).toHaveLength(n);
  });
});
