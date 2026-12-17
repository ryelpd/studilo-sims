import type { ComparePairId, ComparePairMeta } from '../types/ratio';

export function assetUrl(relPath: string): string {
  const clean = relPath.replace(/^\/+/, '');
  const base = import.meta.env.BASE_URL || '/';
  return `${base.endsWith('/') ? base : `${base}/`}assets/${clean}`;
}

export const AVATARS = {
  pasSenang: 'avatars/pas_senang.png',
  terlaluManis: 'avatars/terlalu_manis.png',
  hambarEncer: 'avatars/hambar_encer.png',
  hematKetemu: 'avatars/hemat_ketemu.png',
} as const;

export const STICKERS = {
  apel: 'stickers/apel_malang.png',
  jeruk: 'stickers/jeruk_nusantara.png',
  basket: 'stickers/bola_basket.png',
  voli: 'stickers/bola_voli.png',
  mangga: 'stickers/bibit_mangga.png',
  kelapa: 'stickers/bibit_kelapa.png',
  sirup: 'stickers/sirup_stroberi.png',
  air: 'stickers/gelas_air.png',
  buku: 'stickers/buku_tulis.png',
  koin: 'stickers/koin_rupiah.png',
  sepeda: 'stickers/sepeda_mini.png',
  skuter: 'stickers/skuter_listrik.png',
  klepon: 'stickers/kue_klepon.png',
  maket: 'stickers/maket_taman.png',
} as const;

export const COMPARE_PAIRS: Record<ComparePairId, ComparePairMeta> = {
  fruit: {
    id: 'fruit',
    title: 'Apel Malang vs Jeruk',
    labelA: 'Apel Malang',
    labelB: 'Jeruk',
    colorA: '#dc2626',
    colorB: '#f59e0b',
    stickerA: STICKERS.apel,
    stickerB: STICKERS.jeruk,
  },
  ball: {
    id: 'ball',
    title: 'Bola Basket vs Bola Voli',
    labelA: 'Bola Basket',
    labelB: 'Bola Voli',
    colorA: '#ea580c',
    colorB: '#2563eb',
    stickerA: STICKERS.basket,
    stickerB: STICKERS.voli,
  },
  seedling: {
    id: 'seedling',
    title: 'Bibit Mangga vs Kelapa',
    labelA: 'Bibit Mangga',
    labelB: 'Bibit Kelapa',
    colorA: '#16a34a',
    colorB: '#65a30d',
    stickerA: STICKERS.mangga,
    stickerB: STICKERS.kelapa,
  },
  cube: {
    id: 'cube',
    title: 'Kubus Biru vs Oranye',
    labelA: 'Kubus Biru',
    labelB: 'Kubus Oranye',
    colorA: '#2e5797',
    colorB: '#f97316',
    stickerA: STICKERS.buku,
    stickerB: STICKERS.koin,
  },
};
