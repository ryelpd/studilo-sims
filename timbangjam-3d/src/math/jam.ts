/* Time of day in minutes after midnight, how the clock shows it and how it is said. */

export const HARI = 1440;
export const putarHari = (t: number) => ((t % HARI) + HARI) % HARI;
const dua = (n: number) => String(n).padStart(2, '0');
/** 07.30 */
export const digital = (t: number) => `${dua(Math.floor(putarHari(t) / 60))}.${dua(Math.round(putarHari(t)) % 60)}`;
/** Turn of the hands in degrees, clockwise from 12. */
export const jarum = (t: number) => ({ pendek: ((t / 60) % 12) * 30, panjang: (t % 60) * 6 });

const SATU = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
export function kata(n: number): string {
  if (n < 12) return SATU[n];
  if (n < 20) return `${SATU[n - 10]} belas`;
  return `${SATU[Math.floor(n / 10)]} puluh${n % 10 ? ` ${SATU[n % 10]}` : ''}`;
}
export type Waktu = 'pagi' | 'siang' | 'sore' | 'malam';
export function bagianHari(t: number): Waktu {
  const j = putarHari(t) / 60;
  return j >= 4 && j < 11 ? 'pagi' : j >= 11 && j < 15 ? 'siang' : j >= 15 && j < 18 ? 'sore' : 'malam';
}
const dua12 = (j: number) => ((j + 11) % 12) + 1;
/** "pukul tujuh pagi", "setengah delapan pagi", "pukul tujuh lewat lima belas menit pagi" */
export function sebut(t: number, denganHari = true): string {
  const v = Math.round(putarHari(t));
  const j = Math.floor(v / 60);
  const m = v % 60;
  const h = denganHari ? ` ${bagianHari(v)}` : '';
  if (m === 30) return `setengah ${kata(dua12(j + 1))}${h}`;
  return `pukul ${kata(dua12(j))}${m ? ` lewat ${kata(m)} menit` : ''}${h}`;
}
/** The other name of a half hour: "pukul tujuh lewat tiga puluh menit". */
export const sebutLewat = (t: number) => `pukul ${kata(dua12(Math.floor(putarHari(t) / 60)))} lewat ${kata(Math.round(t) % 60)} menit`;
/** Do a clock with hands and a written time agree? The hands do not know morning from evening. */
export const cocok = (a: number, b: number) => putarHari(a) % 720 === putarHari(b) % 720;
export const kePas = (t: number, langkah: number) => putarHari(Math.round(t / langkah) * langkah);
/** Shortest turn (in minutes) from one position of the minute hand to another. */
export const selisihMenit = (dari: number, ke: number) => ((((ke - dari) % 60) + 90) % 60) - 30;

/* --- activities ------------------------------------------------------------- */
export type KegiatanId = 'bangun' | 'gigi' | 'sarapan' | 'sekolah' | 'makan' | 'membaca' | 'bola' | 'gambar' | 'renang' | 'kelompok' | 'belajar' | 'tidur';
export const KEGIATAN: Record<KegiatanId, { nama: string; mulai: number; lama: number }> = {
  bangun: { nama: 'Bangun tidur', mulai: 300, lama: 0 },
  gigi: { nama: 'Gosok gigi', mulai: 330, lama: 5 },
  sarapan: { nama: 'Sarapan', mulai: 360, lama: 30 },
  sekolah: { nama: 'Sekolah', mulai: 420, lama: 300 },
  makan: { nama: 'Makan siang', mulai: 720, lama: 30 },
  kelompok: { nama: 'Belajar bersama', mulai: 480, lama: 120 },
  renang: { nama: 'Berenang', mulai: 780, lama: 120 },
  membaca: { nama: 'Membaca', mulai: 900, lama: 60 },
  bola: { nama: 'Bermain bola', mulai: 900, lama: 120 },
  gambar: { nama: 'Menggambar', mulai: 960, lama: 60 },
  belajar: { nama: 'Belajar', mulai: 1140, lama: 90 },
  tidur: { nama: 'Tidur malam', mulai: 1260, lama: 0 },
};
/** The day of the child, for the clock. */
export const SEHARI: KegiatanId[] = ['bangun', 'sarapan', 'sekolah', 'makan', 'membaca', 'bola', 'belajar', 'tidur'];
const JADWAL: Array<[number, KegiatanId]> = [[300, 'bangun'], [360, 'sarapan'], [420, 'sekolah'], [720, 'makan'], [840, 'membaca'], [930, 'bola'], [1080, 'belajar'], [1260, 'tidur']];
/** What the child is doing at this time. */
export function sedang(t: number): KegiatanId {
  let k: KegiatanId = 'tidur';
  for (const [m, id] of JADWAL) if (putarHari(t) >= m) k = id;
  return k;
}
export const DIBANDING: KegiatanId[] = ['gigi', 'sarapan', 'sekolah', 'kelompok', 'makan', 'renang', 'membaca', 'bola', 'gambar', 'belajar'];
export function lamanya(m: number, sebutan = false): string {
  const n = (x: number) => (sebutan ? kata(x) : String(x));
  const [j, s] = [Math.floor(m / 60), m % 60];
  return [j && `${n(j)} jam`, s && `${n(s)} menit`].filter(Boolean).join(' ') || '0 menit';
}
export function kalimatLama(a: KegiatanId, b: KegiatanId): string {
  const [x, y] = [KEGIATAN[a], KEGIATAN[b]];
  if (x.lama === y.lama) return `${x.nama} sama lama dengan ${y.nama.toLowerCase()}.`;
  const [p, q] = x.lama > y.lama ? [x, y] : [y, x];
  return `${p.nama} lebih lama daripada ${q.nama.toLowerCase()}.`;
}
export type UrutLamaId = 'pagi' | 'sore' | 'hari';
export const URUT_LAMA: Record<UrutLamaId, { nama: string; isi: [KegiatanId, KegiatanId, KegiatanId] }> = {
  pagi: { nama: 'Kegiatan pagi', isi: ['sarapan', 'sekolah', 'gigi'] },
  sore: { nama: 'Kegiatan sore', isi: ['bola', 'makan', 'gambar'] },
  hari: { nama: 'Belajar & bermain', isi: ['belajar', 'membaca', 'renang'] },
};
/** Seconds that a time-lapse takes, and the minute that is shown after `s` seconds. */
export const lamaTayang = (maks: number) => 3.4 + Math.min(2.6, maks / 90);
export function menitTayang(s: number, maks: number): number {
  const u = Math.max(0, Math.min(1, s / lamaTayang(maks)));
  // gentle start and stop, even pace in between
  const e = 0.14;
  const v = 1 / (1 - e);
  const f = u < e ? (v * u * u) / (2 * e) : u > 1 - e ? 1 - (v * (1 - u) ** 2) / (2 * e) : v * (u - e / 2);
  return f * maks;
}
