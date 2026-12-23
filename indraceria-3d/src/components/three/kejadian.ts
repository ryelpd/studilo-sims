import * as THREE from 'three';
import { batang, bola, cincin, gradasi, kotak, lekuk, papan, part, pindah, pipa, putar, silinder, type Geo, type V3 } from './model';

/* Things for the three events: rain in the yard, soup in the kitchen, a morning in the park. */

const acak = (i: number, k = 1) => { const x = Math.sin(i * 47.1 * k + k * 13.3) * 43758.5453; return x - Math.floor(x); };
/* ------------------------------------------------- rain */
export const awanGelap = (k = 0) => (): Geo => ([[0, 0, 0.62], [0.72, -0.08, 0.5], [-0.74, -0.06, 0.52], [0.32, 0.32, 0.5], [-0.32, 0.3, 0.46], [1.24, -0.2, 0.34], [-1.26, -0.18, 0.35], [0.1, -0.12, 0.6]] as const).map(([x, y, r], i) => part(bola(30, 20), (v) => gradasi('#5e6b80', '#a9b6c8', v.y * 0.6 + 0.45), { p: [x * (1 + 0.08 * Math.sin(k + i)), y, 0.1 * Math.sin(i * 2 + k)], s: [r, r * 0.84, r * 0.72] }));
/** Umbrella, handle at the origin, opened upwards along +y. */
export const payung = (): Geo => {
  const w = ['#e8453c', '#ffd23f'];
  const g = new THREE.SphereGeometry(1, 96, 24, 0, Math.PI * 2, 0, Math.PI * 0.44);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); const t = 1 - p.getY(i); const c = Math.abs(Math.sin(a * 4)); p.setXYZ(i, p.getX(i) * (1 - 0.05 * c * t), p.getY(i) * 0.62 + 0.09 * c * t * t, p.getZ(i) * (1 - 0.05 * c * t)); }
  g.computeVertexNormals();
  const dalam = g.clone();
  dalam.scale(0.985, 0.98, 0.985);
  const ix = dalam.index!;
  for (let k = 0; k < ix.count; k += 3) { const a = ix.getX(k); ix.setX(k, ix.getX(k + 1)); ix.setX(k + 1, a); }
  dalam.computeVertexNormals();
  const warna = (v: THREE.Vector3) => w[Math.floor(((Math.atan2(v.z, v.x) / Math.PI + 1) * 4)) % 2];
  return [
    part(g, warna, { p: [0, 1.05, 0], s: 1.12, flat: true }), part(dalam, (v) => gradasi(warna(v), '#5a3020', 0.25), { p: [0, 1.05, 0], s: 1.12, flat: true }),
    part(silinder(0.022, 0.022, 1.85, 12), '#c5ccd1', { p: [0, 0.85, 0] }), part(new THREE.ConeGeometry(0.035, 0.14, 12), '#c5ccd1', { p: [0, 1.81, 0] }),
    ...lekuk([[0, 0.12, 0], [0, -0.16, 0], [0.05, -0.26, 0], [0.14, -0.24, 0], [0.16, -0.14, 0]], 0.036, '#8a4a22', 20),
    ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return part(bola(8, 6), '#c5ccd1', { p: [Math.cos(a) * 1.1, 1.175, Math.sin(a) * 1.1], s: 0.026 }); }),
  ];
};
/** Wet earth with clods, stones and small plants. */
export const tanahBasah = (): Geo => [
  part(bola(48, 16), (v) => (Math.sin(v.x * 21) * Math.sin(v.z * 17) > 0.45 ? '#5a3a22' : '#6f4a2d'), { s: [1.55, 0.1, 0.78] }),
  ...Array.from({ length: 34 }, (_, i) => { const r = Math.sqrt(acak(i)) * 0.9; const a = i * 2.4; return part(new THREE.IcosahedronGeometry(1, 1), i % 5 ? '#7d5433' : '#9a9489', { p: [Math.cos(a) * r * 1.5, 0.1 * (1 - r * 0.7), Math.sin(a) * r * 0.74], s: [0.05 + acak(i, 2) * 0.05, 0.035 + acak(i, 3) * 0.03, 0.05 + acak(i, 4) * 0.04] }); }),
  ...[[-0.7, 0.1], [0.1, -0.25], [0.8, 0.12]].flatMap(([x, z]) => [-1, 1].flatMap((s) => [...lekuk([[x, 0.06, z], [x + s * 0.03, 0.2, z], [x + s * 0.1, 0.27, z]], 0.014, '#6cb84c', 8), part(bola(12, 8), '#7dc85a', { p: [x + s * 0.16, 0.29, z], r: [0, 0, s * 0.3], s: [0.1, 0.022, 0.06] })])),
];

/* ------------------------------------------------- kitchen */
export const PULAU = { w: 5.7, h: 1.5, d: 1.7 };
export const pulau = (): Geo => {
  const { w, h, d } = PULAU;
  return [
    part(kotak(w - 0.2, h - 0.16, d - 0.2, 0.05), '#7fbfae', { p: [0, (h - 0.16) / 2, 0] }), part(kotak(w, 0.16, d, 0.06), '#f3dcb4', { p: [0, h - 0.08, 0] }), part(kotak(w - 0.3, 0.14, d - 0.24, 0.02), '#4f8f7f', { p: [0, 0.07, 0] }),
    ...[-1.82, 0, 1.82].flatMap((x) => [part(kotak(1.66, 0.98, 0.06, 0.04), '#96d0c0', { p: [x, 0.74, d / 2 - 0.09] }), part(kotak(1.36, 0.7, 0.03, 0.02), '#86c4b3', { p: [x, 0.74, d / 2 - 0.05] }), ...batang([x - 0.2, 1.07, d / 2 + 0.01], [x + 0.2, 1.07, d / 2 + 0.01], 0.028, '#e0b04c')]),
  ];
};
export const kompor = (): Geo => [
  part(kotak(1.7, 0.1, 1.24, 0.05), '#d9dde2', { p: [0, 0.05, 0] }), part(kotak(1.56, 0.03, 1.1, 0.02), '#3b4048', { p: [0, 0.105, 0] }), part(cincin(0.46, 0.035, 40), '#20242a', { p: [0, 0.2, 0], r: [Math.PI / 2, 0, 0] }), part(silinder(0.2, 0.24, 0.09, 28), '#6b7078', { p: [0, 0.14, 0] }),
  ...[0, 1, 2, 3].flatMap((i) => { const a = i * 1.571 + 0.785; return batang([Math.cos(a) * 0.24, 0.21, Math.sin(a) * 0.24], [Math.cos(a) * 0.62, 0.21, Math.sin(a) * 0.62], 0.03, '#20242a'); }),
  ...[-0.5, 0.5].map((x) => part(silinder(0.085, 0.095, 0.07, 20), '#e8453c', { p: [x, 0.07, 0.65], r: [Math.PI / 2, 0, 0] })),
];
export const lidahApi = (): Geo => Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return part(new THREE.ConeGeometry(0.036, 0.13, 8), '#ffffff', { p: [Math.cos(a) * 0.27, 0.21, Math.sin(a) * 0.27], r: [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5] }); });
export const PANCI = { r: 0.72, h: 0.8 };
export const panci = (): Geo => [
  part(putar([[0, 0], [0.62, 0], [0.7, 0.05], [0.72, 0.4], [0.72, 0.74], [0.77, 0.79], [0.73, 0.82], [0.68, 0.76], [0.67, 0.2], [0, 0.12]], 64), (v) => (v.y > 0.3 && v.y < 0.42 && Math.hypot(v.x, v.z) > 0.695 ? '#ffffff' : v.y > 0.745 ? '#f4f0e6' : '#ef6b52')),
  ...[-1, 1].flatMap((s) => lekuk([[s * 0.7, 0.52, -0.17], [s * 0.93, 0.56, -0.13], [s * 0.93, 0.56, 0.13], [s * 0.7, 0.52, 0.17]], 0.05, '#3a3f47', 22)),
];
export const kuah = (): Geo => [part(silinder(0.68, 0.68, 0.03, 48), (v) => gradasi('#f6b04a', '#ffcf73', Math.hypot(v.x, v.z) * 1.3), { p: [0, 0.6, 0] })];
/** Round slices, corn, peas and cabbage that float in the soup. */
export const isiSup: Array<() => Geo> = [
  () => [part(silinder(0.12, 0.12, 0.05, 24), (v) => (Math.hypot(v.x, v.z) < 0.05 ? '#ffb25e' : '#f58220'), { r: [0.25, 0, 0.12] })],
  () => [part(bola(12, 10), '#58b548', { s: 0.062 }), part(bola(12, 10), '#6cc659', { p: [0.13, 0, 0.05], s: 0.06 })],
  () => [part(silinder(0.12, 0.12, 0.13, 24), (v) => (Math.abs(v.y) < 0.06 && Math.hypot(v.x, v.z) > 0.11 ? (Math.sin(Math.atan2(v.z, v.x) * 12) * Math.sin(v.y * 60) > 0 ? '#ffd23a' : '#f3b81f') : '#fff0b0'), { r: [0.4, 0, 0.5] })],
  () => [papan([[-0.15, -0.08], [0.05, -0.14], [0.17, 0.02], [0.06, 0.13], [-0.1, 0.12]], 0.035, 0.012, (v) => (v.x < -0.02 ? '#eef7d6' : '#8fcf62'), { r: [-1.25, 0.2, 0] })],
  () => [part(kotak(0.17, 0.13, 0.17, 0.035), '#ffeec2', { r: [0.3, 0.4, 0.2] })],
];
export const sendokSayur = (): Geo => [...batang([0, 0, 0], [0, 1.55, 0], 0.03, '#d6dbe0'), part(new THREE.SphereGeometry(0.15, 24, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), '#d6dbe0', { p: [0, 0.05, 0.1] }), ...lekuk([[0, 1.5, 0], [0, 1.72, 0.02], [0, 1.9, 0.0]], 0.05, '#8a4a22', 10)];
export const mangkuk = (isi = true): Geo => [part(putar([[0, 0], [0.18, 0], [0.2, 0.04], [0.36, 0.2], [0.42, 0.38], [0.4, 0.4], [0.37, 0.36], [0.3, 0.2], [0, 0.12]], 44), (v) => (v.y > 0.27 && v.y < 0.34 && Math.hypot(v.x, v.z) > 0.36 ? '#3f8fd8' : '#ffffff')), ...(isi ? [part(silinder(0.365, 0.35, 0.02, 40), '#ffc15e', { p: [0, 0.31, 0] }), ...isiSup.slice(0, 4).flatMap((b, i) => pindah(b(), { p: [Math.cos(i * 1.7) * 0.19, 0.335, Math.sin(i * 1.7) * 0.19], s: 0.85 }))] : [])];
export const sendok = (): Geo => [part(bola(18, 12), '#d6dbe0', { p: [0, 0, 0.16], s: [0.075, 0.03, 0.1] }), ...batang([0, 0.0, 0.07], [0, 0.05, -0.34], 0.018, '#d6dbe0')];
const wortel = (): Geo => [...pipa([[0, 0, -0.42], [0, 0, 0.0], [0.01, 0, 0.6]], (t) => 0.13 * (1 - t) ** 0.55 + 0.012, (t) => (Math.sin(t * 46) > 0.86 ? '#dc6a17' : '#f58a26'), 40, 18), ...Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2; return lekuk([[0, 0, -0.44], [Math.cos(a) * 0.07, Math.sin(a) * 0.05 + 0.04, -0.6], [Math.cos(a) * 0.17, Math.abs(Math.sin(a)) * 0.12 + 0.03, -0.8]], 0.024, i % 2 ? '#4f9d3a' : '#6cb84c', 8); }).flat()];
const tomat = (): Geo => [part(bola(32, 22), (v) => gradasi('#d62f24', '#f2584a', v.y + 0.6), { p: [0, 0.23, 0], s: [0.27, 0.23, 0.27] }), ...Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * Math.PI * 2; return part(bola(10, 6), '#4f9d3a', { p: [Math.cos(a) * 0.08, 0.455, Math.sin(a) * 0.08], r: [0, -a, -0.25], s: [0.1, 0.014, 0.034] }); }), ...batang([0, 0.44, 0], [0.02, 0.54, 0], 0.016, '#4f9d3a')];
const brokoli = (): Geo => [...pipa([[0, 0, 0], [0, 0.2, 0], [0, 0.36, 0]], (t) => 0.11 + 0.04 * t, (t) => gradasi('#b7d88a', '#7fb655', t), 10, 14), ...Array.from({ length: 34 }, (_, i) => { const t = (i + 0.5) / 34; const y = 1 - t * 1.15; const r = Math.sqrt(Math.max(0, 1 - y * y)); const a = i * 2.39996; return part(new THREE.IcosahedronGeometry(1, 1), acak(i) > 0.5 ? '#3d8f3a' : '#54a646', { p: [Math.cos(a) * r * 0.27, 0.48 + y * 0.18, Math.sin(a) * r * 0.27], s: 0.1 + acak(i, 3) * 0.02 }); })];
const jagung = (): Geo => [part(new THREE.CapsuleGeometry(0.15, 0.55, 12, 40), (v) => (Math.sin(Math.atan2(v.z, v.x) * 11) * Math.sin(v.y * 44) > -0.1 ? '#ffd23a' : '#eeb01c'), { r: [Math.PI / 2, 0, 0] }), ...[-1, 1].map((s) => part(bola(16, 10), '#8fc25a', { p: [s * 0.13, -0.05, -0.28], r: [0, s * 0.3, 0], s: [0.075, 0.1, 0.38] }))];
export const talenan = (): Geo => [
  part(kotak(1.9, 0.1, 1.15, 0.05), '#c98f56', { p: [0, 0.05, 0] }), part(cincin(0.09, 0.025, 20), '#a86f3d', { p: [0.83, 0.1, -0.4], r: [Math.PI / 2, 0, 0] }),
  ...pindah(wortel(), { p: [-0.5, 0.23, 0.1], r: [0, 0.5, 0] }), ...pindah(tomat(), { p: [0.22, 0.1, 0.26] }), ...pindah(brokoli(), { p: [0.1, 0.1, -0.28] }), ...pindah(jagung(), { p: [0.68, 0.26, 0.06], r: [0, -0.3, 0] }),
];
/** Back wall: cupboards, tiles, a shelf with jars, a fridge. */
export const lemari = (): Geo => [
  part(kotak(6.4, 1.35, 0.9, 0.05), '#fff6e8', { p: [-0.9, 0.68, 0] }), part(kotak(6.6, 0.12, 1.0, 0.05), '#d9a567', { p: [-0.9, 1.41, 0.02] }), ...Array.from({ length: 4 }, (_, i) => [part(kotak(1.42, 1.02, 0.05, 0.03), '#fdeccb', { p: [-3.25 + i * 1.57, 0.68, 0.46] }), part(bola(10, 8), '#e0b04c', { p: [-2.7 + i * 1.57, 0.95, 0.52], s: 0.05 })]).flat(),
  // fridge
  part(kotak(1.6, 3.7, 1.0, 0.12), '#a9d8ea', { p: [3.7, 1.85, 0] }), part(kotak(1.62, 0.04, 1.02, 0.01), '#6fa8bf', { p: [3.7, 2.35, 0] }), ...[[2.75, 3.25], [1.2, 2.0]].flatMap(([a, b]) => batang([3.05, a, 0.56], [3.05, b, 0.56], 0.045, '#f4f7f8')), ...[['#e8453c', 4.0, 2.95], ['#ffd23f', 3.75, 2.7], ['#6bbf59', 4.05, 1.75]].map(([w, x, y]) => part(kotak(0.2, 0.2, 0.05, 0.04), w as string, { p: [x as number, y as number, 0.52] })),
  // shelf with jars
  part(kotak(2.5, 0.1, 0.46, 0.03), '#d9a567', { p: [1.05, 2.85, -0.2] }), ...['#f3b63d', '#c4452f', '#7fbf5a', '#8a5530'].flatMap((w, i) => [part(silinder(0.19, 0.19, 0.42, 28), (v) => (v.y < 0.1 ? w : '#e6f3f7'), { p: [0.15 + i * 0.6, 3.11, -0.2] }), part(silinder(0.2, 0.2, 0.09, 28), '#a86f3d', { p: [0.15 + i * 0.6, 3.36, -0.2] })]),
  // hanging ladles
  ...batang([-3.9, 3.2, -0.38], [-2.55, 3.2, -0.38], 0.03, '#a86f3d'), ...[-3.7, -3.2, -2.75].flatMap((x, i) => [...batang([x, 3.18, -0.34], [x, 2.5, -0.34], 0.026, '#c5ccd1'), part(i === 1 ? silinder(0.2, 0.2, 0.03, 26) : bola(16, 12), '#c5ccd1', { p: [x, 2.36, -0.34], r: i === 1 ? [Math.PI / 2, 0, 0] : [0, 0, 0], s: i === 1 ? 1 : [0.15, 0.15, 0.06] })]),
  // kettle and fruit bowl
  part(putar([[0, 0], [0.32, 0], [0.38, 0.1], [0.33, 0.38], [0.14, 0.5], [0, 0.52]], 40), '#58b7c9', { p: [-3.3, 1.47, 0.05] }), part(bola(12, 8), '#3a3f47', { p: [-3.3, 2.02, 0.05], s: 0.06 }), ...lekuk([[-3.6, 1.85, 0.05], [-3.5, 2.22, 0.05], [-3.1, 2.22, 0.05], [-3.0, 1.85, 0.05]], 0.03, '#3a3f47', 20),
];
/* ------------------------------------------------- park */
export const matahari = (): Geo => [part(bola(44, 30), (v) => gradasi('#ffb72b', '#ffd94a', v.y * 0.5 + 0.6), { s: [0.95, 0.95, 0.5] }), ...[-1, 1].flatMap((s) => [part(bola(12, 8), '#5a3a1c', { p: [s * 0.3, 0.12, 0.45], s: [0.07, 0.1, 0.04] }), part(bola(12, 8), '#ff9a5a', { p: [s * 0.5, -0.1, 0.4], s: [0.12, 0.075, 0.04] })]), ...pipa([[-0.24, -0.12, 0.47], [0, -0.27, 0.48], [0.24, -0.12, 0.47]], () => 0.03, () => '#5a3a1c', 14, 8)];
export const sinarMatahari = (): Geo => Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; const p = i % 2; return part(new THREE.ConeGeometry(0.17, p ? 0.4 : 0.6, 14), p ? '#ffc53d' : '#ffa62b', { p: [Math.sin(a) * (p ? 1.24 : 1.34), Math.cos(a) * (p ? 1.24 : 1.34), 0], r: [0, 0, -a], s: [1, 1, 0.55] }); });
/** Song bird looking to +x; its beak is separate so that it can open. */
export const burung = (w: string, perut: string) => (): Geo => [
  part(bola(30, 22), (v) => (v.y < 0.05 && v.x > -0.5 ? perut : w), { p: [0, 0.25, 0], r: [0, 0, 0.38], s: [0.32, 0.23, 0.22] }), part(bola(26, 18), (v) => (v.y < -0.25 && v.x > 0 ? perut : w), { p: [0.23, 0.5, 0], s: 0.18 }),
  ...[-1, 1].flatMap((s) => [part(bola(12, 8), '#1f1712', { p: [0.31, 0.545, s * 0.12], s: 0.028 }), part(bola(6, 5), '#ffffff', { p: [0.325, 0.557, s * 0.138], s: 0.009 }), papan([[0.1, 0.1], [0.02, 0.14], [-0.24, 0.02], [-0.42, -0.14], [-0.2, -0.1], [0.04, -0.06]], 0.05, 0.02, gradasi(w, '#1d2f5a', 0.35), { p: [-0.03, 0.29, s * 0.215], r: [0, s * 0.12, 0] })]),
  papan([[0, 0.05], [-0.4, 0.09], [-0.44, 0], [-0.4, -0.09], [0, -0.05]], 0.05, 0.018, gradasi(w, '#1d2f5a', 0.3), { p: [-0.24, 0.14, 0], r: [Math.PI / 2, 0.38, 0] }),
  ...[-0.07, 0.07].flatMap((z) => batang([0.02, 0.08, z], [0.03, -0.02, z], 0.014, '#e08a2c')),
];
export const paruh = (atas: boolean) => (): Geo => [part(new THREE.ConeGeometry(0.05, 0.16, 12), '#f2a03b', { p: [0.08, 0, 0], r: [0, 0, -Math.PI / 2], s: [atas ? 1 : 0.7, 1, 1] })];
export const bangku = (): Geo => [...[0, 1, 2].map((i) => part(kotak(2.3, 0.08, 0.2, 0.03), '#d9a567', { p: [0, 0.62, -0.2 + i * 0.24] })), ...[0, 1].map((i) => part(kotak(2.3, 0.2, 0.07, 0.03), '#d9a567', { p: [0, 0.92 + i * 0.27, -0.36 - i * 0.05], r: [-0.18, 0, 0] })), ...[-0.95, 0.95].flatMap((x) => [...lekuk([[x, 0, 0.3], [x, 0.56, 0.28], [x, 0.58, -0.3], [x, 1.25, -0.46]], 0.045, '#4a4f5a', 20), ...batang([x, 0, -0.42], [x, 0.58, -0.3], 0.045, '#4a4f5a')])];
/** Miniature of an event, about 2 wide, for the card and the pictures. */
export const alasMini = (): Geo => [part(putar([[0, 0], [1.1, 0], [1.16, 0.05], [1.12, 0.16], [0, 0.2]], 60), (v) => (v.y < 0.09 ? '#b98a56' : '#8fc768'))];
export const TETES_MINI: V3[] = Array.from({ length: 15 }, (_, i) => [((i % 5) - 2) * 0.36 + (acak(i) - 0.5) * 0.12, 0.5 + acak(i, 2) * 0.55, (Math.floor(i / 5) - 1) * 0.34]);
