import { createStore } from './createStore';
import { LIMIT_TEXT, getUi, notify, registerReset } from './uiStore';
import { MAX, clamp, compareStepwise, type OrderDir } from '../math/bilangan';
import { CARD_SETS, randomSet, shuffleUnordered, stepSentence } from '../math/banding';
import { autoSay, sayText } from '../math/speech';

/* ============================================================================
 * Modul 3 — Komparator Kolom & Garis Bilangan 0–1.000.
 *   3A kolom: two numbers + the column-by-column stepper
 *   3B garis: 3–5 pins on a zoomable number line (Zoom 100 / 10 / 1)
 *   3C urut : number cards dragged onto a rail, checked on a number line
 * ========================================================================== */

export type BandingLab = 'kolom' | 'garis' | 'urut';
export type Zoom = 100 | 10 | 1;

export interface PinS {
  id: string;
  v: number;
  color: string;
}

/** Pin / card colours (kept apart from the place-value colours). */
export const PIN_COLORS = ['#e11d48', '#0891b2', '#d97706', '#c026d3', '#57534e'];
export const PIN_TAPES = ['rgba(251, 113, 133, 0.7)', 'rgba(34, 211, 238, 0.62)', 'rgba(251, 191, 36, 0.72)', 'rgba(232, 121, 249, 0.62)', 'rgba(168, 162, 158, 0.7)'];

export interface BandingState {
  lab: BandingLab;
  // 3A
  a: number;
  b: number;
  /** steps revealed by "Bandingkan Bertahap" (0 = not started) */
  step: number;
  // 3B
  pins: PinS[];
  selected: string | null;
  zoom: Zoom;
  // 3C
  cards: number[];
  /** card index lying in each rail slot (null = empty) */
  slots: Array<number | null>;
  dir: OrderDir;
  checked: boolean;
  setNo: number;
}

const START_PINS = [180, 425, 390, 750, 405];

const initial: BandingState = {
  lab: 'kolom',
  a: 348,
  b: 384,
  step: 0,
  pins: START_PINS.map((v, i) => ({ id: `p${i + 1}`, v, color: PIN_COLORS[i] })),
  selected: 'p3',
  zoom: 10,
  cards: CARD_SETS[0],
  slots: Array(CARD_SETS[0].length).fill(null),
  dir: 'naik',
  checked: false,
  setNo: 0,
};

export const bandingStore = createStore<BandingState>(initial, 'ribulab2d_banding_v1');
export const useBanding = bandingStore.use;
export const getBanding = bandingStore.get;
export const setBanding = bandingStore.set;

registerReset('banding', () => setBanding({ ...initial, lab: getBanding().lab }));

const say = (t: string) => {
  if (getUi().autoSpeak) sayText(t);
};

/* ------------------------------------------------------------------- 3A */

function setNumber(key: 'a' | 'b', v: number) {
  if (v > MAX) {
    notify(LIMIT_TEXT);
    v = MAX;
  }
  v = clamp(v);
  if (getBanding()[key] === v) return;
  setBanding({ [key]: v, step: 0 } as Partial<BandingState>);
  autoSay(v);
}
export const setA = (v: number) => setNumber('a', v);
export const setB = (v: number) => setNumber('b', v);

/** Add ±100 / ±10 / ±1 to A or B (bounces gently at 1.000). */
export function bump(key: 'a' | 'b', d: number) {
  const v = getBanding()[key] + d;
  if (v > MAX) return notify(LIMIT_TEXT);
  if (v < 0) return;
  setNumber(key, v);
}

export function loadPair(a: number, b: number) {
  setBanding({ a, b, step: 0 });
}

export function swapAB() {
  const s = getBanding();
  setBanding({ a: s.b, b: s.a, step: 0 });
}

/** Next step of the column-by-column walk (restarts after the last one). */
export function stepNext() {
  const s = getBanding();
  const cmp = compareStepwise(s.a, s.b);
  const step = s.step >= cmp.steps.length ? 1 : s.step + 1;
  setBanding({ step });
  say(stepSentence(cmp, step - 1, s.a, s.b));
}

export function stepReset() {
  setBanding({ step: 0 });
}

/* ------------------------------------------------------------------- 3B */

export function setZoom(zoom: Zoom) {
  setBanding({ zoom });
}

export function selectPin(id: string | null) {
  setBanding({ selected: id });
}

export function movePin(id: string, v: number) {
  v = clamp(v);
  const s = getBanding();
  const p = s.pins.find((q) => q.id === id);
  if (!p || p.v === v) return;
  setBanding({ pins: s.pins.map((q) => (q.id === id ? { ...q, v } : q)) });
}

export function setPinValue(id: string, v: number) {
  if (v > MAX) notify(LIMIT_TEXT);
  movePin(id, Math.min(MAX, v));
  autoSay(clamp(v));
}

export function addPin(v?: number) {
  const s = getBanding();
  if (s.pins.length >= 5) return;
  const used = new Set(s.pins.map((p) => p.color));
  const color = PIN_COLORS.find((c) => !used.has(c)) ?? PIN_COLORS[s.pins.length % PIN_COLORS.length];
  const n = Math.max(0, ...s.pins.map((p) => Number(p.id.slice(1)) || 0)) + 1;
  const sel = s.pins.find((p) => p.id === s.selected);
  const value = clamp(v ?? (sel ? Math.min(MAX, sel.v + (s.zoom === 1 ? 3 : s.zoom === 10 ? 25 : 150)) : 500));
  const id = `p${n}`;
  setBanding({ pins: [...s.pins, { id, v: value, color }], selected: id });
}

export function removePin(id?: string) {
  const s = getBanding();
  const target = id ?? s.selected;
  if (!target || s.pins.length <= 3) return;
  const pins = s.pins.filter((p) => p.id !== target);
  setBanding({ pins, selected: pins[pins.length - 1]?.id ?? null });
}

/* ------------------------------------------------------------------- 3C */

/** Put card `ci` into rail slot `slot` (null = back on the table); swaps with an occupant. */
export function placeCard(ci: number, slot: number | null) {
  const s = getBanding();
  const slots = [...s.slots];
  const from = slots.indexOf(ci);
  if (slot === null) {
    if (from >= 0) slots[from] = null;
  } else {
    const occupant = slots[slot];
    slots[slot] = ci;
    if (from >= 0 && from !== slot) slots[from] = occupant;
  }
  setBanding({ slots });
}

/** Tap a card: from the table to the first free slot, from the rail back to the table. */
export function tapCard(ci: number) {
  const s = getBanding();
  if (s.slots.includes(ci)) return placeCard(ci, null);
  const free = s.slots.indexOf(null);
  if (free >= 0) placeCard(ci, free);
}

export function setDir(dir: OrderDir) {
  setBanding({ dir });
}

export function checkOnLine() {
  setBanding({ checked: true });
}

function applyCards(cards: number[], setNo: number) {
  setBanding({ cards, slots: Array(cards.length).fill(null), checked: false, setNo });
}

export function loadSet(i: number, count = getBanding().cards.length) {
  applyCards(shuffleUnordered(CARD_SETS[i].slice(0, count)), i);
}

export function newSet(count = getBanding().cards.length) {
  applyCards(randomSet(count), -1);
}

/** All cards back on the table in a new order. */
export function shuffleCards() {
  const s = getBanding();
  applyCards(shuffleUnordered(s.cards), s.setNo);
}

export function setCardCount(n: number) {
  const s = getBanding();
  if (s.setNo >= 0) loadSet(s.setNo, n);
  else newSet(n);
}
