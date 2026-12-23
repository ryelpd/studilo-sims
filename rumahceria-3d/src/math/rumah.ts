/* ============================================================================
 * RumahCeria: what is said about caring for a home, what has to be cleaned,
 * where places lie, and the map the child draws. Pure data and functions.
 * Ground coordinates: +x is right, +z is towards the child. Home faces the
 * child, so "depan" is +z, and right is right for somebody who faces the door.
 * ========================================================================== */

/* ------------------------------------------------- reading along */
export const kata = (k: string) => k.split(' ').filter(Boolean);
export const lafal = (k: string) => k;
/** Start of every word and the end of the sentence in ms, for voices that do not report where they are. */
export function jadwalKata(k: string): number[] {
  const out = [0];
  for (const w of kata(k)) out.push(out[out.length - 1] + 210 + 58 * w.replace(/[^\p{L}\p{N}]/gu, '').length + (/[,.!?]$/.test(w) ? 160 : 0));
  return out;
}
/** The word that is being spoken at character `c` of the sentence. */
export function kataDi(k: string, c: number): number {
  let n = 0;
  const w = kata(k);
  for (let i = 0; i < w.length; i++) {
    n += w[i].length + 1;
    if (c < n) return i;
  }
  return w.length - 1;
}
export const daftar = (n: string[]) => (n.length < 2 ? (n[0] ?? '') : n.length === 2 ? `${n[0]} dan ${n[1]}` : `${n.slice(0, -1).join(', ')}, dan ${n[n.length - 1]}`);

/* ------------------------------------------------- 1. two houses */
export type TitikId = 'jendela' | 'lantai' | 'sampah' | 'mainan' | 'tanaman';
export const TITIK: Record<TitikId, { nama: string; sehat: string; tidak: string; rawat: string; untuk: string }> = {
  jendela: { nama: 'Jendela', sehat: 'Jendela terbuka, udara segar.', tidak: 'Jendela tertutup, ruangan pengap.', rawat: 'Buka jendela setiap pagi.', untuk: 'Udara segar dan cahaya matahari masuk ke dalam rumah.' },
  lantai: { nama: 'Lantai', sehat: 'Lantai bersih dan kering.', tidak: 'Air tergenang, lantai licin.', rawat: 'Sapu lantai dan keringkan air yang tergenang.', untuk: 'Kita tidak terpeleset dan nyamuk tidak datang.' },
  sampah: { nama: 'Sampah', sehat: 'Sampah ada di tempatnya.', tidak: 'Sampah berserakan dan bau.', rawat: 'Buang sampah ke tempat sampah.', untuk: 'Rumah tidak bau dan lalat tidak datang.' },
  mainan: { nama: 'Mainan', sehat: 'Mainan rapi di rak.', tidak: 'Mainan berantakan di lantai.', rawat: 'Simpan mainan setelah bermain.', untuk: 'Mainan mudah dicari dan kita tidak tersandung.' },
  tanaman: { nama: 'Tanaman', sehat: 'Tanaman hijau dan segar.', tidak: 'Tanaman layu dan kering.', rawat: 'Siram tanaman setiap hari.', untuk: 'Halaman menjadi sejuk dan indah.' },
};
export const SEMUA_TITIK = Object.keys(TITIK) as TitikId[];

/* ------------------------------------------------- 2. caring */
export type AreaId = 'ruang' | 'halaman';
export type AlatId = 'sapu' | 'tong' | 'rak' | 'gembor';
export type Jenis = 'debu' | 'daun' | 'kertas' | 'botol' | 'pisang' | 'apel' | 'gelas' | 'kantong' | 'koran' | 'bola' | 'boneka' | 'mobil' | 'balok' | 'ember' | 'mejadebu' | 'tanaman';
export interface Kotoran { id: string; alat: AlatId; jenis: Jenis; p: [x: number, z: number] }
export const AREA: Record<AreaId, { nama: string; mulai: string; hebat: string; alat: Record<AlatId, { nama: string; tugas: string; bantu: string; beres: string }> }> = {
  ruang: {
    nama: 'Ruang Keluarga',
    mulai: 'Pilih satu alat. Ayo rawat ruang keluarga!',
    hebat: 'Hebat! Ruang keluarga sekarang bersih, rapi, dan nyaman.',
    alat: {
      sapu: { nama: 'Sapu', tugas: 'Menyapu debu', bantu: 'Debu di lantai dibersihkan dengan sapu.', beres: 'Lantai sudah bersih dari debu.' },
      tong: { nama: 'Tempat Sampah', tugas: 'Membuang sampah', bantu: 'Sampah dimasukkan ke tempat sampah.', beres: 'Semua sampah sudah di tempatnya.' },
      rak: { nama: 'Rak & Kemoceng', tugas: 'Merapikan mainan dan meja', bantu: 'Mainan disimpan di rak. Meja dibersihkan dengan kemoceng.', beres: 'Mainan rapi dan meja sudah bersih.' },
      gembor: { nama: 'Gembor Air', tugas: 'Menyiram tanaman', bantu: 'Tanaman layu disiram dengan gembor.', beres: 'Tanaman segar dan berbunga lagi.' },
    },
  },
  halaman: {
    nama: 'Halaman Rumah',
    mulai: 'Pilih satu alat. Ayo rawat halaman rumah!',
    hebat: 'Hebat! Halaman rumah sekarang bersih, rapi, dan nyaman.',
    alat: {
      sapu: { nama: 'Sapu Lidi', tugas: 'Menyapu daun kering', bantu: 'Daun kering disapu dengan sapu lidi.', beres: 'Halaman sudah bersih dari daun kering.' },
      tong: { nama: 'Tempat Sampah', tugas: 'Membuang sampah', bantu: 'Sampah dimasukkan ke tempat sampah.', beres: 'Semua sampah sudah di tempatnya.' },
      rak: { nama: 'Keranjang Mainan', tugas: 'Merapikan mainan', bantu: 'Mainan disimpan di keranjang.', beres: 'Mainan sudah rapi di keranjang.' },
      gembor: { nama: 'Gembor Air', tugas: 'Menyiram tanaman', bantu: 'Tanaman layu disiram dengan gembor.', beres: 'Tanaman segar dan berbunga lagi.' },
    },
  },
};
export const SEMUA_ALAT: AlatId[] = ['sapu', 'tong', 'rak', 'gembor'];
export const KOTORAN: Record<AreaId, Kotoran[]> = {
  ruang: [
    { id: 'd1', alat: 'sapu', jenis: 'debu', p: [-3.6, 0.1] }, { id: 'd2', alat: 'sapu', jenis: 'debu', p: [-2.2, 1.75] }, { id: 'd3', alat: 'sapu', jenis: 'debu', p: [0.2, 2.05] }, { id: 'd4', alat: 'sapu', jenis: 'debu', p: [2.7, 0.75] }, { id: 'd5', alat: 'sapu', jenis: 'debu', p: [-1.9, -1.35] },
    { id: 's1', alat: 'tong', jenis: 'kertas', p: [-1.0, 1.05] }, { id: 's2', alat: 'tong', jenis: 'botol', p: [1.5, 1.85] }, { id: 's3', alat: 'tong', jenis: 'pisang', p: [-3.7, 1.55] },
    { id: 'm1', alat: 'rak', jenis: 'bola', p: [3.0, 2.0] }, { id: 'm2', alat: 'rak', jenis: 'boneka', p: [-2.7, 0.75] }, { id: 'm3', alat: 'rak', jenis: 'mobil', p: [1.75, 0.55] }, { id: 'm4', alat: 'rak', jenis: 'balok', p: [2.6, -0.75] },
    { id: 'k1', alat: 'rak', jenis: 'mejadebu', p: [-0.45, -0.75] }, { id: 'k2', alat: 'rak', jenis: 'mejadebu', p: [0.75, -0.7] },
    { id: 't1', alat: 'gembor', jenis: 'tanaman', p: [-5.35, -2.45] }, { id: 't2', alat: 'gembor', jenis: 'tanaman', p: [1.35, -2.75] },
  ],
  halaman: [
    { id: 'd1', alat: 'sapu', jenis: 'daun', p: [-3.3, 0.55] }, { id: 'd2', alat: 'sapu', jenis: 'daun', p: [-2.0, 1.95] }, { id: 'd3', alat: 'sapu', jenis: 'daun', p: [0.35, 1.25] }, { id: 'd4', alat: 'sapu', jenis: 'daun', p: [2.55, 0.35] }, { id: 'd5', alat: 'sapu', jenis: 'daun', p: [3.6, 1.55] }, { id: 'd6', alat: 'sapu', jenis: 'daun', p: [-0.7, 0.1] }, { id: 'd7', alat: 'sapu', jenis: 'daun', p: [1.7, 2.35] },
    { id: 's1', alat: 'tong', jenis: 'gelas', p: [-1.75, 0.8] }, { id: 's2', alat: 'tong', jenis: 'koran', p: [1.35, 0.55] }, { id: 's3', alat: 'tong', jenis: 'kantong', p: [-3.6, 1.75] }, { id: 's4', alat: 'tong', jenis: 'apel', p: [2.7, 1.45] },
    { id: 'm1', alat: 'rak', jenis: 'bola', p: [-0.75, 2.3] }, { id: 'm2', alat: 'rak', jenis: 'ember', p: [0.5, 2.55] }, { id: 'm3', alat: 'rak', jenis: 'mobil', p: [-0.55, 1.3] },
    { id: 't1', alat: 'gembor', jenis: 'tanaman', p: [2.2, -2.1] }, { id: 't2', alat: 'gembor', jenis: 'tanaman', p: [3.35, -2.1] }, { id: 't3', alat: 'gembor', jenis: 'tanaman', p: [4.5, -2.1] },
  ],
};
export const sisa = (a: AreaId, beres: string[], alat?: AlatId) => KOTORAN[a].filter((k) => (!alat || k.alat === alat) && !beres.includes(k.id));

/* ------------------------------------------------- 3. around my home */
export type Arah = 'depan' | 'belakang' | 'kanan' | 'kiri';
export const SEMUA_ARAH: Arah[] = ['depan', 'belakang', 'kanan', 'kiri'];
export const ARAH: Record<Arah, { nama: string; di: string }> = { depan: { nama: 'Depan', di: 'Di depan' }, belakang: { nama: 'Belakang', di: 'Di belakang' }, kanan: { nama: 'Kanan', di: 'Di sebelah kanan' }, kiri: { nama: 'Kiri', di: 'Di sebelah kiri' } };
/** Where something lies as seen from home. */
export const arah = (dx: number, dz: number): Arah => (Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'kanan' : 'kiri') : dz > 0 ? 'depan' : 'belakang');
export const kalimatLetak = (nama: string, a: Arah) => `${ARAH[a].di} rumahku ada ${nama}.`;
export type TempatId = 'rumahku' | 'jalan' | 'rumput' | 'taman' | 'warung' | 'tetangga' | 'sekolah' | 'pohon' | 'sungai' | 'jembatan';
export const TEMPAT: Record<TempatId, { nama: string; sebut: string; alami: boolean; p: [number, number]; sebab: string }> = {
  rumahku: { nama: 'Rumahku', sebut: 'rumahku', alami: false, p: [0, 0], sebab: 'Rumah dibangun oleh tukang.' },
  jalan: { nama: 'Jalan Raya', sebut: 'jalan raya', alami: false, p: [0, 2.35], sebab: 'Jalan dibuat manusia untuk dilewati.' },
  rumput: { nama: 'Rumput', sebut: 'rumput hijau', alami: true, p: [-1.0, 1.32], sebab: 'Rumput tumbuh dari tanah.' },
  taman: { nama: 'Taman Bermain', sebut: 'taman bermain', alami: false, p: [2.95, 0.05], sebab: 'Ayunan dan perosotan dibuat manusia.' },
  warung: { nama: 'Warung', sebut: 'warung', alami: false, p: [5.75, 0], sebab: 'Warung dibangun manusia untuk berjualan.' },
  tetangga: { nama: 'Rumah Tetangga', sebut: 'rumah tetangga', alami: false, p: [-2.75, 0], sebab: 'Rumah dibangun oleh tukang.' },
  sekolah: { nama: 'Sekolah', sebut: 'sekolah', alami: false, p: [-5.45, 0], sebab: 'Sekolah dibangun manusia untuk belajar.' },
  pohon: { nama: 'Pohon Besar', sebut: 'pohon besar', alami: true, p: [-1.15, -1.75], sebab: 'Pohon tumbuh dari tanah.' },
  sungai: { nama: 'Sungai Kecil', sebut: 'sungai kecil', alami: true, p: [0.7, -3.0], sebab: 'Air sungai mengalir dari alam.' },
  jembatan: { nama: 'Jembatan', sebut: 'jembatan', alami: false, p: [2.45, -3.0], sebab: 'Jembatan dibuat manusia untuk menyeberang.' },
};
export const SEMUA_TEMPAT = Object.keys(TEMPAT) as TempatId[];
export const arahTempat = (t: TempatId) => arah(TEMPAT[t].p[0] - TEMPAT.rumahku.p[0], TEMPAT[t].p[1] - TEMPAT.rumahku.p[1]);
export const kalimatTempat = (t: TempatId) => (t === 'rumahku' ? 'Ini rumahku. Apa saja yang ada di sekitarnya?' : kalimatLetak(TEMPAT[t].sebut, arahTempat(t)));
export const kalimatAlam = (t: TempatId) => `${TEMPAT[t].nama} termasuk lingkungan ${TEMPAT[t].alami ? 'alami' : 'buatan'}.`;

/* ------------------------------------------------- 4. my own map */
export type KuasId = 'jalan' | 'sungai' | 'rumput';
export const KUAS: Record<KuasId, { nama: string; sebut: string; warna: string; lebar: number }> = {
  jalan: { nama: 'Jalan', sebut: 'jalan', warna: '#8d939b', lebar: 0.6 },
  sungai: { nama: 'Sungai', sebut: 'sungai', warna: '#6fbfe8', lebar: 0.7 },
  rumput: { nama: 'Rumput', sebut: 'rumput hijau', warna: '#8fc768', lebar: 0.95 },
};
export const SEMUA_KUAS = Object.keys(KUAS) as KuasId[];
export type IbadahId = 'masjid' | 'gereja' | 'pura' | 'wihara' | 'kelenteng';
export const SEMUA_IBADAH: IbadahId[] = ['masjid', 'gereja', 'pura', 'wihara', 'kelenteng'];
export type StempelId = 'rumahku' | 'sekolah' | 'tetangga' | 'taman' | 'toko' | 'pohon' | 'bunga' | IbadahId;
export const STEMPEL: Record<StempelId, { nama: string; sebut: string }> = {
  rumahku: { nama: 'Rumahku', sebut: 'rumahku' }, sekolah: { nama: 'Sekolah', sebut: 'sekolah' }, tetangga: { nama: 'Rumah Tetangga', sebut: 'rumah tetangga' }, taman: { nama: 'Taman', sebut: 'taman' }, toko: { nama: 'Toko', sebut: 'toko' }, pohon: { nama: 'Pohon', sebut: 'pohon' }, bunga: { nama: 'Bunga', sebut: 'bunga' },
  masjid: { nama: 'Masjid', sebut: 'masjid' }, gereja: { nama: 'Gereja', sebut: 'gereja' }, pura: { nama: 'Pura', sebut: 'pura' }, wihara: { nama: 'Wihara', sebut: 'wihara' }, kelenteng: { nama: 'Kelenteng', sebut: 'kelenteng' },
};
export type Titik = [x: number, z: number];
export interface Garis { kuas: KuasId; t: Titik[] }
export interface Tempel { no: number; id: StempelId; p: Titik }
export interface Denah { garis: Garis[]; tempel: Tempel[] }
export const DENAH_W = 12;
export const DENAH_D = 6.5;
export const MAKS_TEMPEL = 20;
export const DENAH_AWAL: Denah = { garis: [], tempel: [{ no: 0, id: 'rumahku', p: [0, 0.1] }] };
const TEPI = [0.85, 0.62];
export const jepit = ([x, z]: Titik): Titik => [Math.max(TEPI[0] - DENAH_W / 2, Math.min(DENAH_W / 2 - TEPI[0], x)), Math.max(1.15 - DENAH_D / 2, Math.min(DENAH_D / 2 - TEPI[1], z))];
export const diKertas = ([x, z]: Titik) => Math.abs(x) <= DENAH_W / 2 && Math.abs(z) <= DENAH_D / 2;
const kecil = (id: StempelId) => id === 'bunga' || id === 'pohon';
/** Nearest free place, so that no sticker stands inside another one. */
export function tempatBebas(p: Titik, id: StempelId, lain: Tempel[]): Titik {
  const bebas = (q: Titik) => lain.every((l) => Math.hypot((q[0] - l.p[0]) / 1.25, q[1] - l.p[1]) >= (kecil(id) || kecil(l.id) ? 0.62 : 0.98));
  const awal = jepit(p);
  if (bebas(awal)) return awal;
  for (let r = 0.2; r < 9; r += 0.2)
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const q: Titik = [awal[0] + Math.cos(a) * r, awal[1] + Math.sin(a) * r];
      const j = jepit(q);
      if (j[0] === q[0] && j[1] === q[1] && bebas(q)) return q;
    }
  return awal;
}
/** Adds a point to a line unless the finger has hardly moved. */
export const tambahTitik = (t: Titik[], p: Titik): Titik[] => (t.length && Math.hypot(p[0] - t[t.length - 1][0], p[1] - t[t.length - 1][1]) < 0.1 ? t : [...t, p]);
/** Where roads cross rivers: a bridge is drawn there, along the road. */
export function jembatanDi(garis: Garis[]): Array<{ p: Titik; sudut: number }> {
  const out: Array<{ p: Titik; sudut: number }> = [];
  const ruas = (g: Garis) => g.t.slice(1).map((b, i): [Titik, Titik] => [g.t[i], b]);
  for (const j of garis.filter((g) => g.kuas === 'jalan'))
    for (const s of garis.filter((g) => g.kuas === 'sungai'))
      for (const [a, b] of ruas(j))
        for (const [c, d] of ruas(s)) {
          const [rx, rz, sx, sz] = [b[0] - a[0], b[1] - a[1], d[0] - c[0], d[1] - c[1]];
          const n = rx * sz - rz * sx;
          if (Math.abs(n) < 1e-9) continue;
          const u = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / n;
          const v = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / n;
          if (u < 0 || u > 1 || v < 0 || v > 1) continue;
          const p: Titik = [a[0] + rx * u, a[1] + rz * u];
          if (out.every((o) => Math.hypot(o.p[0] - p[0], o.p[1] - p[1]) > 0.7)) out.push({ p, sudut: Math.atan2(rz, rx) });
        }
  return out;
}
/** What lies on each side of home, nearest first, without repeating itself. */
export function sekitar(d: Denah): Record<Arah, string[]> {
  const out: Record<Arah, string[]> = { depan: [], belakang: [], kanan: [], kiri: [] };
  const r = d.tempel.find((t) => t.id === 'rumahku');
  if (!r) return out;
  const semua: Array<{ sebut: string; dx: number; dz: number }> = d.tempel.filter((t) => t !== r).map((t) => ({ sebut: STEMPEL[t.id].sebut, dx: t.p[0] - r.p[0], dz: t.p[1] - r.p[1] }));
  for (const g of d.garis) {
    // the nearest part that is not under the house itself
    const q = g.t.map(([x, z]) => ({ dx: x - r.p[0], dz: z - r.p[1] })).filter((o) => Math.hypot(o.dx, o.dz) > 0.6).sort((a, b) => Math.hypot(a.dx, a.dz) - Math.hypot(b.dx, b.dz))[0];
    if (q) semua.push({ sebut: KUAS[g.kuas].sebut, ...q });
  }
  semua.sort((a, b) => Math.hypot(a.dx, a.dz) - Math.hypot(b.dx, b.dz));
  for (const s of semua) {
    const a = arah(s.dx, s.dz);
    if (!out[a].includes(s.sebut)) out[a].push(s.sebut);
  }
  return out;
}
export function ceritaDenah(d: Denah): string[] {
  const s = sekitar(d);
  const isi = SEMUA_ARAH.filter((a) => s[a].length).map((a) => kalimatLetak(daftar(s[a]), a));
  return isi.length ? ['Ini denah rumahku.', ...isi] : [];
}
