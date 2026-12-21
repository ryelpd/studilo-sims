import { createStore } from './createStore';
import { LIMIT_TEXT, getUi, notify, registerReset, type BendaId } from './uiStore';
import { autoSay } from '../math/speech';
import { PLACE, digitInfo, expandedForm, type PlaceId } from '../math/bilangan';
import { addBlock, gabung, higher, isStandard, pecah, regroupSteps, removeBlock, setCount, standardOf, swapInfo, tensOnes, totalOf, type Blocks, type Refusal, type Result } from '../math/nilai';

/* ============================================================================
 * Modul 3 — Lab Nilai Tempat (Puluhan & Satuan, + kolom khusus 100).
 * `nilaiStore` (persisted): the items in each column, the tool mode, the
 * Kaca Pembesar focus, the last digit swap and the "Apa yang Terjadi?" note.
 * `nilaiFx` (not persisted): the running Gabung / Pecah / Tukar animation
 * (the scene draws it from `before` → `after`), a queue for Rapikan, wiggles.
 * The items change at the START of an animation; the scene hides the
 * arriving items until the flight lands, so the store is always consistent.
 * ========================================================================== */

export type NilaiMode = 'tambah' | 'gabung' | 'pecah';

export interface NilaiState {
  blocks: Blocks;
  mode: NilaiMode;
  focus: PlaceId | null;
  /** last Tukar Posisi Digit (shown while the table still holds `to`) */
  swap: { from: number; to: number } | null;
  note: string;
}

const START: Blocks = { ratusan: 0, puluhan: 5, satuan: 7 };
const HELLO = 'Ini bilangan 57: 5 puluhan dan 7 satuan. Ketuk kolom atau tombol + untuk menambah. Ketuk satu angka di atas untuk memakai Kaca Pembesar.';

const initial: NilaiState = { blocks: START, mode: 'tambah', focus: null, swap: null, note: HELLO };

export const nilaiStore = createStore<NilaiState>(initial, 'ratuslab2d_nilai_v1', (s) => ({ blocks: s.blocks, mode: s.mode, focus: s.focus, swap: s.swap, note: s.note }));
export const useNilai = nilaiStore.use;
export const getNilai = nilaiStore.get;

export interface FxAnim {
  id: number;
  kind: 'gabung' | 'pecah' | 'tukar';
  place: PlaceId;
  groups: number;
  before: Blocks;
  after: Blocks;
  t0: number;
  dur: number;
  /** 10 puluhan became 1 ratusan: the birth of 100 */
  born100: boolean;
}

export interface FxState {
  anim: FxAnim | null;
  queue: Array<{ place: PlaceId; groups: number }>;
  wiggle: { place: PlaceId; at: number } | null;
  /** last time 100 was born (for the celebration slip) */
  born: number;
}

export const nilaiFx = createStore<FxState>({ anim: null, queue: [], wiggle: null, born: 0 });
export const useFx = nilaiFx.use;

export const GABUNG_MS = 1600;
export const RAPIKAN_MS = 1150;
export const PECAH_MS = 1450;
export const TUKAR_MS = 1900;

/* ------------------------------------------------------------ benda words */

const ONE: Record<BendaId, Record<PlaceId, string>> = {
  stik: { satuan: 'stik', puluhan: 'ikat stik', ratusan: 'ikat besar' },
  kelereng: { satuan: 'kelereng', puluhan: 'kantong kelereng', ratusan: 'toples kelereng' },
  kancing: { satuan: 'kancing', puluhan: 'kartu kancing', ratusan: 'tumpukan kartu' },
  blok: { satuan: 'kubus satuan', puluhan: 'batang puluhan', ratusan: 'lempeng ratusan' },
};

/** "ikat stik", "kantong kelereng" … for the current benda. */
export const itemName = (p: PlaceId, benda: BendaId = getUi().benda) => ONE[benda][p];

/** Short unit word on a mat: "1 ikat = 10 stik". */
export function unitLine(p: PlaceId, benda: BendaId): string {
  const one = ONE[benda];
  if (p === 'satuan') return `1 ${one.satuan} = 1`;
  if (p === 'puluhan') return `1 ${one.puluhan.split(' ')[0]} = 10 ${one.satuan.split(' ')[0]}`;
  return `1 ${one.ratusan.split(' ')[0]} = 10 ${one.puluhan.split(' ')[0]}`;
}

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
  nilaiFx.set({ anim, ...(a.born100 ? { born: Date.now() + a.dur } : {}) });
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
  const label = PLACE[p].label.toLowerCase();
  wiggle(p);
  switch (reason) {
    case 'limit':
      notify(LIMIT_TEXT);
      say('Batas meja kita sampai 100. Benda itu tidak muat lagi, jadi bilangannya tetap. Coba ambil benda lain dulu.');
      break;
    case 'khusus':
      say('Kolom Ratusan adalah kolom khusus untuk 100. Kolom ini terisi kalau 10 puluhan digabung menjadi 1 ratusan.');
      break;
    case 'full':
      if (p === 'satuan') {
        notify('Satuannya sudah banyak. Gabung 10 dulu, ya!');
        say('Kolom satuan sudah penuh. Gabungkan 10 satuan menjadi 1 puluhan supaya ada tempat lagi.');
      } else say(`Kolom ${label} sudah penuh.`);
      break;
    case 'need10': {
      const n = getNilai().blocks[p];
      say(`Untuk menggabung perlu 10 ${label}. Sekarang baru ${n}, tambah ${10 - n} lagi ya!`);
      break;
    }
    case 'top':
      say('100 adalah batas meja kita. Kolom Ratusan tidak digabung lagi.');
      break;
    case 'bottom':
      say(`1 ${itemName('satuan')} sudah benda yang paling kecil. Ia tidak bisa dipecah lagi.`);
      break;
    case 'empty':
      say(`Kolom ${label} masih kosong. Tambah dulu, ya.`);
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
  if (isBusy()) return;
  const s = getNilai();
  const b = commit(addBlock(s.blocks, p, k), p);
  if (!b) return;
  const n = totalOf(b);
  let note = `Kamu menambah ${k} ${itemName(p)}. Nilainya ${PLACE[p].value * k}, jadi bilangannya sekarang ${n}.`;
  if (p === 'satuan' && b.satuan === 10) note = `Ada 10 satuan sekarang! Tombol "Gabung Jadi 1 Puluhan" menyala. 10 satuan = 1 puluhan.`;
  if (p === 'puluhan' && b.puluhan === 10) note = 'Ada 10 puluhan! Tekan "Gabung Jadi 100": 10 puluhan = 1 ratusan = seratus.';
  if (p === 'ratusan') note = 'Kamu menaruh 1 ratusan. Itu sama dengan 10 puluhan, yaitu 100 (seratus).';
  nilaiStore.set({ blocks: b, note });
  autoSay(n);
}

export function removeAt(p: PlaceId, k = 1) {
  if (isBusy()) return;
  const s = getNilai();
  const b = commit(removeBlock(s.blocks, p, k), p);
  if (!b) return;
  const n = totalOf(b);
  nilaiStore.set({ blocks: b, note: `Kamu mengambil ${k} ${itemName(p)}. Bilangannya berkurang ${PLACE[p].value * k}, sekarang ${n}.` });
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
  const born100 = q === 'ratusan';
  const n = totalOf(r.blocks);
  let note: string;
  if (born100) note = `Wah! 10 ${itemName('puluhan')} digabung menjadi 1 ${itemName('ratusan')}. Inilah 100 (seratus): 10 puluhan = 1 ratusan.`;
  else note = `10 ${itemName('satuan')} digabung menjadi 1 ${itemName('puluhan')}. 10 satuan = 1 puluhan, jadi bilangannya tetap ${n}!`;
  if (fromQueue && isStandard(r.blocks) && !born100) note = `Meja sudah rapi! Satuannya kini kurang dari 10. Bentuk bakunya: ${n} = ${expandedForm(n)}.`;
  startAnim({ kind: 'gabung', place: p, groups, before: s.blocks, after: r.blocks, dur: born100 ? GABUNG_MS + 300 : fromQueue ? RAPIKAN_MS : GABUNG_MS, born100 });
  nilaiStore.set({ blocks: r.blocks, note });
}

/** Gabung 10 → 1 in column p (one group). */
export function gabungAt(p: PlaceId) {
  if (isBusy()) return;
  doGabung(p, 1);
}

/** Gabung where it is possible (satuan first): for the dock. */
export function gabungAny() {
  const b = getNilai().blocks;
  if (b.satuan >= 10) return gabungAt('satuan');
  if (b.puluhan >= 10) return gabungAt('puluhan');
  say(`Gabung perlu 10 benda dalam satu kolom. Sekarang ada ${b.satuan} satuan dan ${b.puluhan} puluhan. Tambah satuan sampai 10, ya!`);
}

/** Pecah 1 → 10: the last item of column p into ten items of the column on its right. */
export function pecahAt(p: PlaceId) {
  if (isBusy()) return;
  const s = getNilai();
  const r = pecah(s.blocks, p);
  if (!r.ok) return refuse(r.reason, p);
  const n = totalOf(r.blocks);
  const note =
    p === 'ratusan'
      ? `1 ${itemName('ratusan')} dibuka menjadi 10 ${itemName('puluhan')}. Bilangannya tetap 100 = 10 puluhan.`
      : `1 ${itemName('puluhan')} dipecah menjadi 10 ${itemName('satuan')}. Bilangannya tetap ${n} = ${r.blocks.puluhan} puluhan + ${r.blocks.satuan} satuan.`;
  startAnim({ kind: 'pecah', place: p, groups: 1, before: s.blocks, after: r.blocks, dur: PECAH_MS, born100: false });
  nilaiStore.set({ blocks: r.blocks, note });
}

/** Pecah where it is possible (puluhan first, then the 100): for the dock. */
export function pecahAny() {
  const b = getNilai().blocks;
  if (b.puluhan > 0) return pecahAt('puluhan');
  if (b.ratusan > 0) return pecahAt('ratusan');
  say('Belum ada puluhan untuk dipecah. Tambah 1 puluhan dulu, ya.');
}

/** Rapikan: regroup every column (right to left) to the standard form, animated step by step. */
export function rapikan() {
  if (isBusy()) return;
  const s = getNilai();
  const steps = regroupSteps(s.blocks);
  if (!steps.length) {
    const n = totalOf(s.blocks);
    say(`Meja sudah rapi: satuannya kurang dari 10. ${n} = ${expandedForm(n)}.`);
    return;
  }
  nilaiFx.set({ queue: steps.slice(1).map((x) => ({ place: x.place, groups: x.groups })) });
  doGabung(steps[0].place, steps[0].groups, true);
}

/** Tukar Posisi Digit: 38 ↔ 83 (the table is rebuilt in standard form). */
export function tukarDigit() {
  if (isBusy()) return;
  const s = getNilai();
  const n = totalOf(s.blocks);
  const info = swapInfo(n);
  if (!info) {
    say('100 punya tiga angka (1, 0, 0). Tukar Digit dipakai untuk bilangan dua angka, misalnya 38 dan 83.');
    wiggle('ratusan');
    return;
  }
  if (info.same) {
    say(n < 10 ? `Coba lihat lagi: ${n} sama dengan 0${n}. Tukar dulu jadi ${info.to}.` : `Kedua angkanya sama (${n}), jadi setelah ditukar bilangannya tetap ${n}.`);
    wiggle('puluhan');
    return;
  }
  const after = standardOf(info.to);
  const bigger = info.to > n;
  const note = `${n} = ${tensOnes(n)}. Setelah ditukar: ${info.to} = ${tensOnes(info.to)}. Puluhannya berubah dari ${Math.floor(n / 10)} menjadi ${Math.floor(info.to / 10)}, jadi bilangannya ${bigger ? 'jauh lebih besar' : 'jauh lebih kecil'} (beda ${info.diff}).`;
  startAnim({ kind: 'tukar', place: 'puluhan', groups: 1, before: s.blocks, after, dur: TUKAR_MS, born100: false });
  nilaiStore.set({ blocks: after, swap: { from: n, to: info.to }, focus: null, note });
  autoSay(info.to);
}

export function setMode(mode: NilaiMode) {
  const notes: Record<NilaiMode, string> = {
    tambah: 'Mode Tambah: ketuk kolom untuk menambah 1 benda. Seret benda keluar dari kertas untuk mengambilnya.',
    gabung: 'Mode Gabung: ketuk kolom yang punya 10 benda. 10 benda akan menyatu menjadi 1 di kolom kirinya.',
    pecah: 'Mode Pecah: ketuk satu puluhan. 1 puluhan akan pecah menjadi 10 satuan di kolom kanannya.',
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
  const lbl = d.placeLabel.toLowerCase();
  let note =
    d.digit === 0
      ? `Angka 0 ada di tempat ${lbl}. Artinya tidak ada ${lbl} yang tersisa, nilainya 0.`
      : `Angka ${d.digit} ada di tempat ${lbl}, jadi nilainya ${d.digit} × ${PLACE[next].value} = ${d.value}.`;
  if (onTable !== d.digit) note += ` Di meja ada ${onTable} ${lbl}; tekan Rapikan supaya sama dengan angkanya.`;
  nilaiStore.set({ focus: next, note });
}

/** Put a number on the table (standard form, or a custom set). */
export function loadBlocks(b: Blocks, note?: string) {
  stopAnim();
  const n = totalOf(b);
  nilaiStore.set({ blocks: b, focus: null, note: note ?? presetNote(b) });
  autoSay(n);
}

export function loadNumber(n: number) {
  loadBlocks(standardOf(Math.max(0, Math.min(100, n))));
}

function presetNote(b: Blocks): string {
  const n = totalOf(b);
  if (n === 100) return 'Bilangan 100 (seratus) di meja: 1 ratusan. Ketuk tanda pecah untuk membukanya menjadi 10 puluhan.';
  if (n < 10) return `Bilangan ${n} di meja: 0 puluhan dan ${n} satuan. Kolom puluhan kosong, jadi cukup ditulis satu angka.`;
  if (b.satuan === 0) return `Bilangan ${n} di meja: ${b.puluhan} puluhan dan 0 satuan. Kolom satuan kosong, jadi angka satuannya 0.`;
  return `Bilangan ${n} di meja: ${b.puluhan} puluhan dan ${b.satuan} satuan. ${n} = ${expandedForm(n)}.`;
}

export function resetNilai() {
  stopAnim();
  nilaiStore.set({ ...initial });
}

registerReset('nilai', resetNilai);
