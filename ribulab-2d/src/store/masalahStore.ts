import { createStore } from './createStore';
import { LIMIT_TEXT, notify, registerReset } from './uiStore';
import { MAX } from '../math/bilangan';
import { COIN, emptyTray, trayPieces, trayTotal, type CoinId, type Tray } from '../math/masalah';

/* ============================================================================
 * Modul 4 — Meja Pemodelan Masalah Sehari-hari. One store for the four story
 * scenarios + "Buat Masalah Sendiri", the 3-step workflow (Pahami → Uji di
 * Alat Bantu → Tulis Kesimpulan), the tool toggles and the child's own
 * written conclusions (drafts autosave in localStorage).
 * ========================================================================== */

export type ScenarioId = 'koperasi' | 'perpus' | 'antrean' | 'pembuat' | 'sendiri';
export type Step = 1 | 2 | 3;
export type ToolId = 'dienes' | 'tabel' | 'garis';
export type ShelfId = 'cerita' | 'sains' | 'komik' | 'kamus';
export type PhotoId = 'latar-koperasi' | 'latar-perpus' | 'latar-antrean' | 'latar-kartu';
export type LineZoom = 'auto' | 100 | 10 | 1;

export interface CustomItem {
  label: string;
  value: number;
}

export interface MasalahState {
  scenario: ScenarioId;
  step: Step;
  tools: Record<ToolId, boolean>;
  lineZoom: LineZoom;
  /** focused data item per form key (feeds Mini Blok Dienes) */
  focus: Record<string, string>;
  /* Koperasi & Koin Sekolah */
  kopMode: 'harga' | 'tabungan';
  itemId: string;
  tray: Tray;
  /** ways the child recorded, per price item */
  ways: Record<string, string[]>;
  savings: number[];
  /* Perpustakaan Kelas */
  books: Record<ShelfId, number>;
  donasi: Record<ShelfId, number>;
  shelfOrder: ShelfId[];
  /* Nomor Antrean & Kapasitas */
  antMode: 'antrean' | 'kapasitas';
  qStart: number;
  qEnd: number;
  qNow: number;
  playing: boolean;
  vehicle: 'gerbong' | 'bus';
  passengers: number;
  capacity: number;
  capChecked: boolean;
  /* Tantangan Pembuat Bilangan */
  digits: number[];
  /** index into `digits` held by each slot (ratusan, puluhan, satuan) */
  slots: Array<number | null>;
  found: number[];
  reveal: { besar: boolean; kecil: boolean; semua: boolean };
  /* Buat Masalah Sendiri */
  custom: { title: string; story: string; photo: PhotoId; items: CustomItem[] };
  /* Kesimpulan (never graded) */
  answers: Record<string, Record<string, string>>;
  notes: Record<string, string>;
  name: string;
}

export const BASE_BOOKS: Record<ShelfId, number> = { cerita: 245, sains: 310, komik: 290, kamus: 185 };
export const BASE_SAVINGS = [645, 690, 465];

const initial: MasalahState = {
  scenario: 'koperasi',
  step: 1,
  tools: { dienes: false, tabel: true, garis: false },
  lineZoom: 'auto',
  focus: {},
  kopMode: 'harga',
  itemId: 'buku',
  tray: emptyTray(),
  ways: {},
  savings: BASE_SAVINGS,
  books: BASE_BOOKS,
  donasi: { cerita: 0, sains: 0, komik: 0, kamus: 0 },
  shelfOrder: ['cerita', 'sains', 'komik', 'kamus'],
  antMode: 'antrean',
  qStart: 387,
  qEnd: 402,
  qNow: 387,
  playing: false,
  vehicle: 'gerbong',
  passengers: 790,
  capacity: 850,
  capChecked: false,
  digits: [3, 0, 7],
  slots: [null, null, null],
  found: [],
  reveal: { besar: false, kecil: false, semua: false },
  custom: {
    title: 'Kelas mana yang mengumpulkan botol lebih banyak?',
    story: 'Kelas 3A mengumpulkan 426 botol plastik. Kelas 3B mengumpulkan 462 botol plastik. Kelas mana yang lebih banyak?',
    photo: 'latar-kartu',
    items: [
      { label: 'Kelas 3A', value: 426 },
      { label: 'Kelas 3B', value: 462 },
    ],
  },
  answers: {},
  notes: {},
  name: '',
};

export const masalahStore = createStore<MasalahState>(initial, 'ribulab2d_masalah_v1', (s) => {
  const { playing, ...rest } = s;
  void playing;
  return rest;
});
// never resume a running queue animation after a reload
masalahStore.set({ playing: false });

export const useMasalah = masalahStore.use;
export const setMasalah = masalahStore.set;
export const getMasalah = masalahStore.get;

/** Key of the current story form (scenario + part). */
export function formKeyOf(s: Pick<MasalahState, 'scenario' | 'kopMode' | 'antMode'>): string {
  if (s.scenario === 'koperasi') return `koperasi-${s.kopMode}`;
  if (s.scenario === 'antrean') return `antrean-${s.antMode}`;
  return s.scenario;
}

/* ----------------------------------------------------------------- actions */

export function setScenario(scenario: ScenarioId) {
  setMasalah({ scenario, playing: false });
}

export function setStep(step: Step) {
  setMasalah({ step });
}

export function toggleTool(t: ToolId) {
  setMasalah((s) => ({ tools: { ...s.tools, [t]: !s.tools[t] } }));
}

export function setFocus(id: string) {
  setMasalah((s) => ({ focus: { ...s.focus, [formKeyOf(s)]: id } }));
}

export const TRAY_MAX_PIECES = 30;

export function addCoin(id: CoinId) {
  const s = getMasalah();
  if (trayTotal(s.tray) + COIN[id].value > MAX) return notify(LIMIT_TEXT);
  if (trayPieces(s.tray) >= TRAY_MAX_PIECES) return notify('Nampannya sudah penuh. Coba pakai koin yang lebih besar!');
  setMasalah({ tray: { ...s.tray, [id]: s.tray[id] + 1 } });
}

export function removeCoin(id: CoinId) {
  const s = getMasalah();
  if (s.tray[id] <= 0) return;
  setMasalah({ tray: { ...s.tray, [id]: s.tray[id] - 1 } });
}

export function clearTray() {
  setMasalah({ tray: emptyTray() });
}

export function recordWay(text: string) {
  const s = getMasalah();
  const list = s.ways[s.itemId] ?? [];
  if (!text || list.includes(text)) return;
  setMasalah({ ways: { ...s.ways, [s.itemId]: [...list, text].slice(-6) } });
}

export function setSaving(i: number, v: number) {
  const s = getMasalah();
  if (v > MAX) notify(LIMIT_TEXT);
  const next = [...s.savings];
  next[i] = Math.max(0, Math.min(MAX, Math.round(v)));
  setMasalah({ savings: next });
}

export function shelfCount(s: Pick<MasalahState, 'books' | 'donasi'>, id: ShelfId) {
  return s.books[id] + s.donasi[id];
}

export function donate(id: ShelfId, delta: number) {
  const s = getMasalah();
  const now = shelfCount(s, id);
  if (now + delta > MAX) return notify(LIMIT_TEXT);
  const d = Math.max(0, s.donasi[id] + delta);
  setMasalah({ donasi: { ...s.donasi, [id]: d } });
}

export function moveShelf(id: ShelfId, to: number) {
  const s = getMasalah();
  const order = s.shelfOrder.filter((x) => x !== id);
  order.splice(Math.max(0, Math.min(order.length, to)), 0, id);
  setMasalah({ shelfOrder: order });
}

export function setQueue(n: number) {
  const s = getMasalah();
  const lo = Math.min(s.qStart, s.qEnd);
  const hi = Math.max(s.qStart, s.qEnd);
  setMasalah({ qNow: Math.max(lo, Math.min(hi, n)) });
}

export function stepQueue(d: number) {
  const s = getMasalah();
  const hi = Math.max(s.qStart, s.qEnd);
  if (s.qNow + d > MAX) {
    notify(LIMIT_TEXT);
    return false;
  }
  if (d > 0 && s.qNow >= hi) return false;
  setQueue(s.qNow + d);
  return true;
}

export function setQueueRange(start: number, end: number) {
  const a = Math.max(0, Math.min(MAX, start));
  const b = Math.max(0, Math.min(MAX, end));
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  setMasalah({ qStart: lo, qEnd: hi, qNow: lo, playing: false });
}

/* digit cards */
export function placeDigit(cardIdx: number, slot?: number) {
  const s = getMasalah();
  const slots = s.slots.map((c) => (c === cardIdx ? null : c));
  const target = slot ?? slots.findIndex((c) => c === null);
  if (target < 0) return;
  slots[target] = cardIdx;
  setMasalah({ slots });
}

export function clearSlot(slot: number) {
  const s = getMasalah();
  const slots = [...s.slots];
  slots[slot] = null;
  setMasalah({ slots });
}

export function setDigits(digits: number[]) {
  setMasalah({ digits, slots: [null, null, null], found: [], reveal: { besar: false, kecil: false, semua: false } });
}

export function slotNumber(s: Pick<MasalahState, 'digits' | 'slots'>): number | null {
  if (s.slots.some((c) => c === null)) return null;
  return Number(s.slots.map((c) => s.digits[c as number]).join(''));
}

export function keepFound(n: number) {
  const s = getMasalah();
  if (s.found.includes(n)) return;
  setMasalah({ found: [...s.found, n].sort((a, b) => a - b) });
}

/* the form */
export function setAnswer(key: string, blank: string, text: string) {
  setMasalah((s) => ({ answers: { ...s.answers, [key]: { ...(s.answers[key] ?? {}), [blank]: text } } }));
}

export function setNote(key: string, text: string) {
  setMasalah((s) => ({ notes: { ...s.notes, [key]: text } }));
}

export function clearAnswers(key: string) {
  setMasalah((s) => ({ answers: { ...s.answers, [key]: {} }, notes: { ...s.notes, [key]: '' } }));
}

/** Reset Meja: put the table back as the story starts. The child's written drafts and name stay. */
registerReset('masalah', () => {
  const s = getMasalah();
  setMasalah({
    ...initial,
    scenario: s.scenario,
    kopMode: s.kopMode,
    antMode: s.antMode,
    custom: s.custom,
    answers: s.answers,
    notes: s.notes,
    name: s.name,
    step: s.step,
  });
});
