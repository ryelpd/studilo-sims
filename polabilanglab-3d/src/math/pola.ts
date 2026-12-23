/* ============================================================================
 * What the child learns: patterns that grow or shrink by the same amount, in
 * pictures and in numbers up to 100, and the number that is missing in an
 * addition or a subtraction. Whole numbers from 0 to 100 only.
 * ========================================================================== */

/** What the narrator says for the signs of arithmetic. */
export const lafal = (k: string) =>
  k
    .replace(/ \+ /g, ' ditambah ')
    .replace(/ − /g, ' dikurangi ')
    .replace(/ = /g, ' sama dengan ')
    .replace(/\+(\d)/g, 'tambah $1')
    .replace(/−(\d)/g, 'kurang $1')
    .replace(/□|\?(?= )/g, 'berapa');
export const besar = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const jepit = (v: number, a = 0, b = 100) => Math.max(a, Math.min(b, Math.round(v)));
/** With its sign: +3 or −3 (a real minus sign). */
export const tanda = (n: number) => (n < 0 ? `−${-n}` : n ? `+${n}` : '0');

export type Arah = 'besar' | 'kecil';
export type Suku = number | null;
export const suku = (mulai: number, langkah: number, n: number) => Array.from({ length: n }, (_, i) => mulai + i * langkah);
/** How many terms fit between 0 and 100. */
export const muat = (mulai: number, langkah: number) => (langkah > 0 ? Math.floor((100 - mulai) / langkah) : langkah < 0 ? Math.floor(mulai / -langkah) : 99) + 1;
/** The jump from every term to the next; unknown next to an empty one. */
export const lompatan = (s: Suku[]): Suku[] => s.slice(1).map((v, i) => (v === null || s[i] === null ? null : v - s[i]));
/** First jump that is not like the rule. */
export const janggal = (s: Suku[], langkah: number) => lompatan(s).findIndex((d) => d !== null && d !== langkah);
export const lengkap = (s: Suku[], langkah: number) => s.every((v) => v !== null) && janggal(s, langkah) < 0;
export const kalimatAturan = (langkah: number) => `Aturan: ${langkah < 0 ? 'berkurang' : 'bertambah'} ${Math.abs(langkah)} setiap langkah.`;
/** What is different, without saying "wrong". A jump on the way there is not compared with itself. */
export const kalimatBeda = (langkah: number, ini: number) => (ini === 0 ? `Lompatan lain ${tanda(langkah)}, yang ini tetap. Yuk amati bedanya!` : `Lompatan lain ${tanda(langkah)}, yang ini ${tanda(ini)}. Yuk amati bedanya!`);

/* ------------------------------------------------- 1. pictures */
export type BendaId = 'kelereng' | 'bintang' | 'kubus' | 'bunga' | 'apel' | 'kancing';
export const BENDA: Record<BendaId, string> = { kelereng: 'Kelereng', bintang: 'Bintang', kubus: 'Kubus Kayu', bunga: 'Bunga', apel: 'Apel', kancing: 'Kancing' };
export const SEMUA_BENDA = Object.keys(BENDA) as BendaId[];
export interface Pola { mulai: number; langkah: number; /** places that are empty from the start */ kosong?: number[] }
export const GAMBAR: Record<Arah, Pola[]> = {
  besar: [{ mulai: 2, langkah: 3 }, { mulai: 1, langkah: 2 }, { mulai: 4, langkah: 4 }, { mulai: 5, langkah: 5 }],
  kecil: [{ mulai: 12, langkah: -3 }, { mulai: 10, langkah: -2 }, { mulai: 20, langkah: -4 }, { mulai: 25, langkah: -5 }],
};
/** Five pictures: three are given, the child makes the others. */
export const [N_GAMBAR, DIBERI] = [5, 3];
export const MAKS_RAK = 30;

/** Shelves in a cabinet: `kol` things on a board, `r` on the lowest one, so that one step of the pattern is a full board where possible. */
export interface Tata { kol: number; baris: number; r: number }
export function tata(mulai: number, langkah: number, maks: number, penuh = 6): Tata {
  const s = Math.abs(langkah) || 1;
  let kol = s;
  const r = (k: number) => mulai % k || k;
  const baris = (k: number) => 1 + Math.ceil(Math.max(0, maks - r(k)) / k);
  if (maks > MAKS_RAK) {
    // many things: the division of the cabinet (almost twice as high as wide) that leaves them as large as possible
    const besarnya = (k: number) => Math.min(1 / k, 1.7 / baris(k)) * (k % s ? 1 : 1.12);
    kol = Array.from({ length: 9 }, (_, i) => i + 2).reduce((a, b) => (besarnya(b) > besarnya(a) ? b : a));
  } else while (baris(kol) > penuh && kol + s <= 10) kol += s;
  return { kol, baris: baris(kol), r: r(kol) };
}
/** Board and place of thing number `k`. */
export const tempatKe = ({ kol, r }: Tata, k: number): [number, number] => (k < r ? [0, k] : [1 + Math.floor((k - r) / kol), (k - r) % kol]);

/* ------------------------------------------------- 2. numbers */
export const BILANGAN: Record<Arah, Pola[]> = {
  besar: [{ mulai: 14, langkah: 7 }, { mulai: 5, langkah: 5 }, { mulai: 12, langkah: 4, kosong: [1, 4, 5] }, { mulai: 9, langkah: 9 }, { mulai: 30, langkah: 10 }],
  kecil: [{ mulai: 90, langkah: -8 }, { mulai: 75, langkah: -5 }, { mulai: 64, langkah: -4, kosong: [2, 4, 5] }, { mulai: 81, langkah: -9 }, { mulai: 100, langkah: -10 }],
};
export const [UBIN_MIN, UBIN_MAKS] = [6, 8];
export const kosongAwal = (p: Pola) => p.kosong ?? [4, 5];
export const panjangMaks = (p: Pola) => Math.min(UBIN_MAKS, muat(p.mulai, p.langkah));
/** How a pattern is written on its button: with gaps where the child has to think. */
export const tulisPola = (p: Pola, n = 4) => suku(p.mulai, p.langkah, n).map((v, i) => (p.kosong?.includes(i) ? '…' : v)).join(', ') + ', …';
/** Six loose tiles: what belongs in the gaps, and near neighbours of it. */
export function ubinLepas(p: Pola, n: number): number[] {
  const semua = suku(p.mulai, p.langkah, n);
  const perlu = Array.from({ length: n }, (_, i) => i).filter((i) => i >= UBIN_MIN || kosongAwal(p).includes(i)).map((i) => semua[i]);
  const lain = perlu.flatMap((v) => [v + 1, v - 2, v + Math.sign(p.langkah) * 10, v + 3]).filter((v) => v >= 0 && v <= 100 && !semua.includes(v));
  return [...new Set([...perlu, ...lain])].slice(0, Math.max(6, perlu.length)).sort((a, b) => a - b);
}
/** Column and row on the chart from 1 to 100. */
export const petak = (n: number): [number, number] => [(n - 1) % 10, Math.floor((n - 1) / 10)];
/** What the numbers draw on the chart. */
export function jejak(langkah: number): string {
  const s = Math.abs(langkah);
  if (s === 10) return 'Lompat 10 membuat garis tegak lurus.';
  if (s === 9 || s === 11) return `Lompat ${s} membuat garis miring.`;
  if (s === 5) return 'Lompat 5 mengisi dua kolom saja.';
  if (s % 2 === 0) return `Lompat ${s} hanya mengenai kolom selang-seling.`;
  return `Amati jejak lompat ${s} di papan ini.`;
}

/* ------------------------------------------------- 3. the missing number */
export type Slot = 'a' | 'b' | 'c';
/** Two parts `a` and `b` make the whole `c`. Written as 0: a + b = c, 1: c − a = b, 2: c − b = a. */
export interface Misteri { a: number; b: number; x: Slot; bentuk: 0 | 1 | 2 }
export const isiSlot = (m: Misteri): Record<Slot, number> => ({ a: m.a, b: m.b, c: m.a + m.b });
export const urutan = (bentuk: Misteri['bentuk']): [Slot, '+' | '−', Slot, Slot] => (bentuk === 0 ? ['a', '+', 'b', 'c'] : bentuk === 1 ? ['c', '−', 'a', 'b'] : ['c', '−', 'b', 'a']);
export const jawab = (m: Misteri) => isiSlot(m)[m.x];
export function tulisMisteri(m: Misteri, nilai: number | null, bentuk = m.bentuk): string {
  const v = isiSlot(m);
  const t = (s: Slot) => (s === m.x ? (nilai === null ? '□' : String(nilai)) : String(v[s]));
  const [p, o, q, h] = urutan(bentuk);
  return `${t(p)} ${o} ${t(q)} = ${t(h)}`;
}
/** The same three numbers with the opposite operation; from an addition the empty place moves to the end where it can. */
export const kebalikan = (m: Misteri): Misteri => ({ ...m, bentuk: m.bentuk !== 0 ? 0 : m.x === 'b' ? 1 : 2 });
/** How much the bar is too short (+) or too long (−). A longer whole is compared with its parts the other way round. */
export const selisihBatang = (m: Misteri, nilai: number) => jawab(m) - nilai;
export const SOAL: Misteri[] = [
  { a: 10, b: 9, x: 'b', bentuk: 0 },
  { a: 10, b: 9, x: 'b', bentuk: 2 },
  { a: 35, b: 25, x: 'a', bentuk: 0 },
  { a: 48, b: 24, x: 'c', bentuk: 2 },
];
/** A new sentence with a whole up to `maks`; `acak` gives numbers from 0 up to 1. */
export function soalBaru(maks: 20 | 100, acak: () => number = Math.random): Misteri {
  const antara = (p: number, q: number) => p + Math.floor(acak() * (q - p + 1));
  const c = maks === 20 ? antara(11, 20) : antara(30, 100);
  const a = antara(Math.ceil(c * 0.2), Math.floor(c * 0.8));
  const [x, bentuk] = ([['b', 0], ['a', 0], ['b', 2], ['b', 1], ['c', 2]] as const)[antara(0, 4)];
  return { a, b: c - a, x, bentuk };
}

/* ------------------------------------------------- 4. an own pattern */
export const N_KREASI = 5;
/** Largest step with which five terms stay between 0 and 100. */
export const langkahMaks = (mulai: number, arah: Arah) => Math.max(1, Math.min(10, Math.floor((arah === 'besar' ? 100 - mulai : mulai) / (N_KREASI - 1))));
/** First numbers for which at least a step of one is possible. */
export const jepitMulai = (v: number, arah: Arah) => jepit(v, arah === 'besar' ? 1 : N_KREASI - 1, 90);
