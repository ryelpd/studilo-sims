/**
 * Pure TypeScript 3D solid geometry, Euler invariant, scale factor (k, k^2, k^3),
 * and real-world problem math engine for RuangLab 3D.
 * Zero React or Three.js dependencies.
 */

export type PiMode = '22/7' | '3.14' | 'pi';
export type SolidType = 'kubus' | 'balok' | 'prisma' | 'limas' | 'tabung' | 'kerucut' | 'bola';
export type BaseSides = 3 | 4 | 5 | 6;
export type ModuleId = 'anatomi' | 'jaring' | 'volume' | 'skala';
export type VolumeSubLab = '3a' | '3b' | '3c';
export type ScaleSubLab = '4a' | '4b';
export type RealWorldScenarioId = 'kemasan' | 'tenda' | 'tandon' | 'eskrim' | 'bola_tabung';

export interface SolidDims {
  s: number; // cube side (cm)
  p: number; // block length (cm)
  l: number; // block width (cm)
  t: number; // height for block / prism / pyramid / cylinder / cone (cm)
  a: number; // regular polygon base side for prism / pyramid (cm)
  r: number; // radius for cylinder / cone / sphere (cm)
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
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
 * Formats a measurement whose exact value is coeffOfPi * pi.
 * In 'pi' mode, prints symbolic form like "36π cm²" or "288π cm³".
 */
export function formatPiMeasure(coeffOfPi: number, mode: PiMode, unit: string, maxDecimals = 2): string {
  if (mode === 'pi') {
    return `${formatNumID(coeffOfPi, maxDecimals)}π ${unit}`.trim();
  }
  return `${formatNumID(coeffOfPi * getPiNumeric(mode), maxDecimals)} ${unit}`.trim();
}

export function formatIDR(amount: number): string {
  return 'Rp' + new Intl.NumberFormat('id-ID').format(Math.round(amount));
}

/* ============================================================================
 * REGULAR POLYGON HELPERS (Prisma & Limas Alas Segi-n)
 * ========================================================================== */

export function polyArea(n: number, a: number): number {
  return (n * a * a) / (4 * Math.tan(Math.PI / n));
}

export function polyApothem(n: number, a: number): number {
  return a / (2 * Math.tan(Math.PI / n));
}

export function polyCircumR(n: number, a: number): number {
  return a / (2 * Math.sin(Math.PI / n));
}

export function polyPerimeter(n: number, a: number): number {
  return n * a;
}

/** Distance between vertex 0 and vertex 2 on a regular n-gon (n >= 4). */
export function polyBaseDiagonal(n: number, a: number): number {
  if (n < 4) return 0;
  const R = polyCircumR(n, a);
  return 2 * R * Math.sin((2 * Math.PI) / n);
}

/* ============================================================================
 * CORE SOLID METRICS (Anatomi, Euler, Luas Permukaan, Volume, Garis Istimewa)
 * ========================================================================== */

export interface ElementCounts {
  sisi: number;
  rusukLurus: number;
  rusukLengkung: number;
  rusukTotal: number;
  titikSudut: number;
  eulerApplies: boolean;
  eulerValue: number | null; // S + T - R (always 2 for polyhedra)
}

export interface SpecialLinesData {
  faceDiag?: number;
  spaceDiag?: number;
  baseDiag?: number;
  lateralFaceDiag?: number;
  height?: number;
  slantFaceHeight?: number; // apotema sisi tegak limas (ts)
  lateralEdge?: number; // rusuk tegak limas
  slant?: number; // garis pelukis kerucut (s)
  radius?: number;
  diameter?: number;
}

export interface FaceBreakdownItem {
  label: string;
  count: number;
  areaEach: number;
  totalArea: number;
  formula: string;
}

export interface SolidMetrics {
  solid: SolidType;
  title: string;
  counts: ElementCounts;
  baseArea: number;
  basePerimeter: number;
  lateralArea: number;
  surfaceArea: number;
  surfaceAreaPiCoeff: number | null; // exact multiple of pi if curved
  volume: number;
  volumePiCoeff: number | null;
  special: SpecialLinesData;
  faceBreakdown: FaceBreakdownItem[];
  surfaceFormulaSummary: string;
  volumeFormulaSummary: string;
  formulaSteps: string[];
}

export const SOLID_LABELS: Record<SolidType, string> = {
  kubus: 'Kubus',
  balok: 'Balok',
  prisma: 'Prisma',
  limas: 'Limas',
  tabung: 'Tabung',
  kerucut: 'Kerucut',
  bola: 'Bola',
};

export const BASE_SIDE_NAMES: Record<BaseSides, string> = {
  3: 'Segitiga',
  4: 'Segiempat',
  5: 'Segilima',
  6: 'Segienam',
};

export function computeSolidMetrics(
  solid: SolidType,
  dims: SolidDims,
  n: BaseSides,
  piMode: PiMode,
): SolidMetrics {
  const pi = getPiNumeric(piMode);
  const piSym = getPiLabel(piMode);

  if (solid === 'kubus') {
    const s = Math.max(0.5, dims.s);
    const faceArea = s * s;
    const basePerimeter = 4 * s;
    const surfaceArea = 6 * faceArea;
    const volume = s * s * s;
    const faceDiag = s * Math.SQRT2;
    const spaceDiag = s * Math.sqrt(3);

    return {
      solid,
      title: 'Kubus',
      counts: {
        sisi: 6,
        rusukLurus: 12,
        rusukLengkung: 0,
        rusukTotal: 12,
        titikSudut: 8,
        eulerApplies: true,
        eulerValue: 6 + 8 - 12,
      },
      baseArea: faceArea,
      basePerimeter,
      lateralArea: 4 * faceArea,
      surfaceArea,
      surfaceAreaPiCoeff: null,
      volume,
      volumePiCoeff: null,
      special: {
        faceDiag,
        spaceDiag,
        height: s,
      },
      faceBreakdown: [
        {
          label: 'Persegi (6 sisi kongruen)',
          count: 6,
          areaEach: faceArea,
          totalArea: surfaceArea,
          formula: `s x s = ${formatNumID(s, 1)} x ${formatNumID(s, 1)}`,
        },
      ],
      surfaceFormulaSummary: 'L = 6 x s^2',
      volumeFormulaSummary: 'V = s^3',
      formulaSteps: [
        `Luas 1 sisi = ${formatNumID(s, 1)}^2 = ${formatNumID(faceArea, 2)} cm^2`,
        `Luas permukaan L = 6 x ${formatNumID(faceArea, 2)} = ${formatNumID(surfaceArea, 2)} cm^2`,
        `Volume V = ${formatNumID(s, 1)}^3 = ${formatNumID(volume, 2)} cm^3`,
        `Diagonal bidang = ${formatNumID(s, 1)}√2 ≈ ${formatNumID(faceDiag, 2)} cm | Diagonal ruang = ${formatNumID(s, 1)}√3 ≈ ${formatNumID(spaceDiag, 2)} cm`,
      ],
    };
  }

  if (solid === 'balok') {
    const p = Math.max(0.5, dims.p);
    const l = Math.max(0.5, dims.l);
    const t = Math.max(0.5, dims.t);
    const pl = p * l;
    const pt = p * t;
    const lt = l * t;
    const surfaceArea = 2 * (pl + pt + lt);
    const volume = p * l * t;
    const faceDiag = Math.hypot(p, l);
    const spaceDiag = Math.sqrt(p * p + l * l + t * t);

    return {
      solid,
      title: 'Balok',
      counts: {
        sisi: 6,
        rusukLurus: 12,
        rusukLengkung: 0,
        rusukTotal: 12,
        titikSudut: 8,
        eulerApplies: true,
        eulerValue: 6 + 8 - 12,
      },
      baseArea: pl,
      basePerimeter: 2 * (p + l),
      lateralArea: 2 * (pt + lt),
      surfaceArea,
      surfaceAreaPiCoeff: null,
      volume,
      volumePiCoeff: null,
      special: {
        faceDiag,
        spaceDiag,
        height: t,
      },
      faceBreakdown: [
        { label: 'Alas & Tutup (p x l)', count: 2, areaEach: pl, totalArea: 2 * pl, formula: `${formatNumID(p, 1)} x ${formatNumID(l, 1)}` },
        { label: 'Depan & Belakang (p x t)', count: 2, areaEach: pt, totalArea: 2 * pt, formula: `${formatNumID(p, 1)} x ${formatNumID(t, 1)}` },
        { label: 'Kiri & Kanan (l x t)', count: 2, areaEach: lt, totalArea: 2 * lt, formula: `${formatNumID(l, 1)} x ${formatNumID(t, 1)}` },
      ],
      surfaceFormulaSummary: 'L = 2(p.l + p.t + l.t)',
      volumeFormulaSummary: 'V = p x l x t',
      formulaSteps: [
        `L = 2 x (${formatNumID(pl, 1)} + ${formatNumID(pt, 1)} + ${formatNumID(lt, 1)}) = ${formatNumID(surfaceArea, 2)} cm^2`,
        `V = ${formatNumID(p, 1)} x ${formatNumID(l, 1)} x ${formatNumID(t, 1)} = ${formatNumID(volume, 2)} cm^3`,
        `Diagonal alas = √(${formatNumID(p, 1)}^2 + ${formatNumID(l, 1)}^2) ≈ ${formatNumID(faceDiag, 2)} cm | Diagonal ruang ≈ ${formatNumID(spaceDiag, 2)} cm`,
      ],
    };
  }

  if (solid === 'prisma') {
    const a = Math.max(0.5, dims.a);
    const t = Math.max(0.5, dims.t);
    const baseArea = polyArea(n, a);
    const basePerimeter = polyPerimeter(n, a);
    const latEach = a * t;
    const lateralArea = basePerimeter * t;
    const surfaceArea = 2 * baseArea + lateralArea;
    const volume = baseArea * t;
    const sisi = n + 2;
    const rusuk = 3 * n;
    const titik = 2 * n;

    return {
      solid,
      title: `Prisma ${BASE_SIDE_NAMES[n]}`,
      counts: {
        sisi,
        rusukLurus: rusuk,
        rusukLengkung: 0,
        rusukTotal: rusuk,
        titikSudut: titik,
        eulerApplies: true,
        eulerValue: sisi + titik - rusuk,
      },
      baseArea,
      basePerimeter,
      lateralArea,
      surfaceArea,
      surfaceAreaPiCoeff: null,
      volume,
      volumePiCoeff: null,
      special: {
        height: t,
        baseDiag: polyBaseDiagonal(n, a),
        lateralFaceDiag: Math.hypot(a, t),
      },
      faceBreakdown: [
        {
          label: `Alas & Tutup (${BASE_SIDE_NAMES[n]})`,
          count: 2,
          areaEach: baseArea,
          totalArea: 2 * baseArea,
          formula: `${formatNumID(baseArea, 2)} cm^2`,
        },
        {
          label: `Sisi Tegak Persegi Panjang (a x t)`,
          count: n,
          areaEach: latEach,
          totalArea: lateralArea,
          formula: `${formatNumID(a, 1)} x ${formatNumID(t, 1)}`,
        },
      ],
      surfaceFormulaSummary: 'L = 2.L_alas + K_alas.t',
      volumeFormulaSummary: 'V = L_alas x t',
      formulaSteps: [
        `Luas alas (${BASE_SIDE_NAMES[n]} beraturan, a=${formatNumID(a, 1)}) = ${formatNumID(baseArea, 2)} cm^2`,
        `Keliling alas = ${n} x ${formatNumID(a, 1)} = ${formatNumID(basePerimeter, 1)} cm`,
        `Luas permukaan L = 2(${formatNumID(baseArea, 2)}) + (${formatNumID(basePerimeter, 1)} x ${formatNumID(t, 1)}) = ${formatNumID(surfaceArea, 2)} cm^2`,
        `Volume V = ${formatNumID(baseArea, 2)} x ${formatNumID(t, 1)} = ${formatNumID(volume, 2)} cm^3`,
      ],
    };
  }

  if (solid === 'limas') {
    const a = Math.max(0.5, dims.a);
    const t = Math.max(0.5, dims.t);
    const baseArea = polyArea(n, a);
    const basePerimeter = polyPerimeter(n, a);
    const apothem = polyApothem(n, a);
    const circR = polyCircumR(n, a);
    const slantFaceHeight = Math.hypot(t, apothem); // ts = sqrt(t^2 + apothem^2)
    const lateralEdge = Math.hypot(t, circR);
    const triEach = 0.5 * a * slantFaceHeight;
    const lateralArea = n * triEach;
    const surfaceArea = baseArea + lateralArea;
    const volume = (1 / 3) * baseArea * t;
    const sisi = n + 1;
    const rusuk = 2 * n;
    const titik = n + 1;

    return {
      solid,
      title: `Limas ${BASE_SIDE_NAMES[n]}`,
      counts: {
        sisi,
        rusukLurus: rusuk,
        rusukLengkung: 0,
        rusukTotal: rusuk,
        titikSudut: titik,
        eulerApplies: true,
        eulerValue: sisi + titik - rusuk,
      },
      baseArea,
      basePerimeter,
      lateralArea,
      surfaceArea,
      surfaceAreaPiCoeff: null,
      volume,
      volumePiCoeff: null,
      special: {
        height: t,
        slantFaceHeight,
        lateralEdge,
        baseDiag: polyBaseDiagonal(n, a),
      },
      faceBreakdown: [
        {
          label: `Alas (${BASE_SIDE_NAMES[n]})`,
          count: 1,
          areaEach: baseArea,
          totalArea: baseArea,
          formula: `${formatNumID(baseArea, 2)} cm^2`,
        },
        {
          label: `Sisi Tegak Segitiga (1/2 x a x ts)`,
          count: n,
          areaEach: triEach,
          totalArea: lateralArea,
          formula: `0,5 x ${formatNumID(a, 1)} x ${formatNumID(slantFaceHeight, 2)}`,
        },
      ],
      surfaceFormulaSummary: 'L = L_alas + n(1/2.a.ts)',
      volumeFormulaSummary: 'V = 1/3 x L_alas x t',
      formulaSteps: [
        `Apotema alas = ${formatNumID(apothem, 2)} cm -> Tinggi sisi tegak ts = √(${formatNumID(t, 1)}^2 + ${formatNumID(apothem, 2)}^2) = ${formatNumID(slantFaceHeight, 2)} cm`,
        `Luas permukaan L = ${formatNumID(baseArea, 2)} + ${n}(${formatNumID(triEach, 2)}) = ${formatNumID(surfaceArea, 2)} cm^2`,
        `Volume V = 1/3 x ${formatNumID(baseArea, 2)} x ${formatNumID(t, 1)} = ${formatNumID(volume, 2)} cm^3`,
      ],
    };
  }

  if (solid === 'tabung') {
    const r = Math.max(0.5, dims.r);
    const t = Math.max(0.5, dims.t);
    const baseCoeff = r * r;
    const latCoeff = 2 * r * t;
    const surfCoeff = 2 * r * (r + t);
    const volCoeff = r * r * t;
    const baseArea = pi * baseCoeff;
    const lateralArea = pi * latCoeff;
    const surfaceArea = pi * surfCoeff;
    const volume = pi * volCoeff;

    return {
      solid,
      title: 'Tabung',
      counts: {
        sisi: 3,
        rusukLurus: 0,
        rusukLengkung: 2,
        rusukTotal: 2,
        titikSudut: 0,
        eulerApplies: false,
        eulerValue: null,
      },
      baseArea,
      basePerimeter: 2 * pi * r,
      lateralArea,
      surfaceArea,
      surfaceAreaPiCoeff: surfCoeff,
      volume,
      volumePiCoeff: volCoeff,
      special: {
        radius: r,
        diameter: 2 * r,
        height: t,
      },
      faceBreakdown: [
        {
          label: 'Alas & Tutup Lingkaran (pi.r^2)',
          count: 2,
          areaEach: baseArea,
          totalArea: 2 * baseArea,
          formula: `${piSym} x ${formatNumID(r, 1)}^2`,
        },
        {
          label: 'Selimut Persegi Panjang (2.pi.r x t)',
          count: 1,
          areaEach: lateralArea,
          totalArea: lateralArea,
          formula: `2.${piSym}.${formatNumID(r, 1)} x ${formatNumID(t, 1)}`,
        },
      ],
      surfaceFormulaSummary: 'L = 2.pi.r(r + t)',
      volumeFormulaSummary: 'V = pi.r^2.t',
      formulaSteps: [
        `Luas permukaan L = 2 x ${piSym} x ${formatNumID(r, 1)} x (${formatNumID(r, 1)} + ${formatNumID(t, 1)}) = ${formatPiMeasure(surfCoeff, piMode, 'cm^2', 2)}`,
        `Volume V = ${piSym} x ${formatNumID(r, 1)}^2 x ${formatNumID(t, 1)} = ${formatPiMeasure(volCoeff, piMode, 'cm^3', 2)}`,
      ],
    };
  }

  if (solid === 'kerucut') {
    const r = Math.max(0.5, dims.r);
    const t = Math.max(0.5, dims.t);
    const s = Math.hypot(r, t);
    const baseCoeff = r * r;
    const latCoeff = r * s;
    const surfCoeff = r * (r + s);
    const volCoeff = (1 / 3) * r * r * t;

    const baseArea = pi * baseCoeff;
    const lateralArea = pi * latCoeff;
    const surfaceArea = pi * surfCoeff;
    const volume = pi * volCoeff;

    return {
      solid,
      title: 'Kerucut',
      counts: {
        sisi: 2,
        rusukLurus: 0,
        rusukLengkung: 1,
        rusukTotal: 1,
        titikSudut: 1,
        eulerApplies: false,
        eulerValue: null,
      },
      baseArea,
      basePerimeter: 2 * pi * r,
      lateralArea,
      surfaceArea,
      surfaceAreaPiCoeff: surfCoeff,
      volume,
      volumePiCoeff: volCoeff,
      special: {
        radius: r,
        diameter: 2 * r,
        height: t,
        slant: s,
      },
      faceBreakdown: [
        {
          label: 'Alas Lingkaran (pi.r^2)',
          count: 1,
          areaEach: baseArea,
          totalArea: baseArea,
          formula: `${piSym} x ${formatNumID(r, 1)}^2`,
        },
        {
          label: 'Selimut Juring (pi.r.s)',
          count: 1,
          areaEach: lateralArea,
          totalArea: lateralArea,
          formula: `${piSym} x ${formatNumID(r, 1)} x ${formatNumID(s, 2)}`,
        },
      ],
      surfaceFormulaSummary: 'L = pi.r(r + s)',
      volumeFormulaSummary: 'V = 1/3.pi.r^2.t',
      formulaSteps: [
        `Garis pelukis s = √(${formatNumID(r, 1)}^2 + ${formatNumID(t, 1)}^2) = ${formatNumID(s, 2)} cm`,
        `Luas permukaan L = ${piSym} x ${formatNumID(r, 1)} x (${formatNumID(r, 1)} + ${formatNumID(s, 2)}) = ${formatPiMeasure(surfCoeff, piMode, 'cm^2', 2)}`,
        `Volume V = 1/3 x ${piSym} x ${formatNumID(r, 1)}^2 x ${formatNumID(t, 1)} = ${formatPiMeasure(volCoeff, piMode, 'cm^3', 2)}`,
      ],
    };
  }

  // BOLA
  const r = Math.max(0.5, dims.r);
  const surfCoeff = 4 * r * r;
  const volCoeff = (4 / 3) * r * r * r;
  const surfaceArea = pi * surfCoeff;
  const volume = pi * volCoeff;

  return {
    solid: 'bola',
    title: 'Bola',
    counts: {
      sisi: 1,
      rusukLurus: 0,
      rusukLengkung: 0,
      rusukTotal: 0,
      titikSudut: 0,
      eulerApplies: false,
      eulerValue: null,
    },
    baseArea: pi * r * r, // great circle area
    basePerimeter: 2 * pi * r,
    lateralArea: surfaceArea,
    surfaceArea,
    surfaceAreaPiCoeff: surfCoeff,
    volume,
    volumePiCoeff: volCoeff,
    special: {
      radius: r,
      diameter: 2 * r,
    },
    faceBreakdown: [
      {
        label: 'Kulit Bola (= 4 Lingkaran Besar)',
        count: 4,
        areaEach: pi * r * r,
        totalArea: surfaceArea,
        formula: `4 x ${piSym} x ${formatNumID(r, 1)}^2`,
      },
    ],
    surfaceFormulaSummary: 'L = 4.pi.r^2',
    volumeFormulaSummary: 'V = 4/3.pi.r^3',
    formulaSteps: [
      `Luas kulit bola = 4 x ${piSym} x ${formatNumID(r, 1)}^2 = ${formatPiMeasure(surfCoeff, piMode, 'cm^2', 2)}`,
      `Volume bola = 4/3 x ${piSym} x ${formatNumID(r, 1)}^3 = ${formatPiMeasure(volCoeff, piMode, 'cm^3', 2)}`,
    ],
  };
}

/* ============================================================================
 * MODUL 3: ARCHIMEDES HEMISPHERE FILL HEIGHT BISECTION
 * ========================================================================== */

/**
 * Given hemisphere radius r and liquid volume V in [0, (2/3)*pi*r^3],
 * solves spherical cap volume V(h) = pi * h^2 * (3r - h) / 3 = V for fill height h in [0, r].
 */
export function hemisphereFillHeight(r: number, volume: number): number {
  const maxV = (2 / 3) * Math.PI * r * r * r;
  if (volume <= 0) return 0;
  if (volume >= maxV) return r;

  let lo = 0;
  let hi = r;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) * 0.5;
    const capV = (Math.PI * mid * mid * (3 * r - mid)) / 3;
    if (capV < volume) lo = mid;
    else hi = mid;
  }
  return (lo + hi) * 0.5;
}

export function pourFraction(count: number): number {
  return clamp(count, 0, 3) / 3;
}

/* ============================================================================
 * MODUL 4A: SCALE FACTOR ENGINE (k, k^2, k^3)
 * ========================================================================== */

export function scaleDims(dims: SolidDims, k: number): SolidDims {
  return {
    s: Number((dims.s * k).toFixed(4)),
    p: Number((dims.p * k).toFixed(4)),
    l: Number((dims.l * k).toFixed(4)),
    t: Number((dims.t * k).toFixed(4)),
    a: Number((dims.a * k).toFixed(4)),
    r: Number((dims.r * k).toFixed(4)),
  };
}

export interface ScaleComparisonResult {
  k: number;
  original: SolidMetrics;
  scaled: SolidMetrics;
  multipliers: {
    linear: number;
    areaK2: number;
    volumeK3: number;
  };
}

export interface ScaleExperimentRecord {
  id: string;
  solidLabel: string;
  k: number;
  areaRatio: number;
  volumeRatio: number;
  origArea: number;
  scaledArea: number;
  origVol: number;
  scaledVol: number;
}

export function computeScaleComparison(
  solid: SolidType,
  dims: SolidDims,
  n: BaseSides,
  k: number,
  piMode: PiMode,
): ScaleComparisonResult {
  const safeK = clamp(k, 0.25, 4);
  const original = computeSolidMetrics(solid, dims, n, piMode);
  const scaled = computeSolidMetrics(solid, scaleDims(dims, safeK), n, piMode);

  return {
    k: safeK,
    original,
    scaled,
    multipliers: {
      linear: safeK,
      areaK2: Number((safeK * safeK).toFixed(4)),
      volumeK3: Number((safeK * safeK * safeK).toFixed(4)),
    },
  };
}

/* ============================================================================
 * MODUL 4B: 5 REAL-WORLD SCENARIOS
 * ========================================================================== */

export interface PackagingInput {
  shape: 'balok' | 'kubus' | 'prisma3';
  p: number; // cm (or triangle base a if prisma3)
  l: number; // cm (width for balok)
  t: number; // cm (height/length)
  lidless: boolean;
  costPerCm2: number;
}

export interface PackagingResult {
  cartonAreaCm2: number;
  volumeCm3: number;
  volumeMl: number;
  totalCostIDR: number;
  formulaSteps: string[];
}

export function computePackaging(input: PackagingInput): PackagingResult {
  const p = clamp(input.p, 2, 100);
  const l = clamp(input.l, 2, 100);
  const t = clamp(input.t, 2, 100);

  let cartonAreaCm2 = 0;
  let volumeCm3 = 0;
  let topArea = 0;
  const steps: string[] = [];

  if (input.shape === 'kubus') {
    topArea = p * p;
    cartonAreaCm2 = (input.lidless ? 5 : 6) * topArea;
    volumeCm3 = p * p * p;
    steps.push(`Kotak kubus s=${formatNumID(p, 1)} cm (${input.lidless ? '5 sisi tanpa tutup' : '6 sisi penuh'})`);
    steps.push(`Luas karton = ${input.lidless ? 5 : 6} x ${formatNumID(topArea, 1)} = ${formatNumID(cartonAreaCm2, 1)} cm^2`);
  } else if (input.shape === 'balok') {
    topArea = p * l;
    const full = 2 * (p * l + p * t + l * t);
    cartonAreaCm2 = input.lidless ? full - topArea : full;
    volumeCm3 = p * l * t;
    steps.push(
      input.lidless
        ? `Luas tanpa tutup = p × l + 2(p × t + l × t) = ${formatNumID(cartonAreaCm2, 1)} cm^2`
        : `Luas penuh = 2(p × l + p × t + l × t) = ${formatNumID(cartonAreaCm2, 1)} cm^2`,
    );
  } else {
    const baseA = polyArea(3, p);
    const full = 2 * baseA + 3 * p * t;
    cartonAreaCm2 = input.lidless ? full - p * t : full;
    volumeCm3 = baseA * t;
    steps.push(`Prisma segitiga beraturan a=${formatNumID(p, 1)} cm, panjang t=${formatNumID(t, 1)} cm`);
    steps.push(`Luas bahan karton = ${formatNumID(cartonAreaCm2, 1)} cm^2`);
  }

  const totalCostIDR = Math.round(cartonAreaCm2 * Math.max(0, input.costPerCm2));
  steps.push(`Kapasitas isi V = ${formatNumID(volumeCm3, 1)} cm^3 (${formatNumID(volumeCm3, 1)} mL)`);
  steps.push(`Biaya bahan = ${formatNumID(cartonAreaCm2, 1)} x ${formatIDR(input.costPerCm2)} = ${formatIDR(totalCostIDR)}`);

  return {
    cartonAreaCm2,
    volumeCm3,
    volumeMl: volumeCm3,
    totalCostIDR,
    formulaSteps: steps,
  };
}

export interface TentRoofInput {
  mode: 'tenda' | 'atap';
  b: number; // tenda triangle base width (cm)
  h: number; // tenda triangle height (cm)
  p: number; // tenda length (cm)
  s: number; // atap square base side (cm)
  t: number; // atap pyramid height (cm)
}

export interface TentRoofResult {
  slantCm: number;
  fabricAreaM2: number;
  fabricAreaCm2: number;
  volumeM3: number;
  formulaSteps: string[];
}

export function computeTentRoof(input: TentRoofInput): TentRoofResult {
  if (input.mode === 'tenda') {
    const b = clamp(input.b, 50, 600);
    const h = clamp(input.h, 50, 400);
    const p = clamp(input.p, 100, 800);
    const miring = Math.hypot(b * 0.5, h);
    const fabricAreaCm2 = 2 * miring * p + 2 * (0.5 * b * h); // 2 sloped roofs + 2 triangular ends (tanpa alas)
    const fabricAreaM2 = fabricAreaCm2 / 10000;
    const volumeM3 = (0.5 * b * h * p) / 1_000_000;

    return {
      slantCm: miring,
      fabricAreaCm2,
      fabricAreaM2,
      volumeM3,
      formulaSteps: [
        `Sisi miring tenda = √((${formatNumID(b / 2, 0)})^2 + ${formatNumID(h, 0)}^2) = ${formatNumID(miring, 1)} cm`,
        `Luas terpal (tanpa alas) = 2(${formatNumID(miring, 1)} x ${formatNumID(p, 0)}) + b × h = ${formatNumID(fabricAreaM2, 2)} m^2`,
        `Volume ruang tenda = ${formatNumID(volumeM3, 2)} m^3`,
      ],
    };
  }

  // Atap limas segiempat
  const s = clamp(input.s, 100, 1200);
  const t = clamp(input.t, 50, 800);
  const ts = Math.hypot(t, s * 0.5);
  const fabricAreaCm2 = 4 * (0.5 * s * ts); // 4 genteng triangles without floor
  const fabricAreaM2 = fabricAreaCm2 / 10000;
  const volumeM3 = ((1 / 3) * s * s * t) / 1_000_000;

  return {
    slantCm: ts,
    fabricAreaCm2,
    fabricAreaM2,
    volumeM3,
    formulaSteps: [
      `Tinggi sisi tegak atap ts = √(${formatNumID(t, 0)}^2 + ${formatNumID(s / 2, 0)}^2) = ${formatNumID(ts, 1)} cm`,
      `Luas genteng (4 segitiga) = 4 x 1/2 x ${formatNumID(s, 0)} x ${formatNumID(ts, 1)} = ${formatNumID(fabricAreaM2, 2)} m^2`,
      `Volume ruang loteng V = ${formatNumID(volumeM3, 2)} m^3`,
    ],
  };
}

export interface TankInput {
  mode: 'tandon' | 'kaleng';
  r: number; // cm
  t: number; // cylinder height (cm)
  dome: boolean; // add hemisphere top
  fillPct: number; // 0..100
  piMode: PiMode;
}

export interface TankResult {
  totalVolumeCm3: number;
  totalLiters: number;
  waterHeightCm: number;
  waterLiters: number;
  paintAreaCm2: number;
  paintAreaM2: number;
  formulaSteps: string[];
}

export function computeTank(input: TankInput): TankResult {
  const r = clamp(input.r, 1, 200);
  const t = clamp(input.t, 2, 400);
  const pct = clamp(input.fillPct, 0, 100) / 100;
  const pi = getPiNumeric(input.piMode);
  const piSym = getPiLabel(input.piMode);

  const cylV = pi * r * r * t;
  const domeV = input.dome ? (2 / 3) * pi * r * r * r : 0;
  const totalVolumeCm3 = cylV + domeV;
  const totalLiters = totalVolumeCm3 / 1000;
  const waterHeightCm = t * pct;
  const waterLiters = (pi * r * r * waterHeightCm) / 1000;

  // Paint area = selimut + tutup (or dome 2*pi*r^2)
  const lateral = 2 * pi * r * t;
  const cap = input.dome ? 2 * pi * r * r : pi * r * r;
  const paintAreaCm2 = lateral + cap;
  const paintAreaM2 = paintAreaCm2 / 10000;

  const formulaSteps = [
    `Kapasitas tabung = ${piSym} x ${formatNumID(r, 1)}^2 x ${formatNumID(t, 1)} = ${formatNumID(cylV / 1000, 2)} liter`,
    ...(input.dome
      ? [`Tambah kubah setengah bola = 2/3 x ${piSym} x ${formatNumID(r, 1)}^3 = ${formatNumID(domeV / 1000, 2)} liter`]
      : []),
    `Air terisi (${Math.round(pct * 100)}%, h=${formatNumID(waterHeightCm, 1)} cm) = ${formatNumID(waterLiters, 2)} liter`,
    `Luas cat luar = ${formatNumID(paintAreaCm2, 1)} cm^2 (${formatNumID(paintAreaM2, 2)} m^2)`,
  ];

  return {
    totalVolumeCm3,
    totalLiters,
    waterHeightCm,
    waterLiters,
    paintAreaCm2,
    paintAreaM2,
    formulaSteps,
  };
}

export interface ConeTreatInput {
  mode: 'topi' | 'eskrim';
  r: number; // cm
  t: number; // cm
  piMode: PiMode;
}

export interface ConeTreatResult {
  slantCm: number;
  selimutAreaCm2: number;
  coneVolumeCm3: number;
  scoopVolumeCm3: number;
  totalVolumeCm3: number;
  formulaSteps: string[];
}

export function computeConeTreat(input: ConeTreatInput): ConeTreatResult {
  const r = clamp(input.r, 1, 40);
  const t = clamp(input.t, 2, 60);
  const pi = getPiNumeric(input.piMode);
  const piSym = getPiLabel(input.piMode);

  const s = Math.hypot(r, t);
  const selimutAreaCm2 = pi * r * s;
  const coneVolumeCm3 = (1 / 3) * pi * r * r * t;
  const scoopVolumeCm3 = input.mode === 'eskrim' ? (2 / 3) * pi * r * r * r : 0;
  const totalVolumeCm3 = coneVolumeCm3 + scoopVolumeCm3;

  const formulaSteps =
    input.mode === 'topi'
      ? [
          `Garis pelukis s = √(${formatNumID(r, 1)}^2 + ${formatNumID(t, 1)}^2) = ${formatNumID(s, 2)} cm`,
          `Luas karton selimut (tanpa alas) = ${piSym} x ${formatNumID(r, 1)} x ${formatNumID(s, 2)} = ${formatNumID(selimutAreaCm2, 2)} cm^2`,
        ]
      : [
          `Volume cone kerucut = 1/3 x ${piSym} x ${formatNumID(r, 1)}^2 x ${formatNumID(t, 1)} = ${formatNumID(coneVolumeCm3, 2)} cm^3`,
          `Volume scoop 1/2 bola = 2/3 x ${piSym} x ${formatNumID(r, 1)}^3 = ${formatNumID(scoopVolumeCm3, 2)} cm^3`,
          `Total es krim = ${formatNumID(totalVolumeCm3, 2)} cm^3 (${formatNumID(totalVolumeCm3, 1)} mL)`,
        ];

  return {
    slantCm: s,
    selimutAreaCm2,
    coneVolumeCm3,
    scoopVolumeCm3,
    totalVolumeCm3,
    formulaSteps,
  };
}

export interface BallsInTubeInput {
  r: number; // cm
  count: 1 | 3;
  piMode: PiMode;
}

export interface BallsInTubeResult {
  tubeHeightCm: number;
  tubeVolumeCm3: number;
  ballsVolumeCm3: number;
  emptyVolumeCm3: number;
  emptyFraction: number; // always 1/3!
  formulaSteps: string[];
}

export function computeBallsInTube(input: BallsInTubeInput): BallsInTubeResult {
  const r = clamp(input.r, 1, 20);
  const n = input.count;
  const pi = getPiNumeric(input.piMode);
  const piSym = getPiLabel(input.piMode);

  const tubeHeightCm = 2 * r * n;
  const tubeVolumeCm3 = pi * r * r * tubeHeightCm;
  const ballsVolumeCm3 = n * (4 / 3) * pi * r * r * r;
  const emptyVolumeCm3 = tubeVolumeCm3 - ballsVolumeCm3;
  const emptyFraction = emptyVolumeCm3 / tubeVolumeCm3;

  return {
    tubeHeightCm,
    tubeVolumeCm3,
    ballsVolumeCm3,
    emptyVolumeCm3,
    emptyFraction,
    formulaSteps: [
      `Tinggi tabung pas = ${n} x 2r = ${formatNumID(tubeHeightCm, 1)} cm`,
      `Volume tabung = ${piSym} x ${formatNumID(r, 1)}^2 x ${formatNumID(tubeHeightCm, 1)} = ${formatNumID(tubeVolumeCm3, 2)} cm^3`,
      `Volume ${n} bola = ${n} x 4/3 x ${piSym} x ${formatNumID(r, 1)}^3 = ${formatNumID(ballsVolumeCm3, 2)} cm^3`,
      `Ruang kosong = ${formatNumID(emptyVolumeCm3, 2)} cm^3 = 1/3 x V tabung (${formatNumID(emptyFraction * 100, 1)}%)`,
    ],
  };
}
