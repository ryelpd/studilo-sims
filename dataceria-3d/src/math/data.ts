/* ============================================================================
 * DataCeria core: themes, counts and what can be read from them. The same
 * counts appear as objects, list, tally table and picture diagram. Pure;
 * tested in data.test.ts. At most 4 kinds of at most 10 things (Fase A).
 * ========================================================================== */

export type KatId =
  | 'apel' | 'pisang' | 'jeruk' | 'stroberi'
  | 'kucing' | 'kelinci' | 'burung' | 'ikan'
  | 'bola' | 'boneka' | 'mobil' | 'balok'
  | 'pensil' | 'penghapus' | 'krayon' | 'buku'
  | 'merah' | 'kuning' | 'hijau' | 'biru';
export const NAMA: Record<KatId, string> = {
  apel: 'Apel', pisang: 'Pisang', jeruk: 'Jeruk', stroberi: 'Stroberi',
  kucing: 'Kucing', kelinci: 'Kelinci', burung: 'Burung', ikan: 'Ikan',
  bola: 'Bola', boneka: 'Boneka', mobil: 'Mobil', balok: 'Balok',
  pensil: 'Pensil', penghapus: 'Penghapus', krayon: 'Krayon', buku: 'Buku',
  merah: 'Merah', kuning: 'Kuning', hijau: 'Hijau', biru: 'Biru',
};
export const KATS = Object.keys(NAMA) as KatId[];

export type TemaId = 'buah' | 'hewan' | 'mainan' | 'alat';
export interface Kumpulan {
  judul: string;
  /** "Buah yang paling banyak adalah …" */
  benda: string;
  cats: KatId[];
}
export const TEMA: Record<TemaId, Kumpulan & { awal: number[] }> = {
  buah: { judul: 'Buah di Keranjang', benda: 'Buah', cats: ['apel', 'pisang', 'jeruk', 'stroberi'], awal: [6, 3, 5, 3] },
  hewan: { judul: 'Hewan di Taman', benda: 'Hewan', cats: ['kucing', 'kelinci', 'burung', 'ikan'], awal: [4, 5, 7, 2] },
  mainan: { judul: 'Mainan di Rak', benda: 'Mainan', cats: ['bola', 'boneka', 'mobil', 'balok'], awal: [5, 2, 4, 5] },
  alat: { judul: 'Alat Tulis di Meja', benda: 'Alat tulis', cats: ['pensil', 'penghapus', 'krayon', 'buku'], awal: [6, 2, 4, 3] },
};
export const TEMAS = Object.keys(TEMA) as TemaId[];

export type SurveiId = 'buah' | 'warna' | 'hewan' | 'bebas';
export const SURVEI: Record<SurveiId, Kumpulan> = {
  buah: { judul: 'Buah Kesukaan Kita', benda: 'Buah', cats: ['apel', 'pisang', 'jeruk', 'stroberi'] },
  warna: { judul: 'Warna Kesukaan Kita', benda: 'Warna', cats: ['merah', 'kuning', 'hijau', 'biru'] },
  hewan: { judul: 'Hewan Peliharaan Kita', benda: 'Hewan', cats: ['kucing', 'kelinci', 'burung', 'ikan'] },
  bebas: { judul: 'Pilihan Kelas Kita', benda: 'Pilihan', cats: ['bola', 'boneka', 'buku'] },
};
export const SURVEIS = Object.keys(SURVEI) as SurveiId[];
export const MAKS = 10;

const KATA = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
export function numberWord(n: number): string {
  if (n < 12) return KATA[n];
  if (n < 20) return `${KATA[n - 10]} belas`;
  const t = Math.floor(n / 10);
  return `${KATA[t]} puluh${n % 10 ? ` ${KATA[n % 10]}` : ''}`;
}
export const spokenOf = (t: string) => t.replace(/\d+/g, (d) => numberWord(Number(d)));

export const turus = (n: number) => ({ ikat: Math.floor(n / 5), sisa: n % 5 });
export const jumlah = (c: number[]) => c.reduce((a, b) => a + b, 0);

/** New counts for four kinds: 8–20 things altogether, 2–8 of a kind, one clear winner. */
export function acakBanyak(k = 4, rand: () => number = Math.random): number[] {
  for (;;) {
    const c = Array.from({ length: k }, () => 2 + Math.floor(rand() * 6));
    const max = Math.max(...c);
    if (jumlah(c) >= 8 && jumlah(c) <= 20 && c.filter((x) => x === max).length === 1) return c;
  }
}

export interface Bacaan {
  /** indexes of the kinds with the most / fewest */
  most: number[];
  least: number[];
  /** groups of kinds with the same (non-zero) number */
  equal: number[][];
  total: number;
}
export function baca(c: number[]): Bacaan {
  const at = (v: number) => c.flatMap((x, i) => (x === v ? [i] : []));
  const vals = [...new Set(c)].filter((v) => v > 0).sort((a, b) => b - a);
  return { most: at(Math.max(...c)), least: at(Math.min(...c)), equal: vals.map(at).filter((g) => g.length > 1), total: jumlah(c) };
}

export type Lensa = 'most' | 'least' | 'equal' | 'total';
export const LENSA: Array<{ id: Lensa; label: string }> = [
  { id: 'most', label: 'Paling Banyak' },
  { id: 'least', label: 'Paling Sedikit' },
  { id: 'equal', label: 'Sama Banyak' },
  { id: 'total', label: 'Jumlah Semua' },
];
const dan = (xs: string[]) => (xs.length < 2 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} dan ${xs[xs.length - 1]}`);
const namaKecil = (k: KatId) => NAMA[k].toLowerCase();

/** One reading sentence about the counts. */
export function kalimat(l: Lensa, m: Kumpulan, c: number[]): string {
  const b = baca(c);
  const names = (xs: number[]) => dan(xs.map((i) => namaKecil(m.cats[i])));
  if (!b.total) return 'Belum ada datanya.';
  if (l === 'total') return `Jumlah semuanya ada ${b.total}.`;
  if (l === 'equal') return b.equal.length ? b.equal.map((g) => `${names(g).replace(/^./, (x) => x.toUpperCase())} sama banyak, masing-masing ${c[g[0]]}.`).join(' ') : 'Tidak ada yang sama banyak.';
  if (b.most.length === c.length) return `Semuanya sama banyak, masing-masing ${c[0]}.`;
  const xs = l === 'most' ? b.most : b.least;
  return `${m.benda} yang paling ${l === 'most' ? 'banyak' : 'sedikit'} adalah ${names(xs)}, ${xs.length > 1 ? 'masing-masing' : 'berjumlah'} ${c[xs[0]]}.`;
}
/** Kinds the lens points at. */
export function sorotan(l: Lensa | null, c: number[]): number[] {
  if (!l || !jumlah(c)) return [];
  const b = baca(c);
  return l === 'total' ? c.map((_, i) => i) : l === 'equal' ? b.equal.flat() : b[l];
}
