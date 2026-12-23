import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bola, cincin, gradasi, lekuk, part, pipa, type Geo, type V3 } from './model';
import { lebur, lentur, ruas, type Jarak } from './lentur';
import type { OrganId } from '../../math/napas';

/* ============================================================================
 * The relief model of the class room: a bust with its front cut open. All
 * organs live in ONE space (x right, y up from the waist, z towards the child)
 * and ONE field moves that space when the bust breathes, so that lungs, ribs,
 * diaphragm and skin always fit together.
 * ========================================================================== */

const { abs, cos, exp, hypot, max, min, sin, sqrt, PI } = Math;
type P2 = [number, number];
const lembut = (a: number, b: number, x: number) => { const u = max(0, min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const smax = (a: number, b: number, k: number) => -lebur(-a, -b, k);
/** Distance to a closed smooth outline, negative inside; remembered per place because the net asks for it many times. */
type Bidang = (x: number, y: number) => number;
const ingat = (f: Bidang): Bidang => { const m = new Map<number, number>(); return (x, y) => { const k = Math.round((x + 10) * 4096) * 131072 + Math.round((y + 10) * 4096); let v = m.get(k); if (v === undefined) m.set(k, (v = f(x, y))); return v; }; };
export function garisTepi(pts: P2[]): Bidang {
  const p = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal').getPoints(pts.length * 4).slice(0, -1);
  return ingat((x, y) => {
    let d = Infinity;
    let s = 1;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [ex, ey, wx, wy] = [p[j].x - p[i].x, p[j].y - p[i].y, x - p[i].x, y - p[i].y];
      const t = max(0, min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1e-9)));
      d = min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
      const [a, b, c] = [y >= p[i].y, y < p[j].y, ex * wy > ey * wx];
      if ((a && b && c) || (!a && !b && !c)) s = -s;
    }
    return s * sqrt(d);
  });
}
/** A plate with this outline and round edges. */
const relief = (d: number, z: number, z0: number, hz: number, r: number) => { const [a, b] = [d + r, abs(z - z0) - hz + r]; return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - r; };
const bercak = (x: number, y: number, z: number, k: number) => sin(x * k + 1.7 * sin(y * k * 0.7)) * sin(y * k * 1.1 + z * k) * 0.5 + 0.5;

/* ------------------------------------------------- the field of the breath */
/** Top of the diaphragm at rest. */
export const kubah = (x: number) => 1.12 + 0.95 * (1 - min(1, abs(x) / 2.5) ** 2.6) - 0.28 * exp(-((x / 0.55) ** 2));
const DATAR = 0.74;
const PUNCAK = 5.0;
/** Moves a point: `d` = how far the ribs are lifted, `p` = how far the diaphragm has sunk (both 0…1). */
export function hembus(v: THREE.Vector3, d: number, p: number): THREE.Vector3 {
  const { x, y, z } = v;
  const dada = lembut(0.5, 2.6, y) * (1 - lembut(3.7, 5.5, y));
  const k = kubah(x);
  const tepi = max(0, 1 - (x / 2.55) ** 2);
  const turun = y >= k ? max(0, (PUNCAK - y) / (PUNCAK - k)) : max(0, y / k);
  const perut = lembut(-0.3, 0.7, y) * (1 - lembut(1.2, 2.6, y));
  const depan = lembut(-0.35, 0.5, z);
  v.x += x * (0.115 * dada * d + 0.05 * perut * p);
  v.y += 0.24 * dada * d * min(1, abs(x) / 2.2) - DATAR * tepi * turun * p;
  v.z += depan * (0.26 * dada * d + 0.34 * perut * p * (1 - (x / 3.2) ** 2));
  return v;
}
/** Gives a shape the two full breaths as morph targets: [ribs, diaphragm]. */
export function bernapas(g: THREE.BufferGeometry) {
  if (g.morphAttributes.position) return g;
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  g.morphAttributes.position = [0, 1].map((i) => {
    const a = new Float32Array(p.count * 3);
    for (let n = 0; n < p.count; n++) { v.fromBufferAttribute(p, n); hembus(v, i ? 0 : 1, i ? 1 : 0); a.set([v.x - p.getX(n), v.y - p.getY(n), v.z - p.getZ(n)], n * 3); }
    return new THREE.Float32BufferAttribute(a, 3);
  });
  g.morphTargetsRelative = true;
  return g;
}

/* ------------------------------------------------- body */
export const KULIT = '#e6b189';
const TUBUH: P2[] = [[-0.78, 5.85], [-0.84, 6.06], [-1.22, 6.08], [-1.5, 6.24], [-1.53, 6.44], [-1.61, 6.57], [-1.55, 6.69], [-1.64, 6.8], [-1.62, 6.9], [-1.84, 6.97], [-1.88, 7.12], [-1.68, 7.36], [-1.56, 7.72], [-1.6, 8.05], [-1.56, 8.4], [-1.16, 8.8], [-0.4, 9.02], [0.5, 8.9], [1.12, 8.4], [1.28, 7.75], [1.1, 7.1], [0.88, 6.6], [0.84, 6.1], [1.05, 5.78], [1.7, 5.55], [2.5, 5.32], [3.12, 4.85], [3.38, 4.2], [3.42, 3.45], [3.24, 3.12], [3.06, 2.8], [2.98, 2.0], [2.86, 1.0], [2.82, 0.08], [2.4, 0.0], [0, 0.0], [-2.4, 0.0], [-2.82, 0.08], [-2.86, 1.0], [-2.98, 2.0], [-3.06, 2.8], [-3.24, 3.12], [-3.42, 3.45], [-3.38, 4.2], [-3.12, 4.85], [-2.5, 5.32], [-1.7, 5.55], [-1.0, 5.72]];
const JENDELA: P2[] = [[-1.52, 7.12], [-1.24, 7.52], [-0.6, 7.68], [0.02, 7.55], [0.24, 7.0], [0.22, 6.3], [0.36, 5.72], [0.62, 5.36], [1.5, 5.1], [2.15, 4.5], [2.5, 3.5], [2.62, 2.4], [2.52, 1.2], [2.3, 0.55], [1.4, 0.34], [0, 0.3], [-1.4, 0.34], [-2.3, 0.55], [-2.52, 1.2], [-2.62, 2.4], [-2.5, 3.5], [-2.15, 4.5], [-1.5, 5.1], [-0.7, 5.36], [-0.5, 5.75], [-0.52, 6.22], [-1.0, 6.3], [-1.34, 6.45], [-1.38, 6.75], [-1.5, 6.9]];
export const dTubuh = garisTepi(TUBUH);
const dJendela0 = garisTepi(JENDELA);
/** The opening, with the nostril. */
const dJendela: Bidang = (x, y) => min(dJendela0(x, y), hypot(x + 1.64, (y - 6.97) * 1.3) - 0.13);
export const TEBAL = 0.62;
const LANTAI = -0.32;
const bentukTubuh: Jarak = (x, y, z) => relief(dTubuh(x, y), z, 0, TEBAL, 0.46);
export const tubuh = (kulit = KULIT) => (): Geo => {
  const f: Jarak = (x, y, z) => { const b = bentukTubuh(x, y, z); return b > 0.3 ? b : smax(b, -max(dJendela(x, y), LANTAI - z), 0.1); };
  return [part(lentur(f, [-3.6, -0.14, -0.76], [3.6, 9.2, 0.78], 0.078), (v) => {
    const d = dJendela(v.x, v.y);
    if (d < 0.05 && v.z > -0.5) {
      const dasar = v.y > 5.2 ? '#f6c3b3' : v.y > kubah(v.x) ? '#eeb0a2' : '#f6d3b8';
      return v.z > LANTAI + 0.12 ? gradasi('#fdeccb', '#f8c4b2', lembut(0.02, -0.12, d)) : gradasi(dasar, '#d98f82', lembut(-0.5, 0, d) * 0.5);
    }
    const pipi = 1 - lembut(0.1, 0.42, hypot(v.x + 0.95, v.y - 7.72));
    return gradasi(gradasi(kulit, '#cf9268', lembut(-0.35, 0.02, dTubuh(v.x, v.y))), '#ee8f77', pipi * 0.35);
  })];
};
const RAMBUT_TEPI: P2[] = [[-1.52, 8.5], [-1.2, 8.9], [-0.4, 9.16], [0.56, 9.04], [1.26, 8.48], [1.44, 7.75], [1.26, 7.02], [0.98, 6.86], [0.82, 7.2], [0.74, 7.75], [0.42, 7.98], [0.22, 7.62], [0.06, 7.94], [-0.2, 8.34], [-0.8, 8.52]];
export const rambutRelief = (a = '#2a1c16', b = '#5a4030') => (): Geo => {
  const d = garisTepi(RAMBUT_TEPI);
  const alur = (x: number, y: number) => sin(26 * (Math.atan2(y - 7.4, x + 0.6) + 0.12 * sin(5 * hypot(x + 0.6, y - 7.4))));
  return [part(lentur((x, y, z) => relief(d(x, y), z, 0, 0.8, 0.4) + 0.012 * alur(x, y), [-1.7, 6.7, -0.95], [1.6, 9.35, 0.95], 0.055), (v) => gradasi(a, b, 0.5 + 0.5 * alur(v.x, v.y)))];
};
export const wajah = (): Geo => [
  // eye, brow, ear, lips
  part(bola(24, 16), '#ffffff', { p: [-1.12, 7.96, 0.585], s: [0.2, 0.21, 0.08], r: [0, -0.12, 0.04] }), part(bola(20, 14), '#5b3820', { p: [-1.17, 7.95, 0.635], s: [0.12, 0.155, 0.045], r: [0, -0.3, 0] }), part(bola(14, 10), '#160f0c', { p: [-1.185, 7.95, 0.668], s: [0.072, 0.1, 0.022] }), part(bola(8, 6), '#ffffff', { p: [-1.15, 8.01, 0.69], s: 0.032 }),
  ...lekuk([[-1.33, 8.04, 0.6], [-1.25, 8.16, 0.64], [-1.1, 8.2, 0.65], [-0.92, 8.1, 0.63]], 0.026, '#3a261c', 16), ...lekuk([[-1.36, 8.38, 0.57], [-1.2, 8.47, 0.62], [-0.94, 8.42, 0.64]], 0.036, '#3a261c', 14),
  part(cincin(0.2, 0.062, 30, PI * 1.6), '#d99b70', { p: [0.55, 7.42, 0.64], r: [0, 0.2, -1.05], s: [0.86, 1.2, 1] }), part(bola(18, 12), '#cf8f66', { p: [0.53, 7.4, 0.6], s: [0.16, 0.22, 0.07] }), part(bola(12, 8), '#d99b70', { p: [0.47, 7.18, 0.64], s: [0.075, 0.085, 0.06] }),
  part(bola(14, 10), '#cf6f62', { p: [-1.5, 6.74, 0.2], s: [0.12, 0.055, 0.3] }), part(bola(14, 10), '#cf6f62', { p: [-1.49, 6.57, 0.2], s: [0.115, 0.06, 0.28] }),
];
/** Tongue, palate and teeth, beside the way of the air. */
export const mulut = (): Geo => {
  const lidah: Jarak = (x, y, z) => lebur(ruas([-1.18, 6.52, -0.05], [-0.7, 6.6, -0.05], 0.13, 0.19)(x, y, z), ruas([-0.7, 6.6, -0.05], [-0.5, 6.36, -0.05], 0.19, 0.12)(x, y, z), 0.14);
  return [
    part(lentur((x, y, z) => smax(lidah(x, y, z), z - 0.14, 0.05), [-1.45, 6.1, -0.35], [-0.25, 6.95, 0.25], 0.04), (v) => gradasi('#e2707a', '#f0929a', bercak(v.x, v.y, v.z, 34))),
    part(lentur((x, y, z) => smax(lebur(ruas([-1.34, 6.88, -0.08], [-0.72, 6.96, -0.08], 0.05, 0.05)(x, y, z), ruas([-0.72, 6.96, -0.08], [-0.46, 6.84, -0.08], 0.05, 0.035)(x, y, z), 0.06), z - 0.2, 0.03), [-1.5, 6.7, -0.28], [-0.3, 7.1, 0.26], 0.03), '#f7e3cf'),
    ...[6.8, 6.52].map((y, i) => part(bola(12, 10), '#ffffff', { p: [-1.33, y, 0.02], s: [0.05, i ? 0.075 : 0.085, 0.16] })),
  ];
};

/* ------------------------------------------------- the way of the air */
interface Ruasan { a: V3; b: V3; r: [number, number]; o: OrganId }
const Z = 0.1;
const POTONG = 0.125;
const s = (o: OrganId, a: P2, b: P2, r0: number, r1: number, z = Z): Ruasan => ({ a: [a[0], a[1], z], b: [b[0], b[1], z], r: [r0, r1], o });
/** Branches: [from, to, radius at the start, radius at the end]; the numbers in `CABANG` are places by name. */
const TITIK: Record<string, P2> = {
  C: [0, 4.36],
  R1: [-0.64, 3.96], R2: [-1.02, 4.12], R3: [-1.5, 3.93], R4: [-0.93, 3.42], R5: [-1.43, 3.3], R6: [-1.06, 2.9], R7: [-1.46, 2.58], R8: [-1.0, 2.48],
  r1: [-0.98, 4.56], r2: [-1.4, 4.42], r3: [-1.86, 4.0], r4: [-1.9, 3.6], r5: [-1.98, 3.2], r6: [-1.76, 2.92], r7: [-1.94, 2.5], r8: [-1.7, 2.2], r9: [-1.24, 2.22], r0: [-0.76, 2.3],
  L1: [0.72, 3.9], L2: [1.06, 4.08], L3: [1.52, 3.88], L4: [1.14, 3.4], L5: [1.58, 3.2], L6: [1.38, 2.86], L7: [1.7, 2.5], L8: [1.34, 2.46],
  l1: [0.98, 4.56], l2: [1.42, 4.4], l3: [1.88, 3.98], l4: [1.92, 3.56], l5: [1.98, 3.12], l6: [1.86, 2.8], l7: [2.0, 2.38], l8: [1.72, 2.16], l9: [1.32, 2.14],
};
const CABANG: Array<[string, string, number, number]> = [
  ['C', 'R1', 0.165, 0.15], ['R1', 'R2', 0.115, 0.1], ['R2', 'R3', 0.092, 0.082], ['R1', 'R4', 0.13, 0.115], ['R4', 'R5', 0.095, 0.082], ['R4', 'R6', 0.105, 0.09], ['R6', 'R7', 0.09, 0.08], ['R6', 'R8', 0.09, 0.08],
  ['C', 'L1', 0.155, 0.14], ['L1', 'L2', 0.11, 0.1], ['L2', 'L3', 0.092, 0.082], ['L1', 'L4', 0.125, 0.11], ['L4', 'L5', 0.095, 0.082], ['L4', 'L6', 0.1, 0.085], ['L6', 'L7', 0.09, 0.08], ['L6', 'L8', 0.085, 0.075],
  ...(['R2 r1', 'R2 r2', 'R3 r3', 'R3 r4', 'R5 r5', 'R5 r6', 'R7 r7', 'R7 r8', 'R8 r9', 'R8 r0', 'L2 l1', 'L2 l2', 'L3 l3', 'L3 l4', 'L5 l5', 'L5 l6', 'L7 l7', 'L7 l8', 'L8 l9'].map((k) => [...k.split(' '), 0.072, 0.05]) as Array<[string, string, number, number]>),
];
const UJUNG = CABANG.filter(([, b]) => /^[rl]/.test(b)).map(([, b]) => b);
const organCabang = (a: string, b: string): OrganId => (/^[rl]/.test(b) || /[35678]$/.test(b) ? 'bronkiolus' : a === 'C' || /[1246]$/.test(b) ? 'bronkus' : 'bronkiolus');
const HULU: P2[] = [[-1.72, 6.98], [-1.42, 7.18], [-0.42, 7.28], [-0.14, 7.0], [-0.13, 6.34], [-0.1, 5.84], [-0.05, 5.2], [0, 4.36]];
const SALURAN: Ruasan[] = [
  s('hidung', HULU[0], HULU[1], 0.1, 0.19), s('hidung', HULU[1], HULU[2], 0.22, 0.2), s('hidung', [-1.12, 7.34], [-0.6, 7.38], 0.16, 0.16),
  s('faring', HULU[2], HULU[3], 0.17, 0.17), s('faring', HULU[3], HULU[4], 0.17, 0.15),
  s('laring', HULU[4], [-0.12, 6.08], 0.15, 0.1), s('laring', [-0.12, 6.08], HULU[5], 0.1, 0.17),
  s('trakea', HULU[5], HULU[6], 0.185, 0.185), s('trakea', HULU[6], HULU[7], 0.185, 0.18),
  ...CABANG.map(([a, b, r0, r1]) => s(organCabang(a, b), TITIK[a], TITIK[b], r0, r1)),
];
const WARNA_ORGAN: Record<Exclude<OrganId, 'paru' | 'diafragma'>, [string, string, string]> = {
  // wall, inside, cut edge
  hidung: ['#f0a08f', '#ee9484', '#ffe3d8'], faring: ['#f0a070', '#ee9a66', '#ffdfc6'], laring: ['#f2cb62', '#e9bb4e', '#fff0c0'],
  trakea: ['#efa595', '#e78f80', '#fff6e4'], bronkus: ['#eeb27a', '#dd9560', '#ffeacb'], bronkiolus: ['#dc8296', '#cf6d84', '#ffe0e4'],
};
/** The way from the nose to the bronchioles as one open channel, then parted into its organs. */
export function saluran(): Record<string, THREE.BufferGeometry> {
  const jr = SALURAN.map((q) => ruas(q.a, q.b, q.r[0], q.r[1]));
  const calon = new Map<number, number[]>();
  const dekat = (x: number, y: number) => {
    const k = Math.round((x + 10) * 14) * 1024 + Math.round((y + 10) * 14);
    let c = calon.get(k);
    if (!c) {
      const [cx, cy] = [Math.round((x + 10) * 14) / 14 - 10, Math.round((y + 10) * 14) / 14 - 10];
      calon.set(k, (c = SALURAN.map((_, i) => i).filter((i) => ruas([...SALURAN[i].a.slice(0, 2), 0] as V3, [...SALURAN[i].b.slice(0, 2), 0] as V3, SALURAN[i].r[0], SALURAN[i].r[1])(cx, cy, 0) < 0.3)));
    }
    return c;
  };
  const rongga: Jarak = (x, y, z) => { let d = 0.3; for (const i of dekat(x, y)) d = lebur(d, jr[i](x, y, z), 0.07); return d; };
  const cincinan = (x: number, y: number) => (abs(x) < 0.4 && y > 4.5 && y < 5.8 ? 0.5 + 0.5 * cos((y * 2 * PI) / 0.162) : 0);
  // conchae: three shelves on the far wall of the nose
  const kerang = [[-1.24, 7.1, -0.62, 7.12], [-1.12, 7.27, -0.6, 7.3], [-0.98, 7.42, -0.66, 7.44]].map(([a, b, c, d]) => ruas([a, b, -0.08], [c, d, -0.08], 0.045, 0.045));
  const f: Jarak = (x, y, z) => {
    const l = rongga(x, y, z);
    if (l > 0.2) return l - 0.07;
    const tebal = (y > 4.4 || abs(x) < 0.5 ? 0.055 : 0.046) + 0.03 * cincinan(x, y) + (y > 5.8 && y < 6.4 && abs(x) < 0.5 ? 0.045 : 0);
    let d = max(smax(l - tebal, -l, 0.015), z - POTONG);
    if (y > 6.95 && x < -0.45) for (const q of kerang) d = min(d, max(q(x, y, z), z - POTONG));
    return d;
  };
  const milik = (v: THREE.Vector3) => { let b = 0; let d = 9; for (const i of dekat(v.x, v.y)) { const q = jr[i](v.x, v.y, v.z); if (q < d) [b, d] = [i, q]; } return SALURAN[b].o as keyof typeof WARNA_ORGAN; };
  const g = lentur(f, [-2.2, 1.95, -0.34], [2.2, 7.8, 0.24], 0.031);
  const w = part(g, (v) => {
    const o = milik(v);
    const [dinding, dalam, tepi] = WARNA_ORGAN[o];
    const di = rongga(v.x, v.y, v.z) < 0.02;
    const muka = lembut(POTONG - 0.055, POTONG - 0.012, v.z);
    if (muka > 0) return gradasi(di ? dalam : dinding, o === 'trakea' && cincinan(v.x, v.y) < 0.4 ? '#f2b7a6' : tepi, muka);
    if (o === 'trakea' && cincinan(v.x, v.y) > 0.45) return di ? '#f6c3b4' : '#fdf4e4';
    return di ? dalam : dinding;
  });
  const [p, n, c] = ['position', 'normal', 'color'].map((k) => w.attributes[k] as THREE.BufferAttribute);
  const isi: Record<string, number[]> = {};
  const m = new THREE.Vector3();
  const t = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) { m.set(0, 0, 0); for (let k = 0; k < 3; k++) m.add(t.fromBufferAttribute(p, i + k)); (isi[milik(m.divideScalar(3))] ??= []).push(i, i + 1, i + 2); }
  return Object.fromEntries(Object.entries(isi).map(([o, idx]) => {
    const h = new THREE.BufferGeometry();
    for (const [k, a] of [['position', p], ['normal', n], ['color', c]] as const) { const out = new Float32Array(idx.length * 3); idx.forEach((q, j) => out.set([a.getX(q), a.getY(q), a.getZ(q)], j * 3)); h.setAttribute(k, new THREE.BufferAttribute(out, 3)); }
    return [o, h];
  }));
}
/** Epiglottis and the thyroid cartilage in front of the voice box. */
export const tulangRawan = (): Geo => [
  part(bola(18, 12), '#f2cf74', { p: [-0.34, 6.36, 0.0], r: [0, 0, 0.75], s: [0.055, 0.2, 0.13] }),
  part(lentur((x, y, z) => smax(smax(ruas([-0.36, 6.16, 0], [-0.31, 5.94, 0], 0.11, 0.07)(x, y, z), z - POTONG, 0.03), -ruas([-0.12, 6.4, Z], [-0.12, 5.7, Z], 0.19, 0.19)(x, y, z), 0.03), [-0.6, 5.7, -0.25], [0, 6.4, 0.25], 0.035), '#f3d68a'),
];
/** Where a particle of air travels: from the air in front of the nose to the end of one bronchiole. */
export const JALUR: THREE.CatmullRomCurve3[] = UJUNG.map((u) => {
  const naik: string[] = [u];
  while (naik[0] !== 'C') naik.unshift(CABANG.find(([, b]) => b === naik[0])![0]);
  return new THREE.CatmullRomCurve3([[-3.5, 6.5] as P2, [-2.6, 6.66] as P2, ...HULU.slice(0, -1), ...naik.map((k) => TITIK[k])].map(([x, y]) => new THREE.Vector3(x, y, 0.13)), false, 'centripetal');
});
/** Share of the path that lies outside the nose. */
export const LUAR = 0.2;

/* ------------------------------------------------- lungs, alveoli, heart */
const KANAN: P2[] = [[-0.98, 4.98], [-1.5, 4.76], [-2.0, 4.12], [-2.28, 3.2], [-2.36, 2.2], [-2.3, 1.5], [-1.9, 1.74], [-1.2, 2.0], [-0.62, 1.92], [-0.42, 2.2], [-0.36, 3.1], [-0.46, 3.7], [-0.44, 4.2], [-0.6, 4.8]];
const KIRI: P2[] = [[0.98, 4.98], [1.5, 4.76], [2.0, 4.12], [2.28, 3.2], [2.36, 2.2], [2.3, 1.5], [1.9, 1.74], [1.3, 1.98], [0.98, 2.02], [1.06, 2.4], [0.94, 2.9], [0.6, 3.3], [0.46, 3.72], [0.44, 4.2], [0.6, 4.8]];
const [dKanan, dKiri] = [garisTepi(KANAN), garisTepi(KIRI)];
const CELAH: Array<[P2, P2]> = [[[-2.5, 3.72], [-0.3, 3.6]], [[-2.5, 3.05], [-0.9, 1.8]], [[2.5, 3.5], [1.0, 1.9]]];
export const paru = (i: 0 | 1) => (): Geo => {
  const d2 = i ? dKiri : dKanan;
  const celah = CELAH.filter(([a]) => a[0] > 0 === !!i);
  const jarakCelah = (x: number, y: number) => min(...celah.map(([a, b]) => ruas([...a, 0], [...b, 0], 0, 0)(x, y, 0)));
  const f: Jarak = (x, y, z) => {
    const d = d2(x, y);
    if (d > 0.3) return d;
    const luar = relief(d, z, 0.1, 0.5, 0.36) + (z > 0.1 ? 0.075 * exp(-((jarakCelah(x, y) / 0.055) ** 2)) : 0);
    return smax(luar, -max(d + 0.24, 0.02 - z), 0.07);
  };
  return [part(lentur(f, [i ? 0.3 : -2.55, 1.3, -0.52], [i ? 2.55 : -0.2, 5.16, 0.74], 0.05), (v) => {
    const d = d2(v.x, v.y);
    if (d < -0.17 && v.z > -0.3) return gradasi('#fde4dc', '#f8c6bd', bercak(v.x, v.y, 0, 23) ** 2 + (d > -0.25 ? 0.3 : 0));
    return gradasi(gradasi('#f6b3ae', '#ee9a99', bercak(v.x, v.y, v.z, 7)), '#d0757b', exp(-((jarakCelah(v.x, v.y) / 0.06) ** 2)) * 0.8);
  })];
};
/** Bunches of alveoli at the end of every bronchiole. */
export const gelembungParu = (): Geo => UJUNG.flatMap((u, k) => {
  const [x, y] = TITIK[u];
  const [px, py] = TITIK[CABANG.find(([, b]) => b === u)![0]];
  const l = hypot(x - px, y - py);
  const [ax, ay] = [(x - px) / l, (y - py) / l];
  return Array.from({ length: 9 }, (_, i) => { const a = i * 2.4 + k; const r = 0.115 * sqrt((i + 0.3) / 9); return part(bola(12, 8), i % 3 ? '#f39a9f' : '#fbbfc1', { p: [x + ax * 0.07 + cos(a) * r, y + ay * 0.07 + sin(a) * r, Z + 0.05 - r * 0.5 + (i % 2) * 0.02], s: 0.062 }); });
});
export const jantung = (): Geo => {
  const b: Array<Jarak> = [ruas([0.16, 3.0, 0.1], [0.62, 2.32, 0.18], 0.42, 0.2), ruas([-0.08, 2.86, 0.05], [0.2, 2.4, 0.1], 0.3, 0.24)];
  const f: Jarak = (x, y, z) => lebur(b[0](x, y, z), b[1](x, y, z), 0.12);
  return [
    part(lentur(f, [-0.6, 1.95, -0.45], [1.1, 3.55, 0.7], 0.055), (v) => gradasi('#e07f78', '#cf6a68', bercak(v.x, v.y, v.z, 6))),
    ...lekuk([[0.1, 3.2, 0.1], [0.1, 3.62, 0.08], [0.32, 3.78, -0.05], [0.5, 3.5, -0.2]], 0.12, '#e58f86', 18), ...lekuk([[-0.22, 3.0, 0.02], [-0.26, 3.6, -0.05]], 0.085, '#9aa8d0', 8),
    ...lekuk([[0.22, 3.02, 0.5], [0.36, 2.7, 0.49], [0.58, 2.42, 0.4]], 0.024, '#f3cb94', 14), ...lekuk([[0.36, 2.7, 0.49], [0.18, 2.5, 0.38]], 0.018, '#f3cb94', 8),
  ];
};

/* ------------------------------------------------- diaphragm, ribs, belly */
export const diafragma = (): Geo => {
  const f: Jarak = (x, y, z) => {
    const m = (abs(y - kubah(x) + 0.05 + 0.16 * z * z) - 0.085) / 1.35;
    return smax(m, relief(max(abs(x) - 2.54, -0.6), z, 0.05, 0.48, 0.1), 0.06);
  };
  return [part(lentur(f, [-2.66, 0.9, -0.52], [2.66, 2.2, 0.62], 0.05), (v) => {
    const serat = 0.5 + 0.5 * sin(v.x * 30 + v.z * 6);
    const urat = 1 - lembut(0.55, 1.1, abs(v.x));
    return gradasi(gradasi('#d95f54', '#ee8f7f', serat), '#f6dcc4', urat * 0.85);
  })];
};
const TINGGI_RUSUK = [4.5, 4.0, 3.5, 3.0, 2.5, 2.0, 1.55];
const lebarRusuk = (y: number) => 2.52 * sqrt(max(0.1, 1 - ((y - 2.35) / 3.05) ** 2)) + 0.05;
/** One rib from the back wall around the side to its cut end in front. */
const lengkungRusuk = (y: number, k: number): V3[] => { const w = lebarRusuk(y); return [[k * (w - 0.9), y + 0.3, -0.36], [k * (w - 0.24), y + 0.2, -0.2], [k * w, y, 0.2], [k * (w - 0.1), y - 0.13, 0.6], [k * (w - 0.4), y - 0.24, 0.78]]; };
export const rusuk = (): Geo => TINGGI_RUSUK.flatMap((y) => [-1, 1].flatMap((k) => pipa(lengkungRusuk(y, k), () => 0.085, (t) => (t > 0.985 ? '#e9c9a0' : gradasi('#f6ead2', '#fffaf0', t)), 26, 12)));
/** Muscle between the ribs: a striped cloth from one rib to the next. */
export const ototRusuk = (): Geo => TINGGI_RUSUK.slice(0, -1).flatMap((y, i) => [-1, 1].map((k) => {
  const [a, b] = [y, TINGGI_RUSUK[i + 1]].map((q) => new THREE.CatmullRomCurve3(lengkungRusuk(q, k).map((p) => new THREE.Vector3(...p))));
  const [n, m] = [26, 5];
  const pos: number[] = [];
  const idx: number[] = [];
  for (let u = 0; u <= n; u++) { const t = 0.16 + (u / n) * 0.8; const [p, q] = [a.getPoint(t), b.getPoint(t)]; for (let v = 0; v <= m; v++) { const o = p.clone().lerp(q, v / m); const kembung = 0.07 * sin((v / m) * PI); pos.push(o.x + k * kembung * (t < 0.7 ? 1 : 0.4), o.y, o.z + (t > 0.55 ? kembung : 0)); } }
  for (let u = 0; u < n; u++) for (let v = 0; v < m; v++) { const o = u * (m + 1) + v; idx.push(...(k > 0 ? [o, o + 1, o + m + 1, o + 1, o + m + 2, o + m + 1] : [o, o + m + 1, o + 1, o + 1, o + m + 1, o + m + 2])); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return part(g, (v) => (sin(v.y * 34 + v.z * 26) > 0.1 ? '#e0716a' : '#cb5650'));
}));
export const isiPerut = (): Geo => {
  const hati: Jarak = (x, y, z) => smax(lebur(ruas([-1.75, 1.0, 0], [-0.4, 1.34, 0], 0.36, 0.26)(x, y, z), ruas([-0.4, 1.34, 0], [0.42, 1.4, 0], 0.24, 0.1)(x, y, z), 0.2), y - kubah(x) + 0.2, 0.08);
  const lambung: Jarak = (x, y, z) => smax(lebur(ruas([1.5, 1.24, -0.02], [1.2, 0.86, -0.02], 0.33, 0.26)(x, y, z), ruas([1.2, 0.86, -0.02], [0.3, 0.86, -0.02], 0.24, 0.12)(x, y, z), 0.16), y - kubah(x) + 0.2, 0.08);
  return [
    part(lentur(hati, [-2.3, 0.5, -0.45], [0.7, 1.9, 0.45], 0.06), (v) => gradasi('#c98472', '#b9705f', bercak(v.x, v.y, v.z, 5))),
    part(lentur(lambung, [-0.1, 0.4, -0.45], [2.0, 1.8, 0.45], 0.06), (v) => gradasi('#f5c3ae', '#eeb09a', bercak(v.x, v.y, v.z, 5))),
    ...lekuk([[-1.9, 0.52, 0], [-1.2, 0.62, 0.08], [-0.6, 0.5, 0], [0, 0.6, 0.08], [0.6, 0.5, 0], [1.2, 0.56, 0.08], [1.9, 0.5, 0]], 0.13, '#f8d6bd', 60),
  ];
};
export const gabung = (gs: Geo) => mergeGeometries(gs)!;

/* ------------------------------------------------- the closed body of a patient */
/** Front skin and clothes over the open chest: thicker where the ribs are. */
const tebalTutup = (y: number) => 0.67 + 0.3 * (1 - lembut(4.7, 5.6, y));
const leherBaju = (x: number) => 5.62 - 0.34 * exp(-((x / 0.62) ** 2));
const kulitTutup: Jarak = (x, y, z) => { const d = dTubuh(x, y); return d > 0.3 ? d : relief(d - 0.012, z, 0, tebalTutup(y), 0.5); };
export const tutupKulit = (): Geo => [part(lentur((x, y, z) => smax(kulitTutup(x, y, z), 5.0 - y, 0.04), [-3.6, 4.9, -0.8], [3.6, 9.2, 1.1], 0.07), '#ffffff')];
export const tutupBaju = (): Geo => {
  const f: Jarak = (x, y, z) => { const d = dTubuh(x, y); return d > 0.3 ? d : smax(relief(d - 0.075, z, 0, tebalTutup(y) + 0.06, 0.52), y - leherBaju(x), 0.05); };
  return [part(lentur(f, [-3.7, -0.2, -0.86], [3.7, 5.9, 1.12], 0.075), (v) => (v.y > leherBaju(v.x) - 0.16 ? '#ffffff' : v.y < 0.12 ? '#dedede' : gradasi('#efefef', '#d9d9d9', bercak(v.x, v.y, 0, 2.2) * lembut(0.2, -0.6, dTubuh(v.x, v.y)))))];
};
/** Hair that hangs to the shoulder, and a head scarf. */
const PANJANG: P2[] = [[-1.52, 8.5], [-1.2, 8.92], [-0.4, 9.24], [0.6, 9.12], [1.36, 8.5], [1.56, 7.7], [1.6, 6.8], [1.62, 5.9], [1.3, 5.5], [0.86, 5.6], [0.72, 6.2], [0.7, 6.9], [0.78, 7.6], [0.36, 8.02], [0.1, 7.96], [-0.2, 8.34], [-0.8, 8.52]];
const HIJAB: P2[] = [[-1.5, 8.5], [-1.2, 8.98], [-0.4, 9.3], [0.6, 9.18], [1.4, 8.55], [1.62, 7.7], [1.56, 6.8], [1.8, 5.9], [2.5, 5.0], [1.6, 4.3], [0, 4.05], [-1.4, 4.4], [-1.7, 5.2], [-1.05, 5.9], [-0.95, 6.32], [-0.6, 6.7], [-0.32, 7.3], [-0.42, 7.96], [-0.86, 8.4]];
export const rambutPanjang = (): Geo => { const d = garisTepi(PANJANG); const alur = (x: number, y: number) => sin(24 * (x * 0.9 + 0.16 * sin(y * 2.2) + (y > 7.6 ? (y - 7.6) * 0.5 : 0))); return [part(lentur((x, y, z) => relief(d(x, y), z, 0, 0.86, 0.4) + 0.012 * alur(x, y), [-1.7, 5.3, -1.02], [1.9, 9.45, 1.02], 0.06), (v) => gradasi('#2a1c16', '#5a4030', 0.5 + 0.5 * alur(v.x, v.y)))]; };
export const hijab = (): Geo => { const d = garisTepi(HIJAB); const lipat = (x: number, y: number) => sin(5.2 * hypot(x + 0.5, y - 7.6) + 1.3 * x); return [part(lentur((x, y, z) => { const q = d(x, y); return q > 0.3 ? q : relief(q, z, 0, 0.84 + 0.32 * (1 - lembut(4.9, 6.0, y)), 0.42) + 0.03 * lipat(x, y) * (1 - lembut(7, 8, y)); }, [-1.9, 3.9, -1.0], [2.7, 9.5, 1.34], 0.07), (v) => gradasi('#ffffff', '#d8d8d8', 0.5 + 0.5 * lipat(v.x, v.y)))]; };
export const kacamataSamping = (): Geo => [part(cincin(0.3, 0.035, 34), '#3a3f4a', { p: [-1.13, 7.95, 0.74] }), ...lekuk([[-0.83, 8.0, 0.74], [-0.2, 7.98, 0.75], [0.42, 7.86, 0.72]], 0.032, '#3a3f4a', 12)];
export const kumisSamping = (w: string) => (): Geo => [...lekuk([[-1.66, 6.86, 0.24], [-1.48, 6.9, 0.44], [-1.22, 6.82, 0.62], [-1.05, 6.66, 0.67]], 0.06, w, 14)];
