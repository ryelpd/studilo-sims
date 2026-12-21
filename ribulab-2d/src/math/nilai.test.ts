import { describe, expect, it } from 'vitest';
import { wordTerms, addBlock, blockValues, blockWords, flexibleReading, gabung, isStandard, pecah, regroupSteps, setCount, standardOf, totalOf, type Blocks } from './nilai';

const B = (r: number, p: number, s: number, k = 0): Blocks => ({ ribuan: k, ratusan: r, puluhan: p, satuan: s });

describe('nilai engine', () => {
  it('totals non-standard columns', () => {
    expect(totalOf(B(2, 14, 0))).toBe(340);
    expect(totalOf(B(0, 34, 0))).toBe(340);
    expect(isStandard(B(3, 4, 0))).toBe(true);
    expect(isStandard(B(2, 14, 0))).toBe(false);
    expect(isStandard(standardOf(1000))).toBe(true);
  });

  it('never passes 1.000', () => {
    expect(addBlock(B(9, 9, 9), 'satuan')).toEqual({ ok: true, blocks: B(9, 9, 10) });
    expect(addBlock(B(9, 9, 10), 'satuan')).toEqual({ ok: false, reason: 'limit' });
    expect(addBlock(B(5, 0, 0), 'ribuan')).toEqual({ ok: false, reason: 'limit' });
    expect(setCount(B(9, 0, 0), 'ratusan', 10)).toEqual({ ok: true, blocks: B(10, 0, 0) });
    expect(setCount(B(9, 1, 0), 'ratusan', 10)).toEqual({ ok: false, reason: 'limit' });
  });

  it('gabung moves ten blocks into one on the left', () => {
    expect(gabung(B(6, 8, 14), 'satuan')).toEqual({ ok: true, blocks: B(6, 9, 4) });
    expect(gabung(B(10, 0, 0), 'ratusan')).toEqual({ ok: true, blocks: B(0, 0, 0, 1) });
    expect(gabung(B(0, 0, 9), 'satuan')).toEqual({ ok: false, reason: 'need10' });
    expect(gabung(B(0, 0, 0, 1), 'ribuan').ok).toBe(false);
  });

  it('pecah breaks one block into ten on the right', () => {
    expect(pecah(B(3, 4, 0), 'ratusan')).toEqual({ ok: true, blocks: B(2, 14, 0) });
    expect(pecah(B(0, 0, 0, 1), 'ribuan')).toEqual({ ok: true, blocks: B(10, 0, 0) });
    expect(pecah(B(0, 0, 5), 'satuan').ok).toBe(false);
    expect(pecah(B(0, 1, 55), 'puluhan')).toEqual({ ok: false, reason: 'full' });
  });

  it('rapikan reaches the standard form right to left', () => {
    const steps = regroupSteps(B(0, 29, 25));
    expect(steps.map((s) => [s.place, s.groups])).toEqual([
      ['satuan', 2],
      ['puluhan', 3],
    ]);
    expect(steps.at(-1)!.after).toEqual(B(3, 1, 5));
    expect(regroupSteps(B(9, 9, 10)).at(-1)!.after).toEqual(B(0, 0, 0, 1));
  });

  it('reads blocks and flexible forms', () => {
    expect(blockWords(B(2, 14, 12))).toBe('2 ratusan + 14 puluhan + 12 satuan');
    expect(blockValues(B(2, 14, 12))).toBe('200 + 140 + 12');
    expect(flexibleReading(340)).toBe('340 = 34 puluhan');
    expect(flexibleReading(684)).toBe('684 = 68 puluhan + 4 satuan');
  });

  it('keeps inner zeros in the digit reading', () => {
    const r = (n: number) => wordTerms(n).map((t) => `${t.digit} ${t.place}`).join(' + ');
    expect(r(405)).toBe('4 ratusan + 0 puluhan + 5 satuan');
    expect(r(84)).toBe('8 puluhan + 4 satuan');
    expect(r(0)).toBe('0 satuan');
    expect(r(1000)).toBe('1 ribuan');
  });
});
