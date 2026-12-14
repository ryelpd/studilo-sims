/* ============================================================================
 * KongruLab 2D — analytic geometry core shared by every module:
 * vectors, measurement, triangle construction (SSS/SAS/ASA/AAS/SSA/HL),
 * rigid-motion fitting + animation, quadrilateral properties & classification.
 * Angles are in DEGREES unless noted; lengths in grid units ("cm").
 * ========================================================================== */

export interface Pt {
  x: number;
  y: number;
}

export const EPS = 1e-7;

/* ------------------------------------------------------------------ vectors */

export const P = (x: number, y: number): Pt => ({ x, y });
export const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
export const scale = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k });
export const dot = (a: Pt, b: Pt) => a.x * b.x + a.y * b.y;
export const cross = (a: Pt, b: Pt) => a.x * b.y - a.y * b.x;
export const len = (a: Pt) => Math.hypot(a.x, a.y);
export const dist = (a: Pt, b: Pt) => Math.hypot(b.x - a.x, b.y - a.y);
export const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
export const mid = (a: Pt, b: Pt): Pt => lerp(a, b, 0.5);
export const rad = (deg: number) => (deg * Math.PI) / 180;
export const deg = (r: number) => (r * 180) / Math.PI;
export const near = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
export const samePt = (a: Pt, b: Pt, tol = 1e-6) => dist(a, b) <= tol;

/** Unit vector at `angleDeg` (counter-clockwise from +x). */
export const dir = (angleDeg: number): Pt => ({ x: Math.cos(rad(angleDeg)), y: Math.sin(rad(angleDeg)) });
/** Heading of b seen from a, in degrees (−180, 180]. */
export const heading = (a: Pt, b: Pt) => deg(Math.atan2(b.y - a.y, b.x - a.x));

export function rotate(p: Pt, angleDeg: number, c: Pt = { x: 0, y: 0 }): Pt {
  const r = rad(angleDeg);
  const co = Math.cos(r), si = Math.sin(r);
  const dx = p.x - c.x, dy = p.y - c.y;
  return { x: c.x + dx * co - dy * si, y: c.y + dx * si + dy * co };
}

/** Mirror p across the line through a and b. */
export function reflect(p: Pt, a: Pt, b: Pt): Pt {
  const d = sub(b, a);
  const L = dot(d, d) || 1;
  const t = dot(sub(p, a), d) / L;
  const foot = add(a, scale(d, t));
  return sub(scale(foot, 2), p);
}

/** Point on segment/line AB closest to p (t unclamped). */
export function project(p: Pt, a: Pt, b: Pt): { foot: Pt; t: number } {
  const d = sub(b, a);
  const t = dot(sub(p, a), d) / (dot(d, d) || 1);
  return { foot: add(a, scale(d, t)), t };
}

export function centroid(pts: Pt[]): Pt {
  const n = pts.length || 1;
  return { x: pts.reduce((s, p) => s + p.x, 0) / n, y: pts.reduce((s, p) => s + p.y, 0) / n };
}

/* -------------------------------------------------------------- measurement */

/** Angle ∠ABC at vertex B in degrees, [0, 180]. */
export function angleAt(a: Pt, b: Pt, c: Pt): number {
  const u = sub(a, b), v = sub(c, b);
  return deg(Math.atan2(Math.abs(cross(u, v)), dot(u, v)));
}

/** Shoelace area with sign (+ = counter-clockwise). */
export function signedArea(pts: Pt[]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    s += p.x * q.y - q.x * p.y;
  }
  return s / 2;
}
export const area = (pts: Pt[]) => Math.abs(signedArea(pts));
export const isCCW = (pts: Pt[]) => signedArea(pts) > 0;

export const sideLengths = (pts: Pt[]) => pts.map((p, i) => dist(p, pts[(i + 1) % pts.length]));

/** Interior angles of a simple polygon, handles reflex vertices. */
export function interiorAngles(pts: Pt[]): number[] {
  const n = pts.length;
  const sgn = Math.sign(signedArea(pts)) || 1;
  return pts.map((p, i) => {
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    const v1 = sub(a, p), v2 = sub(b, p);
    const c = cross(v1, v2);
    let ang = deg(Math.atan2(Math.abs(c), dot(v1, v2)));
    if (c * sgn > 1e-12) ang = 360 - ang;
    return ang;
  });
}

/** "6", "5,4", "≈7,07" style number for lengths (id-ID, 1 decimal). */
export function fmtNum(v: number, digits = 1): string {
  const r = Math.round(v * 10 ** digits) / 10 ** digits;
  const s = (Object.is(r, -0) ? 0 : r).toLocaleString('id-ID', { maximumFractionDigits: digits });
  return s.replace('-', '−');
}
export const fmtLen = (v: number) => `${fmtNum(v)} cm`;
export const fmtDeg = (v: number) => `${fmtNum(v)}°`;
/** Kept for shared canvas parts: coordinate printing. */
export const fmtCoord = (v: number) => fmtNum(v, 2);

export const vertexLabel = (i: number, primes = 0) => `${String.fromCharCode(65 + i)}${"'".repeat(primes)}`;

/* ------------------------------------------------------ circle intersections */

/** Intersections of circle(c0, r0) and circle(c1, r1): 0, 1 or 2 points. */
export function circleCircle(c0: Pt, r0: number, c1: Pt, r1: number): Pt[] {
  const d = dist(c0, c1);
  if (d < EPS || d > r0 + r1 + EPS || d < Math.abs(r0 - r1) - EPS) return [];
  const a = (r0 * r0 - r1 * r1 + d * d) / (2 * d);
  const h2 = r0 * r0 - a * a;
  const h = h2 > 0 ? Math.sqrt(h2) : 0;
  const m = add(c0, scale(sub(c1, c0), a / d));
  if (h < 1e-9) return [m];
  const off = { x: (-(c1.y - c0.y) * h) / d, y: ((c1.x - c0.x) * h) / d };
  return [add(m, off), sub(m, off)];
}

/** Intersections of circle(c, r) with the ray from `o` along unit `u` (t ≥ 0). */
export function circleRay(c: Pt, r: number, o: Pt, u: Pt): Pt[] {
  const f = sub(o, c);
  const b = dot(f, u);
  const cc = dot(f, f) - r * r;
  const disc = b * b - cc;
  if (disc < -EPS) return [];
  const s = Math.sqrt(Math.max(0, disc));
  const ts = disc < 1e-12 ? [-b] : [-b - s, -b + s];
  return ts.filter((t) => t > EPS).map((t) => add(o, scale(u, t)));
}

/** Intersection of two lines (point + direction). */
export function lineLine(p: Pt, u: Pt, q: Pt, v: Pt): Pt | null {
  const den = cross(u, v);
  if (Math.abs(den) < 1e-12) return null;
  const t = cross(sub(q, p), v) / den;
  return add(p, scale(u, t));
}

/** Intersection of segments AB and CD (proper or touching), or null. */
export function segSeg(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null {
  const r = sub(b, a), s = sub(d, c);
  const den = cross(r, s);
  if (Math.abs(den) < 1e-12) return null;
  const t = cross(sub(c, a), s) / den;
  const u = cross(sub(c, a), r) / den;
  if (t < -EPS || t > 1 + EPS || u < -EPS || u > 1 + EPS) return null;
  return add(a, scale(r, t));
}

/* ---------------------------------------------------- triangle construction */

/**
 * Triangle constructions on a fixed base D→E (|DE| = the given base side).
 * `side` = +1 puts the apex F left of D→E (counter-clockwise DEF), −1 right.
 * Notation: base c = DE, b = DF, a = EF; α = ∠D, β = ∠E, γ = ∠F.
 */
export type Side = 1 | -1;

export function apexSSS(D: Pt, E: Pt, b: number, a: number, side: Side = 1): Pt | null {
  const pts = circleCircle(D, b, E, a);
  if (pts.length === 0) return null;
  const want = pts.filter((p) => Math.sign(cross(sub(E, D), sub(p, D))) === side);
  return want[0] ?? pts[0];
}

export function apexSAS(D: Pt, E: Pt, alpha: number, b: number, side: Side = 1): Pt {
  const u = dir(heading(D, E) + side * alpha);
  return add(D, scale(u, b));
}

export function apexASA(D: Pt, E: Pt, alpha: number, beta: number, side: Side = 1): Pt | null {
  if (alpha + beta >= 180 - 1e-9 || alpha <= 0 || beta <= 0) return null;
  const h = heading(D, E);
  return lineLine(D, dir(h + side * alpha), E, dir(h + 180 - side * beta));
}

/** AAS: α at D, γ at F (opposite the base) and base DE → β = 180 − α − γ. */
export function apexAAS(D: Pt, E: Pt, alpha: number, gamma: number, side: Side = 1): Pt | null {
  return apexASA(D, E, alpha, 180 - alpha - gamma, side);
}

/**
 * SSA (ambiguous): base DE = c, angle α at D (not between the given sides),
 * opposite side a = |EF|. Returns 0, 1 or 2 apexes on the ray from D.
 */
export function apexesSSA(D: Pt, E: Pt, alpha: number, a: number, side: Side = 1): Pt[] {
  const u = dir(heading(D, E) + side * alpha);
  return circleRay(E, a, D, u);
}

/** HL (right angle at D): hypotenuse EF = h, leg DE = base → F on the perpendicular at D. */
export function apexHL(D: Pt, E: Pt, hyp: number, side: Side = 1): Pt | null {
  const c = dist(D, E);
  if (hyp <= c) return null;
  return add(D, scale(dir(heading(D, E) + side * 90), Math.sqrt(hyp * hyp - c * c)));
}

/** Does a triangle with these sides exist (strict triangle inequality)? */
export const triangleExists = (a: number, b: number, c: number) => a + b > c + EPS && a + c > b + EPS && b + c > a + EPS;

/* ----------------------------------------------- congruence of two polygons */

export interface CongruenceReport {
  /** side i = vertex i → i+1 */
  sides: Array<{ a: number; b: number; equal: boolean }>;
  angles: Array<{ a: number; b: number; equal: boolean }>;
  allSides: boolean;
  allAngles: boolean;
  congruent: boolean;
  /** b is a mirror image of a (orientation reversed) */
  mirrored: boolean;
}

/** Compares polygons with the given vertex correspondence (a[i] ↔ b[i]). */
export function compareCorresponding(a: Pt[], b: Pt[], tolLen = 0.05, tolDeg = 0.5): CongruenceReport {
  const sa = sideLengths(a), sb = sideLengths(b);
  const aa = interiorAngles(a), ab = interiorAngles(b);
  const sides = sa.map((v, i) => ({ a: v, b: sb[i], equal: Math.abs(v - sb[i]) <= tolLen }));
  const angles = aa.map((v, i) => ({ a: v, b: ab[i], equal: Math.abs(v - ab[i]) <= tolDeg }));
  const allSides = sides.every((s) => s.equal);
  const allAngles = angles.every((s) => s.equal);
  return { sides, angles, allSides, allAngles, congruent: allSides && allAngles, mirrored: isCCW(a) !== isCCW(b) };
}

/**
 * Best vertex correspondence of b onto a among all cyclic shifts and both
 * directions (for "which vertex matches which"). Returns b re-ordered.
 */
export function bestCorrespondence(a: Pt[], b: Pt[]): { order: number[]; error: number } {
  const n = b.length;
  let best = { order: b.map((_, i) => i), error: Infinity };
  for (const dirn of [1, -1]) {
    for (let s = 0; s < n; s++) {
      const order = a.map((_, i) => (((s + dirn * i) % n) + n) % n);
      const r = compareCorresponding(a, order.map((k) => b[k]));
      const err =
        r.sides.reduce((t, x) => t + Math.abs(x.a - x.b), 0) + r.angles.reduce((t, x) => t + Math.abs(x.a - x.b) / 30, 0);
      if (err < best.error) best = { order, error: err };
    }
  }
  return best;
}

/* -------------------------------------------------- rigid-motion fit & play */

/**
 * Rigid motion mapping polygon `src` onto `dst` (same vertex correspondence):
 * q = c_dst + R(angle) · F(p − c_src), F = mirror across the local x-axis when flip.
 */
export interface RigidFit {
  flip: boolean;
  angle: number;
  from: Pt;
  to: Pt;
  /** RMS residual after fitting (≈ 0 when congruent) */
  residual: number;
}

export function rigidFit(src: Pt[], dst: Pt[]): RigidFit {
  const cs = centroid(src), cd = centroid(dst);
  const fitFor = (flip: boolean) => {
    let sxx = 0, sxy = 0;
    src.forEach((p, i) => {
      let v = sub(p, cs);
      if (flip) v = { x: v.x, y: -v.y };
      const w = sub(dst[i], cd);
      sxx += dot(v, w);
      sxy += cross(v, w);
    });
    const angle = deg(Math.atan2(sxy, sxx));
    const res = Math.sqrt(
      src.reduce((t, p, i) => {
        let v = sub(p, cs);
        if (flip) v = { x: v.x, y: -v.y };
        return t + dist(add(cd, rotate(v, angle)), dst[i]) ** 2;
      }, 0) / src.length,
    );
    return { flip, angle, from: cs, to: cd, residual: res };
  };
  const a = fitFor(false), b = fitFor(true);
  return a.residual <= b.residual + 1e-9 ? a : b;
}

/** Smooth step. */
export const ease = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);

export type RigidPhase = 'geser' | 'putar' | 'balik' | 'selesai';

/**
 * Pose of `src` at t ∈ [0,1] along the fit: translate (0–0.4), rotate
 * (0.4–0.75), then flip across the rotated local axis (0.75–1) when needed.
 */
export function rigidPose(src: Pt[], fit: RigidFit, t: number): { pts: Pt[]; phase: RigidPhase } {
  const flipSpan = fit.flip ? 0.25 : 0;
  const tEnd = 1 - flipSpan;
  const m = ease(t / (0.4 * tEnd || 1));
  const r = ease((t - 0.4 * tEnd) / (0.6 * tEnd || 1));
  const f = fit.flip ? ease((t - tEnd) / flipSpan) : 0;
  const c = lerp(fit.from, fit.to, m);
  const pts = src.map((p) => {
    const v = sub(p, fit.from);
    // flip: local (x, y) → (x, −y), squashing through the axis, then rotate
    const local = { x: v.x, y: v.y * (1 - 2 * f) };
    return add(c, rotate(local, fit.angle * r));
  });
  const phase: RigidPhase = t >= 1 ? 'selesai' : t < 0.4 * tEnd ? 'geser' : t < tEnd ? 'putar' : 'balik';
  return { pts, phase };
}

/* ------------------------------------------------- quadrilateral properties */

export type QuadKind =
  | 'persegi'
  | 'persegi-panjang'
  | 'belah-ketupat'
  | 'jajar-genjang'
  | 'layang-layang'
  | 'trapesium-sama-kaki'
  | 'trapesium-siku-siku'
  | 'trapesium'
  | 'segi-empat';

export const QUAD_LABEL: Record<QuadKind, string> = {
  persegi: 'Persegi',
  'persegi-panjang': 'Persegi Panjang',
  'belah-ketupat': 'Belah Ketupat',
  'jajar-genjang': 'Jajar Genjang',
  'layang-layang': 'Layang-Layang',
  'trapesium-sama-kaki': 'Trapesium Sama Kaki',
  'trapesium-siku-siku': 'Trapesium Siku-Siku',
  trapesium: 'Trapesium Sembarang',
  'segi-empat': 'Segi Empat Sembarang',
};

export const parallel = (a: Pt, b: Pt, c: Pt, d: Pt, tolDeg = 0.5) => {
  const u = sub(b, a), v = sub(d, c);
  return deg(Math.asin(Math.min(1, Math.abs(cross(u, v)) / (len(u) * len(v) || 1)))) <= tolDeg;
};

export interface QuadProps {
  sides: number[];
  angles: number[];
  /** [AB∥CD, BC∥DA] */
  parallelPairs: [boolean, boolean];
  /** groups of equal sides, e.g. [[0,1,2,3]] for a rhombus */
  equalSides: number[][];
  rightAngles: boolean[];
  /** opposite angles equal: [A=C, B=D] */
  oppositeAnglesEqual: [boolean, boolean];
  diagonals: {
    ac: number;
    bd: number;
    equal: boolean;
    cross: Pt | null;
    /** segment pieces [A–O, O–C, B–O, O–D] */
    pieces: [number, number, number, number] | null;
    bisectEachOther: boolean;
    /** each diagonal bisected by the other */
    acBisected: boolean;
    bdBisected: boolean;
    angle: number | null;
    perpendicular: boolean;
    /** diagonal bisects the vertex angles: [at A & C (by AC), at B & D (by BD)] */
    bisectsAngles: [boolean, boolean];
  };
  foldSymmetry: number;
  /** fold-axis endpoints (for drawing) */
  foldAxes: Array<[Pt, Pt]>;
  rotationalSymmetry: number;
  kind: QuadKind;
  convex: boolean;
}

/** Equal-length groups (indices of equal sides with ≥ 2 members). */
function groups(vals: number[], tol: number): number[][] {
  const used = new Set<number>();
  const out: number[][] = [];
  vals.forEach((v, i) => {
    if (used.has(i)) return;
    const g = vals.map((_, j) => j).filter((j) => !used.has(j) && Math.abs(vals[j] - v) <= tol);
    g.forEach((j) => used.add(j));
    if (g.length >= 2) out.push(g);
  });
  return out;
}

/** Does `img` coincide with `pts` as a vertex set? */
function sameSet(pts: Pt[], img: Pt[], tol: number) {
  return img.every((q) => pts.some((p) => dist(p, q) <= tol));
}

export function quadProperties(q: Pt[], tolLen = 0.05, tolDeg = 0.5): QuadProps {
  const [A, B, C, D] = q;
  const sides = sideLengths(q);
  const angles = interiorAngles(q);
  const pAB = parallel(A, B, D, C, tolDeg), pBC = parallel(B, C, A, D, tolDeg);
  const ac = dist(A, C), bd = dist(B, D);
  const X = segSeg(A, C, B, D);
  const pieces: QuadProps['diagonals']['pieces'] = X ? [dist(A, X), dist(X, C), dist(B, X), dist(X, D)] : null;
  const acB = !!pieces && Math.abs(pieces[0] - pieces[1]) <= tolLen;
  const bdB = !!pieces && Math.abs(pieces[2] - pieces[3]) <= tolLen;
  const dAng = X ? angleAt(A, X, B) : null;
  const bisA = Math.abs(angleAt(B, A, C) - angleAt(C, A, D)) <= tolDeg && Math.abs(angleAt(B, C, A) - angleAt(A, C, D)) <= tolDeg;
  const bisB = Math.abs(angleAt(A, B, D) - angleAt(D, B, C)) <= tolDeg && Math.abs(angleAt(A, D, B) - angleAt(B, D, C)) <= tolDeg;

  // fold symmetry: candidate axes = diagonals + perpendicular bisectors of sides
  const tol = Math.max(tolLen, 1e-3) * 1.5;
  const cands: Array<[Pt, Pt]> = [
    [A, C],
    [B, D],
  ];
  for (let i = 0; i < 4; i++) {
    const p = q[i], r = q[(i + 1) % 4];
    const m = mid(p, r);
    const n = { x: -(r.y - p.y), y: r.x - p.x };
    cands.push([m, add(m, n)]);
  }
  const axes: Array<[Pt, Pt]> = [];
  for (const [a, b] of cands) {
    if (dist(a, b) < 1e-9) continue;
    if (!sameSet(q, q.map((p) => reflect(p, a, b)), tol)) continue;
    const dup = axes.some(([c, d]) => parallel(a, b, c, d, 0.5) && dist(project(a, c, d).foot, a) < tol);
    if (!dup) axes.push([a, b]);
  }
  const cen = centroid(q);
  let rot = 1;
  for (const n of [4, 2]) {
    if (sameSet(q, q.map((p) => rotate(p, 360 / n, cen)), tol)) {
      rot = n;
      break;
    }
  }

  const right = angles.map((a) => Math.abs(a - 90) <= tolDeg);
  const eq = groups(sides, tolLen);
  const allEq = eq.some((g) => g.length === 4);
  const convex = angles.every((a) => a < 180 - 1e-6);

  let kind: QuadKind = 'segi-empat';
  if (convex && pAB && pBC) {
    if (allEq && right.every(Boolean)) kind = 'persegi';
    else if (right.every(Boolean)) kind = 'persegi-panjang';
    else if (allEq) kind = 'belah-ketupat';
    else kind = 'jajar-genjang';
  } else if (
    (Math.abs(sides[0] - sides[1]) <= tolLen && Math.abs(sides[2] - sides[3]) <= tolLen) ||
    (Math.abs(sides[1] - sides[2]) <= tolLen && Math.abs(sides[3] - sides[0]) <= tolLen)
  ) {
    kind = 'layang-layang';
  } else if (convex && (pAB || pBC)) {
    const legsEqual = pAB ? Math.abs(sides[1] - sides[3]) <= tolLen : Math.abs(sides[0] - sides[2]) <= tolLen;
    if (right.some(Boolean)) kind = 'trapesium-siku-siku';
    else if (legsEqual) kind = 'trapesium-sama-kaki';
    else kind = 'trapesium';
  }

  return {
    sides,
    angles,
    parallelPairs: [pAB, pBC],
    equalSides: eq,
    rightAngles: right,
    oppositeAnglesEqual: [Math.abs(angles[0] - angles[2]) <= tolDeg, Math.abs(angles[1] - angles[3]) <= tolDeg],
    diagonals: {
      ac,
      bd,
      equal: Math.abs(ac - bd) <= tolLen,
      cross: X,
      pieces,
      bisectEachOther: acB && bdB,
      acBisected: acB,
      bdBisected: bdB,
      angle: dAng,
      perpendicular: dAng !== null && Math.abs(dAng - 90) <= tolDeg,
      bisectsAngles: [bisA, bisB],
    },
    foldSymmetry: axes.length,
    foldAxes: axes,
    rotationalSymmetry: rot,
    kind,
    convex,
  };
}
