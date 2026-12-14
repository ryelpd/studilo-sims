import { createStore } from './createStore';
import { registerReset } from './uiStore';
import { MIX_RATIO, heatOutcome, magnetOutcome, type CampuranId, type Kind, type SampleId, type SenyawaId, type TestOutcome, type UnsurId } from '../data/partikel';

/* ============================================================================
 * Modul 1 — Lab Partikel state.
 * ========================================================================== */

export type PartikelView = 'banding' | 'sifat';
export type TestKind = 'magnet' | 'panas';

export interface ColumnRun {
  test: TestKind;
  /** clock() seconds at start */
  start: number;
  done: boolean;
  outcome: TestOutcome;
}

export interface PartikelState {
  view: PartikelView;
  focus: Kind;
  unsur: UnsurId;
  senyawa: SenyawaId;
  campuran: CampuranId;
  /** reactant ratio A/B for the selected senyawa */
  senyawaRatio: Record<SenyawaId, number>;
  /** free mixture ratio 0…1 */
  mixRatio: Record<CampuranId, number>;
  /** Fe + S already reacted to FeS */
  reacted: boolean;
  runs: Partial<Record<Kind, ColumnRun>>;
  /** Uji Sifat: reaction progress 0…1 (null = not started) */
  naclT: number | null;
  fesT: number | null;
}

const initial: PartikelState = {
  view: 'banding',
  focus: 'campuran',
  unsur: 'Fe',
  senyawa: 'H2O',
  campuran: 'besibelerang',
  senyawaRatio: { H2O: 2, NaCl: 1, CO2: 0.5 },
  mixRatio: { airgaram: MIX_RATIO.airgaram.def, udara: MIX_RATIO.udara.def, besibelerang: MIX_RATIO.besibelerang.def },
  reacted: false,
  runs: {},
  naclT: null,
  fesT: null,
};

export const partikelStore = createStore<PartikelState>(initial, 'materilab2d_partikel_v1', (s) => ({
  view: s.view,
  focus: s.focus,
  unsur: s.unsur,
  senyawa: s.senyawa,
  campuran: s.campuran,
  senyawaRatio: s.senyawaRatio,
  mixRatio: s.mixRatio,
}));
export const usePartikel = partikelStore.use;
export const setPartikel = partikelStore.set;
export const getPartikel = partikelStore.get;

export const sampleOf = (s: PartikelState, k: Kind): SampleId => s[k];

export function selectSample(k: Kind, id: SampleId) {
  setPartikel((s) => {
    const runs = { ...s.runs };
    delete runs[k];
    return { [k]: id, focus: k, runs, reacted: k === 'campuran' ? false : s.reacted } as Partial<PartikelState>;
  });
}

export function resetPartikel() {
  setPartikel((s) => ({ ...initial, view: s.view, focus: s.focus, unsur: s.unsur, senyawa: s.senyawa, campuran: s.campuran }));
}
registerReset('partikel', resetPartikel);

/* ---------------------------------------------------------------- tests */


export const TEST_DURATION: Record<TestKind, number> = { magnet: 4.2, panas: 5.6 };

export const clock = () => performance.now() / 1000;

export function startTest(test: TestKind, k: Kind = getPartikel().focus) {
  const s = getPartikel();
  const id = sampleOf(s, k);
  const reacted = s.reacted && id === 'besibelerang';
  const outcome = test === 'magnet' ? magnetOutcome(id, reacted) : heatOutcome(id, reacted);
  const start = clock();
  setPartikel((p) => ({ focus: k, runs: { ...p.runs, [k]: { test, start, done: false, outcome } } }));
  window.setTimeout(() => {
    const cur = getPartikel().runs[k];
    if (!cur || cur.start !== start) return;
    setPartikel((p) => ({
      runs: { ...p.runs, [k]: { ...cur, done: true } },
      reacted: p.reacted || (test === 'panas' && id === 'besibelerang'),
    }));
  }, TEST_DURATION[test] * 1000);
}

export function clearRun(k: Kind = getPartikel().focus) {
  setPartikel((p) => {
    const runs = { ...p.runs };
    delete runs[k];
    return { runs, reacted: k === 'campuran' && p.campuran === 'besibelerang' ? false : p.reacted };
  });
}
