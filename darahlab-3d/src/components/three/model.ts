import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/* Building blocks of the 3D objects: coloured pieces that are merged into ONE mesh with vertex
   colours, so that a whole house full of things stays light on a Chromebook. */

export type V3 = [number, number, number];
type Warna = string | ((p: THREE.Vector3) => string);
interface Opt {
  p?: V3;
  r?: V3;
  s?: V3 | number;
  /** colour per triangle instead of per corner (crisp bands) */
  flat?: boolean;
}

const cache = new Map<string, THREE.Color>();
const col = (h: string) => {
  let c = cache.get(h);
  if (!c) cache.set(h, (c = new THREE.Color(h)));
  return c;
};

/** One coloured piece. A colour function gets the point in the piece's own space, before it is moved. */
export function part(g: THREE.BufferGeometry, warna: Warna, { p = [0, 0, 0], r = [0, 0, 0], s = 1, flat }: Opt = {}) {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
  n.morphAttributes = {};
  const pos = n.attributes.position;
  const out = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  const w = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    if (flat && i % 3 === 0) {
      v.set(0, 0, 0);
      for (let k = 0; k < 3; k++) v.add(w.fromBufferAttribute(pos, i + k));
      v.divideScalar(3);
    } else if (!flat) v.fromBufferAttribute(pos, i);
    const c = col(typeof warna === 'string' ? warna : warna(v));
    out.set([c.r, c.g, c.b], i * 3);
  }
  n.setAttribute('color', new THREE.BufferAttribute(out, 3));
  const sc = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
  n.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), sc));
  return n;
}

export const bola = (w = 20, h = 14) => new THREE.SphereGeometry(1, w, h);
export const kotak = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 4, r);
/** Smooth turned shape through (radius, height) points. */
export const putar = (pts: Array<[number, number]>, seg = 28) => {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  return new THREE.LatheGeometry(c.getPoints(26).map((q) => new THREE.Vector2(Math.max(0, q.x), q.y)), seg);
};
/** Tube along points whose radius changes from start (0) to end (1), with round ends. */
export function pipa(pts: V3[], radius: (t: number) => number, warna: (t: number) => string, seg = 30, rad = 14) {
  const c = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)));
  const g = new THREE.TubeGeometry(c, seg, 1, rad);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const t = uv.getX(i);
    const o = c.getPointAt(Math.min(1, t));
    v.fromBufferAttribute(pos, i).sub(o).multiplyScalar(radius(t)).add(o);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  const near = (q: THREE.Vector3) => {
    let best = 0;
    let d = Infinity;
    for (let i = 0; i <= 40; i++) {
      const e = c.getPointAt(i / 40).distanceToSquared(q);
      if (e < d) {
        d = e;
        best = i / 40;
      }
    }
    return best;
  };
  return [part(g, (q) => warna(near(q))), part(bola(12, 8), warna(0), { p: pts[0], s: radius(0) }), part(bola(12, 8), warna(1), { p: pts[pts.length - 1], s: radius(1) })];
}
const campur = (a: string, b: string, t: number) => `#${col(a).clone().lerp(col(b), Math.max(0, Math.min(1, t))).getHexString()}`;
/** Snap the mix to a few steps so that the colour cache stays small. */
export const gradasi = (a: string, b: string, t: number) => campur(a, b, Math.round(Math.max(0, Math.min(1, t)) * 12) / 12);

export const silinder = (r0: number, r1: number, h: number, n = 28) => new THREE.CylinderGeometry(r0, r1, h, n);
export const cincin = (R: number, r: number, n = 36, busur = Math.PI * 2) => new THREE.TorusGeometry(R, r, 10, n, busur);
/** Straight round bar between two points. */
export const batang = (a: V3, b: V3, r: number, warna: string) => pipa([a, b], () => r, () => warna, 2, 10);
export const lekuk = (pts: V3[], r: number, warna: string, seg = 24) => pipa(pts, () => r, () => warna, seg, 10);

const jadi = new Map<string, THREE.BufferGeometry>();
/** Merged geometry of a named object; built once, when it is first shown. */
export function G(nama: string, buat: () => THREE.BufferGeometry[]): THREE.BufferGeometry {
  let g = jadi.get(nama);
  if (!g) {
    g = mergeGeometries(buat())!;
    g.computeBoundingSphere();
    jadi.set(nama, g);
  }
  return g;
}
export const HALUS = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.3 });
/** Soft vinyl of a classroom model: hardly any shine. */
export const LUNAK = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.62, clearcoat: 0.18, clearcoatRoughness: 0.5, envMapIntensity: 0.85 });
export const DOF = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, envMapIntensity: 0.7 });
export const LOGAM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.85 });
export const KACA = new THREE.MeshPhysicalMaterial({ color: '#eaf5fa', roughness: 0.06, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.5, clearcoat: 1 });

export type Geo = THREE.BufferGeometry[];
/** Flat shape with soft edges, cut out of a board; `lurus` keeps its corners. */
export function papan(pts: Array<[number, number]>, tebal: number, r: number, warna: Warna, o: Opt = {}, lurus = false) {
  const sh = new THREE.Shape();
  if (lurus) pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
  else sh.setFromPoints(new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'catmullrom', 0.45).getPoints(pts.length * 7).map((q) => new THREE.Vector2(q.x, q.y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: tebal - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -(tebal - 2 * r) / 2);
  return part(g, warna, o);
}
/** Moves a group of pieces as one. */
export function pindah(gs: Geo, { p = [0, 0, 0], r = [0, 0, 0], s = 1 }: { p?: V3; r?: V3; s?: number } = {}): Geo {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(s, s, s));
  return gs.map((g) => g.applyMatrix4(m));
}
