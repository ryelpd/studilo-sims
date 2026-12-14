import type { MatId, Medium } from '../math/campuran';

/* ============================================================================
 * Modul 3 — display data for the eight materials and two media (names,
 * composition, colours used for liquid tints, clouds and sediments).
 * Physical properties live in src/math/campuran.ts (PROPS).
 * ========================================================================== */

export type RGB = [number, number, number];

export interface MatInfo {
  id: MatId;
  nama: string;
  /** short composition line */
  komposisi: string;
  /** the main substance, e.g. "NaCl" */
  zat: string;
  /** chip / accent colour */
  color: string;
  /** slider limit (sdm) */
  maxSdm: number;
  /** colour of the dissolved part (null = colourless) */
  tint: RGB | null;
  /** colour of suspended / colloid particles (turbidity) */
  cloud: RGB;
  /** colour of the settled layer */
  sediment: RGB;
  /** a sentence about what happens in water */
  catatan: string;
  /** layer id in the campuran-bahan art set */
  art: string;
}

export const MATS: Record<MatId, MatInfo> = {
  garam: {
    id: 'garam',
    nama: 'Garam',
    komposisi: 'Natrium klorida (NaCl) — kristal ion Na⁺ dan Cl⁻',
    zat: 'NaCl',
    color: '#7c3aed',
    maxSdm: 8,
    tint: null,
    cloud: [255, 255, 255],
    sediment: [241, 245, 249],
    catatan: 'Dalam air, kristal NaCl terurai menjadi ion Na⁺ dan Cl⁻ yang tersebar merata.',
    art: 'garam',
  },
  gula: {
    id: 'gula',
    nama: 'Gula',
    komposisi: 'Sukrosa (C₁₂H₂₂O₁₁) — molekul gula',
    zat: 'C₁₂H₂₂O₁₁',
    color: '#0891b2',
    maxSdm: 40,
    tint: [254, 249, 195],
    cloud: [255, 255, 255],
    sediment: [248, 250, 252],
    catatan: 'Molekul sukrosa memisah dari kristal dan menyebar di antara molekul air.',
    art: 'gula',
  },
  sirup: {
    id: 'sirup',
    nama: 'Sirup',
    komposisi: 'Larutan gula pekat + pewarna merah + perisa',
    zat: 'Gula + air + pewarna',
    color: '#dc2626',
    maxSdm: 8,
    tint: [220, 38, 38],
    cloud: [220, 38, 38],
    sediment: [220, 38, 38],
    catatan: 'Sirup sudah berupa larutan; dengan air ia bercampur sempurna dan warnanya menjadi lebih muda.',
    art: 'sirup',
  },
  kopi: {
    id: 'kopi',
    nama: 'Kopi Bubuk',
    komposisi: 'Serbuk biji kopi: zat terlarut (kafein, pewarna) + ampas tak larut',
    zat: 'Ampas + kafein',
    color: '#92400e',
    maxSdm: 6,
    tint: [120, 63, 25],
    cloud: [87, 45, 18],
    sediment: [69, 36, 16],
    catatan: 'Sebagian zat kopi larut (air menjadi cokelat), ampasnya tidak larut dan mengendap perlahan.',
    art: 'kopi',
  },
  pasir: {
    id: 'pasir',
    nama: 'Pasir',
    komposisi: 'Butiran silika (SiO₂) & mineral batuan',
    zat: 'SiO₂',
    color: '#b45309',
    maxSdm: 6,
    tint: null,
    cloud: [196, 164, 112],
    sediment: [214, 186, 136],
    catatan: 'Butiran pasir berat dan besar, tidak larut, sehingga cepat mengendap di dasar.',
    art: 'pasir',
  },
  minyak: {
    id: 'minyak',
    nama: 'Minyak Goreng',
    komposisi: 'Trigliserida (lemak) — molekul nonpolar',
    zat: 'Trigliserida',
    color: '#ca8a04',
    maxSdm: 8,
    tint: [250, 204, 21],
    cloud: [250, 204, 21],
    sediment: [250, 204, 21],
    catatan: 'Minyak tidak bercampur dengan air dan lebih ringan, sehingga mengapung membentuk lapisan.',
    art: 'minyak',
  },
  susu: {
    id: 'susu',
    nama: 'Susu',
    komposisi: 'Air + butiran lemak + protein kasein + laktosa',
    zat: 'Lemak & kasein',
    color: '#64748b',
    maxSdm: 8,
    tint: null,
    cloud: [238, 236, 224],
    sediment: [238, 236, 224],
    catatan: 'Butiran lemak & protein susu berukuran koloid: tersebar merata, tidak mengendap, tetapi menghamburkan cahaya.',
    art: 'susu',
  },
  tepung: {
    id: 'tepung',
    nama: 'Tepung',
    komposisi: 'Pati (amilum) + protein gluten — butiran halus',
    zat: 'Pati',
    color: '#a16207',
    maxSdm: 6,
    tint: null,
    cloud: [232, 224, 200],
    sediment: [228, 219, 196],
    catatan: 'Tepung tidak larut dalam air dingin: air menjadi keruh lama, butir kasar mengendap perlahan, butir halus tetap melayang.',
    art: 'tepung',
  },
};

export const MEDIA: Record<Medium, { nama: string; zat: string; base: RGB; alpha: number; art: string; color: string; catatan: string }> = {
  air: {
    nama: 'Air',
    zat: 'H₂O (polar)',
    base: [186, 230, 253],
    alpha: 0.42,
    art: 'air',
    color: '#0284c7',
    catatan: 'Air adalah pelarut polar: melarutkan garam, gula, dan zat polar lainnya.',
  },
  minyak: {
    nama: 'Minyak',
    zat: 'Trigliserida (nonpolar)',
    base: [250, 204, 21],
    alpha: 0.55,
    art: 'minyak',
    color: '#ca8a04',
    catatan: 'Minyak adalah medium nonpolar: tidak melarutkan garam, gula, atau zat berbasis air.',
  },
};

export const rgb = (c: RGB, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
