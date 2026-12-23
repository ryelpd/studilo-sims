/* The shapes of the gallery, the sorting board and the scissors table. */
import { ciri, jarak, nama, tengah, type Poli, type Pt } from './geom';

const S3 = Math.sqrt(3);
const beratur = (n: number, r: number): Poli => Array.from({ length: n }, (_, i): Pt => {
  const a = -Math.PI / 2 - Math.PI / n + (i * 2 * Math.PI) / n;
  return [r * Math.cos(a), r * Math.sin(a)];
});
export type Keluarga = 'segitiga' | 'segiempat' | 'segibanyak' | 'bukan';
export const KELUARGA: Record<Keluarga, { nama: string; ket: string }> = {
  segitiga: { nama: 'Segitiga', ket: '3 sisi' },
  segiempat: { nama: 'Segi Empat', ket: '4 sisi' },
  segibanyak: { nama: 'Segi Banyak', ket: '5 sisi atau lebih' },
  bukan: { nama: 'Bukan Segi Banyak', ket: 'melengkung atau terbuka' },
};
export interface Bangun {
  nama: string;
  k: Keluarga;
  p: Poli;
  warna: string;
  /** picture of an everyday thing with this shape */
  foto?: { id: string; nama: string };
  /** curved or open outline instead of straight sides */
  garis?: 'lingkaran' | 'setengah' | 'terbuka';
  acak?: boolean;
}
const W = { a: '#e88a78', b: '#f0c55a', c: '#7fbf8f', d: '#7fb0e2', e: '#f2a65a', f: '#b79ad6' };
const f = (id: string, n: string) => ({ id, nama: n });
const B = (nama: string, k: Keluarga, p: Poli, warna: string, x: Partial<Bangun> = {}): Bangun => ({ nama, k, p: tengah(p), warna, ...x });
export const BANGUN = {
  samaSisi: B('Segitiga Sama Sisi', 'segitiga', [[0, 0], [4, 0], [2, 2 * S3]], W.a, { foto: f('rambu', 'rambu peringatan') }),
  samaKaki: B('Segitiga Sama Kaki', 'segitiga', [[0, 0], [3, 0], [1.5, 4]], W.b, { foto: f('pizza', 'potongan piza') }),
  sembarang: B('Segitiga Sembarang', 'segitiga', [[0, 0], [5, 0], [3.4, 2.9]], W.c),
  siku: B('Segitiga Siku-siku', 'segitiga', [[0, 0], [4, 0], [0, 3]], W.d, { foto: f('siku', 'penggaris segitiga') }),
  lancip: B('Segitiga Lancip', 'segitiga', [[0, 0], [4, 0], [2.6, 3.6]], W.e),
  tumpul: B('Segitiga Tumpul', 'segitiga', [[0, 0], [3.4, 0], [-1.4, 2.6]], W.f),
  persegi: B('Persegi', 'segiempat', [[0, 0], [3, 0], [3, 3], [0, 3]], W.b, { foto: f('catur', 'papan catur') }),
  panjang: B('Persegi Panjang', 'segiempat', [[0, 0], [5, 0], [5, 3], [0, 3]], W.d, { foto: f('pintu', 'pintu') }),
  jajar: B('Jajargenjang', 'segiempat', [[0, 0], [4, 0], [5.5, 3], [1.5, 3]], W.c, { foto: f('penghapus', 'penghapus miring') }),
  ketupat: B('Belah Ketupat', 'segiempat', [[0, -2], [1.5, 0], [0, 2], [-1.5, 0]], W.a, { foto: f('ketupat', 'ketupat') }),
  trapesium: B('Trapesium', 'segiempat', [[0, 0], [5, 0], [3.7, 2.8], [1.3, 2.8]], W.e, { foto: f('atap', 'atap rumah') }),
  layang: B('Layang-layang', 'segiempat', [[0, -2.6], [1.7, 0.8], [0, 2], [-1.7, 0.8]], W.f, { foto: f('layang', 'layang-layang') }),
  lima: B('Segi Lima', 'segibanyak', beratur(5, 2), W.a),
  enam: B('Segi Enam', 'segibanyak', beratur(6, 2), W.b, { foto: f('sarang', 'sarang lebah') }),
  delapan: B('Segi Delapan', 'segibanyak', beratur(8, 2), W.d, { foto: f('stop', 'rambu berhenti') }),
  limaT: B('Segi Lima', 'segibanyak', [[0, 0], [3.6, 0], [4.4, 2], [1.8, 3.6], [-0.4, 1.6]], W.a, { acak: true }),
  enamT: B('Segi Enam', 'segibanyak', [[0, 0], [4, 0], [4, 1.6], [2, 1.6], [2, 3.4], [0, 3.4]], W.b, { acak: true }),
  delapanT: B('Segi Delapan', 'segibanyak', [[0, 0], [4, 0], [4, 1.3], [2.8, 1.3], [2.8, 3.4], [1.2, 3.4], [1.2, 1.3], [0, 1.3]], W.d, { acak: true }),
  lingkaran: B('Lingkaran', 'bukan', beratur(64, 1.8), W.c, { garis: 'lingkaran', foto: f('jam', 'jam dinding') }),
  setengah: B('Setengah Lingkaran', 'bukan', Array.from({ length: 33 }, (_, i): Pt => [2 * Math.cos((i * Math.PI) / 32), 2 * Math.sin((i * Math.PI) / 32)]), W.e, { garis: 'setengah' }),
  terbuka: B('Garis Terbuka', 'bukan', [[0, 0], [0.9, 2.6], [2, 0.8], [3.1, 3], [4.2, 0.6]], W.f, { garis: 'terbuka' }),
} satisfies Record<string, Bangun>;
export type BangunId = keyof typeof BANGUN;
export const bangun = (id: BangunId): Bangun => BANGUN[id];
export const BANGUNS = Object.keys(BANGUN) as BangunId[];
export const galeri = (k: Keluarga, teratur: boolean) => BANGUNS.filter((id) => bangun(id).k === k && (k !== 'segibanyak' || !!bangun(id).acak !== teratur));
/** Shapes with straight sides: those that can be inspected. */
export const UJI = BANGUNS.filter((id) => bangun(id).k !== 'bukan');

/* ------------------------------------------------- scissors */
export type UraiId = 'panjang' | 'trapesium' | 'jajar' | 'lima' | 'enam' | 'L' | 'rumah' | 'panah';
export interface Urai {
  nama: string;
  p: Poli;
  warna: string;
  gabungan?: boolean;
  /** suggested cuts as pin pairs */
  bantu: Array<[Pt, Pt]>;
}
const U = (nama: string, p: Poli, warna: string, bantu: Array<[Pt, Pt]>, gabungan = false): Urai => ({ nama, p, warna, bantu, gabungan });
const e6 = beratur(6, 3);
const l5 = beratur(5, 3);
const T = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
export const URAI: Record<UraiId, Urai> = {
  panjang: U('Persegi Panjang', [[0, 0], [8, 0], [8, 4], [0, 4]], W.d, [[[0, 0], [8, 4]], [[4, 0], [4, 4]], [[0, 4], [4, 0]]]),
  trapesium: U('Trapesium', [[0, 0], [8, 0], [6, 4], [2, 4]], W.e, [[[2, 4], [2, 0]], [[6, 4], [6, 0]], [[0, 0], [6, 4]], [[2, 4], [4, 0]]]),
  jajar: U('Jajargenjang', [[0, 0], [6, 0], [9, 4], [3, 4]], W.c, [[[3, 4], [3, 0]], [[6, 0], [6, 4]], [[0, 0], [9, 4]]]),
  lima: U('Segi Lima', l5, W.a, [[l5[4], l5[2]], [l5[3], l5[0]], [l5[3], T(l5[0], l5[1])]]),
  enam: U('Segi Enam', e6, W.b, [[e6[5], e6[2]], [e6[0], e6[3]], [e6[1], e6[4]], [e6[0], e6[4]]]),
  L: U('Bangun L', [[0, 0], [6, 0], [6, 3], [3, 3], [3, 6], [0, 6]], W.f, [[[3, 3], [3, 0]], [[0, 3], [3, 3]], [[0, 0], [3, 3]]], true),
  rumah: U('Bangun Rumah', [[0, 0], [6, 0], [6, 3.6], [3, 6], [0, 3.6]], W.a, [[[0, 3.6], [6, 3.6]], [[3, 6], [3, 0]]], true),
  panah: U('Bangun Panah', [[0, 1.4], [4, 1.4], [4, 0], [8, 3], [4, 6], [4, 4.6], [0, 4.6]], W.c, [[[4, 1.4], [4, 4.6]], [[0, 3], [8, 3]]], true),
};
export const URAIS = Object.keys(URAI) as UraiId[];
/** Scissor pins: corners, middles of the sides, and the feet of heights from the other corners. */
export function pinPotong(p: Poli): Pt[] {
  const out: Pt[] = p.map((a) => a);
  const tambah = (q: Pt, r = 0.9) => {
    if (!out.some((o) => jarak(o, q) < r)) out.push(q);
  };
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length];
    const L = jarak(a, b);
    p.forEach((v) => {
      const t = ((v[0] - a[0]) * (b[0] - a[0]) + (v[1] - a[1]) * (b[1] - a[1])) / (L * L);
      const h = Math.abs((b[0] - a[0]) * (v[1] - a[1]) - (b[1] - a[1]) * (v[0] - a[0])) / L;
      if (t > 0.02 && t < 0.98 && h > 0.1 && (Math.abs(a[1] - b[1]) < 1e-6 || Math.abs(a[0] - b[0]) < 1e-6)) tambah([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    });
    tambah(T(a, b));
  });
  return out;
}
export const cekNama = (id: BangunId) => nama(bangun(id).p, ciri(bangun(id).p));
