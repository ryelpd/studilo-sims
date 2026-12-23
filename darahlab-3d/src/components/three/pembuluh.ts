import * as THREE from 'three';
import { bola, gradasi, part, type Geo } from './model';
import { lebur, lentur, type Jarak } from './lentur';
import { acak, lenturkan } from './alatlab';
import type { GangguanId, PembuluhId } from '../../math/darah';

/* ============================================================================
 * Blood vessels along x, cut open towards us; the left end stays whole, so that
 * the ring of the wall can be seen (PRD §3.1, §3.3, §3.4).
 * ========================================================================== */

const { abs, cos, exp, hypot, max, min, sin, PI } = Math;
const lembut = (a: number, b: number, x: number) => { const u = max(0, min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const smax = (a: number, b: number, k: number) => -lebur(-a, -b, k);
export const SETENGAH = 2.2;
export const UTUH = -1.42;
export type Keadaan = 'sehat' | GangguanId;
export interface Bentuk { R: (x: number) => number; L: (x: number) => number; /** height of the axis */ y: (x: number) => number; vena: boolean }
const tetap = (n: number) => () => n;
const gembung = (x: number) => exp(-(((x - 0.55) / 0.5) ** 2)) + 0.8 * exp(-(((x + 0.75) / 0.42) ** 2));
const lurus = tetap(0);
export function bentuk(p: Exclude<PembuluhId, 'kapiler'>, k: Keadaan = 'sehat'): Bentuk {
  if (p === 'vena') return k === 'varises' ? { R: (x) => 0.53 + 0.31 * gembung(x), L: (x) => 0.42 + 0.31 * gembung(x), y: (x) => 0.13 * sin(x * 2.5), vena: true } : { R: tetap(0.55), L: tetap(0.45), y: lurus, vena: true };
  if (k === 'hipertensi') return { R: tetap(0.7), L: tetap(0.31), y: lurus, vena: false };
  if (k === 'hipotensi') return { R: tetap(0.6), L: tetap(0.4), y: (x) => -0.07 * cos(x * 1.4), vena: false };
  return { R: tetap(0.66), L: tetap(0.41), y: lurus, vena: false };
}
/** Wall of an artery or a vein in its three layers. */
export const dinding = (p: Exclude<PembuluhId, 'kapiler'>, k: Keadaan = 'sehat') => (): THREE.BufferGeometry => {
  const b = bentuk(p, k);
  // the front is taken away right of `UTUH`
  const g: Jarak = (x, y, z) => { const r = hypot(y - b.y(x), z); return smax(smax(r - b.R(x), b.L(x) - r, 0.03), max(min(z - 0.02, x - UTUH), abs(x) - SETENGAH), 0.035); };
  const T = 0.96;
  const [dalam, otot1, otot2, luar] = b.vena ? ['#a9bfee', '#d98f9f', '#e6a9b4', '#cfd8ee'] : k === 'hipertensi' ? ['#f58f86', '#c9372f', '#dc4a40', '#eecb98'] : ['#f9b0a8', '#d9564c', '#e8766b', '#f3d7a8'];
  const w = part(lentur(g, [-2.3, -T, -T], [2.3, T, T], 0.046), (v) => {
    const r = hypot(v.y - b.y(v.x), v.z);
    const u = (r - b.L(v.x)) / (b.R(v.x) - b.L(v.x));
    const muka = v.z > -0.02 && v.x > UTUH + 0.03 ? 1 : abs(v.x) > SETENGAH - 0.05 ? 1 : 0;
    if (muka) return gradasi(gradasi('#ffe9e2', gradasi(otot1, otot2, 0.5 + 0.5 * sin(v.x * 5 + r * 9)), lembut(0.12, 0.34, u)), luar, lembut(b.vena ? 0.55 : 0.66, b.vena ? 0.8 : 0.88, u));
    if (u < 0.3) return gradasi(dalam, '#ffffff', 0.12 + 0.12 * sin(v.x * 7 + v.y * 5));
    return gradasi(luar, b.vena ? '#9fb4e4' : '#e39a86', 0.35 + 0.25 * sin(v.x * 21 + 2 * sin(v.y * 6)));
  });
  // [swells with the pulse]
  return lenturkan(w, [(v) => { const r = hypot(v.y - b.y(v.x), v.z) || 1; return new THREE.Vector3(0, (v.y - b.y(v.x)) / r, v.z / r).multiplyScalar(0.055 * lembut(SETENGAH, SETENGAH - 0.2, abs(v.x) * 0.98)); }]);
};
/** Where the plaque sits and how high it stands along the vessel. */
export const GUNDUK = 0.35;
export const gunduk = (x: number) => exp(-(((x - GUNDUK) / 0.82) ** 4));
/** Fatty plaque on the inner wall: morph target 0 → 1 = nothing → thick. `a` runs along the back half from the top (0) to the bottom (1). */
export const plak = (): THREE.BufferGeometry => {
  const L = 0.41;
  const [n, m] = [56, 26];
  // rests inside the wall while there is none
  const DASAR = -0.07;
  const tebal = (x: number, a: number) => L * 0.98 * gunduk(x) * (0.36 + 0.62 * lembut(0.25, 1, a)) * (0.88 + 0.08 * sin(x * 6 + a * 5) + 0.04 * sin(x * 11 - a * 8)) - 0.035;
  const pos: number[] = [];
  const idx: number[] = [];
  const target: number[] = [];
  const titik = (x: number, a: number, h: number) => { const q = PI / 2 + a * PI; return [x, (L + 0.02 - h) * sin(q), (L + 0.02 - h) * cos(q) + 0.03]; };
  const X = (i: number) => GUNDUK - 1.25 + (i / n) * 2.5;
  // surface, then the two cut faces
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const [x, a] = [X(i), j / m]; const [p, q] = [titik(x, a, DASAR), titik(x, a, tebal(x, a))]; pos.push(...p); target.push(q[0] - p[0], q[1] - p[1], q[2] - p[2]); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const o = i * (m + 1) + j; idx.push(o, o + 1, o + m + 1, o + 1, o + m + 2, o + m + 1); }
  for (const a of [0, 1]) {
    const o0 = pos.length / 3;
    for (let i = 0; i <= n; i++) for (const luar of [0, 1]) { const p = titik(X(i), a, DASAR); const q = titik(X(i), a, luar ? 0 : tebal(X(i), a)); pos.push(...p); target.push(q[0] - p[0], q[1] - p[1], q[2] - p[2]); }
    for (let i = 0; i < n; i++) { const o = o0 + i * 2; idx.push(...(a ? [o, o + 1, o + 2, o + 1, o + 3, o + 2] : [o, o + 2, o + 1, o + 1, o + 2, o + 3])); }
  }
  const g = new THREE.BufferGeometry();
  // normals of the grown shape, colours by place
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos.map((v, i) => v + target[i]), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const c = new THREE.Color();
  const awal = (n + 1) * (m + 1);
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: pos.length / 3 }, (_, i) => { const [x, y] = [pos[i * 3], pos[i * 3 + 1]]; c.set(i >= awal ? gradasi('#f3d272', '#fbe6a0', 0.5 + 0.5 * sin(x * 7 + y * 9)) : gradasi('#ffe08a', '#f0c256', 0.5 + 0.5 * sin(x * 8 + sin(y * 9) * 2))); return [c.r, c.g, c.b]; }).flat(), 3));
  g.morphAttributes.position = [new THREE.Float32BufferAttribute(target, 3)];
  g.morphTargetsRelative = true;
  return g;
};

/* ------------------------------------------------- capillary between body cells */
export const sumbuKapiler = (x: number) => 0.07 * sin(x * 1.7);
export const [RK, LK] = [0.325, 0.25];
export const kapilerDinding = (): Geo => {
  const inti = Array.from({ length: 5 }, (_, i): [number, number] => [-1.7 + i * 0.86, i % 2 ? 1 : -1]);
  const f: Jarak = (x, y, z) => {
    const r = hypot(y - sumbuKapiler(x), z);
    let luar = r - RK;
    for (const [a, s] of inti) luar = lebur(luar, hypot((x - a) * 0.5, y - sumbuKapiler(x) - s * RK, z + 0.05) - 0.07, 0.08);
    return smax(smax(luar, LK - r, 0.015), max(min(z - 0.03, x - UTUH), abs(x) - SETENGAH), 0.02);
  };
  return [part(lentur(f, [-2.3, -0.62, -0.5], [2.3, 0.62, 0.5], 0.034), (v) => { for (const [a, s] of inti) if (hypot((v.x - a) * 0.5, v.y - sumbuKapiler(v.x) - s * RK) < 0.085) return '#9a63b8'; return gradasi('#f3b6bf', '#d9b3da', lembut(-1.2, 1.2, v.x)); })];
};
export const SEL_TUBUH = Array.from({ length: 12 }, (_, i) => { const a = i < 6 ? 1 : -1; const j = i % 6; return { x: -1.86 + j * 0.74 + (a > 0 ? 0 : 0.1), y: a * (0.68 + 0.05 * (acak(i) - 0.5)), s: 0.37 + 0.03 * acak(i + 5) }; });
export const selTubuh = (): Geo => SEL_TUBUH.flatMap(({ x, y, s }, i) => {
  const g = new THREE.SphereGeometry(1, 40, 28);
  const p = g.attributes.position;
  for (let k = 0; k < p.count; k++) { const [a, b, c] = [p.getX(k), p.getY(k), p.getZ(k)]; const w = 1 + 0.06 * sin(a * 4 + i) * cos(b * 5 - i) + 0.04 * sin(c * 6 + i * 2); p.setXYZ(k, a * w, b * w, c * w); }
  g.computeVertexNormals();
  return [part(g, (v) => gradasi('#f7d3b5', '#efb896', 0.5 + 0.5 * sin(v.x * 3 + v.y * 4 + i)), { p: [x, y, -0.12], s: [s, s * 0.82, s * 0.8] }), part(bola(18, 14), '#8f6fc0', { p: [x + 0.03, y + 0.02, 0.17], s: [0.12, 0.11, 0.07] })];
});
