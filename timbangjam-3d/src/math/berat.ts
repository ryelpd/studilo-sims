/* Weights (one unit = one marble) and what the balance says about them. The same table serves
   comparing, ordering and measuring, so results never contradict each other. */

export type BarangId =
  | 'semangka' | 'melon' | 'nanas' | 'pepaya' | 'apel' | 'jeruk' | 'stroberi'
  | 'tas' | 'sepatu' | 'buku' | 'susu' | 'bekal' | 'pensil'
  | 'mobil' | 'beruang' | 'bola' | 'rubik' | 'gasing' | 'bebek'
  | 'balon' | 'bantal' | 'kardus' | 'batu' | 'barbel' | 'toples';
/** `r` is half the width of the model, for laying two of them side by side */
export const BARANG: Record<BarangId, { nama: string; w: number; r: number }> = {
  semangka: { nama: 'Semangka', w: 8, r: 0.95 },
  melon: { nama: 'Melon', w: 7, r: 0.8 },
  nanas: { nama: 'Nanas', w: 6, r: 0.6 },
  pepaya: { nama: 'Pepaya', w: 6, r: 0.75 },
  apel: { nama: 'Apel', w: 2, r: 0.48 },
  jeruk: { nama: 'Jeruk', w: 2, r: 0.46 },
  stroberi: { nama: 'Stroberi', w: 1, r: 0.32 },
  tas: { nama: 'Tas sekolah', w: 10, r: 0.85 },
  sepatu: { nama: 'Sepatu', w: 6, r: 0.8 },
  buku: { nama: 'Buku', w: 4, r: 0.75 },
  susu: { nama: 'Kotak susu', w: 4, r: 0.45 },
  bekal: { nama: 'Kotak bekal', w: 5, r: 0.75 },
  pensil: { nama: 'Pensil', w: 1, r: 0.75 },
  mobil: { nama: 'Mobil mainan', w: 10, r: 0.9 },
  beruang: { nama: 'Boneka beruang', w: 7, r: 0.75 },
  bola: { nama: 'Bola', w: 5, r: 0.65 },
  rubik: { nama: 'Kubus warna', w: 3, r: 0.45 },
  gasing: { nama: 'Gasing', w: 2, r: 0.45 },
  bebek: { nama: 'Bebek karet', w: 2, r: 0.5 },
  balon: { nama: 'Balon besar', w: 1, r: 0.9 },
  bantal: { nama: 'Bantal', w: 2, r: 0.95 },
  kardus: { nama: 'Kardus kosong', w: 2, r: 0.85 },
  batu: { nama: 'Batu kali', w: 12, r: 0.6 },
  barbel: { nama: 'Barbel kecil', w: 14, r: 0.65 },
  toples: { nama: 'Toples kelereng', w: 14, r: 0.5 },
};
export const kecil = (b: BarangId) => BARANG[b].nama.toLowerCase();
export const besar = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export const jumlah = (b: BarangId[]) => b.reduce((n, x) => n + BARANG[x].w, 0);
const gabung = (b: BarangId[]) => b.map(kecil).join(' dan ');

export type SetId = 'buah' | 'sekolah' | 'mainan' | 'kejutan';
export const SET: Record<SetId, { nama: string; isi: BarangId[]; contoh: BarangId }> = {
  buah: { nama: 'Buah', contoh: 'semangka', isi: ['semangka', 'stroberi', 'nanas', 'apel', 'pepaya', 'jeruk'] },
  sekolah: { nama: 'Alat Sekolah', contoh: 'tas', isi: ['tas', 'pensil', 'buku', 'sepatu', 'susu', 'bekal'] },
  mainan: { nama: 'Mainan', contoh: 'beruang', isi: ['bola', 'mobil', 'gasing', 'beruang', 'bebek', 'rubik'] },
  kejutan: { nama: 'Besar & Kecil', contoh: 'balon', isi: ['balon', 'batu', 'bantal', 'barbel', 'kardus', 'toples'] },
};

/** Most degrees the beam leans; one marble more is already easy to see. */
export const MIRING = 13;
/** Lean of the beam in degrees: positive when the right pan goes down. */
export const miring = (kiri: number, kanan: number) => MIRING * Math.tanh((kanan - kiri) / 3.4);

export type Banding = 'kosong' | 'satu' | 'kiri' | 'kanan' | 'sama';
export function banding(kiri: BarangId[], kanan: BarangId[]): Banding {
  if (!kiri.length && !kanan.length) return 'kosong';
  if (!kiri.length || !kanan.length) return 'satu';
  const d = jumlah(kanan) - jumlah(kiri);
  return d > 0 ? 'kanan' : d < 0 ? 'kiri' : 'sama';
}
export function kalimatBerat(kiri: BarangId[], kanan: BarangId[]): string {
  const b = banding(kiri, kanan);
  if (b === 'kosong') return 'Taruh satu benda di setiap piring.';
  if (b === 'satu') return `Taruh satu benda lagi di piring ${kiri.length ? 'kanan' : 'kiri'}.`;
  if (b === 'sama') return `${besar(gabung(kiri))} sama berat dengan ${gabung(kanan)}.`;
  const [x, y] = b === 'kiri' ? [kiri, kanan] : [kanan, kiri];
  return `${besar(gabung(x))} lebih berat daripada ${gabung(y)}.`;
}
/** True when the lighter side looks bigger: big does not mean heavy. */
export const terkecoh = (kiri: BarangId[], kanan: BarangId[]) => {
  if (kiri.length !== 1 || kanan.length !== 1) return false;
  const [a, b] = [BARANG[kiri[0]], BARANG[kanan[0]]];
  return (a.r - b.r > 0.15 && a.w < b.w) || (b.r - a.r > 0.15 && b.w < a.w);
};

/* --- ordering ------------------------------------------------------------- */
export type UrutId = 'buah' | 'sekolah' | 'mainan' | 'kejutan';
export const URUT: Record<UrutId, { nama: string; isi: [BarangId, BarangId, BarangId] }> = {
  buah: { nama: 'Nanas, Melon, Jeruk', isi: ['nanas', 'melon', 'jeruk'] },
  sekolah: { nama: 'Buku, Pensil, Tas', isi: ['buku', 'pensil', 'tas'] },
  mainan: { nama: 'Bola, Bebek, Mobil', isi: ['bola', 'bebek', 'mobil'] },
  kejutan: { nama: 'Bantal, Batu, Balon', isi: ['bantal', 'batu', 'balon'] },
};
/** First neighbours on the steps that stand the wrong way round. */
export const salahUrut = (n: number[]) => {
  const i = n.findIndex((x, k) => k > 0 && x < n[k - 1]);
  return i < 0 ? null : ([i - 1, i] as const);
};

/* --- measuring --------------------------------------------------------------- */
export type SatuanId = 'kubus' | 'kelereng' | 'koin';
export const SATUAN: Record<SatuanId, { nama: string; w: number }> = {
  kubus: { nama: 'kubus kayu', w: 2 },
  kelereng: { nama: 'kelereng', w: 1 },
  koin: { nama: 'koin besar', w: 4 },
};
export const SEMUA_SATUAN = Object.keys(SATUAN) as SatuanId[];
export const DIUKUR: BarangId[] = ['semangka', 'apel', 'nanas', 'melon', 'tas', 'buku', 'sepatu', 'susu', 'mobil', 'beruang', 'batu', 'bantal'];
/** Things on the tray: always enough to go past the weight, at most fourteen. */
export const persediaan = (b: BarangId, s: SatuanId) => Math.min(14, Math.floor(BARANG[b].w / SATUAN[s].w) + 2);
/** Exact number of units, or null when it lies between two numbers. */
export const ukuran = (b: BarangId, s: SatuanId) => (BARANG[b].w % SATUAN[s].w ? null : BARANG[b].w / SATUAN[s].w);
export function kalimatUkur(b: BarangId, s: SatuanId, n: number): { judul: string; pas: boolean } {
  const { w } = BARANG[b];
  const u = SATUAN[s];
  const d = n * u.w - w;
  if (!n) return { judul: `Berapa ${u.nama} berat ${kecil(b)}?`, pas: false };
  if (d === 0) return { judul: `Berat ${kecil(b)} sama dengan ${n} ${u.nama}.`, pas: true };
  if (d < 0) return { judul: d > -u.w ? `Lebih dari ${n} ${u.nama}. Coba tambah satu.` : `${n} ${u.nama}. Belum seimbang, tambah lagi.`, pas: false };
  if (d < u.w) return { judul: `${besar(kecil(b))}: lebih dari ${n - 1}, kurang dari ${n} ${u.nama}.`, pas: false };
  return { judul: `${n} ${u.nama} terlalu berat. Ambil satu.`, pas: false };
}
