export type ModuleId = 'bench' | 'raylab' | 'eye' | 'instruments';
export type BenchSubLab = 'properties' | 'reflection' | 'refraction';
export type PropertyStationId = 'lurus' | 'medium' | 'pantul' | 'dispersi';
export type MediumBarrierType = 'kaca_bening' | 'kertas_buram' | 'kayu';

export type OpticsComponentType =
  | 'plane_mirror'
  | 'concave_mirror'
  | 'convex_mirror'
  | 'convex_lens'
  | 'concave_lens';

export type EyeCondition =
  | 'normal'
  | 'miopi'
  | 'hipermetropi'
  | 'presbiopi'
  | 'astigmatisma';

export type CorrectionLensType =
  | 'none'
  | 'concave'
  | 'convex'
  | 'bifocal'
  | 'cylindrical';

export type InstrumentId = 'kamera' | 'lup' | 'mikroskop' | 'teleskop' | 'periskop';

export interface MediumPreset {
  id: 'udara' | 'air' | 'kaca' | 'berlian';
  name: string;
  n: number;
  color: string;
  opacity: number;
}

export const MEDIUM_PRESETS: MediumPreset[] = [
  { id: 'udara', name: 'Udara', n: 1.0, color: '#e0f2fe', opacity: 0.14 },
  { id: 'air', name: 'Air', n: 1.33, color: '#38bdf8', opacity: 0.32 },
  { id: 'kaca', name: 'Kaca', n: 1.5, color: '#22d3ee', opacity: 0.42 },
  { id: 'berlian', name: 'Berlian', n: 2.42, color: '#a5f3fc', opacity: 0.56 },
];

export interface RefractionResult {
  thetaIDeg: number;
  n1: number;
  n2: number;
  criticalAngleDeg: number | null;
  isTIR: boolean;
  thetaRDeg: number | null;
  behaviorLabel: string;
}

export function computeRefraction(thetaIDeg: number, n1: number, n2: number): RefractionResult {
  const clampedI = Math.max(0, Math.min(89, thetaIDeg));
  const radI = (clampedI * Math.PI) / 180;
  const criticalAngleDeg =
    n1 > n2 ? Number(((Math.asin(n2 / n1) * 180) / Math.PI).toFixed(1)) : null;

  const sinR = (n1 / n2) * Math.sin(radI);

  if (sinR >= 1) {
    return {
      thetaIDeg: clampedI,
      n1,
      n2,
      criticalAngleDeg,
      isTIR: true,
      thetaRDeg: null,
      behaviorLabel: 'Pemantulan Sempurna (Total Internal Reflection)',
    };
  }

  const thetaRDeg = Number(((Math.asin(sinR) * 180) / Math.PI).toFixed(1));
  let behaviorLabel = 'Lurus tanpa dibelokkan (n₁ = n₂ atau θᵢ = 0°)';
  if (clampedI > 0.5) {
    if (n2 > n1) behaviorLabel = 'Dibelokkan mendekati garis normal';
    else if (n2 < n1) behaviorLabel = 'Dibelokkan menjauhi garis normal';
  }

  return {
    thetaIDeg: clampedI,
    n1,
    n2,
    criticalAngleDeg,
    isTIR: false,
    thetaRDeg,
    behaviorLabel,
  };
}

export interface MirrorLensInput {
  type: OpticsComponentType;
  focalLengthCm: number; // positive magnitude slider (e.g. 15)
  objectDistanceCm: number; // positive s (e.g. 22)
  objectHeightCm: number; // positive h (e.g. 6)
}

export interface MirrorLensOutput {
  type: OpticsComponentType;
  isMirror: boolean;
  effectiveFocalCm: number;
  objectDistanceCm: number;
  imageDistanceCm: number | null; // signed s' (+ real, - virtual)
  imageHeightCm: number | null; // signed h' (+ upright, - inverted)
  magnification: number | null;
  isInfinity: boolean;
  isReal: boolean;
  isUpright: boolean;
  sizeRelation: 'Diperbesar' | 'Sama Besar' | 'Diperkecil' | 'Tak Terhingga';
  objectRoom: string;
  imageRoom: string;
  properties: string[];
}

export function computeMirrorOrLens(input: MirrorLensInput): MirrorLensOutput {
  const { type, focalLengthCm, objectDistanceCm, objectHeightCm } = input;
  const isMirror =
    type === 'plane_mirror' || type === 'concave_mirror' || type === 'convex_mirror';

  if (type === 'plane_mirror') {
    return {
      type,
      isMirror: true,
      effectiveFocalCm: Infinity,
      objectDistanceCm,
      imageDistanceCm: -objectDistanceCm,
      imageHeightCm: objectHeightCm,
      magnification: 1,
      isInfinity: false,
      isReal: false,
      isUpright: true,
      sizeRelation: 'Sama Besar',
      objectRoom: 'Depan Cermin Datar',
      imageRoom: 'Belakang Cermin (s\' = -s)',
      properties: ['Maya', 'Tegak', 'Sama Besar'],
    };
  }

  const f =
    type === 'concave_mirror' || type === 'convex_lens'
      ? Math.abs(focalLengthCm)
      : -Math.abs(focalLengthCm);

  const s = Math.max(1, objectDistanceCm);

  // Check near focal point
  if (f > 0 && Math.abs(s - f) < 0.35) {
    return {
      type,
      isMirror,
      effectiveFocalCm: f,
      objectDistanceCm: s,
      imageDistanceCm: null,
      imageHeightCm: null,
      magnification: null,
      isInfinity: true,
      isReal: false,
      isUpright: true,
      sizeRelation: 'Tak Terhingga',
      objectRoom: 'Titik Fokus (F)',
      imageRoom: 'Tak Terhingga (Sinar Sejajar)',
      properties: ['Bayangan di Tak Terhingga'],
    };
  }

  const sPrime = (s * f) / (s - f);
  const m = Math.abs(sPrime / s);
  const isReal = sPrime > 0;
  const isUpright = !isReal; // single mirror/lens: real is inverted, virtual is upright
  const hPrime = (-sPrime / s) * objectHeightCm;

  let sizeRelation: MirrorLensOutput['sizeRelation'] = 'Sama Besar';
  if (m > 1.04) sizeRelation = 'Diperbesar';
  else if (m < 0.96) sizeRelation = 'Diperkecil';

  let objectRoom = 'Ruang I';
  if (f < 0) {
    objectRoom = 'Depan Optik Divergen';
  } else if (Math.abs(s - 2 * f) < 0.4) {
    objectRoom = 'Titik Kelengkungan (2F / R)';
  } else if (s < f) {
    objectRoom = 'Ruang I (0 < s < F)';
  } else if (s < 2 * f) {
    objectRoom = 'Ruang II (F < s < 2F)';
  } else {
    objectRoom = 'Ruang III (s > 2F)';
  }

  let imageRoom = 'Ruang IV (Maya)';
  if (isReal && f > 0) {
    if (Math.abs(sPrime - 2 * f) < 0.8) imageRoom = 'Titik 2F (Nyata)';
    else if (sPrime > 2 * f) imageRoom = 'Ruang III (Nyata)';
    else imageRoom = 'Ruang II (Nyata)';
  }

  return {
    type,
    isMirror,
    effectiveFocalCm: f,
    objectDistanceCm: s,
    imageDistanceCm: Number(sPrime.toFixed(2)),
    imageHeightCm: Number(hPrime.toFixed(2)),
    magnification: Number(m.toFixed(2)),
    isInfinity: false,
    isReal,
    isUpright,
    sizeRelation,
    objectRoom,
    imageRoom,
    properties: [isReal ? 'Nyata' : 'Maya', isUpright ? 'Tegak' : 'Terbalik', sizeRelation],
  };
}

export interface RayPolyline3D {
  id: string;
  color: string;
  points: [number, number, number][];
  virtualExtension?: [number, number, number][];
}

// Scene scale: 1 Three.js unit = 5 cm (optical element at x = 0, optical axis y = 0, z = 0)
export const CM_PER_UNIT = 5;

export function computePrincipalRays3D(input: MirrorLensInput): RayPolyline3D[] {
  const res = computeMirrorOrLens(input);
  const fU = res.effectiveFocalCm / CM_PER_UNIT;
  const sU = input.objectDistanceCm / CM_PER_UNIT;
  const hU = input.objectHeightCm / CM_PER_UNIT;
  const ox = -sU;
  const oy = hU;

  if (input.type === 'plane_mirror') {
    const ix = sU;
    const iy = oy;
    return [
      {
        id: 'ray1',
        color: '#ef4444',
        points: [
          [ox, oy, 0],
          [0, oy, 0],
          [ox - 2.5, oy, 0],
        ],
        virtualExtension: [
          [0, oy, 0],
          [ix, iy, 0],
        ],
      },
      {
        id: 'ray2',
        color: '#2563eb',
        points: [
          [ox, oy, 0],
          [0, 0, 0],
          [ox - 1.5, -oy * ((sU + 1.5) / sU), 0],
        ],
        virtualExtension: [
          [0, 0, 0],
          [ix, iy, 0],
        ],
      },
    ];
  }

  const sPU = res.imageDistanceCm !== null ? res.imageDistanceCm / CM_PER_UNIT : null;
  const hPU = res.imageHeightCm !== null ? res.imageHeightCm / CM_PER_UNIT : null;

  if (res.isMirror) {
    // Mirrors: object on left (-x), reflective side faces -x. Real image forms on -x (`ix = -sPU`), virtual on +x (`ix = -sPU > 0`)
    const ix = sPU !== null ? -sPU : -10;
    const iy = hPU ?? oy;
    const fx = -fU; // for concave f>0 -> fx<0 (front); for convex f<0 -> fx>0 (behind)

    // Ray 1: Parallel to axis -> reflects through F (front for concave, away from F behind for convex)
    const dir1x = res.isInfinity ? fx : res.isReal ? ix : -3.5;
    const dir1y = res.isInfinity
      ? 0
      : res.isReal
      ? iy
      : oy + ((oy - 0) / (0 - fx)) * -3.5;

    const ray1: RayPolyline3D = {
      id: 'ray1',
      color: '#ef4444',
      points: [
        [ox, oy, 0],
        [0, oy, 0],
        [dir1x, dir1y, 0],
      ],
      virtualExtension:
        !res.isReal && sPU !== null
          ? [
              [0, oy, 0],
              [ix, iy, 0],
            ]
          : undefined,
    };

    // Ray 2: Through vertex (0,0) -> reflects symmetrically
    const slope = -oy / sU;
    const ray2EndX = res.isReal && sPU !== null ? Math.min(ix, -sU - 1) : -sU - 1.5;
    const ray2: RayPolyline3D = {
      id: 'ray2',
      color: '#16a34a',
      points: [
        [ox, oy, 0],
        [0, 0, 0],
        [ray2EndX, Math.abs(ray2EndX) * slope, 0],
      ],
      virtualExtension:
        !res.isReal && sPU !== null
          ? [
              [0, 0, 0],
              [ix, iy, 0],
            ]
          : undefined,
    };

    // Ray 3: Directed toward center of curvature / focal point -> reflects parallel
    const hitY3 = res.isInfinity ? oy : iy;
    const ray3: RayPolyline3D = {
      id: 'ray3',
      color: '#2563eb',
      points: [
        [ox, oy, 0],
        [0, hitY3, 0],
        [res.isReal && sPU !== null ? Math.min(ix, -sU - 1) : -sU - 1.5, hitY3, 0],
      ],
      virtualExtension:
        !res.isReal && sPU !== null
          ? [
              [0, hitY3, 0],
              [ix, iy, 0],
            ]
          : undefined,
    };

    return [ray1, ray2, ray3];
  }

  // Thin lenses: object on left (-x), light passes through x=0 to right (+x). Real image at +sPU, virtual at +sPU (<0, left side)
  const ix = sPU !== null ? sPU : 10;
  const iy = hPU ?? oy;
  const fxRight = fU; // +f for convex, -f for concave

  const ray1OutX = res.isReal && sPU !== null ? Math.max(ix + 1.2, 6.5) : 6.5;
  const ray1Slope = res.isInfinity ? -oy / fxRight : (0 - oy) / (fxRight - 0);
  const ray1OutY = oy + ray1Slope * ray1OutX;

  const ray1: RayPolyline3D = {
    id: 'ray1',
    color: '#ef4444',
    points: [
      [ox, oy, 0],
      [0, oy, 0],
      [ray1OutX, ray1OutY, 0],
    ],
    virtualExtension:
      !res.isReal && sPU !== null
        ? [
            [0, oy, 0],
            [ix, iy, 0],
          ]
        : undefined,
  };

  // Ray 2: Straight through optical center (0,0)
  const centerSlope = (0 - oy) / (0 - ox);
  const ray2OutX = res.isReal && sPU !== null ? Math.max(ix + 1.2, 6.5) : 6.5;
  const ray2: RayPolyline3D = {
    id: 'ray2',
    color: '#16a34a',
    points: [
      [ox, oy, 0],
      [0, 0, 0],
      [ray2OutX, centerSlope * ray2OutX, 0],
    ],
    virtualExtension:
      !res.isReal && sPU !== null
        ? [
            [0, 0, 0],
            [ix, iy, 0],
          ]
        : undefined,
  };

  // Ray 3: Aimed toward object-side focal point -> exits parallel at iy
  const hitY3 = res.isInfinity ? -oy : iy;
  const ray3OutX = res.isReal && sPU !== null ? Math.max(ix + 1.2, 6.5) : 6.5;
  const ray3: RayPolyline3D = {
    id: 'ray3',
    color: '#2563eb',
    points: [
      [ox, oy, 0],
      [0, hitY3, 0],
      [ray3OutX, hitY3, 0],
    ],
    virtualExtension:
      !res.isReal && sPU !== null
        ? [
            [0, hitY3, 0],
            [ix, iy, 0],
          ]
        : undefined,
  };

  return [ray1, ray2, ray3];
}

// ---------------------------------------------------------------------------
// EYE & CORRECTIVE LENSES (vergence model, Sn = 25 cm)
//
// Light from an object at distance d reaches the eye with vergence V = −100/d (D).
// A spectacle lens of power P adds to it: V' = V + P. The eye can focus V' sharply only
// if it lies between its far-point and near-point vergences:
//     −100/PP  ≤  V'  ≤  −100/PR        (PR = ∞ → 0 D)
// Above the range the eye is too strong (focus in FRONT of the retina, like myopia);
// below it the eye cannot accommodate enough (focus BEHIND the retina).
// Textbook prescriptions follow directly:
//     miopi:                 P = −100/PR
//     hipermetropi/presbiopi: P = 4 − 100/PP     (reading at Sn = 25 cm)
// ---------------------------------------------------------------------------

export const EYE_NEAR_POINT_NORMAL_CM = 25;
export const EYE_NEAR_OBJECT_CM = 25;

export interface EyePatient {
  /** Near point (punctum proximum) in cm. */
  nearPointCm: number;
  /** Far point (punctum remotum) in cm; Infinity for an unaided far point at infinity. */
  farPointCm: number;
}

/** Typical patient for each condition (the HUD lets students change PP/PR). */
export function defaultEyePatient(condition: EyeCondition): EyePatient {
  switch (condition) {
    case 'miopi':
      return { nearPointCm: 12, farPointCm: 50 };
    case 'hipermetropi':
      return { nearPointCm: 50, farPointCm: Infinity };
    case 'presbiopi':
      return { nearPointCm: 100, farPointCm: Infinity };
    default:
      return { nearPointCm: EYE_NEAR_POINT_NORMAL_CM, farPointCm: Infinity };
  }
}

export interface EyePrescription {
  type: CorrectionLensType;
  /** Power in dioptres (signed), or 0 when no lens is needed. */
  powerD: number;
  /** Worked formula, e.g. "P = −100/PR = −100/50 = −2,00 D". */
  formula: string;
}

const fmtD = (d: number) => `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d).toFixed(2).replace('.', ',')} D`;
const fmtCm = (v: number) => (Number.isInteger(v) ? `${v}` : v.toFixed(1).replace('.', ','));

/** The textbook lens for a patient, rounded to the 0.25 D steps opticians use. */
export function prescribeLens(condition: EyeCondition, patient: EyePatient): EyePrescription {
  const q = (d: number) => Math.round(d * 4) / 4;
  if (condition === 'miopi') {
    const p = q(-100 / patient.farPointCm);
    return { type: 'concave', powerD: p, formula: `P = −100/PR = −100/${fmtCm(patient.farPointCm)} = ${fmtD(p)}` };
  }
  if (condition === 'hipermetropi' || condition === 'presbiopi') {
    const p = q(100 / EYE_NEAR_POINT_NORMAL_CM - 100 / patient.nearPointCm);
    return {
      type: condition === 'presbiopi' ? 'bifocal' : 'convex',
      powerD: p,
      formula: `P = 4 − 100/PP = 4 − 100/${fmtCm(patient.nearPointCm)} = ${fmtD(p)}`,
    };
  }
  if (condition === 'astigmatisma') {
    return { type: 'cylindrical', powerD: -ASTIGMATISM_CYL_D, formula: `Lensa silinder ${fmtD(-ASTIGMATISM_CYL_D)}` };
  }
  return { type: 'none', powerD: 0, formula: 'Mata normal tidak memerlukan lensa koreksi.' };
}

/** Corneal cylinder error modelled for astigmatism, in dioptres. */
export const ASTIGMATISM_CYL_D = 1.5;

export interface EyeOpticsInput {
  condition: EyeCondition;
  objectDistanceMode: 'dekat' | 'jauh';
  lightIntensity: number; // 0..100
  correctionDiopter: number;
  correctionType: CorrectionLensType;
  /** Patient near/far points; defaults to the typical patient for the condition. */
  patient?: EyePatient;
}

export interface EyeOpticsOutput {
  focusOffsetMm: number; // 0 = right on retina, <0 = front of retina, >0 = behind retina
  astigmatismSplitMm: number;
  lensBulgeScale: number; // visual thickness of the crystalline lens (accommodation)
  pupilRadius: number; // 0.14..0.44 scene units
  eyeballAxialScale: number; // >1 elongated (miopi), <1 shortened (hipermetropi)
  blurPx: number;
  ghostOffsetPx: number;
  isSharp: boolean;
  /** Residual vergence error in dioptres (+ focus in front, − behind). */
  residualD: number;
  /** Fraction of the eye's accommodation range in use (0 relaxed … 1 maximum). */
  accommodationUsed: number;
  statusText: string;
  recommendedFix: string;
  prescription: EyePrescription;
}

export function computeEyeOptics(input: EyeOpticsInput): EyeOpticsOutput {
  const { condition, objectDistanceMode, lightIntensity, correctionDiopter, correctionType } = input;
  const patient = input.patient ?? defaultEyePatient(condition);

  // Lens power actually in front of the eye for this viewing distance.
  let lensD = correctionType === 'none' || correctionType === 'cylindrical' ? 0 : correctionDiopter;
  if (correctionType === 'bifocal') {
    // Upper segment (looking far) is plain; lower segment (reading) carries the addition.
    lensD = objectDistanceMode === 'dekat' ? correctionDiopter : 0;
  }

  const objectV = objectDistanceMode === 'jauh' ? 0 : -100 / EYE_NEAR_OBJECT_CM;
  const v = objectV + lensD;
  const farV = Number.isFinite(patient.farPointCm) ? -100 / patient.farPointCm : 0;
  const nearV = -100 / patient.nearPointCm;

  let residualD = 0;
  if (v > farV) residualD = v - farV;
  else if (v < nearV) residualD = v - nearV;
  residualD = Number(residualD.toFixed(3));

  const range = Math.max(1e-6, farV - nearV);
  const accommodationUsed = Math.min(1, Math.max(0, (farV - Math.min(farV, Math.max(nearV, v))) / range));

  const focusOffsetMm = Number((-residualD * 1.4).toFixed(2)) + 0; // + 0 avoids "-0"

  let astigmatismSplitMm = 0;
  if (condition === 'astigmatisma') {
    const cyl = correctionType === 'cylindrical' ? Math.abs(correctionDiopter) : 0;
    astigmatismSplitMm = Number((Math.abs(ASTIGMATISM_CYL_D - cyl) * 1.7).toFixed(2));
  }

  const eyeballAxialScale = condition === 'miopi' ? 1.14 : condition === 'hipermetropi' ? 0.88 : 1.0;
  const lensBulgeScale = Number((0.88 + accommodationUsed * 0.6).toFixed(3));
  const pupilRadius = Number((0.42 - (lightIntensity / 100) * 0.25).toFixed(3));
  const blurPx = Number((Math.abs(focusOffsetMm) * 2.1 + astigmatismSplitMm * 1.4).toFixed(1));
  const ghostOffsetPx = Number((astigmatismSplitMm * 3.2).toFixed(1));
  const isSharp = blurPx <= 0.8;

  let statusText = 'Fokus tepat di Retina (Bayangan Tajam)';
  if (!isSharp) {
    if (astigmatismSplitMm > 0.4) statusText = 'Sinar terpecah (Bayangan Ganda / Berbayang — Astigmatisma)';
    else if (focusOffsetMm < 0) statusText = 'Titik fokus jatuh di DEPAN Retina';
    else statusText = 'Titik fokus jatuh di BELAKANG Retina';
  } else if (accommodationUsed > 0.85 && condition !== 'normal') {
    statusText = 'Tajam, tetapi mata berakomodasi maksimum (cepat lelah)';
  }

  const prescription = prescribeLens(condition, patient);
  const recommendedFix =
    condition === 'normal'
      ? prescription.formula
      : condition === 'astigmatisma'
        ? 'Gunakan Lensa Silinder untuk meratakan fokus pada kornea yang tidak simetris.'
        : condition === 'miopi'
          ? 'Gunakan Lensa Cekung (negatif) agar benda jauh tampak seolah berada di titik jauh (PR).'
          : condition === 'presbiopi'
            ? 'Gunakan Lensa Rangkap (bifokal): bagian bawah lensa positif untuk membaca.'
            : 'Gunakan Lensa Cembung (positif) agar benda di 25 cm tampak seolah berada di titik dekat (PP).';

  return {
    focusOffsetMm,
    astigmatismSplitMm,
    lensBulgeScale,
    pupilRadius,
    eyeballAxialScale,
    blurPx,
    ghostOffsetPx,
    isSharp,
    residualD,
    accommodationUsed,
    statusText,
    recommendedFix,
    prescription,
  };
}

// ---------------------------------------------------------------------------
// PERISKOP: two plane mirrors in a tube, traced with the law of reflection.
// Light from the object (right) travels left over the wall, Cermin 1 (top) sends it down
// the tube, Cermin 2 (bottom) sends it out of the lower port to the observer on the LEFT.
// Mirror angles are measured from the horizontal ("/" at 45°). Scene units.
// ---------------------------------------------------------------------------

export const PERISCOPE_LAYOUT = {
  tubeX: -1.6,
  tubeHalfW: 0.62,
  tubeBottom: -1.75,
  tubeTop: 2.75,
  yTop: 2.0,
  yBot: -1.0,
  mirrorLen: 1.3,
  objectX: 4.6,
  eyeX: -4.6,
  eyeY: -1.0,
  eyeR: 0.5,
  wallX: 1.7,
  wallTop: 1.45,
  floorY: -2.06,
} as const;

type V2 = [number, number];
const cross = (a: V2, b: V2) => a[0] * b[1] - a[1] * b[0];
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Reflect direction d off a mirror whose surface makes `alphaDeg` with the horizontal. */
function reflect2D(d: V2, alphaDeg: number): V2 {
  const n: V2 = [-Math.sin(rad(alphaDeg)), Math.cos(rad(alphaDeg))];
  const k = 2 * (d[0] * n[0] + d[1] * n[1]);
  return [d[0] - k * n[0], d[1] - k * n[1]];
}

/** Distance along p + t·d to a mirror segment (centre c, angle α, length len), or null. */
function hitMirror2D(p: V2, d: V2, c: V2, alphaDeg: number, len: number): number | null {
  const e: V2 = [Math.cos(rad(alphaDeg)), Math.sin(rad(alphaDeg))];
  const denom = cross(d, e);
  if (Math.abs(denom) < 1e-9) return null;
  const w: V2 = [c[0] - p[0], c[1] - p[1]];
  const t = cross(w, e) / denom;
  const u = cross(w, d) / denom;
  return t > 1e-6 && Math.abs(u) <= len / 2 ? t : null;
}

/** Distance along p + t·d until the ray leaves the tube. */
function exitTube2D(p: V2, d: V2): number {
  const L = PERISCOPE_LAYOUT;
  const ts: number[] = [];
  if (d[0] > 1e-9) ts.push((L.tubeX + L.tubeHalfW - p[0]) / d[0]);
  if (d[0] < -1e-9) ts.push((L.tubeX - L.tubeHalfW - p[0]) / d[0]);
  if (d[1] > 1e-9) ts.push((L.tubeTop - p[1]) / d[1]);
  if (d[1] < -1e-9) ts.push((L.tubeBottom - p[1]) / d[1]);
  return Math.min(...ts.filter((t) => t > 1e-6), 50);
}

export type PeriscopeOutcome = 'mata' | 'meleset-atas' | 'meleset-bawah' | 'dinding-cermin-1' | 'dinding-cermin-2';

export interface PeriscopeResult {
  mirror1Deg: number;
  mirror2Deg: number;
  /** Ray path from the object, in scene units (z = 0). */
  points: V2[];
  hitsEye: boolean;
  outcome: PeriscopeOutcome;
  /** Angle of the exit ray to the horizontal, degrees (+ upwards); null if it never leaves. */
  exitAngleDeg: number | null;
  deviationDeg: number;
  message: string;
}

export function computePeriscopeStatus(mirror1Deg: number, mirror2Deg: number): PeriscopeResult {
  const L = PERISCOPE_LAYOUT;
  const base = { mirror1Deg, mirror2Deg, deviationDeg: Math.abs(mirror1Deg - 45) + Math.abs(mirror2Deg - 45) };
  const p0: V2 = [L.objectX, L.yTop];
  const p1: V2 = [L.tubeX, L.yTop]; // horizontal ray at mirror height hits the mirror's centre
  const d1 = reflect2D([-1, 0], mirror1Deg);

  const tWall1 = exitTube2D(p1, d1);
  const t2 = hitMirror2D(p1, d1, [L.tubeX, L.yBot], mirror2Deg, L.mirrorLen);
  if (t2 === null || t2 > tWall1) {
    const end: V2 = [p1[0] + d1[0] * tWall1, p1[1] + d1[1] * tWall1];
    return {
      ...base,
      points: [p0, p1, end],
      hitsEye: false,
      outcome: 'dinding-cermin-1',
      exitAngleDeg: null,
      message: 'Pantulan Cermin 1 tidak mengenai Cermin 2, tetapi menabrak dinding periskop. Atur Cermin 1 mendekati 45°.',
    };
  }
  const p2: V2 = [p1[0] + d1[0] * t2, p1[1] + d1[1] * t2];
  const d2 = reflect2D(d1, mirror2Deg);
  const tWall2 = exitTube2D(p2, d2);
  const p3: V2 = [p2[0] + d2[0] * tWall2, p2[1] + d2[1] * tWall2];
  const leavesThroughPort = d2[0] < 0 && Math.abs(p3[0] - (L.tubeX - L.tubeHalfW)) < 1e-6;
  if (!leavesThroughPort) {
    return {
      ...base,
      points: [p0, p1, p2, p3],
      hitsEye: false,
      outcome: 'dinding-cermin-2',
      exitAngleDeg: null,
      message: 'Pantulan Cermin 2 tidak keluar lewat lubang bawah, tetapi menabrak dinding periskop. Atur Cermin 2 mendekati 45°.',
    };
  }

  // Continue to the observer's plane (or to the table, whichever comes first).
  let tEnd = (L.eyeX - p3[0]) / d2[0];
  if (d2[1] < 0) tEnd = Math.min(tEnd, (L.floorY - p3[1]) / d2[1]);
  const atEye: V2 = [p3[0] + d2[0] * tEnd, p3[1] + d2[1] * tEnd];
  const exitAngleDeg = Number(((Math.atan2(d2[1], -d2[0]) * 180) / Math.PI).toFixed(1));
  const reachesEyePlane = Math.abs(atEye[0] - L.eyeX) < 1e-6;
  const hitsEye = reachesEyePlane && Math.abs(atEye[1] - L.eyeY) <= L.eyeR;
  const end: V2 = hitsEye
    ? [L.eyeX + L.eyeR * 0.9, p3[1] + d2[1] * ((L.eyeX + L.eyeR * 0.9 - p3[0]) / d2[0])]
    : reachesEyePlane
      ? [p3[0] + d2[0] * ((L.eyeX - 1.6 - p3[0]) / d2[0]), p3[1] + d2[1] * ((L.eyeX - 1.6 - p3[0]) / d2[0])]
      : atEye;

  const parallel = Math.abs(mirror1Deg - mirror2Deg) < 0.5;
  if (hitsEye) {
    return {
      ...base,
      points: [p0, p1, p2, p3, end],
      hitsEye,
      outcome: 'mata',
      exitAngleDeg,
      message: parallel
        ? `Kedua cermin sejajar (${mirror1Deg}°): sinar keluar sejajar sinar datang dan masuk ke mata pengamat. Bayangan tegak terlihat dari balik penghalang.`
        : 'Sinar sampai ke mata pengamat, tetapi kedua cermin tidak sejajar sehingga bayangan tampak miring/bergeser.',
    };
  }
  const above = (reachesEyePlane ? atEye[1] : L.eyeY + 1) > L.eyeY;
  return {
    ...base,
    points: [p0, p1, p2, p3, end],
    hitsEye: false,
    outcome: above ? 'meleset-atas' : 'meleset-bawah',
    exitAngleDeg,
    message: `Sinar keluar periskop dengan sudut ${exitAngleDeg}° terhadap mendatar dan lewat di ${
      above ? 'atas' : 'bawah'
    } mata pengamat. Buat kedua cermin sejajar pada 45°.`,
  };
}

// ---------------------------------------------------------------------------
// LUP (KACA PEMBESAR)
// Mata diletakkan rapat di belakang lup. Perbesaran anguler umum: M = Sn / s
//   - Akomodasi maksimum (bayangan di titik dekat, |s'| = Sn): M = Sn/f + 1
//   - Tak berakomodasi (benda di titik fokus, bayangan di tak hingga): M = Sn/f
// ---------------------------------------------------------------------------
export const LUP_FOCAL_CM = 12;
export const NEAR_POINT_CM = 25;

export type MagnifierMode = 'akomodasi-maks' | 'tak-berakomodasi' | 'berakomodasi' | 'terlalu-dekat';

export interface MagnifierResult {
  /** Jarak bayangan (negatif = maya). -Infinity jika benda tepat di fokus. */
  imageDistanceCm: number;
  /** Perbesaran anguler. */
  angularMagnification: number;
  /** Perbesaran linear |s'/s| (Infinity jika bayangan di tak hingga). */
  lateralMagnification: number;
  mode: MagnifierMode;
}

/** Jarak benda yang menghasilkan bayangan tepat di titik dekat (akomodasi maksimum). */
export function magnifierMaxAccommodationObjectCm(fCm = LUP_FOCAL_CM, snCm = NEAR_POINT_CM): number {
  return (snCm * fCm) / (snCm + fCm);
}

export function computeMagnifier(sCm: number, fCm = LUP_FOCAL_CM, snCm = NEAR_POINT_CM): MagnifierResult {
  if (sCm >= fCm - 1e-6) {
    return {
      imageDistanceCm: -Infinity,
      angularMagnification: snCm / fCm,
      lateralMagnification: Infinity,
      mode: 'tak-berakomodasi',
    };
  }
  const imageDistanceCm = (sCm * fCm) / (sCm - fCm); // negatif: bayangan maya di depan lup
  const imageDist = Math.abs(imageDistanceCm);
  const mode: MagnifierMode =
    Math.abs(imageDist - snCm) <= 0.5 ? 'akomodasi-maks' : imageDist < snCm ? 'terlalu-dekat' : 'berakomodasi';
  return {
    imageDistanceCm,
    angularMagnification: snCm / sCm,
    lateralMagnification: imageDist / sCm,
    mode,
  };
}
