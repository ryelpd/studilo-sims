import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../soil/noise';

/* Geometry helpers for Modul 2 (roots split per horizon, leaf cards, grooves). */

/** Leaf card bent along its length, base at the origin, pointing +y. */
export function leafCard(len: number, wid: number, bend: number, seg = 8) {
  const g = new THREE.PlaneGeometry(wid, len, 3, seg);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i) + len / 2;
    const t = y / len;
    const taper = Math.sin(Math.PI * Math.min(1, t * 1.04)) * (1 - t * 0.2);
    p.setXYZ(i, x * taper, y, bend * t * t * len - Math.abs(x) * 0.3);
  }
  g.computeVertexNormals();
  return g;
}

export interface RootSpec {
  pts: THREE.Vector3[];
  /** radius at start → end */
  r0: number;
  r1: number;
}

/**
 * Split root curves by horizontal bands so every horizon slab owns its root
 * pieces (they move apart with the exploded view). `bounds` lists the band
 * tops from the surface down plus the base, e.g. [T, T-O, T-O-A, …, 0].
 * Returns one merged geometry per band (or null).
 */
export function rootsByBand(roots: RootSpec[], bounds: number[], samples = 44): Array<THREE.BufferGeometry | null> {
  const bands = bounds.length - 1;
  const parts: THREE.BufferGeometry[][] = Array.from({ length: bands }, () => []);
  const bandOf = (y: number) => {
    for (let b = 0; b < bands; b++) if (y >= bounds[b + 1] - 1e-6) return b;
    return bands - 1;
  };
  for (const r of roots) {
    const curve = new THREE.CatmullRomCurve3(r.pts);
    const pts = curve.getSpacedPoints(samples);
    // chunks of ≤ 6 points, cut where the band changes (shared endpoints)
    let start = 0;
    while (start < pts.length - 1) {
      const b = bandOf(pts[start].y - 1e-4);
      let end = start + 1;
      while (end < pts.length - 1 && end - start < 6 && bandOf(pts[end].y) === b) end++;
      const seg = pts.slice(start, end + 1);
      const t = (start + end) / 2 / (pts.length - 1);
      const radius = r.r0 + (r.r1 - r.r0) * t;
      if (seg.length >= 2) {
        const c = new THREE.CatmullRomCurve3(seg);
        parts[b].push(new THREE.TubeGeometry(c, Math.max(2, (seg.length - 1) * 2), radius, 6, false));
      }
      start = end;
    }
  }
  return parts.map((list) => {
    if (!list.length) return null;
    const m = mergeGeometries(list, false);
    list.forEach((g) => g.dispose());
    return m;
  });
}

/** Wiggly root from a start point heading in a direction. */
export function rootPath(start: THREE.Vector3, dir: THREE.Vector3, length: number, seed: number, wiggle = 0.12, n = 7, zJitter = 0.015) {
  const r = mulberry32(seed);
  const pts = [start.clone()];
  const d = dir.clone().normalize();
  const step = length / n;
  const p = start.clone();
  for (let i = 1; i <= n; i++) {
    d.x += (r() - 0.5) * wiggle;
    d.y += (r() - 0.5) * wiggle * 0.4 - 0.03;
    d.normalize();
    p.addScaledVector(d, step);
    pts.push(new THREE.Vector3(p.x, p.y, start.z + (r() - 0.5) * zJitter));
  }
  return pts;
}

/**
 * Half tube (a groove open toward +z) along a curve lying roughly in an xy
 * plane — a biopore tunnel exposed on the cut face.
 */
export function grooveGeometry(curve: THREE.Curve<THREE.Vector3>, radius: number, segs = 48, radial = 10) {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const t = new THREE.Vector3();
  const n = new THREE.Vector3();
  const back = new THREE.Vector3(0, 0, -1);
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const c = curve.getPointAt(u);
    curve.getTangentAt(u, t);
    n.set(-t.y, t.x, 0).normalize();
    const taper = 1 - 0.35 * u;
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI;
      const x = c.x + radius * taper * (Math.cos(a) * n.x);
      const y = c.y + radius * taper * (Math.cos(a) * n.y);
      const z = c.z + radius * taper * Math.sin(a) * back.z;
      pos.push(x, y, z);
      uv.push(u * 4, j / radial);
    }
  }
  for (let i = 0; i < segs; i++)
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = a + radial + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Branching thin-filament network (fungal hyphae) merged into one geometry. */
export function hyphaeGeometry(seeds: THREE.Vector3[], opts: { seed: number; len: number; branches: number; radius: number; bounds: THREE.Box3; down?: number }) {
  const r = mulberry32(opts.seed);
  const tubes: THREE.BufferGeometry[] = [];
  const curves: THREE.CatmullRomCurve3[] = [];
  const grow = (from: THREE.Vector3, dir: THREE.Vector3, len: number, depth: number) => {
    const pts = [from.clone()];
    const p = from.clone();
    const d = dir.clone().normalize();
    const n = 5;
    for (let i = 0; i < n; i++) {
      d.x += (r() - 0.5) * 0.9;
      d.y += (r() - 0.5) * 0.7 - (opts.down ?? 0);
      d.z += (r() - 0.5) * 0.4;
      d.normalize();
      p.addScaledVector(d, len / n);
      opts.bounds.clampPoint(p, p);
      pts.push(p.clone());
    }
    const c = new THREE.CatmullRomCurve3(pts);
    curves.push(c);
    tubes.push(new THREE.TubeGeometry(c, 12, opts.radius * (depth === 0 ? 1 : 0.75), 4, false));
    if (depth < 2) {
      const k = depth === 0 ? opts.branches : 2;
      for (let b = 0; b < k; b++) {
        const at = c.getPoint(0.35 + r() * 0.6);
        const nd = new THREE.Vector3(r() - 0.5, r() - 0.6, (r() - 0.5) * 0.5);
        grow(at, nd, len * 0.6, depth + 1);
      }
    }
  };
  seeds.forEach((s) => grow(s, new THREE.Vector3(r() - 0.5, r() - 0.5, (r() - 0.5) * 0.3), opts.len, 0));
  const g = mergeGeometries(tubes, false);
  tubes.forEach((t) => t.dispose());
  return { geometry: g, curves };
}
