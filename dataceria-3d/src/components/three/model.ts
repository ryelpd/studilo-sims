import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/* ============================================================================
 * The 3D objects: smooth toys shaped after the picture stickers. Every model
 * is merged into ONE mesh with vertex colours (one draw call each, so twenty
 * objects stay light on a Chromebook), stands on y = 0, faces +z and is
 * normalised to fit a 1 × 1 front view — so all objects in a diagram have the
 * same size.
 * ========================================================================== */

type V3 = [number, number, number];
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
function part(g: THREE.BufferGeometry, warna: Warna, { p = [0, 0, 0], r = [0, 0, 0], s = 1, flat }: Opt = {}) {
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

const bola = (w = 28, h = 20) => new THREE.SphereGeometry(1, w, h);
const kotak = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 4, r);
/** Smooth turned shape through (radius, height) points. */
const putar = (pts: Array<[number, number]>, seg = 40) => {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  return new THREE.LatheGeometry(c.getPoints(40).map((q) => new THREE.Vector2(Math.max(0, q.x), q.y)), seg);
};
/** Tube along points whose radius changes from start (0) to end (1), with round ends. */
function pipa(pts: V3[], radius: (t: number) => number, warna: (t: number) => string, seg = 30, rad = 14) {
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
const gradasi = (a: string, b: string, t: number) => campur(a, b, Math.round(Math.max(0, Math.min(1, t)) * 12) / 12);

const HITAM = '#2b2320';
const daun = (p: V3, r: V3, s: V3 = [0.17, 0.025, 0.085]) => part(bola(16, 10), (q) => (Math.abs(q.z) < 0.09 ? '#3f8f35' : '#5fb044'), { p, r, s });
const mata = (x: number, y: number, z: number, r = 0.042) => [part(bola(14, 10), HITAM, { p: [x, y, z], s: r }), part(bola(8, 6), '#ffffff', { p: [x - r * 0.3, y + r * 0.38, z + r * 0.8], s: r * 0.33 })];

const apel = () => [
  part(putar([[0.02, 0.05], [0.13, 0.0], [0.27, 0.04], [0.42, 0.2], [0.5, 0.45], [0.49, 0.64], [0.4, 0.8], [0.25, 0.86], [0.1, 0.8], [0, 0.72]]), (q) => gradasi('#cf2226', '#e8604a', (q.y - 0.55) * 1.3)),
  ...pipa([[0, 0.7, 0], [0.02, 0.88, 0], [0.07, 1.0, 0]], () => 0.026, () => '#6b4423', 8, 8),
  daun([0.22, 0.98, 0.02], [0.25, 0.2, 0.42]),
];
const jeruk = () => [
  part(new THREE.IcosahedronGeometry(0.5, 12), (q) => gradasi('#f07f13', '#fba22e', (q.y + 0.1) * 1.3), { p: [0, 0.48, 0], s: [1, 0.95, 1] }),
  ...[0, 1, 2, 3, 4].map((i) => part(bola(10, 8), '#4c9a3c', { p: [Math.cos(i * 1.257) * 0.055, 0.952, Math.sin(i * 1.257) * 0.055], r: [0, -i * 1.257, 0], s: [0.06, 0.018, 0.028] })),
  ...pipa([[0, 0.94, 0], [0.01, 1.04, 0]], () => 0.022, () => '#4b7a2c', 4, 8),
  daun([0.18, 1.04, 0], [0.25, 0.1, 0.3]),
];
const stroberi = () => {
  const prof: Array<[number, number]> = [[0, 0], [0.1, 0.02], [0.26, 0.17], [0.4, 0.42], [0.455, 0.63], [0.4, 0.8], [0.22, 0.88], [0, 0.89]];
  const c = new THREE.CatmullRomCurve3(prof.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const biji: THREE.BufferGeometry[] = [];
  [0.2, 0.31, 0.42, 0.53, 0.64].forEach((t, k) => {
    const q = c.getPointAt(t);
    const n = Math.max(5, Math.round(q.x * 24));
    for (let i = 0; i < n; i++) {
      const a = ((i + (k % 2) / 2) / n) * Math.PI * 2;
      biji.push(part(bola(8, 6), '#f6cf5b', { p: [Math.cos(a) * q.x * 0.995, q.y, Math.sin(a) * q.x * 0.995], r: [0, -a, 0], s: [0.014, 0.03, 0.018] }));
    }
  });
  return [
    part(putar(prof), (q) => gradasi('#d81f2f', '#ef4a45', (q.y - 0.4) * 1.4)),
    ...biji,
    ...Array.from({ length: 7 }, (_, i) => (i * Math.PI * 2) / 7).map((a) => part(bola(12, 8), (q) => (Math.abs(q.z) < 0.1 ? '#3f8f35' : '#5fb044'), { p: [Math.cos(a) * 0.17, 0.89, Math.sin(a) * 0.17], r: [0, -a, -0.18], s: [0.2, 0.025, 0.075] })),
    ...pipa([[0, 0.88, 0], [0.03, 1.03, 0]], () => 0.028, () => '#4c9a3c', 4, 8),
  ];
};
const pisang = () => [
  ...pipa(
    [[-0.56, 0.18, 0], [-0.3, 0.02, 0], [0, 0.06, 0], [0.26, 0.28, 0], [0.4, 0.58, 0], [0.43, 0.8, 0]],
    (t) => (t > 0.86 ? 0.045 : 0.05 + 0.13 * Math.pow(Math.sin(Math.PI * Math.min(1, (t + 0.04) / 0.94)), 0.62)),
    (t) => (t < 0.035 || t > 0.975 ? '#6b4a21' : t > 0.86 ? '#c9b23a' : gradasi('#f4c22b', '#ffe05c', t)),
    44,
    16,
  ),
];

/** A sitting animal seen from the front. */
const duduk = (bulu: string, terang: string, extra: THREE.BufferGeometry[], belang?: string) => [
  part(putar([[0, 0], [0.26, 0.02], [0.33, 0.18], [0.27, 0.42], [0.17, 0.58], [0, 0.62]]), bulu, { s: [1, 1, 0.9] }),
  part(bola(), terang, { p: [0, 0.32, 0.13], s: [0.17, 0.23, 0.16] }),
  ...[-1, 1].flatMap((k) => [
    part(bola(18, 12), bulu, { p: [k * 0.25, 0.13, 0.1], s: [0.13, 0.13, 0.18] }),
    part(bola(18, 12), bulu, { p: [k * 0.1, 0.18, 0.24], s: [0.068, 0.17, 0.075] }),
    part(bola(16, 10), terang, { p: [k * 0.105, 0.045, 0.3], s: [0.08, 0.05, 0.085] }),
  ]),
  part(bola(32, 24), belang ? (q) => (q.y > 0.62 && Math.abs(Math.sin(q.x * 9)) > 0.8 && q.z > -0.3 ? belang : bulu) : bulu, { p: [0, 0.8, 0.03], s: [0.315, 0.27, 0.27] }),
  ...extra,
];
const kucing = () => [
  ...duduk('#ee9440', '#fdeccb', [
    ...[-1, 1].flatMap((k) => [part(new THREE.ConeGeometry(0.115, 0.22, 20), '#ee9440', { p: [k * 0.2, 1.06, 0.02], r: [0, 0, -k * 0.32], s: [1, 1, 0.6] }), part(new THREE.ConeGeometry(0.07, 0.15, 16), '#f6b7a0', { p: [k * 0.2, 1.045, 0.065], r: [0, 0, -k * 0.32], s: [1, 1, 0.5] })]),
    ...[-1, 1].map((k) => part(bola(16, 12), '#fdeccb', { p: [k * 0.062, 0.715, 0.265], s: [0.085, 0.068, 0.06] })),
    part(bola(12, 8), '#e27c78', { p: [0, 0.755, 0.312], s: [0.034, 0.024, 0.022] }),
    ...mata(-0.128, 0.83, 0.272),
    ...mata(0.128, 0.83, 0.272),
    ...pipa([[0.2, 0.08, -0.12], [0.42, 0.1, -0.05], [0.5, 0.32, 0], [0.44, 0.52, 0]], (t) => 0.062 - 0.012 * t, (t) => (Math.sin(t * 22) > 0.45 ? '#d87626' : '#ee9440'), 24, 12),
  ], '#d87626'),
];
const kelinci = () => [
  ...duduk('#f2e8da', '#fffaf1', [
    ...[-1, 1].flatMap((k) => [part(bola(18, 14), '#f2e8da', { p: [k * 0.125, 1.24, 0], r: [0, 0, -k * 0.14], s: [0.085, 0.3, 0.055] }), part(bola(16, 12), '#f3b1ab', { p: [k * 0.127, 1.24, 0.034], r: [0, 0, -k * 0.14], s: [0.05, 0.235, 0.035] })]),
    ...[-1, 1].map((k) => part(bola(16, 12), '#fffaf1', { p: [k * 0.055, 0.725, 0.27], s: [0.075, 0.062, 0.05] })),
    part(bola(12, 8), '#e8868a', { p: [0, 0.765, 0.31], s: [0.034, 0.024, 0.02] }),
    ...mata(-0.13, 0.84, 0.27),
    ...mata(0.13, 0.84, 0.27),
    part(bola(14, 10), '#fffaf1', { p: [0, 0.16, -0.3], s: 0.11 }),
  ]),
];
const burung = () => [
  part(putar([[0, 0.12], [0.24, 0.15], [0.39, 0.36], [0.34, 0.6], [0.27, 0.74], [0.27, 0.86], [0.17, 1.02], [0, 1.06]]), (q) => gradasi('#4f95d2', '#74b5e6', (q.y - 0.4) * 1.5), { s: [1, 1, 0.92] }),
  part(bola(), '#fbe9b4', { p: [0, 0.42, 0.13], s: [0.28, 0.29, 0.255] }),
  part(new THREE.ConeGeometry(0.06, 0.13, 16), '#f39a2d', { p: [0, 0.83, 0.3], r: [Math.PI / 2, 0, 0], s: [1.2, 1, 0.8] }),
  ...mata(-0.115, 0.89, 0.212),
  ...mata(0.115, 0.89, 0.212),
  ...[-1, 1].flatMap((k) => [
    part(bola(18, 12), '#3b7fbe', { p: [k * 0.38, 0.43, 0], r: [0, 0, k * 0.32], s: [0.075, 0.25, 0.17] }),
    part(bola(12, 8), '#f0a69a', { p: [k * 0.185, 0.81, 0.2], s: [0.038, 0.026, 0.014] }),
    ...pipa([[k * 0.12, 0.18, 0.02], [k * 0.13, 0.03, 0.06]], () => 0.022, () => '#ef8a2a', 4, 8),
    ...[-0.4, 0, 0.4].map((a) => part(bola(10, 6), '#ef8a2a', { p: [k * 0.13 + Math.sin(a) * 0.065, 0.022, 0.09 + Math.cos(a) * 0.055], r: [0, a, 0], s: [0.022, 0.02, 0.07] })),
  ]),
  part(bola(14, 10), '#3b7fbe', { p: [0, 0.32, -0.42], r: [0.6, 0, 0], s: [0.12, 0.05, 0.2] }),
  ...[-0.3, 0, 0.3].map((a) => part(bola(10, 8), '#74b5e6', { p: [Math.sin(a) * 0.07, 1.09, 0], r: [0, 0, -a], s: [0.026, 0.07, 0.026] })),
];
const ikan = () => {
  const ora = '#f2832a';
  const sirip = (p: V3, r: V3, s: V3) => part(bola(16, 10), (q) => (Math.sin(q.y * 14) > 0.75 ? '#d96a17' : '#f79a43'), { p, r, s });
  return [
    part(bola(56, 28), (q) => ((q.x > -0.5 && q.x < -0.22) || (q.x > 0.3 && q.x < 0.56) ? '#fff8ec' : ora), { p: [0, 0.4, 0], s: [0.47, 0.3, 0.2], flat: true }),
    sirip([0.55, 0.52, 0], [0, 0, -0.75], [0.09, 0.19, 0.045]),
    sirip([0.55, 0.3, 0], [0, 0, 0.75], [0.09, 0.19, 0.045]),
    sirip([-0.02, 0.69, 0], [0, 0, 1.3], [0.1, 0.24, 0.035]),
    sirip([0.06, 0.12, 0.05], [0.35, 0, 0.5], [0.07, 0.13, 0.035]),
    sirip([0.06, 0.12, -0.05], [-0.35, 0, 0.5], [0.07, 0.13, 0.035]),
    sirip([0.04, 0.37, 0.2], [0.35, 0, 0.9], [0.065, 0.13, 0.03]),
    ...[-1, 1].flatMap((k) => [part(bola(14, 10), '#ffffff', { p: [-0.3, 0.47, k * 0.13], s: [0.062, 0.062, 0.03] }), part(bola(12, 8), HITAM, { p: [-0.31, 0.47, k * 0.152], s: [0.04, 0.043, 0.02] })]),
    part(bola(8, 6), '#ffffff', { p: [-0.322, 0.486, 0.168], s: 0.012 }),
    part(bola(10, 6), '#c9581a', { p: [-0.462, 0.37, 0.03], s: [0.022, 0.012, 0.05] }),
  ];
};
const bolaPantai = () => {
  const w = ['#e2413c', '#fdf8ee', '#3277c8', '#f6c637', '#fdf8ee', '#3277c8'];
  const r: V3 = [0.62, 0.3, -0.35];
  const e = new THREE.Vector3(0, 0.485, 0).applyEuler(new THREE.Euler(...r));
  return [
    part(new THREE.SphereGeometry(0.5, 48, 32), (q) => w[Math.floor((((Math.atan2(q.z, q.x) / (Math.PI * 2)) % 1) + 1) * 6) % 6], { p: [0, 0.5, 0], r, flat: true }),
    part(bola(18, 10), '#f7b277', { p: [e.x, e.y + 0.5, e.z], r, s: [0.085, 0.03, 0.085] }),
  ];
};
const boneka = () => {
  const b = '#a9713f';
  const t = '#f0d3a4';
  return [
    part(bola(), b, { p: [0, 0.32, 0], s: [0.29, 0.32, 0.25] }),
    part(bola(32, 24), b, { p: [0, 0.8, 0.02], s: [0.31, 0.27, 0.26] }),
    ...[-1, 1].flatMap((k) => [
      part(bola(18, 12), b, { p: [k * 0.235, 1.01, 0], s: [0.105, 0.105, 0.06] }),
      part(bola(14, 10), t, { p: [k * 0.235, 1.005, 0.035], s: [0.065, 0.065, 0.038] }),
      part(bola(18, 12), b, { p: [k * 0.3, 0.36, 0.08], r: [0.2, 0, k * 0.55], s: [0.085, 0.2, 0.095] }),
      part(bola(18, 12), b, { p: [k * 0.23, 0.12, 0.2], s: [0.13, 0.125, 0.2] }),
      part(bola(16, 10), t, { p: [k * 0.24, 0.125, 0.365], s: [0.085, 0.085, 0.045] }),
      part(new THREE.ConeGeometry(0.075, 0.14, 16), '#d3303a', { p: [k * 0.075, 0.56, 0.24], r: [0, 0, k * 1.57], s: [1, 1, 0.55] }),
      ...mata(k * 0.115, 0.85, 0.255, 0.036),
    ]),
    part(bola(14, 10), '#b8232d', { p: [0, 0.56, 0.255], s: 0.035 }),
    part(bola(18, 12), t, { p: [0, 0.725, 0.225], s: [0.13, 0.1, 0.085] }),
    part(bola(12, 8), HITAM, { p: [0, 0.765, 0.305], s: [0.042, 0.03, 0.025] }),
  ];
};
const mobil = () => {
  const b = '#3f86cf';
  return [
    part(kotak(1.04, 0.27, 0.5, 0.11), b, { p: [0, 0.27, 0] }),
    part(bola(32, 20), b, { p: [-0.05, 0.38, 0], s: [0.36, 0.3, 0.225] }),
    part(kotak(0.21, 0.17, 0.4, 0.05), '#d8eefb', { p: [-0.18, 0.5, 0.012], s: [1, 1, 1.03] }),
    part(kotak(0.21, 0.17, 0.4, 0.05), '#d8eefb', { p: [0.08, 0.5, 0.012], s: [1, 1, 1.03] }),
    ...[-0.29, 0.29].flatMap((x) =>
      [-1, 1].flatMap((k) => [
        part(new THREE.CylinderGeometry(0.135, 0.135, 0.11, 28), '#33312f', { p: [x, 0.135, k * 0.225], r: [Math.PI / 2, 0, 0] }),
        part(new THREE.CylinderGeometry(0.072, 0.072, 0.124, 20), '#cfd3d6', { p: [x, 0.135, k * 0.225], r: [Math.PI / 2, 0, 0] }),
      ]),
    ),
    ...[-1, 1].map((k) => part(bola(14, 10), '#ffe88a', { p: [0.475, 0.31, k * 0.15], s: [0.05, 0.055, 0.05] })),
    part(kotak(0.1, 0.07, 0.46, 0.03), '#c3cacf', { p: [0.49, 0.18, 0] }),
    part(kotak(0.1, 0.07, 0.46, 0.03), '#c3cacf', { p: [-0.49, 0.18, 0] }),
    part(kotak(0.055, 0.02, 0.02, 0.008), '#e7eef3', { p: [0.03, 0.35, 0.253] }),
  ];
};
const balok = () => [part(kotak(0.95, 0.52, 0.5, 0.045), (q) => (Math.sin(q.y * 46 + Math.sin(q.x * 5) * 1.6) > 0.86 ? '#e5b233' : '#f3c74b'), { p: [0, 0.26, 0], r: [0, -0.45, 0] })];
const miring = (parts: THREE.BufferGeometry[]) => parts.map((g) => g.applyMatrix4(new THREE.Matrix4().makeRotationZ(-0.76)));
const pensil = () =>
  miring([
    part(new THREE.CylinderGeometry(0.115, 0.115, 0.68, 6, 1), (q) => (Math.abs(q.x) < 0.07 ? '#fbc93c' : '#eeb023'), { p: [0, 0.6, 0], flat: true }),
    part(new THREE.CylinderGeometry(0.038, 0.115, 0.2, 24), '#ecc48f', { p: [0, 1.04, 0] }),
    part(new THREE.CylinderGeometry(0.004, 0.04, 0.09, 18), '#3a3632', { p: [0, 1.185, 0] }),
    part(new THREE.CylinderGeometry(0.12, 0.12, 0.13, 28, 5), (q) => (Math.abs(q.y) < 0.012 || Math.abs(Math.abs(q.y) - 0.045) < 0.012 ? '#8f989e' : '#cdd4d8'), { p: [0, 0.2, 0] }),
    part(new THREE.CylinderGeometry(0.112, 0.1, 0.13, 28), '#ee8f98', { p: [0, 0.08, 0] }),
    part(bola(24, 10), '#ee8f98', { p: [0, 0.018, 0], s: [0.1, 0.035, 0.1] }),
  ]);
const krayon = () =>
  miring([
    part(new THREE.CylinderGeometry(0.15, 0.15, 0.84, 32, 30), (q) => {
      const k = Math.min(Math.floor((q.y + 0.42) / 0.028), 29 - Math.floor((q.y + 0.42) / 0.028)); // whole rings, so the bands stay straight
      return k < 2 ? '#7a46b5' : k === 4 || k === 5 ? '#6a3aa3' : '#b592e2';
    }, { p: [0, 0.42, 0], flat: true }),
    part(new THREE.CylinderGeometry(0.125, 0.13, 0.06, 28), '#7a46b5', { p: [0, 0.87, 0] }),
    part(new THREE.CylinderGeometry(0.045, 0.12, 0.2, 28), '#8b55c8', { p: [0, 1.0, 0] }),
    part(bola(18, 10), '#8b55c8', { p: [0, 1.1, 0], s: [0.045, 0.03, 0.045] }),
  ]);
const penghapus = () =>
  [part(kotak(0.52, 0.36, 0.48, 0.06), '#f0919d', { p: [-0.24, 0.18, 0] }), part(kotak(0.52, 0.36, 0.48, 0.06), '#5d9bd6', { p: [0.24, 0.18, 0] }), part(new THREE.BoxGeometry(0.12, 0.36, 0.48), '#5d9bd6', { p: [0.06, 0.18, 0] })].map((g) => g.applyMatrix4(new THREE.Matrix4().makeRotationY(0.4)));
const buku = () => {
  const y = -0.42;
  const m = (g: THREE.BufferGeometry) => g.applyMatrix4(new THREE.Matrix4().makeRotationY(y));
  return [
    part(kotak(0.76, 1, 0.045, 0.02), '#3f9159', { p: [0, 0.5, 0.13] }),
    part(kotak(0.76, 1, 0.045, 0.02), '#3f9159', { p: [0, 0.5, -0.13] }),
    part(kotak(0.06, 1, 0.3, 0.025), '#337a49', { p: [-0.365, 0.5, 0] }),
    part(new THREE.BoxGeometry(0.69, 0.93, 0.22, 1, 1, 14), (q) => (Math.sin(q.z * 160) > 0.3 ? '#fdf8ec' : '#e6dcc6'), { p: [-0.005, 0.5, 0] }),
    part(kotak(0.4, 0.22, 0.012, 0.005), '#fbf0d4', { p: [0.03, 0.68, 0.155] }),
  ].map(m);
};
const balon = (c: string, d: string) => () => [
  part(putar([[0, 0.34], [0.07, 0.37], [0.22, 0.52], [0.36, 0.78], [0.37, 1.02], [0.24, 1.22], [0, 1.29]]), (q) => gradasi(d, c, (q.y - 0.4) * 1.5)),
  part(new THREE.ConeGeometry(0.055, 0.07, 14), d, { p: [0, 0.32, 0] }),
  ...pipa([[0, 0.3, 0], [0.05, 0.22, 0.02], [-0.03, 0.14, 0], [0.05, 0.06, 0.02], [0.01, 0.0, 0]], () => 0.011, () => d, 20, 6),
];
const mahkota = () => [
  part(new THREE.CylinderGeometry(0.42, 0.4, 0.2, 40, 1, false), '#f2b91f', { p: [0, 0.1, 0] }),
  ...Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4 + Math.PI / 8).flatMap((a) => [part(new THREE.ConeGeometry(0.15, 0.42, 4), '#f7c631', { p: [Math.cos(a) * 0.33, 0.38, Math.sin(a) * 0.33], r: [0, -a, 0], s: [0.5, 1, 1] }), part(bola(12, 8), '#fff0b8', { p: [Math.cos(a) * 0.33, 0.6, Math.sin(a) * 0.33], s: 0.05 })]),
  ...Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4 + Math.PI / 8).map((a, i) => part(bola(12, 8), i % 2 ? '#d8363f' : '#3f86cf', { p: [Math.cos(a) * 0.41, 0.1, Math.sin(a) * 0.41], s: 0.05 })),
];
const bintang = () => {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.24 : 0.5;
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  return [part(new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 4 }), '#fbd04a', { p: [0, 0.5, -0.05] })];
};

const PEMBUAT = {
  apel, pisang, jeruk, stroberi, kucing, kelinci, burung, ikan, bola: bolaPantai, boneka, mobil, balok, pensil, penghapus, krayon, buku,
  merah: balon('#ec4038', '#c4231f'),
  kuning: balon('#fbd13a', '#e5a412'),
  hijau: balon('#57b04a', '#2f8432'),
  biru: balon('#3f83dc', '#2459b0'),
  mahkota,
  bintang,
};
export type ModelId = keyof typeof PEMBUAT;
export const MODELS = Object.keys(PEMBUAT) as ModelId[];

const jadi = new Map<ModelId, THREE.BufferGeometry>();
/** Merged geometry of a model, normalised to a 1 × 1 front view standing on y = 0. */
export function geometri(id: ModelId): THREE.BufferGeometry {
  const have = jadi.get(id);
  if (have) return have;
  const g = mergeGeometries(PEMBUAT[id]() as THREE.BufferGeometry[])!;
  g.computeBoundingBox();
  const b = g.boundingBox!;
  const k = 1 / Math.max(b.max.x - b.min.x, b.max.y - b.min.y);
  g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
  g.scale(k, k, k);
  g.computeBoundingSphere();
  g.computeBoundingBox();
  jadi.set(id, g);
  return g;
}
/** Height of the normalised model (≤ 1). */
export const tinggi = (id: ModelId) => geometri(id).boundingBox!.max.y;

export const MATERIAL = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.46, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.32 });
