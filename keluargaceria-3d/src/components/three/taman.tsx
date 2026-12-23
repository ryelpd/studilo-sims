import * as THREE from 'three';
import { batang, bola, gradasi, kotak, lekuk, papan, part, pindah, pipa, type Geo } from './model';

/* The park and the yard: grass, trees, bicycle, bins, litter and its flies. */

const acak = (i: number, k = 1) => { const x = Math.sin(i * 73.1 * k + k * 19.7) * 43758.5453; return x - Math.floor(x); };
const bulat = (w: number, d: number, r: number, h: number, warna: string, y = 0): Geo => {
  const s = new THREE.Shape();
  const [a, b] = [w / 2, d / 2];
  s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0, false); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2, false); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI, false); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5, false);
  return [part(new THREE.ExtrudeGeometry(s, { depth: h - 0.06, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 20 }), warna, { r: [-Math.PI / 2, 0, 0], p: [0, y + 0.03, 0] })];
};
export const lahan = (w: number, d: number) => (): Geo => [
  ...bulat(w, d, 0.9, 0.16, '#b98a56'), ...bulat(w - 0.12, d - 0.12, 0.86, 0.12, '#8fc768', 0.09),
  ...Array.from({ length: 60 }, (_, i) => { const [x, z] = [(acak(i) - 0.5) * (w - 1), (acak(i, 2) - 0.5) * (d - 1)]; return [-0.05, 0, 0.05].map((e, k) => part(new THREE.ConeGeometry(0.022, 0.15 + acak(i, 3) * 0.06, 5), k % 2 ? '#6fae4b' : '#7dbb56', { p: [x + e, 0.27, z], r: [0, 0, -e * 5] })); }).flat(),
];
export const LAHAN_Y = 0.21;
export const pohon = (s = 1, w = 0): Geo => pindah([
  ...pipa([[0, 0, 0], [0.04, 0.6, 0], [-0.02, 1.3, 0]], (t) => 0.17 - 0.07 * t, () => '#94633a', 14, 12), ...batang([0, 0.95, 0], [0.38, 1.45, 0.05], 0.06, '#94633a'),
  ...[[0, 1.95, 0, 0.72], [0.52, 1.6, 0.1, 0.5], [-0.52, 1.6, 0.05, 0.52], [0.1, 1.55, 0.42, 0.48], [0.22, 2.35, -0.05, 0.46]].map(([x, y, z, r]) => part(bola(26, 18), (v) => gradasi(w ? '#4a9444' : '#3f8a3c', w ? '#a3d46c' : '#86c860', (v.y + 0.75) / 1.6), { p: [x, y, z], s: r })),
], { s });
export const bunga = (warna: string, s = 1): Geo => pindah([...lekuk([[0, 0, 0], [0.02, 0.22, 0], [0, 0.42, 0.02]], 0.02, '#5a9e3f', 8), ...[-1, 1].map((k) => part(bola(10, 6), '#6cb84c', { p: [k * 0.08, 0.16, 0], r: [0, 0, k * 0.6], s: [0.09, 0.018, 0.04] })), ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return part(bola(12, 8), warna, { p: [Math.cos(a) * 0.095, 0.46 + Math.sin(a) * 0.075, 0.03 + Math.sin(a) * -0.05], s: [0.068, 0.06, 0.03] }); }), part(bola(12, 8), '#ffd23f', { p: [0, 0.46, 0.055], s: [0.055, 0.05, 0.035] })], { s });
export const pagar = (w: number) => (): Geo => { const n = Math.round(w / 0.52); return [...Array.from({ length: n }, (_, i) => papan([[-0.13, 0], [0.13, 0], [0.13, 0.86], [0, 1.0], [-0.13, 0.86]], 0.07, 0.018, '#ffffff', { p: [(i - (n - 1) / 2) * 0.52, 0, 0] }, true)), ...[0.3, 0.68].map((y) => part(kotak(w, 0.09, 0.05, 0.02), '#f1eee6', { p: [0, y, -0.05] }))]; };
/** A heart, seen from the front. */
export const hati = (warna = '#e8453c'): Geo => { const s = new THREE.Shape(); s.moveTo(0, -0.5); s.bezierCurveTo(-0.95, 0.1, -0.55, 0.72, 0, 0.3); s.bezierCurveTo(0.55, 0.72, 0.95, 0.1, 0, -0.5); return [part(new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.1, bevelSegments: 6, curveSegments: 22 }), warna, { p: [0, 0, -0.08] })]; };
