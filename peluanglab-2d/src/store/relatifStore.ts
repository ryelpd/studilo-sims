import { createStore } from './createStore';
import { deviceStore, getDevice } from './deviceStore';
import { registerReset } from './uiStore';
import { cryptoRng } from '../math/random';
import { buildEvent, roll, sampleSpace, type Outcome } from '../math/devices';
import { emptyLog, recordTrials, symSignature, symmetricTrials, validLog, type TrialLog } from '../math/relatif';
import { EMPIRICAL_INFO, empiricalTrial, randomHidden, validHidden, type EmpiricalKind, type HiddenParams } from '../math/empiris';

/* ============================================================================
 * Modul 3 — Lab Frekuensi Relatif & Hukum Bilangan Besar.
 *   Sources: the shared symmetric device, or an empirical object (paku payung,
 *   tutup botol, roda putar tak sama) whose true probability stays hidden.
 *   One trial log per source (persisted); Lempar 1× animates and records when
 *   the device lands, batches are spread over a few frames.
 * ========================================================================== */

export type RelatifSource = 'simetris' | EmpiricalKind;
export type RowMode = 'titik' | 'kejadian';

export const SOURCE_LABEL: Record<RelatifSource, string> = {
  simetris: 'Percobaan Simetris',
  paku: 'Paku Payung',
  tutup: 'Tutup Botol',
  roda: 'Roda Putar Tak Sama',
};

/** Above this many sample points the "per titik sampel" table is not offered. */
export const MAX_TITIK_ROWS = 48;

export interface RelatifState {
  source: RelatifSource;
  rowMode: RowMode;
  logs: Record<RelatifSource, TrialLog>;
  /** signature of the symmetric setup logs.simetris belongs to */
  sig: string;
  hidden: HiddenParams;
  /** teacher toggles: show the true probability / the sector angles */
  reveal: Record<EmpiricalKind, boolean>;
  /** target sector of the unequal spinner (event A) */
  rodaTarget: number;
  logScale: boolean;
  /* transient (not persisted) */
  /** symmetric outcome shown on the table */
  outcome: Outcome | null;
  /** empirical category shown on the table */
  empCat: number | null;
  /** bumps on every Lempar 1× (animation trigger) */
  nonce: number;
  /** source the last Lempar 1× belongs to */
  nonceSource: RelatifSource;
  /** trials still to be recorded by a running batch */
  batchLeft: number;
  /** short note, e.g. why the log was cleared */
  notice: string | null;
}

const symCats = () => sampleSpace(getDevice().cfg).length;
const sigNow = () => symSignature(getDevice().cfg, getDevice().eventA);
const catCount = (src: RelatifSource) => (src === 'simetris' ? symCats() : EMPIRICAL_INFO[src].cats.length);

function freshLogs(): Record<RelatifSource, TrialLog> {
  return { simetris: emptyLog(symCats()), paku: emptyLog(2), tutup: emptyLog(2), roda: emptyLog(4) };
}

const initial: RelatifState = {
  source: 'simetris',
  rowMode: 'kejadian',
  logs: freshLogs(),
  sig: sigNow(),
  hidden: randomHidden(cryptoRng),
  reveal: { paku: false, tutup: false, roda: false },
  rodaTarget: 0,
  logScale: false,
  outcome: null,
  empCat: null,
  nonce: 0,
  nonceSource: 'simetris',
  batchLeft: 0,
  notice: null,
};

export const relatifStore = createStore<RelatifState>(initial, 'peluanglab2d_relatif_v1', (s) => ({
  source: s.source,
  rowMode: s.rowMode,
  logs: s.logs,
  sig: s.sig,
  hidden: s.hidden,
  reveal: s.reveal,
  rodaTarget: s.rodaTarget,
  logScale: s.logScale,
}));
export const useRelatif = relatifStore.use;
export const setRelatif = relatifStore.set;
const get = relatifStore.get;

// sanity-check what came back from localStorage
{
  const s = get();
  const patch: Partial<RelatifState> = {};
  if (!validHidden(s.hidden)) patch.hidden = randomHidden(cryptoRng);
  const logs = { ...s.logs };
  let bad = false;
  for (const src of Object.keys(SOURCE_LABEL) as RelatifSource[]) {
    const ok = validLog(logs[src], catCount(src)) && (src !== 'simetris' || s.sig === sigNow());
    if (!ok) {
      logs[src] = emptyLog(catCount(src));
      bad = true;
    }
  }
  if (bad) {
    patch.logs = logs;
    patch.sig = sigNow();
  }
  if (!(s.rodaTarget >= 0 && s.rodaTarget < 4)) patch.rodaTarget = 0;
  if (Object.keys(patch).length) relatifStore.set(patch);
}

/* ------------------------------------------------------------- recording --- */

interface Pending {
  src: RelatifSource;
  cat: number;
  hit: boolean;
}
/** The single trial being animated; recorded when the device lands. */
let pending: Pending | null = null;

function commit(src: RelatifSource, cats: number[], hits: boolean[], extra: Partial<RelatifState> = {}) {
  relatifStore.set((s) => ({ logs: { ...s.logs, [src]: recordTrials(s.logs[src], cats, hits) }, notice: null, ...extra }));
}

function commitPending() {
  if (!pending) return;
  const p = pending;
  pending = null;
  commit(p.src, [p.cat], [p.hit]);
}

/** Called by the scene when the Lempar 1× animation lands. */
export function settle() {
  commitPending();
}

const hitOf = (src: EmpiricalKind, cat: number) => (src === 'roda' ? cat === get().rodaTarget : cat === 0);

export function throwOnce() {
  commitPending();
  const s = get();
  const src = s.source;
  if (src === 'simetris') {
    const d = getDevice();
    const S = sampleSpace(d.cfg);
    const o = roll(d.cfg, cryptoRng);
    const cat = S.findIndex((x) => x.id === o.id);
    pending = { src, cat, hit: buildEvent(d.cfg, d.eventA).test(o) };
    relatifStore.set({ outcome: o, nonce: s.nonce + 1, nonceSource: src });
  } else {
    const cat = empiricalTrial(src, s.hidden, cryptoRng);
    pending = { src, cat, hit: hitOf(src, cat) };
    relatifStore.set({ empCat: cat, nonce: s.nonce + 1, nonceSource: src });
  }
}

/* --------------------------------------------------------------- batches --- */

interface Job {
  src: RelatifSource;
  cats: number[];
  hits: boolean[];
  outcomes: Array<Outcome | null>;
  pos: number;
  per: number;
}
let job: Job | null = null;
let raf = 0;
const FRAMES = 12;

function step() {
  raf = 0;
  if (!job) return;
  const j = job;
  const end = Math.min(j.cats.length, j.pos + j.per);
  const cats = j.cats.slice(j.pos, end);
  const hits = j.hits.slice(j.pos, end);
  j.pos = end;
  const lastCat = cats[cats.length - 1];
  const extra: Partial<RelatifState> =
    j.src === 'simetris' ? { outcome: j.outcomes[end - 1] ?? get().outcome } : { empCat: lastCat };
  const left = j.cats.length - j.pos;
  if (left <= 0) job = null;
  commit(j.src, cats, hits, { ...extra, batchLeft: left });
  if (job) raf = requestAnimationFrame(step);
}

function cancelJob() {
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  job = null;
}

/** +k trials, shown as a quick counter over a few frames (no full animation). */
export function batch(k: number) {
  commitPending();
  const s = get();
  const src = s.source;
  let cats: number[];
  let hits: boolean[];
  let outcomes: Array<Outcome | null>;
  if (src === 'simetris') {
    const d = getDevice();
    const b = symmetricTrials(d.cfg, d.eventA, k, cryptoRng);
    cats = b.cats;
    hits = b.hits;
    const S = sampleSpace(d.cfg);
    outcomes = cats.map((c) => S[c] ?? null);
  } else {
    cats = Array.from({ length: k }, () => empiricalTrial(src, s.hidden, cryptoRng));
    hits = cats.map((c) => hitOf(src, c));
    outcomes = [];
  }
  if (job && job.src === src) {
    job.cats = [...job.cats.slice(job.pos), ...cats];
    job.hits = [...job.hits.slice(job.pos), ...hits];
    job.outcomes = [...job.outcomes.slice(job.pos), ...outcomes];
    job.pos = 0;
  } else {
    if (job) {
      // finish the other source's batch at once
      const j = job;
      cancelJob();
      commit(j.src, j.cats.slice(j.pos), j.hits.slice(j.pos));
    }
    job = { src, cats, hits, outcomes, pos: 0, per: 1 };
  }
  const total = job.cats.length;
  job.per = Math.max(1, Math.ceil(total / (total <= 10 ? total : FRAMES)));
  relatifStore.set({ batchLeft: total });
  if (!raf) {
    if (typeof requestAnimationFrame === 'undefined') {
      while (job) step();
    } else raf = requestAnimationFrame(step);
  }
}

/* ---------------------------------------------------------------- clearing --- */

/** Empty one source's log (Hapus log). */
export function clearLog(src: RelatifSource = get().source, notice: string | null = null) {
  if (job?.src === src) cancelJob();
  if (pending?.src === src) pending = null;
  relatifStore.set((s) => ({
    logs: { ...s.logs, [src]: emptyLog(catCount(src)) },
    ...(src === 'simetris' ? { sig: sigNow(), outcome: null } : { empCat: null }),
    batchLeft: 0,
    notice,
  }));
}

export function setSource(src: RelatifSource) {
  commitPending();
  relatifStore.set({ source: src, notice: null });
}

export function setRodaTarget(i: number) {
  if (i === get().rodaTarget) return;
  relatifStore.set({ rodaTarget: i });
  clearLog('roda', 'Log roda putar dihapus karena juring target (kejadian A) diganti.');
}

export function toggleReveal(kind: EmpiricalKind) {
  relatifStore.set((s) => ({ reveal: { ...s.reveal, [kind]: !s.reveal[kind] } }));
}

// a different device or event A invalidates the symmetric log
deviceStore.subscribe(() => {
  const sig = sigNow();
  const s = get();
  if (sig === s.sig) return;
  const had = s.logs.simetris.n > 0;
  clearLog('simetris', had ? 'Log dihapus karena perangkat atau kejadian A diganti. Mulai percobaan baru.' : null);
});

registerReset('relatif', () => {
  cancelJob();
  pending = null;
  relatifStore.set({
    logs: freshLogs(),
    sig: sigNow(),
    hidden: randomHidden(cryptoRng),
    reveal: { paku: false, tutup: false, roda: false },
    rodaTarget: 0,
    outcome: null,
    empCat: null,
    batchLeft: 0,
    notice: null,
  });
});
