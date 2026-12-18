export type ModuleId = 'place_value' | 'compare_order' | 'compose_money' | 'operations';

export type PlaceKey =
  | 'jutaan'
  | 'ratusan_ribu'
  | 'puluhan_ribu'
  | 'ribuan'
  | 'ratusan'
  | 'puluhan'
  | 'satuan';

export type CompareSubLab = 'scanner' | 'sorter';
export type ComposeSubLab = 'arrow_cards' | 'rupiah_lab';
export type MoneyMode = 'decompose' | 'koperasi';
export type OperationType = 'add' | 'sub' | 'mul' | 'div';
export type DataContextId = 'elektronik_sepeda' | 'penduduk_kota' | 'perpustakaan' | 'wisata' | 'bebas';

export interface PlaceMeta {
  key: PlaceKey;
  label: string;
  shortLabel: string;
  unitValue: number;
  classGroup: 'Jutaan' | 'Ribuan' | 'Satuan';
  color: string;
  bgSoft: string;
  border: string;
  text: string;
}

export const PLACE_COLUMNS: PlaceMeta[] = [
  {
    key: 'jutaan',
    label: 'Jutaan',
    shortLabel: 'Jt',
    unitValue: 1_000_000,
    classGroup: 'Jutaan',
    color: '#9333ea',
    bgSoft: '#f3e8ff',
    border: '#c084fc',
    text: '#6b21a8',
  },
  {
    key: 'ratusan_ribu',
    label: 'Ratusan Ribu',
    shortLabel: 'RRb',
    unitValue: 100_000,
    classGroup: 'Ribuan',
    color: '#2563eb',
    bgSoft: '#dbeafe',
    border: '#60a5fa',
    text: '#1e40af',
  },
  {
    key: 'puluhan_ribu',
    label: 'Puluhan Ribu',
    shortLabel: 'PRb',
    unitValue: 10_000,
    classGroup: 'Ribuan',
    color: '#0284c7',
    bgSoft: '#e0f2fe',
    border: '#38bdf8',
    text: '#075985',
  },
  {
    key: 'ribuan',
    label: 'Ribuan',
    shortLabel: 'Rb',
    unitValue: 1_000,
    classGroup: 'Ribuan',
    color: '#0d9488',
    bgSoft: '#ccfbf1',
    border: '#2dd4bf',
    text: '#115e59',
  },
  {
    key: 'ratusan',
    label: 'Ratusan',
    shortLabel: 'Rt',
    unitValue: 100,
    classGroup: 'Satuan',
    color: '#16a34a',
    bgSoft: '#dcfce7',
    border: '#4ade80',
    text: '#166534',
  },
  {
    key: 'puluhan',
    label: 'Puluhan',
    shortLabel: 'Pl',
    unitValue: 10,
    classGroup: 'Satuan',
    color: '#d97706',
    bgSoft: '#fef3c7',
    border: '#fbbf24',
    text: '#92400e',
  },
  {
    key: 'satuan',
    label: 'Satuan',
    shortLabel: 'St',
    unitValue: 1,
    classGroup: 'Satuan',
    color: '#dc2626',
    bgSoft: '#fee2e2',
    border: '#f87171',
    text: '#991b1b',
  },
];

export interface RupiahDenom {
  value: number;
  label: string;
  kind: 'kertas' | 'koin';
  color: string;
  accent: string;
}

export const RUPIAH_DENOMS: RupiahDenom[] = [
  { value: 100_000, label: 'Rp 100.000', kind: 'kertas', color: '#e11d48', accent: '#ffe4e6' },
  { value: 50_000, label: 'Rp 50.000', kind: 'kertas', color: '#0284c7', accent: '#e0f2fe' },
  { value: 20_000, label: 'Rp 20.000', kind: 'kertas', color: '#059669', accent: '#d1fae5' },
  { value: 10_000, label: 'Rp 10.000', kind: 'kertas', color: '#7c3aed', accent: '#ede9fe' },
  { value: 5_000, label: 'Rp 5.000', kind: 'kertas', color: '#b45309', accent: '#fef3c7' },
  { value: 2_000, label: 'Rp 2.000', kind: 'kertas', color: '#475569', accent: '#f1f5f9' },
  { value: 1_000, label: 'Rp 1.000', kind: 'kertas', color: '#65a30d', accent: '#ecfccb' },
  { value: 500, label: 'Rp 500', kind: 'koin', color: '#94a3b8', accent: '#f8fafc' },
  { value: 200, label: 'Rp 200', kind: 'koin', color: '#94a3b8', accent: '#f8fafc' },
  { value: 100, label: 'Rp 100', kind: 'koin', color: '#94a3b8', accent: '#f8fafc' },
];

export interface RealDataCard {
  id: string;
  label: string;
  value: number;
  unit: string;
  sticker: string;
}

export interface KoperasiItem {
  id: string;
  name: string;
  price: number;
  sticker: string;
}
