/* ============================================================================
 * BaroFluid 3D — analytic physics for pressure in solids, liquids and gases.
 * All functions are pure and work in SI units unless the name says otherwise.
 * ========================================================================== */

export const G = 9.8; // m/s², as used in Indonesian SMP textbooks
export const P_ATM = 101_325; // Pa
export const CMHG_PER_PA = 76 / P_ATM;
export const MMHG_PER_PA = 760 / P_ATM;

export type ModuleId = 'padat' | 'hidro' | 'archimedes' | 'udara' | 'bio';

/* ---------------------------------------------------------------------------
 * Modul 1 — Tekanan zat padat: P = F / A
 * ------------------------------------------------------------------------- */

export type SolidObjectId = 'balok' | 'paku' | 'sepatu';

export interface ContactOption {
  id: string;
  label: string;
  areaCm2: number;
}

export interface SolidObjectSpec {
  id: SolidObjectId;
  name: string;
  massRange: [number, number];
  massDefault: number;
  massStep: number;
  massLabel: string;
  contacts: ContactOption[];
}

/** Block 20 × 10 × 5 cm; nail tips; shoe soles. Areas in cm². */
export const SOLID_OBJECTS: Record<SolidObjectId, SolidObjectSpec> = {
  balok: {
    id: 'balok',
    name: 'Balok Baja 20×10×5 cm',
    massRange: [0.5, 20],
    massDefault: 8,
    massStep: 0.5,
    massLabel: 'Massa Beban (balok + pemberat)',
    contacts: [
      { id: 'tidur', label: 'Tidur (20×10 cm)', areaCm2: 200 },
      { id: 'miring', label: 'Miring (20×5 cm)', areaCm2: 100 },
      { id: 'berdiri', label: 'Berdiri (10×5 cm)', areaCm2: 50 },
    ],
  },
  paku: {
    id: 'paku',
    name: 'Paku Baja 7 cm',
    massRange: [0.2, 10],
    massDefault: 2,
    massStep: 0.1,
    massLabel: 'Beban Pukulan Setara',
    contacts: [
      { id: 'runcing', label: 'Ujung Runcing (1 mm²)', areaCm2: 0.01 },
      { id: 'tumpul', label: 'Ujung Tumpul (25 mm²)', areaCm2: 0.25 },
    ],
  },
  sepatu: {
    id: 'sepatu',
    name: 'Sepatu di Tanah Lunak',
    massRange: [20, 90],
    massDefault: 55,
    massStep: 1,
    massLabel: 'Massa Pemakai',
    contacts: [
      { id: 'hak', label: 'Sepatu Hak Tinggi (≈ 20 cm²)', areaCm2: 20 },
      { id: 'biasa', label: 'Sepatu Kets (≈ 180 cm²)', areaCm2: 180 },
      { id: 'salju', label: 'Sepatu Salju (≈ 1.500 cm²)', areaCm2: 1500 },
    ],
  },
};

export interface SolidPressureResult {
  forceN: number;
  areaM2: number;
  pressurePa: number;
  /** 0 = no visible dent, 1 = fully sunk (log-scaled so every order of magnitude is visible). */
  sinkage: number;
  verdict: string;
}

/** Plasticine yields from ≈ 1 kPa; visible dent grows with log10(P). */
export function solidPressure(massKg: number, areaCm2: number): SolidPressureResult {
  const forceN = massKg * G;
  const areaM2 = areaCm2 / 10_000;
  const pressurePa = forceN / areaM2;
  const sinkage = clamp01((Math.log10(Math.max(1, pressurePa)) - 3) / 4.2);
  let verdict: string;
  if (pressurePa >= 1e6) verdict = 'Tekanan sangat besar: bidang tekan kecil menembus plastisin dengan mudah.';
  else if (pressurePa >= 3e4) verdict = 'Tekanan besar: plastisin melesak dalam.';
  else if (pressurePa >= 5e3) verdict = 'Tekanan sedang: plastisin melesak dangkal.';
  else verdict = 'Tekanan kecil: gaya tersebar pada bidang luas, permukaan hampir tidak melesak.';
  return { forceN, areaM2, pressurePa, sinkage, verdict };
}

/* ---------------------------------------------------------------------------
 * Modul 2 — Hidrostatis, bejana berhubungan, Pascal
 * ------------------------------------------------------------------------- */

export type FluidId = 'air' | 'minyak' | 'airLaut';

export interface FluidSpec {
  id: FluidId;
  name: string;
  density: number; // kg/m³
  color: string;
  opacity: number;
}

export const FLUIDS: Record<FluidId, FluidSpec> = {
  air: { id: 'air', name: 'Air Tawar', density: 1000, color: '#7fc4e8', opacity: 0.42 },
  minyak: { id: 'minyak', name: 'Minyak Goreng', density: 800, color: '#e3b23c', opacity: 0.62 },
  airLaut: { id: 'airLaut', name: 'Air Laut', density: 1025, color: '#3e9fb8', opacity: 0.5 },
};

/** Ph = ρ g h (gauge pressure, Pa). */
export const hydrostatic = (density: number, depthM: number) => density * G * Math.max(0, depthM);

/** Torricelli: v = √(2 g d); landing distance from a hole y metres above the floor: x = 2√(d y). */
export function jetFromHole(depthM: number, holeHeightM: number) {
  const d = Math.max(0, depthM);
  const v = Math.sqrt(2 * G * d);
  const t = Math.sqrt((2 * Math.max(0, holeHeightM)) / G);
  return { speed: v, range: v * t, flightTime: t };
}

/** Tank used in Sub-Lab 2A (metres). */
export const TANK = {
  waterHeight: 0.4,
  standHeight: 0.2,
  holeHeights: [0.3, 0.2, 0.1] as const, // above the tank floor
};

/** U-tube manometer filled with water: height difference for a gauge pressure. */
export const manometerDeltaCm = (gaugePa: number, manometerDensity = 1000) => (gaugePa / (manometerDensity * G)) * 100;

/** U-tube with oil poured on one arm: water rises h_w = (ρ_oil / ρ_water) · h_oil above the interface. */
export function uTubeTwoLiquids(oilColumnCm: number, oilDensity = FLUIDS.minyak.density, waterDensity = 1000) {
  const waterAboveInterfaceCm = (oilDensity / waterDensity) * oilColumnCm;
  return { waterAboveInterfaceCm, levelDifferenceCm: oilColumnCm - waterAboveInterfaceCm };
}

export const CAR_MASS_KG = 1000;

/** Pascal: F1/A1 = F2/A2. Areas in cm², forces in N. */
export function pascal(f1N: number, a1Cm2: number, a2Cm2: number, loadKg = CAR_MASS_KG) {
  const pressurePa = f1N / (a1Cm2 / 10_000);
  const f2N = pressurePa * (a2Cm2 / 10_000);
  const loadN = loadKg * G;
  const requiredF1N = (loadN * a1Cm2) / a2Cm2;
  return {
    pressurePa,
    f2N,
    loadN,
    requiredF1N,
    mechanicalAdvantage: a2Cm2 / a1Cm2,
    canLift: f2N >= loadN,
    /** Large-piston rise per 1 cm push of the small piston (volume conservation). */
    liftPerCmPush: a1Cm2 / a2Cm2,
  };
}

/* ---------------------------------------------------------------------------
 * Modul 3 — Archimedes & teknologi apung
 * ------------------------------------------------------------------------- */

export type MaterialId = 'kayu' | 'es' | 'aluminium' | 'besi';

export interface MaterialSpec {
  id: MaterialId;
  name: string;
  density: number;
  color: string;
}

export const MATERIALS: Record<MaterialId, MaterialSpec> = {
  kayu: { id: 'kayu', name: 'Kayu Pinus', density: 600, color: '#c89a63' },
  es: { id: 'es', name: 'Es Batu', density: 917, color: '#dff3ff' },
  aluminium: { id: 'aluminium', name: 'Aluminium', density: 2700, color: '#c4c9cf' },
  besi: { id: 'besi', name: 'Besi', density: 7874, color: '#5d6168' },
};

export const ARCH_BLOCK_VOLUME_CM3 = 125; // 5 cm cube

export type FloatState = 'terapung' | 'melayang' | 'tenggelam';

/**
 * Block hung from a spring balance and lowered `dip` (0–1 of its height) into the fluid.
 * Floating blocks stop sinking once buoyancy equals weight and the string goes slack.
 */
export function archimedes(material: MaterialId, fluid: FluidId, dip: number) {
  const m = MATERIALS[material];
  const f = FLUIDS[fluid];
  const vM3 = ARCH_BLOCK_VOLUME_CM3 / 1e6;
  const massKg = m.density * vM3;
  const weightAirN = massKg * G;
  const floatFraction = m.density / f.density; // submerged fraction when floating freely
  const state: FloatState = floatFraction < 0.995 ? 'terapung' : floatFraction > 1.005 ? 'tenggelam' : 'melayang';
  const wanted = clamp01(dip);
  const submerged = state === 'terapung' ? Math.min(wanted, floatFraction) : wanted;
  const displacedCm3 = submerged * ARCH_BLOCK_VOLUME_CM3;
  const buoyancyN = f.density * G * (displacedCm3 / 1e6);
  const weightFluidN = Math.max(0, weightAirN - buoyancyN);
  return {
    massKg,
    weightAirN,
    weightFluidN,
    buoyancyN,
    displacedCm3,
    submerged,
    floatFraction,
    state,
    slack: state === 'terapung' && wanted > floatFraction + 1e-6,
  };
}

/** Submarine from the PRD: dry mass 4 500 kg, hull 5 m³, ballast holds 1 000 kg of sea water when full. */
export const SUBMARINE = { dryMassKg: 4500, volumeM3: 5, ballastCapacityKg: 1000 };

export function submarine(ballastPct: number, fluid: FluidId = 'airLaut') {
  const f = FLUIDS[fluid];
  const ballastKg = (clamp01(ballastPct / 100) * SUBMARINE.ballastCapacityKg * f.density) / 1025;
  const massKg = SUBMARINE.dryMassKg + ballastKg;
  const density = massKg / SUBMARINE.volumeM3;
  const weightN = massKg * G;
  const buoyancyMaxN = f.density * G * SUBMARINE.volumeM3;
  const ratio = density / f.density;
  // Trim band ±0.2 % (≈ ±1 % of ballast) counts as neutral buoyancy
  const state: FloatState = ratio < 0.998 ? 'terapung' : ratio > 1.002 ? 'tenggelam' : 'melayang';
  const neutralPct = ((f.density * SUBMARINE.volumeM3 - SUBMARINE.dryMassKg) / SUBMARINE.ballastCapacityKg) * (1025 / f.density) * 100;
  return { ballastKg, massKg, density, weightN, buoyancyMaxN, state, ratio, neutralPct, submergedFraction: Math.min(1, ratio) };
}

/** Same 2 000 kg of steel as a solid block vs shaped into a hollow hull. */
export function steelVsHull(massKg = 2000, hullVolumeM3 = 6, fluid: FluidId = 'air') {
  const rhoSteel = 7850;
  const f = FLUIDS[fluid].density;
  const blockVolume = massKg / rhoSteel;
  const hullDensity = massKg / hullVolumeM3;
  return {
    blockVolume,
    blockDensity: rhoSteel,
    hullDensity,
    blockState: (rhoSteel > f ? 'tenggelam' : 'terapung') as FloatState,
    hullState: (hullDensity > f ? 'tenggelam' : 'terapung') as FloatState,
    hullDraftFraction: Math.min(1, hullDensity / f),
  };
}

/* ---------------------------------------------------------------------------
 * Modul 4 — Boyle & atmosfer
 * ------------------------------------------------------------------------- */

export const BOYLE_V0_ML = 60;
export const BOYLE_RANGE_ML: [number, number] = [15, 120];

/** Isothermal: P·V = P0·V0 with P0 = 1 atm at 60 mL. Returns kPa. */
export const boylePressureKPa = (volumeMl: number) => ((P_ATM / 1000) * BOYLE_V0_ML) / volumeMl;

/** International Standard Atmosphere (troposphere). */
export function atmosphereAt(altitudeM: number) {
  const h = Math.max(0, altitudeM);
  const pressurePa = P_ATM * Math.pow(1 - 2.25577e-5 * h, 5.25588);
  const temperatureC = 15 - 0.0065 * h;
  const densityKgM3 = pressurePa / (287.05 * (temperatureC + 273.15));
  return {
    pressurePa,
    pressureCmHg: pressurePa * CMHG_PER_PA,
    pressureAtm: pressurePa / P_ATM,
    temperatureC,
    densityKgM3,
    /** Water boils where its vapour pressure equals the air pressure (Antoine fit, water 1–100 °C). */
    boilingPointC: 1730.63 / (8.07131 - Math.log10(pressurePa * MMHG_PER_PA)) - 233.426,
    /** Classroom rule of thumb: −1 cmHg per 100 m (only good near sea level). */
    ruleOfThumbCmHg: Math.max(0, 76 - h / 100),
  };
}

/** Hot-air balloon: lift from the density difference between outside and heated inside air. */
export const BALLOON = { volumeM3: 2800, massKg: 650 };
export function hotAirBalloon(insideC: number, altitudeM = 0) {
  const atm = atmosphereAt(altitudeM);
  const rhoOut = atm.densityKgM3;
  const rhoIn = atm.pressurePa / (287.05 * (insideC + 273.15));
  const liftN = (rhoOut - rhoIn) * G * BALLOON.volumeM3;
  const netN = liftN - BALLOON.massKg * G;
  return { rhoOut, rhoIn, liftN, netN, rises: netN > 0 };
}

/** Air bubble released at depth d (sea water) grows as it rises: V ∝ 1 / (P_atm + ρ g d). */
export function bubbleAtDepth(depthM: number, surfaceRadiusMm = 6) {
  const p = P_ATM + hydrostatic(FLUIDS.airLaut.density, depthM);
  const volumeRatio = P_ATM / p; // relative to its size at the surface
  return { pressurePa: p, volumeRatio, radiusMm: surfaceRadiusMm * Math.cbrt(volumeRatio) };
}

export type DayTime = 'siang' | 'malam';
/** Sea–land breeze: the warmer surface has lower air pressure; wind blows from high to low pressure. */
export function seaLandBreeze(time: DayTime) {
  const landC = time === 'siang' ? 34 : 22;
  const seaC = time === 'siang' ? 28 : 26;
  return {
    landC,
    seaC,
    lowOver: (landC > seaC ? 'darat' : 'laut') as 'darat' | 'laut',
    wind: (time === 'siang' ? 'angin laut' : 'angin darat') as 'angin laut' | 'angin darat',
    /** +1: from sea to land (towards −x→+x in the diorama), −1: from land to sea. */
    direction: time === 'siang' ? 1 : -1,
  };
}

/* ---------------------------------------------------------------------------
 * Modul 5 — Bio-fluida
 * ------------------------------------------------------------------------- */

/**
 * Simplified artery model: narrowing raises the pressure the heart must produce and, by continuity,
 * the speed of blood through the narrowed section (v ∝ 1/A).
 */
export function bloodPressure(plaquePct: number, heartRateBpm = 72) {
  const n = clamp01(plaquePct / 100) * 0.85;
  const systolic = 120 * (1 + 0.62 * n * n) + (heartRateBpm - 72) * 0.25;
  const diastolic = 80 * (1 + 0.5 * n * n) + (heartRateBpm - 72) * 0.15;
  const areaRatio = (1 - n) * (1 - n);
  const category =
    systolic >= 140 || diastolic >= 90 ? 'Hipertensi' : systolic >= 130 || diastolic >= 85 ? 'Pra-hipertensi' : 'Normal';
  return {
    systolic,
    diastolic,
    /** Mean arterial pressure. */
    map: diastolic + (systolic - diastolic) / 3,
    lumenFraction: 1 - n,
    speedRatio: 1 / Math.max(0.05, areaRatio),
    category,
  };
}

export type KorotkoffPhase = 'tertutup' | 'turbulen' | 'lancar';
/** Cuff pressure vs blood pressure: decides whether the brachial artery is shut, buzzing or silent. */
export function korotkoff(cuffMmHg: number, systolic: number, diastolic: number): KorotkoffPhase {
  if (cuffMmHg >= systolic) return 'tertutup';
  if (cuffMmHg > diastolic) return 'turbulen';
  return 'lancar';
}

/** Jurin's law for a xylem vessel (water, contact angle ≈ 0). Radius in micrometres. */
export const capillaryRiseM = (radiusUm: number) => (2 * 0.0728) / (1000 * G * (radiusUm * 1e-6));

export interface XylemInput {
  rootPressure: boolean;
  capillary: boolean;
  transpiration: boolean;
  sunlight: number; // 0–1
  humidity: number; // 0–1
}

/** Contributions expressed as the height of water column each mechanism can support (m). */
export function xylemTransport(input: XylemInput, vesselRadiusUm = 20) {
  const rootKPa = input.rootPressure ? 150 : 0;
  const rootM = (rootKPa * 1000) / (1000 * G) * 0.35; // wall friction loses most of it
  const capM = input.capillary ? capillaryRiseM(vesselRadiusUm) : 0;
  const pullMPa = input.transpiration ? -(0.2 + 1.6 * clamp01(input.sunlight) * (1 - 0.7 * clamp01(input.humidity))) : 0;
  const pullM = (-pullMPa * 1e6) / (1000 * G) * 0.5;
  const totalM = rootM + capM + pullM;
  const transpirationRate = input.transpiration ? clamp01(input.sunlight) * (1 - clamp01(input.humidity)) : 0;
  return {
    rootKPa,
    rootM,
    capM,
    pullMPa,
    pullM,
    totalM,
    /** Relative sap speed for the animation (0–1). */
    flow: clamp01((input.rootPressure ? 0.12 : 0) + (input.capillary ? 0.05 : 0) + transpirationRate * 0.85),
    transpirationRate,
  };
}

/* ---------------------------------------------------------------------------
 * Helpers
 * ------------------------------------------------------------------------- */

export function clamp01(v: number) {
  return Math.min(1, Math.max(0, v));
}

/** Indonesian number format with a fixed number of decimals. */
export function fmt(v: number, digits = 0) {
  return v.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** Pascal value with a sensible unit (Pa, kPa, MPa). */
export function fmtPa(pa: number) {
  if (Math.abs(pa) >= 1e6) return `${fmt(pa / 1e6, 2)} MPa`;
  if (Math.abs(pa) >= 1e4) return `${fmt(pa / 1000, 1)} kPa`;
  return `${fmt(pa, 0)} Pa`;
}
