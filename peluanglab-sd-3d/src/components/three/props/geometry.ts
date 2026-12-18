import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Rounded rectangle path centred on the origin (true circular corners). */
export function roundedRectPath<T extends THREE.Path>(p: T, w: number, d: number, radius: number): T {
  const r = Math.max(0.001, Math.min(radius, w / 2 - 0.001, d / 2 - 0.001));
  const x = -w / 2;
  const y = -d / 2;
  p.moveTo(x + r, y);
  p.lineTo(x + w - r, y);
  p.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  p.lineTo(x + w, y + d - r);
  p.absarc(x + w - r, y + d - r, r, 0, Math.PI / 2, false);
  p.lineTo(x + r, y + d);
  p.absarc(x + r, y + d - r, r, Math.PI / 2, Math.PI, false);
  p.lineTo(x, y + r);
  p.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return p;
}

export function roundedRectShape(w: number, d: number, r: number) {
  return roundedRectPath(new THREE.Shape(), w, d, r);
}

/** Rounded sheet lying flat whose UVs run 0–1 across its w × d (texture top = back, −z). */
export function sheetGeometry(w: number, d: number, r: number) {
  const g = new THREE.ShapeGeometry(roundedRectShape(w, d, r), 16);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / d + 0.5);
  g.rotateX(-Math.PI / 2);
  return g;
}

/** Rounded-rectangle ring (frame of wall thickness t). */
export function roundedRingShape(w: number, d: number, r: number, t: number) {
  const s = roundedRectShape(w, d, r);
  s.holes.push(roundedRectPath(new THREE.Path(), w - 2 * t, d - 2 * t, Math.max(0.01, r - t)));
  return s;
}

/**
 * Extrudes a shape upwards so it lies flat on y = 0 and spans y ∈ [0, height].
 * The bevel rounds the edges inwards (outer outline unchanged). UVs are in
 * world units, so textures tile at a constant density: repeat = tiles per unit.
 */
export function flatExtrude(shape: THREE.Shape, height: number, bevel = 0, curveSegments = 10) {
  const b = Math.min(bevel, height * 0.45);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.0005, height - b * 2),
    bevelEnabled: b > 0,
    bevelThickness: b,
    bevelSize: b,
    bevelOffset: -b,
    bevelSegments: 3,
    curveSegments,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, b, 0);
  return g;
}

/** Adds a constant vertex colour (for merged, single-material props). */
export function withColor(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, jitter = 0, seed = 1) {
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  let s = seed;
  for (let i = 0; i < n; i++) {
    let k = 1;
    if (jitter > 0) {
      s = (s * 16807) % 2147483647;
      k = 1 + ((s / 2147483647) * 2 - 1) * jitter;
    }
    arr[i * 3] = c.r * k;
    arr[i * 3 + 1] = c.g * k;
    arr[i * 3 + 2] = c.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

/**
 * Merges parts into one geometry: every part becomes non-indexed and keeps only
 * the attributes they all share (position, normal, uv, [color]).
 */
export function mergeParts(parts: THREE.BufferGeometry[], withVertexColors = false) {
  const keep = withVertexColors ? ['position', 'normal', 'uv', 'color'] : ['position', 'normal', 'uv'];
  const prepared = parts.map((p) => {
    const g = p.index ? p.toNonIndexed() : p.clone();
    for (const name of Object.keys(g.attributes)) if (!keep.includes(name)) g.deleteAttribute(name);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.clearGroups();
    return g;
  });
  const merged = mergeGeometries(prepared, false);
  prepared.forEach((g) => g.dispose());
  parts.forEach((g) => g.dispose());
  if (!merged) throw new Error('mergeParts: incompatible geometries');
  return merged;
}

/** Lathe from (radius, y) pairs. */
export function lathe(profile: [number, number][], segments = 48, phiStart = 0, phiLength = Math.PI * 2) {
  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
    phiStart,
    phiLength,
  );
}

/** Smooth (Catmull-Rom) lathe profile through control points of (radius, y). */
export function smoothProfile(points: [number, number][], samples = 48): [number, number][] {
  const curve = new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y)));
  return curve.getPoints(samples).map((p) => [p.x, p.y] as [number, number]);
}

/** Offsets a lathe profile inwards (towards the axis) by a constant wall thickness. */
export function insetProfile(profile: [number, number][], wall: number): [number, number][] {
  return profile.map(([r, y]) => [Math.max(0.001, r - wall), y]);
}
