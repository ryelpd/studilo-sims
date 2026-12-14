import * as THREE from 'three';

/* ============================================================================
 * Qualitative magnetic-field models shared by every module (arbitrary but
 * consistent units — the lab shows directions and relative strengths):
 *  - magnetic "poles" (Gilbert model): a bar magnet = a north pole (+q) and a
 *    south pole (−q) near its ends; B = Σ q (r − p) / |r − p|³
 *  - straight current-carrying wire (Oersted): |B| ∝ I / r, circling the wire
 *    by the right-hand grip rule
 *  - loops / solenoids: numeric Biot–Savart over short segments
 *  - field-line tracing (RK2) for overlays and iron-filing orientation
 * Conventional current (+ → −) is used everywhere.
 * ========================================================================== */

export type Vec3 = [number, number, number];
export type FieldFn = (p: THREE.Vector3, out: THREE.Vector3) => THREE.Vector3;

export interface Pole {
  p: Vec3;
  /** + = north (U), − = south (S) */
  q: number;
}

const SOFT = 0.02; // softening so the field stays finite at a pole

/** Poles of a bar magnet centred at `c`, axis unit vector `dir` pointing S → U. */
export function barMagnetPoles(c: Vec3, dir: Vec3, length: number, strength = 1): Pole[] {
  const d = new THREE.Vector3(...dir).normalize();
  const h = length * 0.42;
  return [
    { p: [c[0] + d.x * h, c[1] + d.y * h, c[2] + d.z * h], q: strength },
    { p: [c[0] - d.x * h, c[1] - d.y * h, c[2] - d.z * h], q: -strength },
  ];
}

export function polesField(poles: Pole[]): FieldFn {
  const r = new THREE.Vector3();
  return (p, out) => {
    out.set(0, 0, 0);
    for (const pl of poles) {
      r.set(p.x - pl.p[0], p.y - pl.p[1], p.z - pl.p[2]);
      const d2 = r.lengthSq() + SOFT;
      out.addScaledVector(r, pl.q / (d2 * Math.sqrt(d2)));
    }
    return out;
  };
}

/** Straight infinite wire through `a` along unit `dir`, current I (A, signed). */
export function wireField(a: Vec3, dir: Vec3, I: number, k = 0.2): FieldFn {
  const d = new THREE.Vector3(...dir).normalize();
  const A = new THREE.Vector3(...a);
  const r = new THREE.Vector3();
  return (p, out) => {
    r.copy(p).sub(A);
    r.addScaledVector(d, -r.dot(d)); // perpendicular from wire
    const r2 = r.lengthSq() + 0.002;
    return out.copy(d).cross(r).multiplyScalar((k * I) / r2);
  };
}

/** Polyline conductor (closed or open) carrying current I — Biot–Savart. */
export function pathField(points: THREE.Vector3[], I: number, k = 0.05): FieldFn {
  const segs = points.slice(0, -1).map((a, i) => ({ mid: a.clone().add(points[i + 1]).multiplyScalar(0.5), dl: points[i + 1].clone().sub(a) }));
  const r = new THREE.Vector3();
  const c = new THREE.Vector3();
  return (p, out) => {
    out.set(0, 0, 0);
    for (const s of segs) {
      r.copy(p).sub(s.mid);
      const d2 = r.lengthSq() + 0.0015;
      c.copy(s.dl).cross(r);
      out.addScaledVector(c, (k * I) / (d2 * Math.sqrt(d2)));
    }
    return out;
  };
}

/** Points of a circular loop (radius R) in the plane ⟂ `axis`, centred at c. CCW seen from +axis. */
export function loopPoints(c: Vec3, axis: Vec3, R: number, n = 32): THREE.Vector3[] {
  const ax = new THREE.Vector3(...axis).normalize();
  const u = Math.abs(ax.y) < 0.9 ? new THREE.Vector3(0, 1, 0).cross(ax).normalize() : new THREE.Vector3(1, 0, 0).cross(ax).normalize();
  const v = ax.clone().cross(u);
  const C = new THREE.Vector3(...c);
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    return C.clone().addScaledVector(u, Math.cos(t) * R).addScaledVector(v, Math.sin(t) * R);
  });
}

/** Helix points of a solenoid along `axis` (length L, radius R, `turns` turns). */
export function helixPoints(c: Vec3, axis: Vec3, R: number, L: number, turns: number, perTurn = 20): THREE.Vector3[] {
  const ax = new THREE.Vector3(...axis).normalize();
  const u = Math.abs(ax.y) < 0.9 ? new THREE.Vector3(0, 1, 0).cross(ax).normalize() : new THREE.Vector3(1, 0, 0).cross(ax).normalize();
  const v = ax.clone().cross(u);
  const C = new THREE.Vector3(...c);
  const n = Math.max(2, Math.round(turns * perTurn));
  return Array.from({ length: n + 1 }, (_, i) => {
    const f = i / n;
    const t = f * turns * Math.PI * 2;
    return C.clone()
      .addScaledVector(ax, (f - 0.5) * L)
      .addScaledVector(u, Math.cos(t) * R)
      .addScaledVector(v, Math.sin(t) * R);
  });
}

/** Sum of several field functions. */
export function sumFields(fns: FieldFn[]): FieldFn {
  const t = new THREE.Vector3();
  return (p, out) => {
    out.set(0, 0, 0);
    for (const f of fns) out.add(f(p, t));
    return out;
  };
}

/** Constant (uniform) field, e.g. between horseshoe poles or the Earth's field locally. */
export const uniformField =
  (b: Vec3): FieldFn =>
  (_p, out) =>
    out.set(b[0], b[1], b[2]);

export interface TraceOptions {
  step?: number;
  maxSteps?: number;
  /** follow B (1) or −B (−1) */
  sign?: 1 | -1;
  /** stop when this returns true (e.g. reached a south pole / left the box) */
  stop?: (p: THREE.Vector3, i: number) => boolean;
  /** constrain to a plane y = planeY (2D field maps on a table) */
  planeY?: number;
}

/** Trace one field line with midpoint RK2 and fixed arc step. */
export function traceLine(field: FieldFn, start: Vec3, o: TraceOptions = {}): THREE.Vector3[] {
  const step = o.step ?? 0.05;
  const max = o.maxSteps ?? 400;
  const sign = o.sign ?? 1;
  const p = new THREE.Vector3(...start);
  const b = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const pts = [p.clone()];
  for (let i = 0; i < max; i++) {
    field(p, b);
    if (o.planeY !== undefined) b.y = 0;
    const m = b.length();
    if (m < 1e-6) break;
    mid.copy(p).addScaledVector(b, (sign * step * 0.5) / m);
    field(mid, b);
    if (o.planeY !== undefined) b.y = 0;
    const m2 = b.length();
    if (m2 < 1e-6) break;
    p.addScaledVector(b, (sign * step) / m2);
    if (o.planeY !== undefined) p.y = o.planeY;
    pts.push(p.clone());
    if (o.stop?.(p, i)) break;
  }
  return pts;
}

/** Seeds on a small ring around a pole (for field lines leaving a north pole). */
export function ringSeeds(c: Vec3, r: number, n: number, axis: Vec3 = [0, 1, 0], phase = 0): Vec3[] {
  return loopPoints(c, axis, r, n)
    .slice(0, n)
    .map((p, i) => {
      if (phase) {
        const ax = new THREE.Vector3(...axis).normalize();
        p.sub(new THREE.Vector3(...c)).applyAxisAngle(ax, phase + i * 0).add(new THREE.Vector3(...c));
      }
      return [p.x, p.y, p.z] as Vec3;
    });
}

/** Heading (rad, 0 = +X, CCW toward −Z when seen from above) of B projected on the table. */
export function headingXZ(b: THREE.Vector3): number {
  return Math.atan2(-b.z, b.x);
}
