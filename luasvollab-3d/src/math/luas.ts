/* ============================================================================
 * LuasVolLab core, area. Pure; tested in lab.test.ts.
 *  - Modul 1: a surface is k × b origami squares; every unit has fixed slots, so
 *    tiles always lie without gaps or overlaps.
 *  - Modul 2: area and perimeter of squares on 1 cm paper, estimates for
 *    irregular shapes (measured from the picture, see bentuk.json), 1 m² tiles.
 * ========================================================================== */
import data from '../data/bentuk.json';

export type PermukaanId = 'buku' | 'kain' | 'papan' | 'meja';
export const PERMUKAAN: Record<PermukaanId, { nama: string; k: number; b: number }> = {
  buku: { nama: 'Sampul Buku', k: 3, b: 4 },
  kain: { nama: 'Saputangan', k: 4, b: 4 },
  papan: { nama: 'Papan Tulis Mini', k: 6, b: 4 },
  meja: { nama: 'Meja Belajar', k: 8, b: 4 },
};
export type UbinId = 'origami' | 'kartu' | 'segitiga' | 'm2';
export const UBIN: Record<UbinId, { nama: string; satuan: string }> = {
  origami: { nama: 'Kertas Origami', satuan: 'lembar' },
  kartu: { nama: 'Kartu Pos', satuan: 'kartu' },
  segitiga: { nama: 'Ubin Segitiga', satuan: 'ubin' },
  m2: { nama: 'Ubin 1 m²', satuan: 'm²' },
};
export const UBIN_M1 = ['origami', 'kartu', 'segitiga'] as const;

export type BesarId = 'kelas' | 'kebun' | 'lapangan';
export const BESAR: Record<BesarId, { nama: string; k: number; b: number }> = {
  kelas: { nama: 'Lantai Kelas', k: 8, b: 6 },
  kebun: { nama: 'Kebun Sekolah', k: 7, b: 4 },
  lapangan: { nama: 'Lapangan Bulu Tangkis', k: 13, b: 6 },
};

export interface Slot {
  /** centre and size in squares, from the upper-left corner */
  x: number;
  y: number;
  w: number;
  h: number;
  /** triangles: 0 = upper-left half, 1 = lower-right half of the square */
  t?: 0 | 1;
}
/** Postcards lie flat, or upright where the surface is an odd number of squares wide. */
const ukuran = (k: number, u: UbinId): [number, number] => (u !== 'kartu' ? [1, 1] : k % 2 ? [1, 2] : [2, 1]);
export function slot(k: number, b: number, u: UbinId): Slot[] {
  const [w, h] = ukuran(k, u);
  const out: Slot[] = [];
  for (let y = 0; y < b; y += h)
    for (let x = 0; x < k; x += w) {
      const s = { x: x + w / 2, y: y + h / 2, w, h };
      if (u === 'segitiga') out.push({ ...s, t: 0 }, { ...s, t: 1 });
      else out.push(s);
    }
  return out;
}
/** Slot under a point (in squares), −1 outside the surface. */
export function slotDi(k: number, b: number, u: UbinId, x: number, y: number): number {
  if (x < 0 || y < 0 || x >= k || y >= b) return -1;
  const [w, h] = ukuran(k, u);
  const i = Math.floor(y / h) * (k / w) + Math.floor(x / w);
  return u === 'segitiga' ? i * 2 + ((x % 1) + (y % 1) > 1 ? 1 : 0) : i;
}
export const banyakUbin = (k: number, b: number, u: UbinId) => slot(k, b, u).length;

/* ------------------------------------------------------- 1 cm² paper */
export const KOLOM = 16;
export const BARIS = 10;
export type Sel = string;
export const sel = (x: number, y: number): Sel => `${x},${y}`;
export const xy = (s: Sel) => s.split(',').map(Number) as [number, number];
export function persegi(x: number, y: number, w: number, h: number): Sel[] {
  return Array.from({ length: w * h }, (_, i) => sel(x + (i % w), y + Math.floor(i / w)));
}
export type ContohId = 'persegi' | 'panjang' | 'L';
export const CONTOH: Record<ContohId, { nama: string; sel: Sel[] }> = {
  persegi: { nama: 'Persegi', sel: persegi(6, 3, 4, 4) },
  panjang: { nama: 'Persegi Panjang', sel: persegi(4, 3, 8, 3) },
  L: { nama: 'Huruf L', sel: [...persegi(5, 2, 2, 6), ...persegi(7, 6, 4, 2)] },
};
export interface Tepi {
  x: number;
  y: number;
  arah: 'h' | 'v';
}
/** Every 1 cm piece of the outline. */
export function tepi(cells: Sel[]): Tepi[] {
  const on = new Set(cells);
  return cells.flatMap((c) => {
    const [x, y] = xy(c);
    const out: Tepi[] = [];
    if (!on.has(sel(x, y - 1))) out.push({ x, y, arah: 'h' });
    if (!on.has(sel(x, y + 1))) out.push({ x, y: y + 1, arah: 'h' });
    if (!on.has(sel(x - 1, y))) out.push({ x, y, arah: 'v' });
    if (!on.has(sel(x + 1, y))) out.push({ x: x + 1, y, arah: 'v' });
    return out;
  });
}
export const keliling = (cells: Sel[]) => tepi(cells).length;
export function kotak(cells: Sel[]) {
  const p = cells.map(xy);
  const x = Math.min(...p.map((q) => q[0]));
  const y = Math.min(...p.map((q) => q[1]));
  return { x, y, w: Math.max(...p.map((q) => q[0])) - x + 1, h: Math.max(...p.map((q) => q[1])) - y + 1 };
}
export function namaBangun(cells: Sel[]): string {
  if (!cells.length) return 'Kertas kosong';
  const { w, h } = kotak(cells);
  if (cells.length === w * h) return w === h ? 'Persegi' : 'Persegi Panjang';
  // L: the box minus one rectangle at a corner has the box's own outline length and 6 corners
  return keliling(cells) === 2 * (w + h) && sudut(cells) === 6 ? 'Huruf L' : 'Bangun Gabungan';
}
/** Corners of the outline: grid points where 1 or 3 of the 4 squares around belong to the shape. */
export function sudut(cells: Sel[]): number {
  const on = new Set(cells);
  const { x, y, w, h } = kotak(cells);
  let n = 0;
  for (let j = y; j <= y + h; j++)
    for (let i = x; i <= x + w; i++) {
      const q = [sel(i - 1, j - 1), sel(i, j - 1), sel(i - 1, j), sel(i, j)].filter((c) => on.has(c)).length;
      if (q === 1 || q === 3) n++;
    }
  return n;
}

/* ------------------------------------------------------- irregular shapes */
export type AlamId = 'daun' | 'tangan' | 'kolam';
export const ALAM_NAMA: Record<AlamId, string> = { daun: 'Daun', tangan: 'Telapak Tangan', kolam: 'Kolam Mini' };
export interface Alam {
  x: number;
  y: number;
  w: number;
  h: number;
  luas: number;
  cells: number[][];
  tepi: number[][];
}
export const ALAM = data as Record<AlamId, Alam>;
export type Isi = 'penuh' | 'setengah' | 'sedikit';
export const isiPetak = (bagian: number): Isi => (bagian >= 0.93 ? 'penuh' : bagian >= 0.25 ? 'setengah' : 'sedikit');
export function hitungPetak(a: Alam, warna?: Sel[]) {
  const pakai = warna && new Set(warna);
  let penuh = 0;
  let setengah = 0;
  for (const [x, y, b] of a.cells) {
    if (pakai && !pakai.has(sel(x, y))) continue;
    if (isiPetak(b) === 'penuh') penuh++;
    else if (isiPetak(b) === 'setengah') setengah++;
  }
  return { penuh, setengah, luas: penuh + setengah / 2 };
}
/** Squares worth colouring, row by row. */
export const petakAlam = (a: Alam): Sel[] => a.cells.filter((c) => isiPetak(c[2]) !== 'sedikit').map(([x, y]) => sel(x, y));

/* ------------------------------------------------------- words */
/** 14.5 → "14½", 1000 → "1.000" */
export const tulis = (n: number) => `${Math.floor(n).toLocaleString('id-ID')}${n % 1 ? '½' : ''}`;
export function banding(kira: number, hasil: number, satuan: string): string {
  const d = Math.abs(kira - hasil);
  return d === 0 ? `Perkiraanmu tepat: ${tulis(hasil)} ${satuan}.` : `Perkiraanmu ${tulis(kira)}, hasil ukur ${tulis(hasil)} ${satuan}. Selisihnya ${tulis(d)}.`;
}
