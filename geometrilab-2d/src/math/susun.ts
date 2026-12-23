/* ============================================================================
 * Composition: pieces that snap onto a target. A target is a set of small cells
 * plus the lattice points where corners may lie, so "fits" and "is full" are exact.
 * ========================================================================== */
import { didalam, geser, kotak, luas, nama, pusat, putar, tengah, uraian, type Poli, type Pt } from './geom';

const H = Math.sqrt(3) / 2;
export type KepingId = 'tiga' | 'ketupat' | 'trap' | 'persegi' | 'siku' | 'sikuBesar' | 'jajar' | 'L' | 'M' | 'S' | 'Q' | 'P';
export interface Keping {
  nama: string;
  p: Poli;
  warna: string;
  /** can be turned over (only useful for the tangram parallelogram) */
  balik?: boolean;
}
export const KEPING: Record<KepingId, Keping> = {
  tiga: { nama: 'Segitiga Sama Sisi', p: [[0, 0], [1, 0], [0.5, H]], warna: '#7fbf8f' },
  ketupat: { nama: 'Belah Ketupat', p: [[0, 0], [1, 0], [1.5, H], [0.5, H]], warna: '#7fb0e2' },
  trap: { nama: 'Trapesium', p: [[0, 0], [2, 0], [1.5, H], [0.5, H]], warna: '#e88a78' },
  persegi: { nama: 'Persegi', p: [[0, 0], [1, 0], [1, 1], [0, 1]], warna: '#f0c55a' },
  siku: { nama: 'Segitiga Siku-siku', p: [[0, 0], [1, 0], [0, 1]], warna: '#7fbf8f' },
  sikuBesar: { nama: 'Segitiga Siku-siku Besar', p: [[0, 0], [2, 0], [1, 1]], warna: '#e88a78' },
  jajar: { nama: 'Jajargenjang', p: [[0, 0], [1, 0], [2, 1], [1, 1]], warna: '#7fb0e2', balik: true },
  L: { nama: 'Segitiga Besar', p: [[0, 0], [4, 0], [2, 2]], warna: '#e88a78' },
  M: { nama: 'Segitiga Sedang', p: [[0, 0], [2, 0], [0, 2]], warna: '#f2a65a' },
  S: { nama: 'Segitiga Kecil', p: [[0, 0], [2, 0], [1, 1]], warna: '#7fbf8f' },
  Q: { nama: 'Persegi', p: [[1, 0], [2, 1], [1, 2], [0, 1]], warna: '#f0c55a' },
  P: { nama: 'Jajargenjang', p: [[0, 0], [2, 0], [3, 1], [1, 1]], warna: '#7fb0e2', balik: true },
};
for (const k of Object.values(KEPING)) k.p = geser(k.p, -pusat(k.p)[0], -pusat(k.p)[1]);

export type TargetId = 'segienam' | 'trapesium' | 'segitiga' | 'panjang' | 'persegi' | 'tPersegi' | 'tSegitiga' | 'tJajar' | 'tSemua';
export interface Target {
  nama: string;
  jenis: 'poligon' | 'tangram';
  p: Poli;
  keping: KepingId[];
  /** how many of each piece there are; unlimited when missing */
  stok?: Partial<Record<KepingId, number>>;
  /** degrees per turn */
  putar: number;
  titik: Pt[];
  sel: Pt[];
  luasSel: number;
}
function buat(nama: string, kisi: 'tiga' | 'kotak', p0: Poli, keping: KepingId[], opsi: { miring?: number; stok?: Target['stok']; tangram?: boolean } = {}): Target {
  const b = kotak(p0);
  const titik: Pt[] = [];
  const sel: Pt[] = [];
  for (let j = Math.floor(b.y0 / (kisi === 'tiga' ? H : 1)) - 1; j <= Math.ceil(b.y1 / (kisi === 'tiga' ? H : 1)) + 1; j++)
    for (let i = Math.floor(b.x0) - 6; i <= Math.ceil(b.x1) + 6; i++) {
      if (kisi === 'tiga') {
        const [x, y] = [i + j / 2, j * H];
        titik.push([x, y]);
        sel.push([x + 0.5, y + H / 3], [x + 1, y + (2 * H) / 3]);
      } else {
        titik.push([i, j]);
        sel.push([i + 0.5, j + 1 / 6], [i + 5 / 6, j + 0.5], [i + 0.5, j + 5 / 6], [i + 1 / 6, j + 0.5]);
      }
    }
  const q = putar(p0, opsi.miring ?? 0);
  const k = kotak(q);
  const [dx, dy] = [-(k.x0 + k.x1) / 2, -(k.y0 + k.y1) / 2];
  const pindah = (r: Pt[]) => geser(putar(r, opsi.miring ?? 0), dx, dy);
  const p = tengah(q);
  const dekat = pindah(titik).filter(([x, y]) => x > -k.w / 2 - 0.1 && x < k.w / 2 + 0.1 && y > -k.h / 2 - 0.1 && y < k.h / 2 + 0.1);
  return { nama, jenis: opsi.tangram ? 'tangram' : 'poligon', p, keping, stok: opsi.stok, putar: kisi === 'tiga' ? 30 : 45, titik: dekat, sel: pindah(sel).filter((s) => didalam(p, s)), luasSel: kisi === 'tiga' ? H / 2 : 0.25 };
}
const TIGA: KepingId[] = ['tiga', 'ketupat', 'trap'];
const KOTAK: KepingId[] = ['persegi', 'siku', 'sikuBesar', 'jajar'];
const TAN: KepingId[] = ['L', 'M', 'S', 'Q', 'P'];
const STOK = { L: 2, M: 1, S: 2, Q: 1, P: 1 };
const tan = { stok: STOK, tangram: true };
export const TARGET: Record<TargetId, Target> = {
  segienam: buat('Segi Enam', 'tiga', [[1, 0], [2, 0], [2.5, H], [2, 2 * H], [1, 2 * H], [0.5, H]], TIGA),
  trapesium: buat('Trapesium', 'tiga', [[0, 0], [3, 0], [2.5, H], [0.5, H]], TIGA),
  segitiga: buat('Segitiga Sama Sisi', 'tiga', [[0, 0], [2, 0], [1, 2 * H]], TIGA),
  panjang: buat('Persegi Panjang', 'kotak', [[0, 0], [2, 0], [2, 1], [0, 1]], KOTAK),
  persegi: buat('Persegi Besar', 'kotak', [[0, 0], [2, 0], [2, 2], [0, 2]], KOTAK),
  tPersegi: buat('Persegi', 'kotak', [[2, 0], [4, 2], [2, 4], [0, 2]], TAN, { miring: 45, ...tan }),
  tSegitiga: buat('Segitiga Siku-siku', 'kotak', [[0, 0], [4, 0], [0, 4]], TAN, tan),
  tJajar: buat('Jajargenjang', 'kotak', [[0, 0], [4, 0], [6, 2], [2, 2]], TAN, tan),
  tSemua: buat('Persegi 7 Keping', 'kotak', [[0, 0], [4, 0], [4, 4], [0, 4]], TAN, tan),
};

export interface Letak {
  id: KepingId;
  x: number;
  y: number;
  rot: number;
  balik?: boolean;
}
export function bentuk(l: Letak): Poli {
  const p = KEPING[l.id].p;
  return geser(putar(l.balik ? p.map(([x, y]): Pt => [-x, y]).reverse() : p, l.rot), l.x, l.y);
}
/** Cells under a piece that lies exactly on the lattice and inside the target; null when it does not fit. */
export function tutup(t: Target, p: Poli): number[] | null {
  if (!p.every((v) => t.titik.some((q) => Math.abs(q[0] - v[0]) < 1e-3 && Math.abs(q[1] - v[1]) < 1e-3))) return null;
  const c = t.sel.flatMap((s, i) => (didalam(p, s) ? [i] : []));
  return c.length === Math.round(luas(p) / t.luasSel) ? c : null;
}
/** Nearest place (within r) where the piece fits and nothing lies yet. */
export function tempel(t: Target, l: Letak, isi: Set<number>, r: number): Letak | null {
  const p = bentuk(l);
  let best: Letak | null = null;
  let jauh = r;
  for (const q of t.titik) {
    const [dx, dy] = [q[0] - p[0][0], q[1] - p[0][1]];
    const d = Math.hypot(dx, dy);
    if (d >= jauh) continue;
    const c = tutup(t, geser(p, dx, dy));
    if (!c || c.some((i) => isi.has(i))) continue;
    jauh = d;
    best = { ...l, x: l.x + dx, y: l.y + dy };
  }
  return best;
}
export const isiDari = (t: Target, letak: Letak[]) => new Set(letak.flatMap((l) => tutup(t, bentuk(l)) ?? []));
export const penuh = (t: Target, letak: Letak[]) => isiDari(t, letak).size === t.sel.length;
export const kunciCara = (letak: Letak[]) => letak.map((l) => l.id).sort().join();
export const kalimatCara = (letak: Letak[]) => uraian([...letak].sort((a, b) => luas(KEPING[b.id].p) - luas(KEPING[a.id].p)).map((l) => KEPING[l.id].nama));

/** All different piece combinations that fill what is still free, up to `max`. */
export function solusi(t: Target, ada: Letak[] = [], max = 99): Letak[][] {
  const awal = isiDari(t, ada);
  const semua: Array<{ l: Letak; c: number[] }> = [];
  for (const id of t.keping) {
    const lihat = new Set<string>();
    for (const balik of KEPING[id].balik ? [false, true] : [false])
      for (let rot = 0; rot < 360; rot += t.putar)
        for (const q of t.titik) {
          const p = bentuk({ id, x: 0, y: 0, rot, balik });
          const l = { id, x: q[0] - p[0][0], y: q[1] - p[0][1], rot, balik };
          const c = tutup(t, bentuk(l));
          if (!c || lihat.has(c.join())) continue;
          lihat.add(c.join());
          semua.push({ l, c });
        }
  }
  semua.sort((a, b) => b.c.length - a.c.length);
  const hasil = new Map<string, Letak[]>();
  const buntu = new Set<string>();
  const cari = (isi: Set<number>, letak: Letak[]) => {
    if (hasil.size >= max) return;
    if (isi.size === t.sel.length) {
      const k = kunciCara(letak);
      if (!hasil.has(k)) hasil.set(k, letak);
      return;
    }
    // the same area filled with the same pieces leads to the same combinations
    const k = `${kunciCara(letak)}|${[...isi].sort((a, b) => a - b).join()}`;
    if (buntu.has(k)) return;
    buntu.add(k);
    let s = 0;
    while (isi.has(s)) s++;
    for (const { l, c } of semua) {
      if (!c.includes(s) || c.some((i) => isi.has(i))) continue;
      if (t.stok && letak.filter((q) => q.id === l.id).length >= (t.stok[l.id] ?? 0)) continue;
      cari(new Set([...isi, ...c]), [...letak, l]);
    }
  };
  cari(awal, ada);
  return [...hasil.values()];
}
export { nama };
