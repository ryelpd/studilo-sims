import { createStore } from './createStore';
import { LIMIT_TEXT, notify, registerReset } from './uiStore';
import { MAX, decompose, valueOfPieces } from '../math/bilangan';
import { autoSay } from '../math/speech';

/* ============================================================================
 * Modul 1 — Studio Baca, Tulis & Kartu Susun Bilangan.
 * The number is the sum of the arrow cards picked from the rack (one per
 * place); typing / the odometer picks the cards for you.
 * ========================================================================== */

export type BacaMode = 'lambang' | 'nama';

export interface Picked {
  ribuan: number;
  ratusan: number;
  puluhan: number;
  satuan: number;
}

export interface BacaState {
  mode: BacaMode;
  picked: Picked;
  stacked: boolean;
  /** Mode Nama: picked word pieces */
  nama: { r: string | null; p: string | null; s: string | null };
  /** Mode Nama: the learner's own written number (null = not yet) */
  tulis: number | null;
  peek: boolean;
  /** last "999 + 1" roll (timestamp) for the thousands-dot glow */
  rollAt: number;
}

const initial: BacaState = {
  mode: 'lambang',
  picked: { ribuan: 0, ratusan: 300, puluhan: 0, satuan: 5 },
  stacked: false,
  nama: { r: 'tujuh ratus', p: 'empat puluh', s: 'dua' },
  tulis: null,
  peek: false,
  rollAt: 0,
};

export const bacaStore = createStore<BacaState>(initial, 'ribulab2d_baca_v1', (s) => ({ mode: s.mode, picked: s.picked, stacked: s.stacked, nama: s.nama, tulis: s.tulis }));
export const useBaca = bacaStore.use;

registerReset('baca', () => bacaStore.set({ ...initial, rollAt: 0 }));

export const valueOf = (p: Picked) => p.ribuan + p.ratusan + p.puluhan + p.satuan;

export function pickedOf(n: number): Picked {
  const d = decompose(n);
  return { ribuan: d.ribuan * 1000, ratusan: d.ratusan * 100, puluhan: d.puluhan * 10, satuan: d.satuan };
}

/** Set the number (typed, odometer, preset): clamps gently at 1.000. */
export function setValue(n: number) {
  if (n > MAX) {
    notify(LIMIT_TEXT);
    n = MAX;
  }
  n = Math.max(0, Math.round(n));
  bacaStore.set({ picked: pickedOf(n) });
  autoSay(n);
}

/** Tap a card in the rack: take it (replacing that place's card) or put it back. */
export function toggleCard(place: keyof Picked, v: number) {
  const p = bacaStore.get().picked;
  const next = { ...p, [place]: p[place] === v ? 0 : v };
  if (valueOf(next) > MAX) {
    notify(LIMIT_TEXT);
    return;
  }
  bacaStore.set({ picked: next });
  autoSay(valueOf(next));
}

export function namaValue(s: BacaState) {
  return valueOfPieces(s.nama.r, s.nama.p, s.nama.s);
}

/** The "999 + 1 = 1.000" moment: show 999, then roll the odometer. */
export function rollTo1000() {
  setValue(999);
  setTimeout(() => {
    bacaStore.set({ picked: pickedOf(1000), rollAt: Date.now() });
    autoSay(1000);
  }, 900);
}
