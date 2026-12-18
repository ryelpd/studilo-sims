/**
 * Computes all 36 combinations for 2 six-sided dice (sums 2..12).
 */
export function getTwoDiceSumDistribution(): { sum: number; ways: number; samplePairs: string[] }[] {
  const map = new Map<number, string[]>();
  for (let s = 2; s <= 12; s++) map.set(s, []);
  for (let d1 = 1; d1 <= 6; d1++) {
    for (let d2 = 1; d2 <= 6; d2++) {
      map.get(d1 + d2)!.push(`(${d1},${d2})`);
    }
  }
  return Array.from(map.entries()).map(([sum, pairs]) => ({
    sum,
    ways: pairs.length,
    samplePairs: pairs,
  }));
}

export function rollDie(rng: () => number = Math.random): number {
  return Math.floor(rng() * 6) + 1;
}

export function flipCoin(rng: () => number = Math.random): 'gambar' | 'angka' {
  return rng() < 0.5 ? 'gambar' : 'angka';
}
