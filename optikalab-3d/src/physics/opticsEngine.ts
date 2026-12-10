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

export interface EyeOpticsInput {
  condition: EyeCondition;
  objectDistanceMode: 'dekat' | 'jauh';
  lightIntensity: number; // 0..100
  correctionDiopter: number; // -5..+5
  correctionType: CorrectionLensType;
}

export interface EyeOpticsOutput {
  focusOffsetMm: number; // 0 = right on retina, <0 = front of retina, >0 = behind retina
  astigmatismSplitMm: number;
  lensBulgeScale: number; // visual Z/X thickness scale of crystalline lens
  pupilRadius: number; // 0.14..0.44 scene units
  eyeballAxialScale: number; // >1 elongated (miopi), <1 shortened (hipermetropi)
  blurPx: number;
  ghostOffsetPx: number;
  isSharp: boolean;
  statusText: string;
  recommendedFix: string;
}

export function computeEyeOptics(input: EyeOpticsInput): EyeOpticsOutput {
  const { condition, objectDistanceMode, lightIntensity, correctionDiopter, correctionType } =
    input;

  // Base defect error in Diopters (negative = too strong / too long eyeball -> front of retina)
  let baseErrorD = 0;
  let eyeballAxialScale = 1.0;
  let recommendedFix = 'Mata normal tidak memerlukan lensa koreksi.';

  if (condition === 'miopi') {
    baseErrorD = objectDistanceMode === 'jauh' ? -2.5 : -0.4;
    eyeballAxialScale = 1.14;
    recommendedFix = 'Gunakan Lensa Cekung (Negatif, -2,5 D) agar fokus bergeser ke retina.';
  } else if (condition === 'hipermetropi') {
    baseErrorD = objectDistanceMode === 'dekat' ? 2.5 : 0.6;
    eyeballAxialScale = 0.88;
    recommendedFix = 'Gunakan Lensa Cembung (Positif, +2,5 D) untuk membantu memfokuskan cahaya.';
  } else if (condition === 'presbiopi') {
    baseErrorD = objectDistanceMode === 'dekat' ? 2.25 : -1.5;
    eyeballAxialScale = 1.0;
    recommendedFix =
      'Gunakan Lensa Rangkap (Bifokal) agar dapat melihat benda jauh maupun dekat dengan jelas.';
  } else if (condition === 'astigmatisma') {
    baseErrorD = -0.3;
    eyeballAxialScale = 1.0;
    recommendedFix = 'Gunakan Lensa Silinder untuk meratakan fokus pada kornea yang tidak simetris.';
  }

  // How effective is the user's selected correction lens?
  // Note: eye focal offset error (baseErrorD) is neutralized by matching signed lens power:
  // Miopi (baseErrorD = -2.5) is corrected by Concave -2.5 D -> (-2.5) - (-2.5) = 0!
  // Hipermetropi (baseErrorD = +2.5) is corrected by Convex +2.5 D -> (+2.5) - (+2.5) = 0!
  let appliedD = correctionDiopter;
  if (correctionType === 'none') appliedD = 0;
  if (condition === 'presbiopi' && correctionType === 'bifocal') {
    const mag = Math.abs(correctionDiopter);
    appliedD = objectDistanceMode === 'dekat' ? mag : -mag * 0.67;
  }

  const residualD = baseErrorD - appliedD;
  // Convert residual diopter error to mm offset relative to retina (+ behind, - in front)
  const focusOffsetMm = Number((residualD * 1.4).toFixed(2));

  const astigmatismSplitMm =
    condition === 'astigmatisma' && correctionType !== 'cylindrical'
      ? 2.6
      : condition === 'astigmatisma' && correctionType === 'cylindrical'
      ? Math.max(0, Math.abs(Math.abs(correctionDiopter) - 1.5) * 0.9)
      : 0;

  const lensBulgeScale =
    condition === 'presbiopi'
      ? objectDistanceMode === 'dekat'
        ? 1.18
        : 0.95
      : objectDistanceMode === 'dekat'
      ? 1.48
      : 0.88;

  const pupilRadius = Number((0.42 - (lightIntensity / 100) * 0.25).toFixed(3));
  const blurPx = Number(
    (Math.abs(focusOffsetMm) * 2.1 + astigmatismSplitMm * 1.4).toFixed(1)
  );
  const ghostOffsetPx = Number((astigmatismSplitMm * 3.2).toFixed(1));
  const isSharp = blurPx <= 0.8;

  let statusText = 'Fokus tepat di Retina (Bayangan Tajam)';
  if (!isSharp) {
    if (astigmatismSplitMm > 0.6) {
      statusText = 'Sinar terpecah (Bayangan Ganda / Berbayang — Astigmatisma)';
    } else if (focusOffsetMm < -0.35) {
      statusText = 'Titik fokus jatuh di DEPAN Retina';
    } else {
      statusText = 'Titik fokus jatuh di BELAKANG Retina';
    }
  }

  return {
    focusOffsetMm,
    astigmatismSplitMm,
    lensBulgeScale,
    pupilRadius,
    eyeballAxialScale,
    blurPx,
    ghostOffsetPx,
    isSharp,
    statusText,
    recommendedFix,
  };
}

export function computePeriscopeStatus(mirror1Deg: number, mirror2Deg: number) {
  const err1 = Math.abs(mirror1Deg - 45);
  const err2 = Math.abs(mirror2Deg - 45);
  const totalErrorDeg = err1 + err2;
  const hitsEye = totalErrorDeg <= 6;
  return {
    mirror1Deg,
    mirror2Deg,
    hitsEye,
    deviationDeg: totalErrorDeg,
    message: hitsEye
      ? 'Kedua cermin bersudut 45° — berkas sinar terpantul tepat menuju mata pengamat!'
      : 'Sudut cermin menyimpang dari 45° sehingga berkas sinar meleset dari mata pengamat.',
  };
}
