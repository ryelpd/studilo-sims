import type { DiceEventChoice, DuelPreset, ThemePackId, ThemeStickerItem } from '../types/probability';

export function assetUrl(relPath: string): string {
  const clean = relPath.replace(/^\/+/, '');
  const base = import.meta.env.BASE_URL || '/';
  return `${base.endsWith('/') ? base : `${base}/`}assets/${clean}`;
}

export const THEME_PACKS: Record<
  ThemePackId,
  { id: ThemePackId; label: string; items: ThemeStickerItem[] }
> = {
  hewan_nusantara: {
    id: 'hewan_nusantara',
    label: 'Hewan Nusantara',
    items: [
      { id: 'komodo', label: 'Komodo', color: '#dc2626', pattern: 'star', stickerPath: 'stickers/hewan_1.png' },
      { id: 'orangutan', label: 'Orangutan', color: '#2563eb', pattern: 'circle', stickerPath: 'stickers/hewan_2.png' },
      { id: 'cenderawasih', label: 'Cenderawasih', color: '#eab308', pattern: 'bolt', stickerPath: 'stickers/hewan_3.png' },
      { id: 'badak', label: 'Badak Jawa', color: '#16a34a', pattern: 'diamond', stickerPath: 'stickers/hewan_4.png' },
      { id: 'harimau', label: 'Harimau', color: '#ea580c', pattern: 'triangle', stickerPath: 'stickers/hewan_5.png' },
      { id: 'rafflesia', label: 'Rafflesia', color: '#db2777', pattern: 'heart', stickerPath: 'stickers/hewan_6.png' },
    ],
  },
  jajanan_pasar: {
    id: 'jajanan_pasar',
    label: 'Jajanan Pasar',
    items: [
      { id: 'klepon', label: 'Klepon', color: '#16a34a', pattern: 'circle', stickerPath: 'stickers/jajanan_1.png' },
      { id: 'lapis', label: 'Kue Lapis', color: '#db2777', pattern: 'star', stickerPath: 'stickers/jajanan_2.png' },
      { id: 'onde', label: 'Onde-Onde', color: '#eab308', pattern: 'diamond', stickerPath: 'stickers/jajanan_3.png' },
      { id: 'mangkok', label: 'Kue Mangkok', color: '#dc2626', pattern: 'heart', stickerPath: 'stickers/jajanan_4.png' },
      { id: 'martabak', label: 'Martabak', color: '#ea580c', pattern: 'bolt', stickerPath: 'stickers/jajanan_5.png' },
      { id: 'dadar', label: 'Dadar Gulung', color: '#2563eb', pattern: 'triangle', stickerPath: 'stickers/jajanan_6.png' },
    ],
  },
  planet_roket: {
    id: 'planet_roket',
    label: 'Planet & Roket',
    items: [
      { id: 'roket', label: 'Roket', color: '#dc2626', pattern: 'bolt', stickerPath: 'stickers/angkasa_1.png' },
      { id: 'saturnus', label: 'Saturnus', color: '#eab308', pattern: 'circle', stickerPath: 'stickers/angkasa_2.png' },
      { id: 'bintang', label: 'Bintang', color: '#f59e0b', pattern: 'star', stickerPath: 'stickers/angkasa_3.png' },
      { id: 'bulan', label: 'Bulan Sabit', color: '#2563eb', pattern: 'heart', stickerPath: 'stickers/angkasa_4.png' },
      { id: 'bumi', label: 'Bumi', color: '#16a34a', pattern: 'diamond', stickerPath: 'stickers/angkasa_5.png' },
      { id: 'astronaut', label: 'Astronaut', color: '#7c3aed', pattern: 'triangle', stickerPath: 'stickers/angkasa_6.png' },
    ],
  },
};

export const DUEL_PRESETS: DuelPreset[] = [
  {
    id: 'jangan_tertipu',
    title: 'Jangan Tertipu Jumlah!',
    subtitle: 'Stan A (2 Emas + 2 Abu = 2/4) vs Stan B (3 Emas + 9 Abu = 3/12)',
    mode: 'gacha',
    standA: { label: 'Stan A (2/4)', targetCount: 2, otherCount: 2 },
    standB: { label: 'Stan B (3/12)', targetCount: 3, otherCount: 9 },
    lesson: 'Walau Stan B punya 3 bola emas, bagian emasnya hanya 1/4, sedangkan Stan A separuhnya (1/2)!',
  },
  {
    id: 'roda_adil_vs_timpang',
    title: 'Roda Seimbang vs Roda Raksasa',
    subtitle: 'Stan A (4 Emas / 8) vs Stan B (4 Emas / 12)',
    mode: 'wheel',
    standA: { label: 'Stan A (4/8)', targetCount: 4, otherCount: 4 },
    standB: { label: 'Stan B (4/12)', targetCount: 4, otherCount: 8 },
    lesson: 'Jumlah juring emas sama-sama 4, tetapi keseluruhan juring Stan A lebih sedikit sehingga peluangnya lebih besar.',
  },
  {
    id: 'sama_peluang',
    title: 'Sama Besar meski Beda Jumlah',
    subtitle: 'Stan A (1 Emas + 1 Abu = 1/2) vs Stan B (4 Emas + 4 Abu = 4/8)',
    mode: 'gacha',
    standA: { label: 'Stan A (1/2)', targetCount: 1, otherCount: 1 },
    standB: { label: 'Stan B (4/8)', targetCount: 4, otherCount: 4 },
    lesson: 'Keduanya sama-sama separuh isi tabung (50%), sehingga peluang menangnya seimbang!',
  },
  {
    id: 'hadiah_langka',
    title: 'Hadiah Langka vs Sering Muncul',
    subtitle: 'Stan A (5 Emas + 1 Abu) vs Stan B (1 Emas + 5 Abu)',
    mode: 'gacha',
    standA: { label: 'Stan A (5/6)', targetCount: 5, otherCount: 1 },
    standB: { label: 'Stan B (1/6)', targetCount: 1, otherCount: 5 },
    lesson: 'Stan A berada di tingkat Lebih Mungkin, sedangkan Stan B berada di tingkat Kurang Mungkin.',
  },
];

export const DICE_EVENT_PAIRS: { id: string; title: string; a: DiceEventChoice; b: DiceEventChoice }[] = [
  {
    id: 'genap_vs_enam',
    title: 'Angka Genap (2,4,6) vs Angka 6 Saja',
    a: { id: 'genap', label: 'Genap (2, 4, 6)', faces: [2, 4, 6], color: '#2563eb' },
    b: { id: 'enam', label: 'Hanya Angka 6', faces: [6], color: '#dc2626' },
  },
  {
    id: 'gt2_vs_lt3',
    title: 'Lebih dari 2 (3,4,5,6) vs Kurang dari 3 (1,2)',
    a: { id: 'gt2', label: 'Lebih dari 2 (3–6)', faces: [3, 4, 5, 6], color: '#16a34a' },
    b: { id: 'lt3', label: 'Kurang dari 3 (1–2)', faces: [1, 2], color: '#ea580c' },
  },
];
