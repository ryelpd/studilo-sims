import { useMemo } from 'react';
import {
  computeScreenCapture,
  traceLensSystem,
  type ImagePoint,
  type LensSystemResult,
  type ScreenCaptureResult,
} from '../../physics/lensSystem';
import { CM_PER_UNIT, computeMirrorOrLens, type MirrorLensOutput } from '../../physics/opticsEngine';
import { BENCH_RAIL_LENGTH_CM, useOptics } from '../../store/OpticsContext';
import { LENS_APERTURE_CM, type ScreenPicture } from './screenImage';

/** Height of the image on a screen: the ray through the last lens' centre towards the image tip. */
function tipOnScreen(image: ImagePoint | null, lastLensXCm: number, screenXCm: number) {
  if (!image || image.isInfinity || !image.isReal) return 0;
  const run = image.xCm - lastLensXCm;
  return Math.abs(run) < 1e-6 ? image.heightCm : (image.heightCm * (screenXCm - lastLensXCm)) / run;
}

export interface SingleOpticDerived {
  output: MirrorLensOutput;
  capture: ScreenCaptureResult;
  picture: ScreenPicture;
  shape: 'full' | 'lower';
  /** Scene x of the screen. */
  screenXU: number;
}

/** Cermin & Lensa (one optic at x = 0): the image and what the screen shows. */
export function useSingleOptic(): SingleOpticDerived {
  const { opticsType, focalLengthCm, objectDistanceCm, objectHeightCm, screenDistanceCm } = useOptics();
  return useMemo(() => {
    const output = computeMirrorOrLens({ type: opticsType, focalLengthCm, objectDistanceCm, objectHeightCm });
    const image: ImagePoint = output.isInfinity
      ? { xCm: Infinity, heightCm: NaN, isReal: false, isInfinity: true }
      : { xCm: output.imageDistanceCm ?? 0, heightCm: output.imageHeightCm ?? 0, isReal: output.isReal, isInfinity: false };
    // Distances are measured from the optic, so mirrors (image in front) use the same formulas.
    const capture = computeScreenCapture({
      image,
      lastLensXCm: 0,
      screenXCm: screenDistanceCm,
      apertureCm: LENS_APERTURE_CM,
    });
    const tip = tipOnScreen(image, 0, screenDistanceCm);
    return {
      output,
      capture,
      picture: { status: capture.status, blurCm: capture.blurCm, tipHeightCm: tip, scale: tip / objectHeightCm },
      shape: output.isMirror ? 'lower' : 'full',
      screenXU: ((output.isMirror ? -1 : 1) * screenDistanceCm) / CM_PER_UNIT,
    };
  }, [opticsType, focalLengthCm, objectDistanceCm, objectHeightCm, screenDistanceCm]);
}

export interface BenchDerived {
  system: LensSystemResult;
  capture: ScreenCaptureResult;
  picture: ScreenPicture;
  /** Ids of lenses that receive no light because the screen is in front of them. */
  blockedLensIds: string[];
}

/** Scene x of a rail reading (0..90 cm). */
export const benchToScene = (cm: number) => (cm - BENCH_RAIL_LENGTH_CM / 2) / CM_PER_UNIT;

/** Free bench: the traced system (stopped by the screen, if any) and what the screen shows. */
export function useBench(): BenchDerived {
  const { benchObjectXCm, benchLenses, benchScreenXCm, screenEnabled, objectHeightCm } = useOptics();
  return useMemo(() => {
    const inPlay = screenEnabled ? benchLenses.filter((l) => l.xCm < benchScreenXCm) : benchLenses;
    const system = traceLensSystem({
      objectXCm: benchObjectXCm,
      objectHeightCm,
      lenses: inPlay,
      rayEndXCm: screenEnabled ? benchScreenXCm : BENCH_RAIL_LENGTH_CM,
    });
    const last = system.activeLenses[system.activeLenses.length - 1];
    const lastX = last ? last.xCm : benchObjectXCm;
    const capture = computeScreenCapture({
      image: system.finalImage,
      lastLensXCm: lastX,
      screenXCm: benchScreenXCm,
      apertureCm: LENS_APERTURE_CM,
    });
    const tip = tipOnScreen(system.finalImage, lastX, benchScreenXCm);
    return {
      system,
      capture,
      picture: { status: capture.status, blurCm: capture.blurCm, tipHeightCm: tip, scale: tip / objectHeightCm },
      blockedLensIds: benchLenses.filter((l) => !inPlay.includes(l)).map((l) => l.id),
    };
  }, [benchObjectXCm, benchLenses, benchScreenXCm, screenEnabled, objectHeightCm]);
}
