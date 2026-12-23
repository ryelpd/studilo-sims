/* ============================================================================
 * Core of EnergiLab: the six kinds of energy, what every object takes in and
 * gives out, and the small models behind the experiments. No UI here.
 * ========================================================================== */

export type Jenis = 'cahaya' | 'panas' | 'listrik' | 'gerak' | 'bunyi' | 'kimia';
export const JENIS: Jenis[] = ['panas', 'cahaya', 'listrik', 'gerak', 'bunyi', 'kimia'];
/** One colour per kind of energy in every module (PRD §2). `tinta` = the same hue, dark enough for words on paper. */
export const ENERGI: Record<Jenis, { nama: string; warna: string; tinta: string }> = {
  cahaya: { nama: 'Cahaya', warna: '#FACC15', tinta: '#8a6a00' },
  panas: { nama: 'Panas', warna: '#F97316', tinta: '#b84a06' },
  listrik: { nama: 'Listrik', warna: '#3B82F6', tinta: '#1f5fc9' },
  gerak: { nama: 'Gerak', warna: '#10B981', tinta: '#08745a' },
  bunyi: { nama: 'Bunyi', warna: '#8B5CF6', tinta: '#6a3fd6' },
  kimia: { nama: 'Kimia', warna: '#D97706', tinta: '#955006' },
};

export type AlatId = 'setrika' | 'kipas' | 'blender' | 'lampu' | 'senter' | 'tv' | 'radio' | 'gitar' | 'gendang' | 'panel' | 'kompor' | 'lilin' | 'anak';
export type SumberId = 'matahari' | 'baterai' | 'makanan' | 'angin' | 'stopkontak' | 'gas' | 'tangan';
export type BendaId = AlatId | SumberId | 'turbin' | 'sepeda';

export interface Alat {
  nama: string;
  masuk: Jenis;
  hasil: Jenis[];
  /** also given out, but only a little */
  sedikit?: Jenis[];
  sumber: SumberId;
  sumberNama: string;
  guna: string;
  /** words on the button that starts and stops it */
  aksi: [string, string];
}
export const ALAT: Record<AlatId | 'turbin', Alat> = {
  setrika: { nama: 'Setrika', masuk: 'listrik', hasil: ['panas'], sumber: 'stopkontak', sumberNama: 'Stopkontak', guna: 'Panasnya melicinkan baju yang kusut.', aksi: ['Nyalakan', 'Matikan'] },
  kipas: { nama: 'Kipas Angin', masuk: 'listrik', hasil: ['gerak'], sumber: 'stopkontak', sumberNama: 'Stopkontak', guna: 'Baling-balingnya bergerak dan menyejukkan ruangan.', aksi: ['Nyalakan', 'Matikan'] },
  blender: { nama: 'Blender', masuk: 'listrik', hasil: ['gerak'], sumber: 'stopkontak', sumberNama: 'Stopkontak', guna: 'Pisaunya berputar dan menghaluskan buah menjadi jus.', aksi: ['Nyalakan', 'Matikan'] },
  lampu: { nama: 'Lampu Meja', masuk: 'listrik', hasil: ['cahaya'], sedikit: ['panas'], sumber: 'stopkontak', sumberNama: 'Stopkontak', guna: 'Cahayanya menerangi meja saat belajar.', aksi: ['Nyalakan', 'Matikan'] },
  senter: { nama: 'Senter', masuk: 'kimia', hasil: ['cahaya'], sedikit: ['panas'], sumber: 'baterai', sumberNama: 'Baterai', guna: 'Cahayanya menerangi jalan yang gelap.', aksi: ['Nyalakan', 'Matikan'] },
  tv: { nama: 'Televisi', masuk: 'listrik', hasil: ['cahaya', 'bunyi'], sedikit: ['panas'], sumber: 'stopkontak', sumberNama: 'Stopkontak', guna: 'Gambar dan suaranya memberi hiburan dan informasi.', aksi: ['Nyalakan', 'Matikan'] },
  radio: { nama: 'Radio', masuk: 'listrik', hasil: ['bunyi'], sumber: 'stopkontak', sumberNama: 'Stopkontak', guna: 'Suaranya menyampaikan berita dan musik.', aksi: ['Nyalakan', 'Matikan'] },
  gitar: { nama: 'Gitar', masuk: 'gerak', hasil: ['bunyi'], sumber: 'tangan', sumberNama: 'Tangan memetik', guna: 'Senarnya bergetar dan menghasilkan musik.', aksi: ['Petik', 'Berhenti'] },
  gendang: { nama: 'Gendang', masuk: 'gerak', hasil: ['bunyi'], sumber: 'tangan', sumberNama: 'Tangan memukul', guna: 'Kulitnya bergetar dan mengiringi musik.', aksi: ['Pukul', 'Berhenti'] },
  panel: { nama: 'Panel Surya', masuk: 'cahaya', hasil: ['listrik'], sumber: 'matahari', sumberNama: 'Matahari', guna: 'Listriknya dipakai untuk penerangan yang hemat energi.', aksi: ['Sinari', 'Tutupi'] },
  kompor: { nama: 'Kompor Gas', masuk: 'kimia', hasil: ['panas', 'cahaya'], sumber: 'gas', sumberNama: 'Gas elpiji', guna: 'Panas apinya dipakai untuk memasak.', aksi: ['Nyalakan', 'Matikan'] },
  lilin: { nama: 'Lilin', masuk: 'kimia', hasil: ['cahaya', 'panas'], sumber: 'gas', sumberNama: 'Bahan lilin', guna: 'Cahayanya menerangi ruangan saat listrik padam.', aksi: ['Nyalakan', 'Padamkan'] },
  anak: { nama: 'Anak Berlari', masuk: 'kimia', hasil: ['gerak'], sedikit: ['panas'], sumber: 'makanan', sumberNama: 'Makanan', guna: 'Tubuh memakai energi makanan untuk bermain dan belajar.', aksi: ['Ayo Lari', 'Istirahat'] },
  turbin: { nama: 'Kincir Angin', masuk: 'gerak', hasil: ['listrik'], sumber: 'angin', sumberNama: 'Angin', guna: 'Listriknya bisa dialirkan ke rumah-rumah.', aksi: ['Tiupkan', 'Berhenti'] },
};
/** The eight everyday choices of PRD Modul 2; some have a second device of the same kind. */
export const PILIHAN_MESIN: AlatId[][] = [['setrika'], ['kipas', 'blender'], ['lampu', 'senter'], ['tv', 'radio'], ['gitar', 'gendang'], ['panel'], ['kompor', 'lilin'], ['anak']];

export const daftar = (j: Jenis[]) => {
  const n = j.map((x) => ENERGI[x].nama.toLowerCase());
  return n.length < 2 ? (n[0] ?? '') : `${n.slice(0, -1).join(', ')} dan ${n[n.length - 1]}`;
};
export const kalimatUbah = (id: AlatId | 'turbin') => {
  const a = ALAT[id];
  return `${a.nama} mengubah energi ${daftar([a.masuk])} menjadi energi ${daftar(a.hasil)}${a.sedikit ? `, dan sedikit ${daftar(a.sedikit)}` : ''}.`;
};

/* ------------------------------------------------- Modul 1: house and garden */
export type TempatId = 'matahari' | 'panel' | 'turbin' | 'kompor' | 'lampu' | 'kipas' | 'gitar' | 'sepeda' | 'baterai' | 'makanan';
export const TEMPAT: Record<TempatId, { nama: string; sumber: string; hasil: Jenis[]; info: string }> = {
  matahari: { nama: 'Matahari', sumber: 'Matahari', hasil: ['cahaya', 'panas'], info: 'Matahari adalah sumber energi terbesar bagi Bumi.' },
  panel: { nama: 'Panel Surya', sumber: 'Cahaya matahari', hasil: ['listrik'], info: 'Panel surya menangkap cahaya matahari dan mengubahnya menjadi listrik.' },
  turbin: { nama: 'Kincir Angin', sumber: 'Angin', hasil: ['gerak', 'listrik'], info: 'Angin memutar baling-baling. Putarannya menghasilkan listrik. Air yang mengalir juga bisa memutar kincir.' },
  kompor: { nama: 'Kompor', sumber: 'Bahan bakar (gas)', hasil: ['panas', 'cahaya'], info: 'Gas terbakar menjadi api yang panas dan bercahaya.' },
  lampu: { nama: 'Lampu Meja', sumber: 'Listrik', hasil: ['cahaya', 'panas'], info: 'Lampu bercahaya, dan terasa sedikit hangat.' },
  kipas: { nama: 'Kipas Angin', sumber: 'Listrik', hasil: ['gerak'], info: 'Listrik memutar baling-baling sehingga udara bergerak.' },
  gitar: { nama: 'Gitar', sumber: 'Gerak tangan', hasil: ['bunyi'], info: 'Tangan memetik senar. Senar bergetar dan berbunyi.' },
  sepeda: { nama: 'Anak Bersepeda', sumber: 'Makanan', hasil: ['gerak'], info: 'Energi dari makanan membuat kaki kuat mengayuh.' },
  baterai: { nama: 'Baterai', sumber: 'Zat kimia di dalam baterai', hasil: ['kimia', 'listrik'], info: 'Baterai menyimpan energi kimia yang bisa berubah menjadi listrik.' },
  makanan: { nama: 'Makanan', sumber: 'Makanan', hasil: ['kimia'], info: 'Makanan menyimpan energi kimia untuk tubuh kita.' },
};
export const TEMPAT_ID = Object.keys(TEMPAT) as TempatId[];
export const kalimatRadar = (id: TempatId) => {
  const t = TEMPAT[id];
  const simpan = t.hasil[0] === 'kimia';
  return `Sumber energi: ${t.sumber}. ${t.nama} ${simpan ? 'menyimpan' : 'menghasilkan'} energi ${daftar(t.hasil.slice(0, simpan ? 1 : undefined))}. ${t.info}`;
};

/* ------------------------------------------------- Modul 1B: sorting shelf */
export type RakId = 'lilin' | 'lampu' | 'setrika' | 'kipas' | 'radio' | 'gitar' | 'baterai' | 'makanan' | 'panel' | 'anak';
export const RAK: Record<RakId, { nama: string; hasil: Jenis[]; masuk?: Jenis }> = {
  lilin: { nama: 'Lilin', hasil: ['cahaya', 'panas', 'kimia'] },
  lampu: { nama: 'Lampu', hasil: ['cahaya', 'panas'], masuk: 'listrik' },
  setrika: { nama: 'Setrika', hasil: ['panas'], masuk: 'listrik' },
  kipas: { nama: 'Kipas Angin', hasil: ['gerak'], masuk: 'listrik' },
  radio: { nama: 'Radio', hasil: ['bunyi'], masuk: 'listrik' },
  gitar: { nama: 'Gitar', hasil: ['bunyi'], masuk: 'gerak' },
  baterai: { nama: 'Baterai', hasil: ['kimia', 'listrik'] },
  makanan: { nama: 'Makanan', hasil: ['kimia'] },
  panel: { nama: 'Panel Surya', hasil: ['listrik'], masuk: 'cahaya' },
  anak: { nama: 'Anak Berlari', hasil: ['gerak', 'panas'], masuk: 'kimia' },
};
export const RAK_ID = Object.keys(RAK) as RakId[];
export const totalRak = RAK_ID.reduce((n, id) => n + RAK[id].hasil.length, 0);
/** Is this object right in that drawer? And a friendly sentence about it. */
export function coba(id: RakId, j: Jenis): { cocok: boolean; kata: string } {
  const b = RAK[id];
  const e = ENERGI[j].nama.toLowerCase();
  if (b.hasil.includes(j)) return { cocok: true, kata: j === 'kimia' ? `${b.nama} menyimpan energi kimia.` : `${b.nama} menghasilkan energi ${e}.` };
  if (b.masuk === j) return { cocok: false, kata: `${b.nama} memakai energi ${e}. Energi apa yang dihasilkannya?` };
  return { cocok: false, kata: `${b.nama} tidak menghasilkan energi ${e}. Coba laci lain, ya.` };
}

/* ------------------------------------------------- Modul 2B: chain */
export type RantaiSumber = 'matahari' | 'angin' | 'baterai' | 'makanan';
export const SUMBER: Record<RantaiSumber, { nama: string; hasil: Jenis[] }> = {
  matahari: { nama: 'Matahari', hasil: ['cahaya', 'panas'] },
  angin: { nama: 'Angin', hasil: ['gerak'] },
  baterai: { nama: 'Baterai', hasil: ['listrik'] },
  makanan: { nama: 'Makanan', hasil: ['kimia'] },
};
export type RantaiAlat = 'panel' | 'turbin' | 'anak' | 'lampu' | 'kipas' | 'tv' | 'setrika' | 'gitar';
export const RANTAI_ALAT: RantaiAlat[] = ['panel', 'turbin', 'anak', 'lampu', 'kipas', 'tv', 'setrika', 'gitar'];
/** How far energy flows: joints[i] = the energy that passes from place i to i + 1, or null where it stops. */
export function alurRantai(s: RantaiSumber, alat: Array<RantaiAlat | null>): { sambung: Array<Jenis | null>; hidup: boolean[] } {
  let hasil: Jenis[] = SUMBER[s].hasil;
  let jalan = true;
  const sambung: Array<Jenis | null> = [];
  const hidup: boolean[] = [];
  for (const a of alat) {
    const cocok: boolean = jalan && a !== null && hasil.includes(ALAT[a].masuk);
    sambung.push(cocok ? ALAT[a!].masuk : null);
    hidup.push(cocok);
    if (cocok) hasil = ALAT[a!].hasil;
    jalan = cocok;
  }
  return { sambung, hidup };
}

/* ------------------------------------------------- Modul 3: experiments */
export const JARAK: [number, number] = [10, 30];
/** Turns per second of the paper spiral hanging `cm` above the flame. */
export const putarSpiral = (nyala: boolean, cm: number) => (nyala ? 0.9 * Math.pow(JARAK[0] / Math.max(JARAK[0], cm), 1.5) : 0);
export const cepatKata = (x: number) => (x <= 0 ? 'diam' : x < 0.3 ? 'pelan' : x < 0.62 ? 'sedang' : 'cepat');

/** Three rubber bands: the tighter, the faster it vibrates and the higher it sounds. */
export const KARET = [
  { nama: 'Kendur', hz: 165, lihat: 7, tebal: 0.075, warna: '#d9572b' },
  { nama: 'Sedang', hz: 262, lihat: 11, tebal: 0.055, warna: '#e8b63a' },
  { nama: 'Kencang', hz: 392, lihat: 16, tebal: 0.036, warna: '#3f9a5c' },
] as const;

export interface Rangkaian {
  baterai: 1 | 2;
  sambung: boolean;
  saklar: boolean;
}
/** 0 = no current, 0.5 = one battery, 1 = two batteries in series. */
export const arus = ({ baterai, sambung, saklar }: Rangkaian) => (sambung && saklar ? baterai / 2 : 0);

/** Turns per second of the paper pinwheel; a very light breeze does not start it. */
export const putarKincir = (tiup: number) => (tiup < 1 ? 0 : 0.35 * tiup);
/** Rubber-band car: every centimetre of pull is one more turn of the axle, 20 cm of road. */
export const jarakMobil = (tarik: number) => tarik * 20;
export const lamaMobil = (tarik: number) => 1.5 + 0.34 * tarik;
/** Part of the run in which the rubber still pushes; after it the car only rolls. */
export const DORONG = 0.26;
const GULIR = 2.4;
const SISA = (2 * (1 - DORONG)) / (GULIR * DORONG + 2 * (1 - DORONG));
/** Share of the road at moment u (0…1): speeds up while the rubber pushes, then rolls out. Place and speed have no jumps. */
export function tempuhMobil(u: number) {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  return u < DORONG ? (1 - SISA) * (u / DORONG) ** 2 : 1 - SISA * ((1 - u) / (1 - DORONG)) ** GULIR;
}

/* ------------------------------------------------- Modul 4: photosynthesis */
export type Cahaya = 'gelap' | 'redup' | 'terang';
export const CAHAYA: Cahaya[] = ['gelap', 'redup', 'terang'];
export const KUAT: Record<Cahaya, number> = { gelap: 0, redup: 1 / 3, terang: 1 };
export interface Foto {
  /** oxygen bubbles per second in the simulation */
  laju: number;
  glukosa: boolean;
  layu: boolean;
}
export function fotosintesis(cahaya: Cahaya, air: boolean, co2 = true): Foto {
  const laju = air && co2 ? Math.round(6 * KUAT[cahaya]) : 0;
  return { laju, glukosa: laju > 0, layu: !air };
}
export const banyakKata = (laju: number) => (laju === 0 ? 'Tidak ada' : laju < 4 ? 'Sedikit' : 'Banyak');
export function amatan(cahaya: Cahaya, air: boolean): string {
  if (!air) return 'Tanpa air, daun layu dan tidak ada gelembung oksigen. Tumbuhan butuh air untuk fotosintesis.';
  if (cahaya === 'gelap') return 'Di tempat gelap, gelembung oksigen berhenti. Tanpa cahaya, fotosintesis tidak terjadi.';
  if (cahaya === 'redup') return 'Cahaya redup menghasilkan sedikit gelembung oksigen. Fotosintesis berjalan pelan.';
  return 'Cahaya terang menghasilkan banyak gelembung oksigen. Daun mengubah energi cahaya menjadi energi kimia dalam glukosa.';
}
