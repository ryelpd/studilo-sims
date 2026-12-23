import * as THREE from 'three';
import { batang, bola, cincin, gradasi, kotak, lekuk, papan, part, pindah, pipa, putar, silinder, type Geo } from './model';
import { bintang as sudut } from './efek';
import type { StikerId } from '../../math/keluarga';

/* Things: the four badges of module 1 and the hobby stickers of module 2. */

export const alas = (r: number, warna = '#c08a53'): Geo => [part(putar([[0, 0], [r * 0.95, 0], [r, 0.05], [r * 0.985, 0.13], [r * 0.92, 0.17], [0, 0.17]], 56), warna), part(silinder(r * 0.88, r * 0.88, 0.02, 56), '#fbf6ea', { p: [0, 0.18, 0] })];
/* ------------------------------------------------- badges */
/** School report book on a little easel; the name is printed on the page. */
export const rapor = (): Geo => [
  ...pindah([part(kotak(2.3, 1.66, 0.14, 0.05), '#c8413c'), part(kotak(2.14, 1.5, 0.06, 0.02), '#fffdf6', { p: [0.03, 0, 0.06] }), ...[-0.62, -0.31, 0, 0.31, 0.62].map((y) => part(cincin(0.07, 0.02, 18), '#c5ccd1', { p: [-1.12, y, 0.02], r: [Math.PI / 2, 0, 0] }))], { p: [0, 1.06, 0], r: [-0.16, 0, 0] }),
  part(kotak(2.0, 0.1, 0.42, 0.04), '#a86f3d', { p: [0, 0.2, 0.16] }), part(kotak(2.0, 0.12, 0.08, 0.03), '#8a5629', { p: [0, 0.28, 0.36] }),
  ...[-0.7, 0.7].flatMap((x) => batang([x, 0.18, -0.6], [x, 1.35, -0.2], 0.045, '#8a5629')),
];
export const gelembung = (): Geo => {
  const s = new THREE.Shape();
  const [a, b, r] = [1.2, 0.72, 0.46];
  s.moveTo(-a + r, -b); s.lineTo(-0.5, -b); s.lineTo(-0.78, -b - 0.5); s.lineTo(-0.02, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0, false); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2, false); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI, false); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5, false);
  const g = (d: number, t: number) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: t, bevelThickness: 0.05, bevelSegments: 4, curveSegments: 16 });
  return [part(g(0.14, 0.07), '#4a90e2', { p: [0, 1.66, -0.12] }), part(g(0.1, 0.0), '#ffffff', { p: [0, 1.66, 0.02] }), ...batang([0.55, 0.16, -0.1], [0.5, 1.1, -0.05], 0.05, '#a86f3d')];
};
export const kue = (): Geo => [
  part(putar([[0, 0], [0.5, 0], [0.16, 0.1], [0.14, 0.24], [0.9, 0.3], [1.12, 0.33], [1.13, 0.38], [0, 0.38]], 48), '#ffffff', { p: [0, 0.16, 0] }),
  part(putar([[0, 0], [0.9, 0], [0.94, 0.05], [0.94, 0.5], [0.88, 0.58], [0, 0.6]], 56), (v) => (v.y < 0.2 ? '#f6c98a' : v.y < 0.28 ? '#fff4dc' : '#f39bb8'), { p: [0, 0.53, 0] }),
  ...Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return part(bola(12, 10), '#f39bb8', { p: [Math.cos(a) * 0.9, 0.86 - (i % 3) * 0.05, Math.sin(a) * 0.9], s: [0.12, 0.17 + (i % 3) * 0.04, 0.1] }); }),
  ...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return part(bola(14, 10), i % 2 ? '#ffffff' : '#fff1c9', { p: [Math.cos(a) * 0.79, 1.15, Math.sin(a) * 0.79], s: [0.1, 0.09, 0.1] }); }),
  ...Array.from({ length: 18 }, (_, i) => part(bola(8, 6), ['#ffd23f', '#58b7c9', '#e8453c', '#6bbf59'][i % 4], { p: [Math.cos(i * 2.4) * (0.15 + 0.03 * i), 1.135, Math.sin(i * 2.4) * (0.15 + 0.03 * i)], s: [0.03, 0.018, 0.03] })),
];
export const lilin = (i: number): Geo => [part(silinder(0.04, 0.04, 0.4, 14), (v) => (Math.sin(v.y * 40 + Math.atan2(v.z, v.x)) > 0 ? ['#58b7c9', '#ffd23f', '#e8659c'][i % 3] : '#ffffff'), { p: [0, 0.2, 0] }), part(silinder(0.007, 0.007, 0.07, 6), '#4a3a35', { p: [0, 0.43, 0] })];
export const api = (): Geo => [part(putar([[0, -0.05], [0.036, 0], [0.042, 0.05], [0.02, 0.12], [0, 0.17]], 14), '#ffffff')];
export const rumahMini = (dinding = '#fff3d6', atap = '#d9603f'): Geo => [
  part(kotak(1.15, 0.86, 0.95, 0.04), dinding, { p: [0, 0.6, 0] }), papan([[-0.575, 0], [0.575, 0], [0, 0.56]], 0.9, 0.01, dinding, { p: [0, 1.02, 0] }, true),
  ...[-1, 1].map((s) => part(kotak(0.94, 0.09, 1.2, 0.03), atap, { p: [s * 0.36, 1.3, 0], r: [0, 0, -s * 0.77] })),
  part(kotak(0.3, 0.52, 0.05, 0.03), '#8a5629', { p: [0, 0.44, 0.48] }), part(bola(10, 8), '#ffd23f', { p: [0.09, 0.44, 0.515], s: 0.022 }),
  ...[-0.37, 0.37].flatMap((x) => [part(kotak(0.27, 0.27, 0.04, 0.02), '#ffffff', { p: [x, 0.7, 0.475] }), part(kotak(0.2, 0.2, 0.05, 0.01), '#9fd4ee', { p: [x, 0.7, 0.48] })]),
  part(kotak(0.16, 0.36, 0.16, 0.02), '#b9573c', { p: [0.36, 1.52, -0.2] }),
];
export const papanJalan = (): Geo => [part(silinder(0.045, 0.05, 1.5, 16), '#c5ccd1', { p: [0, 0.75, 0] }), part(bola(14, 10), '#c5ccd1', { p: [0, 1.5, 0], s: 0.07 }), part(kotak(1.75, 0.44, 0.08, 0.05), '#2f8f55', { p: [0, 1.22, 0.06] })];
export const rumput = (r: number): Geo => [part(silinder(r, r, 0.04, 48), '#8fc768', { p: [0, 0.2, 0] })];
export const papanTulis = (w: number, h: number): Geo => [
  part(kotak(w + 0.3, h + 0.3, 0.12, 0.05), '#a86f3d', { p: [0, h / 2 + 0.75, 0] }), part(kotak(w, h, 0.06, 0.02), '#2f6b52', { p: [0, h / 2 + 0.75, 0.05] }),
  ...[-1, 1].flatMap((s) => [...batang([s * (w / 2 - 0.3), 0, 0.3], [s * (w / 2 - 0.3), h + 0.7, -0.08], 0.07, '#8a5629'), ...batang([s * (w / 2 - 0.3), 0, -0.9], [s * (w / 2 - 0.3), h + 0.3, -0.14], 0.06, '#8a5629')]),
  part(kotak(w * 0.6, 0.06, 0.24, 0.02), '#a86f3d', { p: [0, 0.6, 0.16] }), ...[-0.3, 0, 0.25].map((x, i) => part(silinder(0.035, 0.035, 0.24, 10), ['#ffffff', '#ffd86b', '#8fd0f0'][i], { p: [x, 0.66, 0.2], r: [0, i * 0.5, Math.PI / 2] })),
];
/* ------------------------------------------------- hobbies: about 1 high, standing on y = 0 */
export const STIKER_B: Record<StikerId, () => Geo> = {
  bola: () => {
    // a football: the twelve corners of an icosahedron are its dark patches
    const t = (1 + Math.sqrt(5)) / 2;
    const p = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((v) => new THREE.Vector3(...(v as [number, number, number])).normalize());
    return [part(new THREE.IcosahedronGeometry(1, 24), (v) => { const c = v.clone().normalize(); const d = p.map((q) => c.angleTo(q)).sort((a, b) => a - b); return d[0] < 0.34 ? '#2b2f38' : d[1] - d[0] < 0.045 ? '#aab1ba' : '#ffffff'; }, { p: [0, 0.5, 0], r: [0.3, 0.4, 0.1], s: 0.5 })];
  },
  buku: () => pindah([
    part(kotak(0.86, 1.0, 0.24, 0.05), '#e2653f', { p: [0, 0.52, 0] }), part(kotak(0.8, 0.92, 0.17, 0.02), '#fffaf0', { p: [0.06, 0.52, 0] }), part(kotak(0.14, 1.0, 0.25, 0.05), '#b94a2a', { p: [-0.38, 0.52, 0] }),
    part(kotak(0.5, 0.3, 0.02, 0.01), '#ffe08a', { p: [0.07, 0.68, 0.125] }), papan(sudut(5, 0.13, 0.06), 0.03, 0.006, '#ffffff', { p: [0.07, 0.32, 0.13] }, true), part(kotak(0.09, 0.2, 0.02, 0.005), '#4a90e2', { p: [0.26, 0.0, 0.0] }),
  ], { r: [0, -0.25, 0] }),
  kucing: () => [
    part(bola(28, 20), (v) => (Math.sin(v.y * 9 + 0.5) > 0.72 && v.z < 0.55 ? '#d97a28' : v.z > 0.5 && v.y < 0.4 ? '#fff4e2' : '#f2a04a'), { p: [0, 0.27, 0], s: [0.3, 0.29, 0.26] }),
    part(bola(32, 22), (v) => (v.y > 0.55 && Math.abs(Math.sin(v.x * 8)) > 0.8 ? '#d97a28' : v.z > 0.55 && v.y < 0 ? '#fff4e2' : '#f2a04a'), { p: [0, 0.71, 0.05], s: [0.31, 0.27, 0.26] }),
    ...[-1, 1].flatMap((s) => [
      part(new THREE.ConeGeometry(0.11, 0.2, 20), '#f2a04a', { p: [s * 0.19, 0.95, 0.03], r: [0, 0, -s * 0.3] }), part(new THREE.ConeGeometry(0.06, 0.13, 16), '#f7b9b0', { p: [s * 0.187, 0.94, 0.08], r: [0.1, 0, -s * 0.3] }),
      part(bola(16, 12), '#2a1d14', { p: [s * 0.115, 0.74, 0.283], s: [0.042, 0.052, 0.025] }), part(bola(8, 6), '#ffffff', { p: [s * 0.115 + 0.012, 0.76, 0.303], s: 0.014 }),
      part(bola(16, 12), '#fff4e2', { p: [s * 0.12, 0.05, 0.2], s: [0.085, 0.06, 0.11] }),
      ...[0, 1].flatMap((k) => lekuk([[s * 0.14, 0.655 - k * 0.03, 0.28], [s * 0.38, 0.68 - k * 0.07, 0.24]], 0.006, '#8a6a4a', 4)),
    ]),
    part(bola(10, 8), '#e0726a', { p: [0, 0.685, 0.312], s: [0.03, 0.02, 0.016] }), ...lekuk([[-0.055, 0.635, 0.297], [-0.025, 0.622, 0.306], [0, 0.65, 0.31], [0.025, 0.622, 0.306], [0.055, 0.635, 0.297]], 0.008, '#7a4a30', 14),
    ...pipa([[0.2, 0.1, -0.15], [0.42, 0.12, -0.12], [0.5, 0.32, -0.06], [0.42, 0.48, -0.02]], (t) => 0.06 - 0.012 * t, (t) => (t > 0.86 ? '#fff4e2' : Math.sin(t * 22) > 0.5 ? '#d97a28' : '#f2a04a'), 26, 12),
    part(cincin(0.215, 0.026, 30), '#4a90e2', { p: [0, 0.5, 0.03], r: [Math.PI / 2, 0, 0] }), part(bola(12, 8), '#ffd23f', { p: [0, 0.46, 0.25], s: 0.042 }),
  ],
  bintang: () => [papan(sudut(5, 0.54, 0.25), 0.26, 0.07, (v) => gradasi('#f7a927', '#ffdf5a', (v.y + 0.4) / 0.9), { p: [0, 0.5, 0] }), ...[-1, 1].flatMap((s) => [part(bola(12, 10), '#4a2f14', { p: [s * 0.1, 0.54, 0.135], s: [0.03, 0.042, 0.018] }), part(bola(12, 8), '#f58a5a', { p: [s * 0.19, 0.46, 0.128], s: [0.04, 0.024, 0.01] })]), ...lekuk([[-0.06, 0.46, 0.138], [0, 0.43, 0.142], [0.06, 0.46, 0.138]], 0.012, '#4a2f14', 10)],
  bunga: () => [
    ...lekuk([[0, 0, 0], [0.03, 0.25, 0], [0, 0.5, 0]], 0.03, '#4f9a3c', 10), ...[-1, 1].map((k) => part(bola(16, 8), '#6cb84c', { p: [k * 0.16, 0.2, 0], r: [0, 0, k * 0.55], s: [0.17, 0.03, 0.08] })),
    ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 + 0.3; return part(bola(18, 12), (v) => gradasi('#e8558c', '#ffb3cf', Math.hypot(v.x, v.y)), { p: [Math.cos(a) * 0.21, 0.72 + Math.sin(a) * 0.21, 0], r: [0, 0, a], s: [0.17, 0.125, 0.055] }); }),
    part(bola(18, 12), '#ffd23f', { p: [0, 0.72, 0.03], s: [0.13, 0.13, 0.075] }),
  ],
};
