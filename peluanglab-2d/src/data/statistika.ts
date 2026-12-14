/* ============================================================================
 * Modul 4 — sample datasets of the four statistics cases (realistic numbers
 * for an SMP class / school), category colours, icons (generated Nano Banana
 * layers) and quick event presets.
 * ========================================================================== */

import type { JoinMode } from '../math/statistika';

export type CaseId = 'transport' | 'cuaca' | 'golongan' | 'panen';
export type DsId = 'transport' | 'cuaca' | 'darah' | 'ekskul' | 'panen';
export type GolonganSet = 'darah' | 'ekskul';

export interface IconRef {
  set: string;
  id: string;
}

export interface Cat {
  id: string;
  label: string;
  /** wording inside an event sentence, e.g. "naik sepeda" */
  phrase: string;
  color: string;
  icon?: IconRef;
  /** short badge text (blood type letters, custom rows) */
  badge?: string;
  custom?: boolean;
}

export interface OneWayDs {
  kind: 'one';
  cats: Cat[];
  freq: number[];
}

export interface TwoWayDs {
  kind: 'two';
  rows: Cat[];
  cols: Cat[];
  cells: number[][];
}

export type Dataset = OneWayDs | TwoWayDs;

/** Event A: picked rows (one-way: categories), picked columns (two-way only), join mode. */
export interface Sel {
  rows: string[];
  cols: string[];
  mode: JoinMode;
}

export const EMPTY_SEL: Sel = { rows: [], cols: [], mode: 'dan' };

const TC = 'data-transport-cuaca';
const EP = 'data-ekskul-panen';

export const MAX_ROWS = 8;

/** Colours for rows students add themselves. */
export const CUSTOM_COLORS = ['#e11d48', '#8b5cf6', '#0ea5e9', '#d946ef', '#14b8a6', '#64748b', '#ea580c', '#4d7c0f'];

export const SAMPLE: { transport: TwoWayDs; cuaca: OneWayDs; darah: OneWayDs; ekskul: OneWayDs; panen: OneWayDs } = {
  transport: {
    kind: 'two',
    rows: [
      { id: 'jalan', label: 'Jalan kaki', phrase: 'jalan kaki', color: '#16a34a', icon: { set: TC, id: 'jalan' } },
      { id: 'sepeda', label: 'Sepeda', phrase: 'naik sepeda', color: '#2563eb', icon: { set: TC, id: 'sepeda' } },
      { id: 'diantar', label: 'Diantar orang tua', phrase: 'diantar orang tua', color: '#ea580c', icon: { set: TC, id: 'mobil' } },
      { id: 'angkot', label: 'Angkutan umum', phrase: 'naik angkutan umum', color: '#0891b2', icon: { set: TC, id: 'angkot' } },
    ],
    cols: [
      { id: 'tepat', label: 'Tepat waktu', phrase: 'tepat waktu', color: '#15803d' },
      { id: 'terlambat', label: 'Terlambat', phrase: 'terlambat', color: '#dc2626' },
    ],
    cells: [
      [32, 4],
      [13, 5],
      [30, 8],
      [17, 11],
    ],
  },
  cuaca: {
    kind: 'one',
    cats: [
      { id: 'cerah', label: 'Cerah', phrase: 'cerah', color: '#f59e0b', icon: { set: TC, id: 'cerah' } },
      { id: 'berawan', label: 'Berawan', phrase: 'berawan', color: '#94a3b8', icon: { set: TC, id: 'berawan' } },
      { id: 'hujan_ringan', label: 'Hujan ringan', phrase: 'hujan ringan', color: '#38bdf8', icon: { set: TC, id: 'hujan_ringan' } },
      { id: 'hujan_lebat', label: 'Hujan lebat', phrase: 'hujan lebat', color: '#1d4ed8', icon: { set: TC, id: 'hujan_lebat' } },
    ],
    freq: [11, 8, 7, 4],
  },
  darah: {
    kind: 'one',
    cats: [
      { id: 'A', label: 'Golongan A', phrase: 'A', color: '#ef4444', badge: 'A' },
      { id: 'B', label: 'Golongan B', phrase: 'B', color: '#3b82f6', badge: 'B' },
      { id: 'AB', label: 'Golongan AB', phrase: 'AB', color: '#a855f7', badge: 'AB' },
      { id: 'O', label: 'Golongan O', phrase: 'O', color: '#f59e0b', badge: 'O' },
    ],
    freq: [11, 9, 4, 16],
  },
  ekskul: {
    kind: 'one',
    cats: [
      { id: 'ipa', label: 'KIR / IPA', phrase: 'IPA', color: '#10b981', icon: { set: EP, id: 'ipa' } },
      { id: 'futsal', label: 'Futsal', phrase: 'futsal', color: '#f97316', icon: { set: EP, id: 'futsal' } },
      { id: 'tari', label: 'Tari', phrase: 'tari', color: '#ec4899', icon: { set: EP, id: 'tari' } },
      { id: 'robotik', label: 'Robotik', phrase: 'robotik', color: '#6366f1', icon: { set: EP, id: 'robotik' } },
    ],
    freq: [9, 12, 7, 8],
  },
  panen: {
    kind: 'one',
    cats: [
      { id: 'super', label: 'Super', phrase: 'super', color: '#f59e0b', icon: { set: EP, id: 'mangga_super' } },
      { id: 'sedang', label: 'Sedang', phrase: 'sedang', color: '#84cc16', icon: { set: EP, id: 'mangga_sedang' } },
      { id: 'kurang', label: 'Kurang baik', phrase: 'kurang baik', color: '#a16207', icon: { set: EP, id: 'mangga_kurang' } },
    ],
    freq: [30, 38, 12],
  },
};

export interface CaseMeta {
  id: CaseId;
  no: number;
  nav: string;
  title: string;
  context: string;
  accent: string;
}

export const CASES: CaseMeta[] = [
  {
    id: 'transport',
    no: 1,
    nav: 'Transportasi & Kedatangan',
    title: 'Moda Transportasi & Kedatangan Siswa',
    context: 'Survei siswa SMP tentang cara berangkat ke sekolah dan apakah tiba tepat waktu atau terlambat (tabel dua arah). Data contoh: 120 siswa.',
    accent: '#2563eb',
  },
  {
    id: 'cuaca',
    no: 2,
    nav: 'Cuaca 30 Hari',
    title: 'Rekap Cuaca Harian 30 Hari',
    context: 'Catatan cuaca harian bulan ini (data contoh: 30 hari). Gunakan untuk memperkirakan peluang turun hujan dan banyak hari hujan ke depan.',
    accent: '#0284c7',
  },
  {
    id: 'golongan',
    no: 3,
    nav: 'Golongan Darah & Ekskul',
    title: 'Golongan Darah & Minat Ekstrakurikuler',
    context: 'Data satu kelas: setiap siswa memiliki satu golongan darah dan memilih satu ekskul.',
    accent: '#db2777',
  },
  {
    id: 'panen',
    no: 4,
    nav: 'Panen Kebun Sekolah',
    title: 'Kontrol Kualitas Panen Mangga Kebun Sekolah',
    context: 'Sampel mangga dari kebun sekolah disortir menurut kualitas (data contoh: 80 buah). Peluang empiris dipakai untuk memperkirakan isi stok.',
    accent: '#d97706',
  },
];

export const caseMeta = (id: CaseId) => CASES.find((c) => c.id === id)!;

/** Population noun per dataset. */
export const UNIT_NOUN: Record<DsId, string> = {
  transport: 'siswa',
  cuaca: 'hari',
  darah: 'siswa',
  ekskul: 'siswa',
  panen: 'buah',
};

/** Prefix of an event sentence per dataset. */
export const EVENT_PREFIX: Record<DsId, string> = {
  transport: 'siswa ',
  cuaca: 'hari ',
  darah: 'siswa bergolongan darah ',
  ekskul: 'siswa ekskul ',
  panen: 'mangga kualitas ',
};

/** Label of the category column / chart axis. */
export const CAT_HEADER: Record<DsId, string> = {
  transport: 'Moda transportasi',
  cuaca: 'Cuaca',
  darah: 'Golongan darah',
  ekskul: 'Ekstrakurikuler',
  panen: 'Kualitas',
};

export interface Preset {
  label: string;
  sel: Sel;
}

export const PRESETS: Record<DsId, Preset[]> = {
  transport: [
    { label: 'Naik sepeda', sel: { rows: ['sepeda'], cols: [], mode: 'dan' } },
    { label: 'Terlambat', sel: { rows: [], cols: ['terlambat'], mode: 'dan' } },
    { label: 'Sepeda dan terlambat', sel: { rows: ['sepeda'], cols: ['terlambat'], mode: 'dan' } },
    { label: 'Diantar atau terlambat', sel: { rows: ['diantar'], cols: ['terlambat'], mode: 'atau' } },
  ],
  cuaca: [
    { label: 'Turun hujan', sel: { rows: ['hujan_ringan', 'hujan_lebat'], cols: [], mode: 'atau' } },
    { label: 'Cerah', sel: { rows: ['cerah'], cols: [], mode: 'atau' } },
    { label: 'Tidak hujan', sel: { rows: ['cerah', 'berawan'], cols: [], mode: 'atau' } },
  ],
  darah: [
    { label: 'Golongan A', sel: { rows: ['A'], cols: [], mode: 'atau' } },
    { label: 'A atau O', sel: { rows: ['A', 'O'], cols: [], mode: 'atau' } },
    { label: 'Bukan AB', sel: { rows: ['A', 'B', 'O'], cols: [], mode: 'atau' } },
  ],
  ekskul: [
    { label: 'Robotik', sel: { rows: ['robotik'], cols: [], mode: 'atau' } },
    { label: 'IPA atau Robotik', sel: { rows: ['ipa', 'robotik'], cols: [], mode: 'atau' } },
    { label: 'Futsal atau Tari', sel: { rows: ['futsal', 'tari'], cols: [], mode: 'atau' } },
  ],
  panen: [
    { label: 'Super', sel: { rows: ['super'], cols: [], mode: 'atau' } },
    { label: 'Super atau sedang', sel: { rows: ['super', 'sedang'], cols: [], mode: 'atau' } },
    { label: 'Kurang baik', sel: { rows: ['kurang'], cols: [], mode: 'atau' } },
  ],
};

export const DEFAULT_SEL: Record<DsId, Sel> = {
  transport: PRESETS.transport[2].sel,
  cuaca: PRESETS.cuaca[0].sel,
  darah: PRESETS.darah[1].sel,
  ekskul: PRESETS.ekskul[0].sel,
  panen: PRESETS.panen[0].sel,
};

/** Rainy-day horizons offered for F_h (cuaca). */
export const HORIZONS = [30, 60, 90];
export const STOCK_MIN = 500;
export const STOCK_MAX = 5000;
