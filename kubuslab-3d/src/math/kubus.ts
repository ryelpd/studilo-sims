/* ============================================================================
 * KubusLab core maths: unit cubes on a 6 × 6 × 6 board. x runs to the right,
 * y up, z towards the reader (z = 5 is the front row).
 * ========================================================================== */

export const N = 6;
export type P3 = [number, number, number];
export type WarnaId = 'biru' | 'kuning' | 'coral' | 'mint';
export const WARNA: Record<WarnaId, { nama: string; hex: string }> = {
  biru: { nama: 'Biru', hex: '#3f7fd0' }, kuning: { nama: 'Kuning', hex: '#f2b52d' }, coral: { nama: 'Coral', hex: '#e8694f' }, mint: { nama: 'Hijau mint', hex: '#4fb58c' },
};
export const SEMUA_WARNA = Object.keys(WARNA) as WarnaId[];
/** Colours of the parts after taking a building apart. */
export const WARNA_BAGIAN = ['#3f7fd0', '#f2b52d', '#e8694f', '#4fb58c', '#8a6fd0', '#e58fb0', '#6b7a8c', '#a5703d'];
export interface Kubus { id: number; p: P3; w: WarnaId }

const { max, min } = Math;
export const kunci = (x: number, y: number, z: number) => x + N * (y + N * z);
const didalam = (p: P3) => p.every((v) => v >= 0 && v < N);
export const isi = (ks: Kubus[]) => new Map(ks.map((k) => [kunci(...k.p), k]));
const ARAH: P3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const geser = (p: P3, d: P3, n = 1): P3 => [p[0] + d[0] * n, p[1] + d[1] * n, p[2] + d[2] * n];

let nomor = 1;
export const idBaru = () => nomor++;
/** Cubes read back from the device keep their numbers: new ones must be higher. */
export const lanjutNomor = (ks: Kubus[]) => { nomor = max(nomor, ...ks.map((k) => k.id + 1), 1); };

/** Puts a cube on a free place; null when there is no room. */
export function tambah(ks: Kubus[], p: P3, w: WarnaId): Kubus[] | null {
  if (!didalam(p) || isi(ks).has(kunci(...p))) return null;
  return [...ks, { id: idBaru(), p, w }];
}
/** Parts that no longer hang on to anything that stands on the board drop down as one piece. */
export function jatuhkan(ks: Kubus[]): Kubus[] {
  let kini = ks;
  for (let putaran = 0; putaran < N * N * N; putaran++) {
    const m = isi(kini);
    const berdiri = new Set<number>();
    const antre = kini.filter((k) => k.p[1] === 0);
    antre.forEach((k) => berdiri.add(k.id));
    while (antre.length) {
      const k = antre.pop()!;
      for (const d of ARAH) { const q = geser(k.p, d); const t = didalam(q) ? m.get(kunci(...q)) : undefined; if (t && !berdiri.has(t.id)) { berdiri.add(t.id); antre.push(t); } }
    }
    if (berdiri.size === kini.length) return kini;
    kini = kini.map((k) => (berdiri.has(k.id) ? k : { ...k, p: [k.p[0], k.p[1] - 1, k.p[2]] as P3 }));
  }
  return kini;
}
export const hapus = (ks: Kubus[], id: number) => jatuhkan(ks.filter((k) => k.id !== id));

/* ------------------------------------------------- boxes */
/** Box from `a`, sizes along x, y, z. */
export interface Kotak { a: P3; u: P3 }
export const volume = (k: Kotak) => k.u[0] * k.u[1] * k.u[2];
export const jenis = (k: Kotak) => (k.u[0] === k.u[1] && k.u[1] === k.u[2] ? 'Kubus' : 'Balok');
/** panjang × lebar × tinggi */
export const ukuran = (k: Kotak) => `${k.u[0]} × ${k.u[2]} × ${k.u[1]}`;
export function rangkum(ps: P3[]): Kotak {
  const a = [0, 1, 2].map((i) => min(...ps.map((p) => p[i]))) as P3;
  return { a, u: [0, 1, 2].map((i) => max(...ps.map((p) => p[i])) - a[i] + 1) as P3 };
}
/** The one box that the cubes fill completely, or null for a composite shape. */
export function satuKotak(ps: P3[]): Kotak | null {
  if (!ps.length) return null;
  const k = rangkum(ps);
  return volume(k) === ps.length ? k : null;
}
const dalamKotak = (k: Kotak, p: P3) => p.every((v, i) => v >= k.a[i] && v < k.a[i] + k.u[i]);

/** Splits a flat pattern into rectangles: runs along `b`, equal runs joined along `c`. */
function persegi(sel: Set<string>, tukar: boolean): Array<[number, number, number, number]> {
  const ada = (b: number, c: number) => sel.has(tukar ? `${c},${b}` : `${b},${c}`);
  const out: Array<[number, number, number, number]> = [];
  let buka: Array<[number, number, number, number]> = [];
  for (let c = 0; c < N; c++) {
    const baru: typeof buka = [];
    for (let b = 0; b < N; b++) {
      if (!ada(b, c)) continue;
      const b0 = b;
      while (b + 1 < N && ada(b + 1, c)) b++;
      const l = b - b0 + 1;
      const sama = buka.find((r) => r[0] === b0 && r[2] === l);
      if (sama) { sama[3]++; baru.push(sama); } else { const r: [number, number, number, number] = [b0, c, l, 1]; out.push(r); baru.push(r); }
    }
    buka = baru;
  }
  return tukar ? out.map(([b, c, w, h]) => [c, b, h, w]) : out;
}
/** Cuts across one axis: slices with the same pattern stay together, every pattern becomes rectangles. */
export function potong(ps: P3[], sumbu: 0 | 1 | 2): Kotak[] {
  const [b, c] = [0, 1, 2].filter((i) => i !== sumbu);
  const irisan = Array.from({ length: N }, (_, i) => new Set(ps.filter((p) => p[sumbu] === i).map((p) => `${p[b]},${p[c]}`)));
  const out: Kotak[] = [];
  for (let i = 0; i < N; ) {
    let j = i + 1;
    while (j < N && irisan[j].size === irisan[i].size && [...irisan[i]].every((q) => irisan[j].has(q))) j++;
    if (irisan[i].size) {
      const [r1, r2] = [persegi(irisan[i], false), persegi(irisan[i], true)];
      for (const [p, q, w, h] of r2.length < r1.length ? r2 : r1) {
        const k: Kotak = { a: [0, 0, 0], u: [0, 0, 0] };
        [k.a[sumbu], k.u[sumbu], k.a[b], k.u[b], k.a[c], k.u[c]] = [i, j - i, p, w, q, h];
        out.push(k);
      }
    }
    i = j;
  }
  return out;
}
export type SumbuId = 'tegak' | 'mendatar' | 'belakang';
export interface Cara { id: SumbuId; nama: string; bagian: Kotak[] }
const POTONG: Array<{ id: SumbuId; nama: string; s: 0 | 1 | 2 }> = [{ id: 'tegak', nama: 'Potong tegak', s: 0 }, { id: 'mendatar', nama: 'Potong mendatar', s: 1 }, { id: 'belakang', nama: 'Potong depan–belakang', s: 2 }];
const urut = (k: Kotak[]) => [...k].sort((p, q) => volume(q) - volume(p) || p.a[1] - q.a[1] || p.a[0] - q.a[0] || q.a[2] - p.a[2]);
const sidik = (k: Kotak[]) => k.map((q) => [...q.a, ...q.u].join('')).sort().join('|');
/** Every different way to take the shape apart into cubes and boxes. A single box is cut in two. */
export function caraUrai(ps: P3[]): Cara[] {
  if (ps.length < 2) return [];
  const satu = satuKotak(ps);
  const out: Cara[] = [];
  for (const { id, nama, s } of POTONG) {
    let bagian: Kotak[];
    if (satu) {
      if (satu.u[s] < 2) continue;
      const n = Math.ceil(satu.u[s] / 2);
      const [p, q]: Kotak[] = [{ a: [...satu.a], u: [...satu.u] }, { a: [...satu.a], u: [...satu.u] }];
      p.u[s] = n;
      q.a[s] += n;
      q.u[s] -= n;
      bagian = [p, q];
    } else bagian = potong(ps, s);
    bagian = urut(bagian);
    if (!out.some((c) => sidik(c.bagian) === sidik(bagian))) out.push({ id, nama, bagian });
  }
  // the simplest way first
  return out.sort((a, b) => a.bagian.length - b.bagian.length);
}
/** The way with the fewest parts. */
export const uraiSingkat = (ps: P3[]): Kotak[] => caraUrai(ps)[0]?.bagian ?? [];
export const bagianDari = (b: Kotak[], p: P3) => b.findIndex((k) => dalamKotak(k, p));
export const huruf = (i: number) => String.fromCharCode(65 + i);
export function sebutBangun(ps: P3[]): string {
  if (!ps.length) return 'Papan masih kosong';
  if (ps.length === 1) return '1 kubus satuan';
  const k = satuKotak(ps);
  return k ? `${jenis(k)} ${ukuran(k)}` : 'Bangun ruang gabungan';
}

/* ------------------------------------------------- three views */
export type TampakId = 'depan' | 'atas' | 'kanan' | 'kiri';
export const TAMPAK: Record<TampakId, { nama: string; warna: string; dari: string }> = {
  depan: { nama: 'Tampak Depan', warna: '#3f7fd0', dari: 'dari depan' }, atas: { nama: 'Tampak Atas', warna: '#f2b52d', dari: 'dari atas' },
  kanan: { nama: 'Tampak Samping Kanan', warna: '#e8694f', dari: 'dari samping kanan' }, kiri: { nama: 'Tampak Samping Kiri', warna: '#e8694f', dari: 'dari samping kiri' },
};
/** The cubes behind square (kolom, baris) of a view, nearest first; baris 0 is the top row of the drawing. */
export function garisPandang(t: TampakId, kolom: number, baris: number): P3[] {
  const i = Array.from({ length: N }, (_, n) => n);
  const y = N - 1 - baris;
  if (t === 'depan') return i.map((n): P3 => [kolom, y, N - 1 - n]);
  if (t === 'atas') return i.map((n): P3 => [kolom, N - 1 - n, baris]);
  if (t === 'kanan') return i.map((n): P3 => [N - 1 - n, y, N - 1 - kolom]);
  return i.map((n): P3 => [n, y, kolom]);
}
/** What is seen: for every square the nearest cube, or null. */
export function tampak(ks: Kubus[], t: TampakId): Array<Array<Kubus | null>> {
  const m = isi(ks);
  return Array.from({ length: N }, (_, b) => Array.from({ length: N }, (_, k) => { for (const p of garisPandang(t, k, b)) { const q = m.get(kunci(...p)); if (q) return q; } return null; }));
}
export const luasTampak = (g: Array<Array<unknown>>) => g.flat().filter(Boolean).length;

/** Cubes that cannot be seen at all from direction `d` (towards the eye): their faces on that side are covered. */
export function tersembunyi(ks: Kubus[], d: P3): Set<number> {
  const m = isi(ks);
  const l = Math.hypot(...d) || 1;
  const e = d.map((v) => v / l) as P3;
  const out = new Set<number>();
  const L = 0.14;
  for (const k of ks) {
    let lihat = false;
    for (let s = 0; s < 3 && !lihat; s++) {
      if (Math.abs(e[s]) < 0.03) continue;
      const [b, c] = [0, 1, 2].filter((i) => i !== s);
      for (const [u, v] of [[0.5, 0.5], [0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]]) {
        const q: P3 = [...k.p];
        q[s] += e[s] > 0 ? 1.001 : -0.001;
        q[b] += u;
        q[c] += v;
        let bebas = true;
        for (let i = 0; i < 90; i++) {
          const g = q.map(Math.floor) as P3;
          if (g.some((w, n) => (w < 0 && e[n] <= 0) || (w >= N && e[n] >= 0))) break;
          if (didalam(g) && m.has(kunci(...g))) { bebas = false; break; }
          for (let n = 0; n < 3; n++) q[n] += e[n] * L;
        }
        if (bebas) { lihat = true; break; }
      }
    }
    if (!lihat) out.add(k.id);
  }
  return out;
}

/* ------------------------------------------------- ready-made shapes; cubes from a list of boxes */
export type BentukId = 'kubus2' | 'kubus3' | 'balok' | 'lurus' | 'hurufL' | 'hurufT' | 'tangga' | 'menara' | 'kursi' | 'gerbang' | 'podium' | 'sudut';
type K6 = [number, number, number, number, number, number, WarnaId?];
export const BENTUK: Record<BentukId, { nama: string; k: K6[] }> = {
  kubus2: { nama: 'Kubus 2 × 2 × 2', k: [[2, 0, 2, 2, 2, 2, 'biru']] },
  kubus3: { nama: 'Kubus 3 × 3 × 3', k: [[1, 0, 1, 3, 3, 3, 'mint']] },
  balok: { nama: 'Balok 4 × 2 × 2', k: [[1, 0, 2, 4, 2, 2, 'coral']] },
  lurus: { nama: 'Balok 5 × 1 × 1', k: [[0, 0, 3, 5, 1, 1, 'kuning']] },
  hurufL: { nama: 'Huruf L', k: [[1, 0, 2, 2, 4, 2, 'biru'], [3, 0, 2, 2, 2, 2, 'kuning']] },
  hurufT: { nama: 'Huruf T', k: [[2, 0, 2, 2, 2, 2, 'mint'], [0, 2, 2, 6, 2, 2, 'coral']] },
  tangga: { nama: 'Tangga', k: [[1, 0, 1, 1, 3, 3, 'biru'], [2, 0, 1, 1, 2, 3, 'mint'], [3, 0, 1, 1, 1, 3, 'kuning']] },
  menara: { nama: 'Menara', k: [[1, 0, 1, 3, 2, 3, 'biru'], [2, 2, 2, 1, 3, 1, 'coral']] },
  kursi: { nama: 'Kursi', k: [[1, 0, 1, 3, 2, 3, 'mint'], [1, 2, 1, 3, 2, 1, 'biru']] },
  gerbang: { nama: 'Gerbang', k: [[1, 0, 2, 1, 3, 2, 'coral'], [4, 0, 2, 1, 3, 2, 'coral'], [1, 3, 2, 4, 1, 2, 'kuning']] },
  podium: { nama: 'Podium', k: [[0, 0, 2, 2, 2, 2, 'biru'], [2, 0, 2, 2, 3, 2, 'kuning'], [4, 0, 2, 2, 1, 2, 'coral']] },
  sudut: { nama: 'Pojok', k: [[1, 0, 1, 3, 1, 3, 'mint'], [1, 1, 1, 2, 1, 2, 'kuning'], [1, 2, 1, 1, 1, 1, 'coral']] },
};
export const titikBentuk = (id: BentukId): P3[] => BENTUK[id].k.flatMap(([x, y, z, w, h, d]) => Array.from({ length: w * h * d }, (_, i): P3 => [x + (i % w), y + (Math.floor(i / w) % h), z + Math.floor(i / (w * h))]));
export const buat = (id: BentukId): Kubus[] => BENTUK[id].k.flatMap(([x, y, z, w, h, d, c]) => Array.from({ length: w * h * d }, (_, i): Kubus => ({ id: idBaru(), p: [x + (i % w), y + (Math.floor(i / w) % h), z + Math.floor(i / (w * h))], w: c ?? 'biru' }))).sort((a, b) => a.p[1] - b.p[1]);
/** Shapes for building, for looking at from three sides (eight, PRD §3), and for the little town. */
export const PILIHAN_SUSUN: BentukId[] = ['kubus2', 'kubus3', 'balok', 'lurus', 'hurufL', 'hurufT', 'tangga', 'menara'];
export const PILIHAN_TAMPAK: BentukId[] = ['hurufL', 'hurufT', 'tangga', 'menara', 'kursi', 'gerbang', 'podium', 'sudut'];
export const PILIHAN_KOTA: BentukId[] = ['kubus2', 'kubus3', 'balok', 'lurus', 'hurufL', 'tangga', 'menara', 'kursi', 'gerbang', 'sudut'];
