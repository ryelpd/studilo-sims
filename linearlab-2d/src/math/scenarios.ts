/* ============================================================================
 * Modul 3 — pure scenario logic: story parameters → quantities, the two story
 * statements (as SPLDV rows), checking the student's variable assignment and
 * typed rows, random "nice" cases, and the context check of the answer.
 *   Every statement is  coef[0]·U1 + coef[1]·U2 = total,
 *   where U1, U2 are the two unknown story quantities (scenario order).
 * ========================================================================== */
import { Frac, add, div, eq as fEq, formatNum, fromNumber, isInt, isZero, mul, sign, sub, toNumber } from './fraction';
import { LinearEq, SystemAnalysis } from './spldv';

export type ScenarioId = 'koperasi' | 'parkir' | 'tiket' | 'teka';
export const SCENARIO_IDS: ScenarioId[] = ['koperasi', 'parkir', 'tiket', 'teka'];

export type QuantityKind = 'price' | 'count' | 'age' | 'number';

export interface Quantity {
  id: string;
  /** full description, e.g. "Harga 1 buku tulis (Rp)" */
  label: string;
  /** short name used in sentences, e.g. "harga buku" */
  short: string;
  kind: QuantityKind;
  /** unit word for counts / ages ("mobil", "tahun") */
  unit: string;
  unknown: boolean;
  /** explanation shown when a known quantity (distractor) is picked */
  note?: string;
}

export interface Verification {
  tex: string;
  ok: boolean;
}

export interface Statement {
  title: string;
  sentence: string;
  /** visual story card (KaTeX) */
  cardTex: string;
  /** coefficients of unknowns[0], unknowns[1] in standard form */
  coef: [number, number];
  total: number;
  hint: string;
  /** substitute the values back into the ORIGINAL story statement */
  verify: (u1: Frac, u2: Frac) => Verification;
}

export interface ContextItem {
  tone: 'good' | 'warn' | 'bad';
  title: string;
  detail: string;
  tex?: string;
}

export interface ScenarioModel {
  id: ScenarioId;
  title: string;
  prompt: string;
  /** options offered in step 1 (unknowns and distractors, display order) */
  options: Quantity[];
  unknowns: [Quantity, Quantity];
  statements: [Statement, Statement];
  /** scenario-specific extra context checks (e.g. ages n years ago) */
  extraChecks?: (u1: Frac, u2: Frac) => ContextItem[];
}

/* ------------------------------------------------------------------ params */

export interface Receipt {
  buku: number;
  pensil: number;
  total: number;
}
export interface KoperasiParams {
  s1: Receipt;
  s2: Receipt;
}
export interface ParkirParams {
  kendaraan: number;
  roda: number;
}
export const RODA_MOBIL = 4;
export const RODA_MOTOR = 2;
export interface TiketParams {
  hargaDewasa: number;
  hargaAnak: number;
  pengunjung: number;
  pendapatan: number;
}
export type TekaMode = 'umur' | 'bilangan';
export type RelationKind = 'jumlah' | 'selisih' | 'kelipatan' | 'lalu' | 'akan' | 'kombinasi';
/**
 *  jumlah    : A + B = s
 *  selisih   : A − B = s
 *  kelipatan : A = k·B + s
 *  lalu      : n tahun lalu, A = k × B   → (A − n) = k(B − n)
 *  akan      : n tahun lagi, A = k × B   → (A + n) = k(B + n)
 *  kombinasi : k·A + n·B = s
 */
export interface Relation {
  kind: RelationKind;
  k: number;
  n: number;
  s: number;
}
export interface TekaParams {
  mode: TekaMode;
  r1: Relation;
  r2: Relation;
}
export interface ScenarioParams {
  koperasi: KoperasiParams;
  parkir: ParkirParams;
  tiket: TiketParams;
  teka: TekaParams;
}

export const DEFAULT_PARAMS: ScenarioParams = {
  koperasi: { s1: { buku: 3, pensil: 2, total: 19000 }, s2: { buku: 2, pensil: 4, total: 18000 } },
  parkir: { kendaraan: 18, roda: 52 },
  tiket: { hargaDewasa: 25000, hargaAnak: 15000, pengunjung: 25, pendapatan: 495000 },
  teka: { mode: 'umur', r1: { kind: 'jumlah', k: 1, n: 0, s: 50 }, r2: { kind: 'lalu', k: 4, n: 5, s: 0 } },
};

export const RELATION_KINDS: Record<TekaMode, RelationKind[]> = {
  umur: ['jumlah', 'selisih', 'kelipatan', 'lalu', 'akan'],
  bilangan: ['jumlah', 'selisih', 'kelipatan', 'kombinasi'],
};

export const RELATION_LABEL: Record<RelationKind, string> = {
  jumlah: 'Jumlah',
  selisih: 'Selisih',
  kelipatan: 'Kelipatan',
  lalu: 'n tahun lalu',
  akan: 'n tahun lagi',
  kombinasi: 'Kombinasi',
};

/* ---------------------------------------------------------- number helpers */

const F = fromNumber;

/** Parses typed numbers: "19000", "19.000" (thousands), "-1,5", "2/3". Empty → null. */
export function parseNum(text: string): number | null {
  const t = text.replace(/\s/g, '').replace(/^Rp/i, '');
  if (t === '' || t === '-') return null;
  const fr = /^(-?\d+(?:[.,]\d+)?)\/(-?\d+(?:[.,]\d+)?)$/.exec(t);
  if (fr) {
    const p = Number(fr[1].replace(',', '.'));
    const q = Number(fr[2].replace(',', '.'));
    if (!Number.isFinite(p) || !Number.isFinite(q) || q === 0) return null;
    return p / q;
  }
  let s = t;
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '');
  s = s.replace(',', '.');
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
  const v = Number(s);
  return Number.isFinite(v) ? v : null;
}

/** KaTeX number: "19.000", "-3", "\frac{5}{2}". */
export function numTex(f: Frac): string {
  if (f.d === 1) return formatNum(f.n, 0);
  const s = f.n < 0 ? '-' : '';
  return `${s}\\tfrac{${Math.abs(f.n)}}{${f.d}}`;
}

/** Plain text for an exact value: "5.000", "21/2 (≈ 10,5)". */
export function numText(f: Frac): string {
  if (f.d === 1) return formatNum(f.n, 0);
  return `${f.n}/${f.d} (≈ ${formatNum(toNumber(f), 2)})`;
}

export const rp = (v: number) => `Rp${formatNum(v, 2)}`;
const rpTex = (v: number) => `\\text{Rp}${formatNum(v, 2)}`;
const nTex = (v: number) => numTex(F(v));
/** parenthesise negatives inside products */
const pTex = (f: Frac) => (sign(f) < 0 ? `(${numTex(f)})` : numTex(f));

export function formatQuantity(q: Quantity, f: Frac): string {
  const v = numText(f);
  if (q.kind === 'price') return f.d === 1 ? `Rp${v}` : `Rp ${v}`;
  return q.unit ? `${v} ${q.unit}` : v;
}

/* ------------------------------------------------------------ scenarios */

function verifySum(coef: [number, number], total: number, u1: Frac, u2: Frac): Verification {
  const lhs = add(mul(F(coef[0]), u1), mul(F(coef[1]), u2));
  const ok = fEq(lhs, F(total));
  const t1 = coef[0] === 1 ? pTex(u1) : `${nTex(coef[0])} \\times ${pTex(u1)}`;
  const t2 = coef[1] === 1 ? pTex(u2) : `${nTex(Math.abs(coef[1]))} \\times ${pTex(u2)}`;
  const op = coef[1] < 0 ? '-' : '+';
  return { tex: `${t1} ${op} ${t2} = ${numTex(lhs)} ${ok ? '=' : '\\neq'} ${nTex(total)}`, ok };
}

function koperasi(p: KoperasiParams): ScenarioModel {
  const buku: Quantity = { id: 'hargaBuku', label: 'Harga 1 buku tulis (Rp)', short: 'harga 1 buku', kind: 'price', unit: '', unknown: true };
  const pensil: Quantity = { id: 'hargaPensil', label: 'Harga 1 pensil (Rp)', short: 'harga 1 pensil', kind: 'price', unit: '', unknown: true };
  const banyak: Quantity = {
    id: 'banyakBuku',
    label: 'Banyak buku yang dibeli',
    short: 'banyak buku',
    kind: 'count',
    unit: 'buku',
    unknown: false,
    note: `Banyak buku sudah tertulis di struk (${p.s1.buku} dan ${p.s2.buku}), jadi bukan yang dicari.`,
  };
  const total: Quantity = {
    id: 'totalStruk',
    label: 'Total harga di struk (Rp)',
    short: 'total struk',
    kind: 'price',
    unit: '',
    unknown: false,
    note: 'Total belanja sudah diketahui dari struk. Yang belum diketahui adalah harga satuannya.',
  };
  const st = (r: Receipt, i: 1 | 2): Statement => ({
    title: `Struk ${i}`,
    sentence: `Struk ${i}: ${r.buku} buku tulis dan ${r.pensil} pensil seharga ${rp(r.total)}.`,
    cardTex: `${nTex(r.buku)}\\times\\text{buku} + ${nTex(r.pensil)}\\times\\text{pensil} = ${rpTex(r.total)}`,
    coef: [r.buku, r.pensil],
    total: r.total,
    hint: `${r.buku} buku berarti ${r.buku} kali harga 1 buku, ${r.pensil} pensil berarti ${r.pensil} kali harga 1 pensil. Total struk (${rp(r.total)}) menjadi konstanta di ruas kanan; tulis tanpa titik ribuan atau dengan titik, keduanya diterima.`,
    verify: (u1, u2) => verifySum([r.buku, r.pensil], r.total, u1, u2),
  });
  return {
    id: 'koperasi',
    title: 'Koperasi Sekolah',
    prompt: `Di koperasi sekolah, ${p.s1.buku} buku tulis dan ${p.s1.pensil} pensil berharga ${rp(p.s1.total)}, sedangkan ${p.s2.buku} buku tulis dan ${p.s2.pensil} pensil berharga ${rp(p.s2.total)}. Berapa harga satuan masing-masing barang?`,
    options: [banyak, buku, total, pensil],
    unknowns: [buku, pensil],
    statements: [st(p.s1, 1), st(p.s2, 2)],
  };
}

function parkir(p: ParkirParams): ScenarioModel {
  const mobil: Quantity = { id: 'mobil', label: 'Banyak mobil', short: 'banyak mobil', kind: 'count', unit: 'mobil', unknown: true };
  const motor: Quantity = { id: 'motor', label: 'Banyak motor', short: 'banyak motor', kind: 'count', unit: 'motor', unknown: true };
  const roda: Quantity = {
    id: 'totalRoda',
    label: 'Banyak roda seluruhnya',
    short: 'total roda',
    kind: 'count',
    unit: 'roda',
    unknown: false,
    note: `Total roda sudah diketahui (${formatNum(p.roda, 0)} roda).`,
  };
  const kendaraan: Quantity = {
    id: 'totalKendaraan',
    label: 'Banyak kendaraan seluruhnya',
    short: 'total kendaraan',
    kind: 'count',
    unit: 'kendaraan',
    unknown: false,
    note: `Total kendaraan sudah diketahui (${formatNum(p.kendaraan, 0)}). Yang dicari adalah rinciannya.`,
  };
  return {
    id: 'parkir',
    title: 'Area Parkir',
    prompt: `Di area parkir sekolah terdapat ${formatNum(p.kendaraan, 0)} kendaraan yang terdiri atas mobil (beroda 4) dan motor (beroda 2). Jumlah seluruh roda ada ${formatNum(p.roda, 0)}. Berapa banyak mobil dan motor?`,
    options: [roda, mobil, kendaraan, motor],
    unknowns: [mobil, motor],
    statements: [
      {
        title: 'Hitung kendaraan',
        sentence: `Banyak mobil ditambah banyak motor sama dengan ${formatNum(p.kendaraan, 0)} kendaraan.`,
        cardTex: `\\text{mobil} + \\text{motor} = ${nTex(p.kendaraan)}\\ \\text{kendaraan}`,
        coef: [1, 1],
        total: p.kendaraan,
        hint: 'Setiap mobil dan setiap motor dihitung satu kendaraan, jadi koefisien keduanya 1.',
        verify: (u1, u2) => verifySum([1, 1], p.kendaraan, u1, u2),
      },
      {
        title: 'Hitung roda',
        sentence: `Setiap mobil punya ${RODA_MOBIL} roda dan setiap motor ${RODA_MOTOR} roda; seluruhnya ${formatNum(p.roda, 0)} roda.`,
        cardTex: `${RODA_MOBIL}\\times\\text{mobil} + ${RODA_MOTOR}\\times\\text{motor} = ${nTex(p.roda)}\\ \\text{roda}`,
        coef: [RODA_MOBIL, RODA_MOTOR],
        total: p.roda,
        hint: `Roda mobil = ${RODA_MOBIL} × banyak mobil, roda motor = ${RODA_MOTOR} × banyak motor. Jumlahnya sama dengan total roda.`,
        verify: (u1, u2) => verifySum([RODA_MOBIL, RODA_MOTOR], p.roda, u1, u2),
      },
    ],
  };
}

function tiket(p: TiketParams): ScenarioModel {
  const dewasa: Quantity = { id: 'dewasa', label: 'Banyak pengunjung dewasa', short: 'banyak tiket dewasa', kind: 'count', unit: 'orang', unknown: true };
  const anak: Quantity = { id: 'anak', label: 'Banyak pengunjung anak-anak', short: 'banyak tiket anak', kind: 'count', unit: 'orang', unknown: true };
  const harga: Quantity = {
    id: 'hargaTiket',
    label: 'Harga 1 tiket dewasa (Rp)',
    short: 'harga tiket',
    kind: 'price',
    unit: '',
    unknown: false,
    note: `Harga tiket sudah tertera di loket (${rp(p.hargaDewasa)}).`,
  };
  const pendapatan: Quantity = {
    id: 'pendapatan',
    label: 'Total pendapatan loket (Rp)',
    short: 'pendapatan',
    kind: 'price',
    unit: '',
    unknown: false,
    note: `Pendapatan sudah diketahui (${rp(p.pendapatan)}).`,
  };
  return {
    id: 'tiket',
    title: 'Tiket Wisata',
    prompt: `Harga tiket masuk taman wisata ${rp(p.hargaDewasa)} untuk dewasa dan ${rp(p.hargaAnak)} untuk anak-anak. Hari ini ada ${formatNum(p.pengunjung, 0)} pengunjung dengan pendapatan ${rp(p.pendapatan)}. Berapa banyak pengunjung dewasa dan anak-anak?`,
    options: [harga, dewasa, pendapatan, anak],
    unknowns: [dewasa, anak],
    statements: [
      {
        title: 'Pengunjung',
        sentence: `Pengunjung dewasa ditambah anak-anak ada ${formatNum(p.pengunjung, 0)} orang.`,
        cardTex: `\\text{dewasa} + \\text{anak} = ${nTex(p.pengunjung)}\\ \\text{orang}`,
        coef: [1, 1],
        total: p.pengunjung,
        hint: 'Setiap pengunjung membeli satu tiket, jadi koefisien keduanya 1.',
        verify: (u1, u2) => verifySum([1, 1], p.pengunjung, u1, u2),
      },
      {
        title: 'Pendapatan',
        sentence: `Pendapatan tiket dewasa (${rp(p.hargaDewasa)} per orang) ditambah tiket anak (${rp(p.hargaAnak)} per orang) sama dengan ${rp(p.pendapatan)}.`,
        cardTex: `${nTex(p.hargaDewasa)}\\times\\text{dewasa} + ${nTex(p.hargaAnak)}\\times\\text{anak} = ${rpTex(p.pendapatan)}`,
        coef: [p.hargaDewasa, p.hargaAnak],
        total: p.pendapatan,
        hint: 'Pendapatan = harga tiket × banyak tiket untuk tiap jenis, lalu dijumlahkan. Harga tiket menjadi koefisien.',
        verify: (u1, u2) => verifySum([p.hargaDewasa, p.hargaAnak], p.pendapatan, u1, u2),
      },
    ],
  };
}

/* ------------------------------------------------- teka-teki bilangan & umur */

export const TEKA_NAMES: Record<TekaMode, { A: string; B: string; cardA: string; cardB: string }> = {
  umur: { A: 'Ayah', B: 'Budi', cardA: '\\text{Ayah}', cardB: '\\text{Budi}' },
  bilangan: { A: 'bilangan pertama', B: 'bilangan kedua', cardA: '\\boxed{A}', cardB: '\\boxed{B}' },
};

/** Standard form [coef A, coef B, constant] of a relation. */
export function relationEq(r: Relation): [number, number, number] {
  switch (r.kind) {
    case 'jumlah':
      return [1, 1, r.s];
    case 'selisih':
      return [1, -1, r.s];
    case 'kelipatan':
      return [1, -r.k, r.s];
    case 'lalu':
      return [1, -r.k, r.n - r.k * r.n];
    case 'akan':
      return [1, -r.k, r.k * r.n - r.n];
    case 'kombinasi':
      return [r.k, r.n, r.s];
  }
}

const signed = (v: number, unit: string) =>
  v > 0 ? ` ditambah ${formatNum(v)}${unit}` : v < 0 ? ` dikurangi ${formatNum(-v)}${unit}` : '';

function relationText(r: Relation, mode: TekaMode): { sentence: string; cardTex: string; hint: string } {
  const N = TEKA_NAMES[mode];
  const umur = mode === 'umur';
  const A = umur ? 'umur Ayah' : 'bilangan pertama';
  const B = umur ? 'umur Budi' : 'bilangan kedua';
  const unit = umur ? ' tahun' : '';
  const k = formatNum(r.k), n = formatNum(r.n), s = formatNum(r.s);
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  switch (r.kind) {
    case 'jumlah':
      return {
        sentence: umur ? `Jumlah umur Ayah dan Budi sekarang ${s} tahun.` : `Jumlah kedua bilangan adalah ${s}.`,
        cardTex: `${N.cardA} + ${N.cardB} = ${nTex(r.s)}`,
        hint: `"Jumlah" berarti ${A} + ${B}. Koefisien keduanya 1.`,
      };
    case 'selisih':
      return {
        sentence:
          umur && r.s >= 0
            ? `Umur Ayah ${s} tahun lebih tua daripada umur Budi.`
            : `${cap(A)} dikurangi ${B} hasilnya ${s}${unit}.`,
        cardTex: `${N.cardA} - ${N.cardB} = ${nTex(r.s)}`,
        hint: `"Lebih tua / selisih" berarti ${A} − ${B}. Koefisien ${B} menjadi −1.`,
      };
    case 'kelipatan':
      return {
        sentence: `${cap(A)} sama dengan ${k} kali ${B}${signed(r.s, unit)}.`,
        cardTex: `${N.cardA} = ${nTex(r.k)}\\times ${N.cardB}${r.s > 0 ? ` + ${nTex(r.s)}` : r.s < 0 ? ` - ${nTex(-r.s)}` : ''}`,
        hint: `Tulis ${A} = ${k}·(${B})${r.s ? ` ${r.s > 0 ? '+' : '−'} ${formatNum(Math.abs(r.s))}` : ''}, lalu pindahkan semua variabel ke ruas kiri: ${A} − ${k}·${B} = ${s}.`,
      };
    case 'lalu':
      return {
        sentence: `${n} tahun yang lalu, umur Ayah ${k} kali umur Budi.`,
        cardTex: `(${N.cardA} - ${nTex(r.n)}) = ${nTex(r.k)}\\times(${N.cardB} - ${nTex(r.n)})`,
        hint: `${n} tahun lalu umur keduanya berkurang ${n}: (Ayah − ${n}) = ${k}(Budi − ${n}). Uraikan kurungnya, lalu kumpulkan variabel di kiri dan angka di kanan.`,
      };
    case 'akan':
      return {
        sentence: `${n} tahun yang akan datang, umur Ayah ${k} kali umur Budi.`,
        cardTex: `(${N.cardA} + ${nTex(r.n)}) = ${nTex(r.k)}\\times(${N.cardB} + ${nTex(r.n)})`,
        hint: `${n} tahun lagi umur keduanya bertambah ${n}: (Ayah + ${n}) = ${k}(Budi + ${n}). Uraikan kurungnya, lalu kumpulkan variabel di kiri dan angka di kanan.`,
      };
    case 'kombinasi':
      return {
        sentence: `${k} kali bilangan pertama${r.n < 0 ? ` dikurangi ${formatNum(-r.n)}` : ` ditambah ${n}`} kali bilangan kedua sama dengan ${s}.`,
        cardTex: `${nTex(r.k)}\\times ${N.cardA} ${r.n < 0 ? '-' : '+'} ${nTex(Math.abs(r.n))}\\times ${N.cardB} = ${nTex(r.s)}`,
        hint: `Bilangan pertama dikali ${k} dan bilangan kedua dikali ${n}: itulah koefisiennya.`,
      };
  }
}

function verifyRelation(r: Relation, u1: Frac, u2: Frac): Verification {
  const K = F(r.k), Nn = F(r.n), S = F(r.s);
  switch (r.kind) {
    case 'jumlah':
    case 'selisih':
    case 'kombinasi': {
      const [a, b, c] = relationEq(r);
      return verifySum([a, b], c, u1, u2);
    }
    case 'kelipatan': {
      const rhs = add(mul(K, u2), S);
      const ok = fEq(u1, rhs);
      return { tex: `${numTex(u1)} ${ok ? '=' : '\\neq'} ${nTex(r.k)}\\times ${pTex(u2)}${r.s ? ` ${r.s > 0 ? '+' : '-'} ${nTex(Math.abs(r.s))}` : ''} = ${numTex(rhs)}`, ok };
    }
    case 'lalu':
    case 'akan': {
      const d = r.kind === 'lalu' ? neg(Nn) : Nn;
      const l = add(u1, d), rr = add(u2, d);
      const rhs = mul(K, rr);
      const ok = fEq(l, rhs);
      const op = r.kind === 'lalu' ? '-' : '+';
      return {
        tex: `${numTex(u1)} ${op} ${nTex(r.n)} = ${numTex(l)},\\quad ${nTex(r.k)}\\times(${numTex(u2)} ${op} ${nTex(r.n)}) = ${numTex(rhs)}\\;${ok ? '\\checkmark' : '\\times'}`,
        ok,
      };
    }
  }
}

const neg = (f: Frac) => sub(F(0), f);

function teka(p: TekaParams): ScenarioModel {
  const umur = p.mode === 'umur';
  const A: Quantity = umur
    ? { id: 'umurAyah', label: 'Umur Ayah sekarang (tahun)', short: 'umur Ayah', kind: 'age', unit: 'tahun', unknown: true }
    : { id: 'bilA', label: 'Bilangan pertama', short: 'bilangan pertama', kind: 'number', unit: '', unknown: true };
  const B: Quantity = umur
    ? { id: 'umurBudi', label: 'Umur Budi sekarang (tahun)', short: 'umur Budi', kind: 'age', unit: 'tahun', unknown: true }
    : { id: 'bilB', label: 'Bilangan kedua', short: 'bilangan kedua', kind: 'number', unit: '', unknown: true };
  const d1: Quantity = umur
    ? {
        id: 'jumlahUmur',
        label: 'Jumlah umur mereka (tahun)',
        short: 'jumlah umur',
        kind: 'age',
        unit: 'tahun',
        unknown: false,
        note: 'Jumlah atau selisih umur adalah hubungan yang diberikan, bukan dua hal yang dicari.',
      }
    : {
        id: 'jumlahBil',
        label: 'Jumlah kedua bilangan',
        short: 'jumlah',
        kind: 'number',
        unit: '',
        unknown: false,
        note: 'Jumlah kedua bilangan adalah hubungan yang diberikan; yang dicari adalah masing-masing bilangan.',
      };
  const d2: Quantity = umur
    ? {
        id: 'umurLalu',
        label: 'Umur Budi beberapa tahun lalu',
        short: 'umur Budi dulu',
        kind: 'age',
        unit: 'tahun',
        unknown: false,
        note: 'Umur di masa lalu/depan bisa dihitung dari umur sekarang, jadi cukup misalkan umur SEKARANG.',
      }
    : {
        id: 'kaliBil',
        label: 'Hasil kali kedua bilangan',
        short: 'hasil kali',
        kind: 'number',
        unit: '',
        unknown: false,
        note: 'Hasil kali tidak disebut dalam cerita dan tidak membuat persamaan linear.',
      };
  const mk = (r: Relation, i: 1 | 2): Statement => {
    const t = relationText(r, p.mode);
    const [a, b, c] = relationEq(r);
    return {
      title: `Petunjuk ${i}`,
      sentence: t.sentence,
      cardTex: t.cardTex,
      coef: [a, b],
      total: c,
      hint: t.hint,
      verify: (u1, u2) => verifyRelation(r, u1, u2),
    };
  };
  const extraChecks = umur
    ? (u1: Frac, u2: Frac): ContextItem[] => {
        const out: ContextItem[] = [];
        for (const r of [p.r1, p.r2]) {
          if (r.kind !== 'lalu') continue;
          const a = sub(u1, F(r.n)), b = sub(u2, F(r.n));
          const bad = sign(a) < 0 || sign(b) < 0;
          out.push({
            tone: bad ? 'bad' : 'good',
            title: `${formatNum(r.n)} tahun yang lalu`,
            detail: bad
              ? `${sign(b) < 0 ? 'Budi' : 'Ayah'} belum lahir ${formatNum(r.n)} tahun yang lalu, padahal cerita menyebut umurnya saat itu.`
              : 'Umur keduanya saat itu tidak negatif.',
            tex: `\\text{Ayah}: ${numTex(a)},\\ \\text{Budi}: ${numTex(b)}`,
          });
        }
        if (toNumber(u1) > 120 || toNumber(u2) > 120) {
          out.push({ tone: 'warn', title: 'Umur sangat besar', detail: 'Umur lebih dari 120 tahun hampir tidak mungkin.' });
        }
        if (toNumber(u1) >= 0 && toNumber(u2) >= 0 && toNumber(u1) - toNumber(u2) < 12) {
          out.push({ tone: 'warn', title: 'Selisih umur ayah–anak', detail: 'Ayah kurang dari 12 tahun lebih tua daripada anaknya: tidak realistis.' });
        }
        return out;
      }
    : undefined;
  const prompt = umur
    ? `Teka-teki umur: ${relationText(p.r1, p.mode).sentence} ${relationText(p.r2, p.mode).sentence} Berapa umur Ayah dan Budi sekarang?`
    : `Teka-teki bilangan: ${relationText(p.r1, p.mode).sentence} ${relationText(p.r2, p.mode).sentence} Tentukan kedua bilangan bulat itu.`;
  return {
    id: 'teka',
    title: umur ? 'Teka-teki Umur' : 'Teka-teki Bilangan',
    prompt,
    options: [d1, A, d2, B],
    unknowns: [A, B],
    statements: [mk(p.r1, 1), mk(p.r2, 2)],
    extraChecks,
  };
}

export function buildScenario(id: ScenarioId, params: ScenarioParams): ScenarioModel {
  switch (id) {
    case 'koperasi':
      return koperasi(params.koperasi);
    case 'parkir':
      return parkir(params.parkir);
    case 'tiket':
      return tiket(params.tiket);
    case 'teka':
      return teka(params.teka);
  }
}

export const SCENARIO_TITLE: Record<ScenarioId, string> = {
  koperasi: 'Koperasi',
  parkir: 'Parkir',
  tiket: 'Tiket Wisata',
  teka: 'Bilangan & Umur',
};

/* ------------------------------------------------ step 1: variable choice */

export interface VarChoice {
  x: string | null;
  y: string | null;
}
export type VarStatus = 'empty' | 'ok' | 'known' | 'same';

export function checkVars(model: ScenarioModel, vars: VarChoice): { x: VarStatus; y: VarStatus; ok: boolean } {
  const one = (id: string | null, other: string | null): VarStatus => {
    if (!id) return 'empty';
    const q = model.options.find((o) => o.id === id);
    if (!q || !q.unknown) return 'known';
    if (id === other) return 'same';
    return 'ok';
  };
  const x = one(vars.x, vars.y);
  const y = one(vars.y, vars.x);
  return { x, y, ok: x === 'ok' && y === 'ok' };
}

/** Index (0/1) of the unknown assigned to x; null when the assignment is invalid. */
export function xIndex(model: ScenarioModel, vars: VarChoice): 0 | 1 | null {
  if (!checkVars(model, vars).ok) return null;
  return vars.x === model.unknowns[0].id ? 0 : 1;
}

/** Expected SPLDV rows consistent with the student's variable assignment. */
export function expectedRows(model: ScenarioModel, vars: VarChoice): [LinearEq, LinearEq] | null {
  const xi = xIndex(model, vars);
  if (xi === null) return null;
  const yi = 1 - xi;
  const row = (s: Statement): LinearEq => ({ a: s.coef[xi], b: s.coef[yi], c: s.total });
  return [row(model.statements[0]), row(model.statements[1])];
}

/* ---------------------------------------------------- step 2: row checking */

export type FieldStatus = 'empty' | 'ok' | 'bad';
export type RowStatus = 'empty' | 'benar' | 'setara' | 'salah';

export interface RowInput {
  a: number | null;
  b: number | null;
  c: number | null;
}

export interface RowCheck {
  fields: [FieldStatus, FieldStatus, FieldStatus];
  status: RowStatus;
  /** for "setara": typed = factor × expected */
  factor?: Frac;
}

export function checkRow(expected: LinearEq, input: RowInput): RowCheck {
  const vals = [input.a, input.b, input.c];
  const exp = [expected.a, expected.b, expected.c];
  const fields = vals.map((v, i) => (v === null ? 'empty' : fEq(F(v), F(exp[i])) ? 'ok' : 'bad')) as RowCheck['fields'];
  if (vals.some((v) => v === null)) return { fields, status: 'empty' };
  if (fields.every((f) => f === 'ok')) return { fields, status: 'benar' };
  // proportional (non-zero factor) rows describe the same line
  let factor: Frac | null = null;
  let prop = true;
  for (let i = 0; i < 3; i++) {
    const v = F(vals[i] as number), e = F(exp[i]);
    if (isZero(e)) {
      if (!isZero(v)) prop = false;
      continue;
    }
    const k = div(v, e);
    if (isZero(k)) prop = false;
    else if (factor === null) factor = k;
    else if (!fEq(factor, k)) prop = false;
  }
  if (prop && factor) return { fields, status: 'setara', factor };
  return { fields, status: 'salah' };
}

export const rowOk = (r: RowCheck) => r.status === 'benar' || r.status === 'setara';

/* ------------------------------------------- step 3: context verification */

export type Verdict = 'masuk-akal' | 'kurang-realistis' | 'tidak-masuk-akal' | 'tidak-tentu';

export interface ContextReport {
  verdict: Verdict;
  items: ContextItem[];
  /** values of unknowns[0], unknowns[1] (scenario order) */
  values: [Frac, Frac] | null;
}

/** Maps the (x, y) solution back to the scenario's unknowns. */
export function unknownValues(model: ScenarioModel, vars: VarChoice, analysis: SystemAnalysis): [Frac, Frac] | null {
  const xi = xIndex(model, vars);
  if (xi === null || !analysis.solution) return null;
  const { x, y } = analysis.solution;
  return xi === 0 ? [x, y] : [y, x];
}

function quantityChecks(q: Quantity, v: Frac): ContextItem[] {
  const out: ContextItem[] = [];
  const val = formatQuantity(q, v);
  const s = sign(v);
  switch (q.kind) {
    case 'price':
      out.push(
        s > 0
          ? { tone: 'good', title: `${q.label}: positif`, detail: `${val} masuk akal sebagai harga.` }
          : { tone: 'bad', title: `${q.label}: ${s === 0 ? 'nol' : 'negatif'}`, detail: `Harga ${val} tidak mungkin: barang tidak dijual ${s === 0 ? 'gratis' : 'dengan harga negatif'}.` },
      );
      if (s > 0 && !isInt(v))
        out.push({ tone: 'warn', title: `${q.label}: pecahan rupiah`, detail: `${val} tidak bisa dibayar dengan uang rupiah (tidak ada pecahan di bawah Rp1).` });
      break;
    case 'count':
      out.push(
        s >= 0
          ? { tone: 'good', title: `${q.label}: tidak negatif`, detail: `${val} tidak bernilai negatif.` }
          : { tone: 'bad', title: `${q.label}: negatif`, detail: `Tidak mungkin ada ${val}: banyak benda tidak bisa negatif.` },
      );
      out.push(
        isInt(v)
          ? { tone: 'good', title: `${q.label}: bilangan bulat`, detail: 'Benda dihitung utuh, dan hasilnya memang bilangan bulat.' }
          : { tone: 'bad', title: `${q.label}: bukan bilangan bulat`, detail: `Tidak ada "${val}": ${q.unit} dihitung utuh (bilangan cacah).` },
      );
      break;
    case 'age':
      out.push(
        s >= 0
          ? { tone: 'good', title: `${q.label}: tidak negatif`, detail: `${val} masuk akal sebagai umur.` }
          : { tone: 'bad', title: `${q.label}: negatif`, detail: `Umur ${val} tidak mungkin: orangnya belum lahir.` },
      );
      if (!isInt(v)) out.push({ tone: 'warn', title: `${q.label}: pecahan`, detail: 'Umur dalam teka-teki biasanya bilangan bulat tahun.' });
      break;
    case 'number':
      out.push(
        isInt(v)
          ? { tone: 'good', title: `${q.label}: bilangan bulat`, detail: `${val} adalah bilangan bulat, sesuai permintaan soal (boleh negatif).` }
          : { tone: 'bad', title: `${q.label}: bukan bilangan bulat`, detail: `Soal meminta dua bilangan bulat, tetapi hasilnya ${val}.` },
      );
      break;
  }
  return out;
}

export function contextCheck(model: ScenarioModel, vars: VarChoice, analysis: SystemAnalysis): ContextReport {
  if (analysis.type !== 'unique' || !analysis.solution) {
    const items: ContextItem[] =
      analysis.type === 'infinite'
        ? [
            {
              tone: 'bad',
              title: 'Garis berimpit: informasi tidak cukup',
              detail: 'Kedua cerita sebenarnya memberi informasi yang sama (yang satu kelipatan yang lain), sehingga ada tak berhingga pasangan jawaban. Ubah salah satu cerita.',
            },
          ]
        : analysis.type === 'none'
          ? [
              {
                tone: 'bad',
                title: 'Garis sejajar: cerita saling bertentangan',
                detail: 'Tidak ada pasangan nilai yang memenuhi kedua cerita sekaligus. Periksa kembali angka-angkanya.',
              },
            ]
          : [{ tone: 'bad', title: 'Model tidak lengkap', detail: 'Salah satu persamaan tidak memuat variabel.' }];
    return { verdict: 'tidak-tentu', items, values: null };
  }
  const values = unknownValues(model, vars, analysis);
  if (!values) return { verdict: 'tidak-tentu', items: [], values: null };
  const [u1, u2] = values;
  const items: ContextItem[] = [...quantityChecks(model.unknowns[0], u1), ...quantityChecks(model.unknowns[1], u2)];
  model.statements.forEach((s) => {
    const v = s.verify(u1, u2);
    items.push({
      tone: v.ok ? 'good' : 'bad',
      title: `Cocok dengan ${s.title.toLowerCase()}`,
      detail: v.ok ? 'Substitusi ke cerita asli menghasilkan angka yang sama.' : 'Hasil tidak menghasilkan angka di cerita.',
      tex: v.tex,
    });
  });
  if (model.extraChecks) items.push(...model.extraChecks(u1, u2));
  const verdict: Verdict = items.some((i) => i.tone === 'bad')
    ? 'tidak-masuk-akal'
    : items.some((i) => i.tone === 'warn')
      ? 'kurang-realistis'
      : 'masuk-akal';
  return { verdict, items, values };
}

export const VERDICT_LABEL: Record<Verdict, string> = {
  'masuk-akal': 'Masuk akal',
  'kurang-realistis': 'Kurang realistis',
  'tidak-masuk-akal': 'Tidak masuk akal',
  'tidak-tentu': 'Tidak dapat ditentukan',
};

/* --------------------------------------------------------- random cases */

export type Rng = () => number;
const pick = <T>(rng: Rng, xs: readonly T[]): T => xs[Math.floor(rng() * xs.length) % xs.length];
const randInt = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));

function randomKoperasi(rng: Rng): KoperasiParams {
  for (;;) {
    const x = randInt(rng, 4, 16) * 500; // 2.000 – 8.000
    const y = randInt(rng, 1, 6) * 500; // 500 – 3.000
    const b1 = randInt(rng, 1, 5), p1 = randInt(rng, 1, 5);
    const b2 = randInt(rng, 1, 5), p2 = randInt(rng, 1, 5);
    if (b1 * p2 - b2 * p1 === 0 || x === y) continue;
    return { s1: { buku: b1, pensil: p1, total: b1 * x + p1 * y }, s2: { buku: b2, pensil: p2, total: b2 * x + p2 * y } };
  }
}

function randomParkir(rng: Rng): ParkirParams {
  const mobil = randInt(rng, 3, 14), motor = randInt(rng, 4, 20);
  return { kendaraan: mobil + motor, roda: RODA_MOBIL * mobil + RODA_MOTOR * motor };
}

function randomTiket(rng: Rng): TiketParams {
  const hd = pick(rng, [20000, 25000, 30000, 35000, 40000, 50000]);
  const ha = pick(rng, [10000, 12000, 15000, 20000].filter((v) => v < hd));
  const d = randInt(rng, 4, 18), a = randInt(rng, 4, 18);
  return { hargaDewasa: hd, hargaAnak: ha, pengunjung: d + a, pendapatan: hd * d + ha * a };
}

/** A relation that holds for the integer pair (A, B), or null if none of this kind exists. */
function relationFor(kind: RelationKind, A: number, B: number, rng: Rng): Relation | null {
  switch (kind) {
    case 'jumlah':
      return { kind, k: 1, n: 0, s: A + B };
    case 'selisih':
      return { kind, k: 1, n: 0, s: A - B };
    case 'kelipatan': {
      if (B <= 0) return null;
      const k = Math.max(2, Math.floor(A / B));
      return { kind, k, n: 0, s: A - k * B };
    }
    case 'lalu': {
      const opts: Relation[] = [];
      for (let n = 1; n < B; n++) {
        const a = A - n, b = B - n;
        if (b > 0 && a % b === 0 && a / b >= 2 && a / b <= 9) opts.push({ kind, k: a / b, n, s: 0 });
      }
      return opts.length ? pick(rng, opts) : null;
    }
    case 'akan': {
      const opts: Relation[] = [];
      for (let n = 1; n <= 30; n++) {
        const a = A + n, b = B + n;
        if (a % b === 0 && a / b >= 2) opts.push({ kind, k: a / b, n, s: 0 });
      }
      return opts.length ? pick(rng, opts) : null;
    }
    case 'kombinasi': {
      const k = randInt(rng, 2, 5), n = randInt(rng, 2, 5);
      return { kind, k, n, s: k * A + n * B };
    }
  }
}

function randomTeka(rng: Rng, mode: TekaMode): TekaParams {
  for (let guard = 0; guard < 500; guard++) {
    const B = mode === 'umur' ? randInt(rng, 4, 16) : randInt(rng, 2, 40);
    const A = mode === 'umur' ? B + randInt(rng, 20, 34) : B + randInt(rng, 3, 40);
    const kinds = RELATION_KINDS[mode];
    const k1 = pick(rng, kinds);
    const k2 = pick(rng, kinds.filter((k) => k !== k1));
    const r1 = relationFor(k1, A, B, rng);
    const r2 = relationFor(k2, A, B, rng);
    if (!r1 || !r2) continue;
    const [a1, b1] = relationEq(r1), [a2, b2] = relationEq(r2);
    if (a1 * b2 - a2 * b1 === 0) continue;
    return { mode, r1, r2 };
  }
  return DEFAULT_PARAMS.teka;
}

export function randomParams<K extends ScenarioId>(id: K, rng: Rng = Math.random, mode: TekaMode = 'umur'): ScenarioParams[K] {
  const out: { [P in ScenarioId]: () => ScenarioParams[P] } = {
    koperasi: () => randomKoperasi(rng),
    parkir: () => randomParkir(rng),
    tiket: () => randomTiket(rng),
    teka: () => randomTeka(rng, mode),
  };
  return out[id]();
}

/** Ready-made cases whose answers do NOT make sense in context. */
export function absurdParams<K extends ScenarioId>(id: K, mode: TekaMode = 'umur'): ScenarioParams[K] {
  const out: { [P in ScenarioId]: ScenarioParams[P] } = {
    // x = 5.000, y = −3.000
    koperasi: { s1: { buku: 2, pensil: 1, total: 7000 }, s2: { buku: 1, pensil: 1, total: 2000 } },
    // 15 mobil, −5 motor
    parkir: { kendaraan: 10, roda: 50 },
    // 10,5 dewasa, 9,5 anak
    tiket: { hargaDewasa: 25000, hargaAnak: 15000, pengunjung: 20, pendapatan: 405000 },
    // Ayah 25, Budi −5  /  bilangan: 12,5 dan 4,5 is fine, so use a negative-age style pair too
    teka:
      mode === 'umur'
        ? { mode, r1: { kind: 'jumlah', k: 1, n: 0, s: 20 }, r2: { kind: 'selisih', k: 1, n: 0, s: 30 } }
        : { mode, r1: { kind: 'jumlah', k: 1, n: 0, s: 17 }, r2: { kind: 'selisih', k: 1, n: 0, s: 8 } },
  };
  return out[id];
}

/** Plain-text clue card for the canvas illustration: "Ayah + Budi = 50", "A − 5 = 4 × (B − 5)". */
export function relationCardText(r: Relation, mode: TekaMode): string {
  const A = mode === 'umur' ? 'Ayah' : 'A';
  const B = mode === 'umur' ? 'Budi' : 'B';
  const f = (v: number) => formatNum(v, 2).replace('-', '−');
  switch (r.kind) {
    case 'jumlah':
      return `${A} + ${B} = ${f(r.s)}`;
    case 'selisih':
      return `${A} − ${B} = ${f(r.s)}`;
    case 'kelipatan':
      return `${A} = ${f(r.k)} × ${B}${r.s > 0 ? ` + ${f(r.s)}` : r.s < 0 ? ` − ${f(-r.s)}` : ''}`;
    case 'lalu':
      return `${A} − ${f(r.n)} = ${f(r.k)} × (${B} − ${f(r.n)})`;
    case 'akan':
      return `${A} + ${f(r.n)} = ${f(r.k)} × (${B} + ${f(r.n)})`;
    case 'kombinasi':
      return `${f(r.k)}${A} ${r.n < 0 ? '−' : '+'} ${f(Math.abs(r.n))}${B} = ${f(r.s)}`;
  }
}
