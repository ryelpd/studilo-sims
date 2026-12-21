import { describe, expect, it } from 'vitest';
import { addToPan, compare, countSpoken, countTrail, hopPoint, jumpSentence, kindAt, landing, nearestStone, removeFromPan, roomLeft, sideExpr, stonePos, tiltDeg } from './lompat';

describe('lompat 2A: counting on along the stones', () => {
  it('stones run left to right', () => {
    for (let i = 1; i <= 10; i++) expect(stonePos(i).x).toBeGreaterThan(stonePos(i - 1).x);
    expect(nearestStone(stonePos(4).x + 10, stonePos(4).y - 20)).toBe(4);
    expect(nearestStone(-500, -500)).toBeNull();
  });
  it('hop arc starts and ends on the stones and rises in between', () => {
    expect(hopPoint(4, 5, 0)).toEqual(stonePos(4));
    expect(hopPoint(4, 5, 1).x).toBeCloseTo(stonePos(5).x);
    expect(hopPoint(4, 5, 0.5).y).toBeLessThan(Math.min(stonePos(4).y, stonePos(5).y));
  });
  it('sentence grows from the start', () => {
    expect(jumpSentence(4, 0).expr).toBe('4');
    expect(jumpSentence(4, 3).expr).toBe('4 + 3 = 7');
    expect(jumpSentence(4, 3).spoken).toBe('empat tambah tiga sama dengan tujuh');
    expect(countTrail(4, 3)).toEqual([4, 5, 6, 7]);
    expect(countSpoken(4, 3)).toBe('empat… lima, enam, tujuh');
  });
  it('stops at ten', () => {
    expect(landing(8, 5)).toBe(10);
    expect(roomLeft(8, 1)).toBe(1);
    expect(roomLeft(10, 0)).toBe(0);
  });
});

describe('lompat 2B: the = balance', () => {
  it('fills and empties pans up to ten', () => {
    let p = { a: 0, b: 0 };
    for (let i = 0; i < 9; i++) p = addToPan(p, 'a')!;
    p = addToPan(p, 'b')!;
    expect(p).toEqual({ a: 9, b: 1 });
    expect(addToPan(p, 'a')).toBeNull();
    expect(removeFromPan(p)).toEqual({ a: 9, b: 0 });
    expect(removeFromPan(p, 2)).toEqual({ a: 8, b: 1 });
    expect(kindAt(p, 9)).toBe('b');
  });
  it('compares sides in words, never with a ≠', () => {
    const eq = compare({ a: 4, b: 0 }, { a: 3, b: 1 });
    expect(eq.equal).toBe(true);
    expect(eq.expr).toBe('4 = 3 + 1');
    expect(eq.spoken).toContain('Sama banyak');
    const ne = compare({ a: 5, b: 0 }, { a: 3, b: 0 });
    expect(ne.word).toBe('kiri lebih banyak');
    expect(ne.expr).not.toMatch(/[≠<>]/);
    expect(sideExpr({ a: 0, b: 2 })).toBe('2');
  });
  it('tilts toward the heavier pan and levels when equal', () => {
    expect(tiltDeg({ a: 5, b: 0 }, { a: 3, b: 0 })).toBeLessThan(0);
    expect(tiltDeg({ a: 1, b: 0 }, { a: 3, b: 0 })).toBeGreaterThan(0);
    expect(tiltDeg({ a: 2, b: 2 }, { a: 4, b: 0 })).toBe(0);
  });
});
