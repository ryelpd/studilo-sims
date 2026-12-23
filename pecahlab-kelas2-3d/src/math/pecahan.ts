/* ============================================================================
 * Fractions of one whole and of a set (PRD §3). A whole is a round or a
 * rectangular footprint; cuts are straight lines through it. Everything the
 * screen says about "sama besar" comes from the areas computed here.
 * Coordinates: x to the right, z towards the child.
 * ========================================================================== */

export type XZ = [number, number];
export type BendaId = 'tart' | 'pizza' | 'semangka' | 'jeruk' | 'roti' | 'wafel' | 'puding' | 'keju' | 'cokelat' | 'lapis' | 'brownies' | 'tempe';
export type Kaki = { R: number } | { w: number; d: number; r: number };
export const BENDA: Record<BendaId, { nama: string; kaki: Kaki; /** height of the top, without the toppings */ tinggi: number }> = {
  tart: { nama: 'Kue Tart', kaki: { R: 2.4 }, tinggi: 1.26 },
  pizza: { nama: 'Pizza', kaki: { R: 2.45 }, tinggi: 0.42 },
  semangka: { nama: 'Semangka', kaki: { R: 2.45 }, tinggi: 0.72 },
  jeruk: { nama: 'Jeruk', kaki: { R: 2.3 }, tinggi: 0.62 },
  roti: { nama: 'Roti Tawar', kaki: { w: 4.3, d: 4.3, r: 0.55 }, tinggi: 0.83 },
  wafel: { nama: 'Wafel', kaki: { w: 4.3, d: 4.3, r: 0.4 }, tinggi: 0.62 },
  puding: { nama: 'Puding', kaki: { w: 4.1, d: 4.1, r: 0.3 }, tinggi: 1.2 },
  keju: { nama: 'Keju', kaki: { w: 4.1, d: 4.1, r: 0.12 }, tinggi: 0.9 },
  cokelat: { nama: 'Cokelat', kaki: { w: 5, d: 2.8, r: 0.12 }, tinggi: 0.56 },
  lapis: { nama: 'Kue Lapis', kaki: { w: 5, d: 2.6, r: 0.06 }, tinggi: 1.26 },
  brownies: { nama: 'Brownies', kaki: { w: 5, d: 3, r: 0.18 }, tinggi: 0.86 },
  tempe: { nama: 'Tempe', kaki: { w: 5, d: 2.6, r: 0.14 }, tinggi: 0.86 },
};
export const SEMUA_BENDA = Object.keys(BENDA) as BendaId[];
export const lebar = (b: BendaId) => {
  const k = BENDA[b].kaki;
  return 'R' in k ? k.R * 2 : k.w;
};

/** Outline moved inwards by `e`, with the outward direction at every point. */
export function tepi(k: Kaki, e = 0): Array<{ p: XZ; n: XZ }> {
  if ('R' in k) return Array.from({ length: 96 }, (_, i) => {
    const a = (i / 96) * Math.PI * 2;
    const n: XZ = [Math.cos(a), Math.sin(a)];
    return { p: [n[0] * (k.R - e), n[1] * (k.R - e)], n };
  });
  const N = 10;
  const r = Math.max(0.01, k.r - e);
  const [x, z] = [k.w / 2 - e - r, k.d / 2 - e - r];
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sz], q) =>
    Array.from({ length: N + 1 }, (_, i) => {
      const a = ((q + i / N) * Math.PI) / 2;
      const n: XZ = [Math.cos(a), Math.sin(a)];
      return { p: [sx * x + n[0] * r, sz * z + n[1] * r] as XZ, n };
    }),
  );
}

/** A cut: the line n·p = d, where n points in the direction `a` (radians, from x to z). */
export interface Garis { a: number; d: number }
/** One side of a cut: everything with n·p ≤ d. */
export interface Sisi { n: XZ; d: number }
const rapi = (v: number) => (Math.abs(v) < 1e-12 ? 0 : v);
export const belah = (g: Garis): [Sisi, Sisi] => {
  const n: XZ = [rapi(Math.cos(g.a)), rapi(Math.sin(g.a))];
  return [{ n, d: g.d }, { n: [-n[0], -n[1]], d: -g.d }];
};
export function sisakan(poly: XZ[], s: Sisi): XZ[] {
  const out: XZ[] = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const [u, v] = [a[0] * s.n[0] + a[1] * s.n[1] - s.d, b[0] * s.n[0] + b[1] * s.n[1] - s.d];
    if (u <= 0) out.push(a);
    if (u < 0 !== v < 0 && u !== v && u !== 0 && v !== 0) {
      const t = u / (u - v);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  });
  return out;
}
export function ukur(poly: XZ[]): { luas: number; pusat: XZ } {
  let [s, x, z] = [0, 0, 0];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const c = a[0] * b[1] - b[0] * a[1];
    s += c;
    x += (a[0] + b[0]) * c;
    z += (a[1] + b[1]) * c;
  });
  return s ? { luas: Math.abs(s) / 2, pusat: [x / (3 * s), z / (3 * s)] } : { luas: 0, pusat: [0, 0] };
}
export interface Potong { /** grows by one letter with every cut, so a piece knows what it was cut from */ id: string; sisi: Sisi[]; poly: XZ[]; luas: number; pusat: XZ }
/** The pieces of a whole after the cuts, left to right and back to front within each cut. */
export function potong(b: BendaId, garis: Garis[]): Potong[] {
  let semua: Array<{ id: string; sisi: Sisi[]; poly: XZ[] }> = [{ id: '0', sisi: [], poly: tepi(BENDA[b].kaki).map((t) => t.p) }];
  for (const g of garis) {
    const dua = belah(g);
    semua = semua.flatMap((s) => {
      const anak = dua.map((sisi, i) => ({ id: s.id + 'ab'[i], sisi: [...s.sisi, sisi], poly: sisakan(s.poly, sisi) }));
      return anak.every((k) => k.poly.length > 2 && ukur(k.poly).luas > 1e-4) ? anak : [s];
    });
  }
  return semua.map((s) => ({ ...s, ...ukur(s.poly) }));
}
export const samaBesar = (p: Potong[]) => p.every((q) => Math.abs(q.luas - p[0].luas) < p[0].luas * 1e-6);

/* --- directions of the cuts -------------------------------------------------- */
export type Arah = 'tegak' | 'mendatar' | 'miring';
export type Cara = 'silang' | 'sejajar';
export const ARAH: Record<Arah, string> = { tegak: 'Tegak', mendatar: 'Mendatar', miring: 'Miring' };
export const CARA: Record<Cara, string> = { silang: 'Silang', sejajar: 'Sejajar' };
export const SEMUA_ARAH = Object.keys(ARAH) as Arah[];
const sudut = (b: BendaId, a: Arah) => {
  const k = BENDA[b].kaki;
  return a === 'tegak' ? 0 : a === 'mendatar' ? -Math.PI / 2 : 'R' in k ? -Math.PI / 4 : -Math.atan2(k.w, k.d);
};
/** Ways to go on from halves to four EQUAL parts; none for a chocolate bar cut along its diagonal. */
export function caraEmpat(b: BendaId, a: Arah): Cara[] {
  const k = BENDA[b].kaki;
  if ('R' in k) return ['silang'];
  if (a === 'miring') return k.w === k.d ? ['silang'] : [];
  return ['silang', 'sejajar'];
}
/** All cuts for halves (`n` = 2) or quarters (4), in the order in which the knife makes them. */
export function garisPotong(b: BendaId, a: Arah, n: 2 | 4, cara: Cara = 'silang'): Garis[] {
  const s = sudut(b, a);
  if (n === 2) return [{ a: s, d: 0 }];
  if (cara === 'silang') return [{ a: s, d: 0 }, { a: a === 'mendatar' ? 0 : a === 'miring' ? s + Math.PI / 2 : s - Math.PI / 2, d: 0 }];
  // round corners make the outer slices smaller: put the cut where the AREA is a quarter
  const penuh = tepi(BENDA[b].kaki).map((t) => t.p);
  const target = ukur(penuh).luas / 4;
  let [q, hi] = [0, lebar(b) / 2];
  for (let i = 0; i < 50; i++) {
    const m = (q + hi) / 2;
    const luar = ukur(sisakan(penuh, belah({ a: s, d: m })[1])).luas;
    if (luar > target) q = m;
    else hi = m;
  }
  return [{ a: s, d: 0 }, { a: s, d: -q }, { a: s, d: q }];
}
/** Place of the free knife in Modul 1: it clicks onto the exact middle, but never stands there by accident. */
export function jepit(b: BendaId, x: number): number {
  const m = lebar(b) / 2 - 0.45;
  const v = Math.round(Math.max(-m, Math.min(m, x)) / 0.05) * 0.05;
  return Math.abs(v) < 0.13 ? 0 : +v.toFixed(2);
}

/* --- words ------------------------------------------------------------------- */
export type Bagi = 2 | 4;
export const SEBUT: Record<Bagi, string> = { 2: 'setengah', 4: 'seperempat' };
export const BACA: Record<Bagi, string> = { 2: 'satu per dua atau setengah', 4: 'satu per empat atau seperempat' };
export const ANGKA = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam'];
export const besar = (t: string) => t[0].toUpperCase() + t.slice(1);

/* --- sharing a set (Modul 3) -------------------------------------------------- */
export type JenisId = 'donat' | 'mangkuk' | 'balok' | 'apel' | 'stroberi' | 'permen' | 'telur' | 'kelereng';
export const JENIS: Record<JenisId, { nama: string; label: string }> = { donat: { nama: 'donat', label: 'Donat' }, mangkuk: { nama: 'kue mangkuk', label: 'Kue Mangkuk' }, balok: { nama: 'balok buah', label: 'Balok Buah' }, apel: { nama: 'apel', label: 'Apel' }, stroberi: { nama: 'stroberi', label: 'Stroberi' }, permen: { nama: 'permen', label: 'Permen' }, telur: { nama: 'telur', label: 'Telur' }, kelereng: { nama: 'kelereng', label: 'Kelereng' } };
export const JUMLAH = [2, 4, 6, 8, 10, 12];
export const muatPiring = (p: Bagi) => (p === 2 ? 12 : 7);
/** `isi` holds the numbers of the things on each plate. */
export const diNampan = (isi: number[][], n: number) => Array.from({ length: n }, (_, i) => i).filter((i) => !isi.some((p) => p.includes(i)));
export const adil = (isi: number[][], n: number) => !diNampan(isi, n).length && isi.every((p) => p.length === isi[0].length);
/** Plate that gets the next thing when everybody receives one in turn. */
export const giliran = (isi: number[][]) => isi.reduce((a, p, i) => (p.length < isi[a].length ? i : a), 0);
export const pindah = (isi: number[][], i: number, ke: number | null) => {
  const baru = isi.map((p) => p.filter((q) => q !== i));
  if (ke !== null) baru[ke].push(i);
  return baru;
};
export const kalimatBagi = (n: number, p: Bagi, j: JenisId) => `${besar(SEBUT[p])} dari ${n} ${JENIS[j].nama} adalah ${n / p} ${JENIS[j].nama}.`;
/** Places on a plate for `n` things around its centre. */
export function susun(n: number): XZ[] {
  const ring = (m: number, r: number, a0 = 0): XZ[] => Array.from({ length: m }, (_, i) => [r * Math.cos(a0 + (i / m) * Math.PI * 2), r * Math.sin(a0 + (i / m) * Math.PI * 2)]);
  if (n < 2) return ring(n, 0);
  if (n <= 6) return ring(n, [0, 0, 0.62, 0.7, 0.8, 0.95, 1.12][n], n === 2 ? Math.PI : n === 4 ? Math.PI / 4 : -Math.PI / 2);
  if (n === 7) return [...ring(6, 1.15, 0), [0, 0]];
  return [...ring(n - 3, 1.85, 0), ...ring(3, 0.66, Math.PI / 6)];
}
