/* ============================================================================
 * Modul 4 — Rak Kelompok & Podium Urutkan Bangun Ruang (pure logic).
 *
 * 4A Rak Kelompok: everyday things (stickers) and small model solids are
 * sorted into shelf bins by one of three rules (bentuk, jenis sisi, sifat).
 * 4B Podium Urutkan: 3–5 solids of one kind in different sizes are ordered
 * from terkecil to terbesar (or back) and checked with height lines.
 * ========================================================================== */

import { BASIC_SOLIDS, SOLID, THINGS, isLimas, type SolidId, type StickerId } from './solids';

/* ------------------------------------------------------------------- 4A */

export type Rule = 'bentuk' | 'sisi' | 'sifat';
export const RULES: Rule[] = ['bentuk', 'sisi', 'sifat'];

export const RULE_INFO: Record<Rule, { label: string; long: string; explain: string }> = {
  bentuk: {
    label: 'Bentuknya',
    long: 'Berdasarkan Bentuknya',
    explain: 'Benda yang bentuknya sama masuk ke rak yang sama: kubus, balok, tabung, kerucut, bola, atau limas.',
  },
  sisi: {
    label: 'Jenis Sisinya',
    long: 'Berdasarkan Jenis Sisinya',
    explain: 'Lihat sisinya. Kalau semua sisinya datar, masuk rak "Hanya Sisi Datar". Kalau ada sisi yang melengkung, masuk rak "Memiliki Sisi Lengkung".',
  },
  sifat: {
    label: 'Sifatnya',
    long: 'Berdasarkan Sifatnya',
    explain: 'Bayangkan benda didorong pelan di meja. Benda dengan sisi lengkung bisa menggelinding. Benda yang semua sisinya datar hanya bergeser.',
  },
};

export interface Bin {
  id: string;
  label: string;
  /** short second line on the shelf label */
  sub: string;
  color: string;
}

export const BINS: Record<Rule, Bin[]> = {
  bentuk: [
    ...BASIC_SOLIDS.map((s) => ({ id: s as string, label: SOLID[s].name, sub: '', color: SOLID[s].color })),
    { id: 'limas', label: 'Limas', sub: '', color: '#a78bfa' },
  ],
  sisi: [
    { id: 'datar', label: 'Hanya Sisi Datar', sub: 'semua sisinya rata', color: '#60a5fa' },
    { id: 'lengkung', label: 'Memiliki Sisi Lengkung', sub: 'ada sisi yang melengkung', color: '#fb923c' },
  ],
  sifat: [
    { id: 'gelinding', label: 'Bisa Menggelinding', sub: 'didorong, ia berguling', color: '#f472b6' },
    { id: 'diam', label: 'Tidak Menggelinding', sub: 'didorong, ia bergeser', color: '#4ade80' },
  ],
};

/** The bin an object of shape `solid` belongs to under `rule`. */
export function binOf(rule: Rule, solid: SolidId): string {
  const s = SOLID[solid];
  if (rule === 'bentuk') return isLimas(solid) ? 'limas' : solid;
  if (rule === 'sisi') return s.sisiLengkung > 0 ? 'lengkung' : 'datar';
  return s.canRoll ? 'gelinding' : 'diam';
}

export const fits = (rule: Rule, bin: string, solid: SolidId) => binOf(rule, solid) === bin;

export function binInfo(rule: Rule, bin: string): Bin {
  return BINS[rule].find((b) => b.id === bin) ?? BINS[rule][0];
}

/** An object on the table: an everyday sticker or a small model solid. */
export interface SortItem {
  uid: string;
  solid: SolidId;
  thing?: StickerId;
}

export function itemName(it: SortItem): string {
  if (it.thing && it.thing in THINGS) return THINGS[it.thing as keyof typeof THINGS].name;
  return `Model ${SOLID[it.solid].name}`;
}

function sidesPhrase(solid: SolidId): string {
  const s = SOLID[solid];
  if (s.sisiDatar && s.sisiLengkung) return `punya sisi datar dan sisi lengkung`;
  if (s.sisiLengkung) return `hanya punya sisi lengkung`;
  return `semua sisinya datar`;
}

/** What makes each shape bin recognisable (for the Bentuknya hints). */
const LOOK: Record<string, string> = {
  kubus: 'semua sisinya persegi yang sama besar',
  balok: 'sisinya persegi panjang',
  tabung: 'punya dua alas lingkaran dan sisi lengkung',
  kerucut: 'punya satu alas lingkaran, sisi lengkung, dan titik puncak',
  bola: 'hanya punya satu sisi lengkung',
  limas: 'punya titik puncak dan sisi-sisi segitiga',
};
const lookOf = (solid: SolidId) => LOOK[isLimas(solid) ? 'limas' : solid];

/** Gentle hint when an object does not belong in the bin it was offered to. */
export function hintFor(rule: Rule, it: SortItem, bin: string): string {
  const name = itemName(it);
  if (rule === 'bentuk') return `Coba lihat sisinya… ${name} ${lookOf(it.solid)}. ${binInfo(rule, bin).label} ${LOOK[bin]}.`;
  if (rule === 'sisi') return `Coba lihat sisinya… apakah ${name} punya bagian yang melengkung?`;
  return `Coba bayangkan ${name} didorong pelan… apakah ia berguling atau hanya bergeser?`;
}

/** Sentence when an object lands in its bin. */
export function placedSentence(rule: Rule, it: SortItem, bin: string): string {
  const name = itemName(it);
  if (rule === 'bentuk') return `${name} berbentuk ${SOLID[it.solid].name.toLowerCase()}.`;
  if (rule === 'sisi') return bin === 'datar' ? `${name}: semua sisinya datar.` : `${name} ${sidesPhrase(it.solid)}.`;
  return bin === 'gelinding' ? `${name} bisa menggelinding karena punya sisi lengkung.` : `${name} tidak menggelinding, semua sisinya datar.`;
}

/** Sets of objects on the table (8–12 each), every shape at least twice. */
export const SETS: SortItem[][] = [
  [
    { uid: 'a1', solid: 'kubus', thing: 'dadu' },
    { uid: 'a2', solid: 'balok', thing: 'kotak_susu' },
    { uid: 'a3', solid: 'tabung', thing: 'kaleng' },
    { uid: 'a4', solid: 'kerucut', thing: 'topi_ultah' },
    { uid: 'a5', solid: 'bola', thing: 'bola_sepak' },
    { uid: 'a6', solid: 'limas_segiempat', thing: 'piramida' },
    { uid: 'a7', solid: 'balok', thing: 'buku' },
    { uid: 'a8', solid: 'bola', thing: 'jeruk' },
    { uid: 'a9', solid: 'kubus' },
    { uid: 'a10', solid: 'tabung' },
    { uid: 'a11', solid: 'kerucut' },
    { uid: 'a12', solid: 'limas_segiempat' },
  ],
  [
    { uid: 'b1', solid: 'kubus', thing: 'rubik' },
    { uid: 'b2', solid: 'balok', thing: 'penghapus' },
    { uid: 'b3', solid: 'tabung', thing: 'baterai' },
    { uid: 'b4', solid: 'kerucut', thing: 'kerucut_jalan' },
    { uid: 'b5', solid: 'bola', thing: 'kelereng' },
    { uid: 'b6', solid: 'limas_segiempat', thing: 'tenda' },
    { uid: 'b7', solid: 'limas_segitiga', thing: 'dadu_limas' },
    { uid: 'b8', solid: 'tabung', thing: 'kaleng' },
    { uid: 'b9', solid: 'balok' },
    { uid: 'b10', solid: 'kerucut' },
    { uid: 'b11', solid: 'bola' },
    { uid: 'b12', solid: 'limas_segienam' },
  ],
  [
    { uid: 'c1', solid: 'balok', thing: 'buku' },
    { uid: 'c2', solid: 'kerucut', thing: 'contong_es' },
    { uid: 'c3', solid: 'bola', thing: 'bola_sepak' },
    { uid: 'c4', solid: 'kubus', thing: 'rubik' },
    { uid: 'c5', solid: 'tabung', thing: 'baterai' },
    { uid: 'c6', solid: 'limas_segienam', thing: 'atap_gazebo' },
    { uid: 'c7', solid: 'kerucut', thing: 'topi_ultah' },
    { uid: 'c8', solid: 'bola', thing: 'kelereng' },
    { uid: 'c9', solid: 'kubus' },
    { uid: 'c10', solid: 'limas_segilima' },
    { uid: 'c11', solid: 'balok', thing: 'kotak_susu' },
  ],
];

/** Count of objects per bin. */
export function binCounts(rule: Rule, placed: Record<string, string | null | undefined>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const b of BINS[rule]) out[b.id] = 0;
  for (const v of Object.values(placed)) if (v && v in out) out[v]++;
  return out;
}

/* ------------------------------------------------------------------- 4B */

export type Dir = 'naik' | 'turun';
export const DIR_LABEL: Record<Dir, string> = { naik: 'Terkecil → Terbesar', turun: 'Terbesar → Terkecil' };

/** Kinds that can stand on the podium: a model solid or an everyday thing. */
export type PodiumKind = SolidId | 'kaleng' | 'kotak_susu';
export const PODIUM_KINDS: PodiumKind[] = ['kubus', 'balok', 'tabung', 'kerucut', 'bola', 'limas_segitiga', 'limas_segiempat', 'limas_segienam', 'kaleng', 'kotak_susu'];
export const podiumName = (k: PodiumKind) => (k === 'kaleng' ? 'Kaleng' : k === 'kotak_susu' ? 'Kotak Susu' : SOLID[k].name);
export const isThingKind = (k: PodiumKind): k is 'kaleng' | 'kotak_susu' => k === 'kaleng' || k === 'kotak_susu';

/** Small deterministic PRNG (mulberry32). */
export function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SIZE_MIN = 0.55;
export const SIZE_MAX = 1.35;
export const SIZE_GAP = 0.16;

/** `n` clearly different sizes in random (shuffled) order. */
export function randomSizes(n: number, seed: number): number[] {
  const r = prng(seed * 7919 + n);
  const span = SIZE_MAX - SIZE_MIN - SIZE_GAP * (n - 1);
  // n sorted random offsets in [0, span], then add the gaps
  const offs = Array.from({ length: n }, () => r() * span).sort((a, b) => a - b);
  const sizes = offs.map((o, i) => +(SIZE_MIN + o + i * SIZE_GAP).toFixed(3));
  // shuffle so the table row is mixed up (never already in order)
  for (let k = 0; k < 8; k++) {
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [sizes[i], sizes[j]] = [sizes[j], sizes[i]];
    }
    if (!isSorted(sizes, 'naik') && !isSorted(sizes, 'turun')) break;
  }
  return sizes;
}

export function isSorted(vals: number[], dir: Dir): boolean {
  for (let i = 1; i < vals.length; i++) {
    if (dir === 'naik' ? vals[i] <= vals[i - 1] : vals[i] >= vals[i - 1]) return false;
  }
  return true;
}

/** First pair of neighbouring slots (i, i+1), both filled, that is out of order; null when none. */
export function firstBreak(slotVals: Array<number | null>, dir: Dir): number | null {
  for (let i = 0; i + 1 < slotVals.length; i++) {
    const a = slotVals[i];
    const b = slotVals[i + 1];
    if (a == null || b == null) continue;
    if (dir === 'naik' ? b <= a : b >= a) return i;
  }
  return null;
}

/** Gentle note about the podium order (no score, no "salah"). */
export function podiumNote(slotVals: Array<number | null>, dir: Dir, lines: boolean): string {
  const filled = slotVals.filter((v) => v != null).length;
  const n = slotVals.length;
  if (filled === 0) return `Ketuk satu bangun, lalu ketuk tempat nomor 1. Atau seret langsung ke podium. Urutkan dari ${dir === 'naik' ? 'yang terkecil' : 'yang terbesar'}.`;
  const br = firstBreak(slotVals, dir);
  if (br != null) {
    const a = slotVals[br]!;
    const b = slotVals[br + 1]!;
    const higher = a > b ? br + 1 : br + 2;
    const look = lines ? 'Lihat garisnya' : 'Nyalakan Garis Ukur Tinggi dan lihat';
    return `${look}: yang di tempat ${higher} lebih tinggi dari tetangganya… Apakah sudah sesuai arah ${dir === 'naik' ? 'kecil ke besar' : 'besar ke kecil'}?`;
  }
  if (filled < n) return `Sejauh ini urutannya rapi. Masih ada ${n - filled} bangun di meja.`;
  return dir === 'naik'
    ? 'Urutannya dari terkecil ke terbesar. Garis-garisnya naik seperti anak tangga!'
    : 'Urutannya dari terbesar ke terkecil. Garis-garisnya turun seperti anak tangga!';
}
