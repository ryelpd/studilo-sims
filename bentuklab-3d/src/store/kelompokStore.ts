import { createStore } from './createStore';
import { registerReset } from './uiStore';
import { RULE_INFO, SETS, binInfo, fits, hintFor, placedSentence, podiumName, randomSizes, type Dir, type PodiumKind, type Rule } from '../math/kelompok';
import { sayText } from '../math/speech';

/* ============================================================================
 * Modul 4 state: 4A Rak Kelompok (rule + which bin each object is in) and
 * 4B Podium Urutkan (kind, sizes, which object stands in each place).
 * ========================================================================== */

export type KelompokSub = 'rak' | 'podium';

export interface KelompokState {
  sub: KelompokSub;
  /* 4A */
  rule: Rule;
  setIdx: number;
  /** uid → bin id (missing / null: on the table) */
  placed: Record<string, string | null>;
  selected: string | null;
  /** object that just wobbled (did not fit) and when */
  wobble: { uid: string; at: number } | null;
  rakNote: string;
  /* 4B */
  kind: PodiumKind;
  count: number;
  seed: number;
  sizes: number[];
  dir: Dir;
  lines: boolean;
  /** place index → object index (null: empty) */
  slots: Array<number | null>;
  pick: number | null;
}

const RAK_NOTE = 'Pilih aturan di bawah, lalu seret benda ke rak. Bisa juga: ketuk benda, lalu ketuk raknya.';

const initial: KelompokState = {
  sub: 'rak',
  rule: 'bentuk',
  setIdx: 0,
  placed: {},
  selected: null,
  wobble: null,
  rakNote: RAK_NOTE,
  kind: 'tabung',
  count: 4,
  seed: 3,
  sizes: randomSizes(4, 3),
  dir: 'naik',
  lines: true,
  slots: [null, null, null, null],
  pick: null,
};

export const kelompokStore = createStore<KelompokState>(initial, 'bentuklab_kelompok_v1', (s) => ({
  sub: s.sub,
  rule: s.rule,
  setIdx: s.setIdx,
  placed: s.placed,
  kind: s.kind,
  count: s.count,
  seed: s.seed,
  sizes: s.sizes,
  dir: s.dir,
  lines: s.lines,
  slots: s.slots,
}));

export const useKelompok = kelompokStore.use;
const set = kelompokStore.set;
const get = kelompokStore.get;

// sanity after loading from storage
{
  const s = get();
  if (s.sizes.length !== s.count || s.slots.length !== s.count) set({ sizes: randomSizes(s.count, s.seed), slots: Array(s.count).fill(null) });
  if (!SETS[s.setIdx]) set({ setIdx: 0, placed: {} });
}

export const setSub = (sub: KelompokSub) => set({ sub, selected: null, pick: null });

/* ------------------------------------------------------------------- 4A */

export const currentSet = () => SETS[get().setIdx] ?? SETS[0];

export function setRule(rule: Rule) {
  if (rule === get().rule) return;
  set({ rule, placed: {}, selected: null, wobble: null, rakNote: `Aturan baru: ${RULE_INFO[rule].long}. Semua benda kembali ke meja.` });
  sayText(`${RULE_INFO[rule].long}. ${RULE_INFO[rule].explain}`);
}

export function selectItem(uid: string | null) {
  set({ selected: get().selected === uid ? null : uid });
}

/** Offer object `uid` to `bin` (null: back to the table). Returns whether it was placed. */
export function offer(uid: string, bin: string | null): boolean {
  const s = get();
  const it = currentSet().find((i) => i.uid === uid);
  if (!it) return false;
  if (bin == null) {
    set({ placed: { ...s.placed, [uid]: null }, selected: null });
    return true;
  }
  if (fits(s.rule, bin, it.solid)) {
    const text = placedSentence(s.rule, it, bin);
    set({ placed: { ...s.placed, [uid]: bin }, selected: null, wobble: null, rakNote: text });
    sayText(`${text} Rak ${binInfo(s.rule, bin).label}.`);
    return true;
  }
  const hint = hintFor(s.rule, it, bin);
  set({ wobble: { uid, at: performance.now() }, selected: null, rakNote: hint });
  sayText(hint);
  return false;
}

export function gatherAll() {
  set({ placed: {}, selected: null, wobble: null, rakNote: 'Semua benda kembali ke meja. Ayo kelompokkan lagi!' });
}

export function nextSet() {
  const setIdx = (get().setIdx + 1) % SETS.length;
  set({ setIdx, placed: {}, selected: null, wobble: null, rakNote: 'Benda-benda baru ada di meja. Ayo kelompokkan!' });
}

/* ------------------------------------------------------------------- 4B */

function freshPodium(patch: Partial<KelompokState>) {
  const s = { ...get(), ...patch };
  set({ ...patch, sizes: randomSizes(s.count, s.seed), slots: Array(s.count).fill(null), pick: null });
}

export const shuffleSizes = () => freshPodium({ seed: (get().seed % 997) + 1 + Math.floor(Math.random() * 50) });
export function setKind(kind: PodiumKind) {
  freshPodium({ kind });
  sayText(`${get().count} ${podiumName(kind).toLowerCase()} dengan ukuran berbeda.`);
}
export const setCount = (count: number) => freshPodium({ count: Math.max(3, Math.min(5, count)) });
export function cycleKind(kinds: PodiumKind[]) {
  const i = kinds.indexOf(get().kind);
  setKind(kinds[(i + 1) % kinds.length]);
}
export const setDir = (dir: Dir) => set({ dir });
export const toggleLines = () => set({ lines: !get().lines });
export const clearPodium = () => set({ slots: Array(get().count).fill(null), pick: null });

export function pickObject(i: number | null) {
  set({ pick: get().pick === i ? null : i });
}

/** Put object `obj` into place `slot` (null: back to the table). Swaps when the place is taken. */
export function putObject(obj: number, slot: number | null) {
  const s = get();
  const slots = [...s.slots];
  const from = slots.indexOf(obj);
  if (from >= 0) slots[from] = null;
  if (slot != null) {
    const other = slots[slot];
    if (other != null && from >= 0) slots[from] = other;
    slots[slot] = obj;
  }
  set({ slots, pick: null });
}

registerReset('kelompok', () => {
  const s = get();
  if (s.sub === 'rak') gatherAll();
  else set({ slots: Array(s.count).fill(null), pick: null });
});
