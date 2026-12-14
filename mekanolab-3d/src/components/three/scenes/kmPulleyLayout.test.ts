import { describe, expect, it } from 'vitest';
import { computePulleyMA } from '../../../physics/mekanoEngine';
import {
  approxHookY,
  BEAM_BOTTOM,
  DISC_R_BIG,
  DRUM_CY,
  DYNO_MAX_N,
  FLANGE,
  type KmPulleyMode,
  LIFT_MAX_M,
  liftToRise,
  massStack,
  MIN_CORD,
  poseRig,
  pulleyLayout,
  RING_CLEAR,
  ROPE_R,
  STRAP_EXT,
  supportingStrands,
  UPRIGHT_X,
  WINCH_TOP,
} from './kmPulleyLayout';

const MODES: KmPulleyMode[] = ['tetap', 'bebas', 'majemuk_3', 'majemuk_4'];
const LOADS = [40, 90, 120, 200, 240];
const LIFTS = [0, 0.4, 1.2, 2.4, LIFT_MAX_M];
const DYNO_R = 0.11;

describe('KM 4C pulley stand layout', () => {
  it.each(MODES)('%s: supporting strands equal KM', (mode) => {
    const L = pulleyLayout(mode);
    expect(supportingStrands(L)).toBe(computePulleyMA(120, mode, 1).km);
    expect(L.km).toBe(computePulleyMA(120, mode, 1).km);
  });

  it.each(MODES)('%s: every strand is tangent to the sheaves it touches', (mode) => {
    const L = pulleyLayout(mode);
    L.chain.forEach((el, i) => {
      if (el.kind !== 'arc') return;
      const s = L.sheaves[el.sheave];
      const prev = L.chain[i - 1];
      const next = L.chain[i + 1];
      if (prev.kind !== 'strand' || next.kind !== 'strand') throw new Error('arc must sit between strands');
      const [inX, outX] = el.dir === 'LR' ? [s.x - s.R, s.x + s.R] : [s.x + s.R, s.x - s.R];
      expect(prev.x).toBeCloseTo(inX, 9);
      expect(next.x).toBeCloseTo(outX, 9);
    });
  });

  it.each(MODES)('%s: rope length is conserved and effort travels KM x load rise', (mode) => {
    const L = pulleyLayout(mode);
    const total = (d: number) => {
      const p = poseRig(L, d, approxHookY(50));
      return p.strands.reduce((s, st) => s + (st.yTop - st.yBot), 0);
    };
    const d1 = liftToRise(0.4);
    const d2 = liftToRise(2.4);
    expect(total(d1)).toBeCloseTo(total(d2), 9);
    const p1 = poseRig(L, d1, approxHookY(50));
    const p2 = poseRig(L, d2, approxHookY(50));
    expect(p1.ringY - p2.ringY).toBeCloseTo(L.km * (d2 - d1), 9);
  });

  it.each(MODES)('%s: clears the table, the beam, the winch and itself for all loads and lifts', (mode) => {
    const L = pulleyLayout(mode);
    for (const w of LOADS) {
      const F = computePulleyMA(w, mode, 1).effortN;
      for (const h of LIFTS) {
        const p = poseRig(L, liftToRise(h), approxHookY(F, DYNO_MAX_N));
        expect(p.hangerBase).toBeGreaterThan(0.2);
        for (const s of p.strands) expect(s.yTop - s.yBot).toBeGreaterThan(0.05);
        // spring balance: below the upper sheave, tie-off cord never shorter than MIN_CORD
        expect(p.ringY).toBeLessThanOrEqual(L.yU - RING_CLEAR + 1e-9);
        expect(p.cordLen).toBeGreaterThan(MIN_CORD - 1e-9);
        expect(p.cordTop).toBeGreaterThan(WINCH_TOP);
        // movable block stays well below the fixed block
        if (L.lower) {
          const lowerTop = p.lowerY + L.lower.R + (L.lower.becket ? 0.32 : FLANGE);
          expect(lowerTop).toBeLessThan(L.yU - L.upper.R - FLANGE - 0.3);
        }
        expect(L.yU + L.upper.R + STRAP_EXT).toBeLessThan(BEAM_BOTTOM);
      }
    }
    // horizontal clearances: balance vs load stack, balance vs movable block, stand inside the uprights
    expect(Math.abs(L.effortX - L.loadX)).toBeGreaterThan(DISC_R_BIG + DYNO_R + 0.05);
    const lowerRight = Math.max(-9, ...L.sheaves.filter((s) => s.block === 'lower').map((s) => s.x + s.R + FLANGE));
    expect(L.effortX - DYNO_R).toBeGreaterThan(lowerRight + 0.05);
    for (const s of L.sheaves) expect(Math.abs(s.x) + s.R + 0.3).toBeLessThan(UPRIGHT_X);
    expect(DRUM_CY + ROPE_R).toBeLessThan(WINCH_TOP);
  });

  it('slotted masses add up to the load', () => {
    for (let w = 40; w <= 240; w += 10) {
      const { n50, n10 } = massStack(w);
      expect(10 + 50 * n50 + 10 * n10).toBe(w);
      expect(n10).toBeLessThan(5);
    }
  });
});
