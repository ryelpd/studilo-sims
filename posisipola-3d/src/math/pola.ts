/* ============================================================================
 * Patterns: a core of 2-3 pieces that repeats, for blocks (Modul 3) and for
 * movements with sounds (Modul 4).
 * ========================================================================== */

export type IntiId = 'AB' | 'AAB' | 'ABB' | 'ABC';
export const INTI: IntiId[] = ['AB', 'AAB', 'ABB', 'ABC'];
export const lanjut = (inti: IntiId, i: number) => 'ABC'.indexOf(inti[i % inti.length]);

export type Bentuk = 'kubus' | 'bola' | 'silinder' | 'kerucut' | 'donat';
export type Warna = 'merah' | 'kuning' | 'biru' | 'hijau';
export interface Blok { b: Bentuk; w: Warna }
export const BENTUK: Bentuk[] = ['kubus', 'bola', 'silinder', 'kerucut', 'donat'];
export const WARNA: Warna[] = ['merah', 'biru', 'kuning', 'hijau'];
export const HEX: Record<Warna, string> = { merah: '#dd4238', kuning: '#f5bd2c', biru: '#2f74c8', hijau: '#3f9f5c' };
export type ModePola = 'warna' | 'bentuk' | 'gabungan';
export const MODE: Record<ModePola, string> = { warna: 'Warna', bentuk: 'Bentuk', gabungan: 'Bentuk + Warna' };

/** The three pieces A, B and C; `ragam` picks another set. */
export function unsur(mode: ModePola, ragam: number): Blok[] {
  const w = (i: number) => WARNA[(ragam + i) % WARNA.length];
  const b = (i: number) => BENTUK[(ragam + i) % BENTUK.length];
  return [0, 1, 2].map((i) => (mode === 'warna' ? { b: b(0), w: w(i) } : mode === 'bentuk' ? { b: b(i), w: w(0) } : { b: b(i), w: w(i) }));
}
/** What lies ready in the tray: every piece that fits the mode, always more than the pattern needs. */
export function pilihan(mode: ModePola, ragam: number): Blok[] {
  const [a] = unsur(mode, ragam);
  if (mode === 'warna') return WARNA.map((w) => ({ b: a.b, w }));
  if (mode === 'bentuk') return BENTUK.map((b) => ({ b, w: a.w }));
  return BENTUK.map((b, i) => ({ b, w: WARNA[(((i - (ragam % 5) + 5) % 5) + ragam) % 4] }));
}
export const panjang = (inti: IntiId) => (inti === 'AB' ? 8 : 9);
export const kosong = (inti: IntiId) => (inti === 'AB' ? 2 : 3);
export const sama = (p: Blok | null, q: Blok | null) => !!p && !!q && p.b === q.b && p.w === q.w;
export const sebut = (m: ModePola, p: Blok) => (m === 'warna' ? p.w : m === 'bentuk' ? p.b : `${p.b} ${p.w}`);

/** Shortest core (2-4 pieces) that repeats at least twice through the whole row; null if there is none. */
export function cariInti<T>(isi: Array<T | null>, eq: (a: T, b: T) => boolean = (a, b) => a === b): { p: number; huruf: string } | null {
  let n = isi.length;
  while (n > 0 && isi[n - 1] === null) n--;
  const s = isi.slice(0, n);
  if (n < 4 || s.includes(null)) return null;
  const v = s as T[];
  for (let p = 2; p <= Math.min(4, Math.floor(n / 2)); p++) {
    if (!v.every((x, i) => i < p || eq(x, v[i - p]))) continue;
    const beda: T[] = [];
    let huruf = '';
    for (let i = 0; i < p; i++) {
      let k = beda.findIndex((x) => eq(x, v[i]));
      if (k < 0) k = beda.push(v[i]) - 1;
      huruf += 'ABCD'[k];
    }
    return beda.length > 1 ? { p, huruf } : null;
  }
  return null;
}
