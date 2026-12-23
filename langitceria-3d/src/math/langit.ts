/* ============================================================================
 * The day: what the sky shows at every hour, and what we do in the morning, at
 * noon, in the afternoon and at night. Hours run from 0 to 24.
 * ========================================================================== */

export type Waktu = 'pagi' | 'siang' | 'sore' | 'malam';
export const SEMUA_WAKTU: Waktu[] = ['pagi', 'siang', 'sore', 'malam'];
/** First hour of each part of the day; the night ends at five. */
const MULAI: Record<Waktu, number> = { pagi: 5, siang: 10, sore: 15, malam: 18.4 };
const AKHIR = 29;
/** The hour that stands for each part, and its colour. */
export const WAKTU: Record<Waktu, { nama: string; jam: number; warna: string; tua: string; kalimat: string }> = {
  pagi: { nama: 'Pagi', jam: 7.5, warna: '#ffd75e', tua: '#94650a', kalimat: 'Pagi hari. Matahari terbit di timur dan langit mulai terang.' },
  siang: { nama: 'Siang', jam: 12, warna: '#79c4f2', tua: '#1f648f', kalimat: 'Siang hari. Matahari tinggi, langit biru dan terang.' },
  sore: { nama: 'Sore', jam: 16.9, warna: '#ffa869', tua: '#a34e12', kalimat: 'Sore hari. Matahari condong ke barat dan langit menjadi jingga.' },
  malam: { nama: 'Malam', jam: 22.2, warna: '#b3a2e6', tua: '#533f96', kalimat: 'Malam hari. Langit gelap, bulan dan bintang terlihat.' },
};
export const putar24 = (j: number) => ((j % 24) + 24) % 24;
export function waktuDari(j: number): Waktu {
  const h = putar24(j);
  return h < MULAI.pagi || h >= MULAI.malam ? 'malam' : h >= MULAI.sore ? 'sore' : h >= MULAI.siang ? 'siang' : 'pagi';
}
/** Place on the time rail, 0…1: every part of the day has a quarter of it. */
export function keRel(j: number) {
  const h = putar24(j) < MULAI.pagi ? putar24(j) + 24 : putar24(j);
  const i = SEMUA_WAKTU.indexOf(waktuDari(j));
  const [a, b] = [MULAI[SEMUA_WAKTU[i]], i < 3 ? MULAI[SEMUA_WAKTU[i + 1]] : AKHIR];
  return (i + (h - a) / (b - a)) / 4;
}
export function dariRel(u: number) {
  const v = Math.min(0.9999, Math.max(0, u)) * 4;
  const i = Math.floor(v);
  const [a, b] = [MULAI[SEMUA_WAKTU[i]], i < 3 ? MULAI[SEMUA_WAKTU[i + 1]] : AKHIR];
  return putar24(a + (v - i) * (b - a));
}
const halus = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** 0 = full daylight, 1 = night. */
export const gelap = (j: number) => {
  const h = putar24(j);
  return 1 - halus(h, 4.1, 5.8) * (1 - halus(h, 17.7, 19));
};
/** Warm light around sunrise and sunset. */
export const senja = (j: number) => {
  const h = putar24(j);
  return Math.max(halus(h, 4.2, 5.4) * (1 - halus(h, 6.4, 8.4)), halus(h, 15.6, 17.3) * (1 - halus(h, 18, 19)));
};
/** Angle on the arc of the sky: 0 rises in the east (left), π sets in the west; below 0 or above π it is under the horizon. */
export const sudutMatahari = (j: number) => ((putar24(j) - 5.8) / 12.3) * Math.PI;
export const sudutBulan = (j: number) => {
  const h = putar24(j) < 12 ? putar24(j) + 24 : putar24(j);
  return ((h - 18.2) / 11.4) * Math.PI;
};
/** The other way round: the finger on the arc → hour. */
export const jamMatahari = (a: number) => putar24(5.8 + (a / Math.PI) * 12.3);
export const jamBulan = (a: number) => putar24(18.2 + (a / Math.PI) * 11.4);
const terbit = (a: number) => a > -0.02 && a < Math.PI + 0.02;

/* --- things in the sky ---------------------------------------------------------- */
export type LangitId = 'matahari' | 'awan' | 'bulan' | 'bintang';
export const SEMUA_LANGIT: LangitId[] = ['matahari', 'awan', 'bulan', 'bintang'];
export const LANGIT: Record<LangitId, { nama: string; kapan: string; kalimat: string; tahu: string }> = {
  matahari: { nama: 'Matahari', kapan: 'siang hari', kalimat: 'Matahari bersinar terang dan membuat bumi hangat.', tahu: 'Jangan menatap matahari langsung, ya. Mata kita bisa sakit.' },
  awan: { nama: 'Awan', kapan: 'siang hari', kalimat: 'Awan terlihat putih di langit yang terang.', tahu: 'Malam hari awan juga ada, tetapi sulit terlihat karena gelap.' },
  bulan: { nama: 'Bulan', kapan: 'malam hari', kalimat: 'Bulan terlihat terang di malam hari.', tahu: 'Bulan memantulkan cahaya matahari. Kadang bulan juga terlihat di siang hari.' },
  bintang: { nama: 'Bintang', kapan: 'malam hari', kalimat: 'Bintang berkelip di langit malam.', tahu: 'Siang hari bintang tetap ada, tetapi tidak terlihat karena langit sangat terang.' },
};
export function tampak(j: number): LangitId[] {
  const g = gelap(j);
  return [...(terbit(sudutMatahari(j)) ? (['matahari'] as const) : []), ...(g < 0.6 ? (['awan'] as const) : []), ...(terbit(sudutBulan(j)) && g > 0.4 ? (['bulan'] as const) : []), ...(g > 0.6 ? (['bintang'] as const) : [])];
}
export type Bentuk = 'sabit' | 'setengah' | 'purnama';
export const BENTUK: Record<Bentuk, { nama: string; kalimat: string }> = {
  sabit: { nama: 'Sabit', kalimat: 'Bulan sabit. Bentuknya melengkung tipis.' },
  setengah: { nama: 'Setengah', kalimat: 'Bulan setengah. Separuhnya terlihat terang.' },
  purnama: { nama: 'Purnama', kalimat: 'Bulan purnama. Bentuknya bulat penuh.' },
};

/* --- day beside night ------------------------------------------------------------- */
export type Sisi = 'siang' | 'malam';
export type LensaId = 'benda' | 'cahaya' | 'udara' | 'suasana';
export type AmatId = 'matahari' | 'awan' | 'bulan' | 'bintang' | 'terang' | 'gelap' | 'hangat' | 'sejuk' | 'kupu' | 'ayam' | 'hantu' | 'kunang';
export const AMAT: Record<AmatId, { nama: string; sisi: Sisi; kalimat: string }> = {
  matahari: { nama: 'Matahari', sisi: 'siang', kalimat: 'Matahari terlihat pada siang hari.' },
  awan: { nama: 'Awan putih', sisi: 'siang', kalimat: 'Awan putih terlihat jelas pada siang hari.' },
  bulan: { nama: 'Bulan', sisi: 'malam', kalimat: 'Bulan terlihat terang pada malam hari.' },
  bintang: { nama: 'Bintang', sisi: 'malam', kalimat: 'Bintang terlihat pada malam hari.' },
  terang: { nama: 'Langit terang', sisi: 'siang', kalimat: 'Siang hari terang. Kita bisa melihat tanpa lampu.' },
  gelap: { nama: 'Langit gelap', sisi: 'malam', kalimat: 'Malam hari gelap. Kita perlu menyalakan lampu.' },
  hangat: { nama: 'Udara hangat', sisi: 'siang', kalimat: 'Siang hari udara terasa hangat, bahkan panas.' },
  sejuk: { nama: 'Udara sejuk', sisi: 'malam', kalimat: 'Malam hari udara terasa lebih sejuk.' },
  kupu: { nama: 'Kupu-kupu', sisi: 'siang', kalimat: 'Kupu-kupu terbang mencari bunga pada siang hari.' },
  ayam: { nama: 'Ayam', sisi: 'siang', kalimat: 'Ayam mencari makan pada siang hari.' },
  hantu: { nama: 'Burung hantu', sisi: 'malam', kalimat: 'Burung hantu bangun dan mencari makan pada malam hari.' },
  kunang: { nama: 'Kunang-kunang', sisi: 'malam', kalimat: 'Kunang-kunang menyala pada malam hari.' },
};
export const LENSA: Record<LensaId, { nama: string; ajak: string; siang: AmatId[]; malam: AmatId[]; simpulan: string }> = {
  benda: { nama: 'Benda Langit', ajak: 'Apa saja yang terlihat di langit? Ketuk bendanya!', siang: ['matahari', 'awan'], malam: ['bulan', 'bintang'], simpulan: 'Siang ada matahari dan awan. Malam ada bulan dan bintang.' },
  cahaya: { nama: 'Cahaya Langit', ajak: 'Mana yang terang? Mana yang gelap? Ketuk langitnya!', siang: ['terang'], malam: ['gelap'], simpulan: 'Siang terang karena matahari. Malam gelap dan perlu lampu.' },
  udara: { nama: 'Rasa Udara', ajak: 'Mana yang hangat? Mana yang sejuk? Ketuk termometernya!', siang: ['hangat'], malam: ['sejuk'], simpulan: 'Siang terasa hangat. Malam terasa lebih sejuk.' },
  suasana: { nama: 'Suasana', ajak: 'Hewan apa yang terlihat? Ketuk hewannya!', siang: ['kupu', 'ayam'], malam: ['hantu', 'kunang'], simpulan: 'Siang ada kupu-kupu dan ayam. Malam ada burung hantu dan kunang-kunang.' },
};
export const SEMUA_LENSA = Object.keys(LENSA) as LensaId[];
export const lensaSelesai = (l: LensaId, dilihat: AmatId[]) => [...LENSA[l].siang, ...LENSA[l].malam].every((a) => dilihat.includes(a));

/* --- what we do --------------------------------------------------------------------- */
export type KegiatanId = 'bangun' | 'mandi' | 'sarapan' | 'berangkat' | 'belajar' | 'pulang' | 'makansiang' | 'bermain' | 'siram' | 'makanmalam' | 'gigi' | 'tidur';
/** `kalimat` has a sentence for every part of the day that suits the activity; the first one is the usual one. */
export const KEGIATAN: Record<KegiatanId, { nama: string; kerja: string; kalimat: Partial<Record<Waktu, string>> }> = {
  bangun: { nama: 'Bangun tidur', kerja: 'bangun tidur', kalimat: { pagi: 'Pada pagi hari, kita bangun tidur dan meregangkan badan.' } },
  mandi: { nama: 'Mandi', kerja: 'mandi', kalimat: { pagi: 'Pada pagi hari, kita mandi supaya segar.', sore: 'Pada sore hari, kita mandi supaya bersih lagi.' } },
  sarapan: { nama: 'Sarapan', kerja: 'sarapan', kalimat: { pagi: 'Pada pagi hari, kita sarapan sebelum berangkat sekolah.' } },
  berangkat: { nama: 'Berangkat sekolah', kerja: 'berangkat sekolah', kalimat: { pagi: 'Pada pagi hari, kita berangkat ke sekolah.' } },
  belajar: { nama: 'Belajar di kelas', kerja: 'belajar di kelas', kalimat: { siang: 'Pada siang hari, kita masih belajar di kelas.', pagi: 'Pada pagi hari, kita mulai belajar di kelas.' } },
  pulang: { nama: 'Pulang sekolah', kerja: 'pulang sekolah', kalimat: { siang: 'Pada siang hari, kita pulang dari sekolah.' } },
  makansiang: { nama: 'Makan siang', kerja: 'makan siang', kalimat: { siang: 'Pada siang hari, kita makan siang supaya bertenaga.' } },
  bermain: { nama: 'Bermain bersama', kerja: 'bermain bersama teman', kalimat: { sore: 'Pada sore hari, kita bermain bersama teman.' } },
  siram: { nama: 'Menyiram tanaman', kerja: 'menyiram tanaman', kalimat: { sore: 'Pada sore hari, kita menyiram tanaman.', pagi: 'Pada pagi hari, kita menyiram tanaman.' } },
  makanmalam: { nama: 'Makan malam', kerja: 'makan malam', kalimat: { malam: 'Pada malam hari, kita makan malam bersama keluarga.' } },
  gigi: { nama: 'Menggosok gigi', kerja: 'menggosok gigi', kalimat: { malam: 'Pada malam hari, kita menggosok gigi sebelum tidur.', pagi: 'Pada pagi hari, kita menggosok gigi setelah sarapan.' } },
  tidur: { nama: 'Tidur malam', kerja: 'tidur lelap', kalimat: { malam: 'Pada malam hari, kita tidur supaya badan kuat lagi.' } },
};
export const SEMUA_KEGIATAN = Object.keys(KEGIATAN) as KegiatanId[];
export const cocok = (k: KegiatanId, w: Waktu) => KEGIATAN[k].kalimat[w] !== undefined;
export const waktuKegiatan = (k: KegiatanId) => Object.keys(KEGIATAN[k].kalimat) as Waktu[];
export const pilihanWaktu = (w: Waktu) => SEMUA_KEGIATAN.filter((k) => cocok(k, w));
const WAH: Record<Waktu, string> = { pagi: 'Wah, matahari baru saja terbit!', siang: 'Wah, matahari masih tinggi dan terang!', sore: 'Wah, matahari sudah hampir terbenam!', malam: 'Wah, langit sudah gelap!' };
/** A friendly hint, never a mark. */
export const saran = (k: KegiatanId, w: Waktu) => `${WAH[w]} Biasanya kita ${KEGIATAN[k].kerja} pada ${waktuKegiatan(k).join(' atau ')} hari. Yuk, coba pindahkan!`;
