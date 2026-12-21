import { createStore } from './createStore';
import { LIMIT_TEXT, notify, registerReset } from './uiStore';
import { autoSay } from '../math/speech';
import { PLACE, digitInfo, expandedForm, formatNumber, type PlaceId } from '../math/bilangan';
import { BLOCK_NAME, addBlock, gabung, higher, isStandard, lower, pecah, regroupSteps, removeBlock, setCount, standardOf, totalOf, type Blocks, type Refusal, type Result } from '../math/nilai';

/* ============================================================================
 * Modul 2 — Meja Blok Dienes & Lab Nilai Tempat.
 * `nilaiStore` (persisted): the blocks in each column, the tool mode, the
 * Kaca Pembesar focus and the "Apa yang Terjadi?" note.
 * `nilaiFx` (not persisted): the running Gabung / Pecah animation (the scene
 * draws it from `before` → `after`), a queue for Rapikan, wiggles.
 * The blocks change at the START of an animation; the scene hides the
 * arriving blocks until the flight lands, so the store is always consistent.
 * ========================================================================== */

export type NilaiMode = 'tambah' | 'gabung' | 'pecah';

export interface NilaiState {
  blocks: Blocks;
  mode: NilaiMode;
  focus: PlaceId | null;
  note: string;
}

const START: Blocks = { ribuan: 0, ratusan: 6, puluhan: 8, satuan: 4 };
const HELLO = 'Ini bilangan 684 dari blok Dienes. Ketuk + atau ketuk kolom untuk menambah blok. Ketuk satu angka di atas untuk memakai Kaca Pembesar.';

const initial: NilaiState = { blocks: START, mode: 'tambah', focus: null, note: HELLO };

export const nilaiStore = createStore<NilaiState>(initial, 'ribulab2d_nilai_v1', (s) => ({ blocks: s.blocks, mode: s.mode, focus: s.focus, note: s.note }));
export const useNilai = nilaiStore.use;
export const getNilai = nilaiStore.get;

export interface FxAnim {
  id: number;
  kind: 'gabung' | 'pecah';
  place: PlaceId;
  groups: number;
  before: Blocks;
  after: Blocks;
  t0: number;
  dur: number;
  /** 10 ratusan became 1 ribuan: the birth of 1.000 */
  born1000: boolean;
}

export interface FxState {
  anim: FxAnim | null;
  queue: Array<{ place: PlaceId; groups: number }>;
  wiggle: { place: PlaceId; at: number } | null;
  /** last time 1.000 was born (for the celebration slip) */
  born: number;
}

export const nilaiFx = createStore<FxState>({ anim: null, queue: [], wiggle: null, born: 0 });
export const useFx = nilaiFx.use;

export const GABUNG_MS = 1500;
export const RAPIKAN_MS = 1050;
export const PECAH_MS = 1350;

const say = (note: string) => nilaiStore.set({ note });
const wiggle = (place: PlaceId) => nilaiFx.set({ wiggle: { place, at: Date.now() } });

let animId = 0;
let animTimer: ReturnType<typeof setTimeout> | undefined;

function stopAnim() {
  clearTimeout(animTimer);
  nilaiFx.set({ anim: null, queue: [] });
}

export const isBusy = () => !!nilaiFx.get().anim;

function startAnim(a: Omit<FxAnim, 'id' | 't0'>) {
  clearTimeout(animTimer);
  const anim: FxAnim = { ...a, id: ++animId, t0: performance.now() };
  nilaiFx.set({ anim, ...(a.born1000 ? { born: Date.now() + a.dur } : {}) });
  animTimer = setTimeout(() => {
    nilaiFx.set({ anim: null });
    const q = nilaiFx.get().queue;
    if (q.length) {
      const [next, ...rest] = q;
      nilaiFx.set({ queue: rest });
      doGabung(next.place, next.groups, true);
    }
  }, a.dur + 30);
}

function refuse(reason: Refusal, p: PlaceId) {
  const label = PLACE[p].label;
  wiggle(p);
  switch (reason) {
    case 'limit':
      notify(LIMIT_TEXT);
      say('Batas laboratorium kita sampai 1.000. Blok itu tidak muat lagi, jadi bilangannya tetap. Coba ambil blok lain dulu.');
      break;
    case 'full':
      notify(`Kolom ${label} sudah penuh. Coba Gabung dulu, ya!`);
      say(`Kolom ${label} sudah penuh blok. Gabungkan 10 blok menjadi 1 blok di kolom kirinya supaya ada tempat lagi.`);
      break;
    case 'need10': {
      const n = getNilai().blocks[p];
      say(`Untuk menggabung perlu 10 ${BLOCK_NAME[p].many}. Sekarang baru ${n}, tambah ${10 - n} lagi ya!`);
      break;
    }
    case 'top':
      say('Kubus ribuan tidak bisa digabung lagi. 1.000 adalah batas lab kita.');
      break;
    case 'bottom':
      say('Kubus satuan sudah blok yang paling kecil. Ia tidak bisa dipecah lagi.');
      break;
    case 'empty':
      say(`Kolom ${label} masih kosong. Tambah blok dulu, ya.`);
      break;
  }
}

function commit(r: Result, p: PlaceId): Blocks | null {
  if (!r.ok) {
    refuse(r.reason, p);
    return null;
  }
  return r.blocks;
}

/* ------------------------------------------------------------- actions */

export function addAt(p: PlaceId, k = 1) {
  const s = getNilai();
  const b = commit(addBlock(s.blocks, p, k), p);
  if (!b) return;
  const n = totalOf(b);
  nilaiStore.set({ blocks: b, note: `Kamu menambah ${k} ${BLOCK_NAME[p].one}. Nilainya ${formatNumber(PLACE[p].value * k)}, jadi bilangannya sekarang ${formatNumber(n)}.` });
  autoSay(n);
}

export function removeAt(p: PlaceId, k = 1) {
  const s = getNilai();
  const b = commit(removeBlock(s.blocks, p, k), p);
  if (!b) return;
  const n = totalOf(b);
  nilaiStore.set({ blocks: b, note: `Kamu mengambil ${k} ${BLOCK_NAME[p].one}. Bilangannya berkurang ${formatNumber(PLACE[p].value * k)}, sekarang ${formatNumber(n)}.` });
  autoSay(n);
}

export function setCountAt(p: PlaceId, v: number) {
  const cur = getNilai().blocks[p];
  if (v === cur) return;
  const r = setCount(getNilai().blocks, p, v);
  if (!r.ok) return refuse(r.reason, p);
  if (v > cur) addAt(p, v - cur);
  else removeAt(p, cur - v);
}

function doGabung(p: PlaceId, groups: number, fromQueue = false) {
  const s = getNilai();
  const r = gabung(s.blocks, p, groups);
  if (!r.ok) {
    if (!fromQueue) refuse(r.reason, p);
    return;
  }
  const q = higher(p)!;
  const born1000 = q === 'ribuan';
  const n = totalOf(r.blocks);
  let note: string;
  if (born1000) note = 'Wah! 10 lempeng ratusan digabung menjadi 1 kubus ribuan. Inilah 1.000 (seribu): 10 ratusan = 1 ribuan.';
  else if (groups > 1) note = `${groups * 10} ${BLOCK_NAME[p].many} digabung menjadi ${groups} ${BLOCK_NAME[q].one}. Setiap 10 ${PLACE[p].label.toLowerCase()} = 1 ${PLACE[q].label.toLowerCase()}.`;
  else note = `10 ${BLOCK_NAME[p].many} digabung menjadi 1 ${BLOCK_NAME[q].one}. 10 ${PLACE[p].label.toLowerCase()} = 1 ${PLACE[q].label.toLowerCase()}, jadi bilangannya tetap ${formatNumber(n)}!`;
  if (fromQueue && isStandard(r.blocks)) note = `Meja sudah rapi! Tiap kolom kini paling banyak 9 blok. Bentuk bakunya: ${formatNumber(n)} = ${expandedForm(n)}.`;
  if (born1000 && fromQueue) note = 'Meja dirapikan sampai 10 ratusan menjadi 1 kubus ribuan. Inilah 1.000 (seribu)!';
  startAnim({ kind: 'gabung', place: p, groups, before: s.blocks, after: r.blocks, dur: born1000 ? GABUNG_MS + 300 : fromQueue ? RAPIKAN_MS : GABUNG_MS, born1000 });
  nilaiStore.set({ blocks: r.blocks, note });
}

/** Gabung 10 → 1 in column p (one group). */
export function gabungAt(p: PlaceId) {
  if (isBusy()) return;
  doGabung(p, 1);
}

/** Pecah 1 → 10: the front block of column p into ten blocks of the column on its right. */
export function pecahAt(p: PlaceId) {
  if (isBusy()) return;
  const s = getNilai();
  const r = pecah(s.blocks, p);
  if (!r.ok) return refuse(r.reason, p);
  const q = lower(p)!;
  const n = totalOf(r.blocks);
  const note =
    p === 'ratusan'
      ? `1 lempeng ratusan dipecah menjadi 10 batang puluhan. Bilangannya tetap ${formatNumber(n)}: sekarang ada ${r.blocks.puluhan} puluhan di meja.`
      : `1 ${BLOCK_NAME[p].one} dipecah menjadi 10 ${BLOCK_NAME[q].many}. 1 ${PLACE[p].label.toLowerCase()} = 10 ${PLACE[q].label.toLowerCase()}, jadi bilangannya tetap ${formatNumber(n)}.`;
  startAnim({ kind: 'pecah', place: p, groups: 1, before: s.blocks, after: r.blocks, dur: PECAH_MS, born1000: false });
  nilaiStore.set({ blocks: r.blocks, note });
}

/** Rapikan: regroup every column (right to left) to the standard form, animated step by step. */
export function rapikan() {
  if (isBusy()) return;
  const s = getNilai();
  const steps = regroupSteps(s.blocks);
  if (!steps.length) {
    const n = totalOf(s.blocks);
    say(`Meja sudah rapi: tiap kolom paling banyak 9 blok. ${formatNumber(n)} = ${expandedForm(n)}.`);
    return;
  }
  nilaiFx.set({ queue: steps.slice(1).map((x) => ({ place: x.place, groups: x.groups })) });
  doGabung(steps[0].place, steps[0].groups, true);
}

export function setMode(mode: NilaiMode) {
  const notes: Record<NilaiMode, string> = {
    tambah: 'Mode Tambah: ketuk kolom untuk menambah 1 blok. Seret blok keluar dari kertas untuk mengambilnya.',
    gabung: 'Mode Gabung: ketuk kolom yang punya 10 blok atau lebih. 10 blok akan menyatu menjadi 1 blok di kolom kirinya.',
    pecah: 'Mode Pecah: ketuk sebuah lempeng atau batang. 1 blok akan pecah menjadi 10 blok kecil di kolom kanannya.',
  };
  nilaiStore.set({ mode, note: notes[mode] });
}

/** Kaca Pembesar: look at one digit of the number (toggle). */
export function setFocus(p: PlaceId | null) {
  const s = getNilai();
  const next = s.focus === p ? null : p;
  if (!next) return nilaiStore.set({ focus: null });
  const n = totalOf(s.blocks);
  const d = digitInfo(n, next);
  const onTable = s.blocks[next];
  let note =
    d.digit === 0
      ? `Angka 0 ada di tempat ${d.placeLabel.toLowerCase()}. Artinya tidak ada ${d.placeLabel.toLowerCase()} yang tersisa, nilainya 0.`
      : `Angka ${d.digit} ada di tempat ${d.placeLabel.toLowerCase()}, jadi nilainya ${d.digit} × ${formatNumber(PLACE[next].value)} = ${formatNumber(d.value)}.`;
  if (onTable !== d.digit) note += ` Di meja ada ${onTable} ${BLOCK_NAME[next].many}; tekan Rapikan supaya sama dengan angkanya.`;
  nilaiStore.set({ focus: next, note });
}

/** Put a number on the table (standard form, or a custom block set). */
export function loadBlocks(b: Blocks, note?: string) {
  stopAnim();
  const n = totalOf(b);
  nilaiStore.set({ blocks: b, focus: null, note: note ?? `Bilangan ${formatNumber(n)} disusun di meja: ${presetWords(b)}.` });
  autoSay(n);
}

export function loadNumber(n: number) {
  loadBlocks(standardOf(Math.max(0, Math.min(1000, n))));
}

function presetWords(b: Blocks): string {
  const n = totalOf(b);
  if (n === 1000 && b.ribuan === 1) return '1 kubus ribuan, yaitu seribu';
  const parts = (['ratusan', 'puluhan', 'satuan'] as PlaceId[]).map((p) => `${b[p]} ${p}`);
  const zero = (['ratusan', 'puluhan'] as PlaceId[]).find((p) => b[p] === 0 && n > PLACE[p].value);
  return parts.join(', ') + (zero ? `. Kolom ${zero} kosong, jadi angkanya 0` : '');
}

export function resetNilai() {
  stopAnim();
  nilaiStore.set({ ...initial });
}

registerReset('nilai', resetNilai);
