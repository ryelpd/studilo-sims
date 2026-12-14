import { createStore } from './createStore';
import { buildEvent, deviceTitle, eventOutcomes, sampleSpace, type Outcome } from '../math/devices';
import { cryptoRng } from '../math/random';
import { clampN, expectedFrequency, simulate, type SimResult } from '../math/teoretis';
import { deviceStore, getDevice } from './deviceStore';
import { registerReset } from './uiStore';
import { downloadCsv } from './exportData';

/* ============================================================================
 * Modul 2 — Peluang Teoretis & Frekuensi Harapan.
 *   2A: komparator P(A) vs P(B) (events live in deviceStore: eventA, eventB)
 *   2B: frekuensi harapan F_h = P(A) × n, "Lakukan n Percobaan" with an
 *       animated reveal, prediction vs actual chart and a short run history.
 * ========================================================================== */

export type TeoretisSub = '2a' | '2b';

export interface RunInfo extends SimResult {
  /** event label and counts at the time of the run */
  label: string;
  nA: number;
  nS: number;
  device: string;
}

export interface HistoryRow {
  id: number;
  device: string;
  label: string;
  nA: number;
  nS: number;
  n: number;
  fh: number;
  f: number;
}

export interface TeoretisState {
  sub: TeoretisSub;
  /** planned number of trials (slider) */
  n: number;
  /** last run (null = none yet / invalidated) */
  run: RunInfo | null;
  /** trials revealed so far by the animation (run.n when finished) */
  shown: number;
  running: boolean;
  /** device animation trigger */
  nonce: number;
  /** 2A: sample point picked by the student (shows which statements it satisfies) */
  picked: Outcome | null;
  history: HistoryRow[];
}

const initial: TeoretisState = { sub: '2a', n: 300, run: null, shown: 0, running: false, nonce: 0, picked: null, history: [] };

export const teoretisStore = createStore<TeoretisState>(initial, 'peluanglab2d_teoretis_v1', (s) => ({ sub: s.sub, n: s.n }));
export const useTeoretis = teoretisStore.use;
export const setTeoretis = teoretisStore.set;

export const HISTORY_MAX = 8;

let raf = 0;
let histId = 0;

const stopAnim = () => {
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
};

export function setN(n: number) {
  teoretisStore.set({ n: clampN(n) });
}

/** Animation length: 1,6 s for 12 trials up to 2,4 s for 1.200. */
export const runDuration = (n: number) => 1.6 + 0.8 * Math.min(1, n / 1200);

/** Run n trials of the active device and animate their reveal. */
export function runTrials(nOverride?: number) {
  stopAnim();
  const d = getDevice();
  const S = sampleSpace(d.cfg);
  if (S.length === 0) return;
  const n = clampN(nOverride ?? teoretisStore.get().n);
  const ev = buildEvent(d.cfg, d.eventA);
  const nA = eventOutcomes(S, ev).length;
  const res = simulate(d.cfg, n, cryptoRng, ev.test);
  const run: RunInfo = { ...res, label: ev.label, nA, nS: S.length, device: deviceTitle(d.cfg) };
  teoretisStore.set((s) => ({ run, shown: 0, running: true, nonce: s.nonce + 1, n }));
  const dur = runDuration(n) * 1000;
  const t0 = performance.now();
  const tick = (now: number) => {
    const k = Math.min(1, (now - t0) / dur);
    const e = 1 - Math.pow(1 - k, 2);
    const shown = Math.round(n * e);
    if (k < 1) {
      if (shown !== teoretisStore.get().shown) teoretisStore.set({ shown });
      raf = requestAnimationFrame(tick);
    } else {
      raf = 0;
      finish();
    }
  };
  raf = requestAnimationFrame(tick);
}

function finish() {
  const s = teoretisStore.get();
  if (!s.run) return;
  const r = s.run;
  const fh = expectedFrequency(r.nA, r.nS, r.n).value;
  const row: HistoryRow = { id: ++histId, device: r.device, label: r.label, nA: r.nA, nS: r.nS, n: r.n, fh, f: r.hits };
  teoretisStore.set({ shown: r.n, running: false, history: [...s.history, row].slice(-HISTORY_MAX) });
}

/** Show the full result immediately (skip the animation). */
export function skipAnimation() {
  if (!teoretisStore.get().running) return;
  stopAnim();
  finish();
}

/** Repeat the last run's n (or the slider n). */
export function repeatRun() {
  const s = teoretisStore.get();
  runTrials(s.run?.n ?? s.n);
}

export function clearHistory() {
  teoretisStore.set({ history: [] });
}

export function clearRun() {
  stopAnim();
  teoretisStore.set({ run: null, shown: 0, running: false });
}

export function pickPoint(o: Outcome) {
  const p = teoretisStore.get().picked;
  teoretisStore.set({ picked: p && p.id === o.id ? null : o });
}

export function exportHistoryCsv() {
  const rows = teoretisStore.get().history;
  if (rows.length === 0) return;
  downloadCsv(
    'peluanglab-frekuensi-harapan.csv',
    ['No', 'Perangkat', 'Kejadian A', 'n(A)', 'n(S)', 'P(A)', 'Banyak percobaan n', 'Frekuensi harapan F_h', 'Frekuensi aktual f', 'Selisih f - F_h', 'Frekuensi relatif f/n'],
    rows.map((r, i) => [
      i + 1,
      r.device,
      r.label,
      r.nA,
      r.nS,
      Number((r.nA / r.nS).toFixed(4)),
      r.n,
      Number(r.fh.toFixed(2)),
      r.f,
      Number((r.f - r.fh).toFixed(2)),
      Number((r.f / r.n).toFixed(4)),
    ]),
  );
}

// a different device or target event invalidates the shown run (history stays)
let last = { cfg: getDevice().cfg, a: getDevice().eventA };
deviceStore.subscribe(() => {
  const d = getDevice();
  if (d.cfg !== last.cfg || d.eventA !== last.a) {
    const cfgChanged = d.cfg !== last.cfg;
    last = { cfg: d.cfg, a: d.eventA };
    if (teoretisStore.get().run) clearRun();
    if (cfgChanged && teoretisStore.get().picked) teoretisStore.set({ picked: null });
  }
});

registerReset('teoretis', () => {
  stopAnim();
  teoretisStore.set({ run: null, shown: 0, running: false, picked: null, history: [] });
});
