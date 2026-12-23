/* ============================================================================
 * IklimLab core: climate zones, what warming does, the greenhouse jars, CO₂ in
 * a garden and the sources of carbon in a town. Numbers of the jars, the garden
 * and the town are teaching examples; the notebook says so.
 * ========================================================================== */

const jepit = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const halus = (x: number) => { const t = jepit(x); return t * t * (3 - 2 * t); };
export const angka = (x: number, d = 1) => x.toFixed(d).replace('.', ',');
export const derajat = (x: number) => `${angka(x)} °C`;

/* ------------------------------------------------- Modul 1: zones */
export type ZonaId = 'tropis' | 'subtropis' | 'sedang' | 'kutub';
export interface Musim { id: string; nama: string; kata: string }
export interface Zona { nama: string; pendek: string; warna: string; tinta: string; /** latitudes in degrees, both sides of the equator */ lintang: [number, number]; /** longitude the globe turns to */ bujur: number; suhu: string; hujan: string; hidup: string; contoh: string; musim: Musim[] }
export const ZONA_ID: ZonaId[] = ['tropis', 'subtropis', 'sedang', 'kutub'];
export const ZONA: Record<ZonaId, Zona> = {
  tropis: { nama: 'Iklim Tropis', pendek: 'Tropis', warna: '#e4572e', tinta: '#b23a16', lintang: [0, 23.5], bujur: 116, suhu: 'sekitar 27 °C', hujan: 'banyak', hidup: 'hutan hujan, kelapa, orang utan', contoh: 'Indonesia, Brasil', musim: [
    { id: 'hujan', nama: 'Musim hujan', kata: 'Hujan sering turun. Hutan dan sawah mendapat banyak air.' },
    { id: 'kemarau', nama: 'Musim kemarau', kata: 'Hujan jarang turun, tetapi udara tetap hangat sepanjang tahun.' }] },
  subtropis: { nama: 'Iklim Subtropis', pendek: 'Subtropis', warna: '#f0b429', tinta: '#8a5a00', lintang: [23.5, 40], bujur: 32, suhu: 'sekitar 20 °C', hujan: 'sedikit di banyak tempat', hidup: 'pohon kurma, unta', contoh: 'Mesir, Arab Saudi', musim: [
    { id: 'panas', nama: 'Musim panas', kata: 'Siang sangat panas dan kering. Banyak gurun besar ada di zona ini.' },
    { id: 'dingin', nama: 'Musim dingin', kata: 'Udara menjadi sejuk, dan hujan sesekali turun.' }] },
  sedang: { nama: 'Iklim Sedang', pendek: 'Sedang', warna: '#3fa35b', tinta: '#1f6f38', lintang: [40, 66.5], bujur: 12, suhu: 'sekitar 10 °C', hujan: 'sedang', hidup: 'pohon mapel, rusa', contoh: 'Belanda, Kanada', musim: [
    { id: 'semi', nama: 'Musim semi', kata: 'Udara menghangat. Bunga dan daun baru tumbuh.' },
    { id: 'panas', nama: 'Musim panas', kata: 'Siang lebih panjang, dan pohon berdaun lebat.' },
    { id: 'gugur', nama: 'Musim gugur', kata: 'Udara mendingin. Daun berubah warna lalu gugur.' },
    { id: 'dingin', nama: 'Musim dingin', kata: 'Salju turun, dan banyak pohon tidak berdaun.' }] },
  kutub: { nama: 'Iklim Dingin (Kutub)', pendek: 'Kutub', warna: '#3b82c4', tinta: '#1f5a94', lintang: [66.5, 90], bujur: -42, suhu: 'di bawah 0 °C', hujan: 'sangat sedikit, berupa salju', hidup: 'lumut, beruang kutub', contoh: 'Greenland, Antartika', musim: [
    { id: 'panas', nama: 'Musim panas', kata: 'Matahari hampir tidak terbenam. Sebagian es laut mencair.' },
    { id: 'dingin', nama: 'Musim dingin', kata: 'Hampir selalu gelap dan sangat dingin. Es laut meluas.' }] },
};
export const zonaDi = (lintang: number): ZonaId => ZONA_ID.find((z) => Math.abs(lintang) <= ZONA[z].lintang[1]) ?? 'kutub';

/* ------------------------------------------------- Modul 1: warming */
export type Cuaca = 'kemarau' | 'hujan';
export const MAKS_NAIK = 3;
/** Ice that is left, 1 → about 0,2. */
export const es = (t: number) => 1 - 0.8 * halus(t / MAKS_NAIK);
/** Rise of the sea, 0 → 1 (drawn much larger than in reality). */
export const laut = (t: number) => jepit(t / MAKS_NAIK);
/** How pale the coral is, 0 → 1: starts below +1 °C, nearly all at +2 °C. */
export const pucat = (t: number) => halus((t - 0.4) / 1.9);
/** Trouble in the rice field, 0 → 1. */
export const parah = (t: number) => halus(t / MAKS_NAIK);
export const tingkat = (t: number) => (t < 0.25 ? 0 : t < 1.25 ? 1 : t < 2.25 ? 2 : 3);
export const DAMPAK = {
  kutub: ['Es laut masih luas. Beruang kutub mudah berburu di atas es.', 'Es mulai menyusut, dan permukaan laut naik sedikit.', 'Es tinggal sebagian. Beruang kutub sulit mencari makan.', 'Es tinggal sedikit. Air laut naik dan mengancam daerah pantai.'],
  kemarau: ['Hujan cukup. Padi tumbuh hijau.', 'Kemarau lebih panjang. Sebagian padi mulai menguning.', 'Tanah mengering dan retak. Panen berkurang.', 'Sawah kering dan retak. Panen gagal.'],
  hujan: ['Hujan cukup. Padi tumbuh hijau.', 'Hujan lebih deras dari biasanya. Sawah tergenang.', 'Hujan sangat deras. Banjir merendam padi.', 'Banjir besar merendam sawah dan masuk ke halaman rumah.'],
  laut: ['Air laut sejuk. Terumbu karang berwarna-warni.', 'Air laut menghangat. Sebagian karang memucat.', 'Hampir semua karang memutih. Ikan mulai pergi.', 'Karang memutih dan banyak yang mati. Ikan kehilangan rumah.'],
} as const;
export const kataDampak = (t: number, c: Cuaca) => { const k = tingkat(t); return { kutub: DAMPAK.kutub[k], desa: DAMPAK[c][k], laut: DAMPAK.laut[k] }; };

/* ------------------------------------------------- Modul 2: jars */
export interface Toples { tutup: boolean; gas: boolean; tanaman: number; lampu: boolean }
export const SUHU_AWAL = 25;
export const LAMA = 20;
/** Temperature the jar ends at. */
export const suhuAkhir = ({ tutup, gas, tanaman, lampu }: Toples) => (lampu ? 29 + (tutup ? 5.5 + (gas ? 3 : 0) : 0) - tanaman * 1.5 : SUHU_AWAL);
/** Temperature after some minutes under the lamp; reaches the end after LAMA minutes. */
export const suhuPada = (menit: number, akhir: number) => SUHU_AWAL + ((akhir - SUHU_AWAL) * (1 - Math.exp(-jepit(menit, 0, LAMA) / 5))) / (1 - Math.exp(-LAMA / 5));
export type ModeB = 'terbuka' | 'plastik' | 'gas';
export const MODE_B: Record<ModeB, { nama: string; t: Toples }> = {
  terbuka: { nama: 'Terbuka', t: { tutup: false, gas: false, tanaman: 0, lampu: true } },
  plastik: { nama: 'Tutup plastik', t: { tutup: true, gas: false, tanaman: 0, lampu: true } },
  gas: { nama: 'Tutup + gas CO₂', t: { tutup: true, gas: true, tanaman: 0, lampu: true } },
};
export const TOPLES_A = MODE_B.terbuka.t;

export type Laci = 'naik' | 'tahan';
export type UjiId = 'plastik' | 'gas' | 'cabut' | 'terbuka' | 'hijau' | 'lampu';
export const UJI_ID: UjiId[] = ['plastik', 'terbuka', 'gas', 'hijau', 'cabut', 'lampu'];
const T = (tutup: boolean, gas = false, tanaman = 0, lampu = true): Toples => ({ tutup, gas, tanaman, lampu });
export const UJI: Record<UjiId, { nama: string; /** short words for the card */ kartu: string; dari: Toples; ke: Toples; laci: Laci; kata: string }> = {
  plastik: { nama: 'Menutup toples dengan plastik', kartu: 'Tutup plastik', dari: T(false), ke: T(true), laci: 'naik', kata: 'Tutup menahan panas di dalam toples.' },
  gas: { nama: 'Menambah gas CO₂', kartu: 'Tambah gas CO₂', dari: T(true), ke: T(true, true), laci: 'naik', kata: 'Gas CO₂ menahan lebih banyak panas.' },
  cabut: { nama: 'Mengurangi tanaman', kartu: 'Kurangi tanaman', dari: T(true, false, 2), ke: T(true), laci: 'naik', kata: 'Tanpa tanaman, tidak ada yang menyejukkan dan menyerap CO₂.' },
  terbuka: { nama: 'Membiarkan toples terbuka', kartu: 'Biarkan terbuka', dari: T(true), ke: T(false), laci: 'tahan', kata: 'Panas bisa keluar lewat mulut toples.' },
  hijau: { nama: 'Menaruh tanaman hijau', kartu: 'Taruh tanaman', dari: T(true), ke: T(true, false, 2), laci: 'tahan', kata: 'Tanaman menyejukkan udara dan menyerap CO₂.' },
  lampu: { nama: 'Mematikan lampu', kartu: 'Matikan lampu', dari: T(true), ke: T(true, false, 0, false), laci: 'tahan', kata: 'Tidak ada lagi sinar yang memanaskan toples.' },
};
export const LACI: Record<Laci, { nama: string; warna: string; tinta: string; alas: string }> = {
  naik: { nama: 'Memicu: suhu naik', warna: '#e4572e', tinta: '#b23a16', alas: '#fdece6' },
  tahan: { nama: 'Menahan: suhu turun', warna: '#2f8fc9', tinta: '#1b628f', alas: '#e6f2fa' },
};
export const kalimatUji = (id: UjiId) => `${UJI[id].kata} Suhu ${suhuAkhir(UJI[id].ke) > suhuAkhir(UJI[id].dari) ? 'naik' : 'turun'} dari ${derajat(suhuAkhir(UJI[id].dari))} menjadi ${derajat(suhuAkhir(UJI[id].ke))}.`;

/* ------------------------------------------------- Modul 3: CO₂ around us */
export const ZAT = { co2: { nama: 'CO₂ (karbon dioksida)', warna: '#8b5cc7' }, o2: { nama: 'O₂ (oksigen)', warna: '#2ea8e0' } } as const;
export type ObjekId = 'anak' | 'kucing' | 'pohon' | 'kolam' | 'mobil' | 'bakar';
export const OBJEK_ID: ObjekId[] = ['anak', 'kucing', 'pohon', 'kolam', 'mobil', 'bakar'];
export const OBJEK: Record<ObjekId, { nama: string; sifat: 'alami' | 'serap' | 'cemar'; siang: string; malam: string }> = {
  anak: { nama: 'Manusia', sifat: 'alami', siang: 'Manusia menghirup O₂ dan mengembuskan CO₂. Ini alami.', malam: 'Saat tidur pun manusia tetap mengembuskan CO₂. Ini alami.' },
  kucing: { nama: 'Hewan', sifat: 'alami', siang: 'Hewan juga bernapas: menghirup O₂ dan mengembuskan CO₂.', malam: 'Siang dan malam, hewan bernapas dan mengembuskan CO₂.' },
  pohon: { nama: 'Pohon', sifat: 'serap', siang: 'Pada siang hari daun menyerap CO₂ untuk fotosintesis dan melepaskan O₂.', malam: 'Tanpa cahaya tidak ada fotosintesis. Pohon hanya bernapas dan melepaskan sedikit CO₂.' },
  kolam: { nama: 'Kolam', sifat: 'serap', siang: 'Air juga menyimpan CO₂. Tumbuhan air menyerapnya, sedangkan ikan mengembuskannya.', malam: 'Pada malam hari ikan dan tumbuhan air sama-sama melepaskan CO₂.' },
  mobil: { nama: 'Mobil', sifat: 'cemar', siang: 'Mesin mobil membakar bensin. CO₂ keluar banyak dari knalpot.', malam: 'Mesin mobil membakar bensin. CO₂ keluar banyak dari knalpot.' },
  bakar: { nama: 'Bakar sampah', sifat: 'cemar', siang: 'Pembakaran sampah melepaskan banyak CO₂ sekaligus asap yang mengganggu napas.', malam: 'Pembakaran sampah melepaskan banyak CO₂ sekaligus asap yang mengganggu napas.' },
};
export const SIFAT = { alami: { nama: 'Alami', warna: '#7a7468' }, serap: { nama: 'Menyerap', warna: '#1f8a4c' }, cemar: { nama: 'Pencemaran', warna: '#c2410c' } } as const;
export interface Udara { pohon: number; mobil: number; api: boolean }
export const MAKS_POHON = 8;
export const MAKS_MOBIL = 3;
export const lepas = ({ mobil, api }: Udara) => 4 + 3 * mobil + (api ? 5 : 0);
export const serap = ({ pohon }: Udara) => 2 * pohon;
export const lebih = (u: Udara) => Math.max(0, lepas(u) - serap(u));
export const keadaan = (u: Udara) => (lebih(u) === 0 ? 'Seimbang' : lebih(u) <= 4 ? 'Sedikit berlebih' : 'Kelebihan CO₂');

/* ------------------------------------------------- Modul 4: the town */
export type SumberId = 'kendaraan' | 'pabrik' | 'pltu' | 'sampah' | 'hutan' | 'listrik';
export type Pilih = 'kosong' | 'cemar' | 'bersih';
export const SUMBER_ID: SumberId[] = ['kendaraan', 'pabrik', 'pltu', 'sampah', 'hutan', 'listrik'];
export const SUMBER: Record<SumberId, { nama: string; cemar: string; bersih: string; naik: number; sisa: number; kataCemar: string; kataBersih: string }> = {
  kendaraan: { nama: 'Kendaraan', cemar: 'Asap kendaraan bermotor', bersih: 'Bus listrik dan sepeda', naik: 16, sisa: 3, kataCemar: 'Mobil dan truk membakar bensin atau solar. Asap knalpotnya membawa CO₂.', kataBersih: 'Naik sepeda atau bus listrik membuat jalan bebas asap knalpot.' },
  pabrik: { nama: 'Pabrik', cemar: 'Cerobong asap pabrik', bersih: 'Pabrik berenergi surya', naik: 14, sisa: 4, kataCemar: 'Pabrik membakar bahan bakar untuk mesinnya. CO₂ keluar dari cerobong.', kataBersih: 'Pabrik dengan panel surya memakai lebih sedikit bahan bakar.' },
  pltu: { nama: 'Pembangkit', cemar: 'Pembangkit listrik batu bara', bersih: 'Panel surya dan kincir angin', naik: 20, sisa: 1, kataCemar: 'Batu bara dibakar untuk membuat listrik. Ini salah satu sumber CO₂ terbesar.', kataBersih: 'Matahari dan angin menghasilkan listrik tanpa pembakaran.' },
  sampah: { nama: 'Sampah', cemar: 'Pembakaran sampah', bersih: 'Sampah menjadi kompos', naik: 8, sisa: 1, kataCemar: 'Sampah yang dibakar mengeluarkan CO₂ dan asap berbahaya.', kataBersih: 'Sampah daun dan sisa makanan diolah menjadi pupuk kompos.' },
  hutan: { nama: 'Hutan', cemar: 'Kebakaran hutan dan lahan', bersih: 'Penanaman pohon kembali', naik: 18, sisa: -6, kataCemar: 'Pohon yang terbakar melepaskan CO₂ yang tadinya tersimpan di kayunya.', kataBersih: 'Pohon baru menyerap CO₂ dari udara. Ini disebut reboisasi.' },
  listrik: { nama: 'Listrik', cemar: 'Listrik berlebih di rumah', bersih: 'Hemat listrik', naik: 6, sisa: 1, kataCemar: 'Lampu dan AC menyala di siang hari. Pembangkit harus membakar lebih banyak batu bara.', kataBersih: 'Jendela dibuka dan lampu dimatikan pada siang hari.' },
};
export type Kota = Record<SumberId, Pilih>;
/** Example index of CO₂ over the town, about 5…98. */
export const indeks = (k: Kota) => SUMBER_ID.reduce((n, id) => n + (k[id] === 'cemar' ? SUMBER[id].naik : k[id] === 'bersih' ? SUMBER[id].sisa : 0), 16);
export const kataIndeks = (n: number) => (n < 30 ? 'Rendah' : n < 55 ? 'Sedang' : n < 78 ? 'Tinggi' : 'Sangat tinggi');
