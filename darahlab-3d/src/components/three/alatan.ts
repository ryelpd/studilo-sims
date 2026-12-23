import * as THREE from 'three';
import { batang, bola, cincin, gradasi, kotak, lekuk, papan, part, pindah, pipa, putar, silinder, type Geo, type V3 } from './model';
import { genting, jendela, mobil } from './bangunan';

/* Things of the home, the school and the street. They stand on y = 0 and look towards +z;
   things for the hand have their grip in the origin. */

const R90 = Math.PI / 2;
const TAU = Math.PI * 2;
const BUKU_W = ['#e2653f', '#4a90e2', '#ffd23f', '#5aa469', '#b06bc9', '#58b7c9', '#f07fa8'];

/* ------------------------------------------------- for the hand */
export const spatula = (): Geo => [...batang([0, 0.28, 0], [0, -0.42, 0], 0.024, '#a8733c'), part(bola(16, 10), '#a8733c', { p: [0, -0.5, 0], s: [0.075, 0.11, 0.03] })];
export const lap = (): Geo => [part(kotak(0.42, 0.05, 0.3, 0.022), '#ffcf4a', { p: [0, -0.05, 0.06] }), part(kotak(0.3, 0.05, 0.22, 0.02), '#ffe08a', { p: [0.03, -0.01, 0.04], r: [0, 0.3, 0] })];
/** Open book, the pages towards the reader (−z). */
export const bukuBuka = (warna = '#e2653f') => (): Geo => [-1, 1].flatMap((s) => [
  part(kotak(0.36, 0.5, 0.03, 0.012), warna, { p: [s * 0.175, 0, 0], r: [0, s * 0.2, 0] }), part(kotak(0.33, 0.45, 0.035, 0.012), '#fffdf6', { p: [s * 0.17, 0, -0.022], r: [0, s * 0.2, 0] }),
  ...[0.13, 0.05, -0.03, -0.11].map((y) => part(kotak(0.22, 0.016, 0.006, 0.002), '#9fb0c6', { p: [s * 0.165, y, -0.044], r: [0, s * 0.2, 0] })),
]).concat([part(kotak(0.3, 0.045, 0.012, 0.004), '#fff3d6', { p: [0.18, 0.1, 0.018], r: [0, 0.2, 0] })]);
export const bukuTutup = (warna = '#4a90e2') => (): Geo => [part(kotak(0.42, 0.54, 0.09, 0.02), warna), part(kotak(0.4, 0.49, 0.07, 0.01), '#fffaf0', { p: [0.018, 0, 0] }), part(kotak(0.24, 0.05, 0.012, 0.004), '#fff3d6', { p: [0, 0.12, 0.046] }), part(kotak(0.16, 0.04, 0.012, 0.004), '#fff3d6', { p: [0, 0.03, 0.046] })];
export const tumpukBuku = (n = 4): Geo => Array.from({ length: n }, (_, i) => [part(kotak(0.56, 0.11, 0.42, 0.018), BUKU_W[(i * 2) % 7], { p: [((i * 0.37) % 1) * 0.05, 0.06 + i * 0.115, 0], r: [0, (i % 3) * 0.12 - 0.1, 0] }), part(kotak(0.54, 0.075, 0.405, 0.008), '#fffaf0', { p: [((i * 0.37) % 1) * 0.05 + 0.012, 0.06 + i * 0.115, 0.012], r: [0, (i % 3) * 0.12 - 0.1, 0] })]).flat();
export const gawai = (): Geo => [part(kotak(0.42, 0.24, 0.03, 0.02), '#2b2f38'), part(kotak(0.36, 0.19, 0.034, 0.01), '#8fd0f0', { p: [0, 0, -0.002] }), part(bola(10, 8), '#ffd23f', { p: [0.08, 0.02, -0.02], s: 0.035 })];
export const pensil = (): Geo => [part(silinder(0.022, 0.022, 0.34, 8), '#ffc933', { p: [0, 0.1, 0] }), part(putar([[0, -0.16], [0.004, -0.15], [0.022, -0.07], [0, -0.07]], 12), '#f1cf9f'), part(silinder(0.023, 0.023, 0.05, 10), '#ef8a9b', { p: [0, 0.29, 0] })];
export const klipbord = (): Geo => [part(kotak(0.5, 0.66, 0.035, 0.02), '#a8733c'), part(kotak(0.42, 0.54, 0.04, 0.006), '#ffffff', { p: [0, -0.02, -0.004] }), part(kotak(0.18, 0.07, 0.07, 0.02), '#aeb6bf', { p: [0, 0.29, 0] }), ...[0.14, 0.05, -0.04, -0.13].map((y) => part(kotak(0.3, 0.02, 0.006, 0.002), '#8fa3bf', { p: [0, y, -0.026] }))];
export const senter = (): Geo => [part(silinder(0.05, 0.05, 0.3, 18), '#3a4252', { r: [R90, 0, 0] }), part(silinder(0.095, 0.055, 0.12, 22), '#ffd23f', { p: [0, 0, 0.2], r: [R90, 0, 0] }), part(silinder(0.08, 0.08, 0.02, 22), '#fff8dc', { p: [0, 0, 0.265], r: [R90, 0, 0] })];
export const tasDokter = (): Geo => [part(kotak(0.62, 0.42, 0.26, 0.06), '#e2483d', { p: [0, -0.36, 0] }), part(kotak(0.24, 0.24, 0.02, 0.01), '#ffffff', { p: [0, -0.36, 0.13] }), part(kotak(0.16, 0.05, 0.02, 0.005), '#e2483d', { p: [0, -0.36, 0.142] }), part(kotak(0.05, 0.16, 0.02, 0.005), '#e2483d', { p: [0, -0.36, 0.142] }), ...lekuk([[-0.14, -0.15, 0], [-0.12, 0.0, 0], [0.12, 0.0, 0], [0.14, -0.15, 0]], 0.028, '#8f2a22')];
export const kardus = (w = 0.72): Geo => [part(kotak(w, 0.5, 0.52, 0.025), '#cf9f68', { p: [0, 0.02, 0.16] }), part(kotak(0.12, 0.505, 0.525, 0.01), '#e6c79a', { p: [0, 0.02, 0.16] }), part(kotak(0.2, 0.12, 0.01, 0.004), '#a8733c', { p: [-w * 0.3, 0.1, 0.422] })];
export const piringKue = (): Geo => [part(putar([[0, 0], [0.26, 0], [0.38, 0.05], [0.38, 0.075], [0.25, 0.035], [0, 0.035]], 40), '#ffffff'), ...[[0, 0, '#f0a04a'], [0.16, 0.05, '#f39bb8'], [-0.15, 0.07, '#8fc768'], [0.05, -0.16, '#ffd86b'], [-0.09, -0.14, '#f0a04a']].map(([x, z, c]) => part(putar([[0, 0], [0.085, 0], [0.09, 0.07], [0.06, 0.12], [0, 0.13]], 22), c as string, { p: [x as number, 0.035, z as number] }))];
export const kantongBelanja = (): Geo => [part(kotak(0.44, 0.48, 0.24, 0.03), '#8fc768', { p: [0, -0.42, 0] }), ...[-1, 1].flatMap((k) => lekuk([[-0.12, -0.2, k * 0.09], [-0.1, 0, k * 0.03], [0.1, 0, k * 0.03], [0.12, -0.2, k * 0.09]], 0.016, '#5aa469', 16)), ...[[-0.1, '#f28b30'], [0.08, '#e8453c']].map(([x, c]) => part(bola(14, 10), c as string, { p: [x as number, -0.17, 0], s: 0.09 })), ...lekuk([[0.0, -0.2, 0.02], [0.02, -0.02, 0.03], [0.1, 0.06, 0.04]], 0.03, '#4a9638', 10)];
export const bolaKertas = (): Geo => { const g = new THREE.IcosahedronGeometry(1, 3); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]; const r = 0.88 + 0.13 * Math.sin(x * 7 + y * 4) * Math.sin(z * 6 - y * 5); p.setXYZ(i, x * r, y * r, z * r); } g.computeVertexNormals(); return [part(g, (v) => (v.y > 0 ? '#ffffff' : '#dfe4ec'), { flat: true, s: 0.13 })]; };
export const kainPel = (): Geo => [part(kotak(0.72, 0.09, 0.26, 0.04), '#58b7c9', { p: [0, 0.05, 0] }), ...Array.from({ length: 13 }, (_, i) => part(bola(10, 8), i % 2 ? '#eef6f8' : '#cfe6ec', { p: [-0.33 + i * 0.055, 0.035, 0.15 + (i % 3) * 0.02], s: [0.04, 0.035, 0.09] })), ...batang([0, 0.08, 0], [0, 2.35, 0], 0.04, '#e3e8ec'), part(silinder(0.05, 0.05, 0.3, 14), '#2f8fa6', { p: [0, 2.3, 0] })];

/* ------------------------------------------------- at home */
export const kompor = (): Geo => [
  part(kotak(2.5, 0.98, 0.8, 0.05), '#fffaf0', { p: [0, 0.49, 0] }), part(kotak(2.62, 0.1, 0.92, 0.03), '#b07c43', { p: [0, 1.03, 0] }), ...[-0.82, 0, 0.82].flatMap((x) => [part(kotak(0.74, 0.74, 0.04, 0.025), '#d3ecd8', { p: [x, 0.5, 0.4] }), part(bola(10, 8), '#c58a4a', { p: [x + 0.26, 0.62, 0.44], s: 0.035 })]),
  part(kotak(0.86, 0.09, 0.6, 0.03), '#4a4f5a', { p: [-0.5, 1.12, 0] }), part(putar([[0, 0], [0.26, 0], [0.32, 0.06], [0.33, 0.3], [0.35, 0.32], [0.3, 0.32], [0.29, 0.22], [0, 0.22]], 44), (v) => (v.y > 0.2 && Math.hypot(v.x, v.z) < 0.29 ? '#f0a04a' : '#d8433b'), { p: [-0.5, 1.17, 0] }), ...[-1, 1].map((k) => part(cincin(0.07, 0.022, 18), '#33343a', { p: [-0.5 + k * 0.38, 1.4, 0], r: [0, R90, 0] })),
  ...[['#8fc768', 0.42], ['#f28b30', 0.62], ['#e8453c', 0.8]].map(([c, x]) => part(bola(16, 12), c as string, { p: [x as number, 1.17, 0.1], s: [0.1, 0.09, 0.1] })), part(putar([[0, 0], [0.14, 0], [0.24, 0.16], [0.22, 0.16], [0.12, 0.03], [0, 0.03]], 30), '#58b7c9', { p: [0.96, 1.08, -0.1] }),
];
export const mejaKayu = (w: number, d: number, y: number, warna = '#d9a765'): Geo => [part(kotak(w, 0.09, d, 0.035), warna, { p: [0, y - 0.045, 0] }), part(kotak(w - 0.24, 0.12, d - 0.2, 0.02), gradasi(warna, '#7a4a2a', 0.35), { p: [0, y - 0.14, 0] }), ...[-1, 1].flatMap((i) => [-1, 1].map((k) => part(silinder(0.055, 0.042, y - 0.08, 16), '#a8733c', { p: [i * (w / 2 - 0.12), (y - 0.08) / 2, k * (d / 2 - 0.12)] })))];
/** The seat is at `y`. */
export const kursiKayu = (warna: string, y = 0.56): Geo => [part(kotak(0.62, 0.08, 0.56, 0.03), warna, { p: [0, y - 0.04, 0] }), ...[-0.25, 0.25].flatMap((x) => [-0.22, 0.22].map((z) => part(silinder(0.035, 0.03, y - 0.06, 12), '#a4744a', { p: [x, (y - 0.06) / 2, z] }))), part(kotak(0.62, 0.3, 0.06, 0.03), warna, { p: [0, y + 0.62, -0.27] }), ...[-0.24, 0.24].flatMap((x) => batang([x, y, -0.26], [x, y + 0.72, -0.27], 0.03, '#a4744a'))];
export const kotakMainan = (): Geo => [
  ...[[0, 0.36, 0.4, 1.5, 0.72, 0.07], [0, 0.36, -0.4, 1.5, 0.72, 0.07]].map(([x, y, z, w, h, d]) => part(kotak(w, h, d, 0.03), '#4a90e2', { p: [x, y, z] })), ...[-1, 1].map((k) => part(kotak(0.07, 0.72, 0.8, 0.03), '#3b7ac8', { p: [k * 0.72, 0.36, 0] })), part(kotak(1.44, 0.06, 0.8, 0.02), '#2f64a8', { p: [0, 0.06, 0] }),
  part(kotak(1.56, 0.08, 0.1, 0.03), '#ffd23f', { p: [0, 0.73, 0.4] }), papan(Array.from({ length: 10 }, (_, i): [number, number] => { const a = (i / 10) * TAU + R90; const q = i % 2 ? 0.08 : 0.19; return [Math.cos(a) * q, Math.sin(a) * q]; }), 0.05, 0.012, '#ffd23f', { p: [0, 0.38, 0.45] }, true),
];
export const bonekaBeruang = (): Geo => pindah([
  part(bola(20, 14), '#b98250', { p: [0, 0.13, 0], s: [0.12, 0.13, 0.1] }), part(bola(20, 14), '#c48d59', { p: [0, 0.32, 0.01], s: [0.115, 0.105, 0.1] }),
  ...[-1, 1].flatMap((s) => [part(bola(12, 8), '#b98250', { p: [s * 0.09, 0.41, 0], s: 0.042 }), part(bola(12, 8), '#b98250', { p: [s * 0.13, 0.17, 0.04], r: [0, 0, s * 0.6], s: [0.04, 0.08, 0.045] }), part(bola(12, 8), '#b98250', { p: [s * 0.07, 0.03, 0.08], s: [0.05, 0.045, 0.08] }), part(bola(8, 6), '#2a1d14', { p: [s * 0.045, 0.35, 0.1], s: 0.014 })]),
  part(bola(12, 8), '#ecd2ab', { p: [0, 0.295, 0.09], s: [0.05, 0.038, 0.035] }), part(bola(8, 6), '#2a1d14', { p: [0, 0.31, 0.124], s: [0.017, 0.012, 0.01] }),
], { s: 1.6 });
export const lampuMeja = (): Geo => [part(silinder(0.14, 0.16, 0.05, 24), '#2f7fb4', { p: [0, 0.025, 0] }), ...batang([0, 0.03, 0], [-0.08, 0.38, 0], 0.02, '#2f7fb4'), ...batang([-0.08, 0.38, 0], [0.12, 0.62, 0], 0.02, '#2f7fb4'), part(putar([[0.05, 0.12], [0.16, -0.06], [0.14, -0.06], [0.035, 0.1]], 24), '#2f7fb4', { p: [0.16, 0.6, 0], r: [0, 0, -0.5] }), part(bola(12, 8), '#fff6c8', { p: [0.19, 0.56, 0], s: 0.055 })];

/* ------------------------------------------------- at school */
export const papanTulis = (w = 3.6, h = 1.7): Geo => [part(kotak(w + 0.16, h + 0.16, 0.08, 0.03), '#c5ccd1', { p: [0, 0, 0] }), part(kotak(w, h, 0.09, 0.01), '#ffffff', { p: [0, 0, 0.005] }), part(kotak(w * 0.5, 0.05, 0.16, 0.02), '#aeb6bf', { p: [0, -h / 2 - 0.06, 0.1] }), ...['#e2483d', '#2f6fd0', '#2f9468'].map((c, i) => part(silinder(0.022, 0.022, 0.2, 10), c, { p: [-0.3 + i * 0.26, -h / 2 - 0.02, 0.12], r: [0, 0, R90] }))];
export const rakBuku = (w = 2.7, n = 3): Geo => [
  part(kotak(w, n * 0.72 + 0.1, 0.06, 0.01), '#e9c998', { p: [0, (n * 0.72 + 0.1) / 2, -0.27] }), ...Array.from({ length: n + 1 }, (_, i) => part(kotak(w + 0.06, 0.08, 0.58, 0.025), '#b97f49', { p: [0, 0.05 + i * 0.72, 0] })), ...[-1, 1].map((k) => part(kotak(0.08, n * 0.72 + 0.1, 0.58, 0.025), '#b97f49', { p: [(k * w) / 2, (n * 0.72 + 0.1) / 2, 0] })),
  ...Array.from({ length: n }, (_, r) => { const out: Geo = []; let x = -w / 2 + 0.12; for (let i = 0; x < w / 2 - 0.2; i++) { const q = ((i * 7 + r * 5) % 11) / 11; const b = 0.085 + 0.05 * q; if ((i + r * 3) % 9 === 8) { x += 0.2; continue; } out.push(part(kotak(b, 0.42 + 0.14 * q, 0.36, 0.012), BUKU_W[(i + r * 2) % 7], { p: [x + b / 2, 0.09 + r * 0.72 + (0.42 + 0.14 * q) / 2, 0.02], r: [0, 0, (i + r) % 7 === 6 ? -0.12 : 0] })); x += b + 0.012; } return out; }).flat(),
];
export const kantin = (): Geo => [
  part(kotak(3.0, 1.0, 0.7, 0.04), '#fff3d6', { p: [0, 0.5, 0] }), ...Array.from({ length: 10 }, (_, i) => part(kotak(0.3, 0.92, 0.02, 0.008), i % 2 ? '#ffffff' : '#e8654f', { p: [-1.35 + i * 0.3, 0.48, 0.36] })), part(kotak(3.14, 0.1, 0.86, 0.03), '#b07c43', { p: [0, 1.05, 0] }),
  ...[-1.42, 1.42].flatMap((x) => batang([x, 1.0, -0.3], [x, 2.74, -0.3], 0.045, '#a8733c')), ...Array.from({ length: 11 }, (_, i) => part(kotak(0.29, 0.05, 1.0, 0.012), i % 2 ? '#ffffff' : '#e8654f', { p: [-1.45 + i * 0.29, 2.7, 0.0], r: [0.34, 0, 0] })),
  ...[-0.9, -0.3, 0.35].flatMap((x, i) => pindah([part(putar([[0, 0], [0.2, 0], [0.27, 0.05], [0.27, 0.07], [0.18, 0.03], [0, 0.03]], 30), '#ffffff'), ...(i === 1 ? [0, 1, 2, 3].map((k) => part(putar([[0, 0], [0.075, 0], [0.08, 0.07], [0, 0.11]], 16), '#f0a04a', { p: [Math.cos(k * 1.57) * 0.1, 0.03, Math.sin(k * 1.57) * 0.1] })) : [part(putar([[0, 0], [0.13, 0], [0.12, 0.08], [0, 0.13]], 22), i ? '#8fc768' : '#fffef9', { p: [0, 0.03, 0] })])], { p: [x, 1.1, 0.08] })),
  ...['#e8453c', '#ffd23f', '#58b7c9'].map((c, i) => part(putar([[0, 0], [0.065, 0], [0.085, 0.22], [0.075, 0.22], [0, 0.18]], 20), c, { p: [0.86 + i * 0.2, 1.1, 0.05 - (i % 2) * 0.14] })),
];
export const jamDinding = (): Geo => [part(cincin(0.34, 0.045, 48), '#2f4b6e'), part(silinder(0.33, 0.33, 0.03, 48), '#ffffff', { r: [R90, 0, 0] }), ...Array.from({ length: 12 }, (_, i) => part(kotak(0.018, i % 3 ? 0.035 : 0.07, 0.01, 0.003), '#33343a', { p: [Math.sin((i * TAU) / 12) * 0.27, Math.cos((i * TAU) / 12) * 0.27, 0.02], r: [0, 0, (-i * TAU) / 12] }))];
export const jarum = (l: number, w: number, c = '#33343a') => (): Geo => [part(kotak(w, l, 0.012, 0.004), c, { p: [0, l / 2 - 0.02, 0] })];
export const pintuKelas = (): Geo => [part(kotak(1.26, 2.72, 0.08, 0.02), '#ffffff', { p: [0, 1.36, 0] }), part(kotak(1.06, 2.58, 0.1, 0.02), '#7a4a2a', { p: [0, 1.29, 0.01] }), part(kotak(0.98, 2.5, 0.11, 0.01), '#d9eaf4', { p: [0, 1.25, 0.012] })];

/* ------------------------------------------------- in the street */
export const posRonda = (): Geo => [
  part(kotak(2.5, 0.5, 1.7, 0.04), '#cfc4b1', { p: [0, 0.25, 0] }), part(kotak(2.4, 0.06, 1.6, 0.02), '#b97f49', { p: [0, 0.53, 0] }), ...[-1.12, 1.12].flatMap((x) => [-0.72, 0.72].flatMap((z) => batang([x, 0.5, z], [x, 2.3, z], 0.055, '#8a5a34'))),
  part(kotak(2.3, 0.72, 0.07, 0.015), '#fff1d2', { p: [0, 0.92, -0.72] }), ...[-1, 1].map((k) => part(kotak(0.07, 0.72, 1.4, 0.015), '#fff1d2', { p: [k * 1.1, 0.92, 0] })), ...pindah(genting(2.9, 0.62, 2.2, '#c9553b'), { p: [0, 2.26, 0] }),
  part(kotak(1.5, 0.34, 0.06, 0.02), '#26477d', { p: [0, 2.16, 0.86] }),
];
/** Hangs from the origin. */
export const kentongan = (): Geo => [...batang([0, 0, 0], [0, -0.16, 0], 0.012, '#6b4a34'), part(putar([[0, -0.86], [0.12, -0.84], [0.15, -0.6], [0.14, -0.3], [0.08, -0.16], [0, -0.15]], 28), '#a8733c'), part(kotak(0.055, 0.44, 0.06, 0.02), '#4a2c1a', { p: [0, -0.5, 0.115] })];
export const klinik = (): Geo => [
  part(kotak(3.0, 2.0, 1.5, 0.04), '#f7fbfd', { p: [0, 1.0, 0] }), part(kotak(3.1, 0.2, 1.6, 0.03), '#cfc4b1', { p: [0, 0.1, 0] }), part(kotak(3.24, 0.18, 1.76, 0.04), '#3f9ad8', { p: [0, 2.08, 0] }), part(kotak(1.7, 0.5, 0.2, 0.03), '#3f9ad8', { p: [0, 2.4, 0.62] }),
  part(kotak(0.9, 1.5, 0.05, 0.02), '#ffffff', { p: [-0.72, 0.86, 0.76] }), part(kotak(0.74, 1.38, 0.06, 0.02), '#a9d6ee', { p: [-0.72, 0.8, 0.765] }), part(kotak(0.03, 1.38, 0.07, 0.005), '#ffffff', { p: [-0.72, 0.8, 0.77] }), ...jendela(0.72, 1.14, 0.75, 0.98, 0.7),
  part(kotak(1.3, 0.09, 0.62, 0.03), '#e2483d', { p: [-0.72, 1.74, 1.0], r: [0.12, 0, 0] }), part(kotak(0.36, 0.11, 0.05, 0.015), '#e2483d', { p: [-0.6, 2.4, 0.735] }), part(kotak(0.11, 0.36, 0.05, 0.015), '#e2483d', { p: [-0.6, 2.4, 0.735] }),
];
export const gerobak = (): Geo => [
  part(kotak(2.3, 0.62, 0.95, 0.04), '#3f9a5f', { p: [0, 0.72, 0] }), part(kotak(2.42, 0.08, 1.06, 0.03), '#b07c43', { p: [0, 1.06, 0] }), ...[-0.72, 0.72].flatMap((x) => [part(silinder(0.36, 0.36, 0.09, 36), '#33343a', { p: [x, 0.36, 0.54], r: [R90, 0, 0] }), part(silinder(0.26, 0.26, 0.1, 30), '#ffd23f', { p: [x, 0.36, 0.545], r: [R90, 0, 0] }), part(silinder(0.07, 0.07, 0.12, 18), '#e2483d', { p: [x, 0.36, 0.55], r: [R90, 0, 0] })]),
  ...[-1.08, 1.08].flatMap((x) => [-0.42, 0.42].flatMap((z) => batang([x, 1.06, z], [x, 2.98, z], 0.035, '#a8733c'))), ...Array.from({ length: 9 }, (_, i) => part(kotak(0.285, 0.05, 1.42, 0.012), i % 2 ? '#ffffff' : '#ffb84a', { p: [-1.14 + i * 0.285, 3.02, 0.04], r: [0.16, 0, 0] })),
  ...[['#f28b30', -0.82, 0.12], ['#e8453c', -0.32, 0.1], ['#ffd23f', 0.18, 0.11]].flatMap(([c, x, r]) => [part(kotak(0.46, 0.1, 0.66, 0.02), '#c98a52', { p: [x as number, 1.13, 0.08] }), ...Array.from({ length: 9 }, (_, i) => part(bola(14, 10), c as string, { p: [(x as number) + ((i % 3) - 1) * 0.135, 1.22 + (i === 4 ? 0.09 : 0), 0.08 + (Math.floor(i / 3) - 1) * 0.19], s: r as number }))]),
  ...[0, 1, 2, 3, 4].flatMap((i) => lekuk([[0.62 + i * 0.1, 1.12, 0.2], [0.62 + i * 0.1, 1.24, 0.02], [0.6 + i * 0.11, 1.32, -0.18]], 0.055, i % 2 ? '#4a9638' : '#6fae4b', 10)),
];
export const timbangan = (): Geo => [part(kotak(0.4, 0.14, 0.3, 0.04), '#3f7fd0', { p: [0, 0.07, 0] }), part(putar([[0, 0], [0.1, 0.0], [0.24, 0.05], [0.23, 0.07], [0, 0.03]], 28), '#dfe4e9', { p: [0, 0.18, 0] }), part(silinder(0.08, 0.08, 0.02, 24), '#ffffff', { p: [0, 0.08, 0.155], r: [R90, 0, 0] })];
export const lampuLalin = (): Geo => [part(silinder(0.16, 0.2, 0.12, 24), '#8b8f96', { p: [0, 0.06, 0] }), ...batang([0, 0, 0], [0, 2.0, 0], 0.055, '#6b7078'), part(kotak(0.4, 1.02, 0.28, 0.07), '#2f343c', { p: [0, 2.44, 0] }), ...[0.31, 0, -0.31].map((y) => part(silinder(0.16, 0.16, 0.16, 24, ), '#23272d', { p: [0, 2.44 + y, 0.12], r: [R90, 0, 0] }))];
export const bulatan = (): Geo => [part(bola(24, 16), '#ffffff', { s: [0.125, 0.125, 0.05] })];
export const mobilBesar = (c: string) => (): Geo => pindah(mobil(c)(), { s: 2.0 });
export const kerucut = (): Geo => [part(kotak(0.42, 0.05, 0.42, 0.02), '#e8692a', { p: [0, 0.025, 0] }), part(putar([[0.16, 0.05], [0.05, 0.56], [0.03, 0.58], [0, 0.58]], 28), (v) => (v.y > 0.24 && v.y < 0.38 ? '#ffffff' : '#f0772f'))];
export const papanWarga = (w = 1.7, h = 0.95): Geo => [...[-1, 1].flatMap((k) => batang([k * (w / 2 - 0.14), 0, 0], [k * (w / 2 - 0.14), 1.0 + h, 0], 0.045, '#8a5a34')), part(kotak(w, h, 0.09, 0.03), '#2f7a4f', { p: [0, 1.0 + h / 2, 0.05] }), part(kotak(w - 0.12, h - 0.12, 0.1, 0.015), '#ffffff', { p: [0, 1.0 + h / 2, 0.052] })];
export const bangku = (w = 2.0): Geo => [...[-0.13, 0.13].map((z) => part(kotak(w, 0.07, 0.22, 0.025), '#c98a52', { p: [0, 0.5, z] })), ...[-1, 1].map((k) => part(kotak(0.1, 0.48, 0.42, 0.03), '#5b6470', { p: [k * (w / 2 - 0.22), 0.24, 0] }))];
export const tikar = (w: number, d: number): Geo => [part(kotak(w, 0.03, d, 0.01), '#d9774f', { p: [0, 0.015, 0] }), part(kotak(w - 0.2, 0.034, d - 0.2, 0.01), '#f3ddb4', { p: [0, 0.017, 0] }), ...Array.from({ length: Math.floor(w / 0.42) }, (_, i, a = Math.floor(w / 0.42)) => part(kotak(0.1, 0.038, d - 0.3, 0.01), '#e6a35a', { p: [(i - (a - 1) / 2) * 0.42, 0.019, 0] }))];
export const gawang = (w = 1.5, h = 1.15): Geo => [...batang([-w / 2, 0, 0], [-w / 2, h, 0], 0.045, '#ffffff'), ...batang([w / 2, 0, 0], [w / 2, h, 0], 0.045, '#ffffff'), ...batang([-w / 2, h, 0], [w / 2, h, 0], 0.045, '#ffffff'), ...Array.from({ length: 7 }, (_, i) => batang([-w / 2 + ((i + 0.5) * w) / 7, h, 0], [-w / 2 + ((i + 0.5) * w) / 7, 0, -0.5], 0.008, '#cfd6dc')).flat(), ...[0.25, 0.5, 0.75].flatMap((u) => batang([-w / 2, h * u, -0.5 * (1 - u)], [w / 2, h * u, -0.5 * (1 - u)], 0.008, '#cfd6dc'))];
/** Slab of water, 1 × 1. */
export const air = (): Geo => { const g = new THREE.PlaneGeometry(1, 1, 24, 12).rotateX(-R90); return [part(g, (v) => gradasi('#5fa9cf', '#a9daef', 0.5 + 0.5 * Math.sin(v.x * 21 + v.z * 9)))]; };
export const tetesBanyak = (): Geo => Array.from({ length: 9 }, (_, i) => part(bola(8, 6), '#7cc6ee', { p: [((i * 0.37) % 1) * 0.14 - 0.07, -i * 0.13, ((i * 0.61) % 1) * 0.14 - 0.07], s: [0.022, 0.045, 0.022] }));
export const panah = (warna: [string, string], l: number, naik: number): Geo => {
  const p = (u: number): V3 => [(u - 0.5) * l, naik * 4 * u * (1 - u), 0];
  const kepala = (u: number, c: string, s: number): Geo => { const a = Math.atan2((naik * 4 * (1 - 2 * u)) / l, 1) + (s < 0 ? Math.PI : 0); const q = p(u); return [part(new THREE.ConeGeometry(0.19, 0.36, 28), c, { p: q, r: [0, 0, a - R90] })]; };
  return [...pipa(Array.from({ length: 15 }, (_, i) => p(0.06 + (i / 14) * 0.88)), () => 0.07, (t) => gradasi(warna[0], warna[1], t), 40, 14), ...kepala(0.04, warna[0], -1), ...kepala(0.96, warna[1], 1)];
};
