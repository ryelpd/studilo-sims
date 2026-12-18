import { describe, expect, it } from 'vitest';
import { DUEL_PRESETS, THEME_PACKS } from '../../data/peluangData';
import {
  classifyProbabilityScale,
  runBatchTrials,
  runDuelTrials,
} from '../probabilityEngine';
import { getTwoDiceSumDistribution } from '../raceEngine';

describe('PeluangLab SD 3D Engines', () => {
  it('classifies all 5 probability scale levels accurately', () => {
    expect(classifyProbabilityScale(0, 10).scale).toBe('tidak_mungkin');
    expect(classifyProbabilityScale(2, 10).scale).toBe('kurang_mungkin');
    expect(classifyProbabilityScale(5, 10).scale).toBe('sama_mungkin');
    expect(classifyProbabilityScale(8, 10).scale).toBe('lebih_mungkin');
    expect(classifyProbabilityScale(10, 10).scale).toBe('pasti');
  });

  it('supports gacha batch trials with and without replacement', () => {
    const withRep = runBatchTrials([3, 1], 100, true);
    expect(withRep.freqs[0] + withRep.freqs[1]).toBe(100);
    expect(withRep.remaining).toEqual([3, 1]);

    const withoutRep = runBatchTrials([3, 1], 10, false);
    expect(withoutRep.freqs[0] + withoutRep.freqs[1]).toBe(4);
    expect(withoutRep.remaining).toEqual([0, 0]);
  });

  it('proves Stand A (2/4) beats Stand B (3/12) in long-run duel trials', () => {
    const duel = runDuelTrials(2, 2, 3, 9, 200);
    expect(duel.winsA).toBeGreaterThan(duel.winsB);
    expect(DUEL_PRESETS).toHaveLength(4);
    expect(Object.keys(THEME_PACKS)).toHaveLength(3);
  });

  it('computes 36 two-dice combinations peaking at sum 7 (6 ways)', () => {
    const dist = getTwoDiceSumDistribution();
    expect(dist).toHaveLength(11); // sums 2..12
    const sum2 = dist.find((d) => d.sum === 2)!;
    const sum7 = dist.find((d) => d.sum === 7)!;
    const sum12 = dist.find((d) => d.sum === 12)!;
    expect(sum2.ways).toBe(1);
    expect(sum7.ways).toBe(6);
    expect(sum12.ways).toBe(1);
    expect(dist.reduce((acc, d) => acc + d.ways, 0)).toBe(36);
  });
});
