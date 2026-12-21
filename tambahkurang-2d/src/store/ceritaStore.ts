import { createStore } from './createStore';
import { LIMIT_TEXT, notify, registerReset } from './uiStore';
import { sayNext, sayText } from '../math/speech';
import {
  SCENES,
  STORIES,
  actedAsStory,
  chooseSpoken,
  countNow,
  countSpoken,
  nextActor,
  noneLeftSpoken,
  retellSpoken,
  sentenceOf,
  sentenceSpoken,
  storyAt,
  toggleMoved,
  type SceneId,
  type Sign,
  type Story,
} from '../math/cerita';
import { MAX, numberWord } from '../math/hitung';

/* ============================================================================
 * Modul 4 state: the scene, the story picked in each scene, the 3-step guided
 * flow (Dengarkan · Pilih + / − & peragakan · Tulis hasil & simpan), what the
 * child acted out, the chosen number card and the name for the story card.
 * ========================================================================== */

export type Step = 1 | 2 | 3;

export interface CeritaState {
  scene: SceneId;
  pick: Record<SceneId, number>;
  step: Step;
  sign: Sign | null;
  /** actor ids the child moved, in order */
  moved: number[];
  /** number card chosen in step 3 */
  result: number | null;
  /** the child wrote on the finger pad */
  wrote: boolean;
  /** bump to wipe the finger pad */
  padKey: number;
  /** finger pad overlay on the stage */
  padOpen: boolean;
  guide: boolean;
  name: string;
}

const initial: CeritaState = {
  scene: 'dahan',
  pick: { dahan: 0, bekal: 0, taman: 0 },
  step: 1,
  sign: null,
  moved: [],
  result: null,
  wrote: false,
  padKey: 0,
  padOpen: false,
  guide: false,
  name: '',
};

export const ceritaStore = createStore<CeritaState>(initial, 'tambahkurang_cerita_v1', (s) => ({
  scene: s.scene,
  pick: s.pick,
  step: s.step,
  sign: s.sign,
  moved: s.moved,
  result: s.result,
  guide: s.guide,
  name: s.name,
}));

export const useCerita = ceritaStore.use;
export const getCerita = ceritaStore.get;
const set = ceritaStore.set;

export const currentStory = (s: CeritaState = getCerita()): Story => storyAt(s.scene, s.pick[s.scene] ?? 0);

/** Wipe the acting, the result and the pad (new story / new scene). */
const fresh = (s: CeritaState): Partial<CeritaState> => ({ step: 1, sign: null, moved: [], result: null, wrote: false, padKey: s.padKey + 1, padOpen: false });

export function setScene(scene: SceneId) {
  if (!SCENES.includes(scene)) return;
  set((s) => ({ ...fresh(s), scene }));
  sayText(currentStory().spoken);
}

export function pickStory(i: number) {
  set((s) => ({ ...fresh(s), pick: { ...s.pick, [s.scene]: ((i % STORIES[s.scene].length) + STORIES[s.scene].length) % STORIES[s.scene].length } }));
  sayText(currentStory().spoken);
}

export function nextStory() {
  const s = getCerita();
  pickStory((s.pick[s.scene] ?? 0) + 1);
}

export function readStory() {
  sayText(currentStory().spoken);
}

export function setStep(step: Step) {
  set({ step });
  const s = getCerita();
  const st = currentStory(s);
  if (step === 1) sayText(st.spoken);
  else if (step === 2) sayText(s.sign ? 'Peragakan ceritanya di gambar.' : 'Bertambah atau berkurang? Pilih tanda tambah atau tanda kurang.');
  else sayText(`Berapa ${st.noun} sekarang? Tulis angkanya, atau pilih kartu angka.`);
}

export function chooseSign(sign: Sign) {
  const st = currentStory();
  set({ sign, moved: [], step: 2, result: null });
  sayText(chooseSpoken(st, sign));
}

function afterMove(prevCount: number) {
  const s = getCerita();
  const st = currentStory(s);
  const n = countNow(st, s.sign, s.moved);
  if (n === prevCount) return;
  sayText(countSpoken(st, n));
  if (actedAsStory(st, s.sign, s.moved)) sayNext(`${sentenceSpoken(sentenceOf(st, s.sign, s.moved))}.`);
}

/** Tap / drop on an actor in the picture. */
export function toggleActor(id: number) {
  const s = getCerita();
  if (!s.sign) {
    notify('Pilih dulu: bertambah (+) atau berkurang (−)?');
    sayText('Pilih dulu: bertambah atau berkurang?');
    return;
  }
  const st = currentStory(s);
  const before = countNow(st, s.sign, s.moved);
  const moved = toggleMoved(st, s.sign, s.moved, id);
  if (moved.length === s.moved.length && moved.every((m, i) => m === s.moved[i])) {
    // a start actor in "+" mode: just count it aloud
    sayText(countSpoken(st, before));
    return;
  }
  set({ moved, step: 2 });
  afterMove(before);
}

/** Dock / panel "+" and "−": the first press chooses the sign, the next presses act one step. */
export function act(sign: Sign) {
  const s = getCerita();
  if (s.sign !== sign) return chooseSign(sign);
  const st = currentStory(s);
  const id = nextActor(st, sign, s.moved);
  const count = countNow(st, s.sign, s.moved);
  if (id === null) {
    const t = noneLeftSpoken(st, sign, count);
    notify(sign === '+' && count >= MAX ? LIMIT_TEXT : t);
    sayText(t);
    return;
  }
  set({ moved: [...s.moved, id], step: 2 });
  afterMove(count);
}

export function pickResult(n: number) {
  const s = getCerita();
  const st = currentStory(s);
  const count = countNow(st, s.sign, s.moved);
  set({ result: n, step: 3 });
  if (n === count) {
    sayText(`${numberWord(n)}.`);
    if (s.sign) sayNext(`${sentenceSpoken(sentenceOf(st, s.sign, s.moved))}.`);
  } else {
    sayText(`${numberWord(n)}. Ayo hitung ${st.noun} di gambar bersama-sama.`);
    for (let i = 1; i <= count; i++) sayNext(numberWord(i));
  }
}

export function markWrote() {
  if (!getCerita().wrote) set({ wrote: true, step: 3 });
}

export function clearPad() {
  set((s) => ({ padKey: s.padKey + 1, wrote: false }));
}

export const openPad = (open: boolean) => set({ padOpen: open, ...(open ? { step: 3 as Step } : {}) });
export const toggleGuide = () => set((s) => ({ guide: !s.guide }));
export const setName = (name: string) => set({ name: name.slice(0, 28) });

/** "Bacakan Ceritaku". */
export function retell() {
  const s = getCerita();
  sayText(retellSpoken(currentStory(s), s.sign, s.moved));
}

export function resetCerita() {
  set((s) => ({ ...fresh(s) }));
}

registerReset('cerita', resetCerita);
