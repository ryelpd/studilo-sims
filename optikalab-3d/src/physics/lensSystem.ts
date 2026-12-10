/**
 * Paraxial optics for a row of thin lenses on an optical bench, plus a projection
 * screen. All positions are along the optical axis in cm (light travels towards +x);
 * heights are in cm above the axis.
 *
 * Rays are traced with the thin-lens transfer rule: between elements y += slope·Δx,
 * and at a lens of focal length f the slope changes by −y/f. Images are found where
 * two traced rays from the object's tip meet, so any number of lenses, real or virtual
 * intermediate objects, and diverging lenses are handled the same way.
 */

export type BenchLensKind = 'convex' | 'concave';

export interface BenchLens {
  id: string;
  kind: BenchLensKind;
  /** Focal length magnitude in cm; the sign comes from `kind`. */
  focalCm: number;
  /** Position on the rail in cm. */
  xCm: number;
}

export interface TracedRay {
  id: string;
  color: string;
  /** Polyline from the object tip through every lens to the end of the bench, in cm. */
  points: [number, number][];
  /** Dashed backwards extension from the last lens to a virtual final image, if any. */
  virtualExtension?: [number, number][];
}

export interface ImagePoint {
  /** Position on the axis in cm (±Infinity when the rays leave parallel). */
  xCm: number;
  heightCm: number;
  /** Real: rays actually converge there (after the lens that formed it). */
  isReal: boolean;
  isInfinity: boolean;
}

export interface LensSystemResult {
  /** Lenses that receive light (to the right of the object), sorted by position. */
  activeLenses: BenchLens[];
  /** Image formed after each active lens (the last is the final image). */
  images: ImagePoint[];
  finalImage: ImagePoint | null;
  /** Total lateral magnification h'/h of the final image (NaN at infinity). */
  magnification: number;
  rays: TracedRay[];
}

const signedF = (l: BenchLens) => (l.kind === 'convex' ? Math.abs(l.focalCm) : -Math.abs(l.focalCm));

interface RayState {
  y: number;
  slope: number;
}

/** Where two rays (given at the same x) meet, relative to that x. */
function intersect(a: RayState, b: RayState): { t: number; y: number } | null {
  const ds = a.slope - b.slope;
  if (Math.abs(ds) < 1e-9) return null;
  const t = (b.y - a.y) / ds;
  return { t, y: a.y + a.slope * t };
}

export interface LensSystemInput {
  objectXCm: number;
  objectHeightCm: number;
  lenses: BenchLens[];
  /** Where traced rays stop on the right (end of the bench or the screen). */
  rayEndXCm: number;
}

export function traceLensSystem(input: LensSystemInput): LensSystemResult {
  const { objectXCm, objectHeightCm: h, rayEndXCm } = input;
  const activeLenses = input.lenses
    .filter((l) => l.xCm > objectXCm + 0.5)
    .slice()
    .sort((a, b) => a.xCm - b.xCm);

  if (activeLenses.length === 0) {
    return { activeLenses, images: [], finalImage: null, magnification: NaN, rays: [] };
  }

  const first = activeLenses[0];
  const d0 = first.xCm - objectXCm;
  const f0 = signedF(first);

  // Two rays define the images; a third (through F of the first lens) is drawn when well defined.
  const starts: { id: string; color: string; slope: number }[] = [
    { id: 'sejajar', color: '#ef4444', slope: 0 },
    { id: 'pusat', color: '#16a34a', slope: -h / d0 },
  ];
  const toFocus = d0 - f0; // object → front focal point of the first lens
  if (Math.abs(toFocus) > 0.75) starts.push({ id: 'fokus', color: '#2563eb', slope: -h / toFocus });

  const images: ImagePoint[] = [];
  const rays: TracedRay[] = starts.map((s) => ({ id: s.id, color: s.color, points: [[objectXCm, h]] }));
  const state: RayState[] = starts.map((s) => ({ y: h, slope: s.slope }));
  let x = objectXCm;

  for (const lens of activeLenses) {
    const f = signedF(lens);
    for (let i = 0; i < state.length; i++) {
      state[i].y += state[i].slope * (lens.xCm - x);
      rays[i].points.push([lens.xCm, state[i].y]);
      state[i].slope -= state[i].y / f;
    }
    x = lens.xCm;

    const hit = intersect(state[0], state[1]);
    if (!hit) {
      images.push({ xCm: Infinity, heightCm: NaN, isReal: false, isInfinity: true });
    } else {
      images.push({ xCm: lens.xCm + hit.t, heightCm: hit.y, isReal: hit.t > 0, isInfinity: false });
    }
  }

  // Extend every ray to the end of the bench (or the screen).
  for (let i = 0; i < state.length; i++) {
    const end = Math.max(rayEndXCm, x);
    rays[i].points.push([end, state[i].y + state[i].slope * (end - x)]);
  }

  const finalImage = images[images.length - 1] ?? null;
  if (finalImage && !finalImage.isInfinity && !finalImage.isReal) {
    for (let i = 0; i < state.length; i++) {
      rays[i].virtualExtension = [
        [x, state[i].y],
        [finalImage.xCm, state[i].y + state[i].slope * (finalImage.xCm - x)],
      ];
    }
  }

  const magnification = finalImage && !finalImage.isInfinity ? finalImage.heightCm / h : NaN;
  return { activeLenses, images, finalImage, magnification, rays };
}

// ---------------------------------------------------------------------------
// Projection screen
// ---------------------------------------------------------------------------

export interface ScreenCaptureInput {
  /** Final image (from the last lens). */
  image: ImagePoint | null;
  /** Position of the last lens the light passed through, in cm. */
  lastLensXCm: number;
  screenXCm: number;
  /** Diameter of the light cone at the last lens (its clear aperture), in cm. */
  apertureCm?: number;
}

export type ScreenCaptureStatus = 'tajam' | 'kabur' | 'maya' | 'tak-hingga' | 'di-depan-lensa' | 'tidak-ada';

export interface ScreenCaptureResult {
  status: ScreenCaptureStatus;
  /** Diameter of the blur circle on the screen, in cm. */
  blurCm: number;
  /** How far the screen is from the image (+ beyond it), in cm. */
  offsetCm: number;
}

/** A screen counts as "sharp" when the blur circle is under this diameter. */
export const SCREEN_SHARP_BLUR_CM = 0.35;

export function computeScreenCapture(input: ScreenCaptureInput): ScreenCaptureResult {
  const { image, lastLensXCm, screenXCm, apertureCm = 5 } = input;
  if (!image) return { status: 'tidak-ada', blurCm: Infinity, offsetCm: NaN };
  if (screenXCm <= lastLensXCm + 0.5) return { status: 'di-depan-lensa', blurCm: Infinity, offsetCm: NaN };
  if (image.isInfinity) return { status: 'tak-hingga', blurCm: apertureCm, offsetCm: Infinity };
  if (!image.isReal) return { status: 'maya', blurCm: Infinity, offsetCm: NaN };

  const convergeLen = image.xCm - lastLensXCm;
  const offsetCm = screenXCm - image.xCm;
  const blurCm = (apertureCm * Math.abs(offsetCm)) / Math.max(1e-6, convergeLen);
  return { status: blurCm <= SCREEN_SHARP_BLUR_CM ? 'tajam' : 'kabur', blurCm, offsetCm };
}

// ---------------------------------------------------------------------------
// Experimental focal length from logged (s, s') pairs: 1/s + 1/s' = 1/f
// ---------------------------------------------------------------------------

export interface FocalFitResult {
  /** Least-squares line 1/s' = intercept + slope · (1/s), in 1/cm. */
  slope: number;
  intercept: number;
  /** f from the y-intercept (1/s = 0 → 1/s' = 1/f), in cm. */
  focalFromInterceptCm: number;
  /** f from the mean of 1/s + 1/s' over all points, in cm (robust when the slope is off). */
  focalFromMeanCm: number;
  r2: number;
  n: number;
}

/** Points (1/s, 1/s') in 1/cm; an image at infinity (s' = ∞ or null) gives 1/s' = 0. */
export function inversePoints(points: { sCm: number; sPrimeCm: number | null }[]) {
  return points
    .filter((p) => Number.isFinite(p.sCm) && p.sCm !== 0 && p.sPrimeCm !== 0 && !Number.isNaN(p.sPrimeCm))
    .map((p) => ({ x: 1 / p.sCm, y: p.sPrimeCm === null ? 0 : 1 / p.sPrimeCm }));
}

export function fitFocalLength(points: { sCm: number; sPrimeCm: number | null }[]): FocalFitResult | null {
  const pts = inversePoints(points);
  const n = pts.length;
  if (n < 2) return null;
  const mx = pts.reduce((a, p) => a + p.x, 0) / n;
  const my = pts.reduce((a, p) => a + p.y, 0) / n;
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (const p of pts) {
    sxx += (p.x - mx) ** 2;
    sxy += (p.x - mx) * (p.y - my);
    syy += (p.y - my) ** 2;
  }
  if (sxx < 1e-12) return null;
  const slope = sxy / sxx;
  const intercept = my - slope * mx;
  const r2 = syy < 1e-12 ? 1 : (sxy * sxy) / (sxx * syy);
  const meanSum = pts.reduce((a, p) => a + p.x + p.y, 0) / n;
  return {
    slope,
    intercept,
    focalFromInterceptCm: 1 / intercept,
    focalFromMeanCm: 1 / meanSum,
    r2,
    n,
  };
}
