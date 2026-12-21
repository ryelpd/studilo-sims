import { describe, expect, it } from 'vitest';
import {
  SCENES,
  STORIES,
  actedAsStory,
  actorCount,
  chooseSpoken,
  countNow,
  makeStory,
  nextActor,
  placeOf,
  retellSpoken,
  sentenceOf,
  sentenceText,
  spokenOf,
  storyAt,
  supplyOf,
  toggleMoved,
  wrapWords,
} from './cerita';

describe('stories', () => {
  it('every scene has + and − stories, start 1–9, result 0–10', () => {
    for (const sc of SCENES) {
      const list = STORIES[sc];
      expect(list.length).toBeGreaterThanOrEqual(4);
      expect(list.some((s) => s.kind === '+')).toBe(true);
      expect(list.some((s) => s.kind === '-')).toBe(true);
      for (const s of list) {
        expect(s.a).toBeGreaterThanOrEqual(1);
        expect(s.a).toBeLessThanOrEqual(9);
        expect(s.b).toBeGreaterThanOrEqual(1);
        const r = s.kind === '+' ? s.a + s.b : s.a - s.b;
        expect(r).toBeGreaterThanOrEqual(0);
        expect(r).toBeLessThanOrEqual(10);
      }
      expect(new Set(list.map((s) => s.id)).size).toBe(list.length);
    }
  });

  it('writes friendly text and a spoken version with words', () => {
    const s = makeStory('dahan', '+', 5, 2);
    expect(s.text).toBe('Ada 5 burung di dahan. Datang 2 burung lagi. Berapa burung sekarang?');
    expect(s.spoken).toContain('Ada lima burung');
    expect(makeStory('bekal', '-', 7, 3, 'kue').lines[1]).toBe('Dimakan 3 kue.');
    expect(makeStory('taman', '-', 4, 2).lines[1]).toBe('2 teman pulang ke rumah.');
    expect(spokenOf('Ada 10 kue')).toBe('Ada sepuluh kue');
  });

  it('storyAt wraps around', () => {
    expect(storyAt('dahan', STORIES.dahan.length)).toBe(STORIES.dahan[0]);
    expect(storyAt('dahan', -1)).toBe(STORIES.dahan[STORIES.dahan.length - 1]);
  });
});

describe('acting out', () => {
  const plus = makeStory('dahan', '+', 5, 2);
  const minus = makeStory('bekal', '-', 7, 3, 'kue');

  it('+ brings waiting actors in; the sentence follows', () => {
    expect(actorCount(plus, '+')).toBe(7);
    let moved = toggleMoved(plus, '+', [], 5);
    moved = toggleMoved(plus, '+', moved, 6);
    expect(countNow(plus, '+', moved)).toBe(7);
    expect(sentenceText(sentenceOf(plus, '+', moved))).toBe('5 + 2 = 7');
    expect(actedAsStory(plus, '+', moved)).toBe(true);
    // start birds cannot be moved with +
    expect(toggleMoved(plus, '+', moved, 0)).toEqual(moved);
    // tapping an arrival again sends it back
    expect(toggleMoved(plus, '+', moved, 5)).toEqual([6]);
  });

  it('− takes actors away; the other sign is not "wrong", it just follows', () => {
    const moved = [6, 5, 4];
    expect(countNow(minus, '-', moved)).toBe(4);
    expect(sentenceText(sentenceOf(minus, '-', moved))).toBe('7 − 3 = 4');
    expect(sentenceText(sentenceOf(minus, '+', [7]))).toBe('7 + 1 = 8');
    expect(actedAsStory(minus, '+', [7, 8, 9])).toBe(false);
    expect(chooseSpoken(minus, '+')).toContain('dimakan');
  });

  it('never goes past ten', () => {
    const s = makeStory('bekal', '-', 9, 4, 'kue');
    expect(supplyOf(s, '+')).toBe(1);
    expect(nextActor(s, '+', [9])).toBeNull();
    expect(countNow(s, '+', [9])).toBe(10);
  });

  it('places actors: arrivals fill the next slots, leavers line up outside', () => {
    expect(placeOf(plus, '+', [6], 6)).toEqual({ zone: 'in', slot: 5 });
    expect(placeOf(plus, '+', [6], 5)).toEqual({ zone: 'out', slot: 0 });
    expect(placeOf(minus, '-', [6, 2], 2)).toEqual({ zone: 'out', slot: 1 });
    expect(placeOf(minus, '-', [6, 2], 3)).toEqual({ zone: 'in', slot: 3 });
    expect(nextActor(minus, '-', [6])).toBe(5);
  });

  it('retells the story with the result', () => {
    expect(retellSpoken(plus, '+', [5, 6])).toContain('Sekarang ada tujuh burung');
    expect(retellSpoken(plus, '+', [5, 6])).toContain('Lima tambah dua sama dengan tujuh');
  });
});

describe('wrapWords', () => {
  it('wraps greedily', () => {
    expect(wrapWords('Ada 5 burung di dahan.', 12)).toEqual(['Ada 5 burung', 'di dahan.']);
  });
});
