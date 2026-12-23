/* ============================================================================
 * KeluargaCeria core (PRD §3): who am I, my card, love at home, my story.
 * Everything here is plain data and sentences; nothing is ever sent anywhere.
 * ========================================================================== */

/* ------------------------------------------------- 1. identity */
export type BagianId = 'lengkap' | 'panggilan' | 'umur' | 'alamat';
export const SEMUA_BAGIAN: BagianId[] = ['lengkap', 'panggilan', 'umur', 'alamat'];
export interface Identitas { lengkap: string; panggilan: string; umur: number; alamat: string }
export type TemanId = 'budi' | 'siti';
export const TEMAN: Record<TemanId, Identitas> = {
  budi: { lengkap: 'Budi Santoso', panggilan: 'Budi', umur: 7, alamat: 'Jalan Melati No. 5' },
  siti: { lengkap: 'Siti Aisyah Putri', panggilan: 'Siti', umur: 6, alamat: 'Jalan Kenanga No. 12' },
};
export const BAGIAN: Record<BagianId, { nama: string; arti: string; penting: string }> = {
  lengkap: { nama: 'Nama Lengkap', arti: 'Nama lengkap adalah nama utuh kita, seperti di akta lahir dan rapor.', penting: 'Dipakai di sekolah dan di surat penting.' },
  panggilan: { nama: 'Nama Panggilan', arti: 'Nama panggilan adalah nama singkat yang dipakai teman dan keluarga.', penting: 'Teman jadi mudah menyapa kita.' },
  umur: { nama: 'Umur', arti: 'Umur menunjukkan sudah berapa tahun usia kita.', penting: 'Setiap ulang tahun, umur kita bertambah satu.' },
  alamat: { nama: 'Alamat Rumah', arti: 'Alamat adalah nama jalan, desa, atau kota tempat rumah kita berada.', penting: 'Kalau tersesat, kita bisa memberi tahu alamat rumah kepada polisi atau guru.' },
};
const rapi = (t: string) => t.trim().replace(/\s+/g, ' ').replace(/[.\s]+$/, '');
/** The sentence with which a child tells one part; empty when the part is empty. */
export function kalimatBagian(b: BagianId, d: Identitas): string {
  if (b === 'umur') return `Umurku ${d.umur} tahun.`;
  const t = rapi(d[b]);
  if (!t) return '';
  return b === 'lengkap' ? `Namaku ${t}.` : b === 'panggilan' ? `Panggil saja aku ${t}.` : `Rumahku di ${t}.`;
}
export const perkenalan = (d: Identitas): string[] => ['Halo, teman-teman!', ...SEMUA_BAGIAN.map((b) => kalimatBagian(b, d)).filter(Boolean), 'Senang berkenalan denganmu!'];
/** Which part a sentence of the introduction tells. */
export const bagianKalimat = (d: Identitas, i: number): BagianId | null => ([null, ...SEMUA_BAGIAN.filter((b) => kalimatBagian(b, d)), null] as Array<BagianId | null>)[i] ?? null;

/* ------------------------------------------------- reading along, word by word */
export const kata = (k: string) => k.split(' ').filter(Boolean);
/** How a written word is spoken. */
export const lafal = (k: string) => k.replace(/^Jl\.?$/i, 'Jalan').replace(/^Gg\.?$/i, 'Gang').replace(/^No\.?$/i, 'nomor');
/** Start of every word and the end of the sentence in ms, for voices that do not report where they are. */
export function jadwalKata(k: string): number[] {
  const out = [0];
  for (const w of kata(k)) out.push(out[out.length - 1] + 210 + 58 * lafal(w).replace(/[^\p{L}\p{N}]/gu, '').length + (/[,.!?]$/.test(w) && !/^(No|Jl|Gg)\.$/i.test(w) ? 160 : 0));
  return out;
}
/** The word that is being spoken at character `c` of the spoken sentence. */
export function kataDi(k: string, c: number): number {
  let n = 0;
  const w = kata(k).map(lafal);
  for (let i = 0; i < w.length; i++) {
    n += w[i].length + 1;
    if (c < n) return i;
  }
  return w.length - 1;
}

/* ------------------------------------------------- 2. my card */
export type AvatarId = 'budi' | 'siti' | 'rani' | 'dimas' | 'jojo' | 'lala' | 'mei' | 'tono';
/** Neutral descriptions: the child chooses who looks like them. */
export const AVATAR: Record<AvatarId, string> = { budi: 'Seragam & dasi', siti: 'Hijab putih', rani: 'Kuncir dua', dimas: 'Berkacamata', jojo: 'Rambut keriting', lala: 'Rambut panjang', mei: 'Rambut pendek', tono: 'Bertopi merah' };
export const SEMUA_AVATAR = Object.keys(AVATAR) as AvatarId[];
export type BingkaiId = 'biru' | 'pink' | 'hijau' | 'kuning';
export const BINGKAI: Record<BingkaiId, { nama: string; warna: string; tua: string; muda: string }> = {
  biru: { nama: 'Biru', warna: '#4a90e2', tua: '#1f5698', muda: '#e6f1fd' },
  pink: { nama: 'Merah Muda', warna: '#f07fa8', tua: '#a83a66', muda: '#fdebf2' },
  hijau: { nama: 'Hijau', warna: '#4fae6a', tua: '#23703b', muda: '#e8f6ec' },
  kuning: { nama: 'Kuning', warna: '#f2b632', tua: '#8a5c00', muda: '#fff6dc' },
};
export const SEMUA_BINGKAI = Object.keys(BINGKAI) as BingkaiId[];
export type StikerId = 'bola' | 'buku' | 'kucing' | 'bintang' | 'bunga';
export const STIKER: Record<StikerId, { nama: string; suka: string }> = {
  bola: { nama: 'Bola', suka: 'bermain bola' }, buku: { nama: 'Buku', suka: 'membaca buku' }, kucing: { nama: 'Kucing', suka: 'bermain dengan kucing' }, bintang: { nama: 'Bintang', suka: 'melihat bintang' }, bunga: { nama: 'Bunga', suka: 'merawat bunga' },
};
export const SEMUA_STIKER = Object.keys(STIKER) as StikerId[];
export const [UMUR_MIN, UMUR_MAKS, MAKS_STIKER] = [5, 9, 3];
export const jepitUmur = (n: number) => Math.min(UMUR_MAKS, Math.max(UMUR_MIN, Math.round(n)));
/** Three places on the card; a taken place gives way, the same sticker is never there twice. */
export function tempelStiker(lama: Array<StikerId | null>, s: StikerId, ke?: number): Array<StikerId | null> {
  const isi = lama.map((x) => (x === s ? null : x));
  const i = ke ?? isi.indexOf(null);
  if (i < 0 || i >= MAKS_STIKER) return lama;
  isi[i] = s;
  return isi;
}
export const lepasStiker = (lama: Array<StikerId | null>, s: StikerId) => lama.map((x) => (x === s ? null : x));
/** Fields that are still empty. */
export const kosong = (d: Identitas): BagianId[] => SEMUA_BAGIAN.filter((b) => b !== 'umur' && !rapi(d[b]));

/* ------------------------------------------------- 3. the house */
export type RuangId = 'tamu' | 'makan' | 'tidur' | 'halaman';
export const SEMUA_RUANG: RuangId[] = ['tamu', 'makan', 'tidur', 'halaman'];
export const RUANG: Record<RuangId, { nama: string; sayang: string; rasa: string; acuh: string; rasaAcuh: string }> = {
  tamu: { nama: 'Ruang Tamu', sayang: 'Ayah dan Ibu memeluk anak yang pulang sekolah.', rasa: 'Aman dan disayang', acuh: 'Anak pulang sekolah, tetapi tidak ada yang menyapa.', rasaAcuh: 'Sedih dan sendirian' },
  makan: { nama: 'Meja Makan', sayang: 'Semua membantu menyiapkan makanan, lalu makan bersama.', rasa: 'Rukun dan bahagia', acuh: 'Semua sibuk sendiri dan tidak saling bicara.', rasaAcuh: 'Sepi dan kesal' },
  tidur: { nama: 'Kamar Tidur', sayang: 'Ibu merawat Adik yang sakit dan membacakan buku.', rasa: 'Saling peduli', acuh: 'Adik sakit, tetapi tidak ada yang menemani.', rasaAcuh: 'Takut dan sedih' },
  halaman: { nama: 'Halaman Rumah', sayang: 'Kami bermain dan menyapu halaman bersama.', rasa: 'Kompak dan saling menghormati', acuh: 'Kakak dan Adik berebut bola dan bertengkar.', rasaAcuh: 'Marah dan kecewa' },
};
export const PENTING = 'Kasih sayang membuat keluarga rukun, aman, dan bahagia.';

/* ------------------------------------------------- 4. my story */
export type AnggotaId = 'ayah' | 'ibu' | 'kakak' | 'adik' | 'kakek' | 'nenek';
export const ANGGOTA: Record<AnggotaId, string> = { ayah: 'Ayah', ibu: 'Ibu', kakak: 'Kakak', adik: 'Adik', kakek: 'Kakek', nenek: 'Nenek' };
export const SEMUA_ANGGOTA = Object.keys(ANGGOTA) as AnggotaId[];
export const MAKS_ANGGOTA = 3;
export type MomenId = 'belajar' | 'main' | 'peluk' | 'masak' | 'rawat' | 'jalan';
export const MOMEN: Record<MomenId, { nama: string; kalimat: (x: string) => string }> = {
  belajar: { nama: 'Membantu belajar', kalimat: (x) => `${x} membantuku belajar.` },
  main: { nama: 'Bermain bersama', kalimat: (x) => `Aku bermain bersama ${x}.` },
  peluk: { nama: 'Memeluk', kalimat: (x) => `${x} memelukku dengan hangat.` },
  masak: { nama: 'Memasak bersama', kalimat: (x) => `Aku memasak bersama ${x}.` },
  rawat: { nama: 'Merawat saat sakit', kalimat: (x) => `${x} merawatku saat aku sakit.` },
  jalan: { nama: 'Jalan-jalan', kalimat: (x) => `Aku jalan-jalan bersama ${x}.` },
};
export const SEMUA_MOMEN = Object.keys(MOMEN) as MomenId[];
export type RasaId = 'senang' | 'bangga' | 'bersyukur' | 'nyaman';
export const RASA: Record<RasaId, { nama: string; warna: string }> = { senang: { nama: 'Senang', warna: '#f5b52e' }, bangga: { nama: 'Bangga', warna: '#e2653f' }, bersyukur: { nama: 'Bersyukur', warna: '#5aa469' }, nyaman: { nama: 'Nyaman', warna: '#6f9bd6' } };
export const SEMUA_RASA = Object.keys(RASA) as RasaId[];
export interface Cerita { anggota: AnggotaId[]; momen: MomenId | null; rasa: RasaId | null; kalimat: string }
export const daftar = (n: string[]) => (n.length < 2 ? (n[0] ?? '') : n.length === 2 ? `${n[0]} dan ${n[1]}` : `${n.slice(0, -1).join(', ')}, dan ${n[n.length - 1]}`);
/** Taps a member in or out; always in family order. */
export function gantiAnggota(a: AnggotaId[], x: AnggotaId): AnggotaId[] {
  if (a.includes(x)) return a.filter((y) => y !== x);
  if (a.length >= MAKS_ANGGOTA) return a;
  return SEMUA_ANGGOTA.filter((y) => y === x || a.includes(y));
}
export type Panel = 1 | 2 | 3;
export function kalimatPanel(p: Panel, c: Cerita): string {
  const siapa = daftar(c.anggota.map((a) => ANGGOTA[a]));
  if (p === 1) return siapa ? `Ini aku bersama ${siapa}.` : '';
  if (p === 2) return siapa && c.momen ? MOMEN[c.momen].kalimat(siapa) : '';
  return c.rasa ? `Aku merasa ${RASA[c.rasa].nama.toLowerCase()}.` : '';
}
export const siap = (c: Cerita) => ([1, 2, 3] as Panel[]).every((p) => kalimatPanel(p, c));
export function ceritaUtuh(c: Cerita): string[] {
  const own = c.kalimat.trim().replace(/\s+/g, ' ');
  return [...([1, 2, 3] as Panel[]).map((p) => kalimatPanel(p, c)).filter(Boolean), ...(own ? [/[.!?]$/.test(own) ? own : `${own}.`] : [])];
}
