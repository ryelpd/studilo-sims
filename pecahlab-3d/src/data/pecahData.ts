import type { DecimalContextId, DecimalContextPreset } from '../types/fraction';

export const DECIMAL_CONTEXTS: Record<DecimalContextId, DecimalContextPreset> = {
  lompat_jauh: {
    id: 'lompat_jauh',
    title: 'Lompat Jauh Sekolah (m)',
    unit: 'm',
    items: [
      { id: 'lj_1', label: 'Bima', valueTenths: 18, unit: 'm', color: '#2563eb' },
      { id: 'lj_2', label: 'Sari', valueTenths: 23, unit: 'm', color: '#dc2626' },
      { id: 'lj_3', label: 'Doni', valueTenths: 15, unit: 'm', color: '#16a34a' },
      { id: 'lj_4', label: 'Rani', valueTenths: 21, unit: 'm', color: '#d97706' },
    ],
  },
  timbangan_buah: {
    id: 'timbangan_buah',
    title: 'Timbangan Buah di Pasar (kg)',
    unit: 'kg',
    items: [
      { id: 'tb_1', label: 'Melon', valueTenths: 16, unit: 'kg', color: '#16a34a' },
      { id: 'tb_2', label: 'Mangga', valueTenths: 8, unit: 'kg', color: '#d97706' },
      { id: 'tb_3', label: 'Semangka', valueTenths: 24, unit: 'kg', color: '#dc2626' },
      { id: 'tb_4', label: 'Jeruk', valueTenths: 12, unit: 'kg', color: '#2563eb' },
    ],
  },
  volume_botol: {
    id: 'volume_botol',
    title: 'Volume Botol Minum (L)',
    unit: 'L',
    items: [
      { id: 'vb_1', label: 'Botol A', valueTenths: 4, unit: 'L', color: '#2563eb' },
      { id: 'vb_2', label: 'Botol B', valueTenths: 9, unit: 'L', color: '#dc2626' },
      { id: 'vb_3', label: 'Botol C', valueTenths: 14, unit: 'L', color: '#16a34a' },
      { id: 'vb_4', label: 'Botol D', valueTenths: 6, unit: 'L', color: '#d97706' },
    ],
  },
  bebas: {
    id: 'bebas',
    title: 'Mode Bebas (0,1 – 9,9)',
    unit: '',
    items: [
      { id: 'bb_1', label: 'Kartu A', valueTenths: 12, unit: '', color: '#2563eb' },
      { id: 'bb_2', label: 'Kartu B', valueTenths: 27, unit: '', color: '#dc2626' },
      { id: 'bb_3', label: 'Kartu C', valueTenths: 7, unit: '', color: '#16a34a' },
      { id: 'bb_4', label: 'Kartu D', valueTenths: 19, unit: '', color: '#d97706' },
    ],
  },
};

export const TENTHS_FRACTION_PRESETS = [
  { label: '1/2', whole: 0, num: 1, den: 2 },
  { label: '1/5', whole: 0, num: 1, den: 5 },
  { label: '2/5', whole: 0, num: 2, den: 5 },
  { label: '3/5', whole: 0, num: 3, den: 5 },
  { label: '4/5', whole: 0, num: 4, den: 5 },
  { label: '3/10', whole: 0, num: 3, den: 10 },
  { label: '7/10', whole: 0, num: 7, den: 10 },
  { label: '1 1/2', whole: 1, num: 1, den: 2 },
  { label: '2 3/5', whole: 2, num: 3, den: 5 },
  { label: '1/4 (≈)', whole: 0, num: 1, den: 4 },
  { label: '1/3 (≈)', whole: 0, num: 1, den: 3 },
] as const;
