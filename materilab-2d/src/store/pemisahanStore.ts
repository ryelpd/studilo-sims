import { useRef, useSyncExternalStore } from 'react';
import { createStore } from './createStore';
import { registerReset } from './uiStore';
import { addObservation } from './recordsStore';
import { caseById, methodInfo, topicById, type CaseId, type MethodId, type TopicId } from '../data/pemisahan';
import { evaluate, type FilterLayer } from '../math/pemisahan';

/* ============================================================================
 * Modul 4 state. `simT` is the run clock (seconds) advanced by the scene; heat
 * methods only advance while the burner is lit.
 * ========================================================================== */

export type SubLab = 'uji' | 'kasus';
export type RunStatus = 'idle' | 'running' | 'done';

export interface PemisahanState {
  sub: SubLab;
  caseId: CaseId;
  method: MethodId;
  status: RunStatus;
  simT: number;
  burner: boolean;
  /** thermometer reading of the distillation (°C), mirrored for the HUD */
  temp: number;
  runId: number;
  /** `${caseId}:${method}` combinations run to the end */
  tried: string[];
  /* studi kasus */
  topic: TopicId;
  waste: number;
  boom: boolean;
  ipal: boolean;
  traffic: number;
  factory: number;
  dustFilter: boolean;
  catalyst: boolean;
  filterLayers: Record<FilterLayer, boolean>;
  pour: number;
  oralitMl: number;
  pupukDose: number;
  alloy: 'baja' | 'perunggu';
  alloyPct: number;
}

const initial: PemisahanState = {
  sub: 'uji',
  caseId: 'air_laut_asin',
  method: 'filtrasi',
  status: 'idle',
  simT: 0,
  burner: false,
  temp: 25,
  runId: 0,
  tried: [],
  topic: 'sungai',
  waste: 35,
  boom: false,
  ipal: false,
  traffic: 50,
  factory: 55,
  dustFilter: false,
  catalyst: false,
  filterLayers: { kerikil: true, pasir: true, arang: true, ijuk: true },
  pour: 0,
  oralitMl: 200,
  pupukDose: 3,
  alloy: 'baja',
  alloyPct: 0.8,
};

export const pemisahanStore = createStore<PemisahanState>(initial, 'materilab2d_pemisahan_v1', (s) => ({
  sub: s.sub,
  caseId: s.caseId,
  method: s.method,
  tried: s.tried,
  topic: s.topic,
  waste: s.waste,
  boom: s.boom,
  ipal: s.ipal,
  traffic: s.traffic,
  factory: s.factory,
  dustFilter: s.dustFilter,
  catalyst: s.catalyst,
  filterLayers: s.filterLayers,
  oralitMl: s.oralitMl,
  pupukDose: s.pupukDose,
  alloy: s.alloy,
  alloyPct: s.alloyPct,
}));

export const usePisah = pemisahanStore.use;
export const getPisah = pemisahanStore.get;
export const setPisah = pemisahanStore.set;

/** Select several fields at once (shallow-cached so React sees a stable snapshot). */
export function usePisahPick<K extends keyof PemisahanState>(...keys: K[]): Pick<PemisahanState, K> {
  const cache = useRef<Pick<PemisahanState, K> | null>(null);
  const get = () => {
    const s = pemisahanStore.get();
    const prev = cache.current;
    if (prev && keys.every((k) => Object.is(prev[k], s[k]))) return prev;
    const next = {} as Pick<PemisahanState, K>;
    for (const k of keys) next[k] = s[k];
    cache.current = next;
    return next;
  };
  return useSyncExternalStore(pemisahanStore.subscribe, get, get);
}

const cleared = { status: 'idle' as RunStatus, simT: 0, burner: false, temp: 25 };

export function selectCase(caseId: CaseId) {
  setPisah((s) => ({ caseId, ...cleared, runId: s.runId + 1 }));
}
export function selectMethod(method: MethodId) {
  setPisah((s) => ({ method, ...cleared, runId: s.runId + 1 }));
}
export function startRun() {
  const s = getPisah();
  const heat = methodInfo(s.method).heat;
  if (s.status === 'done') {
    setPisah({ ...cleared, status: 'running', burner: heat, runId: s.runId + 1 });
    return;
  }
  setPisah({ status: 'running', burner: heat ? true : s.burner });
}
/** patch that ends the current run and remembers the combination */
export function donePatch(): Partial<PemisahanState> {
  const s = getPisah();
  const k = `${s.caseId}:${s.method}`;
  return { status: 'done', burner: false, tried: s.tried.includes(k) ? s.tried : [...s.tried, k] };
}

export function resetRun() {
  setPisah((s) => ({ ...cleared, runId: s.runId + 1 }));
}
export function toggleBurner() {
  const s = getPisah();
  if (!methodInfo(s.method).heat) return;
  if (!s.burner && s.status === 'idle') setPisah({ burner: true, status: 'running' });
  else setPisah({ burner: !s.burner });
}

export function logRun() {
  const s = getPisah();
  const c = caseById(s.caseId);
  const m = methodInfo(s.method);
  const e = evaluate(s.caseId, s.method);
  addObservation({
    module: 'pemisahan',
    sample: c.label,
    kind: `Campuran ${c.classification}`,
    test: m.label,
    result: `${e.recovered}. ${e.reason}`,
    verdict: e.verdict,
    note: s.method === 'destilasi' && s.status !== 'idle' ? `Termometer ${Math.round(s.temp)} °C` : e.recommended ? 'Metode yang tepat untuk kasus ini' : undefined,
  });
}

export function logTopic(result: string, verdict?: string) {
  const s = getPisah();
  const t = topicById(s.topic);
  addObservation({
    module: 'pemisahan',
    sample: t.title,
    kind: `${t.side === 'manfaat' ? 'Manfaat' : 'Dampak'} · ${t.classification}`,
    test: 'Studi kasus',
    result,
    verdict,
  });
}

registerReset('pemisahan', () => {
  pemisahanStore.reset();
  setPisah((s) => ({ runId: s.runId + 1 }));
});
