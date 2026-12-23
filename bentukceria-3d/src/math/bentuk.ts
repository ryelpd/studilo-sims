/* ============================================================================
 * What the child learns: triangle, quadrilateral and circle in everyday things,
 * sorting one set in three ways, putting shapes together and cutting them apart.
 * All shapes are lists of points in centimetre-like units, x right and y up.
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
export const daftar = (n: string[], sambung = 'dan') => (n.length < 2 ? (n[0] ?? '') : n.length === 2 ? `${n[0]} ${sambung} ${n[1]}` : `${n.slice(0, -1).join(', ')}, ${sambung} ${n[n.length - 1]}`);

const kecil = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
export const besar = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const BILANGAN = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas', 'dua belas', 'tiga belas', 'empat belas'];

/* ------------------------------------------------- shapes */
export type Pt = [number, number];
export type JenisId = 'segitiga' | 'segiempat' | 'lingkaran';
export const SEMUA_JENIS: JenisId[] = ['segitiga', 'segiempat', 'lingkaran'];
export const JENIS: Record<JenisId, { nama: string; sisi: number; ciri: string }> = {
  segitiga: { nama: 'Segitiga', sisi: 3, ciri: 'Segitiga punya 3 sisi dan 3 pojok.' },
  segiempat: { nama: 'Segi Empat', sisi: 4, ciri: 'Segi empat punya 4 sisi dan 4 pojok.' },
  lingkaran: { nama: 'Lingkaran', sisi: 0, ciri: 'Lingkaran tidak punya pojok. Sisinya melengkung halus.' },
};
export const sebut = (j: JenisId) => kecil(JENIS[j].nama).toLowerCase();
export const putarTitik = ([x, y]: Pt, deg: number): Pt => { const a = (deg * Math.PI) / 180; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; };
export const bulat = (r: number, n = 56, [x, y]: Pt = [0, 0]): Pt[] => Array.from({ length: n }, (_, i): Pt => { const a = (i / n) * Math.PI * 2 + Math.PI / 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
export const pusat = (p: Pt[]): Pt => { const [x, y] = [p.map((q) => q[0]), p.map((q) => q[1])]; return [(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...y) + Math.max(...y)) / 2]; };
export const luas = (p: Pt[]) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;

export type WarnaId = 'merah' | 'kuning' | 'biru' | 'hijau' | 'oranye' | 'ungu';
export const WARNA: Record<WarnaId, { nama: string; hex: string }> = {
  merah: { nama: 'Merah', hex: '#df4238' }, kuning: { nama: 'Kuning', hex: '#f4bd2c' }, biru: { nama: 'Biru', hex: '#3b7bd0' },
  hijau: { nama: 'Hijau', hex: '#3f9f63' }, oranye: { nama: 'Oranye', hex: '#ee8433' }, ungu: { nama: 'Ungu', hex: '#8a63bf' },
};
export const SEMUA_WARNA = Object.keys(WARNA) as WarnaId[];

/** A piece of card: `tiga` stands on its base, `siku` has its square corner at the bottom left. */
export type BangunId = 'tiga' | 'siku' | 'persegi' | 'panjang' | 'lingkaran';
export const JENIS_DARI: Record<BangunId, JenisId> = { tiga: 'segitiga', siku: 'segitiga', persegi: 'segiempat', panjang: 'segiempat', lingkaran: 'lingkaran' };
export interface Keping { b: BangunId; w: number; h: number; x: number; y: number; r: number; warna: WarnaId }
export const dasar = (b: BangunId, w: number, h: number): Pt[] =>
  b === 'lingkaran' ? bulat(w / 2) : b === 'tiga' ? [[-w / 2, -h / 2], [w / 2, -h / 2], [0, h / 2]] : b === 'siku' ? [[-w / 2, -h / 2], [w / 2, -h / 2], [-w / 2, h / 2]] : [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
export const titik = (k: Pick<Keping, 'b' | 'w' | 'h' | 'x' | 'y' | 'r'>): Pt[] => dasar(k.b, k.w, k.h).map((q) => { const [x, y] = putarTitik(q, k.r); return [x + k.x, y + k.y]; });
/** Do two convex shapes cover each other somewhere? Touching edges do not count. */
export function menutupi(a: Pt[], b: Pt[], e = 0.02): boolean {
  for (const p of [a, b])
    for (let i = 0; i < p.length; i++) {
      const [q, w] = [p[i], p[(i + 1) % p.length]];
      const l = Math.hypot(w[0] - q[0], w[1] - q[1]) || 1;
      const n: Pt = [-(w[1] - q[1]) / l, (w[0] - q[0]) / l];
      const s = (k: Pt[]) => { const d = k.map((v) => v[0] * n[0] + v[1] * n[1]); return [Math.min(...d), Math.max(...d)]; };
      const [[a0, a1], [b0, b1]] = [s(a), s(b)];
      if (a1 - e <= b0 || b1 - e <= a0) return false;
    }
  return true;
}
/** Pieces laid down one after the other: how many lie under each of them. */
export function tingkat(ps: Pt[][]): number[] {
  const out: number[] = [];
  ps.forEach((p, i) => out.push(ps.slice(0, i).reduce((m, q, k) => (menutupi(p, q) ? Math.max(m, out[k] + 1) : m), 0)));
  return out;
}
export const hitung = (js: JenisId[]) => SEMUA_JENIS.map((j) => ({ j, n: js.filter((x) => x === j).length })).filter((x) => x.n > 0);
/** "dua segitiga dan satu lingkaran" */
export const sebutHitung = (js: JenisId[]) => daftar(hitung(js).map(({ j, n }) => `${BILANGAN[n]} ${sebut(j)}`));

/* ------------------------------------------------- 1. things around us */
export type BendaId = 'semangka' | 'pizza' | 'penggaris' | 'rambu' | 'buku' | 'jendela' | 'papan' | 'bingkai' | 'jam' | 'roda' | 'koin' | 'piring';
/** `garis` is the outline of the model itself, so that the lens fits it exactly; one number = a circle. */
export const BENDA: Record<BendaId, { nama: string; j: JenisId; garis: Pt[] | number }> = {
  semangka: { nama: 'Potongan Semangka', j: 'segitiga', garis: [[-1.05, -0.85], [1.05, -0.85], [0, 0.95]] },
  buku: { nama: 'Buku Tulis', j: 'segiempat', garis: [[-0.76, -1], [0.76, -1], [0.76, 1], [-0.76, 1]] },
  jam: { nama: 'Jam Dinding', j: 'lingkaran', garis: 1 },
  pizza: { nama: 'Potongan Pizza', j: 'segitiga', garis: [[0, -1], [0.92, 0.85], [-0.92, 0.85]] },
  jendela: { nama: 'Jendela', j: 'segiempat', garis: [[-0.92, -0.92], [0.92, -0.92], [0.92, 0.92], [-0.92, 0.92]] },
  roda: { nama: 'Roda Sepeda', j: 'lingkaran', garis: 1 },
  penggaris: { nama: 'Penggaris Segitiga', j: 'segitiga', garis: [[-0.95, -0.95], [0.95, -0.95], [-0.95, 0.95]] },
  papan: { nama: 'Papan Tulis', j: 'segiempat', garis: [[-1.15, -0.76], [1.15, -0.76], [1.15, 0.76], [-1.15, 0.76]] },
  koin: { nama: 'Koin Logam', j: 'lingkaran', garis: 0.92 },
  rambu: { nama: 'Rambu Jalan', j: 'segitiga', garis: [[0, -0.92], [1.04, 0.86], [-1.04, 0.86]] },
  bingkai: { nama: 'Bingkai Foto', j: 'segiempat', garis: [[-0.8, -0.98], [0.8, -0.98], [0.8, 0.98], [-0.8, 0.98]] },
  piring: { nama: 'Piring Makan', j: 'lingkaran', garis: 1 },
};
export const SEMUA_BENDA = Object.keys(BENDA) as BendaId[];
export const garisBenda = (b: BendaId): Pt[] => { const g = BENDA[b].garis; return typeof g === 'number' ? bulat(g, 72) : g; };
export const ucapLensa = (b: BendaId): string[] => {
  const { nama, j } = BENDA[b];
  return [`${besar(nama.toLowerCase())} berbentuk ${sebut(j)}.`, j === 'lingkaran' ? 'Sisinya melengkung halus dan tidak punya pojok.' : `Mari hitung sisinya: ${Array.from({ length: JENIS[j].sisi }, (_, i) => BILANGAN[i + 1]).join(', ')}!`];
};
/** How many sides have been counted when word `k` of sentence `i` is being said. */
export const sisiDihitung = (j: JenisId, i: number, k: number) => (i < 1 ? 0 : Math.max(0, Math.min(JENIS[j].sisi, k - 2)));
export const kalimatBenda = (b: BendaId) => `${besar(BENDA[b].nama.toLowerCase())} berbentuk ${sebut(BENDA[b].j)}.`;
export function banding(a: BendaId, b: BendaId): string {
  const [p, q] = [BENDA[a].j, BENDA[b].j];
  if (p === q) return `Keduanya berbentuk ${sebut(p)}. Bentuknya sama!`;
  return `Yang satu ${sebut(p)}, yang satu ${sebut(q)}. Bentuknya berbeda.`;
}

/* ------------------------------------------------- 2. one set, three rules */
export type AturanId = 'bentuk' | 'warna' | 'ukuran';
export type UkuranId = 'kecil' | 'sedang' | 'besar';
export const ATURAN: Record<AturanId, { nama: string; keranjang: string[] }> = {
  bentuk: { nama: 'Bentuk', keranjang: ['segitiga', 'segiempat', 'lingkaran'] },
  warna: { nama: 'Warna', keranjang: ['merah', 'kuning', 'biru'] },
  ukuran: { nama: 'Ukuran', keranjang: ['kecil', 'sedang', 'besar'] },
};
export const SEMUA_ATURAN = Object.keys(ATURAN) as AturanId[];
export const namaKeranjang = (k: string) => JENIS[k as JenisId]?.nama ?? WARNA[k as WarnaId]?.nama ?? besar(k);
export const SKALA: Record<UkuranId, number> = { kecil: 0.78, sedang: 1.16, besar: 1.62 };
export interface Pilahan { id: string; bentuk: JenisId; warna: 'merah' | 'kuning' | 'biru'; ukuran: UkuranId; b: BangunId; r: number }
/** Twelve pieces: four in every basket, whichever rule is chosen, and no two of them alike. */
export const PILAHAN: Pilahan[] = SEMUA_JENIS.flatMap((bentuk, j) =>
  [0, 1, 2, 3].map((k): Pilahan => ({
    id: `${bentuk}${k}`, bentuk,
    warna: (['merah', 'kuning', 'biru'] as const)[(j + k) % 3],
    ukuran: (['kecil', 'sedang', 'besar'] as const)[k < 3 ? (j + 2 * k) % 3 : (j + 1) % 3],
    b: bentuk === 'lingkaran' ? 'lingkaran' : bentuk === 'segitiga' ? (k % 2 ? 'siku' : 'tiga') : k % 2 ? 'panjang' : 'persegi',
    r: [0, 20, 180, -30][k] * (bentuk === 'segiempat' ? 0.75 : 1),
  })),
);
/** The order in which they lie on the table: well mixed. */
export const ACAK_MEJA = [0, 5, 10, 3, 8, 1, 6, 11, 4, 9, 2, 7];
export const pilahan = (id: string) => PILAHAN.find((p) => p.id === id)!;
export const sifat = (id: string, a: AturanId): string => pilahan(id)[a];
export const ukuranKeping = (p: Pilahan) => { const s = SKALA[p.ukuran]; return p.b === 'panjang' ? { w: s * 1.12, h: s * 0.7 } : p.b === 'tiga' ? { w: s * 1.06, h: s * 0.96 } : { w: s, h: s }; };
const DI: Record<AturanId, (k: string) => string> = { bentuk: (k) => `berbentuk ${sebut(k as JenisId)}`, warna: (k) => `berwarna ${k}`, ukuran: (k) => `berukuran ${k}` };
export const ajakPilah = (id: string, a: AturanId) => ({ judul: `Wah, keping ini ${DI[a](sifat(id, a))}!`, ajak: `Yuk, coba taruh di keranjang ${namaKeranjang(sifat(id, a)).toLowerCase()}.` });
export const ucapPilah = (id: string, a: AturanId) => `${besar(DI[a](sifat(id, a)))}.`;

/* ------------------------------------------------- 3. putting together */
export type PolaId = 'rumah' | 'perahu' | 'cemara' | 'ikan' | 'roket';
const k = (b: BangunId, w: number, h: number, x: number, y: number, r: number, warna: WarnaId): Keping => ({ b, w, h, x, y, r, warna });
export const POLA: Record<PolaId, { nama: string; isi: Keping[] }> = {
  rumah: { nama: 'Rumah', isi: [k('panjang', 4.2, 2.8, 0, -1.3, 0, 'kuning'), k('tiga', 5.4, 2.3, 0, 1.25, 0, 'merah'), k('panjang', 1.2, 1.9, 0, -1.75, 0, 'biru')] },
  perahu: { nama: 'Perahu Layar', isi: [k('panjang', 5.6, 1.3, 0, -1.95, 0, 'merah'), k('siku', 2.3, 3.5, 1.25, 0.45, 0, 'biru'), k('siku', 2.5, 1.8, -1, -0.05, 90, 'kuning'), k('lingkaran', 1.4, 1.4, -2.3, 2.2, 0, 'oranye')] },
  cemara: { nama: 'Pohon Cemara', isi: [k('panjang', 1.1, 0.95, 0, -2.75, 0, 'oranye'), k('tiga', 4.8, 1.9, 0, -1.325, 0, 'hijau'), k('tiga', 3.7, 1.8, 0, 0.525, 0, 'hijau'), k('tiga', 2.7, 1.7, 0, 2.275, 0, 'hijau')] },
  ikan: { nama: 'Ikan', isi: [k('persegi', 2.9, 2.9, 0.4, 0, 45, 'oranye'), k('tiga', 2.6, 1.7, -2.5, 0, -90, 'merah'), k('tiga', 1.5, 1.1, -0.35, 0, -90, 'kuning'), k('lingkaran', 0.85, 0.85, 1.4, 0.2, 0, 'biru')] },
  roket: { nama: 'Roket', isi: [k('panjang', 2.1, 3.4, 0, -0.1, 0, 'biru'), k('tiga', 2.1, 1.7, 0, 2.45, 0, 'merah'), k('siku', 1.3, 1.8, 1.7, -0.9, 0, 'merah'), k('siku', 1.8, 1.3, -1.7, -0.9, 90, 'merah'), k('tiga', 1.5, 1.3, 0, -2.45, 180, 'oranye'), k('lingkaran', 1.2, 1.2, 0, 0.55, 0, 'kuning')] },
};
export const SEMUA_POLA = Object.keys(POLA) as PolaId[];
/** Pieces that fit on the same shadow; a turned-over triangle counts as the same. */
export const cap = (q: Pick<Keping, 'b' | 'w' | 'h'>) => `${q.b}${q.b === 'siku' ? [q.w, q.h].sort((a, b) => a - b).join('x') : `${q.w}x${q.h}`}`;
export const jenisPola = (p: PolaId) => POLA[p].isi.map((q) => JENIS_DARI[q.b]);
/** Why a piece does not fit on a shadow, said kindly. */
export function ajakSusun(q: Keping, bayang: Keping): string {
  const [a, b] = [JENIS_DARI[q.b], JENIS_DARI[bayang.b]];
  return a !== b ? `Bayangan ini ${sebut(b)}. Kepingmu ${sebut(a)}. Coba bayangan lain!` : `Sama-sama ${sebut(a)}, tetapi ukurannya berbeda. Coba bayangan lain!`;
}
/** Free pieces of the box. */
export const KOTAK: Array<{ b: BangunId; w: number; h: number; nama: string; warna: WarnaId }> = [
  { b: 'tiga', w: 2, h: 1.7, nama: 'Segitiga', warna: 'merah' }, { b: 'siku', w: 2, h: 2, nama: 'Segitiga siku', warna: 'hijau' },
  { b: 'persegi', w: 2, h: 2, nama: 'Persegi', warna: 'biru' }, { b: 'panjang', w: 3, h: 1.5, nama: 'Persegi panjang', warna: 'oranye' }, { b: 'lingkaran', w: 1.8, h: 1.8, nama: 'Lingkaran', warna: 'kuning' },
];

/** The free board, half its size in units, and the most pieces that it holds. */
export const PAPAN_BEBAS = { x: 6.1, y: 3.35, muat: 16 };
/** Magnet: moves a piece so that its nearest corner sits exactly on a corner of another one. */
export function tempel(q: Keping, lain: Keping[], e = 0.32): Keping {
  if (q.b === 'lingkaran') return q;
  let [d, dx, dy] = [e, 0, 0];
  for (const o of lain) if (o.b !== 'lingkaran') for (const [x, y] of titik(o)) for (const [a, b] of titik(q)) { const l = Math.hypot(x - a, y - b); if (l < d) [d, dx, dy] = [l, x - a, y - b]; }
  return { ...q, x: q.x + dx, y: q.y + dy };
}
/** Keeps a piece on the board with all its corners. */
export function muatkan(q: Keping): Keping {
  const p = titik(q);
  const [x, y] = [p.map((v) => v[0]), p.map((v) => v[1])];
  const g = (lo: number, hi: number, m: number) => Math.max(0, -m - lo) - Math.max(0, hi - m);
  return { ...q, x: q.x + g(Math.min(...x), Math.max(...x), PAPAN_BEBAS.x), y: q.y + g(Math.min(...y), Math.max(...y), PAPAN_BEBAS.y) };
}

/* ------------------------------------------------- 4. cutting apart */
export type BahanId = 'persegi' | 'panjang' | 'segitiga' | 'rumah' | 'truk';
export interface Potongan { j: JenisId; nama: string; p: Pt[]; warna: WarnaId }
/** One way to cut: the path of the scissors, and how far every piece moves aside afterwards. */
export interface Cara { nama: string; garis: Pt[]; /** for one shape: the pieces that it leaves */ hasil?: Potongan[]; geser: Record<number, Pt>; /** the line is drawn on this piece and moves along with it */ di?: number }
export interface Bahan { nama: string; utuh: Potongan[]; cara: Cara[] }
const pt = (q: Keping, nama: string): Potongan => ({ j: JENIS_DARI[q.b], nama, p: titik(q), warna: q.warna });
const iris = (j: JenisId, nama: string, warna: WarnaId, ...p: Pt[]): Potongan => ({ j, nama, warna, p });
const lingkarPotong = (r: number, x: number, y: number): Pt[] => { const p = bulat(r, 48, [x, y]); return [...p, p[0]]; };
const Rm = POLA.rumah.isi;
export const BAHAN: Record<BahanId, Bahan> = {
  persegi: { nama: 'Persegi', utuh: [iris('segiempat', 'Persegi', 'biru', [-2.4, -2.4], [2.4, -2.4], [2.4, 2.4], [-2.4, 2.4])], cara: [
    { nama: 'Potong miring', garis: [[-2.4, -2.4], [2.4, 2.4]], hasil: [iris('segitiga', 'Segitiga', 'biru', [-2.4, -2.4], [2.4, 2.4], [-2.4, 2.4]), iris('segitiga', 'Segitiga', 'kuning', [-2.4, -2.4], [2.4, -2.4], [2.4, 2.4])], geser: { 0: [-0.55, 0.45], 1: [0.55, -0.45] } },
    { nama: 'Potong tegak', garis: [[0, -2.4], [0, 2.4]], hasil: [iris('segiempat', 'Persegi panjang', 'biru', [-2.4, -2.4], [0, -2.4], [0, 2.4], [-2.4, 2.4]), iris('segiempat', 'Persegi panjang', 'kuning', [0, -2.4], [2.4, -2.4], [2.4, 2.4], [0, 2.4])], geser: { 0: [-0.6, 0], 1: [0.6, 0] } },
  ] },
  panjang: { nama: 'Persegi Panjang', utuh: [iris('segiempat', 'Persegi panjang', 'hijau', [-3, -1.5], [3, -1.5], [3, 1.5], [-3, 1.5])], cara: [
    { nama: 'Potong tegak', garis: [[0, -1.5], [0, 1.5]], hasil: [iris('segiempat', 'Persegi', 'hijau', [-3, -1.5], [0, -1.5], [0, 1.5], [-3, 1.5]), iris('segiempat', 'Persegi', 'oranye', [0, -1.5], [3, -1.5], [3, 1.5], [0, 1.5])], geser: { 0: [-0.55, 0], 1: [0.55, 0] } },
    { nama: 'Potong miring', garis: [[-3, -1.5], [3, 1.5]], hasil: [iris('segitiga', 'Segitiga', 'hijau', [-3, -1.5], [3, 1.5], [-3, 1.5]), iris('segitiga', 'Segitiga', 'oranye', [-3, -1.5], [3, -1.5], [3, 1.5])], geser: { 0: [-0.35, 0.5], 1: [0.35, -0.5] } },
  ] },
  segitiga: { nama: 'Segitiga Besar', utuh: [iris('segitiga', 'Segitiga', 'merah', [-3, -2], [3, -2], [0, 2.3])], cara: [
    { nama: 'Potong tegak', garis: [[0, -2], [0, 2.3]], hasil: [iris('segitiga', 'Segitiga kecil', 'merah', [-3, -2], [0, -2], [0, 2.3]), iris('segitiga', 'Segitiga kecil', 'biru', [0, -2], [3, -2], [0, 2.3])], geser: { 0: [-0.6, 0], 1: [0.6, 0] } },
  ] },
  rumah: { nama: 'Gambar Rumah', utuh: [pt(Rm[0], 'Dinding'), pt(Rm[1], 'Atap'), pt(Rm[2], 'Pintu')], cara: [
    { nama: 'Lepas atap', garis: [[-2.7, 0.1], [2.7, 0.1]], geser: { 1: [0, 0.65] } },
    { nama: 'Lepas pintu', garis: [[-0.6, -2.7], [-0.6, -0.8], [0.6, -0.8], [0.6, -2.7]], geser: { 2: [2.95, 0] }, di: 2 },
  ] },
  truk: { nama: 'Gambar Truk', utuh: [pt(k('panjang', 3.8, 2.6, -1.1, 0.4, 0, 'biru'), 'Bak'), pt(k('persegi', 1.9, 1.9, 1.75, 0.05, 0, 'merah'), 'Kabin'), pt(k('lingkaran', 1.5, 1.5, -1.7, -1.1, 0, 'kuning'), 'Roda belakang'), pt(k('lingkaran', 1.5, 1.5, 1.6, -1.1, 0, 'kuning'), 'Roda depan')], cara: [
    { nama: 'Lepas kabin', garis: [[0.8, -0.9], [0.8, 1.0]], geser: { 1: [0.8, 0], 3: [0.8, 0] } },
    { nama: 'Lepas roda belakang', garis: lingkarPotong(0.75, -1.7, -1.1), geser: { 2: [0, -1.05] }, di: 2 },
    { nama: 'Lepas roda depan', garis: lingkarPotong(0.75, 1.6, -1.1), geser: { 3: [0, -1.05] }, di: 3 },
  ] },
};
export const SEMUA_BAHAN = Object.keys(BAHAN) as BahanId[];
/** Is it one shape that is cut one way or another, or a picture that comes apart bit by bit? */
export const tunggal = (b: BahanId) => !!BAHAN[b].cara[0].hasil;
/** What lies on the table after the cuts `sudah`, with the place that every piece has moved to. */
export function potongan(b: BahanId, sudah: number[]): Array<Potongan & { geser: Pt }> {
  const { utuh, cara } = BAHAN[b];
  const satu = tunggal(b) && sudah.length ? cara[sudah[0]] : null;
  return (satu ? satu.hasil! : utuh).map((q, i) => ({ ...q, geser: sudah.reduce<Pt>((s, c) => { const g = cara[c].geser[i]; return g ? [s[0] + g[0], s[1] + g[1]] : s; }, [0, 0]) }));
}
export const selesaiUrai = (b: BahanId, sudah: number[]) => (tunggal(b) ? sudah.length > 0 : sudah.length === BAHAN[b].cara.length);
export function kalimatUrai(b: BahanId, sudah: number[]): string {
  if (tunggal(b)) return `Satu ${sebut(BAHAN[b].utuh[0].j)} berhasil diurai menjadi ${sebutHitung(potongan(b, sudah).map((q) => q.j))}!`;
  return `${BAHAN[b].nama} berhasil diurai menjadi ${sebutHitung(BAHAN[b].utuh.map((q) => q.j))}!`;
}
/** Point and direction at part `u` (0…1) of a path. */
export function diJalur(g: Pt[], u: number): { p: Pt; a: number } {
  const l = g.slice(1).map((q, i) => Math.hypot(q[0] - g[i][0], q[1] - g[i][1]));
  let d = Math.max(0, Math.min(1, u)) * l.reduce((a, b) => a + b, 0);
  let i = 0;
  while (i < l.length - 1 && d > l[i]) d -= l[i++];
  const [p, q] = [g[i], g[i + 1]];
  const t = l[i] ? Math.min(1, d / l[i]) : 0;
  return { p: [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], a: Math.atan2(q[1] - p[1], q[0] - p[0]) };
}
export const panjangJalur = (g: Pt[]) => g.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - g[i][0], q[1] - g[i][1]), 0);
