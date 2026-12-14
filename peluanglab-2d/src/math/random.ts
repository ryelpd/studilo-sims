/* ============================================================================
 * Fair randomness. The lab uses crypto.getRandomValues (buffered) so batches of
 * hundreds or thousands of trials are unbiased; tests use a seeded mulberry32.
 * ========================================================================== */

export type Rng = () => number;

const BUF = new Uint32Array(1024);
let bufPos = BUF.length;

/** Uniform [0, 1) from the platform CSPRNG (falls back to Math.random). */
export const cryptoRng: Rng = () => {
  if (typeof crypto === 'undefined' || !crypto.getRandomValues) return Math.random();
  if (bufPos >= BUF.length) {
    crypto.getRandomValues(BUF);
    bufPos = 0;
  }
  return BUF[bufPos++] / 4294967296;
};

/** Small seeded PRNG for reproducible tests. */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [0, n). */
export const randInt = (rng: Rng, n: number) => Math.min(n - 1, Math.floor(rng() * n));

/** Index chosen with probability proportional to `weights` (all ≥ 0). */
export function pickWeighted(rng: Rng, weights: readonly number[]): number {
  const total = weights.reduce((s, w) => s + Math.max(0, w), 0);
  if (total <= 0) return -1;
  let r = rng() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= Math.max(0, weights[i]);
    if (r < 0) return i;
  }
  return weights.length - 1;
}
