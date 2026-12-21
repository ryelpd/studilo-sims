import { describe, expect, it } from 'vitest';
import { addBlock, blockValues, blockWords, canGabung, flexibleReading, gabung, isStandard, pecah, regroupSteps, setCount, standardOf, swapInfo, tensOnes, totalOf, wordTerms, type Blocks } from './nilai';

const B = (p: number, s: number, r = 0): Blocks => ({ ratusan: r, puluhan: p, satuan: s });

describe('nilai engine (0–100)', () => {
  it('totals standard and non-standard columns', () => {
    expect(totalOf(B(5, 7))).toBe(57);
    expect(totalOf(B(3, 13))).toBe(43);
    expect(totalOf(B(10, 0))).toBe(100);
    expect(isStandard(B(4, 3))).toBe(true);
    expect(isStandard(B(3, 13))).toBe(false);
    expect(isStandard(B(10, 0))).toBe(false);
    expect(isStandard(standardOf(100))).toBe(true);
    expect(standardOf(100)).toEqual(B(0, 0, 1));
  });

  it('never passes 100', () => {
    expect(addBlock(B(9, 9), 'satuan')).toEqual({ ok: true, blocks: B(9, 10) });
    expect(addBlock(B(9, 10), 'satuan')).toEqual({ ok: false, reason: 'limit' });
    expect(addBlock(B(9, 1), 'puluhan')).toEqual({ ok: false, reason: 'limit' });
    expect(addBlock(B(0, 0), 'ratusan')).toEqual({ ok: true, blocks: B(0, 0, 1) });
    expect(addBlock(B(2, 0), 'ratusan')).toEqual({ ok: false, reason: 'khusus' });
    expect(setCount(B(0, 0), 'puluhan', 10)).toEqual({ ok: true, blocks: B(10, 0) });
    expect(setCount(B(2, 0), 'satuan', 21)).toEqual({ ok: false, reason: 'full' });
  });

  it('gabung joins ten items into one on the left', () => {
    expect(gabung(B(4, 12), 'satuan')).toEqual({ ok: true, blocks: B(5, 2) });
    expect(gabung(B(10, 0), 'puluhan')).toEqual({ ok: true, blocks: B(0, 0, 1) });
    expect(gabung(B(0, 9), 'satuan')).toEqual({ ok: false, reason: 'need10' });
    expect(gabung(B(0, 0, 1), 'ratusan').ok).toBe(false);
    expect(canGabung(B(3, 10), 'satuan')).toBe(true);
    expect(canGabung(B(3, 9), 'satuan')).toBe(false);
    expect(canGabung(B(10, 0), 'puluhan')).toBe(true);
  });

  it('pecah breaks one item into ten on the right', () => {
    expect(pecah(B(4, 3), 'puluhan')).toEqual({ ok: true, blocks: B(3, 13) });
    expect(pecah(B(0, 0, 1), 'ratusan')).toEqual({ ok: true, blocks: B(10, 0) });
    expect(pecah(B(3, 13), 'puluhan')).toEqual({ ok: false, reason: 'full' });
    expect(pecah(B(0, 5), 'puluhan')).toEqual({ ok: false, reason: 'empty' });
    expect(pecah(B(0, 5), 'satuan')).toEqual({ ok: false, reason: 'bottom' });
  });

  it('rapikan regroups right to left', () => {
    const steps = regroupSteps(B(9, 10));
    expect(steps.map((s) => s.place)).toEqual(['satuan', 'puluhan']);
    expect(steps[steps.length - 1].after).toEqual(B(0, 0, 1));
    expect(regroupSteps(B(3, 13)).map((s) => s.after)).toEqual([B(4, 3)]);
    expect(regroupSteps(B(4, 3))).toEqual([]);
  });

  it('describes the table in words', () => {
    expect(blockWords(B(3, 13))).toBe('3 puluhan + 13 satuan');
    expect(blockValues(B(3, 13))).toBe('30 + 13');
    expect(blockWords(B(0, 0))).toBe('0 satuan');
    expect(flexibleReading(43)).toBe('43 = 3 puluhan + 13 satuan');
    expect(flexibleReading(15)).toBe('15 = 1 puluhan + 5 satuan = 15 satuan');
    expect(flexibleReading(7)).toBeNull();
    expect(wordTerms(40).map((t) => `${t.digit} ${t.place}`)).toEqual(['4 puluhan', '0 satuan']);
    expect(wordTerms(7).map((t) => `${t.digit} ${t.place}`)).toEqual(['7 satuan']);
    expect(wordTerms(100).map((t) => `${t.digit} ${t.place}`)).toEqual(['1 ratusan']);
    expect(tensOnes(38)).toBe('3 puluhan + 8 satuan');
  });

  it('swaps digits', () => {
    expect(swapInfo(38)).toEqual({ from: 38, to: 83, same: false, bigger: 83, diff: 45 });
    expect(swapInfo(5)?.to).toBe(50);
    expect(swapInfo(44)?.same).toBe(true);
    expect(swapInfo(100)).toBeNull();
  });
});
