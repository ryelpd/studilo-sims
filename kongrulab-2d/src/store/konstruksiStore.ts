import { createStore } from './createStore';
import { Pt, Side, add, angleAt, apexSAS, apexSSS, centroid, dir, dist, isCCW, rotate, scale, sub } from '../math/geom';
import { animateBoardView, frameView, registerReset } from './geoStore';

/* ============================================================================
 * Modul 1 — Studio Konstruksi Segitiga Kongruen.
 * The reference △ABC sits on the left; the copy △DEF is built on the right by
 * one of three methods, step by step with animated instruments.
 * ========================================================================== */

export type Method = 'sss' | 'sas' | 'kaku';

export const METHOD_LABEL: Record<Method, string> = {
  sss: 'Salin 3 Sisi',
  sas: '2 Sisi & Sudut Apit',
  kaku: 'Jiplak & Gerak Kaku',
};

export interface StepInfo {
  title: string;
  text: string;
  tool: 'penggaris' | 'jangka' | 'busur' | 'jiplak' | 'mata';
}

export const STEPS: Record<Method, StepInfo[]> = {
  sss: [
    { title: 'Amati △ABC', text: 'Ukur ketiga sisi segitiga acuan: AB, BC, dan CA.', tool: 'mata' },
    { title: 'Salin alas DE = AB', text: 'Dengan penggaris, lukis ruas garis DE yang panjangnya sama dengan AB.', tool: 'penggaris' },
    { title: 'Busur dari D, r = AC', text: 'Buka jangka selebar AC, tusukkan jarum di D, lalu lukis busur.', tool: 'jangka' },
    { title: 'Busur dari E, r = BC', text: 'Buka jangka selebar BC, tusukkan jarum di E, lalu lukis busur hingga memotong busur pertama.', tool: 'jangka' },
    { title: 'Titik potong F', text: 'Titik potong kedua busur adalah F. Hubungkan D–F dan E–F: △DEF ≅ △ABC (S-S-S).', tool: 'penggaris' },
  ],
  sas: [
    { title: 'Amati △ABC', text: 'Ukur sisi AB, sisi AC, dan sudut apitnya ∠A.', tool: 'mata' },
    { title: 'Salin alas DE = AB', text: 'Dengan penggaris, lukis ruas garis DE yang panjangnya sama dengan AB.', tool: 'penggaris' },
    { title: 'Salin sudut ∠D = ∠A', text: 'Ukur ∠A dengan busur derajat, lalu lukis sudut yang sama besar di titik D.', tool: 'busur' },
    { title: 'Tandai DF = AC', text: 'Ukur AC, lalu tandai titik F pada kaki sudut sehingga DF = AC.', tool: 'jangka' },
    { title: 'Hubungkan E dan F', text: 'Sisi ketiga EF terbentuk dengan sendirinya: △DEF ≅ △ABC (S-Sd-S).', tool: 'penggaris' },
  ],
  kaku: [
    { title: 'Jiplak △ABC', text: 'Salin segitiga pada kertas kalkir (jiplakan) lalu angkat dari kertas.', tool: 'jiplak' },
    { title: 'Geser, putar, balik', text: 'Seret jiplakan, putar dengan pegangan/tombol, atau balik. Ukurannya tidak pernah berubah!', tool: 'jiplak' },
    { title: 'Uji Impit', text: 'Tekan "Uji Impit": jiplakan dikembalikan ke △ABC dan berimpit tepat — bentuk & ukuran sama, posisi boleh beda.', tool: 'mata' },
  ],
};

export interface KonstruksiState {
  method: Method;
  step: number;
  /** animation progress of the current step 0..1 */
  stepT: number;
  ref: [Pt, Pt, Pt];
  /** copy base start and direction */
  D: Pt;
  baseDeg: number;
  /** +1 → F on the same side as ABC's orientation (direct copy), −1 → mirror copy */
  apexSide: Side;
  /** tracing-paper copy pose (method 'kaku'): offset of centroid, rotation, mirror */
  trace: { offset: Pt; rot: number; flip: boolean };
  /** Uji Impit animation progress, null = off */
  impitT: number | null;
}

export const DEFAULT_REF: [Pt, Pt, Pt] = [
  { x: 0, y: 0 },
  { x: 6, y: 0 },
  { x: 2, y: 4 },
];

const initial: KonstruksiState = {
  method: 'sss',
  step: 0,
  stepT: 1,
  ref: DEFAULT_REF,
  D: { x: 10, y: -0.5 },
  baseDeg: 12,
  apexSide: 1,
  trace: { offset: { x: 11, y: 0.5 }, rot: -25, flip: false },
  impitT: null,
};

export const konstruksiStore = createStore<KonstruksiState>(initial, 'kongrulab_konstruksi_v1', (s) => ({
  method: s.method,
  ref: s.ref,
  D: s.D,
  baseDeg: s.baseDeg,
  apexSide: s.apexSide,
  trace: s.trace,
}));

export const useKonstruksi = konstruksiStore.use;
export const setKonstruksi = konstruksiStore.set;
export const getKonstruksi = konstruksiStore.get;

/* --------------------------------------------------------------- geometry */

/** Orientation sign of the reference so apexSide = +1 gives a direct copy. */
export const refSign = (ref: Pt[]): Side => (isCCW(ref) ? 1 : -1);

export interface Construction {
  D: Pt;
  E: Pt;
  F: Pt | null;
  /** lengths c = AB, b = AC, a = BC and ∠A */
  c: number;
  b: number;
  a: number;
  angA: number;
  side: Side;
}

export function construction(s: Pick<KonstruksiState, 'ref' | 'D' | 'baseDeg' | 'apexSide' | 'method'>): Construction {
  const [A, B, C] = s.ref;
  const c = dist(A, B), b = dist(A, C), a = dist(B, C);
  const angA = angleAt(B, A, C);
  const E = add(s.D, scale(dir(s.baseDeg), c));
  const side = (refSign(s.ref) * s.apexSide) as Side;
  const F = s.method === 'sas' ? apexSAS(s.D, E, angA, b, side) : apexSSS(s.D, E, b, a, side);
  return { D: s.D, E, F, c, b, a, angA, side };
}

/** Tracing-paper copy of the reference at its pose. */
export function tracePoints(ref: Pt[], trace: KonstruksiState['trace']): Pt[] {
  const g = centroid(ref);
  return ref.map((p) => {
    let v = sub(p, g);
    if (trace.flip) v = { x: -v.x, y: v.y };
    return add(add(g, trace.offset), rotate(v, trace.rot));
  });
}

/** The finished copy △DEF (or null while it is still being drawn). */
export function copyTriangle(s: KonstruksiState): Pt[] | null {
  if (s.method === 'kaku') return tracePoints(s.ref, s.trace);
  const k = construction(s);
  const last = STEPS[s.method].length - 1;
  if (!k.F || s.step < last) return null;
  return [k.D, k.E, k.F];
}

/* ---------------------------------------------------------------- actions */

export function setMethod(method: Method) {
  setKonstruksi({ method, step: 0, stepT: 1, impitT: null });
  frameAll();
}

export function goStep(delta: number) {
  setKonstruksi((s) => {
    const n = STEPS[s.method].length;
    const step = Math.max(0, Math.min(n - 1, s.step + delta));
    if (step === s.step) return {};
    return { step, stepT: delta > 0 ? 0 : 1, impitT: null };
  });
}

export function replayStep() {
  setKonstruksi({ stepT: 0, impitT: null });
}

export function frameAll() {
  const s = getKonstruksi();
  const k = construction(s);
  const pts = [...s.ref, k.D, k.E];
  if (k.F) pts.push(k.F);
  if (s.method === 'kaku') pts.push(...tracePoints(s.ref, s.trace));
  animateBoardView(frameView(pts, 18));
}

export function resetKonstruksi() {
  setKonstruksi({ ...initial, method: getKonstruksi().method });
  frameAll();
}

registerReset('konstruksi', resetKonstruksi);
