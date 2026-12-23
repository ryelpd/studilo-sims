import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BendaId } from '../../math/indra';
import { Diam } from './alat';
import { lebur, lentur, ruas } from './lentur';
import { DOF, HALUS, LOGAM, batang, bola, cincin, gradasi, kotak, lekuk, papan, part, pindah, pipa, putar, silinder, type Geo, type V3 } from './model';

/* The ten things of the experiment table: about 1.6 wide and 1.7 high at most, standing on y = 0. */

const acak = (i: number, k = 1) => { const x = Math.sin(i * 51.3 * k + k * 17.9) * 43758.5453; return x - Math.floor(x); };
const ES = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.07, transparent: true, opacity: 0.62, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.9, depthWrite: true });
const KUNING = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.62, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 1.25 });
const KAPAS = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 1, sheen: 1, sheenRoughness: 0.9, sheenColor: new THREE.Color('#ffffff'), envMapIntensity: 0.9 });
const PELANGI = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, clearcoat: 0.2, envMapIntensity: 0.6, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.05 });

/* ice */
const letakEs: Array<[V3, V3]> = [[[-0.43, 0.41, 0.12], [0, 0.35, 0]], [[0.46, 0.41, 0.2], [0, -0.28, 0]], [[0.03, 1.15, 0.08], [0.06, 0.75, 0.07]]];
const es = (): Geo => letakEs.map(([p, r]) => part(kotak(0.8, 0.8, 0.8, 0.13), (v) => gradasi('#a9dcf6', '#f2fbff', v.y + 0.55), { p, r }));
const esIsi = (): Geo => letakEs.flatMap(([p], k) => Array.from({ length: 9 }, (_, i) => part(bola(8, 6), '#ffffff', { p: [p[0] + (acak(i + k * 9) - 0.5) * 0.4, p[1] + (acak(i, 2 + k) - 0.5) * 0.44, p[2] + (acak(i, 5 + k) - 0.5) * 0.4], s: 0.018 + acak(i, 7) * 0.026 })));
const lelehan = (): Geo => [part(silinder(1, 1, 0.03, 40), '#bfe6f8', { p: [0, 0.015, 0.12], s: [1.02, 1, 0.68] }), part(silinder(0.2, 0.2, 0.03, 24), '#bfe6f8', { p: [1.0, 0.015, 0.45] })];
/* cotton */
const kapas = (): Geo => {
  const b = Array.from({ length: 30 }, (_, i) => { const t = (i + 0.5) / 30; const y = 1 - 2 * t; const r = Math.sqrt(1 - y * y); const a = i * 2.39996; const q: V3 = [Math.cos(a) * r * 0.62, 0.66 + y * 0.4, Math.sin(a) * r * 0.5]; const s = 0.21 + acak(i) * 0.1; return ruas(q, q, s, s); });
  const f = (x: number, y: number, z: number) => { let d = Math.hypot(x / 1.2, y - 0.66, z) - 0.45; for (const q of b) d = lebur(d, q(x, y, z), 0.07); return d + 0.012 * Math.sin(x * 23) * Math.sin(y * 21 + 1) * Math.sin(z * 25); };
  const g = lentur(f, [-1.15, -0.05, -1.0], [1.15, 1.5, 1.0], 0.05);
  return [part(g, (v) => gradasi('#e2e6ee', '#ffffff', v.y * 0.7 + 0.25))];
};
/* stone: hard facets with a grainy skin */
const batuGeo = (): Geo => {
  const g = new THREE.IcosahedronGeometry(1, 40);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  const bidang = Array.from({ length: 16 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 16; const r = Math.sqrt(1 - y * y); const a = i * 2.39996; return { n: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), d: 0.74 + acak(i, 3) * 0.2 }; });
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let l = 1.0;
    for (const { n, d } of bidang) { const c = v.dot(n); if (c > 0.05) l = Math.min(l, d / c); }
    l += 0.016 * Math.sin(v.x * 41 + 2 * Math.sin(v.z * 17)) * Math.sin(v.y * 37 + 1) + 0.012 * Math.sin(v.z * 53 + v.x * 19) * Math.sin(v.y * 29) + 0.02 * Math.sin(v.x * 13 + v.y * 17);
    for (let k = 0; k < 22; k++) { const y = 1 - (2 * (k + 0.5)) / 22; const r = Math.sqrt(1 - y * y); const a = k * 2.39996 + 1; const c = v.x * Math.cos(a) * r + v.y * y + v.z * Math.sin(a) * r; l -= 0.035 * Math.exp((c - 1) * (260 + 200 * acak(k))); }
    p.setXYZ(i, v.x * l * 1.0, Math.max(-0.66, v.y * l * 0.78), v.z * l * 0.82);
  }
  const h = mergeVertices(g.deleteAttribute('normal').deleteAttribute('uv'), 1e-4);
  h.computeVertexNormals();
  return [part(h, (q) => { const k = Math.sin(q.x * 47 + 3 * Math.sin(q.y * 19)) * Math.sin(q.y * 43 + 2 * Math.sin(q.z * 23)) * Math.sin(q.z * 41 + 2); return k > 0.42 ? '#c3c4c6' : k < -0.42 ? '#5a5d63' : gradasi('#74777d', '#a3a6ab', q.y * 0.6 + 0.5 + k * 0.3); }, { p: [0, 0.66, 0] })];
};
/* hand bell */
const lonceng = (): Geo => [
  part(putar([[0.0, 0.98], [0.24, 0.97], [0.36, 0.86], [0.42, 0.6], [0.5, 0.34], [0.7, 0.12], [0.75, 0.05], [0.73, 0.02], [0.66, 0.07], [0.46, 0.34], [0.36, 0.6], [0.26, 0.86], [0, 0.9]], 64), (v) => (v.y < 0.14 ? '#e8b93e' : Math.abs(v.y - 0.44) < 0.025 || Math.abs(v.y - 0.76) < 0.02 ? '#b98722' : '#f3c951')),
  part(silinder(0.12, 0.16, 0.12, 28), '#d9a52e', { p: [0, 1.03, 0] }),
];
const gagang = (): Geo => [part(putar([[0, 1.06], [0.1, 1.07], [0.13, 1.16], [0.1, 1.28], [0.15, 1.46], [0.16, 1.6], [0.1, 1.72], [0, 1.75]], 30), (v) => (Math.sin(v.y * 40) > 0.94 ? '#7a3d1f' : '#a4552b'))];
export const anakLonceng = (): Geo => [...batang([0, 0, 0], [0, -0.72, 0], 0.03, '#8a8f98'), part(bola(18, 12), '#9aa0aa', { p: [0, -0.76, 0], s: 0.1 })];
/* small guitar, standing in a cradle */
const badanGitar: Array<[number, number]> = [[0, -0.62], [0.34, -0.56], [0.53, -0.3], [0.46, -0.02], [0.3, 0.16], [0.36, 0.38], [0.26, 0.56], [0, 0.6], [-0.26, 0.56], [-0.36, 0.38], [-0.3, 0.16], [-0.46, -0.02], [-0.53, -0.3], [-0.34, -0.56]];
const gitar = (): Geo => pindah([
  papan(badanGitar, 0.24, 0.05, (v) => (Math.abs(v.z) > 0.1 ? gradasi('#e8a45a', '#f3c07c', v.y * 0.7 + 0.5) : '#8a4a22'), { p: [0, 0.68, 0] }),
  part(silinder(0.185, 0.185, 0.03, 40), '#5a2f16', { p: [0, 0.8, 0.115], r: [Math.PI / 2, 0, 0] }), part(cincin(0.195, 0.02, 44), '#fff1d6', { p: [0, 0.8, 0.128] }), part(cincin(0.225, 0.009, 44), '#c4452f', { p: [0, 0.8, 0.128] }),
  part(kotak(0.46, 0.07, 0.06, 0.02), '#6b3518', { p: [0, 0.38, 0.14] }), part(kotak(0.4, 0.02, 0.03, 0.008), '#fffaf0', { p: [0, 0.4, 0.17] }),
  part(kotak(0.16, 0.92, 0.08, 0.025), '#7a4120', { p: [0, 1.52, 0.09] }), ...Array.from({ length: 7 }, (_, i) => part(kotak(0.162, 0.012, 0.012, 0.004), '#e8e3d6', { p: [0, 1.06 + i * (0.135 - i * 0.004), 0.133] })),
  papan([[-0.09, 0], [0.09, 0], [0.14, 0.28], [0.06, 0.34], [-0.06, 0.34], [-0.14, 0.28]], 0.07, 0.02, '#a4552b', { p: [0, 1.96, 0.08], r: [-0.1, 0, 0] }),
  ...[-1, 1].flatMap((s) => [0, 1].map((i) => part(bola(12, 8), '#f3efe3', { p: [s * 0.18, 2.05 + i * 0.14, 0.06], s: [0.055, 0.035, 0.03] }))),
], { s: 0.86, r: [-0.14, 0, 0], p: [0, 0.07, 0.1] }).concat([part(kotak(0.86, 0.1, 0.5, 0.04), '#a86f3d', { p: [0, 0.05, 0.06] }), part(kotak(0.86, 0.12, 0.07, 0.03), '#8a5629', { p: [0, 0.14, 0.3] })]);
/** One string; it trembles while the guitar sounds. */
const senar = (i: number) => (): Geo => pindah(batang([(i - 1.5) * 0.036, 0.4, 0.172], [(i - 1.5) * 0.034, 2.0, 0.125], 0.0055, i < 2 ? '#e6c37a' : '#f4f4f2'), { s: 0.86, r: [-0.14, 0, 0], p: [0, 0.07, 0.1] });
/* jasmine */
const kelopakM = (p: V3, r: V3, s: number, kuncup = false): Geo => pindah(kuncup
  ? [part(bola(16, 12), (v) => gradasi('#e3efc9', '#ffffff', v.y + 0.6), { p: [0, 0.12, 0], s: [0.075, 0.15, 0.075] }), part(bola(10, 8), '#6cb84c', { s: [0.05, 0.05, 0.05] })]
  : [...[0, 1].flatMap((l) => Array.from({ length: 6 - l }, (_, i) => { const a = (i / (6 - l)) * Math.PI * 2 + l * 0.5; const R = 0.2 - l * 0.07; return part(bola(18, 10), (v) => gradasi('#f1f4e4', '#ffffff', Math.hypot(v.x, v.z)), { p: [Math.cos(a) * R, 0.03 + l * 0.055, Math.sin(a) * R], r: [0, -a, 0.28 + l * 0.35], s: [0.17 - l * 0.03, 0.022, 0.095 - l * 0.015] }); })), part(bola(12, 8), '#f7e08a', { p: [0, 0.1, 0], s: [0.045, 0.04, 0.045] })], { p, r, s });
const daunM = (p: V3, r: V3, s: number): Geo => pindah([papan([[0, 0], [0.16, 0.16], [0.17, 0.38], [0, 0.68], [-0.17, 0.38], [-0.16, 0.16]], 0.035, 0.012, (v) => (Math.abs(v.x) < 0.014 ? '#a5d67a' : v.x > 0 ? '#4d9e3e' : '#5cb049'))], { p, r, s });
const melati = (): Geo => [
  part(putar([[0, 0], [0.26, 0], [0.34, 0.08], [0.38, 0.3], [0.27, 0.5], [0.24, 0.58], [0.29, 0.64], [0.25, 0.64], [0.2, 0.56], [0, 0.52]], 44), (v) => (v.y > 0.24 && v.y < 0.34 ? '#ffffff' : '#5aa7c9')),
  ...lekuk([[0, 0.5, 0], [-0.08, 0.9, 0.05], [-0.3, 1.2, 0.12]], 0.026, '#4f8f3a'), ...lekuk([[0.02, 0.5, 0], [0.1, 0.95, 0], [0.12, 1.4, 0.02]], 0.028, '#4f8f3a'), ...lekuk([[0.03, 0.5, 0], [0.24, 0.8, 0.08], [0.46, 1.0, 0.16]], 0.026, '#4f8f3a'), ...lekuk([[0, 0.8, 0.04], [-0.02, 1.0, 0.2], [-0.02, 1.08, 0.34]], 0.02, '#4f8f3a'),
  ...daunM([-0.08, 0.72, 0.05], [0.5, 0, 1.15], 0.72), ...daunM([0.12, 0.8, 0.0], [0.4, 0, -1.2], 0.7), ...daunM([0.1, 1.08, 0], [0.35, 0, 0.95], 0.6), ...daunM([-0.2, 1.08, 0.08], [0.6, 0, 0.55], 0.52), ...daunM([0.3, 0.9, 0.1], [0.5, 0, -0.6], 0.55), ...daunM([0.02, 0.6, 0.1], [1.0, 0, 0.1], 0.55),
  ...kelopakM([-0.32, 1.22, 0.14], [0.95, 0, 0.3], 1.25), ...kelopakM([0.12, 1.42, 0.04], [0.8, 0, -0.1], 1.4), ...kelopakM([0.49, 1.02, 0.18], [1.0, 0, -0.35], 1.2), ...kelopakM([-0.02, 1.08, 0.36], [1.25, 0, 0], 1.15), ...kelopakM([-0.12, 1.42, 0.0], [0.1, 0, 0.35], 1, true), ...kelopakM([0.42, 1.3, 0.02], [0, 0, -0.5], 0.95, true), ...lekuk([[0.12, 1.15, 0], [0.28, 1.24, 0], [0.42, 1.3, 0.02]], 0.017, '#4f8f3a', 10), ...lekuk([[0.1, 1.2, 0], [-0.02, 1.32, 0], [-0.12, 1.42, 0]], 0.016, '#4f8f3a', 10),
];
/* orange, whole and cut */
const jeruk = (): Geo => [
  (() => { const g = new THREE.SphereGeometry(1, 90, 64); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]; const k = 1 + 0.007 * Math.sin(x * 44) * Math.sin(y * 47) * Math.sin(z * 41) - 0.06 * Math.exp(-((1 - y) * 22)); p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return part(g, (v) => (Math.sin(v.x * 44) * Math.sin(v.y * 47) * Math.sin(v.z * 41) < -0.5 ? '#ea7f12' : gradasi('#ee8a1a', '#ffa733', v.y * 0.5 + 0.5)), { p: [-0.34, 0.6, -0.14], s: [0.63, 0.59, 0.63] }); })(),
  part(silinder(0.04, 0.055, 0.05, 10), '#5b8c36', { p: [-0.34, 1.16, -0.14] }), ...daunM([-0.32, 1.16, -0.14], [-1.0, -0.7, 0], 0.72),
  ...pindah([
    part(new THREE.SphereGeometry(0.56, 56, 22, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), '#f7971f', { s: [1, 0.92, 1] }), part(silinder(0.556, 0.556, 0.03, 60), '#fff0d2'), part(silinder(0.5, 0.5, 0.034, 60), '#ffd9a0'),
    ...Array.from({ length: 10 }, (_, i) => papan([[0.07, 0], [0.3, 0.105], [0.45, 0.115], [0.485, 0], [0.45, -0.115], [0.3, -0.105]], 0.06, 0.02, (v) => gradasi('#ff9d24', '#ffbe55', v.x * 1.6 + (acak(Math.round(v.y * 50)) - 0.5) * 0.3), { r: [-Math.PI / 2, 0, (i / 10) * Math.PI * 2], p: [0, 0.016, 0] })),
    ...[0.6, 2.3, 4.1].map((a) => part(bola(10, 8), '#fdf3d8', { p: [Math.cos(a) * 0.15, 0.045, Math.sin(a) * 0.15], r: [0, -a, 0], s: [0.05, 0.02, 0.026] })),
  ], { p: [0.52, 0.49, 0.36], r: [0.85, 0, -0.22] }),
];
/* cupcake-sized birthday cake with a cherry */
const kue = (): Geo => [
  part(putar([[0, 0], [0.5, 0], [0.2, 0.07], [0.17, 0.16], [0.82, 0.22], [0.98, 0.25], [0.98, 0.29], [0, 0.29]], 56), '#ffffff'),
  part(putar([[0, 0], [0.74, 0], [0.78, 0.04], [0.78, 0.5], [0.72, 0.58], [0, 0.6]], 64), (v) => (v.y < 0.2 ? '#f0bd78' : v.y < 0.28 ? '#fff6e2' : v.y < 0.38 ? '#f0bd78' : '#f491b2'), { p: [0, 0.3, 0] }),
  ...Array.from({ length: 15 }, (_, i) => { const a = (i / 15) * Math.PI * 2; return part(bola(16, 12), '#f491b2', { p: [Math.cos(a) * 0.74, 0.7 - (i % 3) * 0.05, Math.sin(a) * 0.74], s: [0.11, 0.16 + (i % 3) * 0.05, 0.085] }); }),
  ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2; return pindah(Array.from({ length: 4 }, (_, k) => part(new THREE.TorusGeometry(0.085 - k * 0.022, 0.04, 10, 22), '#fffaf0', { p: [0, k * 0.045, 0], r: [Math.PI / 2, 0, 0] })), { p: [Math.cos(a) * 0.57, 0.93, Math.sin(a) * 0.57] }); }).flat(),
  ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2; return part(bola(16, 12), '#d8263c', { p: [Math.cos(a) * 0.57, 1.12, Math.sin(a) * 0.57], s: 0.075 }); }),
  ...Array.from({ length: 24 }, (_, i) => { const [a, r] = [i * 2.4, 0.08 + 0.32 * Math.sqrt(i / 24)]; return part(new THREE.CapsuleGeometry(0.015, 0.05, 3, 8), ['#ffd23f', '#58b7c9', '#ffffff', '#6bbf59'][i % 4], { p: [Math.cos(a) * r, 0.915, Math.sin(a) * r], r: [Math.PI / 2, 0, acak(i) * 6] }); }),
];
/* rainbow between two clouds */
const WARNA7 = ['#e8413a', '#f58a2c', '#ffd23a', '#55b84f', '#3f9fe0', '#4059b8', '#8a4fc0'];
const pelangi = (): Geo => WARNA7.map((w, i) => part(new THREE.TorusGeometry(1.0 - i * 0.082, 0.045, 14, 70, Math.PI), w, { p: [0, 0.34, 0], s: [1, 1.18, 1.7] }));
const awanDua = (): Geo => [-1, 1].flatMap((s) => [[0, 0.27, 0.3], [0.28, 0.22, 0.23], [-0.27, 0.21, 0.22], [0.1, 0.43, 0.22], [-0.12, 0.4, 0.2]].map(([x, y, r]) => part(bola(26, 18), (v) => gradasi('#d5e6f4', '#ffffff', v.y * 0.7 + 0.7), { p: [s * 0.74 + x * 0.9, y, 0.04], s: [r, r * 0.92, r * 0.86] })));
/* tea */
const cangkir = (): Geo => [
  part(putar([[0, 0.02], [0.42, 0.02], [0.8, 0.11], [0.94, 0.17], [0.93, 0.21], [0.76, 0.16], [0.4, 0.09], [0, 0.09]], 60), (v) => (Math.hypot(v.x, v.z) > 0.84 ? '#d8574a' : '#ffffff')),
  part(putar([[0, 0.1], [0.27, 0.1], [0.3, 0.15], [0.46, 0.34], [0.56, 0.62], [0.6, 0.9], [0.575, 0.92], [0.55, 0.88], [0.5, 0.62], [0, 0.5]], 60), (v) => (v.y > 0.83 ? '#d8574a' : '#ffffff')),
  // painted flowers around the cup
  ...Array.from({ length: 7 }, (_, i) => { const a = 0.45 + (i / 7) * Math.PI * 2; return pindah([...Array.from({ length: 5 }, (_, k) => part(bola(10, 6), '#ef7f8f', { p: [Math.cos(k * 1.257) * 0.05, Math.sin(k * 1.257) * 0.05, 0], s: [0.036, 0.036, 0.012] })), part(bola(8, 6), '#ffd23f', { s: [0.028, 0.028, 0.018] })], { p: [Math.sin(a) * 0.535, 0.56, Math.cos(a) * 0.535], r: [0.16, a, 0] }); }).flat(),
  ...lekuk([[0.55, 0.78, 0], [0.8, 0.82, 0], [0.9, 0.62, 0], [0.76, 0.4, 0], [0.46, 0.36, 0]], 0.055, '#ffffff', 34),
  part(silinder(0.555, 0.54, 0.02, 48), (v) => gradasi('#a5541d', '#c9742c', Math.hypot(v.x, v.z)), { p: [0, 0.79, 0] }),
  ...lekuk([[-0.62, 0.22, 0.34], [-0.2, 0.19, 0.66], [0.2, 0.2, 0.74]], 0.024, '#d7dbe0', 14), part(bola(16, 10), '#d7dbe0', { p: [-0.7, 0.23, 0.27], r: [0, 0.7, 0.1], s: [0.15, 0.03, 0.09] }),
];

type Lapis = [n: string, b: () => Geo, m: THREE.Material, bayang?: boolean];
export const LAPIS: Record<BendaId, Lapis[]> = {
  es: [['es-leleh', lelehan, ES, false], ['es-isi', esIsi, HALUS, false], ['es', es, ES]],
  kapas: [['kapas', kapas, KAPAS]],
  batu: [['batu', batuGeo, DOF]],
  lonceng: [['lonceng', lonceng, KUNING], ['lonceng-gagang', gagang, HALUS]],
  gitar: [['gitar', gitar, HALUS]],
  melati: [['melati', melati, DOF]],
  jeruk: [['jeruk', jeruk, HALUS]],
  kue: [['kue', kue, HALUS]],
  pelangi: [['pelangi', pelangi, PELANGI], ['pelangi-awan', awanDua, DOF]],
  teh: [['teh', cangkir, HALUS]],
};
/** Steam that curls up and fades; `k` = how much. */
export const Uap: React.FC<{ at: V3; s?: number; n?: number; k?: () => number }> = ({ at, s = 1, n = 3, k = () => 1 }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  const m = useRef(Array.from({ length: n }, () => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })));
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05);
    g.current!.children.forEach((c, i) => {
      const u = (t.current / 2.8 + i / n) % 1;
      c.position.set((i - (n - 1) / 2) * 0.24 + 0.05 * Math.sin(t.current * 1.3 + i), u * 0.95, 0);
      c.scale.set(0.8 + u * 0.7, 0.7 + u * 0.5, 0.8);
      c.rotation.y = t.current * 0.5 + i;
      m.current[i].opacity = 0.55 * k() * Math.sin(u * Math.PI) ** 1.3;
    });
  });
  return <group ref={g} position={at} scale={s}>{m.current.map((q, i) => <Diam key={i} n="uap" b={() => pipa(Array.from({ length: 12 }, (_, j): V3 => [0.09 * Math.sin(j * 0.62), j * 0.06, 0.05 * Math.cos(j * 0.8)]), (u) => 0.05 * Math.sin(Math.PI * Math.min(0.97, Math.max(0.04, u))) + 0.006, () => '#ffffff', 26, 10)} m={q} bayang={false} />)}</group>;
};
/** A thing with everything that moves in it. `getar` 0…1: it is ringing or being played. */
export const Barang: React.FC<{ id: BendaId; getar?: () => number }> = ({ id, getar = () => 0 }) => {
  const g = useRef<THREE.Group>(null);
  const a = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    const k = getar();
    t.current += Math.min(dt, 0.05);
    if (id === 'lonceng') { const w = 0.34 * k * Math.sin(t.current * 15); g.current!.rotation.z = w; if (a.current) a.current.rotation.z = -w * 1.5; }
    if (id === 'gitar') a.current?.children.forEach((c, i) => (c.position.x = 0.02 * k * Math.sin(t.current * 90 + i * 2)));
  });
  return (
    // the bell swings from its handle
    <group ref={g} position={id === 'lonceng' ? [0, 1.75, 0] : undefined}>
      <group position={id === 'lonceng' ? [0, -1.75, 0] : undefined}>
        {LAPIS[id].map(([n, b, m, bayang]) => <Diam key={n} n={`bd-${n}`} b={b} m={m} bayang={bayang} />)}
        {id === 'lonceng' && <group ref={a} position={[0, 0.92, 0]}><Diam n="bd-anak" b={anakLonceng} m={LOGAM} /></group>}
        {id === 'gitar' && <group ref={a}>{[0, 1, 2, 3].map((i) => <Diam key={i} n={`bd-senar-${i}`} b={senar(i)} m={LOGAM} bayang={false} />)}</group>}
        {id === 'teh' && <Uap at={[0, 0.85, 0]} />}
      </group>
    </group>
  );
};
