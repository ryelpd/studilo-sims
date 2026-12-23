/* ============================================================================
 * SehatCeria core: what the child can do, in which order, and what is said.
 * No points and no wrong answers: every other choice gets a friendly hint.
 * ========================================================================== */

export type Waktu = 'pagi' | 'siang' | 'sore' | 'malam';
export const SEMUA_WAKTU: Waktu[] = ['pagi', 'siang', 'sore', 'malam'];
export const WAKTU: Record<Waktu, { nama: string; warna: string; tua: string }> = {
  pagi: { nama: 'Pagi', warna: '#ffd75e', tua: '#8a5a00' },
  siang: { nama: 'Siang', warna: '#7cc4f2', tua: '#1b5f94' },
  sore: { nama: 'Sore', warna: '#ffa766', tua: '#a1480c' },
  malam: { nama: 'Malam', warna: '#b3a2e6', tua: '#533f96' },
};
const kunci = <T extends string>(o: Record<T, unknown>) => Object.keys(o) as T[];

/* --- 1A · washing hands ----------------------------------------------------- */
export type LangkahId = 'air' | 'sabun' | 'telapak' | 'punggung' | 'sela' | 'bilas' | 'handuk';
export const LANGKAH: Record<LangkahId, { nama: string; ajak: string; kalimat: string; /** seconds */ lama: number }> = {
  air: { nama: 'Keran', ajak: 'Buka keran airnya dulu, ya!', kalimat: 'Basahi tangan dengan air bersih supaya sabunnya berbusa.', lama: 3 },
  sabun: { nama: 'Sabun', ajak: 'Sekarang ambil sabunnya!', kalimat: 'Pakai sabun. Air saja belum cukup untuk mengusir kuman.', lama: 3.2 },
  telapak: { nama: 'Telapak', ajak: 'Gosok kedua telapak tanganmu!', kalimat: 'Gosok telapak tangan. Busa sabun mengangkat kuman.', lama: 4 },
  punggung: { nama: 'Punggung', ajak: 'Gosok juga punggung tanganmu!', kalimat: 'Gosok punggung tangan. Kuman suka bersembunyi di sini.', lama: 5 },
  sela: { nama: 'Sela Jari', ajak: 'Lalu gosok sela-sela jarimu!', kalimat: 'Gosok sela-sela jari sampai bersih.', lama: 4 },
  bilas: { nama: 'Bilas', ajak: 'Bilas busanya dengan air!', kalimat: 'Bilas sampai busa dan kuman hanyut terbawa air.', lama: 4 },
  handuk: { nama: 'Handuk', ajak: 'Keringkan dengan handuk bersih!', kalimat: 'Keringkan tangan. Kuman mudah pindah lewat tangan basah.', lama: 4 },
};
export const SEMUA_LANGKAH = kunci(LANGKAH);
export const langkahBerikut = (selesai: LangkahId[]): LangkahId | null => SEMUA_LANGKAH.find((l) => !selesai.includes(l)) ?? null;
export type TempatKuman = 'telapak' | 'punggung' | 'sela';
/** Germs on both hands: four in each kind of place. */
export const KUMAN_PER_TEMPAT = 4;
export const kumanSisa = (selesai: LangkahId[]) => (['telapak', 'punggung', 'sela'] as const).filter((t) => !selesai.includes(t)).length * KUMAN_PER_TEMPAT;

/* --- 1B · brushing teeth ---------------------------------------------------- */
export type SisiId = 'depan' | 'atas' | 'bawah' | 'belakang';
export const SISI: Record<SisiId, { nama: string; kalimat: string }> = {
  depan: { nama: 'Depan', kalimat: 'Gosok gigi depan pelan-pelan, naik dan turun.' },
  atas: { nama: 'Atas', kalimat: 'Gosok gigi atas dari gusi ke arah bawah.' },
  bawah: { nama: 'Bawah', kalimat: 'Gosok gigi bawah dari gusi ke arah atas.' },
  belakang: { nama: 'Belakang', kalimat: 'Gosok gigi belakang. Sisa makanan sering terselip di sini.' },
};
export const SEMUA_SISI = kunci(SISI);
/** Ten milk teeth in each jaw; `n` counts from the middle (1) to the back (5). */
export const sisiGigi = (rahang: 'atas' | 'bawah', n: number): SisiId => (n <= 2 ? 'depan' : n === 5 ? 'belakang' : rahang);
export type Gosok = Record<SisiId, number>;
export const gigiBersih = (g: Gosok) => SEMUA_SISI.every((s) => g[s] >= 1);

/* --- 2 · my plate ------------------------------------------------------------ */
export type GolonganId = 'pokok' | 'lauk' | 'sayur' | 'buah';
export const GOLONGAN: Record<GolonganId, { nama: string; warna: string; tua: string; /** part of the plate in degrees, clockwise from the far edge */ dari: number; sampai: number; manfaat: string }> = {
  sayur: { nama: 'Sayuran', warna: '#bfe3a6', tua: '#3b7a2a', dari: 0, sampai: 105, manfaat: 'Sayuran membantu tubuh tetap sehat.' },
  buah: { nama: 'Buah', warna: '#ffd2c2', tua: '#b0452b', dari: 105, sampai: 180, manfaat: 'Buah kaya vitamin.' },
  lauk: { nama: 'Lauk-Pauk', warna: '#ffd9a0', tua: '#94540a', dari: 180, sampai: 255, manfaat: 'Lauk-pauk membantu tubuh tumbuh.' },
  pokok: { nama: 'Makanan Pokok', warna: '#fbeeb4', tua: '#80610a', dari: 255, sampai: 360, manfaat: 'Makanan pokok memberi tenaga.' },
};
export const SEMUA_GOLONGAN: GolonganId[] = ['pokok', 'lauk', 'sayur', 'buah'];
export type MakananId = 'nasi' | 'roti' | 'jagung' | 'ikan' | 'telur' | 'tempe' | 'ayam' | 'bayam' | 'wortel' | 'brokoli' | 'pisang' | 'pepaya' | 'jeruk' | 'apel' | 'donat' | 'permen' | 'keripik';
export const MAKANAN: Record<MakananId, { nama: string; gol: GolonganId | 'jajan'; kalimat: string }> = {
  nasi: { nama: 'Nasi', gol: 'pokok', kalimat: 'Nasi memberi tenaga untuk belajar dan bermain.' },
  roti: { nama: 'Roti', gol: 'pokok', kalimat: 'Roti juga makanan pokok yang memberi tenaga.' },
  jagung: { nama: 'Jagung', gol: 'pokok', kalimat: 'Jagung memberi tenaga, sama seperti nasi.' },
  ikan: { nama: 'Ikan', gol: 'lauk', kalimat: 'Ikan membantu tubuh tumbuh kuat.' },
  telur: { nama: 'Telur', gol: 'lauk', kalimat: 'Telur membantu tubuh cepat tumbuh.' },
  tempe: { nama: 'Tempe', gol: 'lauk', kalimat: 'Tempe dari kedelai membantu tubuh tumbuh.' },
  ayam: { nama: 'Ayam', gol: 'lauk', kalimat: 'Daging ayam membantu otot menjadi kuat.' },
  bayam: { nama: 'Bayam', gol: 'sayur', kalimat: 'Bayam membantu tubuh sehat dan kuat.' },
  wortel: { nama: 'Wortel', gol: 'sayur', kalimat: 'Wortel baik untuk kesehatan mata.' },
  brokoli: { nama: 'Brokoli', gol: 'sayur', kalimat: 'Brokoli membantu tubuh tidak mudah sakit.' },
  pisang: { nama: 'Pisang', gol: 'buah', kalimat: 'Pisang manis dan memberi tenaga.' },
  pepaya: { nama: 'Pepaya', gol: 'buah', kalimat: 'Pepaya melancarkan buang air besar.' },
  jeruk: { nama: 'Jeruk', gol: 'buah', kalimat: 'Jeruk kaya vitamin C.' },
  apel: { nama: 'Apel', gol: 'buah', kalimat: 'Apel segar dan baik untuk perut.' },
  donat: { nama: 'Donat', gol: 'jajan', kalimat: 'Donat manis sekali.' },
  permen: { nama: 'Permen', gol: 'jajan', kalimat: 'Permen banyak gulanya.' },
  keripik: { nama: 'Keripik', gol: 'jajan', kalimat: 'Keripik berminyak dan asin.' },
};
export const SEMUA_MAKANAN = kunci(MAKANAN);
export const PESAN_JAJAN = 'Boleh sesekali, tetapi tubuh lebih butuh sayur, buah, dan air putih.';
export const MUAT_ZONA = 2;
export const GELAS = 2;
export const isiZona = (di: MakananId[], g: GolonganId) => di.filter((m) => MAKANAN[m].gol === g);
export const terisi = (di: MakananId[]) => SEMUA_GOLONGAN.filter((g) => isiZona(di, g).length > 0);
export const seimbang = (di: MakananId[], air: number) => terisi(di).length === 4 && air > 0;
/** Which part of the plate lies under a point (x to the right, z towards the child)? */
export function zonaDi(x: number, z: number): GolonganId {
  const a = (THREE_DEG(Math.atan2(x, -z)) + 360) % 360;
  return SEMUA_GOLONGAN.find((g) => a >= GOLONGAN[g].dari && a < GOLONGAN[g].sampai) ?? 'pokok';
}
const THREE_DEG = (r: number) => (r * 180) / Math.PI;

/* --- 3 · move, sleep, tidy ---------------------------------------------------- */
export type GerakId = 'senam' | 'sepeda' | 'tali';
export const GERAK: Record<GerakId, { nama: string; kalimat: string }> = {
  senam: { nama: 'Senam Pagi', kalimat: 'Senam pagi membuat badan lentur dan segar.' },
  sepeda: { nama: 'Bersepeda', kalimat: 'Bersepeda membuat kaki dan jantung kuat.' },
  tali: { nama: 'Lompat Tali', kalimat: 'Lompat tali membuat tulang dan otot kuat.' },
};
export const SEMUA_GERAK = kunci(GERAK);
/** Each activity fills a third of the bar in eight seconds, so all three are worth trying. */
export const LAMA_GERAK = 8;
export type Gerakan = Record<GerakId, number>;
export const bugar = (g: Gerakan) => SEMUA_GERAK.reduce((n, k) => n + Math.min(1, g[k]), 0) / 3;

export const JAM_TIDUR = [19, 20, 21, 22, 23];
export const JAM_BANGUN = 5;
export const lamaTidur = (jam: number) => 24 - jam + JAM_BANGUN;
export type Keadaan = 'segar' | 'agak' | 'mengantuk';
/** Children of 6–12 years need 9 to 12 hours of sleep. */
export const keadaan = (jam: number): Keadaan => (lamaTidur(jam) >= 9 ? 'segar' : lamaTidur(jam) >= 8 ? 'agak' : 'mengantuk');
export const KEADAAN: Record<Keadaan, { nama: string; kalimat: string }> = {
  segar: { nama: 'Segar', kalimat: 'Tidur cukup. Bangun pagi segar dan semangat belajar!' },
  agak: { nama: 'Agak mengantuk', kalimat: 'Tidurnya kurang sedikit. Paginya masih agak mengantuk.' },
  mengantuk: { nama: 'Mengantuk', kalimat: 'Tidur terlalu malam. Paginya mengantuk dan lemas.' },
};
export const jamDua = (jam: number) => `jam ${jam > 12 ? jam - 12 : jam} ${jam >= 18 ? 'malam' : 'pagi'}`;

export type TongId = 'organik' | 'kertas' | 'plastik';
export const TONG: Record<TongId, { nama: string; warna: string; tua: string; kalimat: string }> = {
  organik: { nama: 'Sisa Makanan', warna: '#4fae5c', tua: '#256b31', kalimat: 'Sisa makanan bisa menjadi pupuk tanaman.' },
  kertas: { nama: 'Kertas', warna: '#4a90dd', tua: '#1d528f', kalimat: 'Kertas bekas bisa dibuat menjadi kertas baru.' },
  plastik: { nama: 'Plastik', warna: '#f5c23e', tua: '#7d5a00', kalimat: 'Plastik bisa didaur ulang menjadi barang lain.' },
};
export const SEMUA_TONG = kunci(TONG);
export type SampahId = 'pisang' | 'botol' | 'kertas' | 'apel' | 'gelas' | 'koran' | 'tulang' | 'kantong';
export const SAMPAH: Record<SampahId, { nama: string; tong: TongId }> = {
  pisang: { nama: 'Kulit pisang', tong: 'organik' },
  botol: { nama: 'Botol plastik', tong: 'plastik' },
  kertas: { nama: 'Kertas bekas', tong: 'kertas' },
  apel: { nama: 'Sisa apel', tong: 'organik' },
  gelas: { nama: 'Gelas plastik', tong: 'plastik' },
  koran: { nama: 'Koran bekas', tong: 'kertas' },
  tulang: { nama: 'Tulang ikan', tong: 'organik' },
  kantong: { nama: 'Kantong plastik', tong: 'plastik' },
};
export const SEMUA_SAMPAH = kunci(SAMPAH);

/* --- 4 · every day ------------------------------------------------------------- */
export type DioramaId = 'bangun' | 'lesu' | 'mandi' | 'sarapan' | 'gigi' | 'tidur' | 'cucitangan' | 'minum' | 'makansehat' | 'tali' | 'sampah';
export type KebiasaanId = 'mandi' | 'sarapan' | 'gigipagi' | 'cucitangan' | 'makansehat' | 'minum' | 'olahraga' | 'sampah' | 'gigimalam' | 'tidur';
export const KEBIASAAN: Record<KebiasaanId, { nama: string; gambar: DioramaId; /** fitting times, the usual one first */ waktu: Waktu[]; janji: string }> = {
  mandi: { nama: 'Mandi', gambar: 'mandi', waktu: ['pagi', 'sore'], janji: 'aku mandi sampai bersih' },
  sarapan: { nama: 'Sarapan Sehat', gambar: 'sarapan', waktu: ['pagi'], janji: 'aku sarapan sehat' },
  gigipagi: { nama: 'Gosok Gigi Pagi', gambar: 'gigi', waktu: ['pagi'], janji: 'aku gosok gigi setelah sarapan' },
  cucitangan: { nama: 'Cuci Tangan', gambar: 'cucitangan', waktu: ['siang', 'pagi', 'sore', 'malam'], janji: 'aku cuci tangan sebelum makan' },
  makansehat: { nama: 'Makan Sayur & Buah', gambar: 'makansehat', waktu: ['siang', 'malam'], janji: 'aku makan sayur dan buah' },
  minum: { nama: 'Minum Air Putih', gambar: 'minum', waktu: ['siang', 'pagi', 'sore', 'malam'], janji: 'aku minum air putih' },
  olahraga: { nama: 'Olahraga', gambar: 'tali', waktu: ['sore', 'pagi'], janji: 'aku berolahraga di luar rumah' },
  sampah: { nama: 'Buang Sampah', gambar: 'sampah', waktu: ['sore', 'pagi', 'siang'], janji: 'aku buang sampah di tempatnya' },
  gigimalam: { nama: 'Gosok Gigi Malam', gambar: 'gigi', waktu: ['malam'], janji: 'aku gosok gigi sebelum tidur' },
  tidur: { nama: 'Tidur Tepat Waktu', gambar: 'tidur', waktu: ['malam'], janji: 'aku tidur tepat waktu' },
};
export const SEMUA_KEBIASAAN = kunci(KEBIASAAN);
export const cocok = (k: KebiasaanId, w: Waktu) => KEBIASAAN[k].waktu.includes(w);
export const janji = (k: KebiasaanId, w: Waktu) => `Pada ${w} hari, ${KEBIASAAN[k].janji}.`;
export const saran = (k: KebiasaanId) => `${KEBIASAAN[k].nama} biasanya pada ${KEBIASAAN[k].waktu.join(' atau ')} hari. Yuk, pindahkan!`;
export type Jadwal = Partial<Record<KebiasaanId, Waktu>>;
export const isiWaktu = (j: Jadwal, w: Waktu) => (kunci(j as Record<KebiasaanId, Waktu>)).filter((k) => j[k] === w).sort((a, b) => SEMUA_KEBIASAAN.indexOf(a) - SEMUA_KEBIASAAN.indexOf(b));
/** The whole day in the order in which it happens. */
export const urutan = (j: Jadwal) => SEMUA_WAKTU.flatMap((w) => isiWaktu(j, w).map((k) => ({ k, w })));
