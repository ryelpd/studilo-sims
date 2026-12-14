import type { TexId } from '../components/three/textures';

/* ============================================================================
 * Horizon tanah O-A-B-C-R: data visual + fungsi ekologis (Modul 1 & 2).
 * ========================================================================== */

export type HorizonId = 'O' | 'A' | 'B' | 'C' | 'R';

export interface HorizonInfo {
  id: HorizonId;
  name: string;
  alias: string;
  tex: TexId;
  color: string;
  /** label colour (UI) */
  ui: string;
  /** warna, butiran, akar, fungsi */
  warna: string;
  butiran: string;
  akar: string;
  fungsi: string;
  organisme: string;
}

export const HORIZONS: HorizonInfo[] = [
  {
    id: 'O',
    name: 'Horizon O',
    alias: 'Serasah & Humus',
    tex: 'horizon_o',
    color: '#ffffff',
    ui: '#3f2a1a',
    warna: 'Cokelat tua hingga hitam',
    butiran: 'Bahan organik: daun gugur, ranting lapuk, humus',
    akar: 'Akar serabut halus',
    fungsi: 'Sumber hara utama dan pelindung kelembapan tanah.',
    organisme: 'Sangat padat: jamur, bakteri pengurai, serangga, cacing.',
  },
  {
    id: 'A',
    name: 'Horizon A',
    alias: 'Topsoil / Lapisan Atas',
    tex: 'horizon_a',
    color: '#ffffff',
    ui: '#5b3a1e',
    warna: 'Cokelat gelap (campuran mineral + humus)',
    butiran: 'Remah, gembur, banyak pori',
    akar: 'Sebagian besar akar tanaman',
    fungsi: 'Zona paling subur: akar menyerap air dan mineral, pusat aktivitas organisme tanah.',
    organisme: 'Padat: cacing tanah, arthropoda, mikoriza, bakteri.',
  },
  {
    id: 'B',
    name: 'Horizon B',
    alias: 'Subsoil / Lapisan Bawah',
    tex: 'horizon_b',
    color: '#ffffff',
    ui: '#a0522d',
    warna: 'Lebih terang, kemerahan / kekuningan',
    butiran: 'Padat, kaya liat & besi hasil pencucian (iluviasi)',
    akar: 'Akar tunggang tanaman keras',
    fungsi: 'Menampung mineral yang tercuci dari atas; jangkar akar pohon.',
    organisme: 'Sedikit: bakteri dan akar dalam.',
  },
  {
    id: 'C',
    name: 'Horizon C',
    alias: 'Regolit / Bahan Induk Terlapuk',
    tex: 'horizon_c',
    color: '#ffffff',
    ui: '#78716c',
    warna: 'Abu-abu kecokelatan',
    butiran: 'Pecahan batuan induk yang mulai lapuk',
    akar: 'Hampir tidak terjangkau akar',
    fungsi: 'Bahan baku pembentukan tanah di atasnya; miskin bahan organik.',
    organisme: 'Sangat sedikit.',
  },
  {
    id: 'R',
    name: 'Horizon R',
    alias: 'Bedrock / Batuan Induk',
    tex: 'bedrock_r',
    color: '#ffffff',
    ui: '#475569',
    warna: 'Abu-abu batuan',
    butiran: 'Batuan pejal, belum lapuk',
    akar: 'Tidak ada',
    fungsi: 'Dasar profil; sumber mineral jangka panjang lewat pelapukan.',
    organisme: 'Tidak ada.',
  },
];

export const HORIZON_BY_ID = Object.fromEntries(HORIZONS.map((h) => [h.id, h])) as Record<HorizonId, HorizonInfo>;
