/**
 * Shared geometry of the prize wheel, so the 3D model and the recorded spin
 * result always agree.
 *
 * Angles are measured clockwise as seen from the front, in radians. Sector `i`
 * of `n` is centred `i · 2π/n` clockwise from the top at rest (so sector 0 sits
 * under the fixed pointer), and spans ± half a sector around that centre. When
 * the wheel has turned clockwise by θ, the point under the pointer is the one
 * that was `−θ` away from the top.
 */

export const TAU = Math.PI * 2;

const mod = (x: number, m: number) => ((x % m) + m) % m;

/** Which sector of `n` is under the top pointer after the wheel turned θ clockwise. */
export function sectorUnderPointer(theta: number, n: number): number {
  const sa = TAU / n;
  return Math.floor(mod(-theta + sa / 2, TAU) / sa) % n;
}

/**
 * How much further to turn a wheel that already sits at `prev` so that, after
 * `turns` extra full turns, sector `k` of `n` stops under the pointer.
 * `offset` ∈ (−0.3, 0.3) shifts the stop inside the sector (in sector widths),
 * so the pointer never ends exactly on a peg.
 */
export function wheelLandingDelta(prev: number, k: number, n: number, offset = 0, turns = 3): number {
  const sa = TAU / n;
  const settle = mod(-(k + offset) * sa - prev, TAU);
  return settle + turns * TAU;
}
