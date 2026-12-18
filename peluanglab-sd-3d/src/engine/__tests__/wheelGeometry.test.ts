import { describe, expect, it } from 'vitest';
import { TAU, sectorUnderPointer, wheelLandingDelta } from '../wheelGeometry';

const SECTOR_COUNTS = [2, 3, 4, 5, 6, 8, 10, 12, 16];
const START_ANGLES = [0, 0.4, 1.234, TAU - 0.01, 7.77, 25.1, -2.5, -40.3];

describe('prize wheel geometry', () => {
  it('rests with sector 0 under the pointer', () => {
    for (const n of SECTOR_COUNTS) expect(sectorUnderPointer(0, n)).toBe(0);
  });

  it('moves the pointer to the next sector as the wheel turns clockwise', () => {
    // turning clockwise by one sector brings the previous sector under the fixed pointer
    expect(sectorUnderPointer(TAU / 8, 8)).toBe(7);
    expect(sectorUnderPointer(TAU / 4, 8)).toBe(6);
    expect(sectorUnderPointer(-TAU / 8, 8)).toBe(1);
  });

  it('keeps the same sector for angles a full turn apart', () => {
    for (const n of SECTOR_COUNTS) {
      for (const theta of START_ANGLES) {
        expect(sectorUnderPointer(theta + TAU, n)).toBe(sectorUnderPointer(theta, n));
        expect(sectorUnderPointer(theta - 3 * TAU, n)).toBe(sectorUnderPointer(theta, n));
      }
    }
  });

  it('lands on the requested sector from any starting angle', () => {
    for (const n of SECTOR_COUNTS) {
      for (const prev of START_ANGLES) {
        for (let k = 0; k < n; k++) {
          for (const offset of [-0.25, 0, 0.18, 0.25]) {
            for (const turns of [2, 3, 4]) {
              const delta = wheelLandingDelta(prev, k, n, offset, turns);
              expect(sectorUnderPointer(prev + delta, n)).toBe(k);
            }
          }
        }
      }
    }
  });

  it('always spins forwards by the extra turns plus less than one more turn', () => {
    for (const n of SECTOR_COUNTS) {
      for (const prev of START_ANGLES) {
        for (let k = 0; k < n; k++) {
          const delta = wheelLandingDelta(prev, k, n, 0.1, 3);
          expect(delta).toBeGreaterThanOrEqual(3 * TAU);
          expect(delta).toBeLessThan(4 * TAU);
        }
      }
    }
  });

  it('stops inside the sector, away from the pegs, when the offset is within ±0.3', () => {
    const n = 8;
    const sa = TAU / n;
    for (let k = 0; k < n; k++) {
      for (const offset of [-0.3, -0.12, 0, 0.12, 0.3]) {
        const theta = wheelLandingDelta(0.7, k, n, offset, 3) + 0.7;
        // angle of the wheel point under the pointer, measured clockwise from sector k's centre
        const under = (((-theta - k * sa) % TAU) + TAU) % TAU;
        const signed = under > Math.PI ? under - TAU : under;
        expect(Math.abs(signed / sa - offset)).toBeLessThan(1e-9);
        expect(Math.abs(signed / sa)).toBeLessThanOrEqual(0.3 + 1e-9);
      }
    }
  });
});
