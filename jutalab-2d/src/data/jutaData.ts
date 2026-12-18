import type { DataContextId, KoperasiItem, OperationType, RealDataCard } from '../types/numberLab';

export function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL.endsWith('/')
    ? import.meta.env.BASE_URL
    : `${import.meta.env.BASE_URL}/`;
  return `${base}${path.replace(/^\/+/, '')}`;
}

export const PLACE_VALUE_PRESETS = [
  { label: '405.070 (Nol Tengah)', value: 405_070 },
  { label: '308.015', value: 308_015 },
  { label: '745.250', value: 745_250 },
  { label: '990.000', value: 990_000 },
  { label: '1.000.000 (Satu Juta)', value: 1_000_000 },
] as const;

export const WORD_BUILDER_CHIPS = [
  { label: 'empat ratus', value: 400_000 },
  { label: 'tiga ratus', value: 300_000 },
  { label: 'delapan ribu', value: 8_000 },
  { label: 'lima ribu', value: 5_000 },
  { label: 'tujuh puluh', value: 70 },
  { label: 'lima belas', value: 15 },
] as const;

export const COMPARE_TRAP_PRESETS = [
  { id: 'trap_digits', label: 'Beda Jumlah Digit (98.750 vs 102.300)', a: 98_750, b: 102_300 },
  { id: 'trap_front', label: 'Digit Depan Sama (456.800 vs 456.799)', a: 456_800, b: 456_799 },
  { id: 'trap_zeros', label: 'Banyak Angka Nol (705.040 vs 700.990)', a: 705_040, b: 700_990 },
  { id: 'trap_equal', label: 'Sama Besar (520.400 vs 520.400)', a: 520_400, b: 520_400 },
] as const;

export const DATA_CONTEXT_PACKS: Record<
  DataContextId,
  { id: DataContextId; title: string; unit: string; cards: RealDataCard[] }
> = {
  elektronik_sepeda: {
    id: 'elektronik_sepeda',
    title: 'Katalog Elektronik & Sepeda (Rp)',
    unit: 'Rp',
    cards: [
      { id: 'es1', label: 'Sepeda Anak', value: 485_000, unit: 'Rp', sticker: 'assets/stickers/sepeda.png' },
      { id: 'es2', label: 'Laptop Belajar', value: 895_000, unit: 'Rp', sticker: 'assets/stickers/laptop.png' },
      { id: 'es3', label: 'Sepatu Olahraga', value: 458_000, unit: 'Rp', sticker: 'assets/stickers/sepatu.png' },
      { id: 'es4', label: 'Gitar Akustik', value: 620_500, unit: 'Rp', sticker: 'assets/stickers/gitar.png' },
      { id: 'es5', label: 'Paket Koperasi', value: 1_000_000, unit: 'Rp', sticker: 'assets/stickers/troli.png' },
    ],
  },
  penduduk_kota: {
    id: 'penduduk_kota',
    title: 'Jumlah Penduduk Kota/Kabupaten (jiwa)',
    unit: 'jiwa',
    cards: [
      { id: 'pk1', label: 'Kota Magelang', value: 121_526, unit: 'jiwa', sticker: 'assets/stickers/penduduk.png' },
      { id: 'pk2', label: 'Kota Salatiga', value: 196_080, unit: 'jiwa', sticker: 'assets/stickers/peta.png' },
      { id: 'pk3', label: 'Kota Cirebon', value: 333_303, unit: 'jiwa', sticker: 'assets/stickers/penduduk.png' },
      { id: 'pk4', label: 'Kota Yogyakarta', value: 415_605, unit: 'jiwa', sticker: 'assets/stickers/wisata.png' },
      { id: 'pk5', label: 'Kota Surakarta', value: 522_364, unit: 'jiwa', sticker: 'assets/stickers/penduduk.png' },
    ],
  },
  perpustakaan: {
    id: 'perpustakaan',
    title: 'Koleksi Buku Perpustakaan Daerah (eksemplar)',
    unit: 'eks',
    cards: [
      { id: 'pp1', label: 'Perpus Pelita', value: 245_800, unit: 'eks', sticker: 'assets/stickers/perpustakaan.png' },
      { id: 'pp2', label: 'Perpus Cendekia', value: 612_450, unit: 'eks', sticker: 'assets/stickers/buku.png' },
      { id: 'pp3', label: 'Perpus Nusantara', value: 840_120, unit: 'eks', sticker: 'assets/stickers/perpustakaan.png' },
      { id: 'pp4', label: 'Perpus Merdeka', value: 405_090, unit: 'eks', sticker: 'assets/stickers/buku.png' },
    ],
  },
  wisata: {
    id: 'wisata',
    title: 'Pengunjung Wisata Nusantara / Bulan (orang)',
    unit: 'org',
    cards: [
      { id: 'ws1', label: 'Candi Borobudur', value: 315_400, unit: 'org', sticker: 'assets/stickers/wisata.png' },
      { id: 'ws2', label: 'Taman Mini', value: 480_250, unit: 'org', sticker: 'assets/stickers/peta.png' },
      { id: 'ws3', label: 'Pantai Kuta', value: 765_900, unit: 'org', sticker: 'assets/stickers/wisata.png' },
      { id: 'ws4', label: 'Kawah Putih', value: 198_500, unit: 'org', sticker: 'assets/stickers/peta.png' },
    ],
  },
  bebas: {
    id: 'bebas',
    title: 'Input Bebas (3–5 Bilangan)',
    unit: '',
    cards: [
      { id: 'bb1', label: 'Kartu A', value: 350_000, unit: '', sticker: 'assets/stickers/celengan.png' },
      { id: 'bb2', label: 'Kartu B', value: 125_750, unit: '', sticker: 'assets/stickers/buku.png' },
      { id: 'bb3', label: 'Kartu C', value: 890_400, unit: '', sticker: 'assets/stickers/sepeda.png' },
      { id: 'bb4', label: 'Kartu D', value: 405_070, unit: '', sticker: 'assets/stickers/tas.png' },
    ],
  },
};

export const KOPERASI_ITEMS: KoperasiItem[] = [
  { id: 'k_sepatu', name: 'Sepatu Sekolah', price: 185_000, sticker: 'assets/stickers/sepatu.png' },
  { id: 'k_tas', name: 'Tas Ransel', price: 145_000, sticker: 'assets/stickers/tas.png' },
  { id: 'k_buku', name: 'Paket Buku Tulis', price: 48_500, sticker: 'assets/stickers/buku.png' },
  { id: 'k_raket', name: 'Raket & Kok', price: 120_000, sticker: 'assets/stickers/raket.png' },
  { id: 'k_beras', name: 'Beras 5 kg', price: 72_500, sticker: 'assets/stickers/beras.png' },
  { id: 'k_sembako', name: 'Paket Sembako', price: 115_000, sticker: 'assets/stickers/sembako.png' },
  { id: 'k_pensil', name: 'Kotak Pensil', price: 34_000, sticker: 'assets/stickers/kotak_pensil.png' },
  { id: 'k_sepeda', name: 'Sepeda Anak', price: 485_000, sticker: 'assets/stickers/sepeda.png' },
];

export const OPERATION_PRESETS: {
  id: string;
  op: OperationType;
  label: string;
  a: number;
  b: number;
}[] = [
  { id: 'add_kas', op: 'add', label: 'Patungan Dana Kelas (485.750 + 264.500)', a: 485_750, b: 264_500 },
  { id: 'sub_zeros', op: 'sub', label: 'Pinjam Melintasi Nol (500.000 − 124.750)', a: 500_000, b: 124_750 },
  { id: 'mul_tabungan', op: 'mul', label: 'Tabungan Bulanan (12.500 × 16)', a: 12_500, b: 16 },
  { id: 'mul_area', op: 'mul', label: 'Model Luas (2.450 × 25)', a: 2_450, b: 25 },
  { id: 'div_sembako', op: 'div', label: 'Bagi Rata Paket (648.000 ÷ 4)', a: 648_000, b: 4 },
  { id: 'div_koperasi', op: 'div', label: 'Pembagi 2 Digit (156.250 ÷ 25)', a: 156_250, b: 25 },
];
