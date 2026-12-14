import { describe, expect, it } from 'vitest';
import {
  FARADAY,
  GEN,
  MU0,
  coilFlux,
  coilFluxSlope,
  discSolidAngle,
  dynamoEmf,
  dynamoRollerOmega,
  emfAt,
  faradayEmf,
  frequency,
  generatorEmf,
  generatorFlux,
  generatorPeak,
  inducedPoles,
  lenzFacingPole,
  loopFlux,
  magnetMotionLabel,
  rpmToOmega,
} from './induksi';

const XC = 0; // coil at the origin

describe('flux of a bar magnet through a loop', () => {
  it('solid angle of a disc: 2π right at the disc, → 0 far away, odd in d', () => {
    expect(discSolidAngle(1e-9, 0.02)).toBeCloseTo(2 * Math.PI, 5);
    expect(Math.abs(discSolidAngle(10, 0.02))).toBeLessThan(1e-4);
    expect(discSolidAngle(-0.03, 0.02)).toBeCloseTo(-discSolidAngle(0.03, 0.02), 12);
  });

  it('is maximal with the magnet centred in the loop and equals μ0 q h/√(h²+a²)', () => {
    const { qm, h, a } = FARADAY;
    expect(loopFlux(0, 0, true)).toBeCloseTo((MU0 * qm * h) / Math.sqrt(h * h + a * a), 12);
    expect(loopFlux(0, 0, true)).toBeGreaterThan(loopFlux(0, -0.04, true));
    expect(loopFlux(0, -0.04, true)).toBeGreaterThan(loopFlux(0, -0.1, true));
  });

  it('is continuous while a pole passes through the loop (B flux, not H)', () => {
    const xPole = FARADAY.h; // magnet at 0 → U pole at +h
    const before = loopFlux(xPole - 1e-7, 0, true);
    const after = loopFlux(xPole + 1e-7, 0, true);
    expect(Math.abs(after - before)).toBeLessThan(1e-9);
    expect(loopFlux(xPole, 0, true)).toBeCloseTo(before, 9);
  });

  it('flips sign when the magnet is turned around (U ↔ S)', () => {
    for (const x of [-0.2, -0.05, 0, 0.03, 0.1]) expect(loopFlux(0, x, false)).toBeCloseTo(-loopFlux(0, x, true), 14);
  });

  it('vanishes far away from the coil', () => {
    expect(Math.abs(coilFlux(-2, XC, true))).toBeLessThan(1e-3 * coilFlux(0, XC, true));
  });

  it('a soft-iron core multiplies the flux', () => {
    expect(coilFlux(-0.1, XC, true, true)).toBeCloseTo(FARADAY.coreGain * coilFlux(-0.1, XC, true), 14);
  });
});

describe("Faraday's law and Lenz's law", () => {
  it('ε = −N ΔΦ/Δt (PRD JSON example: 200 turns, 0,15 Wb/s → −30 V)', () => {
    expect(faradayEmf(200, 0.15, 1)).toBeCloseTo(-30, 10);
    expect(faradayEmf(200, 0.015, 0.1)).toBeCloseTo(-30, 10);
    expect(faradayEmf(200, 0.1, 0)).toBe(0);
  });

  it('a magnet at rest induces nothing, even inside the coil', () => {
    expect(emfAt(200, 0, 0, XC, true)).toBeCloseTo(0, 15);
    expect(emfAt(200, -0.05, 0, XC, true, true)).toBeCloseTo(0, 15);
  });

  it('moving in vs moving out reverses ε; flipping the magnet reverses it too', () => {
    const x = -0.08;
    const inN = emfAt(100, x, 0.3, XC, true);
    const outN = emfAt(100, x, -0.3, XC, true);
    const inS = emfAt(100, x, 0.3, XC, false);
    expect(inN).toBeLessThan(0); // flux along +X grows → ε < 0
    expect(outN).toBeCloseTo(-inN, 12);
    expect(inS).toBeCloseTo(-inN, 12);
  });

  it('ε grows with speed and with the number of turns, and with a soft-iron core', () => {
    const x = -0.08;
    const e1 = Math.abs(emfAt(50, x, 0.2, XC, true));
    expect(Math.abs(emfAt(50, x, 0.4, XC, true))).toBeCloseTo(2 * e1, 12);
    expect(Math.abs(emfAt(200, x, 0.2, XC, true))).toBeCloseTo(4 * e1, 12);
    expect(Math.abs(emfAt(50, x, 0.2, XC, true, true))).toBeGreaterThan(e1 * 5);
  });

  it('numeric ΔΦ/Δt matches the analytic slope', () => {
    const x0 = -0.09;
    const v = 0.25;
    const dt = 1e-4;
    const dPhi = coilFlux(x0 + v * dt, XC, true) - coilFlux(x0, XC, true);
    expect(faradayEmf(100, dPhi, dt)).toBeCloseTo(emfAt(100, x0 + (v * dt) / 2, v, XC, true), 6);
    expect(coilFluxSlope(x0, XC, true)).toBeGreaterThan(0);
  });

  it('the induced pole facing the magnet opposes the motion (Lenz)', () => {
    // magnet left of the coil, U leading (+X), moving in → ε < 0 → the −X end (facing it) is U → tolak
    const e = emfAt(100, -0.09, 0.3, XC, true);
    expect(inducedPoles(e)?.minusX).toBe('U');
    expect(lenzFacingPole('U', true)).toBe('U');
    // pulled out → the facing end becomes S → tarik
    expect(inducedPoles(emfAt(100, -0.09, -0.3, XC, true))?.minusX).toBe('S');
    expect(lenzFacingPole('U', false)).toBe('S');
    expect(inducedPoles(0)).toBeNull();
  });

  it('labels the motion for the PRD record', () => {
    expect(magnetMotionLabel(0.3, true, -0.1, 0)).toBe('moving_in_north_first');
    expect(magnetMotionLabel(-0.3, true, -0.1, 0)).toBe('moving_out_south_first');
    expect(magnetMotionLabel(0, true, -0.1, 0)).toBe('diam');
  });

  it('gives galvanometer-scale values for the lab geometry (tens–hundreds of µA)', () => {
    const peak = (N: number, v: number, core: boolean) => {
      let m = 0;
      for (let x = -0.3; x <= (core ? -0.095 : 0); x += 0.001) m = Math.max(m, Math.abs(emfAt(N, x, v, XC, true, core)));
      return m / FARADAY.rCircuit;
    };
    const low = peak(50, 0.1, false);
    const high = peak(200, 0.3, true);
    expect(low).toBeGreaterThan(5e-6);
    expect(high).toBeLessThan(5e-2);
    expect(high / low).toBeGreaterThan(20);
  });
});

describe('dynamo & generators', () => {
  it('AC generator: ε = NBAω sin θ, zero when the coil is ⟂ B, peak at 90°', () => {
    const w = rpmToOmega(300);
    expect(generatorEmf('ac', 0, w)).toBeCloseTo(0, 12);
    expect(generatorEmf('ac', Math.PI / 2, w)).toBeCloseTo(generatorPeak(w), 12);
    expect(generatorEmf('ac', (3 * Math.PI) / 2, w)).toBeCloseTo(-generatorPeak(w), 12);
    expect(generatorPeak(w)).toBeCloseTo(GEN.N * GEN.B * GEN.A * w, 12);
  });

  it('DC generator with a split-ring commutator never reverses', () => {
    const w = rpmToOmega(300);
    for (let th = 0; th < 4 * Math.PI; th += 0.1) expect(generatorEmf('dc', th, w)).toBeGreaterThanOrEqual(0);
    expect(generatorEmf('dc', (3 * Math.PI) / 2, w)).toBeCloseTo(generatorPeak(w), 12);
  });

  it('ε = −N dΦ/dt holds for the rotating coil', () => {
    const w = 20;
    const th = 0.7;
    const dt = 1e-6;
    const dPhi = generatorFlux(th + w * dt) - generatorFlux(th);
    expect(faradayEmf(GEN.N, dPhi, dt)).toBeCloseTo(generatorEmf('ac', th + (w * dt) / 2, w), 4);
  });

  it('faster rotation → larger peak and higher frequency', () => {
    expect(generatorPeak(rpmToOmega(600))).toBeCloseTo(2 * generatorPeak(rpmToOmega(300)), 12);
    expect(frequency(rpmToOmega(600))).toBeCloseTo(10, 12);
  });

  it('bicycle dynamo: roller turns faster than the wheel, ε ∝ speed', () => {
    const wWheel = 10;
    const wr = dynamoRollerOmega(wWheel);
    expect(wr).toBeGreaterThan(wWheel * 20);
    expect(dynamoEmf(Math.PI / 2, 2 * wr)).toBeCloseTo(2 * dynamoEmf(Math.PI / 2, wr), 12);
  });
});
