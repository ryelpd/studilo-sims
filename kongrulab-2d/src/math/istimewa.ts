/* ============================================================================
 * Modul 4 — Eksplorasi Ciri & Hierarki Segi Empat Istimewa.
 *
 *  - Parametrised special quadrilaterals: θ = [shape params…, ox, oy, rot].
 *    Local vertices A, B, C, D (counter-clockwise) are rotated by `rot` (deg)
 *    and translated by (ox, oy), so every θ is a valid member of its family.
 *  - Constraint solver: dragging vertex i to a target T (keeping the opposite
 *    vertex fixed) solves for θ with a projected Levenberg–Marquardt step, so
 *    the shape never loses its identity (rhombus keeps 4 equal sides, …).
 *  - Symmetry helpers (fold halves, rotation matches, animation timelines),
 *    the hierarchy tree and the property matrix.
 * ========================================================================== */

import {
  P,
  Pt,
  QUAD_LABEL,
  QuadKind,
  QuadProps,
  add,
  centroid,
  cross,
  dir,
  dist,
  dot,
  ease,
  mid,
  project,
  quadProperties,
  rotate,
  scale,
  sub,
} from './geom';

/* ----------------------------------------------------------------- shapes */

export type ShapeId = 'jajar-genjang' | 'persegi-panjang' | 'belah-ketupat' | 'persegi' | 'trapesium' | 'layang-layang';
export type TrapType = 'sama-kaki' | 'siku-siku' | 'sembarang';
/** One parametrised family per special quadrilateral (trapezium split in 3). */
export type DefKey = Exclude<QuadKind, 'segi-empat'>;

export const SHAPES: Array<{ id: ShapeId; label: string }> = [
  { id: 'jajar-genjang', label: 'Jajar Genjang' },
  { id: 'persegi-panjang', label: 'Persegi Panjang' },
  { id: 'belah-ketupat', label: 'Belah Ketupat' },
  { id: 'persegi', label: 'Persegi' },
  { id: 'trapesium', label: 'Trapesium' },
  { id: 'layang-layang', label: 'Layang-Layang' },
];

export const TRAP_TYPES: Array<{ id: TrapType; label: string }> = [
  { id: 'sama-kaki', label: 'Sama Kaki' },
  { id: 'siku-siku', label: 'Siku-Siku' },
  { id: 'sembarang', label: 'Sembarang' },
];

export const DEF_KEYS: DefKey[] = [
  'jajar-genjang',
  'persegi-panjang',
  'belah-ketupat',
  'persegi',
  'trapesium-sama-kaki',
  'trapesium-siku-siku',
  'trapesium',
  'layang-layang',
];

export function defKeyOf(shape: ShapeId, trap: TrapType): DefKey {
  if (shape !== 'trapesium') return shape;
  return trap === 'sama-kaki' ? 'trapesium-sama-kaki' : trap === 'siku-siku' ? 'trapesium-siku-siku' : 'trapesium';
}

export function shapeOfKey(k: DefKey): { shape: ShapeId; trap: TrapType | null } {
  if (k === 'trapesium-sama-kaki') return { shape: 'trapesium', trap: 'sama-kaki' };
  if (k === 'trapesium-siku-siku') return { shape: 'trapesium', trap: 'siku-siku' };
  if (k === 'trapesium') return { shape: 'trapesium', trap: 'sembarang' };
  return { shape: k, trap: null };
}

export const KEY_LABEL = (k: QuadKind) => QUAD_LABEL[k];

export interface ParamSpec {
  name: string;
  unit: 'cm' | '°';
  min: number;
  max: number;
}

export interface ShapeDef {
  key: DefKey;
  params: ParamSpec[];
  init: number[];
  /** A, B, C, D in the local frame (counter-clockwise). */
  local: (p: number[]) => Pt[];
  /** coupled constraints after the box clamp (e.g. trapezium top < bottom) */
  couple?: (p: number[]) => number[];
  /** gentle magnets toward special cases (90°, equal sides) */
  magnet?: (p: number[]) => number[];
}

const len = (name: string, min = 0.8, max = 30): ParamSpec => ({ name, unit: 'cm', min, max });
const ang = (name: string, min = 15, max = 165): ParamSpec => ({ name, unit: '°', min, max });

/** Magnet windows. */
export const MAGNET_DEG = 2.5;
export const MAGNET_LEN = 0.2;
const mag90 = (a: number) => (Math.abs(a - 90) <= MAGNET_DEG ? 90 : a);
const magEq = (target: number, v: number) => (Math.abs(target - v) <= MAGNET_LEN ? target : v);
const topBelowBase = (p: number[], ia: number, ic: number) => {
  const q = p.slice();
  q[ic] = Math.min(q[ic], q[ia] - 0.5);
  return q;
};

export const DEFS: Record<DefKey, ShapeDef> = {
  'jajar-genjang': {
    key: 'jajar-genjang',
    params: [len('a'), len('b'), ang('α')],
    init: [7, 4.5, 60],
    local: ([a, b, al]) => {
      const D = scale(dir(al), b);
      return [P(0, 0), P(a, 0), add(P(a, 0), D), D];
    },
    magnet: ([a, b, al]) => [a, magEq(a, b), mag90(al)],
  },
  'persegi-panjang': {
    key: 'persegi-panjang',
    params: [len('p'), len('l')],
    init: [7, 4],
    local: ([a, b]) => [P(0, 0), P(a, 0), P(a, b), P(0, b)],
    magnet: ([a, b]) => [a, magEq(a, b)],
  },
  'belah-ketupat': {
    key: 'belah-ketupat',
    params: [len('s'), ang('α')],
    init: [5, 60],
    local: ([s, al]) => {
      const D = scale(dir(al), s);
      return [P(0, 0), P(s, 0), add(P(s, 0), D), D];
    },
    magnet: ([s, al]) => [s, mag90(al)],
  },
  persegi: {
    key: 'persegi',
    params: [len('s')],
    init: [5],
    local: ([s]) => [P(0, 0), P(s, 0), P(s, s), P(0, s)],
  },
  'trapesium-sama-kaki': {
    key: 'trapesium-sama-kaki',
    params: [len('a', 1.5), len('c', 0.5), len('t')],
    init: [8, 4, 4],
    local: ([a, c, h]) => [P(0, 0), P(a, 0), P((a + c) / 2, h), P((a - c) / 2, h)],
    couple: (p) => topBelowBase(p, 0, 1),
  },
  'trapesium-siku-siku': {
    key: 'trapesium-siku-siku',
    params: [len('a', 1.5), len('c', 0.5), len('t')],
    init: [7, 4, 4],
    local: ([a, c, h]) => [P(0, 0), P(a, 0), P(c, h), P(0, h)],
    couple: (p) => topBelowBase(p, 0, 1),
  },
  trapesium: {
    key: 'trapesium',
    params: [len('a', 1.5), { name: 'd', unit: 'cm', min: -30, max: 30 }, len('c', 0.5), len('t')],
    init: [8, 1.5, 4, 4],
    local: ([a, d, c, h]) => [P(0, 0), P(a, 0), P(d + c, h), P(d, h)],
    couple: (p) => topBelowBase(p, 0, 2),
  },
  'layang-layang': {
    key: 'layang-layang',
    params: [len('w', 0.5), len('p', 0.5), len('q', 0.5)],
    init: [3, 2, 5],
    // symmetry axis AC along local +y, diagonals cross at (0, p)
    local: ([w, p, q]) => [P(0, 0), P(w, p), P(0, p + q), P(-w, p)],
    magnet: ([w, p, q]) => {
      const q2 = magEq(p, q);
      return [q2 === p ? magEq(p, w) : w, p, q2];
    },
  },
};

/* ------------------------------------------------------------ θ ↔ vertices */

export const nShape = (def: ShapeDef) => def.params.length;

export function vertices(def: ShapeDef, theta: number[]): Pt[] {
  const n = nShape(def);
  const o = P(theta[n], theta[n + 1]);
  const r = theta[n + 2];
  return def.local(theta.slice(0, n)).map((p) => add(o, rotate(p, r)));
}

/** Default pose: centroid at `center`, base horizontal. */
export function initialTheta(def: ShapeDef, center: Pt = P(6, 3), rot = 0): number[] {
  const c = centroid(vertices(def, [...def.init, 0, 0, rot]));
  return [...def.init, center.x - c.x, center.y - c.y, rot];
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Box-clamp + coupled constraints on the shape params (pose untouched). */
export function constrain(def: ShapeDef, theta: number[]): number[] {
  const n = nShape(def);
  let p = theta.slice(0, n).map((v, k) => clamp(v, def.params[k].min, def.params[k].max));
  if (def.couple) p = def.couple(p);
  return [...p, ...theta.slice(n)];
}

export function translateTheta(def: ShapeDef, theta: number[], d: Pt): number[] {
  const n = nShape(def);
  const t = theta.slice();
  t[n] += d.x;
  t[n + 1] += d.y;
  return t;
}

/** Translate so that vertex i sits exactly at `at`. */
function anchor(def: ShapeDef, theta: number[], i: number, at: Pt): number[] {
  return translateTheta(def, theta, sub(at, vertices(def, theta)[i]));
}

const normDeg = (a: number) => {
  let r = ((a + 180) % 360 + 360) % 360 - 180;
  if (r === -180) r = 180;
  return r;
};

/* ------------------------------------------------------- constraint solver */

/*
 * Cost ladder (per cm² of motion): shape params ≪ moving the two free
 * vertices ≪ moving / turning the whole figure ≪ missing the target.
 */
const SHAPE_REG = 1e-7;
const POSE_REG = 5e-2;
/** cm moved per degree for a vertex ≈ 7 cm away (unit calibration). */
const DEG_SCALE = 0.12;
const FIX_W = 3;
const STILL_W = Math.sqrt(1e-4);

function regWeights(def: ShapeDef): number[] {
  const w = def.params.map((s) => SHAPE_REG * (s.unit === '°' ? DEG_SCALE ** 2 : 1));
  return [...w, POSE_REG, POSE_REG, POSE_REG * DEG_SCALE ** 2];
}

/** Gaussian elimination with partial pivoting (small dense systems). */
export function solveLinear(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    if (Math.abs(M[piv][c]) < 1e-14) return null;
    [M[c], M[piv]] = [M[piv], M[c]];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      if (f === 0) continue;
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
    x[r] = s / M[r][r];
  }
  return x;
}

export interface DragOptions {
  /** world position the opposite vertex must keep (null = free) */
  fixed?: Pt | null;
  /** round lengths to 0,5 cm and angles to 1° */
  snap?: boolean;
}

export const SNAP_LEN = 0.5;
export const SNAP_DEG = 1;

/** Magnets (always) + rounding (snap), then re-anchor the fixed vertex. */
export function finishTheta(def: ShapeDef, theta: number[], fixedIndex: number | null, fixed: Pt | null, snap: boolean): number[] {
  const n = nShape(def);
  let p = theta.slice(0, n);
  if (snap) p = p.map((v, k) => (def.params[k].unit === '°' ? Math.round(v / SNAP_DEG) * SNAP_DEG : Math.round(v / SNAP_LEN) * SNAP_LEN));
  if (def.magnet) p = def.magnet(p);
  let t = constrain(def, [...p, ...theta.slice(n)]);
  t[n + 2] = normDeg(t[n + 2]);
  if (fixed && fixedIndex !== null) t = anchor(def, t, fixedIndex, fixed);
  return t;
}

/**
 * Drag vertex `i` toward `target`. Minimises
 *   |V_i − T|² + w|V_opp − F|² + s Σ|ΔV_other|² + Σ μ_k (θ_k − θ0_k)²
 * over the feasible set; shape params are cheap, pose params expensive, so
 * a drag reshapes first (moving the other two vertices as little as
 * possible) and only moves / rotates the figure when needed.
 */
export function solveDrag(def: ShapeDef, theta0: number[], i: number, target: Pt, opts: DragOptions = {}): number[] {
  const F = opts.fixed ?? null;
  const opp = (i + 2) % 4;
  const reg = regWeights(def);
  const others = [(i + 1) % 4, (i + 3) % 4];
  const cost = (r: number[]) => r.reduce((s, x) => s + x * x, 0);

  /** One regularised Levenberg–Marquardt solve around `base`. */
  const pass = (base: number[]) => {
    const v0 = vertices(def, base);
    const residuals = (th: number[]) => {
      const v = vertices(def, th);
      const r = [v[i].x - target.x, v[i].y - target.y];
      if (F) r.push(FIX_W * (v[opp].x - F.x), FIX_W * (v[opp].y - F.y));
      for (const k of others) r.push(STILL_W * (v[k].x - v0[k].x), STILL_W * (v[k].y - v0[k].y));
      for (let k = 0; k < th.length; k++) r.push(Math.sqrt(reg[k]) * (th[k] - base[k]));
      return r;
    };
    let th = base;
    let r = residuals(th);
    let c = cost(r);
    let lambda = 1e-3;
    const n = th.length;
    for (let it = 0; it < 60 && c > 1e-18; it++) {
      // forward-difference Jacobian
      const J: number[][] = r.map(() => new Array<number>(n).fill(0));
      for (let k = 0; k < n; k++) {
        const h = 1e-7 * Math.max(1, Math.abs(th[k]));
        const t2 = th.slice();
        t2[k] += h;
        const r2 = residuals(t2);
        for (let m = 0; m < r.length; m++) J[m][k] = (r2[m] - r[m]) / h;
      }
      const JTJ = Array.from({ length: n }, (_, a) => Array.from({ length: n }, (_, b) => J.reduce((s, row) => s + row[a] * row[b], 0)));
      const JTr = Array.from({ length: n }, (_, a) => J.reduce((s, row, m) => s + row[a] * r[m], 0));
      let stepped = false;
      for (let tries = 0; tries < 12; tries++) {
        const A = JTJ.map((row, a) => row.map((v, b) => (a === b ? v * (1 + lambda) + 1e-14 : v)));
        const d = solveLinear(A, JTr.map((v) => -v));
        if (!d) {
          lambda *= 10;
          continue;
        }
        const cand = constrain(def, th.map((t, k) => t + d[k]));
        const rc = residuals(cand);
        const cc = cost(rc);
        if (cc < c) {
          const gain = c - cc;
          th = cand;
          r = rc;
          c = cc;
          lambda = Math.max(1e-12, lambda / 3);
          stepped = gain > 1e-16 * Math.max(1, c);
          break;
        }
        lambda *= 4;
      }
      if (!stepped) break;
    }
    return th;
  };

  // re-basing passes let the figure turn / slide when the target demands it
  let th = constrain(def, theta0);
  for (let k = 0; k < 4; k++) {
    th = pass(th);
    if (dist(vertices(def, th)[i], target) < 1e-4) break;
  }
  return finishTheta(def, th, F ? opp : null, F, !!opts.snap);
}

/* ------------------------------------------------------------ properties */

export type Tri = 'ya' | 'tidak' | 'sebagian';
export interface RowValue {
  v: Tri;
  text?: string;
}
export type PropGroup = 'Sisi' | 'Sudut' | 'Diagonal' | 'Simetri';
export interface PropRow {
  id: string;
  group: PropGroup;
  label: string;
  eval: (p: QuadProps) => RowValue;
}

const TOL_LEN = 0.05;
const eqL = (a: number, b: number) => Math.abs(a - b) <= TOL_LEN;
const yes = (b: boolean): RowValue => ({ v: b ? 'ya' : 'tidak' });

export const PROP_ROWS: PropRow[] = [
  {
    id: 'sejajar',
    group: 'Sisi',
    label: 'Sisi berhadapan sejajar',
    eval: (p) => {
      const n = p.parallelPairs.filter(Boolean).length;
      return n === 2 ? { v: 'ya', text: '2 pasang' } : n === 1 ? { v: 'sebagian', text: 'tepat 1 pasang' } : { v: 'tidak' };
    },
  },
  {
    id: 'berhadapan-sama',
    group: 'Sisi',
    label: 'Sisi berhadapan sama panjang',
    eval: (p) => yes(eqL(p.sides[0], p.sides[2]) && eqL(p.sides[1], p.sides[3])),
  },
  { id: 'empat-sama', group: 'Sisi', label: 'Keempat sisi sama panjang', eval: (p) => yes(p.equalSides.some((g) => g.length === 4)) },
  {
    id: 'berdekatan-sama',
    group: 'Sisi',
    label: 'Dua pasang sisi berdekatan sama panjang',
    eval: (p) => {
      const s = p.sides;
      return yes((eqL(s[0], s[1]) && eqL(s[2], s[3])) || (eqL(s[1], s[2]) && eqL(s[3], s[0])));
    },
  },
  {
    id: 'siku',
    group: 'Sudut',
    label: 'Sudut siku-siku (90°)',
    eval: (p) => {
      const n = p.rightAngles.filter(Boolean).length;
      return n === 4 ? { v: 'ya', text: 'keempatnya' } : n > 0 ? { v: 'sebagian', text: `${n} sudut` } : { v: 'tidak' };
    },
  },
  {
    id: 'berhadapan-sudut',
    group: 'Sudut',
    label: 'Sudut berhadapan sama besar',
    eval: (p) => {
      const n = p.oppositeAnglesEqual.filter(Boolean).length;
      return n === 2 ? { v: 'ya', text: '2 pasang' } : n === 1 ? { v: 'sebagian', text: '1 pasang' } : { v: 'tidak' };
    },
  },
  {
    id: 'sepihak',
    group: 'Sudut',
    label: 'Sudut sepihak berjumlah 180°',
    eval: (p) => {
      const n = p.parallelPairs.filter(Boolean).length;
      return n === 2 ? { v: 'ya', text: '4 pasang' } : n === 1 ? { v: 'ya', text: '2 pasang' } : { v: 'tidak' };
    },
  },
  { id: 'diag-sama', group: 'Diagonal', label: 'Diagonal sama panjang', eval: (p) => yes(p.diagonals.equal) },
  {
    id: 'diag-bagi',
    group: 'Diagonal',
    label: 'Diagonal saling membagi dua sama panjang',
    eval: (p) =>
      p.diagonals.bisectEachOther
        ? { v: 'ya' }
        : p.diagonals.acBisected || p.diagonals.bdBisected
          ? { v: 'sebagian', text: 'hanya 1 terbagi dua' }
          : { v: 'tidak' },
  },
  { id: 'diag-tegak', group: 'Diagonal', label: 'Diagonal berpotongan tegak lurus', eval: (p) => yes(p.diagonals.perpendicular) },
  {
    id: 'diag-sudut',
    group: 'Diagonal',
    label: 'Diagonal membagi sudut sama besar',
    eval: (p) => {
      const n = p.diagonals.bisectsAngles.filter(Boolean).length;
      return n === 2 ? { v: 'ya', text: 'kedua diagonal' } : n === 1 ? { v: 'sebagian', text: '1 diagonal' } : { v: 'tidak' };
    },
  },
  {
    id: 'lipat',
    group: 'Simetri',
    label: 'Simetri lipat',
    eval: (p) => (p.foldSymmetry > 0 ? { v: 'ya', text: `${p.foldSymmetry} sumbu` } : { v: 'tidak', text: 'tidak ada' }),
  },
  {
    id: 'putar',
    group: 'Simetri',
    label: 'Simetri putar',
    eval: (p) => (p.rotationalSymmetry > 1 ? { v: 'ya', text: `orde ${p.rotationalSymmetry}` } : { v: 'tidak', text: 'tidak ada' }),
  },
];

/** Properties of the generic (canonical) member of a family. */
export function canonicalPoints(key: DefKey): Pt[] {
  const def = DEFS[key];
  return vertices(def, initialTheta(def));
}
export const canonicalProps = (key: DefKey) => quadProperties(canonicalPoints(key));

/** PRD JSON record ("special_quadrilateral_properties"). */
export function propertyRecord(id: string, p: QuadProps) {
  return {
    id,
    all_sides_equal: p.equalSides.some((g) => g.length === 4),
    opposite_sides_parallel: p.parallelPairs[0] && p.parallelPairs[1],
    all_angles_90: p.rightAngles.every(Boolean),
    diagonals_equal_length: p.diagonals.equal,
    diagonals_perpendicular: p.diagonals.perpendicular,
    diagonals_bisect_each_other: p.diagonals.bisectEachOther,
    fold_symmetry: p.foldSymmetry,
    rotational_symmetry: p.rotationalSymmetry,
  };
}

/** Co-interior ("sepihak") angle pairs along the parallel sides. */
export function sepihakPairs(p: QuadProps): Array<{ i: number; j: number; sum: number }> {
  const out: Array<{ i: number; j: number; sum: number }> = [];
  const a = p.angles;
  if (p.parallelPairs[0]) out.push({ i: 0, j: 3, sum: a[0] + a[3] }, { i: 1, j: 2, sum: a[1] + a[2] });
  if (p.parallelPairs[1]) out.push({ i: 0, j: 1, sum: a[0] + a[1] }, { i: 2, j: 3, sum: a[2] + a[3] });
  return out;
}

/** Groups of equal angles (≥ 2 members), for colour coding. */
export function equalAngleGroups(angles: number[], tolDeg = 0.5): number[][] {
  const used = new Set<number>();
  const out: number[][] = [];
  angles.forEach((v, i) => {
    if (used.has(i)) return;
    const g = angles.map((_, j) => j).filter((j) => !used.has(j) && Math.abs(angles[j] - v) <= tolDeg);
    g.forEach((j) => used.add(j));
    if (g.length >= 2) out.push(g);
  });
  return out;
}

/* ------------------------------------------------------------- symmetry */

/** Keep the part of a polygon on one side of line ab (side +1 = left). */
export function clipHalfPlane(poly: Pt[], a: Pt, b: Pt, side: 1 | -1): Pt[] {
  const d = sub(b, a);
  const s = (p: Pt) => side * cross(d, sub(p, a));
  const out: Pt[] = [];
  for (let k = 0; k < poly.length; k++) {
    const p = poly[k], q = poly[(k + 1) % poly.length];
    const sp = s(p), sq = s(q);
    if (sp >= -1e-9) out.push(p);
    if ((sp > 1e-9 && sq < -1e-9) || (sp < -1e-9 && sq > 1e-9)) {
      const t = sp / (sp - sq);
      out.push(add(p, scale(sub(q, p), t)));
    }
  }
  return out;
}

/** 2D picture of folding over line ab: u = 0 original, ½ flat on the axis, 1 mirrored. */
export function foldPoint(p: Pt, a: Pt, b: Pt, u: number): Pt {
  const { foot } = project(p, a, b);
  return add(foot, scale(sub(p, foot), 1 - 2 * u));
}

const NAMES = ['A', 'B', 'C', 'D'];

/** Readable name of a fold axis: "diagonal AC" or "garis tengah AB–DC". */
export function axisName(q: Pt[], a: Pt, b: Pt, tol = 0.08): string {
  const d = sub(b, a);
  const L = Math.hypot(d.x, d.y) || 1;
  const on = (p: Pt) => Math.abs(cross(d, sub(p, a))) / L <= tol;
  const vs = q.map((p, i) => (on(p) ? i : -1)).filter((i) => i >= 0);
  if (vs.length === 2) return `diagonal ${NAMES[vs[0]]}${NAMES[vs[1]]}`;
  const ms = [0, 1, 2, 3].filter((i) => on(mid(q[i], q[(i + 1) % 4])));
  if (ms.length === 2) {
    const s = (i: number) => `${NAMES[i]}${NAMES[(i + 1) % 4]}`;
    return `garis tengah ${s(ms[0])}–${s(ms[1])}`;
  }
  return 'garis uji';
}

export interface FoldTest {
  a: Pt;
  b: Pt;
  ok: boolean;
  name: string;
}

/** True fold axes; for an asymmetric shape two failing test axes instead. */
export function foldTests(q: Pt[], props: QuadProps = quadProperties(q)): FoldTest[] {
  if (props.foldAxes.length > 0) return props.foldAxes.map(([a, b]) => ({ a, b, ok: true, name: axisName(q, a, b) }));
  const m = mid(q[0], q[1]);
  const n = { x: -(q[1].y - q[0].y), y: q[1].x - q[0].x };
  const cands: Array<[Pt, Pt]> = [
    [q[0], q[2]],
    [m, add(m, n)],
  ];
  return cands.map(([a, b]) => ({ a, b, ok: false, name: axisName(q, a, b) }));
}

/** Axis segment covering the shape plus `margin` on both ends. */
export function axisSegment(q: Pt[], a: Pt, b: Pt, margin = 1): [Pt, Pt] {
  const d = sub(b, a);
  const L = Math.hypot(d.x, d.y) || 1;
  const u = scale(d, 1 / L);
  const ts = q.map((p) => dot(sub(p, a), u));
  return [add(a, scale(u, Math.min(...ts) - margin)), add(a, scale(u, Math.max(...ts) + margin))];
}

/** Does the vertex set coincide with its image? */
export function sameVertexSet(a: Pt[], b: Pt[], tol = 0.08): boolean {
  return b.every((q) => a.some((p) => dist(p, q) <= tol));
}

/** Rotation angles in (0°, 360°] at which the shape fits its own outline. */
export function rotationMatches(q: Pt[], tol = 0.08): number[] {
  const c = centroid(q);
  return [90, 180, 270, 360].filter((a) => a === 360 || sameVertexSet(q, q.map((p) => rotate(p, a, c)), tol));
}

/* ------------------------------------------------------- animation clocks */

export const FOLD_SEG = 3.0;
const FOLD_IN = 1.3;
const FOLD_HOLD = 1.0;

export interface FoldFrame {
  index: number;
  /** 0 = flat original, 1 = folded onto the other half */
  u: number;
  phase: 'lipat' | 'tahan' | 'buka' | 'selesai';
}

export const foldDuration = (n: number) => Math.max(1, n) * FOLD_SEG;

export function foldTimeline(elapsed: number, n: number): FoldFrame {
  const count = Math.max(1, n);
  if (elapsed >= count * FOLD_SEG) return { index: count - 1, u: 0, phase: 'selesai' };
  const index = Math.max(0, Math.floor(elapsed / FOLD_SEG));
  const t = elapsed - index * FOLD_SEG;
  if (t < FOLD_IN) return { index, u: ease(t / FOLD_IN), phase: 'lipat' };
  if (t < FOLD_IN + FOLD_HOLD) return { index, u: 1, phase: 'tahan' };
  return { index, u: 1 - ease((t - FOLD_IN - FOLD_HOLD) / (FOLD_SEG - FOLD_IN - FOLD_HOLD)), phase: 'buka' };
}

export const ROT_SPEED = 60; // °/s
export const ROT_PAUSE = 0.9; // s at each match

export interface RotFrame {
  angle: number;
  /** fits counted so far (the current pause included) */
  count: number;
  pause: boolean;
  done: boolean;
}

export const rotDuration = (matches: number[]) => 360 / ROT_SPEED + matches.length * ROT_PAUSE;

export function rotTimeline(elapsed: number, matches: number[]): RotFrame {
  let t = Math.max(0, elapsed);
  let prev = 0;
  let count = 0;
  for (const m of [...matches].sort((x, y) => x - y)) {
    const run = (m - prev) / ROT_SPEED;
    if (t < run) return { angle: prev + t * ROT_SPEED, count, pause: false, done: false };
    t -= run;
    count++;
    if (t < ROT_PAUSE) return { angle: m, count, pause: true, done: false };
    t -= ROT_PAUSE;
    prev = m;
  }
  return { angle: 360, count, pause: false, done: true };
}

/* -------------------------------------------------------------- hierarchy */

export type TreeKey = QuadKind;

export const TREE_EDGES: Array<{ from: TreeKey; to: TreeKey; rule: string }> = [
  { from: 'segi-empat', to: 'trapesium', rule: 'tepat sepasang sisi sejajar' },
  { from: 'segi-empat', to: 'jajar-genjang', rule: 'dua pasang sisi sejajar' },
  { from: 'segi-empat', to: 'layang-layang', rule: 'dua pasang sisi berdekatan sama' },
  { from: 'trapesium', to: 'trapesium-sama-kaki', rule: 'kedua kaki sama panjang' },
  { from: 'trapesium', to: 'trapesium-siku-siku', rule: 'satu kaki ⊥ alas (90°)' },
  { from: 'jajar-genjang', to: 'persegi-panjang', rule: 'sudut jadi 90°' },
  { from: 'jajar-genjang', to: 'belah-ketupat', rule: 'keempat sisi sama' },
  { from: 'layang-layang', to: 'belah-ketupat', rule: 'keempat sisi sama' },
  { from: 'persegi-panjang', to: 'persegi', rule: 'keempat sisi sama' },
  { from: 'belah-ketupat', to: 'persegi', rule: 'sudut jadi 90°' },
];

/** Rule path from `from` down to `to` (shortest), or null when not a descendant. */
export function rulePath(from: TreeKey, to: TreeKey): string[] | null {
  if (from === to) return [];
  const queue: Array<{ k: TreeKey; path: string[] }> = [{ k: from, path: [] }];
  const seen = new Set<TreeKey>([from]);
  while (queue.length) {
    const { k, path } = queue.shift()!;
    for (const e of TREE_EDGES.filter((x) => x.from === k)) {
      if (seen.has(e.to)) continue;
      const np = [...path, e.rule];
      if (e.to === to) return np;
      seen.add(e.to);
      queue.push({ k: e.to, path: np });
    }
  }
  return null;
}

/** Is `child` a special case of `ancestor` (inclusive hierarchy)? */
export const isSpecialOf = (child: TreeKey, ancestor: TreeKey) => rulePath(ancestor, child) !== null;

/** Announcement when a dragged shape turns into another kind. */
export function transitionMessage(from: QuadKind, to: QuadKind): string {
  const down = rulePath(from, to);
  if (down && down.length > 0) {
    const r = down.join(' & ');
    return `${r.charAt(0).toUpperCase()}${r.slice(1)} → ${QUAD_LABEL[from]} kini menjadi ${QUAD_LABEL[to]}!`;
  }
  const up = rulePath(to, from);
  if (up && up.length > 0) return `${QUAD_LABEL[from]} kehilangan ciri khususnya → kembali menjadi ${QUAD_LABEL[to]}.`;
  return `Kini terdeteksi sebagai ${QUAD_LABEL[to]}.`;
}
