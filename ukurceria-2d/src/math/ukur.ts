/* ============================================================================
 * UkurCeria core maths. Every length is a whole number of paper clips, the
 * smallest unit, so pictures, comparisons and measurements always agree.
 * Unit ratio 1 : 1.5 : 2 : 3 (PRD §5). Pure; tested in ukur.test.ts.
 * ========================================================================== */

export type BendaId = 'pensil' | 'krayon' | 'penghapus' | 'sendok' | 'sikat_gigi' | 'penggaris' | 'pita_merah' | 'pita_biru' | 'spidol' | 'ranting' | 'buku_tulis' | 'meja_mini';
/** `thin` slims pictures that would be too tall for a row; it never touches the length. */
export const BENDA: Record<BendaId, { name: string; len: number; thin?: number }> = {
  penghapus: { name: 'Penghapus', len: 2 },
  krayon: { name: 'Krayon', len: 3 },
  spidol: { name: 'Spidol', len: 4 },
  sendok: { name: 'Sendok', len: 5, thin: 0.84 },
  sikat_gigi: { name: 'Sikat Gigi', len: 6 },
  pensil: { name: 'Pensil', len: 7 },
  penggaris: { name: 'Penggaris Kayu', len: 8, thin: 0.6 },
  pita_merah: { name: 'Pita Merah', len: 8, thin: 0.56 },
  pita_biru: { name: 'Pita Biru', len: 8, thin: 0.56 },
  ranting: { name: 'Ranting', len: 9, thin: 0.56 },
  buku_tulis: { name: 'Buku Tulis', len: 6, thin: 0.9 },
  meja_mini: { name: 'Meja Mini', len: 9, thin: 0.78 },
};
/** The ten objects for comparing and ordering; books and tables are only measured. */
export const BANDING: BendaId[] = ['pensil', 'krayon', 'penghapus', 'sendok', 'sikat_gigi', 'penggaris', 'pita_merah', 'pita_biru', 'spidol', 'ranting'];
export const TARGET: BendaId[] = ['buku_tulis', 'meja_mini', 'penggaris', 'pensil', 'sikat_gigi', 'sendok', 'spidol', 'krayon'];

export type SatuanId = 'klip' | 'penghapus_mini' | 'stik' | 'jengkal';
export const SATUAN: Record<SatuanId, { name: string; len: number }> = {
  klip: { name: 'Klip Kertas', len: 1 },
  penghapus_mini: { name: 'Penghapus Mini', len: 1.5 },
  stik: { name: 'Stik Es Krim', len: 2 },
  jengkal: { name: 'Jengkal', len: 3 },
};
export const SATUANS: SatuanId[] = ['klip', 'penghapus_mini', 'stik', 'jengkal'];

const KATA = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas', 'dua belas'];
export const numberWord = (n: number) => KATA[n] ?? String(n);
export const spokenOf = (t: string) => t.replace(/\d+/g, (d) => numberWord(Number(d)));

export type Arah = 'mendatar' | 'tegak';
export type Banding = 1 | -1 | 0;
export const cmp = (a: BendaId, b: BendaId) => Math.sign(BENDA[a].len - BENDA[b].len) as Banding;
/** Words for "a … b": lebih panjang daripada / lebih tinggi daripada / sama panjang dengan … */
export function kata(c: Banding, arah: Arah) {
  if (c === 0) return arah === 'tegak' ? 'sama tinggi dengan' : 'sama panjang dengan';
  if (arah === 'tegak') return c > 0 ? 'lebih tinggi daripada' : 'lebih rendah daripada';
  return c > 0 ? 'lebih panjang daripada' : 'lebih pendek daripada';
}
export const kalimat = (a: BendaId, b: BendaId, arah: Arah) => `${BENDA[a].name} ${kata(cmp(a, b), arah)} ${BENDA[b].name}.`;

export type Urutan = 'naik' | 'turun';
export const lens = (xs: BendaId[]) => xs.map((x) => BENDA[x].len);
export const urut = (xs: BendaId[], u: Urutan) => lens(xs).every((v, i, a) => i === 0 || (u === 'naik' ? a[i - 1] < v : a[i - 1] > v));
/** `k` objects with different lengths, never already in order. */
export function acak(k: number, rand: () => number = Math.random): BendaId[] {
  const byLen = new Map<number, BendaId[]>();
  for (const b of BANDING) byLen.set(BENDA[b].len, [...(byLen.get(BENDA[b].len) ?? []), b]);
  const pool = [...byLen.values()].map((v) => v[Math.floor(rand() * v.length)]);
  const out: BendaId[] = [];
  while (out.length < k) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  if (urut(out, 'naik') || urut(out, 'turun')) [out[0], out[1]] = [out[1], out[0]];
  return out;
}

/** How many units an object takes: exact, or between `full` and `full + 1`. */
export function ukur(b: BendaId, s: SatuanId) {
  const q = BENDA[b].len / SATUAN[s].len;
  const full = Math.floor(q + 1e-9);
  const exact = Math.abs(q - full) < 1e-9;
  return { full, exact, need: exact ? full : full + 1 };
}
export function hasil(b: BendaId, s: SatuanId) {
  const m = ukur(b, s);
  return m.exact ? `Panjang ${BENDA[b].name} sama dengan ${m.full} ${SATUAN[s].name}.` : `Panjang ${BENDA[b].name} lebih dari ${m.full}, kurang dari ${m.full + 1} ${SATUAN[s].name}.`;
}
/** Kind words about a guess: never "salah". */
export function sambut(guess: number, b: BendaId, s: SatuanId) {
  const m = ukur(b, s);
  const d = m.exact ? Math.abs(guess - m.full) : Math.min(Math.abs(guess - m.full), Math.abs(guess - m.need));
  return d === 0 ? 'Wah, pas sekali!' : d === 1 ? 'Wah, sangat dekat!' : d <= 3 ? 'Sudah dekat!' : 'Sekarang kamu tahu panjangnya!';
}

export const TOL = 0.06;
/** Left edges of placed units (in clips) → the first problem of an end-to-end measurement. */
export function periksa(xs: number[], len: number): Array<{ kind: 'celah' | 'tumpang'; from: number; to: number }> {
  const out: Array<{ kind: 'celah' | 'tumpang'; from: number; to: number }> = [];
  let end = 0;
  for (const x of [...xs].sort((p, q) => p - q)) {
    if (x > end + TOL) out.push({ kind: 'celah', from: end, to: x });
    if (x < end - TOL) out.push({ kind: 'tumpang', from: x, to: Math.min(end, x + len) });
    end = Math.max(end, x + len);
  }
  return out;
}
/** Snap a freely dropped unit to the start line or to a neighbour's end when it is close. */
export function tempel(x: number, others: number[], len: number, reach = 0.16) {
  for (const t of [0, ...others.flatMap((o) => [o + len, o - len])]) if (Math.abs(x - t) < reach) return t;
  return x;
}
