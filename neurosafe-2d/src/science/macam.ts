/* ============================================================================
 * Modul 2 — Macam & Contoh: pure logic.
 *  - EXAMPLES: real-world example objects (sprite sheets m2-harian /
 *    m2-terlarang) linked to the substance catalog.
 *  - sortFeedback: explanatory feedback for the "Sortir Contoh" sandbox (no
 *    score — every drop gets a reason).
 *  - gauge & waveform: "aktivitas saraf pusat" needle value and the live
 *    "grafik aktivitas saraf" per nervous effect.
 *  - comparison table rows for CSV export.
 * ========================================================================== */

import { CATEGORY, EFFECT, SUBSTANCE_BY_ID, hasEffect, type Category, type NervousEffect, type Substance } from './substances';

export const CATEGORY_ORDER: Category[] = ['narkotika', 'psikotropika', 'lainnya'];

export interface Example {
  id: string;
  /** sprite sheet set */
  set: 'm2-harian' | 'm2-terlarang';
  label: string;
  substance: string;
  /** true = shown as a hospital/medical object (morfin ampul, diazepam resep) */
  medical?: boolean;
}

export const EXAMPLES: Example[] = [
  // zat psiko-aktif lainnya — produk sehari-hari
  { id: 'kopi', set: 'm2-harian', label: 'Kopi', substance: 'kafein' },
  { id: 'teh', set: 'm2-harian', label: 'Teh', substance: 'kafein' },
  { id: 'cokelat', set: 'm2-harian', label: 'Cokelat', substance: 'kafein' },
  { id: 'energi', set: 'm2-harian', label: 'Minuman berenergi', substance: 'kafein' },
  { id: 'rokok', set: 'm2-harian', label: 'Rokok tembakau', substance: 'nikotin' },
  { id: 'vape', set: 'm2-harian', label: 'Rokok elektrik (vape)', substance: 'nikotin' },
  { id: 'tembakau', set: 'm2-harian', label: 'Daun tembakau', substance: 'nikotin' },
  { id: 'alkohol', set: 'm2-harian', label: 'Minuman beralkohol', substance: 'alkohol' },
  { id: 'lem', set: 'm2-harian', label: 'Lem', substance: 'inhalansia' },
  { id: 'tiner', set: 'm2-harian', label: 'Tiner', substance: 'inhalansia' },
  { id: 'bensin', set: 'm2-harian', label: 'Bensin', substance: 'inhalansia' },
  { id: 'catsemprot', set: 'm2-harian', label: 'Cat semprot', substance: 'inhalansia' },
  // narkotika
  { id: 'opium', set: 'm2-terlarang', label: 'Buah opium (Papaver)', substance: 'opium' },
  { id: 'morfin', set: 'm2-terlarang', label: 'Morfin — ampul medis', substance: 'opium', medical: true },
  { id: 'heroin', set: 'm2-terlarang', label: 'Heroin (barang bukti)', substance: 'opium' },
  { id: 'ganja', set: 'm2-terlarang', label: 'Daun ganja (spesimen)', substance: 'ganja' },
  { id: 'koka', set: 'm2-terlarang', label: 'Daun koka (spesimen)', substance: 'kokain' },
  { id: 'kokain', set: 'm2-terlarang', label: 'Kokain (barang bukti)', substance: 'kokain' },
  // psikotropika
  { id: 'ekstasi', set: 'm2-terlarang', label: 'Pil ekstasi (barang bukti)', substance: 'ekstasi' },
  { id: 'sabu', set: 'm2-terlarang', label: 'Kristal sabu (barang bukti)', substance: 'metamfetamin' },
  { id: 'amfetamin', set: 'm2-terlarang', label: 'Tablet amfetamin (barang bukti)', substance: 'amfetamin' },
  { id: 'diazepam', set: 'm2-terlarang', label: 'Diazepam — tablet resep', substance: 'diazepam', medical: true },
  { id: 'lsd', set: 'm2-terlarang', label: 'Kertas LSD (barang bukti)', substance: 'lsd' },
  { id: 'jamur', set: 'm2-terlarang', label: 'Jamur psilosibin (spesimen)', substance: 'psilosibin' },
];

export const EXAMPLE_BY_ID: Record<string, Example> = Object.fromEntries(EXAMPLES.map((e) => [e.id, e]));

export const examplesOf = (substanceId: string) => EXAMPLES.filter((e) => e.substance === substanceId);

export const substanceOf = (exampleId: string): Substance => {
  const ex = EXAMPLE_BY_ID[exampleId];
  if (!ex) throw new Error(`unknown example ${exampleId}`);
  return SUBSTANCE_BY_ID[ex.substance];
};

/** Was this psikotropika moved into Narkotika Golongan I by UU 35/2009 (marked "*")? */
export const movedToNarkotika = (s: Substance) => s.category === 'psikotropika' && !!s.golongan?.includes('*');

/** Does the example (through its substance) act as `e`? `null` matches everything. */
export const exampleHasEffect = (exampleId: string, e: NervousEffect | null) => e === null || hasEffect(substanceOf(exampleId), e);

/* ---------------------------------------------------------------- sorting --- */

export type FeedbackTone = 'tepat' | 'catatan' | 'belum';

export interface SortFeedback {
  example: string;
  bin: Category;
  /** the bin the example belongs to (textbook grouping) */
  target: Category;
  /** item is accepted into `bin` */
  accepted: boolean;
  tone: FeedbackTone;
  title: string;
  /** why the example belongs in `target` */
  why: string;
  /** extra note about the choice that was made (misconception / legal nuance) */
  note?: string;
}

/** Why a substance sits in its group (one sentence, Indonesian). */
export function categoryReason(s: Substance): string {
  switch (s.category) {
    case 'narkotika':
      return `${s.name} termasuk Narkotika${s.golongan ? ` (${s.golongan})` : ''}: asalnya ${s.origin.toLowerCase()}, dapat menurunkan/mengubah kesadaran dan menghilangkan rasa nyeri, serta diatur UU No. 35 Tahun 2009.`;
    case 'psikotropika':
      return `${s.name} termasuk Psikotropika${s.golongan ? ` ${s.golongan.replace('*', '')}` : ''}: zat ${s.origin.toLowerCase()} bukan narkotika yang bekerja pada susunan saraf pusat dan mengubah aktivitas mental serta perilaku (UU No. 5 Tahun 1997).`;
    default:
      return `${s.name} termasuk Zat Psiko-Aktif Lainnya: ada di produk sehari-hari (${s.sources.join(', ').toLowerCase()}), tidak diatur sebagai narkotika/psikotropika, tetapi tetap dapat menimbulkan ketergantungan.`;
  }
}

/** Explanatory feedback for dropping `exampleId` into `bin`. Never a score. */
export function sortFeedback(exampleId: string, bin: Category): SortFeedback {
  const ex = EXAMPLE_BY_ID[exampleId];
  if (!ex) throw new Error(`unknown example ${exampleId}`);
  const s = SUBSTANCE_BY_ID[ex.substance];
  const target = s.category;
  const contains = ex.substance === ex.id ? ex.label : `${ex.label} (${s.name})`;
  const why = categoryReason(s);
  const base = { example: exampleId, bin, target, why };

  if (bin === target) {
    return {
      ...base,
      accepted: true,
      tone: 'tepat',
      title: `${contains} → ${CATEGORY[target].label}`,
      note: s.medical && ex.medical ? `Catatan medis: pemanfaatan terbatas di bawah pengawasan ketat dokter — ${s.medical}` : undefined,
    };
  }

  let note: string;
  let tone: FeedbackTone = 'belum';
  if (target === 'psikotropika' && bin === 'narkotika' && movedToNarkotika(s)) {
    tone = 'catatan';
    note = `Pilihanmu punya dasar hukum: sejak UU No. 35 Tahun 2009, ${s.name.split(' ')[0]} dipindahkan menjadi Narkotika Golongan I. Namun buku IPA SMP masih mengelompokkannya sebagai Psikotropika ${s.golongan?.replace('*', '')}.`;
  } else if (target === 'lainnya') {
    note = `Benar bahwa ${s.name.toLowerCase()} bersifat adiktif, tetapi zat ini tidak diatur dalam UU Narkotika maupun UU Psikotropika — ia mudah dijumpai di produk harian, jadi termasuk Zat Psiko-Aktif Lainnya.`;
  } else if (bin === 'lainnya') {
    note = `${ex.label} bukan produk sehari-hari yang dijual bebas: peredarannya diatur ketat oleh undang-undang (${s.legal.replace(/\*.*$/, '').trim()}).`;
  } else if (target === 'narkotika') {
    note = `Psikotropika adalah zat bukan narkotika. ${s.name.split(' ')[0]} berasal dari ${s.origin.toLowerCase()} dan diatur sebagai Narkotika.`;
  } else {
    note = `${s.name} bukan berasal dari tanaman opium, koka, atau ganja; ia zat ${s.origin.toLowerCase()} yang diatur sebagai Psikotropika${s.golongan ? ` ${s.golongan.replace('*', '')}` : ''}.`;
  }
  return { ...base, accepted: false, tone, title: `${ex.label} lebih tepat di ${CATEGORY[target].label}`, note };
}

/** Progress of the explore-and-sort sandbox (count, not a score). */
export function sortProgress(sorted: Record<string, Category>) {
  const done = EXAMPLES.filter((e) => sorted[e.id] === SUBSTANCE_BY_ID[e.substance].category).length;
  const perBin = Object.fromEntries(CATEGORY_ORDER.map((c) => [c, EXAMPLES.filter((e) => sorted[e.id] === c).map((e) => e.id)])) as Record<Category, string[]>;
  return { done, total: EXAMPLES.length, perBin };
}

/* ---------------------------------------------------- gauge & waveform --- */

/** Resting needle value 0 (lambat) … 1 (cepat) for an effect; null = normal. */
export function gaugeTarget(effect: NervousEffect | null): number {
  return effect ? EFFECT[effect].gauge : 0.5;
}

/**
 * Needle value at time t (s). Halusinogen wobbles irregularly around the
 * middle (perception is chaotic, not simply faster/slower); stimulan jitters
 * high, depresan sags slowly low. Always clamped to [0, 1].
 */
export function gaugeValue(effect: NervousEffect | null, t: number): number {
  const v0 = gaugeTarget(effect);
  let d = 0;
  if (effect === 'halusinogen') d = 0.3 * Math.sin(2.1 * t) * Math.sin(0.73 * t + 1) + 0.12 * Math.sin(5.3 * t + 0.4);
  else if (effect === 'stimulan') d = 0.025 * Math.sin(17 * t) + 0.015 * Math.sin(29 * t);
  else if (effect === 'depresan') d = 0.02 * Math.sin(0.9 * t);
  else d = 0.015 * Math.sin(2.4 * t);
  return Math.min(1, Math.max(0, v0 + d));
}

/** Needle angle in degrees (0 = straight up) for a value in [0, 1]. */
export const gaugeAngle = (v: number, sweep = 170) => (Math.min(1, Math.max(0, v)) - 0.5) * sweep;

export const ACTIVITY: Record<'normal' | NervousEffect, { label: string; rate: string; desc: string }> = {
  normal: { label: 'Normal', rate: '≈ 1 Hz', desc: 'Impuls saraf teratur dan seimbang.' },
  stimulan: { label: 'Cepat', rate: '≈ 4,5 Hz', desc: 'Impuls rapat dan tajam: saraf "dipaksa" bekerja lebih cepat.' },
  depresan: { label: 'Lambat', rate: '≈ 0,45 Hz', desc: 'Impuls jarang dan lemah: kerja saraf pusat diperlambat.' },
  halusinogen: { label: 'Tidak teratur', rate: 'acak', desc: 'Impuls kacau tanpa pola: sinyal indra tercampur.' },
};

const frac = (x: number) => x - Math.floor(x);
/** smooth deterministic noise in [-1, 1] */
function noise(x: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const h = (n: number) => frac(Math.sin(n * 127.1 + 311.7) * 43758.5453) * 2 - 1;
  const u = f * f * (3 - 2 * f);
  return h(i) * (1 - u) + h(i + 1) * u;
}

/** Nerve-activity signal at time x (s), roughly in [-1, 1]. */
export function waveSample(effect: NervousEffect | null, x: number): number {
  switch (effect) {
    case 'stimulan': {
      const p = frac(x * 4.5);
      const spike = Math.exp(-(((p - 0.2) / 0.035) ** 2)) - 0.3 * Math.exp(-(((p - 0.34) / 0.05) ** 2));
      return 0.92 * spike + 0.06 * Math.sin(2 * Math.PI * 13 * x);
    }
    case 'depresan':
      return 0.2 * Math.sin(2 * Math.PI * 0.45 * x) + 0.035 * Math.sin(2 * Math.PI * 1.1 * x);
    case 'halusinogen': {
      const env = 0.55 + 0.45 * noise(x * 0.9 + 7);
      const v = 0.42 * Math.sin(2 * Math.PI * 0.9 * x + 2 * noise(x * 0.5)) + 0.28 * Math.sin(2 * Math.PI * 2.37 * x + 1.3) + 0.25 * noise(x * 6.3) + 0.2 * Math.sin(2 * Math.PI * 5.11 * x) * noise(x * 0.4 + 3);
      return Math.max(-1, Math.min(1, v * env * 1.25));
    }
    default: {
      const p = frac(x * 1.0);
      return 0.5 * Math.exp(-(((p - 0.3) / 0.07) ** 2)) - 0.12 * Math.exp(-(((p - 0.5) / 0.1) ** 2)) + 0.03 * Math.sin(2 * Math.PI * 3 * x);
    }
  }
}

/** `n` samples of the last `window` seconds ending at t (oldest first). */
export function waveform(effect: NervousEffect | null, t: number, n = 160, window = 4): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(waveSample(effect, t - window + (window * i) / (n - 1)));
  return out;
}

/** Indices of local maxima above `thr` (used to compare rhythms). */
export function peaks(ys: number[], thr = 0.15): number[] {
  const out: number[] = [];
  for (let i = 1; i < ys.length - 1; i++) if (ys[i] > thr && ys[i] >= ys[i - 1] && ys[i] > ys[i + 1]) out.push(i);
  return out;
}

/* ------------------------------------------------------ comparison table --- */

export interface TableRow {
  id: string;
  note: string;
}

export const TABLE_HEADER = ['Zat', 'Kelompok', 'Golongan', 'Efek pada saraf', 'Contoh di sekitar', 'Asal', 'Status hukum', 'Pemanfaatan medis', 'Catatan siswa'];

export function tableCsvRow(r: TableRow): string[] {
  const s = SUBSTANCE_BY_ID[r.id];
  if (!s) return [r.id, '', '', '', '', '', '', '', r.note];
  return [
    s.name,
    CATEGORY[s.category].label,
    s.golongan ?? '—',
    [s.effect, ...(s.also ?? [])].map((e) => EFFECT[e].label).join(' + '),
    [...new Set([...examplesOf(s.id).map((e) => e.label), ...s.sources])].join(', '),
    s.origin,
    s.legal,
    s.medical ? `Terbatas, di bawah pengawasan ketat dokter: ${s.medical}` : '—',
    r.note,
  ];
}

/** Add a substance row once (keeps order of adding). */
export const addRow = (rows: TableRow[], id: string): TableRow[] => (rows.some((r) => r.id === id) ? rows : [...rows, { id, note: '' }]);

/* ------------------------------------------------------------- text wrap --- */

/** Greedy word wrap by character count (SVG text has no auto wrap). */
export function wrapText(text: string, maxChars: number, maxLines = Infinity): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if (cur && (cur + ' ' + w).length > maxChars) {
      lines.push(cur);
      cur = w;
    } else cur = cur ? cur + ' ' + w : w;
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const cut = lines.slice(0, maxLines);
    cut[maxLines - 1] = cut[maxLines - 1].replace(/[\s,.;:]*$/, '') + '…';
    return cut;
  }
  return lines;
}
