import type { ProbabilityScale5 } from '../types/probability';

export function classifyProbabilityScale(count: number, total: number): {
  scale: ProbabilityScale5;
  label: string;
} {
  if (total <= 0 || count <= 0) {
    return { scale: 'tidak_mungkin', label: 'Tidak Mungkin' };
  }
  if (count >= total) {
    return { scale: 'pasti', label: 'Pasti' };
  }
  const ratio = count / total;
  if (Math.abs(ratio - 0.5) < 0.001) {
    return { scale: 'sama_mungkin', label: 'Sama Mungkin' };
  }
  if (ratio < 0.5) {
    return { scale: 'kurang_mungkin', label: 'Kurang Mungkin' };
  }
  return { scale: 'lebih_mungkin', label: 'Lebih Mungkin' };
}

/**
 * Picks a weighted random index from counts[] using optional rng.
 */
export function pickWeightedIndex(counts: number[], rng: () => number = Math.random): number {
  const total = counts.reduce((acc, c) => acc + Math.max(0, c), 0);
  if (total <= 0) return 0;
  let r = rng() * total;
  for (let i = 0; i < counts.length; i++) {
    const c = Math.max(0, counts[i]);
    if (r < c) return i;
    r -= c;
  }
  return counts.length - 1;
}

export function runBatchTrials(
  counts: number[],
  trials: number,
  withReplacement: boolean,
  rng: () => number = Math.random
): { freqs: number[]; remaining: number[] } {
  const pool = counts.map((c) => Math.max(0, c));
  const freqs = counts.map(() => 0);
  const safeTrials = Math.max(1, Math.min(500, Math.round(trials)));

  for (let t = 0; t < safeTrials; t++) {
    const sum = pool.reduce((a, b) => a + b, 0);
    if (sum <= 0) break;
    const picked = pickWeightedIndex(pool, rng);
    freqs[picked] += 1;
    if (!withReplacement && pool[picked] > 0) {
      pool[picked] -= 1;
    }
  }
  return { freqs, remaining: pool };
}

export function runDuelTrials(
  targetA: number,
  otherA: number,
  targetB: number,
  otherB: number,
  trials: number,
  rng: () => number = Math.random
) {
  const resA = runBatchTrials([targetA, otherA], trials, true, rng);
  const resB = runBatchTrials([targetB, otherB], trials, true, rng);
  return {
    winsA: resA.freqs[0],
    winsB: resB.freqs[0],
    pctA: Math.round((resA.freqs[0] / trials) * 100),
    pctB: Math.round((resB.freqs[0] / trials) * 100),
  };
}
