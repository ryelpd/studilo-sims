/* ============================================================================
 * Forces for grade 4 (IPAS Bab 2). Everything the scenes show is worked out
 * here: small deterministic formulas and integrators, free of React and three.
 * Lengths of results are centimetres; `G` and friends are in scene units.
 * ========================================================================== */

export type Jenis = 'otot' | 'gesek' | 'magnet' | 'gravitasi' | 'pegas';
export const JENIS: Jenis[] = ['otot', 'gesek', 'magnet', 'gravitasi', 'pegas'];
/** `warna` paints arrows (PRD §2), `tinta` is the same hue dark enough for words on white. */
export const GAYA: Record<Jenis, { nama: string; warna: string; tinta: string; arti: string }> = {
  otot: { nama: 'Gaya Otot', warna: '#2f74e0', tinta: '#1f57b0', arti: 'Dorongan atau tarikan dari tubuh kita.' },
  gesek: { nama: 'Gaya Gesek', warna: '#e0393a', tinta: '#b3262a', arti: 'Muncul saat dua permukaan bersentuhan. Arahnya melawan gerak.' },
  magnet: { nama: 'Gaya Magnet', warna: '#8b4fe0', tinta: '#6a34b8', arti: 'Tarikan atau tolakan magnet. Bekerja tanpa menyentuh.' },
  gravitasi: { nama: 'Gaya Gravitasi', warna: '#23a455', tinta: '#15743a', arti: 'Tarikan Bumi. Arahnya selalu ke bawah.' },
  pegas: { nama: 'Gaya Pegas', warna: '#ee8a1c', tinta: '#a85a06', arti: 'Dorongan benda lentur yang ingin kembali ke bentuk semula.' },
};

/* ------------------------------------------------- pushing and rubbing */
export const G = 9.8;
export interface Gerak {
  x: number;
  v: number;
}
/** One small step of a thing on a floor. `gesek` is the friction force that acted (sign = direction). */
export function langkahGeser({ x, v }: Gerak, dorong: number, massa: number, mu: number, dt: number): Gerak & { gesek: number } {
  const batas = mu * massa * G;
  if (Math.abs(v) < 1e-4 && Math.abs(dorong) <= batas) return { x, v: 0, gesek: -dorong || 0 };
  const arah = Math.abs(v) > 1e-4 ? Math.sign(v) : Math.sign(dorong);
  const gesek = -arah * batas;
  let baru = v + ((dorong + gesek) / massa) * dt;
  // friction stops a thing, it never pushes it back
  if (v !== 0 && Math.sign(baru) !== Math.sign(v) && Math.abs(dorong) <= batas) baru = 0;
  return { x: x + ((v + baru) / 2) * dt, v: baru, gesek };
}
/** The muscles work this long, and swell and fade at both ends. */
export const LAMA_DORONG = 1.3;
export const dayaDorong = (t: number, F: number) => (t <= 0 || t >= LAMA_DORONG ? 0 : F * Math.min(1, t / 0.16, (LAMA_DORONG - t) / 0.1));
export interface Dorongan extends Gerak { t: number; sisa: number; gesek: number; F: number }
export const doronganBaru = (): Dorongan => ({ x: 0, v: 0, t: 0, sisa: 0, gesek: 0, F: 0 });
const HALUS = 1 / 240;
/** Goes on in equal small steps, so that a slow and a fast device get the same distance. True while it goes on. */
export function langkahDorong(q: Dorongan, F: number, massa: number, mu: number, dt: number): boolean {
  q.sisa += dt;
  while (q.sisa >= HALUS) {
    q.sisa -= HALUS;
    q.t += HALUS;
    q.F = dayaDorong(q.t, F);
    Object.assign(q, langkahGeser(q, q.F, massa, mu, HALUS));
  }
  return q.t < LAMA_DORONG || q.v !== 0;
}
export const LANTAI = { licin: { nama: 'Lantai licin', mu: 0.08 }, kasar: { nama: 'Lantai kasar', mu: 0.42 } } as const;
export type Lantai = keyof typeof LANTAI;

/* ------------------------------------------------- falling and bouncing */
/** Way fallen after t seconds. With air a light thing soon falls at the steady speed `vMaks`. */
export const jatuh = (t: number, vMaks = Infinity) => (Number.isFinite(vMaks) ? ((vMaks * vMaks) / G) * Math.log(Math.cosh((G * t) / vMaks)) : (G * t * t) / 2);
/** Seconds until something has fallen h. */
export function lamaJatuh(h: number, vMaks = Infinity) {
  if (!Number.isFinite(vMaks)) return Math.sqrt((2 * h) / G);
  return (vMaks / G) * Math.acosh(Math.exp((h * G) / (vMaks * vMaks)));
}
/** One small step of a ball above an elastic sheet at y = 0. `pegas` is the force of the sheet per unit of mass. */
export function langkahPantul({ x: y, v }: Gerak, dt: number, k = 260, redam = 1.5): Gerak & { pegas: number } {
  const pegas = y < 0 ? Math.max(0, -k * y - redam * v) : 0;
  const baru = v + (pegas - G) * dt;
  return { x: y + baru * dt, v: baru, pegas };
}
/** Slingshot: twice the stretch stores four times the energy. */
export const jarakKetapel = (tarik: number) => 4 * tarik * tarik;

/* ------------------------------------------------- Modul 3A: friction track */
export type Permukaan = 'es' | 'keramik' | 'aspal' | 'karpet';
export const PERMUKAAN: Permukaan[] = ['es', 'keramik', 'aspal', 'karpet'];
export const LINTASAN: Record<Permukaan, { nama: string; mu: number; kata: string }> = {
  es: { nama: 'Es Licin', mu: 0.12, kata: 'sangat kecil' },
  keramik: { nama: 'Keramik', mu: 0.2, kata: 'kecil' },
  aspal: { nama: 'Jalan Aspal', mu: 0.4, kata: 'besar' },
  karpet: { nama: 'Karpet Kasar', mu: 0.75, kata: 'sangat besar' },
};
export type Luncur = 'mobil' | 'kotak';
/** Height energy is used up by friction: d = h / μ. A box slides on its whole base, a car rolls. */
export const jarakLuncur = (p: Permukaan, tinggi: number, benda: Luncur = 'mobil') => Math.round((tinggi * 4 * (benda === 'mobil' ? 1 : 0.6)) / LINTASAN[p].mu);
/** Time and place on a road where friction slows a thing evenly: share of the road after share u of the time. */
export const tempuhRem = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 - (1 - u) ** 2);

export type Ban = 'gundul' | 'alur';
export type Jalan = 'kering' | 'basah';
const REM: Record<Jalan, Record<Ban, number>> = { kering: { alur: 0.7, gundul: 0.7 }, basah: { alur: 0.45, gundul: 0.18 } };
/** Stopping distance at the same speed: v² / 2μg. */
export const jarakRem = (ban: Ban, jalan: Jalan) => Math.round(18 / REM[jalan][ban]);
export const kataRem = (ban: Ban, jalan: Jalan) =>
  jalan === 'kering' ? 'Di jalan kering, kedua ban sama-sama mencengkeram.' : ban === 'alur' ? 'Alur ban membuang air ke samping, jadi ban tetap mencengkeram.' : 'Ban gundul meluncur di atas air. Gaya geseknya kecil, mobil sulit berhenti.';

/* ------------------------------------------------- Modul 3B: magnets */
export type UjiId = 'paku' | 'klip' | 'gunting' | 'koin' | 'pensil' | 'penghapus' | 'botol' | 'kertas';
export const UJI: Record<UjiId, { nama: string; bahan: string; tarik: boolean }> = {
  paku: { nama: 'Paku Besi', bahan: 'besi', tarik: true },
  klip: { nama: 'Klip Kertas', bahan: 'baja', tarik: true },
  gunting: { nama: 'Gunting', bahan: 'baja', tarik: true },
  koin: { nama: 'Koin Logam', bahan: 'aluminium', tarik: false },
  pensil: { nama: 'Pensil Kayu', bahan: 'kayu', tarik: false },
  penghapus: { nama: 'Penghapus', bahan: 'karet', tarik: false },
  botol: { nama: 'Botol Plastik', bahan: 'plastik', tarik: false },
  kertas: { nama: 'Kertas', bahan: 'kertas', tarik: false },
};
export const UJI_ID = Object.keys(UJI) as UjiId[];
export const kalimatUji = (id: UjiId) => {
  const u = UJI[id];
  if (u.tarik) return `${u.nama} ditarik magnet karena terbuat dari ${u.bahan}.`;
  if (id === 'koin') return 'Koin aluminium tidak ditarik magnet. Tidak semua logam bersifat magnetis.';
  return `${u.nama} tidak ditarik magnet.`;
};
export type Kutub = 'U' | 'S';
export const lawan = (k: Kutub): Kutub => (k === 'U' ? 'S' : 'U');
/** What two poles that face each other do. */
export const interaksi = (a: Kutub, b: Kutub) => (a === b ? 'tolak' : 'tarik');
/** Force between two facing poles, stronger when closer; + pulls together. */
export const gayaKutub = (a: Kutub, b: Kutub, jarak: number) => ((a === b ? -1 : 1) * 9) / (jarak + 0.7) ** 2;
export interface Titik2 {
  x: number;
  y: number;
}
export type Sumber = Titik2 & { q: 1 | -1 };
/** Direction of the magnetic field at a point; lines leave U (+) and enter S (−). */
export function medan(p: Titik2, s: Sumber[]): Titik2 {
  let [x, y] = [0, 0];
  for (const a of s) {
    const [dx, dy] = [p.x - a.x, p.y - a.y];
    const r3 = Math.max(1e-6, (dx * dx + dy * dy) ** 1.5);
    x += (a.q * dx) / r3;
    y += (a.q * dy) / r3;
  }
  return { x, y };
}
/** One field line that starts beside a pole and is followed until it meets another pole or leaves the sheet. */
export function garisMedan(awal: Sumber, sudut: number, s: Sumber[], batas: (p: Titik2) => boolean, h = 0.09, r = 0.2): Titik2[] {
  let p: Titik2 = { x: awal.x + r * Math.cos(sudut), y: awal.y + r * Math.sin(sudut) };
  const g = [p];
  for (let i = 0; i < 700; i++) {
    const arah = (q: Titik2) => {
      const m = medan(q, s);
      const n = Math.hypot(m.x, m.y) || 1;
      return { x: (awal.q * m.x) / n, y: (awal.q * m.y) / n };
    };
    const a = arah(p);
    const b = arah({ x: p.x + (a.x * h) / 2, y: p.y + (a.y * h) / 2 });
    p = { x: p.x + b.x * h, y: p.y + b.y * h };
    if (!batas(p)) break;
    g.push(p);
    if (s.some((q) => q.q !== awal.q && Math.hypot(q.x - p.x, q.y - p.y) < r)) break;
  }
  return g;
}

/* ------------------------------------------------- Modul 2: what forces do */
export type Pengaruh = 'gerak' | 'henti' | 'arah' | 'bentuk';
export const PENGARUH: Pengaruh[] = ['gerak', 'henti', 'arah', 'bentuk'];
export type Coba = 'tendang' | 'rem' | 'bantal' | 'raket' | 'plastisin' | 'botol' | 'kaleng';
export interface DataCoba {
  pengaruh: Pengaruh;
  nama: string;
  gaya: Jenis[];
  awal: string;
  akhir: string;
  simpul: string;
}
export const COBA: Record<Coba, DataCoba> = {
  tendang: { pengaruh: 'gerak', nama: 'Menendang bola', gaya: ['otot'], awal: 'Bola diam di lantai.', akhir: 'Bola bergerak menggelinding.', simpul: 'Gaya membuat benda diam menjadi bergerak.' },
  rem: { pengaruh: 'henti', nama: 'Mengerem roda sepeda', gaya: ['otot', 'gesek'], awal: 'Roda berputar cepat.', akhir: 'Roda melambat lalu diam.', simpul: 'Gaya gesek rem menghentikan benda yang bergerak.' },
  bantal: { pengaruh: 'henti', nama: 'Mobil menabrak bantalan', gaya: ['pegas'], awal: 'Mobil mainan melaju.', akhir: 'Mobil berhenti di bantalan.', simpul: 'Gaya dari bantalan menghentikan benda yang bergerak.' },
  raket: { pengaruh: 'arah', nama: 'Memukul bola dengan raket', gaya: ['otot'], awal: 'Bola melaju lurus.', akhir: 'Bola berbelok ke arah lain.', simpul: 'Gaya mengubah arah gerak benda.' },
  plastisin: { pengaruh: 'bentuk', nama: 'Menekan plastisin', gaya: ['otot'], awal: 'Plastisin bulat.', akhir: 'Plastisin menjadi pipih.', simpul: 'Gaya mengubah bentuk benda.' },
  botol: { pengaruh: 'bentuk', nama: 'Meremas botol plastik', gaya: ['otot'], awal: 'Botol tegak dan utuh.', akhir: 'Botol menjadi penyok.', simpul: 'Gaya mengubah bentuk benda.' },
  kaleng: { pengaruh: 'bentuk', nama: 'Menekan kaleng', gaya: ['otot'], awal: 'Kaleng tegak dan utuh.', akhir: 'Kaleng menjadi pendek dan penyok.', simpul: 'Gaya mengubah bentuk benda.' },
};
export const JUDUL_PENGARUH: Record<Pengaruh, string> = { gerak: 'Diam menjadi bergerak', henti: 'Bergerak menjadi diam', arah: 'Mengubah arah gerak', bentuk: 'Mengubah bentuk' };
/** Part of the squeeze that stays after the press is lifted. */
export const SISA_TEKAN: Record<'plastisin' | 'botol' | 'kaleng', number> = { plastisin: 1, botol: 0.72, kaleng: 0.95 };

/* ------------------------------------------------- Modul 4: useful or harmful */
export type Sisi = 'manfaat' | 'rugi';
export type SituasiId = 'rem' | 'sepatu' | 'kulkas' | 'kompas' | 'trampolin' | 'tulis' | 'ban' | 'engsel' | 'lemari' | 'pecah' | 'kartu' | 'sol';
export const SITUASI: Record<SituasiId, { sisi: Sisi; gaya: Jenis; teks: string; tanya: string; solusi?: string }> = {
  rem: { sisi: 'manfaat', gaya: 'gesek', teks: 'Rem menghentikan laju sepeda', tanya: 'Apakah kita terbantu saat sepeda bisa berhenti?' },
  ban: { sisi: 'rugi', gaya: 'gesek', teks: 'Ban sepeda cepat aus', tanya: 'Ban terkikis jalan. Apakah kita senang?', solusi: 'Pompa ban cukup keras dan ganti ban yang gundul.' },
  sepatu: { sisi: 'manfaat', gaya: 'gesek', teks: 'Alas sepatu beralur mencegah terpeleset', tanya: 'Apakah alas beralur membuat kita aman?' },
  engsel: { sisi: 'rugi', gaya: 'gesek', teks: 'Engsel pintu berdecit dan macet', tanya: 'Pintu jadi sulit dibuka. Apakah itu membantu?', solusi: 'Beri oli supaya engselnya licin.' },
  kulkas: { sisi: 'manfaat', gaya: 'magnet', teks: 'Pintu kulkas menutup rapat', tanya: 'Apakah makanan tetap dingin kalau pintunya rapat?' },
  lemari: { sisi: 'rugi', gaya: 'gesek', teks: 'Lemari berat sulit didorong', tanya: 'Mendorongnya butuh tenaga besar. Apakah itu membantu?', solusi: 'Pasang roda di bawah lemari.' },
  kompas: { sisi: 'manfaat', gaya: 'magnet', teks: 'Kompas menunjukkan arah utara', tanya: 'Apakah kompas membantu kita mencari arah?' },
  pecah: { sisi: 'rugi', gaya: 'gravitasi', teks: 'Gelas jatuh lalu pecah', tanya: 'Gelasnya rusak. Apakah kita senang?', solusi: 'Letakkan gelas jauh dari tepi meja.' },
  trampolin: { sisi: 'manfaat', gaya: 'pegas', teks: 'Trampolin memantulkan kita ke atas', tanya: 'Apakah kita bisa melompat lebih tinggi?' },
  kartu: { sisi: 'rugi', gaya: 'magnet', teks: 'Kartu bank rusak dekat magnet', tanya: 'Kartunya tidak bisa dipakai. Apakah itu membantu?', solusi: 'Jauhkan kartu dari magnet.' },
  tulis: { sisi: 'manfaat', gaya: 'gesek', teks: 'Pensil bisa menulis di kertas', tanya: 'Apakah kita terbantu saat pensil meninggalkan goresan?' },
  sol: { sisi: 'rugi', gaya: 'gesek', teks: 'Alas sandal menipis', tanya: 'Sandal jadi licin dan rusak. Apakah kita senang?', solusi: 'Ganti sandal yang alasnya sudah tipis.' },
};
export const SITUASI_ID = Object.keys(SITUASI) as SituasiId[];
