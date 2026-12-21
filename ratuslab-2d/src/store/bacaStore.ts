import { createStore } from './createStore';
import { LIMIT_TEXT, notify, registerReset } from './uiStore';
import { MAX, decompose, valueOfPieces } from '../math/bilangan';
import { piecesOf, pieceIsWhole } from '../math/baca';
import { autoSay, sayNumber } from '../math/speech';

/* ============================================================================
 * Modul 2 — Studio Baca, Tulis & Kartu Tumpuk (1–100).
 * 2A: the number is the sum of the arrow cards picked from the rack (one per
 *     place: 100 / 10…90 / 1…9); typing, presets and the odometer pick the
 *     cards for you.
 * 2B: a name built from word pieces; the child writes its numeral on the
 *     Papan Tulis Jari and can peek at the stacked cards afterwards.
 * ========================================================================== */

export type BacaMode = 'lambang' | 'nama';

export interface Picked {
  ratusan: number;
  puluhan: number;
  satuan: number;
}

export type PickPlace = keyof Picked;

export interface BacaState {
  mode: BacaMode;
  picked: Picked;
  stacked: boolean;
  /** 2B: picked word pieces (puluhan / belasan / seratus piece, satuan piece) */
  nama: { p: string | null; s: string | null };
  /** 2B: show the stacked cards (the child's own check) */
  peek: boolean;
  /** garis bantu on the finger boards (2A tracing, 2B writing) */
  guide: { lambang: boolean; nama: boolean };
  /** bumped to clear the finger boards */
  clearAt: number;
  /** last "99 + 1" roll (timestamp) for the glow on the ratusan drum */
  rollAt: number;
}

const initial: BacaState = {
  mode: 'lambang',
  picked: { ratusan: 0, puluhan: 40, satuan: 6 },
  stacked: false,
  nama: { p: 'lima puluh', s: 'delapan' },
  peek: false,
  guide: { lambang: true, nama: false },
  clearAt: 0,
  rollAt: 0,
};

export const bacaStore = createStore<BacaState>(initial, 'ratuslab2d_baca_v1', (s) => ({ mode: s.mode, picked: s.picked, stacked: s.stacked, nama: s.nama, guide: s.guide }));
export const useBaca = bacaStore.use;

registerReset('baca', () => bacaStore.set({ ...initial, clearAt: Date.now(), rollAt: 0 }));

export const valueOf = (p: Picked) => p.ratusan + p.puluhan + p.satuan;

export function pickedOf(n: number): Picked {
  const d = decompose(n);
  return { ratusan: d.ratusan * 100, puluhan: d.puluhan * 10, satuan: d.satuan };
}

/** Set the number (typed, odometer, preset): clamps gently at 100. */
export function setValue(n: number) {
  if (n > MAX) {
    notify(LIMIT_TEXT);
    n = MAX;
  }
  n = Math.max(0, Math.round(n));
  bacaStore.set({ picked: pickedOf(n) });
  autoSay(n);
}

/**
 * Take a card from the rack (replacing that place's card) or put it back.
 * The 100 card stands alone: taking it clears the others, and taking a
 * puluhan / satuan card puts the 100 back.
 */
export function toggleCard(place: PickPlace, v: number, forceTake = false) {
  const p = bacaStore.get().picked;
  let next: Picked;
  if (p[place] === v && !forceTake) next = { ...p, [place]: 0 };
  else if (place === 'ratusan') next = { ratusan: 100, puluhan: 0, satuan: 0 };
  else next = { ...p, ratusan: 0, [place]: v };
  bacaStore.set({ picked: next });
  autoSay(valueOf(next));
}

/** Put one card back to the rack. */
export function returnCard(place: PickPlace) {
  const p = bacaStore.get().picked;
  const next = { ...p, [place]: 0 };
  bacaStore.set({ picked: next });
  autoSay(valueOf(next));
}

/** The "99 + 1 = 100" moment: show 99, then roll the odometer. */
export function rollTo100() {
  setValue(99);
  setTimeout(() => {
    bacaStore.set({ picked: pickedOf(100), rollAt: Date.now() });
    autoSay(100);
  }, 900);
}

export function namaValue(s: Pick<BacaState, 'nama'>) {
  return valueOfPieces(s.nama.p, s.nama.s);
}

/** 2B: pick word pieces (a whole piece such as "dua belas" drops the satuan piece). */
export function setNama(p: string | null, s: string | null) {
  const nama = { p, s: pieceIsWhole(p) ? null : s };
  bacaStore.set({ nama, peek: false, clearAt: Date.now() });
  const v = valueOfPieces(nama.p, nama.s);
  if (v > 0) autoSay(v);
}

/** 2B: a Kasus Penting preset (11, 12, 19, 20, 40, 58, 99, 100). */
export function setNamaOf(n: number) {
  const { p, s } = piecesOf(n);
  bacaStore.set({ nama: { p, s }, peek: false, clearAt: Date.now() });
  sayNumber(n);
}

export function toggleGuide() {
  const s = bacaStore.get();
  bacaStore.set({ guide: { ...s.guide, [s.mode]: !s.guide[s.mode] } });
}

export function clearBoards() {
  bacaStore.set({ clearAt: Date.now() });
}
