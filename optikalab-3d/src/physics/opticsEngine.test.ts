import { describe, expect, it } from 'vitest';
import {
  PERISCOPE_LAYOUT,
  computeEyeOptics,
  prescribeLens,
  computeMagnifier,
  magnifierMaxAccommodationObjectCm,
  computeMirrorOrLens,
  computePeriscopeStatus,
  computeRefraction,
} from './opticsEngine';
import { computeScreenCapture, fitFocalLength, traceLensSystem } from './lensSystem';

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

describe('computeEyeOptics (vergence model with patient PP/PR)', () => {
  const base = { lightIntensity: 60 } as const;

  it('miopi (PR 50 cm): blurry far, clear near, fixed by P = −100/PR = −2 D', () => {
    const patient = { nearPointCm: 12, farPointCm: 50 };
    const far = computeEyeOptics({ ...base, condition: 'miopi', objectDistanceMode: 'jauh', correctionDiopter: 0, correctionType: 'none', patient });
    expect(far.focusOffsetMm).toBeLessThan(0); // in front of the retina
    expect(far.isSharp).toBe(false);

    const near = computeEyeOptics({ ...base, condition: 'miopi', objectDistanceMode: 'dekat', correctionDiopter: 0, correctionType: 'none', patient });
    expect(near.isSharp).toBe(true); // a myope sees near objects clearly

    const rx = prescribeLens('miopi', patient);
    expect(rx.powerD).toBe(-2);
    const fixed = computeEyeOptics({ ...base, condition: 'miopi', objectDistanceMode: 'jauh', correctionDiopter: rx.powerD, correctionType: 'concave', patient });
    expect(fixed.isSharp).toBe(true);
    expect(fixed.residualD).toBe(0);

    const tooWeak = computeEyeOptics({ ...base, condition: 'miopi', objectDistanceMode: 'jauh', correctionDiopter: -1, correctionType: 'concave', patient });
    expect(tooWeak.isSharp).toBe(false);
  });

  it('hipermetropi (PP 50 cm): clear far, blurry near, fixed by P = 4 − 100/PP = +2 D', () => {
    const patient = { nearPointCm: 50, farPointCm: Infinity };
    const far = computeEyeOptics({ ...base, condition: 'hipermetropi', objectDistanceMode: 'jauh', correctionDiopter: 0, correctionType: 'none', patient });
    expect(far.isSharp).toBe(true); // a hyperope sees far objects clearly

    const near = computeEyeOptics({ ...base, condition: 'hipermetropi', objectDistanceMode: 'dekat', correctionDiopter: 0, correctionType: 'none', patient });
    expect(near.focusOffsetMm).toBeGreaterThan(0); // behind the retina
    expect(near.isSharp).toBe(false);

    const rx = prescribeLens('hipermetropi', patient);
    expect(rx.powerD).toBe(2);
    const fixed = computeEyeOptics({ ...base, condition: 'hipermetropi', objectDistanceMode: 'dekat', correctionDiopter: rx.powerD, correctionType: 'convex', patient });
    expect(fixed.isSharp).toBe(true);
  });

  it('presbiopi (PP 100 cm): bifocal +3 D reads clearly and keeps distance vision plain', () => {
    const patient = { nearPointCm: 100, farPointCm: Infinity };
    const rx = prescribeLens('presbiopi', patient);
    expect(rx.powerD).toBe(3);
    expect(rx.type).toBe('bifocal');
    for (const mode of ['dekat', 'jauh'] as const) {
      const res = computeEyeOptics({ ...base, condition: 'presbiopi', objectDistanceMode: mode, correctionDiopter: 3, correctionType: 'bifocal', patient });
      expect(res.isSharp).toBe(true);
    }
  });

  it('astigmatisma is blurred without a lens and corrected by the matching cylinder', () => {
    const raw = computeEyeOptics({ ...base, condition: 'astigmatisma', objectDistanceMode: 'jauh', correctionDiopter: 0, correctionType: 'none' });
    expect(raw.isSharp).toBe(false);
    const fixed = computeEyeOptics({ ...base, condition: 'astigmatisma', objectDistanceMode: 'jauh', correctionDiopter: -1.5, correctionType: 'cylindrical' });
    expect(fixed.isSharp).toBe(true);
  });

  it('validates periscope 45 deg mirror alignment vs misaligned angle', () => {
    const ok = computePeriscopeStatus(45, 45);
    expect(ok.hitsEye).toBe(true);
    expect(ok.exitAngleDeg).toBeCloseTo(0, 6);
    // The light leaves to the LEFT (towards the observer), never back through the wall.
    const last = ok.points[ok.points.length - 1];
    expect(last[0]).toBeLessThan(PERISCOPE_LAYOUT.tubeX);
    expect(computePeriscopeStatus(30, 45).hitsEye).toBe(false);
    // Rays are traced with vectors: no tan() blow-up at steep angles.
    for (const a of [20, 70]) {
      for (const pt of computePeriscopeStatus(a, 45).points) expect(Number.isFinite(pt[1])).toBe(true);
    }
  });
});

describe('computeMagnifier (lup, f = 12 cm, Sn = 25 cm)', () => {
  it('gives M = Sn/f + 1 at maximum accommodation (image at the near point)', () => {
    const s = magnifierMaxAccommodationObjectCm();
    const res = computeMagnifier(s);
    expect(res.mode).toBe('akomodasi-maks');
    expect(res.imageDistanceCm).toBeCloseTo(-25, 6);
    expect(res.angularMagnification).toBeCloseTo(25 / 12 + 1, 6);
  });

  it('gives M = Sn/f with a relaxed eye (object at the focal point, image at infinity)', () => {
    const res = computeMagnifier(12);
    expect(res.mode).toBe('tak-berakomodasi');
    expect(res.imageDistanceCm).toBe(-Infinity);
    expect(res.angularMagnification).toBeCloseTo(25 / 12, 6);
  });

  it('flags an image closer than the near point', () => {
    const res = computeMagnifier(3);
    expect(res.imageDistanceCm).toBeCloseTo(-4, 6);
    expect(res.mode).toBe('terlalu-dekat');
  });

  it('flags partial accommodation between the near point and infinity', () => {
    const res = computeMagnifier(10);
    expect(res.imageDistanceCm).toBeCloseTo(-60, 6);
    expect(res.mode).toBe('berakomodasi');
    expect(res.angularMagnification).toBeCloseTo(2.5, 6);
  });
});

describe('traceLensSystem (thin lenses on a bench)', () => {
  it('matches the thin-lens equation for a single convex lens', () => {
    const res = traceLensSystem({
      objectXCm: -30,
      objectHeightCm: 6,
      lenses: [{ id: 'a', kind: 'convex', focalCm: 10, xCm: 0 }],
      rayEndXCm: 45,
    });
    // s = 30, f = 10 → s' = 15, M = −0.5
    expect(res.finalImage?.isReal).toBe(true);
    expect(res.finalImage?.xCm).toBeCloseTo(15, 6);
    expect(res.magnification).toBeCloseTo(-0.5, 6);
  });

  it('chains two lenses: the first image is the object of the second', () => {
    // L1 f=10 at 0 (object 30 cm in front) → image at 15; L2 f=10 at 40 sees s = 25 → s' = 50/3.
    const res = traceLensSystem({
      objectXCm: -30,
      objectHeightCm: 6,
      lenses: [
        { id: 'b', kind: 'convex', focalCm: 10, xCm: 40 },
        { id: 'a', kind: 'convex', focalCm: 10, xCm: 0 },
      ],
      rayEndXCm: 90,
    });
    expect(res.activeLenses.map((l) => l.id)).toEqual(['a', 'b']);
    expect(res.images[0].xCm).toBeCloseTo(15, 6);
    expect(res.finalImage?.xCm).toBeCloseTo(40 + 50 / 3, 6);
    // M = (−0.5)·(−(50/3)/25) = +1/3: upright after two inversions
    expect(res.magnification).toBeCloseTo(1 / 3, 6);
  });

  it('handles a virtual object (converging light reaching a concave lens)', () => {
    // L1 f=10 at 0 forms an image at 15; a concave f=−10 lens at 10 sees a virtual object s = −5 → s' = 10.
    const res = traceLensSystem({
      objectXCm: -30,
      objectHeightCm: 4,
      lenses: [
        { id: 'a', kind: 'convex', focalCm: 10, xCm: 0 },
        { id: 'b', kind: 'concave', focalCm: 10, xCm: 10 },
      ],
      rayEndXCm: 60,
    });
    expect(res.finalImage?.isReal).toBe(true);
    expect(res.finalImage?.xCm).toBeCloseTo(20, 6);
  });

  it('reports a virtual final image for a magnifier and parallel rays at the focal point', () => {
    const lup = traceLensSystem({ objectXCm: -5, objectHeightCm: 1, lenses: [{ id: 'a', kind: 'convex', focalCm: 10, xCm: 0 }], rayEndXCm: 30 });
    expect(lup.finalImage?.isReal).toBe(false);
    expect(lup.finalImage?.xCm).toBeCloseTo(-10, 6);
    expect(lup.rays[0].virtualExtension).toBeDefined();

    const atF = traceLensSystem({ objectXCm: -10, objectHeightCm: 1, lenses: [{ id: 'a', kind: 'convex', focalCm: 10, xCm: 0 }], rayEndXCm: 30 });
    expect(atF.finalImage?.isInfinity).toBe(true);
  });

  it('ignores lenses behind the object', () => {
    const res = traceLensSystem({ objectXCm: 0, objectHeightCm: 1, lenses: [{ id: 'a', kind: 'convex', focalCm: 10, xCm: -20 }], rayEndXCm: 30 });
    expect(res.activeLenses).toHaveLength(0);
    expect(res.finalImage).toBeNull();
  });
});

describe('computeScreenCapture', () => {
  const image = { xCm: 15, heightCm: -3, isReal: true, isInfinity: false };
  it('is sharp only when the screen sits at the image', () => {
    expect(computeScreenCapture({ image, lastLensXCm: 0, screenXCm: 15 }).status).toBe('tajam');
    const off = computeScreenCapture({ image, lastLensXCm: 0, screenXCm: 25 });
    expect(off.status).toBe('kabur');
    expect(off.blurCm).toBeCloseTo((5 * 10) / 15, 6);
  });
  it('cannot catch a virtual image', () => {
    const res = computeScreenCapture({ image: { xCm: -10, heightCm: 2, isReal: false, isInfinity: false }, lastLensXCm: 0, screenXCm: 20 });
    expect(res.status).toBe('maya');
  });
});

describe('fitFocalLength (graph 1/s vs 1/s\')', () => {
  it('recovers f from exact thin-lens data', () => {
    const f = 15;
    const pts = [20, 25, 30, 40].map((s) => ({ sCm: s, sPrimeCm: (s * f) / (s - f) }));
    const fit = fitFocalLength(pts);
    expect(fit).not.toBeNull();
    expect(fit!.slope).toBeCloseTo(-1, 6);
    expect(fit!.focalFromInterceptCm).toBeCloseTo(15, 6);
    expect(fit!.focalFromMeanCm).toBeCloseTo(15, 6);
    expect(fit!.r2).toBeCloseTo(1, 6);
  });
  it('needs at least two points', () => {
    expect(fitFocalLength([{ sCm: 20, sPrimeCm: 60 }])).toBeNull();
  });
});
