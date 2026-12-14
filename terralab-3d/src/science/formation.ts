/* ============================================================================
 * Modul 1B — model sederhana pembentukan tanah dengan 5 faktor CLORPT
 * (Climate, Organisms, Relief, Parent material, Time). Bukan model geologi
 * presisi: tujuannya memperlihatkan arah pengaruh tiap faktor secara wajar.
 * Satuan ketebalan: cm.
 * ========================================================================== */

export type ParentMaterial = 'vulkanik' | 'kapur' | 'aluvial' | 'gambut';

export const PARENT_LABEL: Record<ParentMaterial, string> = {
  vulkanik: 'Batuan vulkanik (abu gunung api)',
  kapur: 'Batuan kapur (karst)',
  aluvial: 'Endapan sungai (aluvial)',
  gambut: 'Sisa tumbuhan tergenang (gambut)',
};

export interface Factors {
  /** curah hujan, mm/tahun (500–4000) */
  rain: number;
  /** suhu rata-rata, °C (10–32) */
  temp: number;
  /** kerapatan vegetasi & mikroba, 0–100 % */
  organisms: number;
  /** kemiringan lereng, derajat (0–40) */
  slope: number;
  parent: ParentMaterial;
  /** waktu, tahun (0–2000) */
  years: number;
}

export const LIMITS = {
  rain: [500, 4000],
  temp: [10, 32],
  organisms: [0, 100],
  slope: [0, 40],
  years: [0, 2000],
} as const;

export type RegionId = 'merapi' | 'bengawan' | 'gunungkidul' | 'gambut';

export const REGIONS: Record<RegionId, { label: string; place: string; soil: string; factors: Omit<Factors, 'years'>; note: string }> = {
  merapi: {
    label: 'Lereng Gunung Api',
    place: 'Malang / Merapi',
    soil: 'Andosol (vulkanik)',
    factors: { rain: 2800, temp: 22, organisms: 75, slope: 16, parent: 'vulkanik' },
    note: 'Abu vulkanik mudah lapuk dan kaya mineral, sehingga tanah subur terbentuk relatif cepat.',
  },
  bengawan: {
    label: 'Dataran Rendah Aluvial',
    place: 'Lembah Bengawan Solo / Brantas',
    soil: 'Aluvial',
    factors: { rain: 2000, temp: 28, organisms: 60, slope: 1, parent: 'aluvial' },
    note: 'Lumpur yang diendapkan sungai membentuk tanah dalam dan subur di dataran datar.',
  },
  gunungkidul: {
    label: 'Perbukitan Kapur / Karst',
    place: 'Gunungkidul',
    soil: 'Renzina / Terra rossa',
    factors: { rain: 1800, temp: 27, organisms: 35, slope: 14, parent: 'kapur' },
    note: 'Kapur larut terbawa air, sisa liatnya sedikit: tanah tipis, air cepat meresap ke sungai bawah tanah.',
  },
  gambut: {
    label: 'Lahan Rawa Gambut',
    place: 'Kalimantan / Sumatra',
    soil: 'Organosol (gambut)',
    factors: { rain: 3200, temp: 27, organisms: 85, slope: 0, parent: 'gambut' },
    note: 'Sisa tumbuhan tergenang air lambat terurai dan menumpuk tebal; tanah sangat masam.',
  },
};

const PARENT_K: Record<ParentMaterial, number> = { vulkanik: 1.5, kapur: 0.5, aluvial: 1.0, gambut: 0.45 };
const SOLUM_MAX: Record<ParentMaterial, number> = { vulkanik: 150, kapur: 45, aluvial: 170, gambut: 40 };

export interface Profile {
  /** ketebalan horizon, cm */
  O: number;
  A: number;
  B: number;
  C: number;
  /** solum = A + B */
  solum: number;
  /** kemajuan pembentukan 0–1 */
  progress: number;
  /** laju relatif (1 ≈ kondisi tropis sedang) */
  rate: number;
  /** bagian tanah yang hilang oleh erosi lereng 0–1 */
  erosion: number;
  /** peran relatif tiap jenis pelapukan (jumlah 1) */
  weathering: { fisik: number; kimiawi: number; biologis: number };
  stage: 'batuan' | 'fisik' | 'kimiawi' | 'biologis' | 'matang';
  pH: number;
  /** kesuburan 0–100 */
  fertility: number;
  soilName: string;
}

export const STAGE_LABEL: Record<Profile['stage'], string> = {
  batuan: 'Batuan induk utuh',
  fisik: 'Pelapukan fisik — batuan retak',
  kimiawi: 'Pelapukan kimiawi — mineral larut',
  biologis: 'Pelapukan biologis — liken & akar perintis',
  matang: 'Profil tanah matang (O-A-B-C-R)',
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function chemicalRate(rain: number, temp: number) {
  return Math.exp(0.069 * (temp - 25)) * Math.pow(rain / 2000, 0.8);
}

export function formSoil(f: Factors): Profile {
  const chem = chemicalRate(f.rain, f.temp);
  const bio = 0.3 + 0.7 * (f.organisms / 100);
  const rate = PARENT_K[f.parent] * (0.55 * chem + 0.25 * bio + 0.2);
  const k = 0.0016 * rate;
  const t = Math.max(0, f.years);
  const progress = 1 - Math.exp(-k * t);
  const erosion = clamp(Math.pow(f.slope / 40, 1.4) * (0.5 + f.rain / 4000), 0, 0.85);
  const max = SOLUM_MAX[f.parent];
  const A = max * 0.4 * progress * (1 - erosion);
  const B = max * 0.6 * Math.pow(progress, 1.4) * (1 - erosion * 0.8);
  const baseC = f.parent === 'aluvial' ? 55 : f.parent === 'kapur' ? 12 : 28;
  const C = baseC * clamp(progress * 2.2 + (f.parent === 'aluvial' ? 0.6 : 0), 0, 1) * (1 - erosion * 0.4);
  const ramp = clamp(t / 60, 0, 1);
  const O =
    f.parent === 'gambut'
      ? (15 + 190 * progress * (f.organisms / 100)) * ramp
      : (f.organisms / 100) * (4 + 6 * Math.min(chem, 1.5)) * ramp * (1 - erosion * 0.7) * clamp(progress * 4, 0, 1);

  let fisik = (1 - progress) * 1.1 + 0.1;
  let kimiawi = chem * clamp(progress * 3, 0, 1) * 0.9 + 0.02;
  let biologis = bio * clamp(progress * 2, 0, 1) * (f.organisms / 100 + 0.1) + 0.02;
  if (t === 0) {
    fisik = 1;
    kimiawi = 0;
    biologis = 0;
  }
  const sum = fisik + kimiawi + biologis;
  fisik /= sum;
  kimiawi /= sum;
  biologis /= sum;

  const stage: Profile['stage'] = t === 0 ? 'batuan' : progress < 0.08 ? 'fisik' : progress < 0.3 ? 'kimiawi' : progress < 0.65 ? 'biologis' : 'matang';

  const basePh = { vulkanik: 6.0, kapur: 7.6, aluvial: 6.6, gambut: 3.9 }[f.parent];
  const pH = clamp(basePh - (f.rain - 2000) / 2000 * 0.6 * progress, 3.5, 8.5);
  const baseFert = { vulkanik: 90, kapur: 40, aluvial: 85, gambut: 35 }[f.parent];
  const fertility = Math.round(clamp(baseFert * (0.25 + 0.75 * progress) * (1 - erosion * 0.6) * (0.6 + 0.4 * f.organisms / 100), 0, 100));
  const soilName = progress < 0.08 ? 'Regolit / tanah awal' : { vulkanik: 'Andosol', kapur: 'Renzina / Terra rossa', aluvial: 'Aluvial', gambut: 'Organosol (gambut)' }[f.parent];

  return { O, A, B, C, solum: A + B, progress, rate, erosion, weathering: { fisik, kimiawi, biologis }, stage, pH, fertility, soilName };
}

/** Years needed to reach a given progress (inverse of formSoil's curve). */
export function yearsToProgress(f: Omit<Factors, 'years'>, p: number) {
  const chem = chemicalRate(f.rain, f.temp);
  const bio = 0.3 + 0.7 * (f.organisms / 100);
  const k = 0.0016 * PARENT_K[f.parent] * (0.55 * chem + 0.25 * bio + 0.2);
  return -Math.log(1 - p) / k;
}

export const TIMELINE = [0, 100, 500, 1000, 2000];
