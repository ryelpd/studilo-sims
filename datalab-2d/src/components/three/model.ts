import * as THREE from 'three';
import type { IkonId } from '../../math/data';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/* ============================================================================
 * The 3D objects: smooth toys shaped after the generated pictures of the categories. Every model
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

const bola = (w = 20, h = 14) => new THREE.SphereGeometry(1, w, h);
const kotak = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 4, r);
/** Smooth turned shape through (radius, height) points. */
const putar = (pts: Array<[number, number]>, seg = 28) => {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  return new THREE.LatheGeometry(c.getPoints(26).map((q) => new THREE.Vector2(Math.max(0, q.x), q.y)), seg);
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

const daun = (p: V3, r: V3, s: V3 = [0.17, 0.025, 0.085]) => part(bola(16, 10), (q) => (Math.abs(q.z) < 0.09 ? '#3f8f35' : '#5fb044'), { p, r, s });

/* ------------------------------------------------- sport */
const sepakBola = () => {
  // the icosahedron's own subdivision gives straight pentagons: a triangle is black when it lies in the third nearest a corner
  const t = (1 + Math.sqrt(5)) / 2;
  const sudut = [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [[0, a, b * t], [a, b * t, 0], [b * t, 0, a]])).map((q) => new THREE.Vector3(...(q as V3)).normalize());
  const m = new THREE.Matrix3();
  const w = new THREE.Vector3();
  const hitam = (q: THREE.Vector3) => {
    const [a, b, c] = [...sudut].sort((x, y) => y.dot(q) - x.dot(q));
    w.copy(q).applyMatrix3(m.set(a.x, b.x, c.x, a.y, b.y, c.y, a.z, b.z, c.z).invert());
    return w.x / (w.x + w.y + w.z) > 2 / 3;
  };
  return [part(new THREE.IcosahedronGeometry(0.5, 11), (q) => (hitam(q) ? '#2b2b2e' : '#fbfbf8'), { p: [0, 0.5, 0], r: [0.28, 0.32, 0.1], flat: true })];
};
const basket = () => {
  const r: V3 = [0.25, 0.45, 0.2];
  const pusat = new THREE.Matrix4().compose(new THREE.Vector3(0, 0.5, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(1, 1, 1));
  const cincin = (R: number, p: V3, q: V3) => part(new THREE.TorusGeometry(R, 0.012, 6, 44), '#3a2417', { p, r: q }).applyMatrix4(pusat);
  return [
    part(bola(32, 24), '#e57a2c', { p: [0, 0.5, 0], s: 0.5 }),
    cincin(0.497, [0, 0, 0], [0, 0, 0]),
    cincin(0.497, [0, 0, 0], [Math.PI / 2, 0, 0]),
    ...[-1, 1].map((k) => cincin(0.398, [k * 0.3, 0, 0], [0, Math.PI / 2, 0])),
  ];
};
const raket = () => {
  const kepala = Array.from({ length: 7 }, (_, i) => (i - 3) * 0.075);
  return [
    part(new THREE.TorusGeometry(0.27, 0.026, 10, 36), '#d5313a', { p: [0, 0.92, 0], s: [1, 1.2, 1] }),
    ...kepala.map((x) => part(new THREE.CylinderGeometry(0.005, 0.005, 2 * 0.324 * Math.sqrt(1 - (x / 0.27) ** 2), 4), '#c9cfd4', { p: [x, 0.92, 0] })),
    ...kepala.map((y) => part(new THREE.CylinderGeometry(0.005, 0.005, 2 * 0.27 * Math.sqrt(1 - (y / 0.27) ** 2), 4), '#c9cfd4', { p: [0, 0.92 + y * 1.2, 0], r: [0, 0, Math.PI / 2] })),
    part(new THREE.CylinderGeometry(0.016, 0.018, 0.34, 10), '#d5313a', { p: [0, 0.44, 0] }),
    part(new THREE.CylinderGeometry(0.036, 0.042, 0.3, 14), '#2f3136', { p: [0, 0.15, 0] }),
    // shuttlecock
    part(new THREE.CylinderGeometry(0.15, 0.06, 0.22, 16, 1, true), (q) => (Math.sin(Math.atan2(q.z, q.x) * 8) > 0 ? '#ffffff' : '#dfe4e8'), { p: [0.32, 0.23, 0.12] }),
    part(new THREE.CylinderGeometry(0.145, 0.06, 0.2, 16), '#eef1f3', { p: [0.32, 0.22, 0.12] }),
    part(bola(14, 10), '#e9d9b8', { p: [0.32, 0.09, 0.12], s: [0.066, 0.08, 0.066] }),
  ];
};
const renang = () => [
  ...pipa([[-0.44, 0.26, 0.02], [-0.42, 0.34, -0.3], [0, 0.38, -0.44], [0.42, 0.34, -0.3], [0.44, 0.26, 0.02]], () => 0.034, () => '#2763b8', 26, 8),
  ...[-1, 1].flatMap((k) => [
    part(bola(24, 16), '#2f74cf', { p: [k * 0.235, 0.22, 0.03], s: [0.235, 0.2, 0.11] }),
    part(bola(24, 16), (q) => gradasi('#7fc4ec', '#cdeafa', (q.y + 0.5) * 0.9), { p: [k * 0.235, 0.22, 0.07], s: [0.185, 0.152, 0.1] }),
  ]),
  part(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 10), '#2763b8', { p: [0, 0.24, 0.07], r: [0, 0, Math.PI / 2] }),
];
const sepeda = () => {
  const [A, B, C, D, E]: V3[] = [[-0.33, 0.2, 0], [0.33, 0.2, 0], [-0.02, 0.2, 0], [-0.13, 0.52, 0], [0.22, 0.52, 0]];
  const batang = (a: V3, b: V3, r = 0.022, w = '#36a04f') => pipa([a, b], () => r, () => w, 2, 8);
  return [
    ...[A, B].flatMap((c) => [
      part(new THREE.TorusGeometry(0.18, 0.026, 8, 28), '#2f3033', { p: c }),
      part(new THREE.CylinderGeometry(0.03, 0.03, 0.07, 10), '#c4cacf', { p: c, r: [Math.PI / 2, 0, 0] }),
      ...[0, 1, 2, 3].map((i) => part(new THREE.CylinderGeometry(0.005, 0.005, 0.34, 4), '#b9c0c6', { p: c, r: [0, 0, (i * Math.PI) / 4] })),
    ]),
    ...batang(A, C), ...batang(A, D), ...batang(C, D), ...batang(C, E), ...batang(D, E), ...batang(B, [0.2, 0.62, 0]),
    ...batang([0.2, 0.62, -0.13], [0.2, 0.62, 0.13], 0.018, '#c4cacf'),
    ...[-1, 1].flatMap((k) => batang([0.2, 0.62, k * 0.13], [0.12, 0.62, k * 0.15], 0.026, '#2f3033')),
    ...batang(D, [-0.15, 0.6, 0], 0.016, '#c4cacf'),
    part(bola(16, 10), '#2f3033', { p: [-0.16, 0.62, 0], s: [0.12, 0.035, 0.06] }),
    part(new THREE.CylinderGeometry(0.065, 0.065, 0.03, 20), '#c4cacf', { p: [-0.02, 0.2, 0.03], r: [Math.PI / 2, 0, 0] }),
    part(kotak(0.09, 0.025, 0.06, 0.008), '#2f3033', { p: [0.04, 0.11, 0.08] }),
  ];
};
const sepatu = () => [
  part(kotak(1, 0.12, 0.38, 0.055), '#fbfaf6', { p: [0, 0.06, 0] }),
  part(bola(26, 18), '#3f83d6', { p: [-0.25, 0.27, 0], s: [0.235, 0.27, 0.17] }),
  part(bola(26, 18), '#3f83d6', { p: [0.1, 0.18, 0], s: [0.37, 0.18, 0.175] }),
  part(bola(20, 14), '#fbfaf6', { p: [0.36, 0.14, 0], s: [0.145, 0.115, 0.165] }),
  part(bola(18, 10), '#1f4d8f', { p: [-0.28, 0.5, 0], r: [0, 0, -0.12], s: [0.15, 0.05, 0.11] }),
  part(kotak(0.24, 0.045, 0.16, 0.02), '#2f6cbb', { p: [0.0, 0.37, 0], r: [0, 0, -0.55] }),
  ...[0, 1, 2].map((i) => part(new THREE.CapsuleGeometry(0.017, 0.17, 4, 8), '#ffffff', { p: [-0.035 + i * 0.085, 0.413 - i * 0.052, 0], r: [Math.PI / 2, 0, 0] })),
  part(kotak(0.05, 0.16, 0.012, 0.005), '#ffffff', { p: [-0.2, 0.26, 0.163], r: [0.12, 0, 0.4] }),
];

/* ------------------------------------------------- books */
const buku = (warna: string, punggung: string, tebal: number, motif: THREE.BufferGeometry[]) => () => {
  const z = tebal / 2;
  return [
    part(kotak(0.76, 1, 0.04, 0.018), warna, { p: [0, 0.5, z] }),
    part(kotak(0.76, 1, 0.04, 0.018), warna, { p: [0, 0.5, -z] }),
    part(kotak(0.055, 1, tebal + 0.04, 0.022), punggung, { p: [-0.37, 0.5, 0] }),
    part(new THREE.BoxGeometry(0.69, 0.93, tebal - 0.03, 1, 1, 8), (q) => (Math.sin(q.z * 130) > 0.2 ? '#fdf8ec' : '#e6dcc6'), { p: [-0.005, 0.5, 0] }),
    ...motif.map((g) => g.clone().translate(0.02, 0.56, z + 0.022)),
  ].map((g) => g.applyMatrix4(new THREE.Matrix4().makeRotationY(-0.32)));
};
const pipih = (w: number, h: number, c: string, x = 0, y = 0, r = 0) => part(bola(20, 10), c, { p: [x, y, 0], r: [0, 0, r], s: [w, h, 0.022] });
const rakyat = () => buku('#9a5a2c', '#7a4420', 0.18, [
  // a small mouse-deer in gold
  pipih(0.17, 0.09, '#f0bf55', -0.02, 0), pipih(0.07, 0.055, '#f0bf55', 0.17, 0.13, 0.3), pipih(0.035, 0.1, '#f0bf55', 0.11, 0.07, -0.5), pipih(0.022, 0.06, '#f0bf55', 0.13, 0.21, 0.2),
  ...[-0.13, -0.06, 0.05, 0.11].map((x) => pipih(0.018, 0.1, '#f0bf55', x, -0.13)),
])();
const sains = () => buku('#1f9a94', '#157570', 0.18, [
  part(new THREE.CylinderGeometry(0.045, 0.2, 0.26, 20), (q) => (q.y < -0.02 ? '#f6c945' : '#ffffff'), { p: [0, -0.02, 0], s: [1, 1, 0.12] }),
  part(kotak(0.09, 0.16, 0.03, 0.01), '#ffffff', { p: [0, 0.17, 0] }), part(kotak(0.14, 0.035, 0.036, 0.012), '#ffffff', { p: [0, 0.255, 0] }), pipih(0.035, 0.035, '#ffffff', 0.18, 0.2), pipih(0.025, 0.025, '#ffffff', 0.24, 0.1),
])();
const komik = () => {
  const s = new THREE.Shape();
  for (let i = 0; i < 24; i++) s[i ? 'lineTo' : 'moveTo'](Math.cos((i * Math.PI) / 12) * (i % 2 ? 0.17 : 0.27), Math.sin((i * Math.PI) / 12) * (i % 2 ? 0.17 : 0.27));
  return buku('#f8c531', '#e0a41a', 0.14, [part(new THREE.ExtrudeGeometry(s, { depth: 0.015, bevelEnabled: false }), '#e0402f'), part(bola(20, 10), '#ffffff', { p: [0, 0, 0.016], s: [0.13, 0.085, 0.016] })])();
};
const ensiklopedia = () => buku('#24498f', '#1a3569', 0.32, [
  part(bola(26, 18), (q) => (Math.sin(q.x * 6 + 1) * Math.cos(q.y * 5 - 0.6) > 0.32 ? '#5fae57' : '#5fb4e6'), { s: [0.19, 0.19, 0.05] }),
  part(new THREE.TorusGeometry(0.215, 0.014, 8, 32), '#e7bd55'),
  part(kotak(0.6, 0.03, 0.012, 0.005), '#e7bd55', { p: [0, 0.36, 0] }), part(kotak(0.6, 0.03, 0.012, 0.005), '#e7bd55', { p: [0, -0.48, 0] }),
])();
const majalah = () => buku('#ee6fa3', '#d9548b', 0.07, [
  ...[-1, 1].flatMap((k) => [pipih(0.12, 0.1, '#f9d34b', k * 0.13, 0.08, k * 0.6), pipih(0.085, 0.08, '#5fb4e6', k * 0.1, -0.09, -k * 0.5), pipih(0.04, 0.035, '#ffffff', k * 0.15, 0.09)]),
  pipih(0.022, 0.16, '#4a2f45'),
])();

/* ------------------------------------------------- vegetables */
const tomat = () => [
  part(putar([[0, 0.03], [0.2, 0.0], [0.42, 0.13], [0.5, 0.38], [0.44, 0.62], [0.24, 0.74], [0.08, 0.72], [0, 0.69]], 32), (q) => gradasi('#d3281f', '#f05a3f', (q.y - 0.35) * 1.5)),
  ...Array.from({ length: 6 }, (_, i) => (i * Math.PI) / 3).map((a) => daun([Math.cos(a) * 0.15, 0.735, Math.sin(a) * 0.15], [0, -a, -0.22], [0.16, 0.02, 0.045])),
  ...pipa([[0, 0.7, 0], [0.02, 0.8, 0], [0.06, 0.88, 0]], () => 0.026, () => '#4b8a34', 6, 8),
];
const cabai = () => [
  ...pipa([[0.32, 0.03, 0], [0.06, 0.12, 0], [-0.13, 0.35, 0], [-0.16, 0.66, 0], [-0.06, 0.86, 0]], (t) => 0.02 + 0.125 * Math.pow(t, 0.62), (t) => gradasi('#c9181c', '#ea3a2e', t), 28, 14),
  part(bola(16, 10), '#4f9a3a', { p: [-0.045, 0.9, 0], r: [0, 0, -0.45], s: [0.135, 0.06, 0.135] }),
  ...pipa([[-0.04, 0.92, 0], [0, 1.03, 0], [0.08, 1.12, 0]], () => 0.028, () => '#4f9a3a', 8, 8),
];
const bayam = () => [
  ...[[-0.3, 0.72, 0.55, 0], [0.3, 0.72, -0.55, 0], [-0.13, 0.9, 0.2, -0.08], [0.15, 0.88, -0.24, -0.08], [0, 0.66, 0, 0.1]].flatMap(([x, y, r, z]) => [
    part(bola(20, 14), (q) => (Math.abs(q.x) < 0.08 ? '#8ccb6e' : gradasi('#2f7f34', '#4fa744', (q.y + 0.6) * 0.8)), { p: [x, y, z], r: [0, 0, r], s: [0.18, 0.27, 0.045] }),
    ...pipa([[x * 0.18, 0, z * 0.4], [x * 0.45, 0.3, z], [x * 0.85, y - 0.16, z]], () => 0.026, (t) => gradasi('#e78fa8', '#a9d08a', t), 8, 8),
  ]),
  part(new THREE.TorusGeometry(0.075, 0.02, 8, 18), '#e6bd58', { p: [0, 0.17, 0.0], r: [Math.PI / 2, 0, 0], s: [1.3, 1, 1] }),
];
const terong = () => [
  ...pipa([[0.17, 0.2, 0], [0.1, 0.34, 0], [-0.03, 0.62, 0], [-0.09, 0.86, 0]], (t) => 0.225 - 0.115 * Math.pow(t, 0.75), (t) => gradasi('#4c1f73', '#6f35a0', t), 26, 20),
  part(bola(18, 10), '#4f9a3a', { p: [-0.1, 0.92, 0], r: [0, 0, 0.2], s: [0.135, 0.07, 0.135] }),
  ...[0, 1, 2, 3, 4].map((i) => daun([-0.09 + Math.cos(i * 1.257) * 0.09, 0.87, Math.sin(i * 1.257) * 0.09], [0, -i * 1.257, -0.95], [0.11, 0.018, 0.045])),
  ...pipa([[-0.1, 0.94, 0], [-0.13, 1.06, 0]], () => 0.032, () => '#4f9a3a', 4, 8),
];
const wortel = () => [
  part(putar([[0, 0], [0.035, 0.03], [0.1, 0.28], [0.17, 0.58], [0.185, 0.7], [0.12, 0.77], [0, 0.78]]), (q) => (Math.sin(q.y * 38) > 0.93 ? '#d9691c' : gradasi('#ee7a22', '#f99a3f', q.y * 1.1))),
  ...[[-0.2, 1.05], [-0.08, 1.16], [0.08, 1.15], [0.2, 1.04]].flatMap(([x, y], i) => [
    ...pipa([[x * 0.2, 0.75, 0], [x * 0.7, (y + 0.75) / 2, 0], [x, y, 0]], () => 0.016, () => '#4b9a3a', 6, 6),
    ...[0.55, 0.8, 1].map((t) => part(bola(12, 8), i % 2 ? '#57ad45' : '#468f38', { p: [x * t, 0.75 + (y - 0.75) * t, (i % 2 ? 0.03 : -0.03)], r: [0, 0, -x * 2], s: [0.06, 0.075, 0.035] })),
  ]),
];

/* ------------------------------------------------- free pictures for the survey */
const ekstrusi = (s: THREE.Shape, d: number, c: Warna, o: Opt = {}) => part(new THREE.ExtrudeGeometry(s, { depth: d, bevelSize: 0.045, bevelThickness: 0.06, bevelSegments: 4, curveSegments: 14 }), c, o);
const hati = () => {
  const s = new THREE.Shape();
  s.moveTo(0, -0.42);
  s.bezierCurveTo(-0.32, -0.2, -0.5, 0.02, -0.46, 0.22);
  s.bezierCurveTo(-0.42, 0.44, -0.12, 0.46, 0, 0.22);
  s.bezierCurveTo(0.12, 0.46, 0.42, 0.44, 0.46, 0.22);
  s.bezierCurveTo(0.5, 0.02, 0.32, -0.2, 0, -0.42);
  return [ekstrusi(s, 0.12, '#e2353d', { p: [0, 0.5, -0.06] })];
};
const helai = () => {
  const s = new THREE.Shape();
  s.moveTo(0, -0.38);
  s.bezierCurveTo(-0.42, -0.2, -0.36, 0.26, 0, 0.5);
  s.bezierCurveTo(0.36, 0.26, 0.42, -0.2, 0, -0.38);
  return [
    ekstrusi(s, 0.03, '#57ad45', { p: [0, 0.55, -0.015] }),
    ...pipa([[0, 0.02, 0.06], [0, 0.5, 0.085], [0, 0.98, 0.075]], (t) => 0.024 - 0.012 * t, () => '#b9e09c', 8, 8),
    ...[0.32, 0.5, 0.68].flatMap((y) => [-1, 1].flatMap((k) => pipa([[0, y, 0.08], [k * 0.2, y + 0.13, 0.075]], () => 0.01, () => '#b9e09c', 2, 6))),
  ];
};
const gumpal = (x: number, y: number, k: number) => ([[0, 0.2, 0.24], [-0.27, 0.15, 0.17], [0.27, 0.16, 0.18], [-0.12, 0.3, 0.17], [0.14, 0.33, 0.19]] as V3[]).map(([a, b, r]) => part(bola(18, 12), (q) => gradasi('#bcdcf3', '#ffffff', q.y * 0.6 + 0.75), { p: [x + a * k, y + b * k, 0], s: [r * k, r * k * 0.85, r * k * 0.8] }));
const matahari = () => [
  part(bola(26, 18), (q) => gradasi('#fbb52b', '#ffd65a', q.y * 0.5 + 0.5), { p: [0, 0.5, 0], s: [0.29, 0.29, 0.2] }),
  ...Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6).map((a) => part(new THREE.ConeGeometry(0.075, 0.18, 10), '#f58a1f', { p: [Math.cos(a) * 0.405, 0.5 + Math.sin(a) * 0.405, 0], r: [0, 0, a - Math.PI / 2], s: [1, 1, 0.7] })),
];
const bunga = () => [
  ...pipa([[0, 0, -0.03], [0.03, 0.3, -0.04], [0, 0.66, -0.03]], () => 0.026, () => '#4b9a3a', 8, 8),
  daun([0.13, 0.2, -0.02], [0.6, 0, 0.5], [0.13, 0.025, 0.06]),
  ...[0, 1, 2, 3, 4].map((i) => Math.PI / 2 + i * 1.257).map((a) => part(bola(18, 12), (q) => gradasi('#8b55c8', '#b98be6', q.x * 0.5 + 0.5), { p: [Math.cos(a) * 0.2, 0.68 + Math.sin(a) * 0.2, 0], r: [0, 0, a], s: [0.18, 0.135, 0.05] })),
  part(bola(16, 10), '#f8c93a', { p: [0, 0.68, 0.035], s: [0.1, 0.1, 0.06] }),
];
const pelangi = () => [
  ...['#e2453c', '#f49535', '#f8d248', '#58b155', '#4690dc', '#8b5cc9'].map((c, i) => part(new THREE.TorusGeometry(0.5 - i * 0.052, 0.028, 8, 28, Math.PI), c, { p: [0, 0.1, 0], s: [1, 1, 2] })),
  ...gumpal(-0.37, 0, 0.5),
  ...gumpal(0.37, 0, 0.5),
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


const PEMBUAT: Record<IkonId, () => THREE.BufferGeometry[]> = {
  bola: sepakBola, raket, renang, basket, sepeda, sepatu, rakyat, sains, komik, ensiklopedia, majalah, tomat, cabai, bayam, terong, wortel,
  bintang, hati, daun: helai, awan: () => gumpal(0, 0, 1), matahari, bunga, pelangi,
};

const jadi = new Map<IkonId, THREE.BufferGeometry>();
/** Merged geometry of a model, normalised to a 1 × 1 front view standing on y = 0. */
export function geometri(id: IkonId): THREE.BufferGeometry {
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
export const MATERIAL = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.46, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.32 });
