import { createStore } from './createStore';
import { LIMIT_TEXT, notify, registerReset, setUi } from './uiStore';
import { MAX, addExpr, clamp, compare, isOrdered, makeTen, numberWord, placeValue, randomCards, spokenOf, subExpr, type Direction } from '../math/belasan';
import { SCENE, resultOf, storiesOf, storySpoken, type SceneId, type Sign } from '../math/cerita';
import { TEMA, type TemaId } from '../components/kit/benda';
import { remember, sayNext, sayText } from '../math/speech';
import { karet, lonceng, pop } from '../math/sfx';
import { clearPad } from './padStore';

/* ============================================================================
 * State and actions of the four modules. Every action narrates what happened;
 * nothing is ever marked wrong.
 * ========================================================================== */

/** Bumped when a container is full: the frames bounce softly. */
export const bounceStore = createStore({ at: 0 });
export function full() {
  bounceStore.set({ at: Date.now() });
  notify(LIMIT_TEXT);
  sayText(LIMIT_TEXT);
}

export const temaStore = createStore<{ tema: TemaId }>({ tema: 'apel' });
export const setTema = (tema: TemaId) => {
  temaStore.set({ tema });
  sayText(TEMA[tema].name);
};
const noun = () => TEMA[temaStore.get().tema].noun;

/* ------------------------------------------------------- Modul 1 Hitung */
export interface HitungState {
  tab: 'hitung' | 'nilai';
  n: number;
  bundled: boolean;
  stacked: boolean;
}
export const hitung = createStore<HitungState>({ tab: 'hitung', n: 0, bundled: false, stacked: false });

export const nilaiSpoken = (n: number) => {
  const { puluhan, satuan } = placeValue(n);
  return `${numberWord(n)}. ${numberWord(puluhan)} puluhan dan ${numberWord(satuan)} satuan`;
};

export function setN(next: number) {
  const { n, bundled, tab } = hitung.get();
  if (next > MAX) return full();
  const v = clamp(next);
  if (v === n) return;
  pop();
  hitung.set({ n: v, bundled: tab === 'nilai' ? v >= 10 : bundled && v >= 10, stacked: false });
  clearPad('hitung');
  sayText(numberWord(v));
  if (v === MAX && n < MAX) {
    bounceStore.set({ at: Date.now() });
    notify(LIMIT_TEXT);
    sayNext(LIMIT_TEXT);
  }
}
export function ikat() {
  const { n } = hitung.get();
  if (n < 10) return;
  karet();
  hitung.set({ bundled: true });
  const s = n - 10;
  sayText(`Sepuluh ${noun()} diikat menjadi satu puluhan.${s ? ` Masih ada ${numberWord(s)} satuan.` : ''}`);
}
export const lepasIkat = () => {
  pop();
  hitung.set({ bundled: false });
  sayText('Ikatannya dilepas. Jadi sepuluh satuan lagi.');
};
export function setHitungTab(tab: HitungState['tab']) {
  const { n } = hitung.get();
  hitung.set({ tab, stacked: false, ...(tab === 'nilai' && n >= 10 ? { bundled: true } : {}) });
  sayText(tab === 'nilai' ? nilaiSpoken(n) : 'Membilang');
}
export function tumpuk() {
  const { n, stacked } = hitung.get();
  const { puluhan, satuan } = placeValue(n);
  pop();
  hitung.set({ stacked: !stacked });
  if (!stacked) sayText(`${numberWord(puluhan * 10)} dan ${numberWord(satuan)} ditumpuk menjadi ${numberWord(n)}`);
}
registerReset('hitung', () => {
  const { tab } = hitung.get();
  hitung.reset();
  hitung.set({ tab });
  clearPad('hitung');
});

/* ------------------------------------------------------- Modul 2 Banding */
export interface BandingState {
  tab: 'banding' | 'urut';
  a: number;
  b: number;
  paired: boolean;
  symbols: boolean;
  count: 3 | 4 | 5;
  dir: Direction;
  cards: number[];
  slots: (number | null)[];
  checked: boolean;
}
const START_CARDS = [18, 12, 15, 19];
export const banding = createStore<BandingState>({ tab: 'banding', a: 13, b: 17, paired: false, symbols: false, count: 4, dir: 'naik', cards: START_CARDS, slots: [null, null, null, null], checked: false });

export const bandingSpoken = (a: number, b: number) => `${numberWord(a)} ${compare(a, b).words} ${numberWord(b)}`;
export function setSide(side: 'a' | 'b', v: number) {
  if (v > MAX) return full();
  if (v < 0) return;
  pop();
  banding.set({ [side]: v, paired: false });
  sayText(numberWord(v));
}
export function pasangkan() {
  const { paired, a, b } = banding.get();
  banding.set({ paired: !paired });
  if (paired) return;
  const c = compare(a, b);
  lonceng();
  sayText(`${bandingSpoken(a, b)}. ${c.diff ? `Ada ${numberWord(c.diff)} ${noun()} yang tidak punya pasangan.` : 'Semuanya punya pasangan.'}`);
}
export const toggleSymbols = () => banding.set({ symbols: !banding.get().symbols });
export const setBandingTab = (tab: BandingState['tab']) => {
  banding.set({ tab });
  sayText(tab === 'banding' ? 'Mana yang lebih banyak?' : 'Urutkan kartu bilangannya');
};
export function kartuBaru(count = banding.get().count) {
  pop();
  banding.set({ count, cards: randomCards(count), slots: Array(count).fill(null), checked: false });
}
export function setDir(dir: Direction) {
  banding.set({ dir, checked: false });
  sayText(dir === 'naik' ? 'Dari terkecil ke terbesar' : 'Dari terbesar ke terkecil');
}
/** Put a card into a slot (swapping), or back to the pool with `slot = null`. */
export function taruh(card: number, slot: number | null) {
  const slots = [...banding.get().slots];
  const from = slots.indexOf(card);
  if (slot === null) {
    if (from >= 0) slots[from] = null;
  } else {
    const old = slots[slot];
    if (from >= 0) slots[from] = old;
    slots[slot] = card;
  }
  pop();
  banding.set({ slots, checked: false });
  sayText(numberWord(card));
}
export function ketukKartu(card: number) {
  const { slots } = banding.get();
  if (slots.includes(card)) return taruh(card, null);
  const free = slots.indexOf(null);
  if (free >= 0) taruh(card, free);
}
export function cekGaris() {
  const { slots, dir, checked } = banding.get();
  if (checked) return banding.set({ checked: false });
  const xs = slots.filter((x): x is number => x !== null);
  if (xs.length < slots.length) return;
  banding.set({ checked: true });
  lonceng();
  const list = xs.map(numberWord).join(', ');
  sayText(isOrdered(xs, dir) ? `${list}. Urutannya ${dir === 'naik' ? 'makin besar' : 'makin kecil'}.` : `${list}. Lihat, ada panah yang berbalik arah. Coba geser kartunya.`);
}
registerReset('banding', () => {
  const { tab } = banding.get();
  banding.reset();
  banding.set({ tab });
});

/* ------------------------------------------------ Modul 3 Tambah & Kurang */
export interface OperasiState {
  tab: 'tambah' | 'kurang';
  a: number;
  b: number;
  /** 0 apart · 1 a in the frames · 2 first frame made ten · 3 all in */
  phase: 0 | 1 | 2 | 3;
  start: number;
  taken: number[];
}
export const operasi = createStore<OperasiState>({ tab: 'tambah', a: 8, b: 5, phase: 0, start: 15, taken: [] });

let timers: number[] = [];
const stopTimers = () => {
  timers.forEach((t) => clearTimeout(t));
  timers = [];
};
const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));

export function setAddend(side: 'a' | 'b', v: number) {
  const s = operasi.get();
  if (v < 0) return;
  if ((side === 'a' ? v + s.b : s.a + v) > MAX) return full();
  stopTimers();
  pop();
  operasi.set({ [side]: v, phase: 0 });
  clearPad('operasi');
  sayText(numberWord(v));
}
export function gabung() {
  const { a, b, phase } = operasi.get();
  stopTimers();
  if (phase > 0) return operasi.set({ phase: 0 });
  const m = makeTen(a, b);
  operasi.set({ phase: 1 });
  sayText(`${numberWord(a)} tambah ${numberWord(b)}.`);
  const done = () => {
    operasi.set({ phase: 3 });
    lonceng();
  };
  if (m.crosses) {
    later(1700, () => {
      operasi.set({ phase: 2 });
      sayNext(`${numberWord(m.toTen)} mengisi bingkai pertama. Genap sepuluh!`);
    });
    later(4600, () => {
      done();
      sayNext(`Sepuluh tambah ${numberWord(m.rest)} sama dengan ${numberWord(a + b)}.`);
      remember(spokenOf(addExpr(a, b)));
    });
  } else
    later(1500, () => {
      done();
      sayNext(spokenOf(addExpr(a, b)), true);
    });
}
export function setStart(v: number) {
  if (v > MAX) return full();
  if (v < 1) return;
  pop();
  operasi.set({ start: v, taken: [] });
  clearPad('operasi');
  sayText(numberWord(v));
}
const sayKurang = () => {
  const { start, taken } = operasi.get();
  clearPad('operasi');
  sayText(spokenOf(subExpr(start, taken.length)));
};
export function ambil(i: number) {
  const { taken } = operasi.get();
  pop();
  operasi.set({ taken: taken.includes(i) ? taken.filter((x) => x !== i) : [...taken, i] });
  sayKurang();
}
/** Take the last object that is still in the frames. */
export function ambilSatu() {
  const { start, taken } = operasi.get();
  for (let i = start - 1; i >= 0; i--) if (!taken.includes(i)) return ambil(i);
  notify('Semua sudah diambil.');
}
export const kembalikan = () => {
  pop();
  operasi.set({ taken: [] });
  clearPad('operasi');
};
export const setOperasiTab = (tab: OperasiState['tab']) => {
  stopTimers();
  operasi.set({ tab, phase: 0 });
  clearPad('operasi');
  sayText(tab === 'tambah' ? 'Tambah: gabungkan dua baki' : 'Kurang: ambil sebagian');
};
registerReset('operasi', () => {
  stopTimers();
  const { tab } = operasi.get();
  operasi.reset();
  operasi.set({ tab });
  clearPad('operasi');
});

/* -------------------------------------------------- Modul 4 Soal Cerita */
export interface CeritaState {
  scene: SceneId;
  idx: Record<SceneId, number>;
  heard: boolean;
  sign: Sign | null;
  moved: number;
  /** number card chosen as the result */
  answer: number | null;
}
const fresh = { heard: false, sign: null, moved: 0, answer: null } as const;
export const cerita = createStore<CeritaState>({ scene: 'bus', idx: { bus: 0, panen: 0, rak: 0 }, ...fresh });
export const storyOf = (s: CeritaState) => storiesOf(s.scene)[s.idx[s.scene]];
export const hasilOf = (s: CeritaState) => (s.sign ? resultOf(storyOf(s), s.sign, s.moved) : storyOf(s).a);
/** 1 dengarkan · 2 pilih & peragakan · 3 tulis hasil */
export const stepOf = (s: CeritaState): 1 | 2 | 3 => (!s.heard && !s.sign ? 1 : s.sign && s.moved === storyOf(s).b ? 3 : 2);

export function bacakan() {
  cerita.set({ heard: true });
  sayText(storySpoken(storyOf(cerita.get())));
}
export function pilihTanda(sign: Sign) {
  const s = cerita.get();
  if (s.sign === sign) return;
  cerita.set({ sign, moved: 0, answer: null });
  clearPad('cerita');
  sayText(sign === '+' ? 'Bertambah. Pindahkan yang datang ke dalam.' : 'Berkurang. Pindahkan yang pergi ke luar.');
}
/** One object more (+1) or fewer (−1) across the edge of the container. */
export function pindah(step: 1 | -1) {
  const s = cerita.get();
  const st = storyOf(s);
  if (!s.sign) return notify('Pilih dulu: bertambah atau berkurang?');
  const m = s.moved + step;
  if (m < 0 || (s.sign === '-' && m > st.a)) return;
  if (s.sign === '+' && st.a + m > MAX) return full();
  if (step > 0 && s.moved >= st.b) return notify(`Di cerita hanya ${st.b} ${st.noun}.`);
  pop();
  cerita.set({ moved: m, answer: null });
  clearPad('cerita');
  sayText(numberWord(m));
  if (m === st.b) {
    lonceng();
    sayNext(`Sudah ${numberWord(m)} ${st.noun}. Sekarang tulis hasilnya.`);
    if (window.innerWidth >= 900) setUi({ inspectorOpen: true });
  }
}
export const pilihJawab = (n: number) => {
  cerita.set({ answer: n });
  sayText(numberWord(n));
};
export function ceritaLain() {
  const s = cerita.get();
  const idx = (s.idx[s.scene] + 1) % storiesOf(s.scene).length;
  cerita.set({ idx: { ...s.idx, [s.scene]: idx }, ...fresh });
  clearPad('cerita');
  bacakan();
}
export function setScene(scene: SceneId) {
  cerita.set({ scene, ...fresh });
  clearPad('cerita');
  sayText(SCENE[scene].tab);
}
registerReset('cerita', () => {
  cerita.set({ ...fresh });
  clearPad('cerita');
});
