import { createStore } from './createStore';
import { LIMIT_TEXT, notify, registerReset } from './uiStore';
import { MAX, numberWord } from '../math/hitung';
import { canSpeak, sayNext, sayText } from '../math/speech';
import { TEMAS, type TemaId } from '../components/kit/sticker';
import { addToPan, compare, jumpSentence, panTotal, removeFromPan, roomLeft, type Kind, type Pan, type PanSide } from '../math/lompat';

/* ============================================================================
 * Modul 2 state: 2A Katak Lompat Maju (start stone, hops done, hops still
 * queued for the frog, "+ berapa") and 2B Timbangan = (two pans with a
 * colour-A and a colour-B group each, the theme). Narration lives with the actions so HUD and scene share it.
 * ========================================================================== */

export type LompatMode = 'lompat' | 'timbang';

export interface LompatState {
  mode: LompatMode;
  /** 2A: stone the frog starts on (0–10) */
  start: number;
  /** 2A: hops already landed */
  hops: number;
  /** 2A: hops still to do (the frog animates them one by one) */
  queue: number;
  /** 2A: "+ berapa" for Lompat! */
  plan: number;
  /** nonce: the +1 button bounces softly at ten */
  bump: number;
  /** 2B pans */
  L: Pan;
  R: Pan;
  tema: TemaId;
  /** 2B: time of the last "Cek =" (counting badges + glow) */
  checkAt: number;
  /** 2B: pan that bounced at ten */
  panBump: { side: PanSide; at: number } | null;
  /** Papan Tulis Jari */
  pad: boolean;
  guide: boolean;
  clearAt: number;
}

const initial: LompatState = {
  mode: 'lompat',
  start: 4,
  hops: 0,
  queue: 0,
  plan: 3,
  bump: 0,
  L: { a: 4, b: 0 },
  R: { a: 3, b: 1 },
  tema: 'apel',
  checkAt: 0,
  panBump: null,
  pad: false,
  guide: true,
  clearAt: 0,
};

export const lompatStore = createStore<LompatState>(initial, 'tambahkurang_lompat_v1', (s) => ({
  mode: s.mode,
  start: s.start,
  hops: s.hops,
  plan: s.plan,
  L: s.L,
  R: s.R,
  tema: s.tema,
  guide: s.guide,
}));
// a reload never resumes a half-done jump
lompatStore.set((s) => ({
  queue: 0,
  hops: Math.min(s.hops, MAX - s.start),
}));

export const useLompat = lompatStore.use;
const set = lompatStore.set;
const get = lompatStore.get;

registerReset('lompat', () => set({ ...initial, mode: get().mode }));

export const setMode = (mode: LompatMode) => {
  set({ mode });
  sayText(mode === 'lompat' ? 'Katak lompat maju. Ketuk tambah satu!' : 'Timbangan sama dengan. Isi kedua piringan.');
};

/* ------------------------------------------------------------------ speech helpers */

let finalTimer = 0;
/** Speak `text` (and remember it for Putar Ulang) once the queued counting words are done. */
function sayWhenQuiet(text: string) {
  window.clearTimeout(finalTimer);
  const t0 = Date.now();
  const tick = () => {
    const busy = canSpeak() && (speechSynthesis.speaking || speechSynthesis.pending);
    if (busy && Date.now() - t0 < 8000) finalTimer = window.setTimeout(tick, 160);
    else sayText(text);
  };
  finalTimer = window.setTimeout(tick, 260);
}

function limit() {
  set((s) => ({ bump: s.bump + 1 }));
  notify(LIMIT_TEXT);
  sayText(LIMIT_TEXT);
}

/* ------------------------------------------------------------------ 2A actions */

export const isJumping = (s: LompatState = get()) => s.queue > 0;

export function setStart(n: number) {
  const s = get();
  if (isJumping(s)) return;
  const start = Math.max(0, Math.min(MAX, Math.round(n)));
  window.clearTimeout(finalTimer);
  set({ start, hops: 0, plan: Math.max(1, Math.min(s.plan, MAX - start)) });
  sayText(`Katak mulai di batu ${numberWord(start)}.`);
}

export function setPlan(n: number) {
  const s = get();
  set({ plan: Math.max(1, Math.min(MAX - s.start || 1, Math.round(n))) });
  sayText(`Lompat ${numberWord(get().plan)} kali.`);
}

/** +1: one more hop (queued behind a hop in progress). */
export function plusOne() {
  const s = get();
  if (roomLeft(s.start, s.hops + s.queue) <= 0) return limit();
  window.clearTimeout(finalTimer);
  if (s.hops === 0 && s.queue === 0) sayText(`${numberWord(s.start)}…`);
  set({ queue: s.queue + 1 });
}

/** Lompat!: from the start stone, hop "+ berapa" times. */
export function lompat() {
  const s = get();
  if (isJumping(s)) return;
  const n = Math.min(s.plan, MAX - s.start);
  if (n <= 0) return limit();
  window.clearTimeout(finalTimer);
  set({ hops: 0, queue: n });
  sayText(`${numberWord(s.start)}…`);
}

export function mulaiLagi() {
  const s = get();
  window.clearTimeout(finalTimer);
  set({ hops: 0, queue: 0 });
  sayText(`Katak kembali ke batu ${numberWord(s.start)}.`);
}

/** Called by the scene when the frog lands on the next stone. */
export function landed() {
  const s = get();
  const hops = s.hops + 1;
  const queue = Math.max(0, s.queue - 1);
  set({ hops, queue });
  sayNext(numberWord(s.start + hops));
  if (queue === 0) sayWhenQuiet(jumpSentence(s.start, hops).spoken);
}

/* ------------------------------------------------------------------ 2B actions */

const panName = (side: PanSide) => (side === 'L' ? 'kiri' : 'kanan');

export function addPan(side: PanSide, kind: Kind) {
  const s = get();
  const next = addToPan(s[side], kind);
  if (!next) {
    set({ panBump: { side, at: Date.now() } });
    notify(LIMIT_TEXT);
    sayText(LIMIT_TEXT);
    return;
  }
  set({ [side]: next } as Partial<LompatState>);
  sayText(numberWord(panTotal(next)));
}

export function removePan(side: PanSide, i?: number) {
  const s = get();
  if (panTotal(s[side]) === 0) return;
  const next = removeFromPan(s[side], i);
  set({ [side]: next } as Partial<LompatState>);
  sayText(`${panName(side)} ${numberWord(panTotal(next))}`);
}

export function setPanKind(side: PanSide, kind: Kind, n: number) {
  const s = get();
  const p = s[side];
  const other = kind === 'a' ? p.b : p.a;
  const v = Math.max(0, Math.min(MAX - other, Math.round(n)));
  if (Math.round(n) > MAX - other) {
    set({ panBump: { side, at: Date.now() } });
    notify(LIMIT_TEXT);
    sayText(LIMIT_TEXT);
    return;
  }
  const next = { ...p, [kind]: v };
  set({ [side]: next } as Partial<LompatState>);
  sayText(`${panName(side)} ${numberWord(panTotal(next))}`);
}

export function kosongkan() {
  set({ L: { a: 0, b: 0 }, R: { a: 0, b: 0 }, checkAt: 0 });
  sayText('Piringan dikosongkan.');
}

export function cekSama() {
  const s = get();
  set({ checkAt: Date.now() });
  sayText(compare(s.L, s.R).spoken);
}

export function nextTema() {
  const s = get();
  const tema = TEMAS[(TEMAS.indexOf(s.tema) + 1) % TEMAS.length];
  set({ tema });
}


/* ------------------------------------------------------------------ finger pad */

export const togglePad = () => set((s) => ({ pad: !s.pad }));
export const toggleGuide = () => set((s) => ({ guide: !s.guide }));
export const clearPad = () => set({ clearAt: Date.now() });
