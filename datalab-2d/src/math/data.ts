/* ============================================================================
 * DataLab core: datasets, order, tallies, axis, comparison and sentences.
 * One list of numbers per dataset feeds the table, the pictogram and the bars.
 * ========================================================================== */
export const MAKS = 15;
/** Bar colours that stay apart for normal, protan, deutan and tritan vision (all pairs ≥ 8 in OKLab ×100). */
export const WARNA = ['#3f7fd0', '#e07b39', '#1d7a55', '#efc14e', '#6b3fa0', '#e58fb0'];
export type IkonId =
  | 'bola' | 'raket' | 'renang' | 'basket' | 'sepeda' | 'sepatu' | 'rakyat' | 'sains' | 'komik' | 'ensiklopedia' | 'majalah'
  | 'tomat' | 'cabai' | 'bayam' | 'terong' | 'wortel' | 'bintang' | 'hati' | 'daun' | 'awan' | 'matahari' | 'bunga' | 'pelangi';
export const IKON_SURVEI: IkonId[] = ['bintang', 'hati', 'daun', 'awan', 'matahari', 'bunga', 'pelangi', 'bola', 'raket', 'basket', 'sepeda', 'tomat', 'wortel', 'komik', 'sains'];
export interface Kategori {
  /** short name on axis and table */
  label: string;
  /** name in sentences */
  sebut?: string;
  ikon: IkonId;
}
export interface Dataset {
  judul: string;
  /** heading of the category column / axis */
  kolom: string;
  /** what one datum is: siswa, buku, kg */
  satuan: string;
  /** title of the frequency axis */
  sumbu: string;
  kat: Kategori[];
  awal: number[];
  /** palette index per category, close to the colour of the thing itself */
  warna?: number[];
}
export const warnaKat = (d: Dataset, k: number) => WARNA[d.warna?.[k] ?? k];
export type DsId = 'olahraga' | 'buku' | 'panen' | 'sepatu' | 'survei';
const K = (label: string, ikon: IkonId, sebut?: string): Kategori => ({ label, ikon, sebut });
export const DATASET: Record<Exclude<DsId, 'survei'>, Dataset> = {
  olahraga: { judul: 'Olahraga Kegemaran', kolom: 'Olahraga', satuan: 'siswa', sumbu: 'Banyak siswa', kat: [K('Basket', 'basket'), K('Sepak Bola', 'bola'), K('Renang', 'renang'), K('Bersepeda', 'sepeda'), K('Bulu Tangkis', 'raket')], awal: [5, 10, 6, 4, 8], warna: [1, 4, 0, 2, 5] },
  buku: { judul: 'Peminjaman Buku', kolom: 'Jenis buku', satuan: 'buku', sumbu: 'Banyak buku', kat: [K('Cerita Rakyat', 'rakyat'), K('Sains', 'sains'), K('Komik Edukasi', 'komik'), K('Ensiklopedia', 'ensiklopedia'), K('Majalah Anak', 'majalah')], awal: [7, 5, 12, 3, 6], warna: [1, 2, 3, 0, 5] },
  panen: { judul: 'Panen Kebun Sekolah', kolom: 'Sayuran', satuan: 'kg', sumbu: 'Berat (kg)', kat: [K('Tomat', 'tomat'), K('Cabai', 'cabai'), K('Bayam', 'bayam'), K('Terong', 'terong'), K('Wortel', 'wortel')], awal: [9, 3, 6, 7, 11], warna: [5, 3, 2, 4, 1] },
  sepatu: { judul: 'Ukuran Sepatu Kelas', kolom: 'Ukuran', satuan: 'siswa', sumbu: 'Banyak siswa', kat: ['36', '34', '38', '35', '37'].map((n) => K(n, 'sepatu', `Ukuran ${n}`)), awal: [9, 4, 2, 7, 6] },
};
export const DS_NAMA: Record<DsId, string> = { olahraga: 'Olahraga', buku: 'Buku', panen: 'Panen', sepatu: 'Sepatu', survei: 'Survei Kami' };
export const sebut = (k: Kategori) => k.sebut ?? k.label;

export type Urut = 'naik' | 'turun' | 'abjad';
export const URUT: Record<Urut, string> = { naik: 'Terkecil ke Terbesar', turun: 'Terbesar ke Terkecil', abjad: 'Abjad A–Z' };
/** Category indices in the wanted order (stable for equal values). */
export function urutan(kat: Kategori[], nilai: number[], u: Urut): number[] {
  const beda = { naik: (a: number, b: number) => nilai[a] - nilai[b], turun: (a: number, b: number) => nilai[b] - nilai[a], abjad: (a: number, b: number) => kat[a].label.localeCompare(kat[b].label, 'id', { numeric: true }) }[u];
  return kat.map((_, i) => i).sort((a, b) => beda(a, b) || a - b);
}
export const jumlah = (v: number[]) => v.reduce((a, b) => a + b, 0);
/** End of the frequency axis: 10, 12 or 15, always with one free unit above the largest value. */
export const skala = (v: number[]) => [10, 12, MAKS].find((m) => Math.max(...v) < m) ?? MAKS;
export const jepit = (n: number, maks = MAKS) => Math.max(0, Math.min(maks, Math.round(n)));

/** Tally strokes of n in units of one stroke height; every fifth stroke crosses its group. */
export function turus(n: number): { garis: Array<[[number, number], [number, number]]>; lebar: number } {
  const garis: Array<[[number, number], [number, number]]> = [];
  const [jarak, antar] = [0.24, 0.42];
  let x = 0;
  for (let i = 1; i <= n; i++) {
    if (i % 5) {
      garis.push([[x, 0], [x, 1]]);
      x += jarak;
    } else {
      garis.push([[x - jarak * 4 - 0.1, 0.16], [x - jarak + 0.1, 0.84]]);
      x += antar - jarak;
    }
  }
  return { garis, lebar: garis.length ? Math.max(...garis.flat().map((p) => p[0])) : 0 };
}
/** Raw data: one entry (category index) per datum, in a fixed shuffled order. */
export function mentah(nilai: number[]): number[] {
  const a = nilai.flatMap((n, i) => Array<number>(n).fill(i));
  let s = 7;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) % 2147483648;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ------------------------------------------------- analysis */
export const ekstrem = (v: number[], jenis: 'maks' | 'min') => {
  const m = jenis === 'maks' ? Math.max(...v) : Math.min(...v);
  return { nilai: m, di: v.flatMap((n, i) => (n === m ? [i] : [])) };
};
const daftar = (a: string[]) => (a.length < 2 ? (a[0] ?? '') : `${a.slice(0, -1).join(', ')} dan ${a[a.length - 1]}`);
/** "lebih banyak 4 siswa"; weights are heavier rather than more. */
const lebih = (d: Dataset) => (d.satuan === 'kg' ? 'lebih berat' : 'lebih banyak');
export function kalimat(d: Dataset, v: number[]) {
  const nm = (i: number) => sebut(d.kat[i]);
  return {
    ekstrem(j: 'maks' | 'min') {
      const { nilai, di } = ekstrem(v, j);
      const kata = d.satuan === 'kg' ? (j === 'maks' ? 'paling berat' : 'paling ringan') : j === 'maks' ? 'paling banyak' : 'paling sedikit';
      if (di.length === v.length) return `Semua sama, yaitu ${nilai} ${d.satuan}.`;
      return `${daftar(di.map(nm))} ${kata}, yaitu ${nilai} ${d.satuan}.`;
    },
    selisih(a: number, b: number) {
      const [x, y] = v[a] >= v[b] ? [a, b] : [b, a];
      return v[x] === v[y] ? `${nm(a)} dan ${nm(b)} sama, yaitu ${v[a]} ${d.satuan}.` : `${nm(x)} ${lebih(d)} ${v[x] - v[y]} ${d.satuan} daripada ${nm(y)}.`;
    },
    total: () => `Jumlah semuanya ${jumlah(v)} ${d.satuan}.`,
  };
}
