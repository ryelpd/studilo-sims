import { describe, expect, it } from 'vitest';
import {
  computeEyeOptics,
  computeMirrorOrLens,
  computePeriscopeStatus,
  computeRefraction,
} from './opticsEngine';

describe('computeRefraction (Snellius)', () => {
  it('bends light toward normal when entering denser medium (Udara -> Air)', () => {
    const res = computeRefraction(45, 1.0, 1.33);
    expect(res.isTIR).toBe(false);
    expect(res.thetaRDeg).not.toBeNull();
    expect(res.thetaRDeg!).toBeLessThan(45);
    expect(res.behaviorLabel).toContain('mendekati');
  });

  it('triggers Total Internal Reflection when glass->air angle exceeds ~41.8 deg', () => {
    const below = computeRefraction(30, 1.5, 1.0);
    expect(below.isTIR).toBe(false);
    expect(below.criticalAngleDeg).toBeCloseTo(41.8, 1);

    const above = computeRefraction(50, 1.5, 1.0);
    expect(above.isTIR).toBe(true);
    expect(above.thetaRDeg).toBeNull();
  });
});

describe('computeMirrorOrLens', () => {
  it('computes real, inverted, magnified image for concave mirror in Ruang II', () => {
    const res = computeMirrorOrLens({
      type: 'concave_mirror',
      focalLengthCm: 15,
      objectDistanceCm: 22,
      objectHeightCm: 6,
    });
    expect(res.isReal).toBe(true);
    expect(res.isUpright).toBe(false);
    expect(res.imageDistanceCm).toBeCloseTo(47.14, 1);
    expect(res.magnification).toBeCloseTo(2.14, 1);
    expect(res.properties).toEqual(['Nyata', 'Terbalik', 'Diperbesar']);
  });

  it('always produces virtual, upright, diminished image for convex mirror and concave lens', () => {
    const convexM = computeMirrorOrLens({
      type: 'convex_mirror',
      focalLengthCm: 15,
      objectDistanceCm: 25,
      objectHeightCm: 6,
    });
    expect(convexM.properties).toEqual(['Maya', 'Tegak', 'Diperkecil']);

    const concaveL = computeMirrorOrLens({
      type: 'concave_lens',
      focalLengthCm: 12,
      objectDistanceCm: 20,
      objectHeightCm: 6,
    });
    expect(concaveL.properties).toEqual(['Maya', 'Tegak', 'Diperkecil']);
  });

  it('produces virtual, upright, magnified image for convex lens in Ruang I (Lup)', () => {
    const lup = computeMirrorOrLens({
      type: 'convex_lens',
      focalLengthCm: 15,
      objectDistanceCm: 10,
      objectHeightCm: 4,
    });
    expect(lup.isReal).toBe(false);
    expect(lup.isUpright).toBe(true);
    expect(lup.magnification).toBe(3);
    expect(lup.properties).toEqual(['Maya', 'Tegak', 'Diperbesar']);
  });
});

describe('computeEyeOptics & Periscope', () => {
  it('sharpens Miopi with concave (-2.5 D) and Hipermetropi with convex (+2.5 D)', () => {
    const miopiRaw = computeEyeOptics({
      condition: 'miopi',
      objectDistanceMode: 'jauh',
      lightIntensity: 60,
      correctionDiopter: 0,
      correctionType: 'none',
    });
    expect(miopiRaw.focusOffsetMm).toBeLessThan(0); // focus in front of retina
    expect(miopiRaw.isSharp).toBe(false);

    const miopiFixed = computeEyeOptics({
      condition: 'miopi',
      objectDistanceMode: 'jauh',
      lightIntensity: 60,
      correctionDiopter: -2.5,
      correctionType: 'concave',
    });
    expect(miopiFixed.focusOffsetMm).toBe(0);
    expect(miopiFixed.isSharp).toBe(true);

    const hiperRaw = computeEyeOptics({
      condition: 'hipermetropi',
      objectDistanceMode: 'dekat',
      lightIntensity: 60,
      correctionDiopter: 0,
      correctionType: 'none',
    });
    expect(hiperRaw.focusOffsetMm).toBeGreaterThan(0); // focus behind retina

    const hiperFixed = computeEyeOptics({
      condition: 'hipermetropi',
      objectDistanceMode: 'dekat',
      lightIntensity: 60,
      correctionDiopter: 2.5,
      correctionType: 'convex',
    });
    expect(hiperFixed.isSharp).toBe(true);
  });

  it('sharpens Astigmatisma with cylindrical lens and Presbiopi with bifocal lens', () => {
    const astigFixed = computeEyeOptics({
      condition: 'astigmatisma',
      objectDistanceMode: 'jauh',
      lightIntensity: 60,
      correctionDiopter: -0.3,
      correctionType: 'cylindrical',
    });
    expect(astigFixed.astigmatismSplitMm).toBeLessThan(1.5);

    const presbiFixed = computeEyeOptics({
      condition: 'presbiopi',
      objectDistanceMode: 'dekat',
      lightIntensity: 60,
      correctionDiopter: 2.25,
      correctionType: 'bifocal',
    });
    expect(presbiFixed.isSharp).toBe(true);
  });

  it('validates periscope 45 deg mirror alignment vs misaligned angle', () => {
    expect(computePeriscopeStatus(45, 45).hitsEye).toBe(true);
    expect(computePeriscopeStatus(30, 45).hitsEye).toBe(false);
  });
});
