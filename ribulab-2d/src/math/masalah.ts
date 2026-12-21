import { MAX, PLACES, decompose, formatNumber, isOrdered, lineWindow, numberToIndonesianWords, type LineWindow, type Op, type PlaceId } from './bilangan';

/* ============================================================================
 * Modul 4 (Meja Pemodelan Masalah Sehari-hari): pure helpers for the story
 * problems — toy money, story text with highlighted numbers, neighbour
 * comparison signs, queue-number roll-overs, the number-line window for a set
 * of values and the sentence-completion form. No grading lives here.
 * ========================================================================== */

/* ------------------------------------------------------------------ money */

export type CoinId = 'k500' | 'k200' | 'k100' | 'p10' | 'p1';

export interface CoinDef {
  id: CoinId;
  value: number;
  /** koin = a metal coin sticker, kupon = a paper coupon */
  kind: 'koin' | 'kupon';
  place: PlaceId;
}

export const COINS: CoinDef[] = [
  { id: 'k500', value: 500, kind: 'koin', place: 'ratusan' },
  { id: 'k200', value: 200, kind: 'koin', place: 'ratusan' },
  { id: 'k100', value: 100, kind: 'koin', place: 'ratusan' },
  { id: 'p10', value: 10, kind: 'kupon', place: 'puluhan' },
  { id: 'p1', value: 1, kind: 'kupon', place: 'satuan' },
];

export const COIN: Record<CoinId, CoinDef> = Object.fromEntries(COINS.map((c) => [c.id, c])) as Record<CoinId, CoinDef>;

export type Tray = Record<CoinId, number>;

export const emptyTray = (): Tray => ({ k500: 0, k200: 0, k100: 0, p10: 0, p1: 0 });

export function trayTotal(t: Tray): number {
  return COINS.reduce((s, c) => s + c.value * (t[c.id] ?? 0), 0);
}

export function trayPieces(t: Tray): number {
  return COINS.reduce((s, c) => s + (t[c.id] ?? 0), 0);
}

/** "koin 500 + 2 koin 100 + 5 kupon 10" (largest first; empty tray → ""). */
export function comboText(t: Tray): string {
  return COINS.filter((c) => t[c.id] > 0)
    .map((c) => `${t[c.id] > 1 ? `${t[c.id]} ` : ''}${c.kind} ${c.value}`)
    .join(' + ');
}

/** Fewest pieces for n, largest first (with or without the Rp200 coin). */
export function greedyTray(n: number, use200 = true): Tray {
  const t = emptyTray();
  let rest = Math.max(0, Math.min(MAX, Math.round(n)));
  for (const c of COINS) {
    if (c.id === 'k200' && !use200) continue;
    t[c.id] = Math.floor(rest / c.value);
    rest -= t[c.id] * c.value;
  }
  return t;
}

/* ------------------------------------------------------------ story text */

export type StoryToken = { t: 'text'; s: string } | { t: 'num'; n: number } | { t: 'em'; s: string };

/** "Rak {245} [[Buku Cerita]]" → text / number / emphasised-label tokens. */
export function parseStory(src: string): StoryToken[] {
  const out: StoryToken[] = [];
  const re = /\{(\d+)\}|\[\[(.+?)\]\]/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    if (m.index > last) out.push({ t: 'text', s: src.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ t: 'num', n: Number(m[1]) });
    else out.push({ t: 'em', s: m[2] });
    last = re.lastIndex;
  }
  if (last < src.length) out.push({ t: 'text', s: src.slice(last) });
  return out;
}

/** The story as plain text (numbers with the Indonesian thousands dot). */
export function storyPlain(src: string): string {
  return parseStory(src)
    .map((k) => (k.t === 'num' ? formatNumber(k.n) : k.s))
    .join('');
}

/** The story for the speech voice: numbers spelled out the baku way, "Rp750" read as "… rupiah". */
export function storySpeech(src: string): string {
  let rp = false;
  return parseStory(src)
    .map((k) => {
      if (k.t === 'num') {
        const w = numberToIndonesianWords(k.n) + (rp ? ' rupiah' : '');
        rp = false;
        return w;
      }
      let s = k.s;
      rp = k.t === 'text' && /Rp\s?$/.test(s);
      if (rp) s = s.replace(/Rp\s?$/, '');
      return s.replace(/Rp\s?/g, '');
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Plain text typed by the child → story markup: every bare number becomes {n}. */
export function markNumbers(text: string): string {
  return text.replace(/\{(\d+)\}/g, '$1').replace(/(?<![\p{L}\d.,])\d+(?:\.\d{3})*(?![\p{L}\d])/gu, (m) => `{${m.replace(/\./g, '')}}`);
}

/** Each digit of n tagged with its place (for colouring): 305 → [3 ratusan, 0 puluhan, 5 satuan]. */
export function digitsWithPlace(n: number): Array<{ d: string; place: PlaceId }> {
  const s = String(Math.max(0, Math.round(n)));
  const places = PLACES.map((p) => p.id).slice(4 - Math.min(4, s.length));
  return s
    .slice(-4)
    .split('')
    .map((d, i) => ({ d, place: places[i] }));
}

/* ------------------------------------------------------------ comparison */

/** Comparison sign between each pair of neighbours: [245, 310, 290] → ['<', '>']. */
export function neighbourSigns(values: number[]): Op[] {
  const out: Op[] = [];
  for (let i = 1; i < values.length; i++) out.push(values[i - 1] < values[i] ? '<' : values[i - 1] > values[i] ? '>' : '=');
  return out;
}

/** 'naik' if smallest → largest, 'turun' if largest → smallest, otherwise null. */
export function orderOf(values: number[]): 'naik' | 'turun' | null {
  if (values.length < 2) return null;
  if (values.every((v) => v === values[0])) return null;
  if (isOrdered(values, 'naik')) return 'naik';
  if (isOrdered(values, 'turun')) return 'turun';
  return null;
}

/** Index of the largest / smallest value (first one on ties). */
export function argMax(values: number[]): number {
  return values.reduce((bi, v, i) => (v > values[bi] ? i : bi), 0);
}
export function argMin(values: number[]): number {
  return values.reduce((bi, v, i) => (v < values[bi] ? i : bi), 0);
}

/* --------------------------------------------------------------- queue */

/** Places whose digit differs between a and b (largest place first). */
export function changedPlaces(a: number, b: number): PlaceId[] {
  const da = decompose(a);
  const db = decompose(b);
  return PLACES.filter((p) => da[p.id] !== db[p.id]).map((p) => p.id);
}

/**
 * Roll-over kind when stepping from n − 1 to n: 'ratusan' (399 → 400),
 * 'puluhan' (389 → 390) or null (only the ones changed). 'ribuan' at 1.000.
 */
export function rolloverAt(n: number): PlaceId | null {
  if (n <= 0) return null;
  const ch = changedPlaces(n - 1, n);
  if (ch.includes('ribuan')) return 'ribuan';
  if (ch.includes('ratusan')) return 'ratusan';
  if (ch.includes('puluhan')) return 'puluhan';
  return null;
}

/** Up to `max` consecutive numbers around `now` inside [from, to]. */
export function ticketWindow(from: number, to: number, now: number, max = 16): number[] {
  const lo = Math.min(from, to);
  const hi = Math.max(from, to);
  if (hi - lo + 1 <= max) return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  let a = Math.max(lo, now - Math.floor(max / 2));
  a = Math.min(a, hi - max + 1);
  return Array.from({ length: max }, (_, i) => a + i);
}

/* ---------------------------------------------------------- number line */

/** A number-line window that shows all values as clearly as possible. */
export function autoWindow(values: number[]): LineWindow {
  const vs = values.filter((v) => Number.isFinite(v));
  if (!vs.length) return lineWindow(100, 0);
  const lo = Math.min(...vs);
  const hi = Math.max(...vs);
  if (lo === hi) return lineWindow(10, lo);
  if (hi - lo <= 16) {
    const w = lineWindow(1, Math.round((lo + hi) / 2));
    if (lo >= w.from && hi <= w.to) return w;
  }
  if (hi < 1000 && Math.floor(lo / 100) === Math.floor(hi / 100)) return lineWindow(10, lo);
  // hundreds: only the stretch of hundreds the values use (at least three), so close pins stay apart
  const from = Math.floor(lo / 100) * 100;
  let to = Math.min(1000, Math.max(Math.ceil(hi / 100) * 100, from + 300));
  const f = Math.max(0, Math.min(from, to - 300));
  return { step: 100, from: f, to };
}

/* ------------------------------------------------------------ the form */

export type FormSeg = string | { k: string; ph?: string; w?: 'sm' | 'md' | 'lg' };

/** The finished sentence: blanks filled with the child's words, empty ones as "___". */
export function fillTemplate(segs: FormSeg[], answers: Record<string, string>): string {
  return segs
    .map((s) => (typeof s === 'string' ? s : (answers[s.k] ?? '').trim() || '___'))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

/** How many blanks have something written in them. */
export function filledCount(segs: FormSeg[], answers: Record<string, string>): { filled: number; total: number } {
  const blanks = segs.filter((s): s is Exclude<FormSeg, string> => typeof s !== 'string');
  return { filled: blanks.filter((b) => (answers[b.k] ?? '').trim()).length, total: blanks.length };
}
