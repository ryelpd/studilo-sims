import { DIGIT, WORD_PIECES, clamp, decompose, numberToIndonesianWords, valueOfPieces, type PlaceId } from './bilangan';

/* ============================================================================
 * Modul 2 — Studio Baca, Tulis & Kartu Tumpuk: pure helpers.
 * The name of a number split into place-coloured pieces (belasan too: in
 * "dua belas" the "dua" is the satuan and "belas" is the ten), the word
 * pieces for a number, the "406" mistake and the explanation notes.
 * ========================================================================== */

export interface NamePart {
  text: string;
  place: PlaceId;
  /** glue to the previous part without a space ("se" + "belas" → "sebelas") */
  glue?: boolean;
}

/** 73 → [tujuh puluh (puluhan), tiga (satuan)]; 12 → [dua (satuan), belas (puluhan)]; 11 → [se, belas]. */
export function nameParts(n: number): NamePart[] {
  n = clamp(n);
  if (n === 0) return [{ text: 'nol', place: 'satuan' }];
  if (n === 100) return [{ text: 'seratus', place: 'ratusan' }];
  if (n < 10) return [{ text: DIGIT[n], place: 'satuan' }];
  if (n === 10) return [{ text: 'sepuluh', place: 'puluhan' }];
  if (n === 11)
    return [
      { text: 'se', place: 'satuan' },
      { text: 'belas', place: 'puluhan', glue: true },
    ];
  if (n < 20)
    return [
      { text: DIGIT[n - 10], place: 'satuan' },
      { text: 'belas', place: 'puluhan' },
    ];
  const { puluhan, satuan } = decompose(n);
  const out: NamePart[] = [{ text: `${DIGIT[puluhan]} puluh`, place: 'puluhan' }];
  if (satuan > 0) out.push({ text: DIGIT[satuan], place: 'satuan' });
  return out;
}

/** The parts joined back: always equals numberToIndonesianWords(n). */
export function nameText(n: number): string {
  return nameParts(n).reduce((s, p, i) => s + (i > 0 && !p.glue ? ' ' : '') + p.text, '');
}

export const isBelasan = (n: number) => n >= 11 && n <= 19;

/** "sebelas = 10 + 1", "lima belas = 10 + 5" (null when not a belasan). */
export function belasanSum(n: number): string | null {
  if (!isBelasan(n)) return null;
  return `${numberToIndonesianWords(n)} = 10 + ${n - 10}`;
}

/** The word pieces that build n (Nama → Lambang presets): 58 → {p: 'lima puluh', s: 'delapan'}. */
export function piecesOf(n: number): { p: string | null; s: string | null } {
  n = clamp(n);
  if (n === 0) return { p: null, s: null };
  if (n === 100) return { p: 'seratus', s: null };
  if (n < 10) return { p: null, s: DIGIT[n] };
  if (n < 20) return { p: numberToIndonesianWords(n), s: null };
  const { puluhan, satuan } = decompose(n);
  return { p: `${DIGIT[puluhan]} puluh`, s: satuan ? DIGIT[satuan] : null };
}

/** A piece that already holds its ones (sepuluh, sebelas … sembilan belas, seratus): no satuan piece after it. */
export const pieceIsWhole = (p: string | null) => !!p && (p === 'sepuluh' || p === 'seratus' || p.includes('belas'));

/** The belasan / puluhan pieces split for the pickers. */
export const PIECE_GROUPS = {
  belasan: WORD_PIECES.puluhan.filter((p) => p === 'sepuluh' || p.includes('belas')),
  puluhan: WORD_PIECES.puluhan.filter((p) => p.endsWith(' puluh') || p === 'seratus'),
  satuan: [...WORD_PIECES.satuan],
};

export { valueOfPieces };

/**
 * The classic mistake of writing the cards side by side: 46 → "406",
 * 12 → "102". Null when there is nothing to warn about (one card only).
 */
export function sideBySide(n: number): string | null {
  n = clamp(n);
  if (n < 11 || n > 99) return null;
  const { puluhan, satuan } = decompose(n);
  if (satuan === 0) return null;
  return `${puluhan * 10}${satuan}`;
}

/** Important cases (PRD §3 Modul 2) with a short reason. */
export const KASUS_PENTING: Array<{ n: number; why: string }> = [
  { n: 11, why: 'sebelas' },
  { n: 12, why: 'belasan' },
  { n: 19, why: 'belasan' },
  { n: 20, why: 'nol di satuan' },
  { n: 40, why: 'nol di satuan' },
  { n: 58, why: 'puluhan + satuan' },
  { n: 99, why: 'terbesar 2 angka' },
  { n: 100, why: 'seratus' },
];

/** What the child should notice about n (Apa yang Terjadi?). */
export function bacaNote(n: number): string {
  n = clamp(n);
  const name = numberToIndonesianWords(n);
  const { puluhan, satuan } = decompose(n);
  if (n === 0) return 'Nol berarti belum ada benda sama sekali.';
  if (n === 100) return '100 dibaca "seratus", bukan "satu ratus". Isinya 1 ratusan, 0 puluhan, dan 0 satuan.';
  if (n < 10) return `${n} hanya punya satuan, jadi cukup satu kartu oranye.`;
  if (n === 10) return '10 dibaca "sepuluh": 1 puluhan dan 0 satuan. Angka 0 menjaga tempat satuan.';
  if (n === 11) return '11 dibaca "sebelas": 10 + 1. "Se" artinya satu, "belas" artinya sepuluh.';
  if (n < 20) return `${n} dibaca "${name}": 10 + ${satuan}. Pada belasan, satuannya disebut dulu, lalu "belas".`;
  if (satuan === 0) return `${n} dibaca "${name}": ${puluhan} puluhan dan 0 satuan. Angka 0 berarti tidak ada satuan.`;
  return `"${name}" = ${puluhan * 10} + ${satuan}. Kartu ${satuan} menutup angka 0 pada kartu ${puluhan * 10}, jadi ditulis ${n}, bukan ${sideBySide(n)}.`;
}
