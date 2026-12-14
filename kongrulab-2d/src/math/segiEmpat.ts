/* ============================================================================
 * Modul 3 — Kekongruenan & Pembuktian Segi Empat: pure math.
 *   - shape builders (persegi, belah ketupat, persegi panjang, jajar genjang)
 *   - the 4 proof scenarios ABCD ↔ PQRS (rotated / mirrored copies)
 *   - element matcher logic (valid vertex correspondences, side images)
 *   - diagonal-split proof (which triangle criterion is justified, and why)
 *   - manual rigid pose (translate, rotate 15° steps, flip) + coincidence test
 * Angles in degrees, lengths in cm (1 graph unit).
 * ========================================================================== */

import {
  Pt,
  add,
  angleAt,
  centroid,
  compareCorresponding,
  dir,
  dist,
  fmtDeg,
  fmtLen,
  rotate,
  scale,
  sub,
  type CongruenceReport,
} from './geom';

export const NAMES_1 = ['A', 'B', 'C', 'D'] as const;
export const NAMES_2 = ['P', 'Q', 'R', 'S'] as const;

/* ------------------------------------------------------------ shape builders */

/** Square with lower-left corner `o`, counter-clockwise ABCD. */
export function squarePts(s: number, o: Pt): Pt[] {
  return [o, add(o, { x: s, y: 0 }), add(o, { x: s, y: s }), add(o, { x: 0, y: s })];
}

/** Rhombus / parallelogram PQRS: P = o, PQ along +x, angle at P = `angle`. */
export function parallelogramPts(a: number, b: number, angle: number, o: Pt): Pt[] {
  const q = add(o, { x: a, y: 0 });
  const v = scale(dir(angle), b);
  return [o, q, add(q, v), add(o, v)];
}

export const rhombusPts = (s: number, angle: number, o: Pt) => parallelogramPts(s, s, angle, o);

export function rectPts(w: number, h: number, o: Pt): Pt[] {
  return [o, add(o, { x: w, y: 0 }), add(o, { x: w, y: h }), add(o, { x: 0, y: h })];
}

/** Mirror across the vertical line through c (local x → −x). */
const flipX = (p: Pt, c: Pt): Pt => ({ x: 2 * c.x - p.x, y: p.y });

/**
 * Rigid placement: optional flip across the vertical axis through the
 * centroid, then rotation by `rot` about it, then move the centroid to `to`.
 */
export function placeRigid(pts: Pt[], rot: number, flip: boolean, to: Pt): Pt[] {
  const c = centroid(pts);
  return pts.map((p) => {
    const f = flip ? flipX(p, c) : p;
    return add(to, rotate(sub(f, c), rot));
  });
}

/* ---------------------------------------------------------------- scenarios */

export type ScenarioId = 'trapesium' | 'cermin' | 'jajar' | 'layang';

export interface QuadScenario {
  id: ScenarioId;
  /** chip label */
  label: string;
  title: string;
  /** how PQRS was obtained (for the inspector) */
  note: string;
  abcd: Pt[];
  pqrs: Pt[];
  /** PQRS is the mirror image of ABCD */
  mirrored: boolean;
  /** rotation used to build PQRS (multiple of 15°) */
  rot: number;
}

const LEFT: Pt = { x: -6.5, y: 0 };
const RIGHT: Pt = { x: 6.5, y: 0 };

function scenario(id: ScenarioId, label: string, title: string, note: string, base: Pt[], rot: number, mirrored: boolean): QuadScenario {
  return { id, label, title, note, abcd: placeRigid(base, 0, false, LEFT), pqrs: placeRigid(base, rot, mirrored, RIGHT), mirrored, rot };
}

const c70 = Math.cos((70 * Math.PI) / 180) * 5;
const s70 = Math.sin((70 * Math.PI) / 180) * 5;

export const SCENARIOS: QuadScenario[] = [
  scenario(
    'trapesium',
    'Trapesium Terputar',
    'Trapesium siku-siku terputar',
    'PQRS adalah salinan ABCD yang digeser lalu diputar 105°.',
    [
      { x: -3.5, y: -2.5 },
      { x: 4, y: -2.5 },
      { x: 1, y: 1.5 },
      { x: -3.5, y: 1.5 },
    ],
    105,
    false,
  ),
  scenario(
    'cermin',
    'Segi Empat Tercermin',
    'Segi empat sembarang tercermin',
    'PQRS adalah bayangan cermin ABCD (dibalik), lalu diputar 30° dan digeser.',
    [
      { x: -3, y: -2 },
      { x: 4, y: -2 },
      { x: 2, y: 3 },
      { x: -2.5, y: 1.5 },
    ],
    30,
    true,
  ),
  scenario(
    'jajar',
    'Jajar Genjang 8 × 5',
    'Jajar genjang AB = 8 cm, BC = 5 cm, ∠A = 70°',
    'Contoh data JSON PRD: sisi 8/5/8/5 dan sudut 70°/110°/70°/110°; PQRS diputar 60°.',
    [
      { x: 0, y: 0 },
      { x: 8, y: 0 },
      { x: 8 + c70, y: s70 },
      { x: c70, y: s70 },
    ],
    60,
    false,
  ),
  scenario(
    'layang',
    'Layang-Layang',
    'Layang-layang tercermin & terputar',
    'PQRS adalah bayangan cermin ABCD yang diputar 120° dan digeser.',
    [
      { x: 0, y: -4 },
      { x: 3, y: 0 },
      { x: 0, y: 2 },
      { x: -3, y: 0 },
    ],
    120,
    true,
  ),
];

export const scenarioById = (id: ScenarioId) => SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0];

/* ----------------------------------------------------- correspondence logic */

/** All vertex correspondences corr (a[i] ↔ b[corr[i]]) that make a ≅ b. */
export function validCorrespondences(a: Pt[], b: Pt[], tolLen = 0.05, tolDeg = 0.5): number[][] {
  const n = a.length;
  const out: number[][] = [];
  for (const d of [1, -1]) {
    for (let s = 0; s < n; s++) {
      const order = a.map((_, i) => (((s + d * i) % n) + n) % n);
      if (compareCorresponding(a, order.map((k) => b[k]), tolLen, tolDeg).congruent) out.push(order);
    }
  }
  return out;
}

/** Correspondences consistent with the vertex pairs chosen so far (null = open). */
export function consistent(valid: number[][], chosen: Array<number | null>): number[][] {
  return valid.filter((c) => chosen.every((j, i) => j === null || c[i] === j));
}

/** Can a[i] be paired with b[j] given the pairs chosen so far? */
export function vertexPairOk(valid: number[][], chosen: Array<number | null>, i: number, j: number): boolean {
  if (chosen[i] !== null || chosen.includes(j)) return false;
  return consistent(valid, chosen).some((c) => c[i] === j);
}

/** Side index in b (b[k] → b[k+1]) joining b[j0] and b[j1], or −1 when not adjacent. */
export function sideIndexBetween(n: number, j0: number, j1: number): number {
  if ((j0 + 1) % n === j1) return j0;
  if ((j1 + 1) % n === j0) return j1;
  return -1;
}

/** Side of b that corresponds to side i of a (a[i] a[i+1]) under corr. */
export const sideImage = (corr: number[], i: number) => sideIndexBetween(corr.length, corr[i], corr[(i + 1) % corr.length]);

export const sideName = (names: readonly string[], i: number) => `${names[i]}${names[(i + 1) % names.length]}`;

/** Side name of b written in correspondence order (AB ↔ "PQ", even for a mirrored copy). */
export const imageSideName = (corr: number[], names: readonly string[], i: number) => `${names[corr[i]]}${names[corr[(i + 1) % corr.length]]}`;

export const corrText = (corr: number[]) => corr.map((j, i) => `${NAMES_1[i]}↔${NAMES_2[j]}`).join(', ');
export const corrTarget = (corr: number[]) => corr.map((j) => NAMES_2[j]).join('');

/**
 * Tick / arc counts for equal-measure groups: equal values share a count
 * (1, 2, 3, …) in order of first appearance.
 */
export function equalityMarks(values: number[], tol: number): number[] {
  const reps: number[] = [];
  return values.map((v) => {
    let k = reps.findIndex((r) => Math.abs(r - v) <= tol);
    if (k < 0) {
      reps.push(v);
      k = reps.length - 1;
    }
    return k + 1;
  });
}

/* ------------------------------------------------- Sub-Lab 3A: syarat ganda */

export type SyaratKasus = 'sisi' | 'sudut';

export interface SyaratVerdict {
  report: CongruenceReport;
  verdict: 'kongruen' | 'hanya-sisi' | 'hanya-sudut' | 'tidak';
  text: string;
}

/** Double-condition check with the natural correspondence A↔P, B↔Q, C↔R, D↔S. */
export function syaratVerdict(abcd: Pt[], pqrs: Pt[]): SyaratVerdict {
  const report = compareCorresponding(abcd, pqrs, 0.05, 0.5);
  if (report.congruent) return { report, verdict: 'kongruen', text: 'Kedua syarat terpenuhi: ABCD ≅ PQRS.' };
  if (report.allSides)
    return { report, verdict: 'hanya-sisi', text: 'Sisi bersesuaian sama panjang, tetapi sudutnya berbeda — tidak kongruen.' };
  if (report.allAngles)
    return { report, verdict: 'hanya-sudut', text: 'Sudut bersesuaian sama besar, tetapi sisinya berbeda — tidak kongruen.' };
  return { report, verdict: 'tidak', text: 'Sisi maupun sudut bersesuaian tidak sama — tidak kongruen.' };
}

/* ----------------------------------------------- Sub-Lab 3B: diagonal split */

export const CRITERIA = ['S-S-S', 'S-Sd-S', 'Sd-S-Sd', 'Sd-Sd-S'] as const;
export type Criterion = (typeof CRITERIA)[number];

export const CRITERION_HINT: Record<Criterion, string> = {
  'S-S-S': 'tiga sisi',
  'S-Sd-S': 'dua sisi & sudut apit',
  'Sd-S-Sd': 'dua sudut & sisi apit',
  'Sd-Sd-S': 'dua sudut & satu sisi',
};

/** Element of a triangle in quad-vertex indices (same indices for ABCD and PQRS). */
export type TriElement = { kind: 'side'; i: number; j: number } | { kind: 'angle'; at: number; from: number; to: number };

export interface ProofLine {
  /** KaTeX statement */
  tex: string;
  /** plain-language reason */
  reason: string;
  element: TriElement;
  /** known from the quadrilateral data (true) or derived from pair 1 (false) */
  given: boolean;
}

export interface DiagonalCheck {
  ok: boolean;
  lines: ProofLine[];
  /** why it fails (missing facts) */
  missing: string[];
  /** ΔABC ≅ ΔPQR statement */
  statement: string;
}

/** Triangle vertex order for the two halves cut by diagonal AC: ABC and ADC. */
export const DIAG_TRIS: [number, number, number][] = [
  [0, 1, 2],
  [0, 3, 2],
];

const n1 = (i: number) => NAMES_1[i];
const n2 = (i: number) => NAMES_2[i];
const tri1 = (t: number[]) => t.map(n1).join('');
const tri2 = (t: number[]) => t.map(n2).join('');

export const diagStatement = (pair: 0 | 1) => `\\triangle ${tri1(DIAG_TRIS[pair])} \\cong \\triangle ${tri2(DIAG_TRIS[pair])}`;

/**
 * Is the chosen criterion justified for triangle pair `pair` (0 = ABC/PQR,
 * 1 = ADC/PSR)? Known facts: all quad sides & angles (ABCD ≅ PQRS data).
 * The diagonal AC = PR and the split angles (∠BAC …) are only known after
 * pair 0 is proven — so pair 0 must use S-Sd-S, pair 1 may use any criterion.
 */
export function diagonalCheck(a: Pt[], pair: 0 | 1, criterion: Criterion, pair0Proven: boolean): DiagonalCheck {
  const [X, Y, Z] = DIAG_TRIS[pair];
  const len = (i: number, j: number) => fmtLen(dist(a[i], a[j]));
  const ang = (at: number, from: number, to: number) => fmtDeg(angleAt(a[from], a[at], a[to]));
  const derived = pair === 1 && pair0Proven;

  const side = (i: number, j: number): ProofLine => {
    const isDiag = (i === 0 && j === 2) || (i === 2 && j === 0);
    return {
      tex: `${n1(i)}${n1(j)} = ${n2(i)}${n2(j)}`,
      reason: isDiag
        ? `diagonal bersama, ${len(i, j)} (akibat ${'Δ'}ABC ≅ ${'Δ'}PQR)`
        : `sisi segi empat bersesuaian, ${len(i, j)}`,
      element: { kind: 'side', i, j },
      given: !isDiag,
    };
  };
  const fullAngle = (at: number, from: number, to: number): ProofLine => ({
    tex: `\\angle ${n1(at)} = \\angle ${n2(at)}`,
    reason: `sudut segi empat bersesuaian, ${ang(at, from, to)}`,
    element: { kind: 'angle', at, from, to },
    given: true,
  });
  /** angle of the triangle at A or C: part of the quad angle cut by the diagonal */
  const splitAngle = (at: number, from: number, to: number): ProofLine => {
    const other = pair === 1 ? DIAG_TRIS[0][1] : DIAG_TRIS[1][1];
    return {
      tex: `\\angle ${n1(from)}${n1(at)}${n1(to)} = \\angle ${n2(from)}${n2(at)}${n2(to)}`,
      reason: `∠${n1(at)} − ∠${n1(other)}${n1(at)}${n1(to)} = ∠${n2(at)} − ∠${n2(other)}${n2(at)}${n2(to)}, ${ang(at, from, to)}`,
      element: { kind: 'angle', at, from, to },
      given: false,
    };
  };

  let lines: ProofLine[];
  switch (criterion) {
    case 'S-Sd-S':
      lines = [side(X, Y), fullAngle(Y, X, Z), side(Y, Z)];
      break;
    case 'S-S-S':
      lines = [side(X, Y), side(Y, Z), side(X, Z)];
      break;
    case 'Sd-S-Sd':
      lines = [splitAngle(X, Y, Z), side(X, Z), splitAngle(Z, Y, X)];
      break;
    case 'Sd-Sd-S':
      lines = [splitAngle(X, Y, Z), fullAngle(Y, X, Z), side(Y, Z)];
      break;
  }
  const missing = derived
    ? []
    : lines
        .filter((l) => !l.given)
        .map((l) =>
          l.element.kind === 'side'
            ? `${n1(l.element.i)}${n1(l.element.j)} = ${n2(l.element.i)}${n2(l.element.j)} belum diketahui (diagonal baru ditarik)`
            : `∠${n1(l.element.from)}${n1(l.element.at)}${n1(l.element.to)} belum diketahui (∠${n1(l.element.at)} terbelah diagonal)`,
        );
  return { ok: missing.length === 0, lines, missing, statement: diagStatement(pair) };
}

/* -------------------------------------------- Sub-Lab 3B: rigid motion check */

/** Manual pose of the movable copy: q = c0 + d + R(rot)·F^flip(p − c0). */
export interface RigidPoseState {
  dx: number;
  dy: number;
  rot: number;
  flip: boolean;
}

export const IDENTITY_POSE: RigidPoseState = { dx: 0, dy: 0, rot: 0, flip: false };

export function applyPose(pts: Pt[], pose: RigidPoseState): Pt[] {
  const c = centroid(pts);
  return pts.map((p) => {
    const v = sub(p, c);
    const f = pose.flip ? { x: -v.x, y: v.y } : v;
    return add(add(c, { x: pose.dx, y: pose.dy }), rotate(f, pose.rot));
  });
}

const norm180 = (a: number) => {
  const r = ((((a + 180) % 360) + 360) % 360) - 180;
  return Object.is(r, -0) ? 0 : r;
};

/** Rotate the copy by `step` degrees about its current centroid. */
export const rotatePose = (p: RigidPoseState, step: number): RigidPoseState => ({ ...p, rot: norm180(p.rot + step) });

/** Flip the copy across the vertical line through its current centroid. */
export const flipPose = (p: RigidPoseState): RigidPoseState => ({ ...p, rot: norm180(-p.rot), flip: !p.flip });

/**
 * Where each vertex of `moved` lands on `target` (nearest vertex index) when
 * every vertex is within `tol`; null when the shapes do not coincide.
 */
export function landing(moved: Pt[], target: Pt[], tol = 0.05): number[] | null {
  const out: number[] = [];
  for (const p of moved) {
    let best = -1, bd = Infinity;
    target.forEach((q, k) => {
      const d = dist(p, q);
      if (d < bd) {
        bd = d;
        best = k;
      }
    });
    if (bd > tol || out.includes(best)) return null;
    out.push(best);
  }
  return out;
}

/**
 * Snap a nearly-aligned pose: when the posed copy is within `tol` of the
 * target vertex set, return the pose translated exactly onto it.
 */
export function snapPose(src: Pt[], pose: RigidPoseState, target: Pt[], tol = 0.6): RigidPoseState | null {
  const moved = applyPose(src, pose);
  if (!landing(moved, target, tol)) return null;
  const shift = sub(centroid(target), centroid(moved));
  const exact = { ...pose, dx: pose.dx + shift.x, dy: pose.dy + shift.y };
  return landing(applyPose(src, exact), target, 1e-6) ? exact : null;
}
