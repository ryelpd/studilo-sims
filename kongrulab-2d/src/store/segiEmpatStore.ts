import { createStore } from './createStore';
import { animateBoardView, frameView, registerReset } from './geoStore';
import type { Pt } from '../math/geom';
import {
  Criterion,
  IDENTITY_POSE,
  RigidPoseState,
  ScenarioId,
  SyaratKasus,
  flipPose,
  rectPts,
  rhombusPts,
  rotatePose,
  scenarioById,
  snapPose,
  squarePts,
} from '../math/segiEmpat';

/* ============================================================================
 * Modul 3 store — Sub-Lab 3A (syarat ganda) & 3B (ruang pembuktian).
 * Persisted under 'kongrulab_segiempat_v1': the active sub-lab / scenario,
 * the per-scenario proof progress and the completed proof tables.
 * ========================================================================== */

export type SubLab = 'syarat' | 'bukti';
export type ProofTool = 'cocok' | 'diagonal' | 'gerak';
export type MatchKind = 'titik' | 'sisi' | 'sudut';

/** One confirmed pair in the element matcher (a = ABCD index, b = PQRS index). */
export interface MatchEntry {
  kind: MatchKind;
  a: number;
  b: number;
}

export interface ScenarioProgress {
  log: MatchEntry[];
  /** chosen criterion per triangle pair (ABC/PQR, ADC/PSR) */
  diag: [Criterion | null, Criterion | null];
}

export interface SavedProof {
  key: string;
  scenario: ScenarioId;
  method: 'cocok' | 'diagonal';
  title: string;
  statement: string;
  rows: Array<{ tex: string; reason: string }>;
  at: string;
}

export interface Selection {
  fig: 0 | 1;
  kind: MatchKind;
  idx: number;
}

export interface Flash {
  tone: 'good' | 'bad' | 'info';
  text: string;
  nonce: number;
  /** element to shake (wrong pick) */
  shake?: Selection;
}

export interface SegiEmpatState {
  sub: SubLab;
  kasus: SyaratKasus;
  /** rhombus hinge angle ∠P (Penyangkal 1) */
  hinge: number;
  rectW: number;
  rectH: number;
  scenario: ScenarioId;
  tool: ProofTool;
  progress: Record<ScenarioId, ScenarioProgress>;
  saved: SavedProof[];
  /* transient */
  sel: Selection | null;
  flash: Flash | null;
  /** overlay / rigid animation progress 0..1 */
  animT: number;
  playing: boolean;
  /** manual pose of PQRS (gerak kaku) */
  pose: RigidPoseState;
  /** the manual pose snapped onto ABCD */
  snapped: boolean;
  /** diagonal draw progress 0..1 */
  diagT: number;
  /** triangle pair highlighted on the canvas */
  activePair: 0 | 1;
}

export const SIDE = 6;
export const HINGE_MIN = 45;
export const HINGE_MAX = 135;
export const RECT_MIN = 2;
export const RECT_MAX = 10;

const emptyProgress = (): Record<ScenarioId, ScenarioProgress> => ({
  trapesium: { log: [], diag: [null, null] },
  cermin: { log: [], diag: [null, null] },
  jajar: { log: [], diag: [null, null] },
  layang: { log: [], diag: [null, null] },
});

const initial: SegiEmpatState = {
  sub: 'syarat',
  kasus: 'sisi',
  hinge: 60,
  rectW: 9,
  rectH: 4,
  scenario: 'jajar',
  tool: 'cocok',
  progress: emptyProgress(),
  saved: [],
  sel: null,
  flash: null,
  animT: 0,
  playing: false,
  pose: IDENTITY_POSE,
  snapped: false,
  diagT: 0,
  activePair: 0,
};

export const segiEmpatStore = createStore<SegiEmpatState>(initial, 'kongrulab_segiempat_v1', (s) => ({
  sub: s.sub,
  kasus: s.kasus,
  hinge: s.hinge,
  rectW: s.rectW,
  rectH: s.rectH,
  scenario: s.scenario,
  tool: s.tool,
  progress: s.progress,
  saved: s.saved,
}));

export const useSE = segiEmpatStore.use;
export const setSE = segiEmpatStore.set;
export const getSE = segiEmpatStore.get;

/* ------------------------------------------------------------- 3A geometry */

export const SQUARE_O: Pt = { x: -8, y: -3 };
export const RIGHT_O: Pt = { x: 3, y: -3 };

export function syaratShapes(s: Pick<SegiEmpatState, 'kasus' | 'hinge' | 'rectW' | 'rectH'>): { abcd: Pt[]; pqrs: Pt[] } {
  const abcd = squarePts(SIDE, SQUARE_O);
  const pqrs = s.kasus === 'sisi' ? rhombusPts(SIDE, s.hinge, RIGHT_O) : rectPts(s.rectW, s.rectH, RIGHT_O);
  return { abcd, pqrs };
}

/** Points that bound every reachable 3A configuration (for a stable frame). */
function syaratFramePts(kasus: SyaratKasus): Pt[] {
  const sq = squarePts(SIDE, SQUARE_O);
  if (kasus === 'sisi') return [...sq, ...rhombusPts(SIDE, HINGE_MIN, RIGHT_O), ...rhombusPts(SIDE, HINGE_MAX, RIGHT_O)];
  return [...sq, ...rectPts(RECT_MAX, 7, RIGHT_O)];
}

/* -------------------------------------------------------------- animation */

let raf = 0;
function stopAnim() {
  cancelAnimationFrame(raf);
  raf = 0;
}

function tween(ms: number, step: (t: number) => void, done?: () => void) {
  stopAnim();
  const t0 = performance.now();
  const tick = (now: number) => {
    const t = Math.min(1, (now - t0) / ms);
    step(t);
    if (t < 1) raf = requestAnimationFrame(tick);
    else {
      raf = 0;
      done?.();
    }
  };
  raf = requestAnimationFrame(tick);
}

/** "Uji Impit": fly PQRS onto ABCD (3A overlay attempt / 3B rigid check). */
export function playImpit() {
  const s = getSE();
  if (s.sub === 'bukti' && s.tool !== 'gerak') setSE({ tool: 'gerak', sel: null });
  const mirrored = s.sub === 'bukti' && scenarioById(s.scenario).mirrored;
  setSE({ animT: 0, playing: true });
  tween(mirrored ? 4200 : 3200, (t) => setSE({ animT: t }), () => setSE({ playing: false }));
}

export function stopImpit() {
  stopAnim();
  setSE({ animT: 0, playing: false });
}

export function drawDiagonal() {
  const s = getSE();
  setSE({ tool: 'diagonal', sel: null });
  if (s.tool === 'diagonal' && s.diagT >= 1) return;
  stopAnim();
  setSE({ diagT: 0, animT: 0, playing: false });
  tween(900, (t) => setSE({ diagT: t }));
}

/* ------------------------------------------------------------ navigation */

export function frameSegiEmpat() {
  const s = getSE();
  if (s.sub === 'syarat') animateBoardView(frameView(syaratFramePts(s.kasus)));
  else {
    const sc = scenarioById(s.scenario);
    animateBoardView(frameView([...sc.abcd, ...sc.pqrs]));
  }
}

const transient = (): Partial<SegiEmpatState> => ({
  sel: null,
  flash: null,
  animT: 0,
  playing: false,
  pose: IDENTITY_POSE,
  snapped: false,
});

export function setSub(sub: SubLab) {
  stopAnim();
  setSE((s) => ({ sub, ...transient(), diagT: s.tool === 'diagonal' && sub === 'bukti' ? 1 : 0 }));
  frameSegiEmpat();
}

export function setKasus(kasus: SyaratKasus) {
  stopAnim();
  setSE({ sub: 'syarat', kasus, ...transient() });
  frameSegiEmpat();
}

export function setScenario(scenario: ScenarioId) {
  stopAnim();
  setSE((s) => ({ sub: 'bukti', scenario, ...transient(), diagT: s.tool === 'diagonal' ? 1 : 0, activePair: 0 }));
  frameSegiEmpat();
}

export function setTool(tool: ProofTool) {
  const s = getSE();
  if (tool === 'diagonal') {
    drawDiagonal();
    return;
  }
  if (s.tool === tool) return;
  stopAnim();
  setSE({ tool, sel: null, flash: null, animT: 0, playing: false });
}

/* ------------------------------------------------------------- 3A controls */

export function setHinge(v: number) {
  stopAnim();
  setSE({ hinge: Math.round(Math.min(HINGE_MAX, Math.max(HINGE_MIN, v))), animT: 0, playing: false });
}

export function setRect(w: number, h: number) {
  stopAnim();
  const c = (v: number) => Math.round(Math.min(RECT_MAX, Math.max(RECT_MIN, v)) * 2) / 2;
  setSE({ rectW: c(w), rectH: Math.min(7, c(h)), animT: 0, playing: false });
}

/* ------------------------------------------------------- 3B manual motion */

function afterPose(pose: RigidPoseState) {
  const s = getSE();
  const sc = scenarioById(s.scenario);
  const snap = snapPose(sc.pqrs, pose, sc.abcd);
  stopAnim();
  setSE({ pose: snap ?? pose, snapped: !!snap, animT: 0, playing: false, tool: 'gerak', sel: null });
}

export const movePose = (dx: number, dy: number, base: RigidPoseState) => {
  stopAnim();
  setSE({ pose: { ...base, dx: base.dx + dx, dy: base.dy + dy }, snapped: false, animT: 0, playing: false, tool: 'gerak' });
};
export const endMovePose = () => afterPose(getSE().pose);
export const rotateCopy = (step = 15) => afterPose(rotatePose(getSE().pose, step));
export const flipCopy = () => afterPose(flipPose(getSE().pose));
export function resetCopy() {
  stopAnim();
  setSE({ pose: IDENTITY_POSE, snapped: false, animT: 0, playing: false });
}

/* --------------------------------------------------------------- progress */

export function patchProgress(id: ScenarioId, patch: Partial<ScenarioProgress>) {
  setSE((s) => ({ progress: { ...s.progress, [id]: { ...s.progress[id], ...patch } } }));
}

export function resetScenarioProgress(id: ScenarioId) {
  patchProgress(id, { log: [], diag: [null, null] });
  setSE({ sel: null, flash: null, activePair: 0 });
}

export function saveProof(p: SavedProof) {
  setSE((s) => ({ saved: [p, ...s.saved.filter((x) => x.key !== p.key)].slice(0, 12) }));
}

export function clearSaved() {
  setSE({ saved: [] });
}

let flashNonce = 0;
export function flash(tone: Flash['tone'], text: string, shake?: Selection) {
  flashNonce += 1;
  setSE({ flash: { tone, text, nonce: flashNonce, shake } });
}

/* ------------------------------------------------------------------ reset */

export function resetSegiEmpat() {
  stopAnim();
  const s = getSE();
  if (s.sub === 'syarat') setSE({ hinge: s.kasus === 'sisi' ? 60 : s.hinge, rectW: 9, rectH: 4, ...transient() });
  else {
    patchProgress(s.scenario, { log: [], diag: [null, null] });
    setSE({ ...transient(), diagT: 0, activePair: 0 });
  }
  frameSegiEmpat();
}

registerReset('segiempat', resetSegiEmpat);
