import * as THREE from 'three';
import { batang, bola, gradasi, kotak, lekuk, part, pipa, putar, silinder, type V3 } from './model';

/* ============================================================================
 * Plants, animals, houses and machines of the dioramas. Every function gives
 * the coloured pieces of one thing that stands on y = 0 and looks towards +x
 * (animals, vehicles) or +z (buildings).
 * ========================================================================== */

type Geo = THREE.BufferGeometry[];
const R90 = Math.PI / 2;
const TAU = Math.PI * 2;
export const DUASISI = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide, envMapIntensity: 0.7 });
export const geser = (g: Geo, p: V3, s = 1, ry = 0): Geo => {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s));
  g.forEach((x) => x.applyMatrix4(m));
  return g;
};
/** A ball of leaves with lighter top and small bumps. */
const rimbun = (p: V3, r: number, a: string, b: string): THREE.BufferGeometry => {
  const g = new THREE.IcosahedronGeometry(1, 4);
  const q = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < q.count; i++) {
    v.fromBufferAttribute(q, i);
    const k = 1 + 0.075 * Math.sin(v.x * 9 + p[0] * 5) * Math.sin(v.y * 8 + p[1] * 3) * Math.sin(v.z * 9 + p[2] * 7) + 0.03 * Math.sin(v.x * 19) * Math.sin(v.y * 17) * Math.sin(v.z * 21);
    q.setXYZ(i, v.x * k, v.y * k * 0.92, v.z * k);
  }
  g.computeVertexNormals();
  return part(g, (w) => gradasi(a, b, w.y * 0.55 + 0.5 + 0.16 * Math.sin(w.x * 9) * Math.sin(w.z * 8)), { p, s: r });
};
/** Long leaf: runs out along `arah`, rises by `naik` and hangs down by `turun`. */
export const pelepah = (o: V3, arah: number, L: number, naik: number, turun: number, w: number, a: string, b: string, gerigi = 0): THREE.BufferGeometry => {
  const N = 14;
  const g = new THREE.PlaneGeometry(1, 1, N, 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getX(i) + 0.5;
    const s = p.getY(i) * 2;
    const k = Math.round(t * N);
    const l = w * Math.sin(Math.PI * Math.min(1, 0.08 + 0.92 * t)) ** 0.7 * (1 - gerigi * (k % 2));
    const x = L * t * (1 - 0.18 * t);
    const y = naik * t * 1.6 - turun * t * t * 1.9 - Math.abs(s) * l * 0.45;
    p.setXYZ(i, o[0] + Math.cos(arah) * x - Math.sin(arah) * s * l, o[1] + y, o[2] + Math.sin(arah) * x + Math.cos(arah) * s * l);
  }
  g.computeVertexNormals();
  return part(g, (v) => gradasi(a, b, Math.hypot(v.x - o[0], v.z - o[2]) / L));
};

/* ------------------------------------------------- plants */
const KULIT_KAYU = '#8a5d38';
export const batangPohon = (h: number, r = 0.13): Geo => [
  ...pipa([[0, 0, 0], [0.03, h * 0.5, 0], [0, h, 0]], (t) => r * (1.35 - 0.7 * t), (t) => gradasi('#6f4828', '#9a6a41', t), 12, 12),
  ...[0.4, 2.3, 4.2].flatMap((f) => pipa([[0, h * 0.62, 0], [Math.cos(f) * 0.26, h * 0.86, Math.sin(f) * 0.26], [Math.cos(f) * 0.42, h * 1.12, Math.sin(f) * 0.42]], (t) => r * 0.5 * (1 - 0.6 * t), () => KULIT_KAYU, 8, 8)),
  ...[0, 1.6, 3.1, 4.7].map((f) => part(bola(10, 8), '#6f4828', { p: [Math.cos(f) * r * 1.3, 0.04, Math.sin(f) * r * 1.3], s: [r * 0.9, 0.09, r * 0.6], r: [0, -f, 0] })),
];
export const tajuk = (h: number, s = 1, a = '#33803c', b = '#86c45c'): Geo =>
  ([[0, 0.2, 0, 0.62], [-0.46, -0.02, 0.1, 0.44], [0.46, 0.02, 0.06, 0.46], [0.06, -0.04, 0.4, 0.44], [0, 0, -0.42, 0.42], [0.1, 0.56, 0.02, 0.42]] as const).map(([x, y, z, r]) => rimbun([x * s, h + 0.3 + y * s, z * s], r * s, a, b));
/** Round leafy tree about 2.4 high. */
export const pohon = (a?: string, b?: string): Geo => [...batangPohon(1.15), ...tajuk(1.35, 1, a, b)];
export const semak = (): Geo => ([[0, 0.18, 0, 0.26], [0.22, 0.13, 0.05, 0.19], [-0.21, 0.13, 0.04, 0.18]] as const).map(([x, y, z, r]) => rimbun([x, y, z], r, '#3c8a42', '#8cca60'));
/** Tall rainforest tree with a flat wide crown. */
export const pohonHutan = (): Geo => [...batangPohon(2.5, 0.15), ...tajuk(2.5, 1.2, '#1f6b34', '#5faa46'), ...[0.6, 2.4, 4.4].map((f) => part(kotak(0.05, 0.5, 0.3, 0.02), '#7c5230', { p: [Math.cos(f) * 0.2, 0.2, Math.sin(f) * 0.2], r: [0, -f + R90, 0] }))];
/** Palm: trunk in one material, leaves in the two-sided one. */
export const batangPalem = (h: number, miring: number, a = '#8f6b45', b = '#b99468'): Geo => pipa([[0, 0, 0], [miring * 0.25, h * 0.4, 0], [miring, h, 0]], (t) => 0.13 * (1.25 - 0.55 * t) * (1 + 0.09 * Math.sin(t * 70)), (t) => gradasi(a, b, 0.5 + 0.5 * Math.sin(t * 70)), 46, 12);
export const daunPalem = (h: number, miring: number, kurma = false): Geo => [
  ...Array.from({ length: kurma ? 16 : 11 }, (_, i) => pelepah([miring, h, 0], (i * TAU) / (kurma ? 16 : 11) + (i % 2) * 0.12, kurma ? 1.05 : 1.45, (kurma ? 0.6 : 0.42) - (i % 3) * 0.17, kurma ? 0.42 : 0.62, kurma ? 0.13 : 0.2, kurma ? '#5f8a4a' : '#2f8a3a', kurma ? '#93b56c' : '#8cc95a', 0.3)),
  ...(kurma ? [0.5, 2.6, 4.6].flatMap((f) => Array.from({ length: 7 }, (_, i) => part(bola(8, 6), '#a4551f', { p: [miring + Math.cos(f + (i % 3) * 0.2) * 0.2, h - 0.1 - i * 0.055, Math.sin(f + (i % 3) * 0.2) * 0.2], s: [0.05, 0.065, 0.05] }))) : [0.4, 1.9, 3.7, 5.2].map((f) => part(bola(14, 10), '#6f9a3c', { p: [miring + Math.cos(f) * 0.17, h - 0.14, Math.sin(f) * 0.17], s: 0.13 }))),
];
/** Low jungle plant. */
export const pakis = (s = 1): Geo => Array.from({ length: 8 }, (_, i) => pelepah([0, 0.03, 0], (i * TAU) / 8, 0.6 * s, 0.42 * s, 0.3 * s, 0.1 * s, '#2e7d38', '#8fce62', 0.35));
export const cemara = (): Geo => [...batang([0, 0, 0], [0, 0.5, 0], 0.09, '#7a5130'), ...[[0.3, 0.72, 0.9], [0.8, 0.56, 0.8], [1.25, 0.38, 0.72]].map(([y, r, h]) => part(new THREE.ConeGeometry(r, h, 22, 3), (v) => gradasi('#256b45', '#5aa56c', v.y / h + 0.5), { p: [0, y + h / 2, 0] }))];
/** Sapling with two leaves pairs. */
export const bibit = (): Geo => [...batang([0, 0, 0], [0, 0.5, 0], 0.024, '#7b9a48'), ...[0, 2.1, 4.2].map((f, i) => pelepah([0, 0.26 + i * 0.1, 0], f, 0.34, 0.24, 0.12, 0.1, '#4aa24a', '#a6db6c')), pelepah([0, 0.48, 0], 1, 0.2, 0.3, 0.02, 0.07, '#79c257', '#c2ea86')];
/** Burnt trunk. */
export const arang = (): Geo => [...pipa([[0, 0, 0], [0.05, 0.6, 0], [-0.02, 1.25, 0]], (t) => 0.13 * (1.2 - 0.8 * t), () => '#3a3330', 10, 10), ...pipa([[0.02, 0.8, 0], [0.24, 1.05, 0.06], [0.3, 1.3, 0.05]], (t) => 0.05 * (1 - 0.6 * t), () => '#453c37', 8, 8), ...pipa([[0.02, 0.6, 0], [-0.2, 0.85, 0.08], [-0.28, 1.02, 0.1]], (t) => 0.05 * (1 - 0.6 * t), () => '#453c37', 8, 8)];
export const batu = (s: number, a = '#8b8f94', b = '#b9bcbf'): THREE.BufferGeometry => {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const q = g.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const k = 1 + 0.13 * Math.sin(q.getX(i) * 4 + s * 31) * Math.cos(q.getZ(i) * 5 + s * 17);
    q.setXYZ(i, q.getX(i) * k, q.getY(i) * k * 0.66, q.getZ(i) * k);
  }
  g.computeVertexNormals();
  return part(g, (v) => gradasi(a, b, v.y + 0.5), { s });
};

/* ------------------------------------------------- animals */
const mata = (x: number, y: number, z: number, r = 0.028): Geo => [-1, 1].flatMap((k) => [part(bola(10, 8), '#1d1a18', { p: [x, y, z * k], s: r }), part(bola(6, 5), '#ffffff', { p: [x + r * 0.7, y + r * 0.45, z * k + r * 0.3 * k], s: r * 0.33 })]);
const kaki = (xs: [number, number], z: number, h: number, r: number, c: string, tapak: string): Geo => xs.flatMap((x, i) => [-1, 1].flatMap((k) => [...pipa([[x, h, z * k], [x + (i ? 0.03 : -0.03), h * 0.5, z * k], [x, 0.05, z * k]], (t) => r * (1.35 - 0.5 * t), () => c, 8, 10), part(bola(10, 8), tapak, { p: [x + r * 0.35, 0.05, z * k], s: [r * 1.35, 0.055, r * 1.1] })]));
export const beruang = (): Geo => {
  const [p, q] = ['#f7f6f1', '#e2e4e4'];
  return [
    part(bola(26, 18), (v) => gradasi(q, p, v.y + 0.6), { p: [-0.05, 0.62, 0], s: [0.66, 0.37, 0.35] }), part(bola(22, 16), p, { p: [-0.42, 0.62, 0], s: [0.36, 0.37, 0.35] }),
    ...pipa([[0.4, 0.68, 0], [0.62, 0.78, 0], [0.8, 0.8, 0]], (t) => 0.27 - 0.07 * t, () => p, 8, 16),
    part(bola(22, 16), p, { p: [0.88, 0.82, 0], s: [0.24, 0.2, 0.2] }), part(bola(16, 12), '#efeee8', { p: [1.08, 0.77, 0], s: [0.17, 0.105, 0.11] }), part(bola(10, 8), '#23201f', { p: [1.235, 0.8, 0], s: [0.04, 0.035, 0.045] }),
    ...[-1, 1].map((k) => part(bola(12, 8), '#e9e7e0', { p: [0.8, 1.0, k * 0.14], s: [0.05, 0.075, 0.07] })), ...mata(1.03, 0.89, 0.105, 0.026),
    ...kaki([0.32, -0.46], 0.2, 0.55, 0.125, '#efeee9', '#dcdcd8'), part(bola(8, 6), p, { p: [-0.79, 0.68, 0], s: 0.07 }),
  ];
};
export const unta = (): Geo => {
  const [a, b] = ['#b98448', '#ddb277'];
  const c = (v: THREE.Vector3) => gradasi(a, b, v.y * 0.7 + 0.5);
  return [
    part(bola(26, 18), c, { p: [0, 1.02, 0], s: [0.62, 0.32, 0.3] }), part(bola(20, 16), c, { p: [-0.05, 1.32, 0], s: [0.3, 0.32, 0.21] }),
    ...pipa([[0.45, 1.05, 0], [0.8, 0.98, 0], [0.98, 1.3, 0], [1.0, 1.62, 0]], (t) => 0.16 - 0.07 * t, () => '#cf9f61', 16, 12),
    part(bola(18, 12), '#d5a869', { p: [1.08, 1.69, 0], s: [0.17, 0.11, 0.105] }), part(bola(14, 10), '#c89658', { p: [1.24, 1.64, 0], s: [0.11, 0.075, 0.08] }), ...mata(1.13, 1.74, 0.09, 0.022), ...[-1, 1].map((k) => part(bola(8, 6), a, { p: [0.98, 1.79, k * 0.08], s: [0.03, 0.06, 0.03] })),
    ...kaki([0.36, -0.4], 0.17, 0.95, 0.07, '#c89658', '#8f6233'), ...lekuk([[-0.6, 1.08, 0], [-0.7, 0.9, 0], [-0.7, 0.65, 0]], 0.025, a), part(bola(8, 6), '#7a5128', { p: [-0.7, 0.62, 0], s: [0.04, 0.08, 0.04] }),
  ];
};
export const rusa = (): Geo => {
  const [a, b] = ['#a8652f', '#d29356'];
  const c = (v: THREE.Vector3) => gradasi('#e8cda6', v.y > 0 ? b : a, v.y * 1.2 + 0.7);
  const tanduk = [-1, 1].flatMap((k) => [...lekuk([[0.72, 1.42, k * 0.05], [0.64, 1.62, k * 0.16], [0.7, 1.86, k * 0.24]], 0.02, '#8a6a45', 10), ...lekuk([[0.65, 1.6, k * 0.15], [0.8, 1.72, k * 0.2]], 0.016, '#8a6a45', 4), ...lekuk([[0.66, 1.72, k * 0.2], [0.55, 1.84, k * 0.26]], 0.015, '#8a6a45', 4)]);
  return [
    part(bola(24, 16), c, { p: [0, 0.82, 0], s: [0.5, 0.23, 0.2] }), ...pipa([[0.38, 0.88, 0], [0.55, 1.08, 0], [0.66, 1.28, 0]], (t) => 0.13 - 0.05 * t, () => '#bd7c41', 10, 12),
    part(bola(16, 12), '#bd7c41', { p: [0.74, 1.33, 0], s: [0.14, 0.1, 0.09] }), part(bola(12, 10), '#e3c49a', { p: [0.87, 1.29, 0], s: [0.08, 0.055, 0.055] }), part(bola(8, 6), '#2b211b', { p: [0.945, 1.305, 0], s: 0.025 }), ...mata(0.79, 1.37, 0.078, 0.02),
    ...[-1, 1].map((k) => part(bola(10, 8), a, { p: [0.65, 1.42, k * 0.12], s: [0.03, 0.05, 0.09], r: [k * 0.4, 0, 0] })), ...tanduk, ...kaki([0.3, -0.32], 0.12, 0.76, 0.045, '#a8652f', '#4a3323'), part(bola(8, 6), '#fbf3e6', { p: [-0.5, 0.92, 0], s: [0.06, 0.08, 0.05] }),
    ...[[-0.25, 0.98, 0.12], [-0.05, 1.0, 0.13], [0.12, 0.98, 0.12], [-0.16, 0.9, 0.18], [0.04, 0.9, 0.19]].map(([x, y, z]) => part(bola(6, 5), '#f6e6cc', { p: [x, y, z], s: 0.022 })),
  ];
};
/** Sitting orangutan that looks at the reader (+z). */
export const orangutan = (): Geo => {
  const [a, b] = ['#8f3f16', '#c96a2c'];
  const c = (v: THREE.Vector3) => gradasi(a, b, v.y * 0.6 + 0.5);
  return [
    part(bola(22, 16), c, { p: [0, 0.36, 0], s: [0.32, 0.38, 0.27] }), part(bola(20, 14), '#b9602a', { p: [0, 0.32, 0.13], s: [0.22, 0.26, 0.17] }), part(bola(20, 14), c, { p: [0, 0.82, 0.03], s: [0.23, 0.22, 0.2] }),
    part(bola(18, 12), '#6f5142', { p: [0, 0.8, 0.13], s: [0.19, 0.17, 0.12] }), part(bola(16, 12), '#b18a72', { p: [0, 0.75, 0.21], s: [0.105, 0.075, 0.07] }), ...lekuk([[-0.055, 0.73, 0.275], [0, 0.715, 0.285], [0.055, 0.73, 0.275]], 0.007, '#4d352a', 6),
    ...[-1, 1].flatMap((k) => [part(bola(8, 6), '#1d1512', { p: [k * 0.062, 0.85, 0.235], s: 0.021 }), part(bola(5, 4), '#ffffff', { p: [k * 0.062 + 0.007, 0.858, 0.252], s: 0.007 }), ...pipa([[k * 0.24, 0.58, 0], [k * 0.43, 0.34, 0.1], [k * 0.36, 0.08, 0.26]], (t) => 0.1 - 0.035 * t, (t) => (t > 0.93 ? '#5d463a' : gradasi(b, a, t)), 14, 10), ...pipa([[k * 0.17, 0.12, 0.08], [k * 0.33, 0.16, 0.3], [k * 0.2, 0.05, 0.42]], (t) => 0.1 - 0.035 * t, (t) => (t > 0.92 ? '#5d463a' : a), 12, 10)]),
  ];
};
export const kucing = (): Geo => {
  const [a, b] = ['#d9782a', '#f3a451'];
  const loreng = (v: THREE.Vector3) => (Math.sin(v.y * 15) > 0.72 && v.x < 0.45 ? '#b85d1b' : gradasi(a, b, v.y * 0.6 + 0.5));
  return [
    part(bola(26, 22), loreng, { p: [-0.05, 0.27, 0], s: [0.22, 0.29, 0.19] }), part(bola(16, 12), '#fdf1e0', { p: [0.08, 0.27, 0], s: [0.12, 0.2, 0.12] }), part(bola(24, 20), loreng, { p: [0.08, 0.66, 0], s: [0.185, 0.17, 0.19] }), part(bola(14, 10), '#fdf1e0', { p: [0.22, 0.61, 0], s: [0.07, 0.06, 0.09] }), part(bola(6, 5), '#d9626a', { p: [0.285, 0.635, 0], s: 0.018 }), ...mata(0.225, 0.7, 0.08, 0.026),
    ...[-1, 1].flatMap((k) => [part(new THREE.ConeGeometry(0.07, 0.15, 4), a, { p: [0.05, 0.85, k * 0.115], r: [k * 0.2, 0, 0] }), ...pipa([[0.06, 0.3, k * 0.09], [0.14, 0.14, k * 0.09], [0.16, 0.03, k * 0.09]], () => 0.045, (t) => (t > 0.8 ? '#fdf1e0' : a), 8, 8), part(bola(12, 8), a, { p: [0, 0.08, k * 0.17], s: [0.15, 0.08, 0.075] })]),
    ...pipa([[-0.22, 0.06, 0], [-0.42, 0.08, 0.12], [-0.46, 0.26, 0.18], [-0.38, 0.4, 0.16]], () => 0.042, (t) => (t > 0.85 ? '#fdf1e0' : Math.sin(t * 26) > 0.5 ? '#b85d1b' : a), 20, 10),
  ];
};
/** Fish 0.5 long that swims along +x. */
export const ikan = (a: string, b: string): Geo => [
  part(bola(20, 14), (v) => (Math.abs(v.x + 0.1) < 0.16 || Math.abs(v.x - 0.62) < 0.1 ? b : a), { s: [0.25, 0.14, 0.07], flat: true }), part(new THREE.ConeGeometry(0.11, 0.17, 4), a, { p: [-0.29, 0, 0], r: [0, 0, -R90], s: [1.1, 1, 0.22] }), part(new THREE.ConeGeometry(0.07, 0.13, 4), a, { p: [0, 0.14, 0], r: [0, 0, 0.5], s: [1.3, 1, 0.2] }), ...mata(0.17, 0.03, 0.05, 0.017),
];
/** Coral pieces are white or coloured by the material, so that they can bleach. */
export const karang = (jenis: 'cabang' | 'otak' | 'kipas' | 'tabung'): Geo => {
  if (jenis === 'otak') return [part(new THREE.SphereGeometry(1, 56, 36), (v) => (Math.sin(v.x * 15 + Math.sin(v.z * 9) * 2.4) * Math.sin(v.z * 13 + Math.sin(v.y * 9) * 2) > 0 ? '#ffffff' : '#cfcac5'), { p: [0, 0.2, 0], s: [0.46, 0.36, 0.42] })];
  if (jenis === 'kipas') return [...Array.from({ length: 9 }, (_, i) => -1.05 + i * 0.262).flatMap((f) => pipa([[0, 0.02, 0], [Math.sin(f) * 0.32, 0.36 + 0.1 * Math.cos(f), 0.03], [Math.sin(f) * 0.68, 0.24 + 0.72 * Math.cos(f), 0]], (t) => 0.045 - 0.02 * t, () => '#ffffff', 10, 6)), ...[0.42, 0.62, 0.8].flatMap((r) => lekuk(Array.from({ length: 9 }, (_, i): V3 => { const f = -0.95 + i * 0.237; return [Math.sin(f) * r * 0.84, 0.12 + r * 0.9 * Math.cos(f), 0.01]; }), 0.017, '#e4dfda', 20))];
  if (jenis === 'tabung') return ([[0, 0, 0.62], [0.2, 0.08, 0.46], [-0.19, 0.06, 0.5], [0.05, 0.2, 0.36], [-0.06, -0.18, 0.4]] as const).flatMap(([x, z, h]) => [part(silinder(0.115, 0.085, h, 18), (v) => gradasi('#d5cfca', '#ffffff', v.y / h + 0.5), { p: [x, h / 2, z] }), part(silinder(0.075, 0.075, 0.02, 16), '#8f8781', { p: [x, h + 0.002, z] })]);
  return ([[0, 0.95, 0], [0.9, 0.75, 0.6], [-0.9, 0.78, 2.2], [0.5, 0.62, 3.6], [-0.55, 0.66, 4.9]] as const).flatMap(([m, h, f]) => {
    const [x, z] = [Math.cos(f) * 0.36 * Math.abs(m), Math.sin(f) * 0.36 * Math.abs(m)];
    return [...pipa([[0, 0, 0], [x * 0.5, h * 0.45, z * 0.5], [x, h, z]], (t) => 0.075 - 0.025 * t, (t) => gradasi('#d9d3ce', '#ffffff', t), 10, 8), ...pipa([[x * 0.55, h * 0.5, z * 0.55], [x * 0.7 + 0.16, h * 0.72, z * 0.7 + 0.08], [x * 0.7 + 0.2, h * 0.92, z * 0.7 + 0.1]], (t) => 0.05 - 0.018 * t, () => '#ffffff', 8, 8)];
  });
};

/* ------------------------------------------------- houses and vehicles (front = +z) */
const jendela = (x: number, y: number, z: number, w: number, h: number, kaca = '#a9d6ee'): Geo => [part(kotak(w + 0.1, h + 0.1, 0.05, 0.015), '#ffffff', { p: [x, y, z] }), part(kotak(w, h, 0.06, 0.01), kaca, { p: [x, y, z + 0.005] }), part(kotak(0.03, h, 0.07, 0.005), '#ffffff', { p: [x, y, z + 0.008] })];
/** Gable roof over w × d with ridge along x; origin at its lower edge. */
export const atap = (w: number, h: number, d: number, c: string): THREE.BufferGeometry => {
  const s = new THREE.Shape([[-d / 2, 0], [d / 2, 0], [d / 2, 0.09], [0, h], [-d / 2, 0.09]].map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
  g.translate(0, 0, -w / 2);
  return part(g.rotateY(R90), (v) => (Math.sin(v.x * 26) > 0.4 ? gradasi(c, '#000000', 0.16) : c), { flat: true });
};
export const rumah = (dinding = '#f6ecd9', genting = '#c8573a', kaca?: string): Geo => [
  part(kotak(2.1, 1.15, 1.5, 0.03), dinding, { p: [0, 0.575, 0] }), geser([atap(2.45, 0.85, 1.95, genting)], [0, 1.13, 0])[0], part(kotak(2.2, 0.12, 1.6, 0.03), '#cfc4b1', { p: [0, 0.06, 0] }),
  ...[-1, 1].map((k) => part(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-0.74, 0), new THREE.Vector2(0.74, 0), new THREE.Vector2(0, 0.68)]), { depth: 0.02, bevelEnabled: false }).rotateY(R90), dinding, { p: [k * 1.03 - 0.01, 1.15, 0] })),
  part(kotak(0.42, 0.78, 0.06, 0.02), '#8a5a34', { p: [0, 0.45, 0.76] }), part(bola(8, 6), '#e8c15a', { p: [0.13, 0.45, 0.8], s: 0.026 }), ...jendela(-0.66, 0.68, 0.76, 0.42, 0.42, kaca), ...jendela(0.66, 0.68, 0.76, 0.42, 0.42, kaca), part(kotak(0.6, 0.06, 0.3, 0.02), '#b9ae9b', { p: [0, 0.05, 0.95] }),
];
export const pabrikBadan = (): Geo => [
  part(kotak(3.1, 1.35, 1.8, 0.03), '#c9785a', { p: [0, 0.675, 0] }), ...Array.from({ length: 6 }, (_, i) => part(kotak(3.12, 0.02, 1.82, 0.004), '#b1644a', { p: [0, 0.2 + i * 0.2, 0] })), part(kotak(3.2, 0.14, 1.9, 0.03), '#8f8a83', { p: [0, 0.07, 0] }),
  // saw-tooth roof
  ...[-1.03, 0, 1.03].map((x) => part(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-0.52, 0), new THREE.Vector2(0.52, 0), new THREE.Vector2(0.52, 0.5)]), { depth: 1.8, bevelEnabled: false }), '#8896a3', { p: [x, 1.35, -0.9] })),
  part(kotak(0.8, 0.8, 0.06, 0.02), '#5a6672', { p: [-0.9, 0.5, 0.92] }), ...[0.1, 0.24, 0.38, 0.52].map((y) => part(kotak(0.78, 0.02, 0.07, 0.005), '#75828f', { p: [-0.9, y + 0.12, 0.925] })), ...jendela(0.15, 0.82, 0.9, 0.44, 0.34), ...jendela(0.85, 0.82, 0.9, 0.44, 0.34),
];
/** Chimney with a red and white head; its mouth is at y = h. */
export const cerobong = (h: number, r = 0.2): Geo => [part(silinder(r * 0.78, r, h, 24), (v) => (v.y > h * 0.5 - 0.62 && Math.floor((v.y - h * 0.5 + 0.62) / 0.155) % 2 === 0 ? '#d6493c' : v.y > h * 0.5 - 0.62 ? '#fbf7ef' : '#c4bcb0'), { p: [0, h / 2, 0], flat: true }), part(silinder(r * 0.86, r * 0.86, 0.07, 24), '#8f887e', { p: [0, h, 0] }), part(silinder(r * 0.6, r * 0.6, 0.03, 20), '#2f2b28', { p: [0, h + 0.03, 0] })];
export const menaraDingin = (): Geo => [part(putar([[0.95, 0], [0.8, 0.6], [0.66, 1.25], [0.68, 1.75], [0.78, 2.1]], 44), (v) => gradasi('#b9b4ab', '#e2ded6', v.y / 2.1)), part(silinder(0.7, 0.7, 0.02, 36), '#77726a', { p: [0, 1.98, 0] })];
export const batuBara = (): Geo => [[0, 0.16, 0, 0.42], [0.34, 0.1, 0.12, 0.28], [-0.32, 0.1, 0.1, 0.3], [0.08, 0.3, 0.04, 0.24], [0.1, 0.1, 0.32, 0.24]].map(([x, y, z, r]) => geser([batu(r, '#1d1f23', '#4a4e55')], [x, y, z])[0]);
const roda = (x: number, z: number, r = 0.17): Geo => [part(silinder(r, r, 0.12, 24), '#25282c', { p: [x, r, z], r: [R90, 0, 0] }), part(silinder(r * 0.52, r * 0.52, 0.13, 18), '#d6dadd', { p: [x, r, z], r: [R90, 0, 0] })];
const lampuDepan = (x: number, y: number, z: number): Geo => [-1, 1].map((k) => part(bola(10, 8), '#fff3c4', { p: [x, y, z * k], s: [0.03, 0.05, 0.06] }));
export const mobilKecil = (c: string): Geo => [
  part(kotak(1.3, 0.3, 0.62, 0.1), c, { p: [0, 0.32, 0] }), part(kotak(0.74, 0.3, 0.54, 0.11), c, { p: [-0.06, 0.55, 0] }), part(kotak(0.64, 0.19, 0.56, 0.05), '#2a3b4d', { p: [-0.06, 0.57, 0] }), part(kotak(0.75, 0.17, 0.46, 0.05), '#2a3b4d', { p: [-0.06, 0.57, 0] }), part(kotak(0.05, 0.24, 0.57, 0.015), c, { p: [-0.07, 0.56, 0] }),
  ...lampuDepan(0.64, 0.36, 0.2), part(kotak(0.03, 0.06, 0.5, 0.01), '#a8231e', { p: [-0.645, 0.38, 0] }), part(silinder(0.035, 0.035, 0.14, 12), '#54585e', { p: [-0.68, 0.18, 0.18], r: [0, 0, R90] }), ...[-0.4, 0.4].flatMap((x) => [-0.28, 0.28].flatMap((z) => roda(x, z, 0.155))),
];
export const truk = (): Geo => [
  part(kotak(1.55, 0.86, 0.76, 0.05), '#e8b33a', { p: [-0.32, 0.78, 0] }), ...[-0.8, -0.4, 0, 0.3].map((x) => part(kotak(0.03, 0.8, 0.78, 0.01), '#cf9a26', { p: [x, 0.78, 0] })), part(kotak(0.56, 0.72, 0.7, 0.1), '#d9572b', { p: [0.8, 0.64, 0] }), part(kotak(0.3, 0.26, 0.72, 0.04), '#2a3b4d', { p: [0.87, 0.8, 0] }), part(kotak(0.57, 0.24, 0.58, 0.04), '#2a3b4d', { p: [0.81, 0.8, 0] }), part(kotak(2.2, 0.12, 0.62, 0.03), '#3d4249', { p: [0, 0.3, 0] }),
  ...lampuDepan(1.08, 0.42, 0.24), part(silinder(0.05, 0.05, 0.9, 14), '#8a9097', { p: [0.46, 1.0, 0.33] }), ...[-0.8, -0.42, 0.78].flatMap((x) => [-0.32, 0.32].flatMap((z) => roda(x, z, 0.19))),
];
export const bus = (): Geo => [
  part(kotak(2.5, 0.94, 0.8, 0.13), '#38a169', { p: [0, 0.72, 0] }), part(kotak(2.52, 0.2, 0.81, 0.05), '#f8faf7', { p: [0, 0.4, 0] }), ...[-0.92, -0.46, 0, 0.46].map((x) => part(kotak(0.38, 0.36, 0.83, 0.05), '#2a3b4d', { p: [x, 0.88, 0] })), part(kotak(0.24, 0.62, 0.83, 0.04), '#40586e', { p: [0.86, 0.72, 0] }), part(kotak(0.04, 0.44, 0.68, 0.015), '#2a3b4d', { p: [1.24, 0.86, 0] }), part(kotak(1.3, 0.12, 0.6, 0.05), '#e9f3ec', { p: [-0.2, 1.24, 0] }),
  ...lampuDepan(1.25, 0.42, 0.28), part(new THREE.ExtrudeGeometry(new THREE.Shape([[0.04, 0.16], [-0.09, -0.03], [-0.01, -0.03], [-0.04, -0.16], [0.09, 0.03], [0.01, 0.03]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.01, bevelEnabled: false }), '#ffd23f', { p: [0.24, 0.52, 0.405] }), ...[-0.78, 0.74].flatMap((x) => [-0.33, 0.33].flatMap((z) => roda(x, z, 0.2))),
];
export const sepeda = (c = '#2f6fd0'): Geo => [
  ...[-0.36, 0.36].flatMap((x) => [part(new THREE.TorusGeometry(0.24, 0.026, 8, 32), '#25282c', { p: [x, 0.26, 0] }), ...[0, 1, 2, 3].map((i) => part(silinder(0.006, 0.006, 0.46, 5), '#b9bec4', { p: [x, 0.26, 0], r: [0, 0, (i * Math.PI) / 4] })), part(silinder(0.03, 0.03, 0.08, 10), '#8d949b', { p: [x, 0.26, 0], r: [R90, 0, 0] })]),
  ...([[[-0.36, 0.26, 0], [-0.05, 0.24, 0]], [[-0.05, 0.24, 0], [-0.13, 0.6, 0]], [[-0.36, 0.26, 0], [-0.12, 0.55, 0]], [[-0.12, 0.54, 0], [0.24, 0.6, 0]], [[-0.05, 0.24, 0], [0.24, 0.55, 0]], [[0.36, 0.26, 0], [0.23, 0.7, 0]]] as Array<[V3, V3]>).flatMap(([a, b]) => batang(a, b, 0.026, c)),
  part(bola(12, 8), '#2b2e33', { p: [-0.15, 0.64, 0], s: [0.12, 0.035, 0.06] }), ...batang([0.22, 0.71, -0.17], [0.22, 0.71, 0.17], 0.018, '#5b6168'), part(silinder(0.05, 0.05, 0.03, 14), '#8d949b', { p: [-0.05, 0.24, 0.03], r: [R90, 0, 0] }),
];
export const panelSurya = (w = 1.3, d = 0.8): Geo => [part(kotak(w, 0.05, d, 0.015), '#dfe4e8'), ...Array.from({ length: 8 }, (_, i) => part(kotak(w / 4 - 0.035, 0.03, d / 2 - 0.035, 0.008), (i + Math.floor(i / 4)) % 2 ? '#1f3f86' : '#28509f', { p: [-w / 2 + (w / 4) * ((i % 4) + 0.5), 0.022, (i < 4 ? -1 : 1) * (d / 4)] }))];
export const kakiPanel = (): Geo => [...batang([-0.4, 0, 0.18], [-0.4, 0.3, 0.18], 0.028, '#8b949c'), ...batang([0.4, 0, 0.18], [0.4, 0.3, 0.18], 0.028, '#8b949c'), ...batang([-0.4, 0, -0.2], [-0.4, 0.62, -0.2], 0.028, '#8b949c'), ...batang([0.4, 0, -0.2], [0.4, 0.62, -0.2], 0.028, '#8b949c')];
export const tiangKincir = (h = 2.7): Geo => [part(silinder(0.3, 0.36, 0.1, 28), '#b9c1c7', { p: [0, 0.05, 0] }), part(silinder(0.05, 0.1, h, 20), '#f7f9fa', { p: [0, h / 2, 0] }), part(kotak(0.18, 0.18, 0.4, 0.07), '#f7f9fa', { p: [0, h, 0] })];
export const balingKincir = (): Geo => [part(bola(16, 12), '#d9483f', { s: [0.09, 0.09, 0.11] }), ...[0, 1, 2].map((i) => (i * TAU) / 3 + 0.5).map((a) => part(bola(20, 10), (q) => (q.x > 0.74 ? '#d9483f' : '#f7f9fa'), { p: [Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0], r: [0.3, 0, a], s: [0.5, 0.07, 0.022] }))];
/** Heap of rubbish. */
export const tumpukSampah = (): Geo => [
  ...([[0, 0.2, 0, 0.36, '#2f3338'], [0.38, 0.17, 0.08, 0.27, '#3f6b8f'], [-0.36, 0.17, 0.1, 0.28, '#30343a'], [0.05, 0.16, 0.34, 0.24, '#e9e4d8'], [0.04, 0.42, -0.04, 0.24, '#4a4f57']] as const).flatMap(([x, y, z, r, c]) => [part(bola(16, 12), (v) => gradasi(c, '#ffffff', 0.1 * (1 + Math.sin(v.x * 9) * Math.sin(v.y * 7))), { p: [x, y, z], s: [r, r * 0.85, r * 0.9] }), part(new THREE.ConeGeometry(r * 0.22, r * 0.36, 8), c, { p: [x, y + r * 0.92, z] })]),
  part(kotak(0.3, 0.2, 0.26, 0.02), '#c49a62', { p: [0.52, 0.1, 0.42], r: [0, 0.5, 0] }), part(silinder(0.06, 0.06, 0.24, 14), '#9fd3e6', { p: [-0.5, 0.06, 0.46], r: [R90, 0, 0.7] }), part(silinder(0.075, 0.075, 0.18, 14), '#d9483f', { p: [-0.12, 0.08, 0.58], r: [R90, 0, 1.4] }),
];
export const kompos = (): Geo => [
  ...[0, 1, 2, 3].flatMap((i) => [-1, 1].flatMap((k) => [part(kotak(1.1, 0.14, 0.06, 0.02), i % 2 ? '#c99760' : '#d9ab70', { p: [0, 0.11 + i * 0.165, k * 0.42] }), part(kotak(0.06, 0.14, 0.84, 0.02), i % 2 ? '#d9ab70' : '#c99760', { p: [k * 0.52, 0.11 + i * 0.165, 0] })])),
  ...[-1, 1].flatMap((a) => [-1, 1].map((b) => part(kotak(0.09, 0.74, 0.09, 0.02), '#a87545', { p: [a * 0.52, 0.37, b * 0.42] }))), part(bola(24, 12), (v) => gradasi('#4b3120', '#7a5434', v.y + 0.3 * Math.sin(v.x * 11)), { p: [0, 0.56, 0], s: [0.48, 0.17, 0.38] }),
  ...[[-0.2, 0.1, '#e58a2c'], [0.2, -0.1, '#7bbf4e'], [0.05, 0.2, '#f0c843'], [-0.05, -0.18, '#c0542b']].map(([x, z, c]) => part(bola(8, 6), c as string, { p: [x as number, 0.72, z as number], s: [0.08, 0.015, 0.05], r: [0.2, x as number * 9, 0.1] })), ...geser(bibit(), [0.12, 0.68, 0.02], 0.85),
];
/** Air conditioner box on a wall, front = +z. */
export const ac = (): Geo => [part(kotak(0.42, 0.3, 0.2, 0.03), '#eef1f3'), part(silinder(0.11, 0.11, 0.02, 24), '#8e979f', { p: [-0.07, 0, 0.105], r: [R90, 0, 0] }), ...[0, 1, 2].map((i) => part(kotak(0.2, 0.012, 0.01, 0.003), '#eef1f3', { p: [-0.07, 0, 0.12], r: [0, 0, (i * Math.PI) / 3] })), ...[-0.06, 0, 0.06].map((y) => part(kotak(0.09, 0.015, 0.01, 0.003), '#8e979f', { p: [0.13, y, 0.104] }))];
