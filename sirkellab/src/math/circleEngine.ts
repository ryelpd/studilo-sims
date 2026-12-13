/**
 * Pure TypeScript circle geometry & physics-style interactive math engine for SirkelLab.
 * Shared single-source-of-truth for both 3D PBR scenes and 2D Interactive SVG canvases.
 */

export type PiMode = '22/7' | '3.14' | 'pi';
export type ViewMode = '3d' | '2d';
export type ModuleId = 'unsur' | 'keliling_luas' | 'proporsi' | 'masalah_nyata';
export type ProofSubLab = 'keliling' | 'luas';
export type RealWorldScenarioId = 'roda_sepeda' | 'taman_jalan' | 'pizza' | 'wiper_jam';
export type AnatomyElementKey =
  | 'pusat'
  | 'jari_jari'
  | 'diameter'
  | 'busur'
  | 'tali_busur'
  | 'juring'
  | 'tembereng'
  | 'apotema';
export type CompareOverlayMode = 'none' | 'juring_tembereng' | 'busur_talibusur';

export interface Point2D {
  x: number;
  y: number;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function normalizeDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

export function getPiNumeric(mode: PiMode): number {
  if (mode === '22/7') return 22 / 7;
  if (mode === '3.14') return 3.14;
  return Math.PI;
}

export function getPiLabel(mode: PiMode): string {
  if (mode === '22/7') return '22/7';
  if (mode === '3.14') return '3,14';
  return 'π';
}

export function formatNumID(value: number, maxDecimals = 2): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Number(value.toFixed(maxDecimals));
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(rounded);
}

/**
 * Formats a measurement proportional to pi (e.g. circumference coeff=d, area coeff=r^2).
 * In 'pi' mode, returns exact symbolic multiple like "14π cm" or "196π cm²".
 */
export function formatPiMeasure(coeffOfPi: number, mode: PiMode, unit: string, maxDecimals = 2): string {
  if (mode === 'pi') {
    return `${formatNumID(coeffOfPi, maxDecimals)}π ${unit}`.trim();
  }
  return `${formatNumID(coeffOfPi * getPiNumeric(mode), maxDecimals)} ${unit}`.trim();
}

export function formatIDR(amount: number): string {
  const rounded = Math.round(amount);
  return 'Rp' + new Intl.NumberFormat('id-ID').format(rounded);
}

/* ============================================================================
 * MODUL 1: ANATOMI & 8 UNSUR LINGKARAN
 * ============================================================================ */

export interface AnatomyInput {
  centerX: number; // cm offset
  centerY: number; // cm offset
  radiusCm: number;
  angleADeg: number;
  angleBDeg: number;
  radiusArmDeg: number;
  piMode: PiMode;
}

export interface AnatomyResult {
  center: Point2D;
  radiusCm: number;
  diameterCm: number;
  pointA: Point2D;
  pointB: Point2D;
  pointRadiusEnd: Point2D;
  chordMidpoint: Point2D;
  minorStartDeg: number;
  minorSweepDeg: number;
  majorSweepDeg: number;
  chordCm: number;
  apothemCm: number;
  minorArcCm: number;
  majorArcCm: number;
  sectorAreaCm2: number;
  segmentAreaCm2: number;
  isChordDiameter: boolean;
  apothemUnitVec: Point2D;
  chordUnitVec: Point2D;
}

export function computeAnatomyMetrics(input: AnatomyInput): AnatomyResult {
  const r = clamp(input.radiusCm, 3, 25);
  const pi = getPiNumeric(input.piMode);
  const aDeg = normalizeDeg(input.angleADeg);
  const bDeg = normalizeDeg(input.angleBDeg);
  const rDeg = normalizeDeg(input.radiusArmDeg);

  // Determine minor arc direction from A -> B or B -> A so minorSweepDeg is always in [0, 180]
  const ccwDiff = normalizeDeg(bDeg - aDeg);
  const minorStartDeg = ccwDiff <= 180 ? aDeg : bDeg;
  const minorSweepDeg = ccwDiff <= 180 ? ccwDiff : 360 - ccwDiff;
  const majorSweepDeg = 360 - minorSweepDeg;

  const radA = (aDeg * Math.PI) / 180;
  const radB = (bDeg * Math.PI) / 180;
  const radR = (rDeg * Math.PI) / 180;
  const deltaRad = (minorSweepDeg * Math.PI) / 180;

  const center: Point2D = { x: input.centerX, y: input.centerY };
  const pointA: Point2D = {
    x: center.x + r * Math.cos(radA),
    y: center.y + r * Math.sin(radA),
  };
  const pointB: Point2D = {
    x: center.x + r * Math.cos(radB),
    y: center.y + r * Math.sin(radB),
  };
  const pointRadiusEnd: Point2D = {
    x: center.x + r * Math.cos(radR),
    y: center.y + r * Math.sin(radR),
  };
  const chordMidpoint: Point2D = {
    x: (pointA.x + pointB.x) * 0.5,
    y: (pointA.y + pointB.y) * 0.5,
  };

  const chordCm = 2 * r * Math.sin(deltaRad * 0.5);
  const apothemCm = r * Math.cos(deltaRad * 0.5);
  const isChordDiameter = minorSweepDeg >= 177.5;

  const circumference = 2 * pi * r;
  const minorArcCm = (minorSweepDeg / 360) * circumference;
  const majorArcCm = (majorSweepDeg / 360) * circumference;
  const area = pi * r * r;
  const sectorAreaCm2 = (minorSweepDeg / 360) * area;
  const triangleAreaCm2 = 0.5 * r * r * Math.sin(deltaRad);
  const segmentAreaCm2 = Math.max(0, sectorAreaCm2 - triangleAreaCm2);

  // Orthogonal unit vectors at chord midpoint for dynamic 90° bracket
  const midAngleRad = ((minorStartDeg + minorSweepDeg * 0.5) * Math.PI) / 180;
  const apothemUnitVec: Point2D = {
    x: Math.cos(midAngleRad),
    y: Math.sin(midAngleRad),
  };
  const chordDx = pointB.x - pointA.x;
  const chordDy = pointB.y - pointA.y;
  const chordLen = Math.hypot(chordDx, chordDy);
  const chordUnitVec: Point2D =
    chordLen > 1e-5
      ? { x: chordDx / chordLen, y: chordDy / chordLen }
      : { x: -Math.sin(midAngleRad), y: Math.cos(midAngleRad) };

  return {
    center,
    radiusCm: r,
    diameterCm: 2 * r,
    pointA,
    pointB,
    pointRadiusEnd,
    chordMidpoint,
    minorStartDeg,
    minorSweepDeg,
    majorSweepDeg,
    chordCm,
    apothemCm,
    minorArcCm,
    majorArcCm,
    sectorAreaCm2,
    segmentAreaCm2,
    isChordDiameter,
    apothemUnitVec,
    chordUnitVec,
  };
}

/* ============================================================================
 * MODUL 2: PEMBUKTIAN KELILING (pi) & LUAS LINGKARAN (JURING)
 * ============================================================================ */

export interface RollMetricsResult {
  diameterCm: number;
  radiusCm: number;
  circumferenceSelectedCm: number;
  circumferenceTrueCm: number;
  unrolledLengthSelectedCm: number;
  unrolledLengthTrueCm: number;
  wheelAngleRad: number;
  ratioKd: number;
  isMultipleOf7: boolean;
}

export function computeRollMetrics(
  diameterCm: number,
  rollProgress: number,
  piMode: PiMode,
): RollMetricsResult {
  const d = clamp(diameterCm, 4, 28);
  const p = clamp(rollProgress, 0, 1);
  const piSel = getPiNumeric(piMode);
  const cTrue = Math.PI * d;
  const cSel = piSel * d;

  return {
    diameterCm: d,
    radiusCm: d * 0.5,
    circumferenceSelectedCm: cSel,
    circumferenceTrueCm: cTrue,
    unrolledLengthSelectedCm: cSel * p,
    unrolledLengthTrueCm: cTrue * p,
    wheelAngleRad: p * Math.PI * 2,
    ratioKd: cTrue / d,
    isMultipleOf7: d % 7 === 0,
  };
}

export interface PiExperimentRecord {
  id: string;
  diameterCm: number;
  circumferenceCm: number;
  ratioKd: number;
  piMode: PiMode;
  createdAt: number;
}

export interface SectorPieceTransform {
  index: number;
  group: 'top' | 'bottom';
  circleAngleRad: number;
  startAngleRad: number;
  endAngleRad: number;
  // Interpolated center of the wedge vertex (apex at local (0,0), bisector along +X before rotation)
  apexX: number;
  apexY: number;
  rotationRad: number;
}

export interface SectorRearrangementResult {
  radiusCm: number;
  sectorCount: number;
  arrangeProgress: number;
  sectorAngleDeg: number;
  halfAngleRad: number;
  chordStepCm: number;
  arrangedLengthCm: number; // ~ pi * r
  arrangedWidthCm: number; // r
  areaCm2: number;
  curvinessErrorPct: number;
  pieces: SectorPieceTransform[];
}

function smoothstep01(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/**
 * Computes exact interlocking wedge coordinates for both 2D SVG and 3D ExtrudeGeometry.
 * Local wedge convention: apex at (0,0), bisector pointing along +X (angle 0),
 * spanning [-halfAngleRad, +halfAngleRad].
 */
export function computeSectorRearrangement(
  radiusCm: number,
  sectorCount: number,
  arrangeProgress: number,
  piMode: PiMode,
): SectorRearrangementResult {
  const r = clamp(radiusCm, 4, 20);
  const n = Math.max(4, Math.round(sectorCount / 2) * 2);
  const p = clamp(arrangeProgress, 0, 1);
  const pi = getPiNumeric(piMode);

  const halfN = n / 2;
  const fullAngleRad = (Math.PI * 2) / n;
  const halfAngleRad = fullAngleRad * 0.5;
  const chordStepCm = 2 * r * Math.sin(halfAngleRad);
  const stripWidth = (halfN - 0.5) * chordStepCm;
  const xStart = -stripWidth * 0.5;

  // Stage 1 (0..0.35): split top half & bottom half vertically
  // Stage 2 (0.25..1.0): unfold & slide seamlessly into interlocking parallelogram -> rectangle
  const splitEase = smoothstep01(p / 0.35);
  const slideEase = smoothstep01((p - 0.15) / 0.85);

  const pieces: SectorPieceTransform[] = [];
  for (let i = 0; i < n; i++) {
    // Top semicircle [0..pi], bottom semicircle [pi..2pi]
    const circleAngleRad = (i + 0.5) * fullAngleRad;
    const isTop = i < halfN;
    const localIdx = isTop ? i : i - halfN;

    // Intermediate split offset
    const splitY = (isTop ? 1 : -1) * r * 0.36 * splitEase * (1 - slideEase * 0.3);

    // Target rectangle layout centered at (0,0):
    // Top-row pieces have apex at y = +r*0.5 pointing DOWN (-pi/2) -> arc sits along y = -r*0.5!
    // Bottom-row pieces have apex at y = -r*0.5 pointing UP (+pi/2) -> arc sits along y = +r*0.5, shifted +chordStep/2!
    const targetRot = isTop ? -Math.PI * 0.5 : Math.PI * 0.5;
    const targetApexX = isTop
      ? xStart + (halfN - 1 - localIdx) * chordStepCm
      : xStart + (localIdx + 0.5) * chordStepCm;
    const targetApexY = isTop ? r * 0.5 : -r * 0.5;

    // Interpolate shortest angular path from circleAngleRad to targetRot
    let dRot = targetRot - circleAngleRad;
    while (dRot > Math.PI) dRot -= Math.PI * 2;
    while (dRot < -Math.PI) dRot += Math.PI * 2;

    const apexX = 0 + (targetApexX - 0) * slideEase;
    const apexY = splitY + (targetApexY - splitY) * slideEase;
    const rotationRad = circleAngleRad + dRot * slideEase;

    pieces.push({
      index: i,
      group: isTop ? 'top' : 'bottom',
      circleAngleRad,
      startAngleRad: circleAngleRad - halfAngleRad,
      endAngleRad: circleAngleRad + halfAngleRad,
      apexX,
      apexY,
      rotationRad,
    });
  }

  const sagitta = r * (1 - Math.cos(halfAngleRad));
  const curvinessErrorPct = Number(((sagitta / r) * 100).toFixed(2));

  return {
    radiusCm: r,
    sectorCount: n,
    arrangeProgress: p,
    sectorAngleDeg: 360 / n,
    halfAngleRad,
    chordStepCm,
    arrangedLengthCm: pi * r,
    arrangedWidthCm: r,
    areaCm2: pi * r * r,
    curvinessErrorPct,
    pieces,
  };
}

/* ============================================================================
 * MODUL 3: PROPORSI SUDUT PUSAT, BUSUR & JURING
 * ============================================================================ */

export interface ProportionInput {
  radiusCm: number;
  theta1Deg: number;
  theta2Deg: number;
  compareTwoSectors: boolean;
  piMode: PiMode;
}

export interface ProportionResult {
  radiusCm: number;
  theta1Deg: number;
  theta2Deg: number;
  circumferenceCm: number;
  totalAreaCm2: number;
  ratio1: number;
  ratio1Pct: number;
  arc1Cm: number;
  sectorArea1Cm2: number;
  ratio2: number;
  ratio2Pct: number;
  arc2Cm: number;
  sectorArea2Cm2: number;
  angleRatio12: number;
  arcRatio12: number;
  areaRatio12: number;
  formulaSteps: string[];
}

export function computeProportionMetrics(input: ProportionInput): ProportionResult {
  const r = clamp(input.radiusCm, 3, 25);
  const t1 = clamp(input.theta1Deg, 5, 355);
  const t2 = clamp(input.theta2Deg, 5, 355);
  const pi = getPiNumeric(input.piMode);

  const circumferenceCm = 2 * pi * r;
  const totalAreaCm2 = pi * r * r;

  const ratio1 = t1 / 360;
  const arc1Cm = ratio1 * circumferenceCm;
  const sectorArea1Cm2 = ratio1 * totalAreaCm2;

  const ratio2 = t2 / 360;
  const arc2Cm = ratio2 * circumferenceCm;
  const sectorArea2Cm2 = ratio2 * totalAreaCm2;

  const angleRatio12 = t1 / t2;
  const arcRatio12 = arc1Cm / Math.max(1e-9, arc2Cm);
  const areaRatio12 = sectorArea1Cm2 / Math.max(1e-9, sectorArea2Cm2);

  const formulaSteps = [
    `Keliling penuh K = 2 x ${getPiLabel(input.piMode)} x ${formatNumID(r, 1)} = ${formatPiMeasure(2 * r, input.piMode, 'cm', 2)}`,
    `Luas penuh L = ${getPiLabel(input.piMode)} x ${formatNumID(r, 1)}^2 = ${formatPiMeasure(r * r, input.piMode, 'cm²', 2)}`,
    `Pecahan sudut = ${formatNumID(t1, 0)}° / 360° = ${formatNumID(ratio1 * 100, 1)}% (${formatNumID(ratio1, 3)})`,
    `Panjang busur = ${formatNumID(ratio1, 3)} x ${formatPiMeasure(2 * r, input.piMode, 'cm', 2)} = ${formatPiMeasure(ratio1 * 2 * r, input.piMode, 'cm', 2)}`,
    `Luas juring = ${formatNumID(ratio1, 3)} x ${formatPiMeasure(r * r, input.piMode, 'cm²', 2)} = ${formatPiMeasure(ratio1 * r * r, input.piMode, 'cm²', 2)}`,
  ];

  return {
    radiusCm: r,
    theta1Deg: t1,
    theta2Deg: t2,
    circumferenceCm,
    totalAreaCm2,
    ratio1,
    ratio1Pct: ratio1 * 100,
    arc1Cm,
    sectorArea1Cm2,
    ratio2,
    ratio2Pct: ratio2 * 100,
    arc2Cm,
    sectorArea2Cm2,
    angleRatio12,
    arcRatio12,
    areaRatio12,
    formulaSteps,
  };
}

/* ============================================================================
 * MODUL 4: SANDBOX MASALAH NYATA LINGKARAN
 * ============================================================================ */

export interface BicycleInput {
  radiusCm: number;
  turns: number;
  targetDistanceM: number;
  solveMode: 'from_turns' | 'from_distance';
  piMode: PiMode;
}

export interface BicycleResult {
  radiusCm: number;
  diameterCm: number;
  circumferenceCm: number;
  circumferenceM: number;
  effectiveTurns: number;
  effectiveDistanceM: number;
  formulaSteps: string[];
}

export function computeBicycleScenario(input: BicycleInput): BicycleResult {
  const r = clamp(input.radiusCm, 14, 56);
  const pi = getPiNumeric(input.piMode);
  const circumferenceCm = 2 * pi * r;
  const circumferenceM = circumferenceCm / 100;

  let effectiveTurns = clamp(input.turns, 1, 2000);
  let effectiveDistanceM = clamp(input.targetDistanceM, 1, 5000);

  if (input.solveMode === 'from_turns') {
    effectiveDistanceM = effectiveTurns * circumferenceM;
  } else {
    effectiveTurns = effectiveDistanceM / Math.max(1e-6, circumferenceM);
  }

  const formulaSteps = [
    `Keliling roda K = 2 x ${getPiLabel(input.piMode)} x ${formatNumID(r, 1)} cm = ${formatPiMeasure(2 * r, input.piMode, 'cm', 2)} (${formatNumID(circumferenceM, 2)} m)`,
    input.solveMode === 'from_turns'
      ? `Jarak tempuh S = N x K = ${formatNumID(effectiveTurns, 1)} x ${formatNumID(circumferenceM, 2)} m = ${formatNumID(effectiveDistanceM, 2)} m`
      : `Jumlah putaran N = S / K = ${formatNumID(effectiveDistanceM, 2)} m / ${formatNumID(circumferenceM, 2)} m = ${formatNumID(effectiveTurns, 2)} putaran`,
  ];

  return {
    radiusCm: r,
    diameterCm: 2 * r,
    circumferenceCm,
    circumferenceM,
    effectiveTurns,
    effectiveDistanceM,
    formulaSteps,
  };
}

export interface GardenPathInput {
  innerRadiusM: number;
  pathWidthM: number;
  costPerM2: number;
  piMode: PiMode;
}

export interface GardenPathResult {
  innerRadiusM: number;
  outerRadiusM: number;
  pathWidthM: number;
  innerAreaM2: number;
  outerAreaM2: number;
  pathAreaM2: number;
  outerFenceM: number;
  totalCostIDR: number;
  formulaSteps: string[];
}

export function computeGardenPathScenario(input: GardenPathInput): GardenPathResult {
  const r1 = clamp(input.innerRadiusM, 2, 30);
  const w = clamp(input.pathWidthM, 0.5, 10);
  const r2 = r1 + w;
  const pi = getPiNumeric(input.piMode);

  const innerAreaM2 = pi * r1 * r1;
  const outerAreaM2 = pi * r2 * r2;
  const pathAreaM2 = pi * (r2 * r2 - r1 * r1);
  const outerFenceM = 2 * pi * r2;
  const totalCostIDR = Math.round(pathAreaM2 * Math.max(0, input.costPerM2));

  const formulaSteps = [
    `Jari-jari luar r2 = r1 + w = ${formatNumID(r1, 1)} + ${formatNumID(w, 1)} = ${formatNumID(r2, 1)} m`,
    `Luas jalan L = ${getPiLabel(input.piMode)} x (r2² - r1²) = ${getPiLabel(input.piMode)} x (${formatNumID(r2 * r2, 2)} - ${formatNumID(r1 * r1, 2)}) = ${formatPiMeasure(r2 * r2 - r1 * r1, input.piMode, 'm²', 2)}`,
    `Pagar keliling luar K = 2 x ${getPiLabel(input.piMode)} x ${formatNumID(r2, 1)} = ${formatPiMeasure(2 * r2, input.piMode, 'm', 2)}`,
    `Total biaya paving = ${formatNumID(pathAreaM2, 2)} m² x ${formatIDR(input.costPerM2)} = ${formatIDR(totalCostIDR)}`,
  ];

  return {
    innerRadiusM: r1,
    outerRadiusM: r2,
    pathWidthM: w,
    innerAreaM2,
    outerAreaM2,
    pathAreaM2,
    outerFenceM,
    totalCostIDR,
    formulaSteps,
  };
}

export interface PizzaCompareInput {
  diamACm: number;
  diamBCm: number;
  slicesA: number;
  slicesB: number;
  priceA: number;
  priceB: number;
  piMode: PiMode;
}

export interface PizzaCompareResult {
  diamACm: number;
  diamBCm: number;
  radiusACm: number;
  radiusBCm: number;
  totalAreaACm2: number;
  totalAreaBCm2: number;
  sliceAreaACm2: number;
  sliceAreaBCm2: number;
  sliceAngleADeg: number;
  sliceAngleBDeg: number;
  areaRatioBtoA: number;
  diameterRatioBtoA: number;
  pricePerCm2A: number;
  pricePerCm2B: number;
  betterValue: 'A' | 'B' | 'sama';
  formulaSteps: string[];
}

export function computePizzaCompareScenario(input: PizzaCompareInput): PizzaCompareResult {
  const dA = clamp(input.diamACm, 14, 50);
  const dB = clamp(input.diamBCm, 14, 60);
  const rA = dA * 0.5;
  const rB = dB * 0.5;
  const sA = clamp(Math.round(input.slicesA), 2, 16);
  const sB = clamp(Math.round(input.slicesB), 2, 16);
  const pi = getPiNumeric(input.piMode);

  const totalAreaACm2 = pi * rA * rA;
  const totalAreaBCm2 = pi * rB * rB;
  const sliceAreaACm2 = totalAreaACm2 / sA;
  const sliceAreaBCm2 = totalAreaBCm2 / sB;
  const diameterRatioBtoA = dB / dA;
  const areaRatioBtoA = totalAreaBCm2 / Math.max(1e-6, totalAreaACm2);

  const pricePerCm2A = input.priceA / Math.max(1e-6, totalAreaACm2);
  const pricePerCm2B = input.priceB / Math.max(1e-6, totalAreaBCm2);
  const diff = Math.abs(pricePerCm2A - pricePerCm2B);
  const betterValue: 'A' | 'B' | 'sama' =
    diff < 1 ? 'sama' : pricePerCm2B < pricePerCm2A ? 'B' : 'A';

  const formulaSteps = [
    `Pizza A (d=${formatNumID(dA, 0)} cm): L_A = ${getPiLabel(input.piMode)} x ${formatNumID(rA, 1)}² = ${formatPiMeasure(rA * rA, input.piMode, 'cm²', 1)} (${formatNumID(sliceAreaACm2, 1)} cm²/potong)`,
    `Pizza B (d=${formatNumID(dB, 0)} cm): L_B = ${getPiLabel(input.piMode)} x ${formatNumID(rB, 1)}² = ${formatPiMeasure(rB * rB, input.piMode, 'cm²', 1)} (${formatNumID(sliceAreaBCm2, 1)} cm²/potong)`,
    `Rasio diameter = ${formatNumID(diameterRatioBtoA, 2)}x -> Rasio luas = (${formatNumID(diameterRatioBtoA, 2)})² = ${formatNumID(areaRatioBtoA, 2)}x!`,
    `Harga per cm²: Pizza A ${formatIDR(pricePerCm2A)}/cm² vs Pizza B ${formatIDR(pricePerCm2B)}/cm²`,
  ];

  return {
    diamACm: dA,
    diamBCm: dB,
    radiusACm: rA,
    radiusBCm: rB,
    totalAreaACm2,
    totalAreaBCm2,
    sliceAreaACm2,
    sliceAreaBCm2,
    sliceAngleADeg: 360 / sA,
    sliceAngleBDeg: 360 / sB,
    areaRatioBtoA,
    diameterRatioBtoA,
    pricePerCm2A,
    pricePerCm2B,
    betterValue,
    formulaSteps,
  };
}

export interface WiperClockInput {
  subMode: 'wiper' | 'clock';
  outerLengthCm: number; // total arm length R
  unwipedArmCm: number; // inner unwiped stalk r (ignored for clock -> 0)
  sweepAngleDeg: number; // theta
  piMode: PiMode;
}

export interface WiperClockResult {
  subMode: 'wiper' | 'clock';
  outerRadiusCm: number;
  innerRadiusCm: number;
  bladeActiveCm: number;
  sweepAngleDeg: number;
  tipArcCm: number;
  sweptAreaCm2: number;
  formulaSteps: string[];
}

export function computeWiperClockScenario(input: WiperClockInput): WiperClockResult {
  const R = clamp(input.outerLengthCm, 12, 70);
  const rInner = input.subMode === 'wiper' ? clamp(input.unwipedArmCm, 0, R - 4) : 0;
  const theta = clamp(input.sweepAngleDeg, 15, 360);
  const pi = getPiNumeric(input.piMode);

  const frac = theta / 360;
  const tipArcCm = frac * 2 * pi * R;
  const sweptAreaCm2 = frac * pi * (R * R - rInner * rInner);

  const formulaSteps =
    input.subMode === 'wiper'
      ? [
          `Panjang bilah karet efektif = R - r_tangkai = ${formatNumID(R, 0)} - ${formatNumID(rInner, 0)} = ${formatNumID(R - rInner, 0)} cm`,
          `Lintasan busur ujung wiper = (${formatNumID(theta, 0)}°/360°) x 2${getPiLabel(input.piMode)}(${formatNumID(R, 0)}) = ${formatNumID(tipArcCm, 2)} cm`,
          `Luas kaca tersapu = (${formatNumID(theta, 0)}°/360°) x ${getPiLabel(input.piMode)} x (${formatNumID(R, 0)}² - ${formatNumID(rInner, 0)}²) = ${formatNumID(sweptAreaCm2, 1)} cm²`,
        ]
      : [
          `Sudut sapuan jarum jam theta = ${formatNumID(theta, 0)}° (${formatNumID((theta / 360) * 60, 0)} menit)`,
          `Lintasan ujung jarum (busur) = (${formatNumID(theta, 0)}°/360°) x 2${getPiLabel(input.piMode)}(${formatNumID(R, 0)}) = ${formatNumID(tipArcCm, 2)} cm`,
          `Luas juring tersapu = (${formatNumID(theta, 0)}°/360°) x ${getPiLabel(input.piMode)} x ${formatNumID(R, 0)}² = ${formatNumID(sweptAreaCm2, 1)} cm²`,
        ];

  return {
    subMode: input.subMode,
    outerRadiusCm: R,
    innerRadiusCm: rInner,
    bladeActiveCm: R - rInner,
    sweepAngleDeg: theta,
    tipArcCm,
    sweptAreaCm2,
    formulaSteps,
  };
}

export const SPECIAL_ANGLES = [30, 45, 60, 90, 120, 180, 270] as const;

export function snapAngleIfClose(angleDeg: number, thresholdDeg = 3.5): number {
  const norm = normalizeDeg(angleDeg);
  for (const s of SPECIAL_ANGLES) {
    if (Math.abs(norm - s) <= thresholdDeg) return s;
  }
  return Math.round(norm);
}
