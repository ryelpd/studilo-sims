import { createStore } from './createStore';
import { notify, registerReset } from './uiStore';
import { TEMA, TEMAS, type TemaId } from '../components/kit/sticker';
import { cleanTaken, countBackWords, frogTrail, nextToTake, reverseSpoken, selisih, selisihSpoken, takeSpoken } from '../math/kurang';
import { MAX, addSpoken, clamp, numberWord, subSpoken } from '../math/hitung';
import { sayNext, sayText } from '../math/speech';

/* ============================================================================
 * Modul 3 state: 3A Petik & Ambil, 3B Katak Lompat Mundur, 3C Bandingkan
 * Barisan. Persisted as `tambahkurang_kurang_v1`. Actions narrate in id-ID.
 * ========================================================================== */

export type KurangLab = 'ambil' | 'katak' | 'banding';

export interface KurangState {
  lab: KurangLab;
  tema: TemaId;
  /* 3A */
  start: number;
  /** tray slots moved to the basket, in the order they were taken */
  taken: number[];
  /** kebalikan (− ↔ +): taken objects are back on the tray, "5 + 3 = 8" shown */
  balikA: boolean;
  /* 3B */
  frogStart: number;
  hops: number;
  hopBy: number;
  /** each Lompat / −1 press starts a run: the stage snaps the frog to stone
   *  `runFrom` (null: from where it is) and hops to the target stone */
  runId: number;
  runFrom: number | null;
  balikB: boolean;
  /* 3C */
  top: number;
  bottom: number;
  lined: boolean;
  pairId: number;
  balikC: boolean;
  /* inspector */
  pad: boolean;
  padGuide: boolean;
  padClear: number;
}

const initial: KurangState = {
  lab: 'ambil',
  tema: 'apel',
  start: 8,
  taken: [],
  balikA: false,
  frogStart: 8,
  hops: 0,
  hopBy: 3,
  runId: 0,
  runFrom: null,
  balikB: false,
  top: 8,
  bottom: 5,
  lined: false,
  pairId: 0,
  balikC: false,
  pad: false,
  padGuide: true,
  padClear: 0,
};

const store = createStore<KurangState>(initial, 'tambahkurang_kurang_v1', (s) => ({
  lab: s.lab,
  tema: s.tema,
  start: s.start,
  taken: s.taken,
  balikA: s.balikA,
  frogStart: s.frogStart,
  hops: s.hops,
  hopBy: s.hopBy,
  balikB: s.balikB,
  top: s.top,
  bottom: s.bottom,
  lined: s.lined,
  balikC: s.balikC,
  padGuide: s.padGuide,
}));

// sanitise whatever came from storage
{
  const s = store.get();
  const start = clamp(s.start, 1, MAX);
  const frogStart = clamp(s.frogStart);
  store.set({ start, taken: cleanTaken(s.taken ?? [], start), frogStart, hops: clamp(s.hops, 0, frogStart), runFrom: null, hopBy: clamp(s.hopBy, 1, MAX), tema: TEMA[s.tema] ? s.tema : 'apel' });
}

export const useKurang = store.use;
export const getKurang = store.get;
export const setKurang = store.set;

registerReset('kurang', () => {
  const { lab, tema } = store.get();
  store.set({ ...initial, lab, tema, runId: store.get().runId + 1, pairId: store.get().pairId + 1 });
});

export function setLab(lab: KurangLab) {
  store.set({ lab });
}

export function cycleTema() {
  const t = TEMAS[(TEMAS.indexOf(store.get().tema) + 1) % TEMAS.length];
  store.set({ tema: t });
  sayText(`Sekarang kita pakai ${TEMA[t].name.toLowerCase()}.`);
}

/* ---------------------------------------------------------------- 3A --- */

export function setStart(n: number) {
  const start = clamp(n, 1, MAX);
  store.set({ start, taken: [], balikA: false });
  sayText(`Ada ${numberWord(start)} ${TEMA[store.get().tema].aName} di nampan.`);
}

/** Take one tray slot (or the next one) into the basket. */
export function takeSlot(i?: number) {
  let s = store.get();
  if (s.balikA) {
    store.set({ balikA: false, taken: [] });
    s = store.get();
  }
  const slot = i ?? nextToTake(s.taken, s.start);
  if (slot === null || s.taken.includes(slot) || slot >= s.start) {
    if (slot === null) {
      notify('Nampannya sudah habis!');
      sayText('Nampannya sudah habis. Tidak ada lagi yang bisa diambil.');
    }
    return;
  }
  const taken = [...s.taken, slot];
  store.set({ taken });
  sayText(takeSpoken(s.start, taken.length));
}

/** Put a taken object back on the tray (the last one by default). */
export function returnSlot(i?: number) {
  const s = store.get();
  if (s.balikA || !s.taken.length) return;
  const slot = i ?? s.taken[s.taken.length - 1];
  const taken = s.taken.filter((x) => x !== slot);
  store.set({ taken });
  sayText(`Dikembalikan satu. ${takeSpoken(s.start, taken.length)}`);
}

/* ---------------------------------------------------------------- 3B --- */

export function setFrogStart(n: number) {
  const frogStart = clamp(n);
  const s = store.get();
  store.set({ frogStart, hops: 0, runFrom: frogStart, runId: s.runId + 1, balikB: false, hopBy: clamp(Math.min(s.hopBy, Math.max(1, frogStart)), 1, MAX) });
  sayText(`Katak di batu ${numberWord(frogStart)}.`);
}

export function setHopBy(n: number) {
  store.set({ hopBy: clamp(n, 1, MAX) });
}

function narrateRun(from: number, n: number) {
  sayText(numberWord(from));
  frogTrail(from, n).forEach((x) => sayNext(numberWord(x)));
}

/** −1: one more hop to the left from where the frog is. */
export function hopOne() {
  const s = store.get();
  const pos = s.frogStart - s.hops;
  if (s.balikB) {
    store.set({ balikB: false, runFrom: null, runId: s.runId + 1 });
    sayText(subSpoken(s.frogStart, s.hops));
    return;
  }
  if (pos <= 0) {
    notify('Katak sudah di nol!');
    sayText('Katak sudah di batu nol. Tidak bisa mundur lagi.');
    return;
  }
  store.set({ hops: s.hops + 1, runFrom: null, runId: s.runId + 1 });
  narrateRun(pos, 1);
  sayNext(subSpoken(s.frogStart, s.hops + 1));
}

/** Lompat Mundur!: from the start stone, hop back `hopBy` (stops softly at 0). */
export function hopRun() {
  const s = store.get();
  const n = Math.min(s.hopBy, s.frogStart);
  if (s.frogStart === 0) {
    notify('Katak sudah di nol!');
    sayText('Katak sudah di batu nol. Pindahkan katak ke batu lain dulu.');
    return;
  }
  store.set({ hops: n, runFrom: s.frogStart, runId: s.runId + 1, balikB: false });
  narrateRun(s.frogStart, n);
  sayNext(subSpoken(s.frogStart, n));
  if (n < s.hopBy) notify('Berhenti di nol.');
}

/** Kebalikan in 3B: the frog hops forward again (5 + 3 = 8). */
export function toggleBalikB() {
  const s = store.get();
  if (!s.hops) {
    notify('Lompat mundur dulu, ya.');
    sayText('Lompat mundur dulu, lalu coba kebalikannya.');
    return;
  }
  const on = !s.balikB;
  store.set({ balikB: on, runId: s.runId + 1, runFrom: null });
  const r = s.frogStart - s.hops;
  if (on) {
    sayText(numberWord(r));
    for (let i = 1; i <= s.hops; i++) sayNext(numberWord(r + i));
    sayNext(`${addSpoken(r, s.hops)}. Kebalikan dari ${subSpoken(s.frogStart, s.hops)}.`);
  } else sayText(subSpoken(s.frogStart, s.hops));
}

export function resetFrog() {
  const s = store.get();
  store.set({ hops: 0, runFrom: s.frogStart, runId: s.runId + 1, balikB: false });
  sayText(`Katak kembali ke batu ${numberWord(s.frogStart)}.`);
}

/* ---------------------------------------------------------------- 3C --- */

export function setTop(n: number) {
  store.set({ top: clamp(n), balikC: false });
  sayText(`Baris atas: ${numberWord(clamp(n))}.`);
}
export function setBottom(n: number) {
  store.set({ bottom: clamp(n), balikC: false });
  sayText(`Baris bawah: ${numberWord(clamp(n))}.`);
}

export function pairUp() {
  const s = store.get();
  const t = TEMA[s.tema];
  store.set({ lined: true, pairId: s.pairId + 1, balikC: false });
  sayText(`Kita pasangkan satu per satu.`);
  sayNext(selisihSpoken(s.top, s.bottom, t.aName, t.bName));
}

export function toggleBalikC() {
  const s = store.get();
  const d = selisih(s.top, s.bottom);
  if (!s.lined) {
    pairUp();
    return;
  }
  const on = !s.balikC;
  store.set({ balikC: on });
  if (!on) return sayText(subSpoken(d.big, d.small));
  if (d.extra === 0) return sayText('Sudah sama banyak. Tidak perlu ditambah.');
  sayText(`${addSpoken(d.small, d.extra)}. Kalau baris yang pendek ditambah ${numberWord(d.extra)}, jadi sama banyak.`);
}

export function unpair() {
  store.set({ lined: false, balikC: false, pairId: store.get().pairId + 1 });
  sayText('Barisnya diacak lagi. Mana yang lebih banyak?');
}

/* -------------------------------------------------------------- 3A ⇄ --- */

export function toggleBalikA() {
  const s = store.get();
  if (!s.taken.length) {
    notify('Ambil dulu, ya.');
    sayText('Ambil beberapa benda dulu, lalu coba kebalikannya.');
    return;
  }
  const on = !s.balikA;
  store.set({ balikA: on });
  sayText(on ? reverseSpoken(s.start, s.taken.length) : takeSpoken(s.start, s.taken.length));
}

export function restart() {
  const s = store.get();
  if (s.lab === 'ambil') {
    store.set({ taken: [], balikA: false });
    sayText(`Mulai lagi. Ada ${numberWord(s.start)} ${TEMA[s.tema].aName} di nampan.`);
  } else if (s.lab === 'katak') resetFrog();
  else unpair();
}

/* --------------------------------------------------------- inspector --- */

export const togglePad = () => store.set({ pad: !store.get().pad });
export const clearPad = () => store.set({ padClear: store.get().padClear + 1 });

/** The result number of the current sub-lab (for the finger pad guide). */
export function resultOf(s: KurangState) {
  if (s.lab === 'ambil') return s.balikA ? s.start : s.start - s.taken.length;
  if (s.lab === 'katak') return s.balikB ? s.frogStart : s.frogStart - s.hops;
  const d = selisih(s.top, s.bottom);
  return s.balikC ? d.big : d.extra;
}

export { countBackWords };
