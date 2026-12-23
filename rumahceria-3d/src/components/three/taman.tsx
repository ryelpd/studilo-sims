import * as THREE from 'three';
import { batang, bola, cincin, gradasi, kotak, lekuk, papan, part, pindah, pipa, putar, silinder, type Geo } from './model';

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
export const TONG_W = '#3f9a5f';
/** Open bin with a white leaf on the front. */
export const tong = (): Geo => {
  const w = TONG_W;
  const gelap = gradasi(w, '#000000', 0.45);
  const lambang: Geo = [papan([[-0.2, -0.05], [-0.05, 0.16], [0.22, 0.2], [0.18, -0.04], [0, -0.16]], 0.03, 0.01, '#ffffff', {}), ...batang([-0.26, -0.2, 0], [0.06, 0.06, 0.02], 0.018, '#ffffff')];
  return [part(putar([[0, 0], [0.56, 0], [0.62, 0.05], [0.74, 1.35], [0.8, 1.38], [0.8, 1.46], [0.72, 1.46], [0.66, 1.2], [0.5, 0.5], [0, 0.45]], 48), (v) => (Math.hypot(v.x, v.z) < 0.725 && v.y > 0.44 && (v.y < 1.2 ? Math.hypot(v.x, v.z) < 0.5 + (v.y - 0.45) * 0.24 : true) ? gelap : w)), ...pindah(lambang, { p: [0, 0.78, 0.705], r: [-0.09, 0, 0], s: 1.25 }), ...[0.28, 1.2].map((y) => part(cincin(0.62 + y * 0.095, 0.018, 48), gradasi(w, '#ffffff', 0.3), { p: [0, y, 0], r: [Math.PI / 2, 0, 0] }))];
};
/** Hinged at the back edge: its own origin. */
export const tutupTong = (): Geo => [part(putar([[0, 0.24], [0.4, 0.2], [0.76, 0.06], [0.84, 0.03], [0.84, -0.02], [0.76, -0.02], [0, 0.0]].reverse() as Array<[number, number]>, 48), gradasi(TONG_W, '#ffffff', 0.12), { p: [0, 0, 0.8] }), ...lekuk([[-0.16, 0.2, 0.8], [-0.12, 0.34, 0.8], [0.12, 0.34, 0.8], [0.16, 0.2, 0.8]], 0.035, gradasi(TONG_W, '#000000', 0.25))];
const kusut = (s: number, a: string, b: string): Geo => { const g = new THREE.IcosahedronGeometry(1, 3); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]; const r = 0.86 + 0.13 * Math.sin(x * 7 + y * 4) * Math.sin(z * 6 - y * 5) + 0.1 * Math.abs(Math.sin(x * 5 - z * 6)); p.setXYZ(i, x * r, y * r, z * r); } g.computeVertexNormals(); return [part(g, (v) => (v.y > 0.1 ? a : b), { flat: true, s, p: [0, s * 0.85, 0] })]; };
export const SAMPAH_GEO: Record<'pisang' | 'botol' | 'kertas' | 'apel' | 'gelas' | 'koran' | 'tulang' | 'kantong', () => Geo> = {
  pisang: () => [...[0.2, 1.75, 3.35, 4.9].flatMap((a) => pipa([[0, 0.34, 0], [Math.cos(a) * 0.2, 0.3, Math.sin(a) * 0.2], [Math.cos(a) * 0.42, 0.07, Math.sin(a) * 0.42], [Math.cos(a) * 0.66, 0.05, Math.sin(a) * 0.66]], (t) => 0.1 * Math.sin(Math.PI * (0.25 + t * 0.7)) + 0.012, (t) => (t > 0.95 ? '#6b4a22' : Math.sin(t * 40) > 0.94 ? '#c79a2c' : '#ffd93b'), 22, 6)), ...batang([0, 0.3, 0], [0.03, 0.52, 0.02], 0.055, '#a58a2e')],
  botol: () => pindah([part(putar([[0, 0], [0.17, 0], [0.19, 0.04], [0.19, 0.24], [0.17, 0.28], [0.19, 0.32], [0.19, 0.56], [0.08, 0.76], [0.07, 0.86], [0, 0.86]], 30), (v) => (v.y > 0.32 && v.y < 0.54 ? '#3f8fd8' : '#c9ecfa')), part(silinder(0.085, 0.085, 0.1, 20), '#2f6fd0', { p: [0, 0.9, 0] })], { p: [-0.42, 0.19, 0.12], r: [0, 0.35, -Math.PI / 2] }),
  kertas: () => [...kusut(0.3, '#ffffff', '#dfe3ea'), ...pindah(kusut(0.19, '#ffffff', '#dfe3ea'), { p: [0.36, 0, 0.18] })],
  apel: () => pindah([part(putar([[0, -0.32], [0.13, -0.33], [0.24, -0.24], [0.11, -0.1], [0.08, 0.02], [0.12, 0.14], [0.25, 0.24], [0.14, 0.31], [0, 0.27]], 30), (v) => (Math.abs(v.y) > 0.2 ? '#dc3a34' : '#fbeec2')), ...[0.4, 2.4, 4.4].map((a) => part(bola(8, 6), '#4a2c1a', { p: [Math.cos(a) * 0.09, 0, Math.sin(a) * 0.09], s: [0.025, 0.045, 0.025] })), ...batang([0, 0.26, 0], [0.04, 0.42, 0], 0.02, '#6b4526')], { p: [0, 0.25, 0], r: [0.1, 0, 1.15], s: 1.15 }),
  gelas: () => pindah([part(putar([[0, 0], [0.17, 0], [0.18, 0.02], [0.25, 0.56], [0.28, 0.57], [0.28, 0.61], [0.23, 0.6], [0.16, 0.05], [0, 0.05]], 34), (v) => (v.y > 0.2 && v.y < 0.36 ? '#ef5d6c' : '#e6f3f8')), ...batang([0.05, 0.2, 0], [0.2, 0.92, 0], 0.022, '#e8453c')], { p: [-0.32, 0.25, 0.1], r: [0.1, 0.5, -1.45] }),
  koran: () => [part(silinder(0.17, 0.17, 0.95, 30), (v) => (Math.abs(v.y) > 0.46 ? (Math.sin(Math.hypot(v.x, v.z) * 90) > 0 ? '#b8b5ae' : '#eeeae0') : Math.sin(v.y * 60) > 0.5 && Math.abs(v.y) < 0.4 ? '#a7a49c' : '#eeeae0'), { p: [0, 0.17, 0], r: [0, -0.4, Math.PI / 2] }), part(cincin(0.175, 0.018, 28), '#e8453c', { p: [0, 0.17, 0], r: [0, Math.PI / 2 - 0.4, 0] })],
  tulang: () => pindah([...lekuk([[-0.36, 0, 0], [0, 0.03, 0], [0.4, 0, 0]], 0.03, '#f3ead6'), ...[-0.2, -0.05, 0.1, 0.25].flatMap((x, i) => [-1, 1].flatMap((s) => lekuk([[x, 0.02, 0], [x + 0.05, 0.05, s * (0.12 - i * 0.012)], [x + 0.12, 0.0, s * (0.22 - i * 0.03)]], 0.018, '#f3ead6', 8))), papan([[-0.34, 0.14], [-0.62, 0.05], [-0.62, -0.05], [-0.34, -0.14]], 0.12, 0.04, '#f3ead6', { r: [-Math.PI / 2, 0, 0] }), part(bola(12, 8), '#3a3330', { p: [-0.48, 0.07, 0.03], s: [0.03, 0.02, 0.03] }), papan([[0.38, 0], [0.62, 0.2], [0.56, 0], [0.62, -0.2]], 0.05, 0.015, '#f3ead6', { r: [-Math.PI / 2, 0, 0] })], { p: [0, 0.09, 0], r: [0, 0.4, 0], s: 1.08 }),
  kantong: () => { const g = new THREE.SphereGeometry(1, 48, 32); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]; const a = Math.atan2(z, x); const t = Math.max(0, y); const r = (1 - 0.72 * t ** 1.3) * (1 + (0.05 + 0.1 * t) * Math.sin(a * 9)); p.setXYZ(i, x * r, y < -0.7 ? -0.7 : y, z * r); } g.computeVertexNormals(); return [part(g, (v) => (v.y > 0.75 ? '#d85b86' : '#f58fb0'), { p: [0, 0.29, 0], s: [0.38, 0.4, 0.33] }), ...[-1, 1].map((s) => part(bola(14, 10), '#f58fb0', { p: [s * 0.13, 0.78, 0], r: [0, 0, s * -0.6], s: [0.055, 0.17, 0.04] }))]; },
};
export const lalat = (): Geo => [part(bola(12, 8), '#2f2b33', { s: [0.05, 0.05, 0.085] }), part(bola(10, 8), '#46404c', { p: [0, 0.01, 0.09], s: 0.045 }), ...[-1, 1].flatMap((s) => [part(bola(8, 6), '#c8403a', { p: [s * 0.03, 0.02, 0.115], s: 0.024 }), part(bola(12, 6), '#dbe9f2', { p: [s * 0.1, 0.055, -0.03], r: [0, s * 0.5, s * 0.25], s: [0.1, 0.006, 0.045] })])];
export const sayapKupu = (w: string) => (): Geo => [papan([[0, -0.02], [0.05, 0.16], [0.22, 0.24], [0.27, 0.1], [0.14, 0], [0.2, -0.12], [0.1, -0.2], [0.01, -0.1]], 0.014, 0.004, (v) => (Math.hypot(v.x - 0.17, v.y - 0.14) < 0.045 ? '#ffffff' : w), { r: [-Math.PI / 2, 0, 0] })];
export const badanKupu = (): Geo => [part(bola(10, 8), '#4a3a35', { s: [0.022, 0.022, 0.12] })];
export const pagar = (w: number) => (): Geo => { const n = Math.round(w / 0.52); return [...Array.from({ length: n }, (_, i) => papan([[-0.13, 0], [0.13, 0], [0.13, 0.86], [0, 1.0], [-0.13, 0.86]], 0.07, 0.018, '#ffffff', { p: [(i - (n - 1) / 2) * 0.52, 0, 0] }, true)), ...[0.3, 0.68].map((y) => part(kotak(w, 0.09, 0.05, 0.02), '#f1eee6', { p: [0, y, -0.05] }))]; };
