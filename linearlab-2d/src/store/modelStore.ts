import { useMemo } from 'react';
import { createStore } from './createStore';
import {
  DEFAULT_PARAMS,
  RowCheck,
  ScenarioId,
  ScenarioModel,
  ScenarioParams,
  TekaMode,
  VarChoice,
  absurdParams,
  buildScenario,
  checkRow,
  checkVars,
  contextCheck,
  expectedRows,
  parseNum,
  randomParams,
  rowOk,
} from '../math/scenarios';
import {
  LinearEq,
  LinearSystem,
  MathStep,
  SystemAnalysis,
  Var,
  analyzeSystem,
  eliminationSteps,
  eqTex,
  intercepts,
  substitutionSteps,
} from '../math/spldv';
import { fracTex } from '../math/fraction';

/* ============================================================================
 * Modul 3 (Studio Pemodelan) state. Every scenario keeps its own progress so
 * switching scenarios never throws away the student's work.
 * ========================================================================== */

export type ModelStep = 1 | 2 | 3;
export type SolveMethod = 'grafik' | 'substitusi' | 'eliminasi';
/** What the fullscreen canvas shows: the story illustration or the Cartesian graph. */
export type StageView = 'ilustrasi' | 'grafik';

export interface RowText {
  a: string;
  b: string;
  c: string;
}

export interface ScenarioProgress {
  vars: VarChoice;
  rows: [RowText, RowText];
  /** 0 = none, 1 = text hint shown */
  hints: [number, number];
  step: ModelStep;
  method: SolveMethod | null;
  subFrom: 1 | 2;
  subVar: Var;
  elimTarget: Var;
  /** worked steps revealed so far */
  revealed: number;
}

export interface ModelState {
  scenario: ScenarioId;
  params: ScenarioParams;
  progress: Record<ScenarioId, ScenarioProgress>;
  /** bump to make the board re-frame the current lines */
  frameNonce: number;
  /** canvas view (not persisted) */
  stage: StageView;
}

const EMPTY_ROW: RowText = { a: '', b: '', c: '' };

export const freshProgress = (): ScenarioProgress => ({
  vars: { x: null, y: null },
  rows: [{ ...EMPTY_ROW }, { ...EMPTY_ROW }],
  hints: [0, 0],
  step: 1,
  method: null,
  subFrom: 1,
  subVar: 'y',
  elimTarget: 'x',
  revealed: 0,
});

const initial: ModelState = {
  scenario: 'koperasi',
  params: DEFAULT_PARAMS,
  progress: { koperasi: freshProgress(), parkir: freshProgress(), tiket: freshProgress(), teka: freshProgress() },
  frameNonce: 0,
  stage: 'ilustrasi',
};

export const modelStore = createStore<ModelState>(initial, 'linearlab_model_v1', (s) => ({ scenario: s.scenario, params: s.params, progress: s.progress }));
export const useModel = modelStore.use;
export const getModel = modelStore.get;
export const setModel = modelStore.set;

export function patchProgress(patch: Partial<ScenarioProgress> | ((p: ScenarioProgress) => Partial<ScenarioProgress>)) {
  setModel((s) => {
    const cur = s.progress[s.scenario];
    const p = typeof patch === 'function' ? patch(cur) : patch;
    return { progress: { ...s.progress, [s.scenario]: { ...cur, ...p } } };
  });
}

/** Student edits a story number: rows are kept (they turn red if outdated), the worked solution restarts. */
export function setScenarioParams<K extends ScenarioId>(id: K, p: ScenarioParams[K]) {
  setModel((s) => ({
    params: { ...s.params, [id]: p },
    progress: { ...s.progress, [id]: { ...s.progress[id], revealed: 0 } },
    frameNonce: s.frameNonce + 1,
  }));
}

/** New story numbers: clear the typed rows and the worked solution, keep the variables. */
function applyParams<K extends ScenarioId>(id: K, p: ScenarioParams[K]) {
  setModel((s) => {
    const cur = s.progress[id];
    const step: ModelStep = cur.step === 1 ? 1 : 2;
    return {
      params: { ...s.params, [id]: p },
      progress: {
        ...s.progress,
        [id]: { ...cur, rows: [{ ...EMPTY_ROW }, { ...EMPTY_ROW }], hints: [0, 0], step, revealed: 0 },
      },
      frameNonce: s.frameNonce + 1,
      // the new story is shown first; the graph returns once the rows are rebuilt
      stage: 'ilustrasi',
    };
  });
}

export function randomizeScenario() {
  const s = getModel();
  const mode: TekaMode = s.params.teka.mode;
  applyParams(s.scenario, randomParams(s.scenario, Math.random, mode));
}

export function absurdScenario() {
  const s = getModel();
  applyParams(s.scenario, absurdParams(s.scenario, s.params.teka.mode));
}

export function defaultScenario() {
  const s = getModel();
  const p = s.scenario === 'teka' ? { ...DEFAULT_PARAMS.teka } : DEFAULT_PARAMS[s.scenario];
  applyParams(s.scenario, p);
}

export function setTekaMode(mode: TekaMode) {
  const s = getModel();
  if (s.params.teka.mode === mode) return;
  setModel((st) => ({
    progress: { ...st.progress, teka: { ...freshProgress() } },
  }));
  applyParams('teka', mode === 'umur' ? DEFAULT_PARAMS.teka : randomParams('teka', Math.random, 'bilangan'));
}

export function selectScenario(id: ScenarioId) {
  setModel((s) => {
    const d = deriveMasalah({ ...s, scenario: id });
    // a story in progress opens where the student left it: the graph while solving, otherwise the illustration
    const stage: StageView = d.step === 3 && !d.solved ? 'grafik' : 'ilustrasi';
    return { scenario: id, frameNonce: s.frameNonce + 1, stage };
  });
}

export function setStage(stage: StageView) {
  setModel({ stage });
}

export function resetMasalahStore() {
  modelStore.reset();
}

/** Shows the graph and re-frames it around the lines and their intersection. */
export function requestFrame() {
  setModel((s) => ({ frameNonce: s.frameNonce + 1, stage: 'grafik' }));
}

/* ------------------------------------------------------------ derivation */

export interface WorkedSolution {
  steps: MathStep[];
  available: boolean;
  /** why the method cannot be used (e.g. elimination with decimals) */
  note?: string;
}

export interface MasalahDerived {
  id: ScenarioId;
  model: ScenarioModel;
  progress: ScenarioProgress;
  varCheck: ReturnType<typeof checkVars>;
  expected: [LinearEq, LinearEq] | null;
  typed: [{ a: number | null; b: number | null; c: number | null }, { a: number | null; b: number | null; c: number | null }];
  rowChecks: [RowCheck, RowCheck] | null;
  /** row i is correct (benar or setara) */
  rowGood: [boolean, boolean];
  assembled: boolean;
  /** the student's own (correct) system */
  system: LinearSystem | null;
  analysis: SystemAnalysis | null;
  worked: WorkedSolution | null;
  /** all worked steps revealed: the answer is known */
  solved: boolean;
  report: ReturnType<typeof contextCheck> | null;
  /** effective step (clamped to what is currently reachable) */
  step: ModelStep;
}

const parseRow = (r: RowText) => ({ a: parseNum(r.a), b: parseNum(r.b), c: parseNum(r.c) });

function graphSteps(sys: LinearSystem, analysis: SystemAnalysis): MathStep[] {
  const pt = (e: LinearEq) => {
    const i = intercepts(e);
    const parts: string[] = [];
    parts.push(i.y ? `x = 0 \\Rightarrow y = ${fracTex(i.y)}` : `x = 0 \\Rightarrow \\text{tidak ada titik}`);
    parts.push(i.x ? `y = 0 \\Rightarrow x = ${fracTex(i.x)}` : `y = 0 \\Rightarrow \\text{tidak ada titik}`);
    return parts.join(',\\quad ');
  };
  // each line is drawn through its two axis intercepts
  const seg = (e: LinearEq) => {
    const i = intercepts(e);
    if (i.x && i.y && !(i.x.n === 0 && i.y.n === 0)) return `(0,\\ ${fracTex(i.y)}) \\longleftrightarrow (${fracTex(i.x)},\\ 0)`;
    return `\\text{garis melalui titik potong sumbunya}`;
  };
  const steps: MathStep[] = [
    { title: 'Langkah 1 · Titik potong sumbu, Persamaan 1', tex: `${eqTex(sys.eq1)}:\\; ${pt(sys.eq1)}` },
    { title: 'Langkah 2 · Titik potong sumbu, Persamaan 2', tex: `${eqTex(sys.eq2)}:\\; ${pt(sys.eq2)}` },
    {
      title: 'Langkah 3 · Gambar kedua garis di papan',
      tex: `\\begin{aligned} (1)&:\\ ${seg(sys.eq1)} \\\\ (2)&:\\ ${seg(sys.eq2)} \\end{aligned}`,
      note: 'Hubungkan kedua titik tiap persamaan. Garis biru = Persamaan 1, garis oranye = Persamaan 2. Papan diperkecil otomatis bila nilainya besar.',
    },
  ];
  if (analysis.solution) {
    steps.push({
      title: 'Langkah 4 · Baca titik potong kedua garis',
      tex: `(x, y) = (${fracTex(analysis.solution.x)},\\; ${fracTex(analysis.solution.y)})`,
      note: 'Kelereng hijau menandai titik potong. Periksa dengan substitusi ke kedua persamaan.',
    });
    steps.push({ title: 'Himpunan Penyelesaian', tex: `\\{(${fracTex(analysis.solution.x)},\\;${fracTex(analysis.solution.y)})\\}` });
  } else {
    steps.push({
      title: 'Langkah 4 · Amati kedua garis',
      tex: analysis.type === 'none' ? `\\text{Garis sejajar: tidak ada titik potong}` : `\\text{Garis berimpit: semua titik sama}`,
    });
  }
  return steps;
}

export function deriveMasalah(s: Pick<ModelState, 'scenario' | 'params' | 'progress'>): MasalahDerived {
  const id = s.scenario;
  const model = buildScenario(id, s.params);
  const progress = s.progress[id];
  const varCheck = checkVars(model, progress.vars);
  const expected = expectedRows(model, progress.vars);
  const typed = [parseRow(progress.rows[0]), parseRow(progress.rows[1])] as MasalahDerived['typed'];
  const rowChecks = expected ? ([checkRow(expected[0], typed[0]), checkRow(expected[1], typed[1])] as [RowCheck, RowCheck]) : null;
  const rowGood: [boolean, boolean] = rowChecks ? [rowOk(rowChecks[0]), rowOk(rowChecks[1])] : [false, false];
  const assembled = rowGood[0] && rowGood[1];
  const system: LinearSystem | null = assembled
    ? {
        eq1: { a: typed[0].a!, b: typed[0].b!, c: typed[0].c! },
        eq2: { a: typed[1].a!, b: typed[1].b!, c: typed[1].c! },
      }
    : null;
  const analysis = system ? analyzeSystem(system) : null;

  let step: ModelStep = progress.step;
  if (step >= 2 && !varCheck.ok) step = 1;
  if (step === 3 && !assembled) step = 2;

  let worked: WorkedSolution | null = null;
  if (system && analysis && step === 3 && progress.method) {
    if (progress.method === 'grafik') worked = { steps: graphSteps(system, analysis), available: true };
    else if (progress.method === 'substitusi') {
      const r = substitutionSteps(system, progress.subFrom, progress.subVar);
      worked = r
        ? { steps: r.steps, available: true }
        : { steps: [], available: false, note: `Koefisien ${progress.subVar} pada Persamaan ${progress.subFrom} nol; pilih variabel lain untuk diisolasi.` };
    } else {
      const r = eliminationSteps(system, progress.elimTarget);
      worked = r
        ? { steps: r.steps, available: true }
        : {
            steps: [],
            available: false,
            note: `Koefisien ${progress.elimTarget} harus bilangan bulat tidak nol pada kedua persamaan. Coba eliminasi variabel lain atau metode substitusi.`,
          };
    }
  }
  const solved = !!worked && worked.available && progress.revealed >= worked.steps.length;
  const report = solved && analysis ? contextCheck(model, progress.vars, analysis) : null;
  return { id, model, progress, varCheck, expected, typed, rowChecks, rowGood, assembled, system, analysis, worked, solved, report, step };
}

/** Reactive derived Modul 3 state (shared by HUD and scene). */
export function useMasalah(): MasalahDerived {
  const scenario = useModel((s) => s.scenario);
  const params = useModel((s) => s.params);
  const progress = useModel((s) => s.progress);
  return useMemo(() => deriveMasalah({ scenario, params, progress }), [scenario, params, progress]);
}

/** Moves to the next stage of the flow (used by the dock). */
export function nextStep() {
  const d = deriveMasalah(getModel());
  if (d.step === 1) {
    if (d.varCheck.ok) patchProgress({ step: 2 });
    return;
  }
  if (d.step === 2) {
    if (d.assembled) patchProgress((p) => ({ step: 3, method: p.method ?? 'eliminasi', revealed: 0 }));
    return;
  }
  if (d.worked && d.worked.available && d.progress.revealed < d.worked.steps.length) {
    patchProgress((p) => ({ revealed: p.revealed + 1 }));
  }
}

export function canAdvance(d: MasalahDerived): boolean {
  if (d.step === 1) return d.varCheck.ok;
  if (d.step === 2) return d.assembled;
  return !!d.worked && d.worked.available && d.progress.revealed < d.worked.steps.length;
}
