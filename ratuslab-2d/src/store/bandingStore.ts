import { createStore } from './createStore';
import { LIMIT_TEXT, getUi, notify, registerReset } from './uiStore';
import { MAX, clamp, compareStepwise, type OrderDir } from '../math/bilangan';
import { CARD_SETS, randomSet, shuffleUnordered, snapOnLine, spoken, stepSentence } from '../math/banding';
import { autoSay, sayNumber, sayText } from '../math/speech';

/* ============================================================================
 * Modul 4 — Arena Banding & Garis Bilangan 0–100 (RatusLab).
 *   4A komparator: two numbers (A, B) shown with tens bundles and loose ones;
 *                  "Bandingkan Bertahap" checks puluhan first, then satuan
 *   4B garis     : 3–5 number cards on the table, hung on a 0–100 number line
 *                  (zoomable to one tens range) and ordered on a rail, checked
 *                  with strings to their points on the line
 * ========================================================================== */

export type BandingLab = 'komparator' | 'garis';
export type Zoom = 10 | 1;

/** Card colours (kept apart from the place-value colours). */
export const CARD_COLORS = ['#e11d48', '#0891b2', '#d97706', '#c026d3', '#57534e'];
export const CARD_TAPES = ['rgba(251, 113, 133, 0.7)', 'rgba(34, 211, 238, 0.62)', 'rgba(251, 191, 36, 0.72)', 'rgba(232, 121, 249, 0.62)', 'rgba(168, 162, 158, 0.7)'];

export interface BandingState {
  lab: BandingLab;
  // 4A
  a: number;
  b: number;
  /** steps revealed by "Bandingkan Bertahap" (0 = not started) */
  step: number;
  // 4B
  cards: number[];
  /** card index lying in each rail slot (null = empty) */
  slots: Array<number | null>;
  /** per card: the value where it hangs on the number line (null = not on the line) */
  line: Array<number | null>;
  /** card picked up by a tap (then tap the line or a slot) */
  selected: number | null;
  dir: OrderDir;
  checked: boolean;
  setNo: number;
  zoom: Zoom;
  /** first number of the zoomed tens range (0, 10, … 90) */
  focus: number;
  /** child's name on the Lembar Eksplorasi */
  name: string;
}

const START = CARD_SETS[0].values;

const initial: BandingState = {
  lab: 'komparator',
  a: 47,
  b: 52,
  step: 0,
  cards: START,
  slots: Array(START.length).fill(null),
  line: Array(START.length).fill(null),
  selected: null,
  dir: 'naik',
  checked: false,
  setNo: 0,
  zoom: 10,
  focus: 40,
  name: '',
};

// a picked-up card is a moment, not something to keep across reloads
export const bandingStore = createStore<BandingState>(initial, 'ratuslab2d_banding_v1', (s) => ({ ...s, selected: null }));
export const useBanding = bandingStore.use;
export const getBanding = bandingStore.get;
export const setBanding = bandingStore.set;

registerReset('banding', () => {
  const s = getBanding();
  setBanding({ ...initial, lab: s.lab, name: s.name });
});

const say = (t: string) => {
  if (getUi().autoSpeak) sayText(spoken(t));
};

/* ------------------------------------------------------------------- 4A */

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

/** Add ±10 / ±1 to A or B (bounces gently at 100). */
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

/** Next step of "Bandingkan Bertahap" (restarts after the last one). */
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

/* ------------------------------------------------------------------- 4B */

const tolFor = (zoom: Zoom) => (zoom === 10 ? 2 : 0);

/** Pick up / put down a card by tapping it (speaks its number). */
export function tapCard(ci: number) {
  const s = getBanding();
  if (s.selected === ci) return setBanding({ selected: null });
  setBanding({ selected: ci });
  sayNumber(s.cards[ci]);
}

export function selectCard(ci: number | null) {
  setBanding({ selected: ci });
}

/** Hang card `ci` on the number line at `at` (snaps onto its own point when close). */
export function putOnLine(ci: number, at: number) {
  const s = getBanding();
  const v = snapOnLine(s.cards[ci], at, tolFor(s.zoom));
  const line = [...s.line];
  line[ci] = v;
  const slots = s.slots.map((q) => (q === ci ? null : q));
  setBanding({ line, slots, selected: null });
  if (v === s.cards[ci]) autoSay(v);
}

/** Put card `ci` into rail slot `slot`. */
export function placeInSlot(ci: number, slot: number) {
  const s = getBanding();
  const slots = [...s.slots];
  const line = [...s.line];
  const from = slots.indexOf(ci);
  const occupant = slots[slot];
  slots[slot] = ci;
  // from another slot: swap; from the table or the line: the occupant goes back to the table
  if (from >= 0 && from !== slot) slots[from] = occupant;
  line[ci] = null;
  setBanding({ slots, line, selected: null });
}

/** Back to the table (off the line and off the rail). */
export function toTable(ci: number) {
  const s = getBanding();
  const line = [...s.line];
  line[ci] = null;
  setBanding({ slots: s.slots.map((q) => (q === ci ? null : q)), line, selected: null });
}

/** Tap on the line with a card picked up. */
export function tapLine(at: number) {
  const s = getBanding();
  if (s.selected === null) return false;
  putOnLine(s.selected, at);
  return true;
}

export function tapSlot(slot: number) {
  const s = getBanding();
  if (s.selected === null) return false;
  placeInSlot(s.selected, slot);
  return true;
}

/** Every card on the table straight onto the rail, in the order they lie (a quick start). */
export function allToRail() {
  const s = getBanding();
  const slots = [...s.slots];
  for (let ci = 0; ci < s.cards.length; ci++) {
    if (slots.includes(ci)) continue;
    const free = slots.indexOf(null);
    if (free < 0) break;
    slots[free] = ci;
  }
  setBanding({ slots, line: s.line.map((v, ci) => (slots.includes(ci) ? null : v)), selected: null });
}

export function setZoom(zoom: Zoom) {
  setBanding({ zoom });
}

/** Zoom to the tens range that starts at `from` (0…90). */
export function zoomTo(from: number) {
  setBanding({ zoom: 1, focus: Math.max(0, Math.min(90, Math.floor(from / 10) * 10)) });
}

/** Zoom to the tens range of a card. */
export function zoomToCard(ci: number) {
  const v = getBanding().cards[ci];
  zoomTo(v >= 100 ? 90 : v);
}

export function panFocus(d: number) {
  const s = getBanding();
  setBanding({ focus: Math.max(0, Math.min(90, s.focus + d)) });
}

export function setDir(dir: OrderDir) {
  setBanding({ dir });
}

export function checkOnLine() {
  // every point must be visible: back to the whole 0–100 line
  setBanding({ checked: true, zoom: 10, selected: null });
}

export function hideCheck() {
  setBanding({ checked: false });
}

function applyCards(cards: number[], setNo: number) {
  setBanding({ cards, slots: Array(cards.length).fill(null), line: Array(cards.length).fill(null), checked: false, selected: null, setNo });
}

export function loadSet(i: number, count = getBanding().cards.length) {
  applyCards(shuffleUnordered(CARD_SETS[i].values.slice(0, count)), i);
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

/** Change the number on one card (stays where it is; a hung card keeps its spot). */
export function setCardValue(ci: number, v: number) {
  if (v > MAX) notify(LIMIT_TEXT);
  v = clamp(v);
  const s = getBanding();
  if (s.cards[ci] === v) return;
  const cards = s.cards.map((c, i) => (i === ci ? v : c));
  setBanding({ cards, setNo: -1 });
  autoSay(v);
}

export function setName(name: string) {
  setBanding({ name: name.slice(0, 40) });
}
