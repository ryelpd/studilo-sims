import * as THREE from 'three';
import { batangPohon, geser, kaki, mata, pelepah, rimbun } from './alam';
import { batang, bola, cincin, gradasi, kotak, lekuk, part, pipa, putar, silinder, type V3 } from './model';

/* ============================================================================
 * Animals, trees and flowers of Indonesia, and the varieties of Modul 1.
 * Animals look towards +x (birds too), everything stands on y = 0 and is
 * about 1 to 2 units long.
 * ========================================================================== */

type Geo = THREE.BufferGeometry[];
type Pola = (v: THREE.Vector3) => string;
const TAU = Math.PI * 2;
const R90 = Math.PI / 2;
const acak = (i: number, j: number) => {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const dua = (f: (k: 1 | -1) => Geo): Geo => [...f(1), ...f(-1)];

/* ------------------------------------------------- cats */
/** Dark stripes that run round the body and fade out on a pale belly. */
const loreng = (a: string, b: string, perut: string, garis: string): Pola => (v) => {
  if (v.y < -0.55 && Math.abs(v.z) < 0.75) return perut;
  const g = Math.sin(v.x * 17 + Math.sin(v.y * 4 + v.z * 2) * 1.5 + Math.sin(v.x * 5) * 0.8);
  return g > 0.62 - 0.25 * Math.max(0, v.y) ? garis : gradasi(a, b, v.y * 0.5 + 0.6);
};
/** Rosettes: rings of dark spots with a darker middle. */
const tutul = (a: string, b: string, perut: string, k = 5.2): Pola => (v) => {
  if (v.y < -0.6 && Math.abs(v.z) < 0.7) return perut;
  const f = Math.atan2(v.z, v.y) * 1.25;
  const [p, q] = [v.x * k, f * k * 0.62];
  let d = 9;
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const [c, e] = [Math.floor(p) + i, Math.floor(q) + j];
      d = Math.min(d, Math.hypot(p - c - 0.25 - 0.5 * acak(c, e), q - e - 0.25 - 0.5 * acak(e + 9, c)));
    }
  return d < 0.17 ? '#b9782f' : d < 0.4 ? '#2a1c12' : gradasi(a, b, v.y * 0.5 + 0.6);
};
const kucingBesar = (pola: Pola, dasar: string, perut: string, gelap: string, belang: number): Geo => [
  part(bola(88, 56), pola, { p: [0, 0.74, 0], s: [0.62, 0.25, 0.22] }),
  part(bola(64, 44), pola, { p: [0.4, 0.77, 0], s: [0.29, 0.29, 0.235] }),
  part(bola(64, 44), pola, { p: [-0.43, 0.75, 0], s: [0.29, 0.28, 0.235] }),
  part(bola(56, 40), pola, { p: [0.67, 0.93, 0], s: [0.24, 0.2, 0.18], r: [0, 0, 0.5] }),
  part(bola(56, 44), pola, { p: [0.89, 1.05, 0], s: [0.2, 0.2, 0.205] }),
  ...dua((k) => [
    part(bola(20, 14), perut, { p: [1.02, 0.96, k * 0.055], s: [0.09, 0.07, 0.075] }), part(bola(18, 12), perut, { p: [0.93, 0.98, k * 0.15], s: [0.09, 0.1, 0.06] }), part(bola(14, 10), perut, { p: [1.025, 1.14, k * 0.085], s: [0.035, 0.03, 0.035] }),
    part(bola(18, 14), dasar, { p: [0.83, 1.235, k * 0.14], s: [0.035, 0.075, 0.07] }), part(bola(14, 10), '#f6e0cf', { p: [0.856, 1.232, k * 0.14], s: [0.02, 0.05, 0.047] }), part(bola(14, 10), gelap, { p: [0.815, 1.25, k * 0.14], s: [0.03, 0.07, 0.066] }),
    part(bola(14, 10), '#e8b33a', { p: [1.052, 1.09, k * 0.082], s: 0.03 }), part(bola(10, 8), '#17120e', { p: [1.074, 1.092, k * 0.084], s: 0.018 }), part(bola(6, 5), '#ffffff', { p: [1.088, 1.1, k * 0.079], s: 0.006 }),
    ...[0, 1, 2].flatMap((i) => lekuk([[1.08, 0.965 - i * 0.018, k * 0.075], [1.1, 0.975 - i * 0.03, k * 0.17], [1.06, 0.97 - i * 0.05, k * 0.27]], 0.0042, '#fffdf8', 6)),
  ]),
  part(bola(16, 10), '#d98a84', { p: [1.105, 0.995, 0], s: [0.03, 0.026, 0.038] }), ...lekuk([[1.1, 0.935, -0.05], [1.115, 0.918, 0], [1.1, 0.935, 0.05]], 0.0055, '#5a3324', 6),
  ...[0.4, -0.42].flatMap((x, i) => dua((k) => [
    ...pipa([[x, 0.72, k * 0.13], [x + (i ? -0.07 : 0.02), 0.42, k * 0.15], [x + (i ? 0.02 : 0), 0.07, k * 0.15]], (t) => 0.125 - 0.058 * t, (t) => (belang && Math.sin(t * belang + k) > 0.66 ? gelap : dasar), 34, 16),
    part(bola(20, 12), dasar, { p: [x + 0.05, 0.05, k * 0.15], s: [0.105, 0.055, 0.075] }), ...[-1, 0, 1].map((q) => part(bola(6, 5), '#efe6d6', { p: [x + 0.145, 0.035, k * 0.15 + q * 0.038], s: [0.02, 0.012, 0.01] })),
  ])),
  ...pipa([[-0.68, 0.82, 0], [-0.93, 0.66, 0.03], [-1.06, 0.4, 0.08], [-1.2, 0.38, 0.13], [-1.3, 0.52, 0.16]], (t) => 0.048 - 0.01 * t, (t) => (t > 0.94 || Math.sin(t * 46) > 0.45 ? gelap : dasar), 50, 12),
];
export const harimau = () => kucingBesar(loreng('#c96216', '#ee8f2e', '#fbf0dd', '#1f1712'), '#e07f27', '#fbf3e6', '#1f1712', 24);
export const macanTutul = () => kucingBesar(tutul('#d09a4e', '#eebf75', '#fbf0dd'), '#e2ad62', '#fbf3e6', '#2a1c12', 30);

/* ------------------------------------------------- other mammals */
export const badak = (): Geo => {
  const kulit: Pola = (v) => gradasi('#6f7175', '#a5a7a9', v.y * 0.5 + 0.55 + 0.1 * Math.sin(v.x * 40) * Math.sin(v.y * 34 + v.z * 21));
  const lipat = '#5a5c60';
  return [
    part(bola(60, 40), kulit, { p: [-0.05, 0.68, 0], s: [0.62, 0.38, 0.34] }), part(bola(48, 32), kulit, { p: [0.4, 0.71, 0], s: [0.31, 0.35, 0.32] }), part(bola(48, 32), kulit, { p: [-0.48, 0.69, 0], s: [0.3, 0.36, 0.33] }),
    // folds like plates of armour
    ...([[0.21, 0.37, 0.335], [-0.27, 0.385, 0.345]] as const).map(([x, a, b]) => part(cincin(1, 0.05, 60), lipat, { p: [x, 0.69, 0], r: [0, R90, 0], s: [b - 0.012, a - 0.012, 0.45] })), part(cincin(1, 0.06, 40), lipat, { p: [0.63, 0.74, 0], r: [0, R90, 0], s: [0.2, 0.22, 0.5] }),
    ...pipa([[0.58, 0.76, 0], [0.8, 0.72, 0], [0.98, 0.6, 0]], (t) => 0.225 - 0.06 * t, () => '#8b8d90', 16, 20), part(bola(32, 22), kulit, { p: [1.03, 0.58, 0], s: [0.25, 0.155, 0.145], r: [0, 0, -0.35] }), part(bola(20, 14), '#94969a', { p: [1.2, 0.48, 0], s: [0.08, 0.085, 0.105] }),
    part(new THREE.ConeGeometry(0.062, 0.24, 18), (v) => gradasi('#5b5247', '#b9ab93', v.y * 3 + 0.4), { p: [1.18, 0.68, 0], r: [0, 0, 0.12] }), ...mata(1.06, 0.66, 0.128, 0.02),
    ...dua((k) => [part(bola(16, 12), '#85878b', { p: [0.8, 0.95, k * 0.12], s: [0.035, 0.09, 0.055], r: [k * 0.3, 0, -0.1] }), part(bola(12, 8), '#c9a8a2', { p: [0.822, 0.95, k * 0.125], s: [0.022, 0.062, 0.035], r: [k * 0.3, 0, -0.1] }), part(bola(8, 6), '#2b2b2d', { p: [1.262, 0.505, k * 0.045], s: 0.013 })]),
    ...kaki([0.42, -0.45], 0.19, 0.55, 0.105, '#7f8185', '#4d4e52'), ...lekuk([[-0.76, 0.78, 0], [-0.84, 0.6, 0.02], [-0.83, 0.42, 0.02]], 0.018, '#7a7c80', 10),
  ];
};
export const anoa = (): Geo => {
  const c: Pola = (v) => gradasi('#33231a', '#6d4c36', v.y * 0.5 + 0.5);
  return [
    part(bola(40, 28), c, { p: [0, 0.7, 0], s: [0.56, 0.28, 0.24] }), part(bola(32, 22), c, { p: [0.36, 0.74, 0], s: [0.26, 0.27, 0.22] }), part(bola(32, 22), c, { p: [-0.4, 0.71, 0], s: [0.24, 0.26, 0.225] }),
    ...pipa([[0.48, 0.82, 0], [0.66, 0.95, 0], [0.78, 1.03, 0]], (t) => 0.17 - 0.06 * t, () => '#573b2a', 12, 16), part(bola(26, 18), c, { p: [0.87, 1.02, 0], s: [0.17, 0.115, 0.105], r: [0, 0, -0.35] }), part(bola(18, 12), '#3a2a22', { p: [1.0, 0.94, 0], s: [0.065, 0.055, 0.07] }), part(bola(10, 8), '#f4ead9', { p: [0.82, 0.93, 0.075], s: [0.035, 0.025, 0.02] }),
    ...mata(0.9, 1.07, 0.092, 0.02), ...dua((k) => [...pipa([[0.8, 1.12, k * 0.05], [0.66, 1.25, k * 0.08], [0.5, 1.34, k * 0.09]], (t) => 0.034 * (1 - 0.85 * t), (t) => gradasi('#2a2320', '#6a5d52', t), 14, 10), part(bola(12, 8), '#4a3325', { p: [0.74, 1.08, k * 0.14], s: [0.03, 0.035, 0.075] })]),
    ...[0.36, -0.38].flatMap((x) => dua((k) => [...pipa([[x, 0.62, k * 0.13], [x - 0.02, 0.34, k * 0.135], [x, 0.06, k * 0.135]], (t) => 0.082 - 0.038 * t, (t) => (t > 0.62 && t < 0.86 ? '#f4ead9' : '#3b281d'), 22, 12), part(silinder(0.05, 0.058, 0.07, 14), '#1d1714', { p: [x + 0.01, 0.035, k * 0.135] })])),
    ...lekuk([[-0.62, 0.8, 0], [-0.7, 0.6, 0.01], [-0.69, 0.38, 0.01]], 0.017, '#4a3325', 10), part(bola(8, 6), '#1d1714', { p: [-0.69, 0.36, 0.01], s: [0.028, 0.06, 0.028] }),
  ];
};
export const babirusa = (): Geo => {
  const c: Pola = (v) => gradasi('#6e6359', '#ad9f92', v.y * 0.5 + 0.55 + 0.06 * Math.sin(v.x * 32 + v.y * 9));
  return [
    part(bola(44, 30), c, { p: [0, 0.6, 0], s: [0.56, 0.3, 0.26] }), part(bola(32, 22), c, { p: [0.36, 0.6, 0], s: [0.26, 0.27, 0.235] }), part(bola(32, 22), c, { p: [-0.38, 0.6, 0], s: [0.24, 0.28, 0.24] }),
    ...pipa([[0.5, 0.63, 0], [0.7, 0.63, 0], [0.9, 0.54, 0], [1.08, 0.46, 0]], (t) => 0.19 - 0.115 * t, () => '#988a7d', 20, 18), part(silinder(0.075, 0.068, 0.04, 20), '#c79a92', { p: [1.12, 0.445, 0], r: [0, 0, R90 - 0.4] }), ...dua((k) => [part(bola(8, 6), '#4a3530', { p: [1.142, 0.44, k * 0.026], s: 0.013 })]),
    ...mata(0.8, 0.71, 0.112, 0.019),
    // upper tusks grow through the snout and curl back, lower ones stand beside it
    ...dua((k) => [...pipa([[0.93, 0.6, k * 0.05], [0.97, 0.8, k * 0.075], [0.88, 0.95, k * 0.09], [0.75, 0.93, k * 0.085], [0.72, 0.84, k * 0.075]], (t) => 0.024 * (1 - 0.7 * t), () => '#f5ecd6', 26, 10), ...pipa([[0.98, 0.44, k * 0.09], [0.99, 0.58, k * 0.125], [0.92, 0.7, k * 0.14]], (t) => 0.02 * (1 - 0.7 * t), () => '#f5ecd6', 14, 8), part(bola(12, 8), '#8d7f73', { p: [0.64, 0.8, k * 0.12], s: [0.035, 0.07, 0.045], r: [k * 0.4, 0, -0.2] })]),
    ...kaki([0.36, -0.38], 0.14, 0.45, 0.056, '#8a7c70', '#3d342e'), ...lekuk([[-0.61, 0.68, 0], [-0.7, 0.56, 0.03], [-0.68, 0.42, 0.05]], 0.014, '#7d6f64', 8),
  ];
};
/** Tree kangaroo on a slanting branch. */
export const kanguruPohon = (): Geo => {
  const c: Pola = (v) => (v.z > 0.2 && Math.abs(v.y) < 0.8 && v.x > 0.2 ? '#f0d9ac' : gradasi('#8f5223', '#d2914a', v.y * 0.5 + 0.55));
  return [
    ...pipa([[-0.75, 0.02, 0], [-0.2, 0.32, 0], [0.5, 0.52, 0], [0.95, 0.9, 0]], (t) => 0.105 - 0.035 * t, (t) => gradasi('#6d4a2c', '#92683f', t), 24, 14), ...pipa([[0.42, 0.5, 0], [0.62, 0.42, 0.22], [0.86, 0.5, 0.32]], (t) => 0.045 - 0.02 * t, () => '#7e5834', 12, 8), pelepah([0.86, 0.5, 0.32], 0.4, 0.34, 0.16, 0.12, 0.09, '#3d8a42', '#8cca60'), pelepah([0.95, 0.9, 0], -0.5, 0.36, 0.2, 0.12, 0.09, '#3d8a42', '#8cca60'), pelepah([0.95, 0.9, 0], 0.9, 0.32, 0.24, 0.1, 0.09, '#3d8a42', '#8cca60'),
    part(bola(40, 30), c, { p: [0.02, 0.74, 0], s: [0.25, 0.32, 0.22], r: [0, 0, -0.25] }), part(bola(32, 24), c, { p: [-0.06, 0.6, 0], s: [0.24, 0.22, 0.24] }), part(bola(28, 20), c, { p: [0.17, 1.12, 0], s: [0.155, 0.14, 0.135] }), part(bola(18, 12), '#e6c08a', { p: [0.31, 1.08, 0], s: [0.09, 0.066, 0.068] }), part(bola(10, 8), '#3a241b', { p: [0.395, 1.1, 0], s: [0.025, 0.022, 0.03] }), ...mata(0.27, 1.16, 0.088, 0.021),
    ...dua((k) => [part(bola(14, 10), '#a4632d', { p: [0.1, 1.25, k * 0.1], s: [0.03, 0.065, 0.045] }), ...pipa([[0.14, 0.92, k * 0.14], [0.34, 0.78, k * 0.14], [0.42, 0.6, k * 0.06]], (t) => 0.056 - 0.012 * t, (t) => (t > 0.8 ? '#4a2c18' : '#c07f3c'), 14, 10), ...pipa([[-0.02, 0.56, k * 0.17], [0.2, 0.62, k * 0.2], [0.14, 0.42, k * 0.1]], (t) => 0.085 - 0.03 * t, (t) => (t > 0.82 ? '#4a2c18' : '#a86a30'), 14, 10)]),
    ...pipa([[-0.22, 0.52, 0], [-0.42, 0.3, 0.1], [-0.5, 0.02, 0.18], [-0.46, -0.0, 0.42], [-0.28, 0.04, 0.52]], (t) => 0.062 - 0.018 * t, (t) => gradasi('#a86a30', '#ecc98d', t), 30, 12),
  ];
};
/** Komodo dragon with a long tail and a forked tongue. */
export const komodo = (): Geo => {
  const c = (t: number) => gradasi('#6b6250', '#9d917a', 0.5 + 0.5 * Math.sin(t * 60));
  return [
    ...pipa([[0.62, 0.36, 0], [0.4, 0.34, 0], [0, 0.32, 0], [-0.4, 0.3, 0], [-0.75, 0.2, 0.06], [-1.15, 0.1, 0.22], [-1.55, 0.05, 0.12]], (t) => (t < 0.35 ? 0.13 + 0.09 * Math.sin((t / 0.35) * R90) : 0.22 * (1 - (t - 0.35) / 0.65) ** 1.1 + 0.012), c, 80, 20),
    ...pipa([[0.58, 0.37, 0], [0.8, 0.45, 0], [0.96, 0.46, 0]], (t) => 0.135 - 0.02 * t, () => '#867b66', 14, 16), part(bola(30, 20), (v) => gradasi('#6b6250', '#a89b83', v.y * 0.5 + 0.5), { p: [1.06, 0.46, 0], s: [0.21, 0.095, 0.115] }), ...mata(1.1, 0.52, 0.088, 0.018), ...lekuk([[1.13, 0.43, 0.1], [1.26, 0.435, 0], [1.13, 0.43, -0.1]], 0.007, '#4a4234', 10),
    ...lekuk([[1.24, 0.43, 0], [1.36, 0.42, 0]], 0.009, '#e8c93f', 4), ...dua((k) => lekuk([[1.36, 0.42, 0], [1.46, 0.4, k * 0.045]], 0.006, '#e8c93f', 4)),
    ...([[0.42, 0.1], [-0.42, -0.06]] as const).flatMap(([x, d]) => dua((k) => [...pipa([[x, 0.33, k * 0.14], [x + d * 0.4, 0.27, k * 0.36], [x + d, 0.05, k * 0.4]], (t) => 0.085 - 0.03 * t, () => '#7a705c', 14, 12), part(bola(14, 8), '#6b6250', { p: [x + d + 0.05, 0.035, k * 0.42], s: [0.09, 0.035, 0.06] }), ...[-1, 0, 1].map((q) => part(new THREE.ConeGeometry(0.012, 0.06, 6), '#2f2a22', { p: [x + d + 0.15, 0.03, k * 0.42 + q * 0.035], r: [0, 0, -R90] }))])),
  ];
};

/* ------------------------------------------------- birds */
const kakiBurung = (x: number, z: number, h: number, r: number, c: string): Geo => dua((k) => [...batang([x, 0.03, k * z], [x - 0.02, h, k * z], r, c), ...[-0.5, 0, 0.5].flatMap((f) => batang([x, 0.02, k * z], [x + Math.cos(f) * r * 5.5, 0.012, k * z + Math.sin(f) * r * 5.5], r * 0.7, c))]);
export const maleo = (): Geo => [
  part(bola(36, 26), (v) => (v.y < -0.1 - v.x * 0.35 ? '#f6c9bd' : gradasi('#15171c', '#353a44', v.y * 0.5 + 0.5)), { p: [0, 0.62, 0], s: [0.36, 0.25, 0.22], r: [0, 0, 0.25] }), ...pipa([[0.24, 0.72, 0], [0.36, 0.92, 0], [0.38, 1.1, 0]], (t) => 0.105 - 0.05 * t, (t) => (t > 0.45 ? '#e9c7a8' : '#1d2026'), 14, 14),
  part(bola(24, 18), '#e9b48f', { p: [0.41, 1.16, 0], s: [0.09, 0.08, 0.072] }), part(bola(20, 14), '#23262c', { p: [0.36, 1.26, 0], s: [0.075, 0.075, 0.055] }), part(new THREE.ConeGeometry(0.034, 0.13, 12), '#e8d8b4', { p: [0.53, 1.14, 0], r: [0, 0, -R90 - 0.15] }), ...mata(0.44, 1.18, 0.062, 0.016),
  ...[-0.12, -0.04, 0.04, 0.12].map((z) => part(bola(16, 10), '#1b1e24', { p: [-0.46, 0.68 + Math.abs(z) * 0.3, z], s: [0.23, 0.045, 0.04], r: [0, z * 1.6, -0.5] })), ...dua((k) => [part(bola(24, 14), (v) => gradasi('#101216', '#3b414d', v.y + 0.5), { p: [-0.06, 0.66, k * 0.18], s: [0.29, 0.15, 0.06], r: [0, 0, 0.2] })]), ...kakiBurung(0.02, 0.09, 0.42, 0.024, '#8d6f69'),
];
/** Bird-of-paradise on a twig: long plumes flow down behind it. */
export const cenderawasih = (): Geo => [
  ...pipa([[-0.5, 0.42, 0.02], [0, 0.5, 0], [0.55, 0.66, 0]], () => 0.045, () => '#7a5635', 14, 10), ...pipa([[0.05, 0, 0], [0.02, 0.25, 0], [0, 0.5, 0]], (t) => 0.06 - 0.01 * t, () => '#6d4a2c', 10, 10), pelepah([0.55, 0.66, 0], 0.5, 0.3, 0.16, 0.1, 0.08, '#3d8a42', '#8cca60'), pelepah([0.55, 0.66, 0], -0.7, 0.28, 0.2, 0.1, 0.08, '#3d8a42', '#8cca60'),
  part(bola(32, 24), (v) => gradasi('#5a2416', '#8f4226', v.y * 0.5 + 0.5), { p: [0.02, 0.78, 0], s: [0.24, 0.16, 0.14], r: [0, 0, 0.65] }), part(bola(26, 18), (v) => (v.x > 0.25 && v.y < 0.15 ? '#1f8a4c' : '#f2c62f'), { p: [0.2, 1.0, 0], s: [0.105, 0.1, 0.092] }), part(new THREE.ConeGeometry(0.028, 0.14, 12), '#9fb3c4', { p: [0.36, 1.0, 0], r: [0, 0, -R90] }), ...mata(0.27, 1.03, 0.07, 0.016),
  ...dua((k) => [part(bola(24, 14), '#6b2d1a', { p: [-0.06, 0.74, k * 0.12], s: [0.23, 0.085, 0.035], r: [0, 0, 0.7] }), ...batang([0.03, 0.5, k * 0.05], [0.03, 0.64, k * 0.05], 0.014, '#8d7a68')]),
  ...Array.from({ length: 22 }, (_, i) => {
    const [a, b] = [acak(i, 1) - 0.5, acak(i, 2)];
    return pipa([[-0.08, 0.72, a * 0.16], [-0.32 - b * 0.12, 0.78 - b * 0.12, a * 0.42], [-0.62 - b * 0.2, 0.52 - b * 0.12, a * 0.75], [-0.78 - b * 0.22, 0.14 + b * 0.1, a * 0.85]], (t) => 0.022 * (1 - 0.6 * t), (t) => gradasi('#f4bd22', '#fff6d8', t * 1.15), 16, 6);
  }).flat(),
];
export const kasuari = (): Geo => [
  part(bola(44, 30), (v) => gradasi('#0e0f13', '#3a3d46', v.y * 0.5 + 0.5 + 0.14 * Math.sin(v.x * 30 + v.z * 17)), { p: [-0.05, 0.86, 0], s: [0.48, 0.32, 0.29], r: [0, 0, 0.12] }),
  ...Array.from({ length: 34 }, (_, i) => { const [f, q] = [acak(i, 5) * TAU, acak(i, 6)]; const [x, z] = [-0.1 + Math.cos(f) * 0.4, Math.sin(f) * 0.25]; return pipa([[x * 0.9, 0.86, z * 0.9], [x * 1.08 - 0.04, 0.68, z * 1.12], [x * 1.05 - 0.08, 0.46 + q * 0.1, z * 1.05]], (t) => 0.026 * (1 - 0.7 * t), () => (i % 3 ? '#17191e' : '#2a2d35'), 8, 5); }).flat(),
  ...pipa([[0.3, 0.98, 0], [0.46, 1.16, 0], [0.48, 1.42, 0], [0.55, 1.58, 0]], (t) => 0.13 - 0.07 * t, (t) => (t > 0.3 ? gradasi('#1c50b8', '#3f8fe0', (t - 0.3) * 1.6) : '#1b1d23'), 24, 16), part(bola(24, 18), '#3f8fe0', { p: [0.59, 1.63, 0], s: [0.1, 0.075, 0.07] }), part(new THREE.ConeGeometry(0.045, 0.2, 14), '#2b2b2e', { p: [0.74, 1.6, 0], r: [0, 0, -R90 - 0.12] }),
  part(bola(24, 18), (v) => gradasi('#6b5232', '#b1905c', v.y * 0.5 + 0.5), { p: [0.55, 1.77, 0], s: [0.1, 0.15, 0.035], r: [0, 0, 0.25] }), ...mata(0.63, 1.655, 0.058, 0.018), ...dua((k) => [part(bola(12, 10), '#d9342b', { p: [0.56, 1.3, k * 0.03], s: [0.035, 0.1, 0.03] })]),
  ...dua((k) => [...pipa([[0, 0.72, k * 0.13], [-0.1, 0.42, k * 0.14], [0.02, 0.04, k * 0.14]], (t) => 0.085 - 0.045 * t, (t) => (t > 0.25 ? '#8b8a7a' : '#1b1d23'), 18, 12), ...[-0.45, 0, 0.45].flatMap((f) => batang([0.02, 0.03, k * 0.14], [0.02 + Math.cos(f) * 0.17, 0.02, k * 0.14 + Math.sin(f) * 0.17], 0.022, '#7b7a6b'))]),
];
/** Hornbill sitting: black, white tail, large yellow bill with its casque. */
export const enggang = (): Geo => [
  part(bola(30, 22), (v) => gradasi('#101216', '#333843', v.y * 0.5 + 0.5), { p: [0, 0.34, 0], s: [0.2, 0.3, 0.17], r: [0, 0, -0.35] }), part(bola(22, 16), '#16181d', { p: [0.16, 0.72, 0], s: [0.12, 0.12, 0.1] }), ...pipa([[0.08, 0.5, 0], [0.15, 0.68, 0]], () => 0.095, () => '#f3ead6', 6, 12),
  ...pipa([[0.24, 0.73, 0], [0.42, 0.72, 0], [0.56, 0.62, 0]], (t) => 0.062 * (1 - 0.75 * t), (t) => gradasi('#e8452f', '#f7cf4a', t * 2.2), 14, 12), ...pipa([[0.2, 0.81, 0], [0.34, 0.84, 0], [0.42, 0.9, 0]], (t) => 0.045 * (1 - 0.5 * t), () => '#ee6a2b', 10, 10), ...mata(0.22, 0.76, 0.08, 0.018),
  part(bola(20, 10), (v) => (Math.abs(v.x) < 0.3 ? '#17191e' : '#f6f2e8'), { p: [-0.26, 0.02, 0], s: [0.33, 0.035, 0.09], r: [0, 0, 0.95] }), ...dua((k) => [part(bola(22, 12), '#1b1e25', { p: [-0.05, 0.34, k * 0.14], s: [0.13, 0.27, 0.05], r: [0, 0, -0.45] })]),
];
/** White egret. */
export const kuntul = (): Geo => [
  part(bola(30, 22), (v) => gradasi('#dfe4e8', '#ffffff', v.y * 0.5 + 0.6), { p: [0, 0.72, 0], s: [0.3, 0.16, 0.13], r: [0, 0, 0.25] }), part(bola(18, 10), '#eef1f3', { p: [-0.3, 0.64, 0], s: [0.16, 0.05, 0.08], r: [0, 0, 0.35] }), ...pipa([[0.22, 0.8, 0], [0.4, 0.92, 0], [0.26, 1.12, 0], [0.38, 1.34, 0]], (t) => 0.062 - 0.03 * t, () => '#fbfcfc', 26, 12),
  part(bola(18, 12), '#ffffff', { p: [0.42, 1.36, 0], s: [0.075, 0.045, 0.045] }), part(new THREE.ConeGeometry(0.018, 0.24, 10), '#e9b32f', { p: [0.6, 1.35, 0], r: [0, 0, -R90 - 0.05] }), ...mata(0.45, 1.375, 0.036, 0.011), ...kakiBurung(0.0, 0.05, 0.62, 0.014, '#33363b'),
];

/* ------------------------------------------------- animals of coast and sea */
export const kepiting = (): Geo => [
  part(bola(28, 18), (v) => gradasi('#a83a1d', '#ee7a42', v.y + 0.4), { p: [0, 0.2, 0], s: [0.21, 0.12, 0.29] }), ...dua((k) => [
    ...batang([0.13, 0.28, k * 0.09], [0.16, 0.39, k * 0.1], 0.013, '#a83a1d'), part(bola(10, 8), '#1b1512', { p: [0.16, 0.41, k * 0.1], s: 0.028 }),
    ...pipa([[0.1, 0.2, k * 0.24], [0.26, 0.26, k * 0.38], [0.4, 0.24, k * 0.28]], () => 0.036, () => '#cf5227', 12, 8), part(bola(18, 12), '#ee7a42', { p: [0.46, 0.26, k * 0.22], s: [0.12, 0.075, 0.08], r: [0, k * 0.5, 0] }), part(new THREE.ConeGeometry(0.03, 0.15, 8), '#fbe3cf', { p: [0.57, 0.29, k * 0.14], r: [0, k * 0.8, -R90] }), part(new THREE.ConeGeometry(0.026, 0.13, 8), '#fbe3cf', { p: [0.55, 0.22, k * 0.21], r: [0, k * 0.4, -R90] }),
    ...[-0.13, -0.04, 0.06].flatMap((x) => lekuk([[x, 0.19, k * 0.25], [x * 1.7, 0.27, k * 0.44], [x * 2.3, 0.02, k * 0.55]], 0.021, '#cf5227', 10)),
  ]),
];
export const penyu = (): Geo => [
  part(bola(44, 28), (v) => { const f = Math.atan2(v.z, v.x); return Math.abs(Math.sin(f * 4)) < 0.16 || Math.abs(Math.hypot(v.x, v.z) - 0.55) < 0.05 ? '#3f5a2e' : gradasi('#5c7a3d', '#a3b36a', v.y); }, { p: [0, 0.1, 0], s: [0.46, 0.17, 0.37] }), part(bola(30, 14), '#ead9a6', { p: [0, 0.07, 0], s: [0.42, 0.09, 0.33] }),
  ...pipa([[0.4, 0.1, 0], [0.55, 0.14, 0]], () => 0.075, () => '#8a9a5b', 6, 12), part(bola(22, 16), (v) => gradasi('#6e7f45', '#b8c287', v.y * 0.5 + 0.4), { p: [0.62, 0.15, 0], s: [0.12, 0.09, 0.09] }), ...mata(0.68, 0.18, 0.07, 0.018),
  ...dua((k) => [part(bola(24, 10), (v) => gradasi('#5c7a3d', '#b8c287', v.x + 0.5), { p: [0.3, 0.06, k * 0.52], s: [0.13, 0.03, 0.34], r: [k * 0.25, -k * 0.65, 0] }), part(bola(18, 8), '#7f9150', { p: [-0.42, 0.05, k * 0.28], s: [0.16, 0.028, 0.09], r: [0, k * 0.6, 0] })]),
];
export const anemon = (): Geo => [
  part(bola(24, 12), '#8f4f9b', { p: [0, 0.1, 0], s: [0.3, 0.14, 0.3] }),
  ...Array.from({ length: 30 }, (_, i) => { const [f, r] = [i * 2.4, 0.06 + 0.23 * Math.sqrt((i + 0.5) / 30)]; const [x, z] = [Math.cos(f) * r, Math.sin(f) * r]; return pipa([[x, 0.14, z], [x * 1.25, 0.34, z * 1.25], [x * 1.55 + 0.04, 0.5 - r * 0.35, z * 1.55]], (t) => 0.034 - 0.008 * t, (t) => (t > 0.8 ? '#ffe3f1' : gradasi('#c668a8', '#f2a6cf', t)), 8, 7); }).flat(),
];
/** Clown fish: orange with white bands, along +x. */
export const ikanBadut = (): Geo => [
  part(bola(96, 30).rotateZ(R90), (v) => { const w = [0.52, -0.05, -0.68].some((c) => Math.abs(v.x - c) < 0.12); const h = [0.52, -0.05, -0.68].some((c) => Math.abs(v.x - c) < 0.16); return w ? '#fffdf8' : h ? '#2a1c17' : '#f27a24'; }, { s: [0.27, 0.16, 0.085] }),
  ...dua((k) => [part(bola(12, 8), '#f27a24', { p: [0.04, -0.02, k * 0.1], s: [0.06, 0.045, 0.02], r: [0, k * 0.5, 0] })]), part(bola(16, 10), '#f27a24', { p: [-0.33, 0, 0], s: [0.08, 0.1, 0.02] }), part(bola(16, 10), '#f27a24', { p: [-0.02, 0.15, 0], s: [0.14, 0.06, 0.018] }), part(bola(12, 8), '#f27a24', { p: [-0.08, -0.14, 0], s: [0.08, 0.05, 0.016] }), ...mata(0.19, 0.035, 0.062, 0.02),
];
export const sapi = (perah = true): Geo => {
  const c: Pola = (v) => (perah ? (Math.sin(v.x * 4.6 + 1.1) * Math.cos(v.y * 3.1 + v.z * 1.2) > 0.18 ? '#26272b' : '#fbfaf6') : gradasi('#a4622f', '#d9995c', v.y * 0.5 + 0.5));
  const d = perah ? '#fbfaf6' : '#c07c43';
  return [
    part(bola(52, 34), c, { p: [0, 0.78, 0], s: [0.62, 0.31, 0.27] }), part(bola(36, 24), c, { p: [0.4, 0.8, 0], s: [0.26, 0.3, 0.25] }), part(bola(36, 24), c, { p: [-0.44, 0.8, 0], s: [0.25, 0.3, 0.26] }), ...pipa([[0.55, 0.9, 0], [0.74, 1.02, 0], [0.84, 1.07, 0]], (t) => 0.17 - 0.05 * t, () => d, 10, 16),
    part(bola(28, 20), perah ? '#26272b' : '#c07c43', { p: [0.93, 1.07, 0], s: [0.18, 0.13, 0.12], r: [0, 0, -0.35] }), part(bola(14, 10), '#fbfaf6', { p: [0.98, 1.13, 0], s: [0.09, 0.07, 0.045], r: [0, 0, -0.5] }), part(bola(20, 14), '#eab4a6', { p: [1.07, 0.98, 0], s: [0.075, 0.065, 0.09] }), ...mata(0.96, 1.12, 0.105, 0.021),
    ...dua((k) => [part(bola(14, 10), perah ? '#26272b' : '#a4622f', { p: [0.82, 1.12, k * 0.18], s: [0.035, 0.045, 0.1], r: [k * 0.3, 0, 0] }), ...pipa([[0.85, 1.18, k * 0.06], [0.86, 1.27, k * 0.1], [0.9, 1.33, k * 0.09]], (t) => 0.024 * (1 - 0.7 * t), () => '#e8dcc3', 8, 8), part(bola(6, 5), '#6d3f38', { p: [1.135, 0.99, k * 0.035], s: 0.012 })]),
    ...kaki([0.4, -0.42], 0.15, 0.64, 0.068, d, '#3a2f2a'), part(bola(20, 14), '#f0bdb0', { p: [-0.3, 0.49, 0], s: [0.15, 0.1, 0.12] }), ...lekuk([[-0.68, 0.92, 0], [-0.77, 0.7, 0.02], [-0.75, 0.42, 0.03]], 0.018, d, 10), part(bola(8, 6), '#26272b', { p: [-0.75, 0.38, 0.03], s: [0.035, 0.07, 0.035] }),
  ];
};
export const ayam = (a = '#a8562a', b = '#d98a49', anak = false): Geo => [
  part(bola(26, 18), (v) => gradasi(a, b, v.y * 0.5 + 0.5), { p: [0, 0.32, 0], s: [0.24, 0.18, 0.16] }), ...(anak ? [] : [-0.07, 0, 0.07].map((z) => part(bola(14, 10), gradasi(a, '#1d1a18', 0.5), { p: [-0.25, 0.46, z], s: [0.13, 0.07, 0.035], r: [0, 0, -0.8] }))), ...pipa([[0.14, 0.38, 0], [0.2, 0.55, 0]], (t) => 0.09 - 0.025 * t, () => b, 6, 12), part(bola(16, 12), b, { p: [0.22, 0.6, 0], s: 0.075 }),
  ...(anak ? [] : [0.18, 0.23, 0.28].map((x, i) => part(bola(8, 6), '#d9342b', { p: [x, 0.685 - i * 0.008, 0], s: [0.028, 0.035, 0.014] }))), ...(anak ? [] : [part(bola(8, 6), '#d9342b', { p: [0.29, 0.53, 0], s: [0.02, 0.035, 0.018] })]), part(new THREE.ConeGeometry(0.022, 0.075, 8), '#eab033', { p: [0.32, 0.6, 0], r: [0, 0, -R90] }), ...mata(0.255, 0.625, 0.055, 0.014),
  ...dua((k) => [part(bola(16, 10), a, { p: [-0.02, 0.33, k * 0.14], s: [0.15, 0.1, 0.035] })]), ...kakiBurung(0, 0.06, 0.2, 0.014, '#e0a02c'),
];
export const kelompokAyam = (): Geo => [...geser(ayam(), [-0.1, 0, -0.05], 1.25), ...geser(ayam('#e8b83a', '#fbe08a', true), [0.42, 0, 0.22], 0.62, 0.5), ...geser(ayam('#e8b83a', '#fbe08a', true), [0.22, 0, 0.42], 0.6, -0.4)];

/* ------------------------------------------------- flowers and trees */
export const rafflesia = (): Geo => [
  ...Array.from({ length: 5 }, (_, i) => (i * TAU) / 5 + 0.3).map((f) => part(bola(40, 20), (v) => (acak(Math.floor(v.x * 7 + 20), Math.floor(v.z * 7 + 20)) > 0.66 && v.y > 0 ? '#f0c4a4' : gradasi('#8f1f16', '#c9402a', v.x * 0.5 + 0.5)), { p: [Math.cos(f) * 0.52, 0.12, Math.sin(f) * 0.52], r: [0, -f, 0.16], s: [0.36, 0.065, 0.33] })),
  part(putar([[0.05, 0.08], [0.3, 0.09], [0.42, 0.18], [0.4, 0.31], [0.27, 0.34], [0.25, 0.29], [0.3, 0.2], [0.05, 0.14]], 44), (v) => (v.y > 0.28 ? '#e8987a' : Math.hypot(v.x, v.z) < 0.3 ? '#5a120e' : '#b5321f')), part(silinder(0.17, 0.12, 0.06, 28), '#e0913f', { p: [0, 0.2, 0] }), ...Array.from({ length: 12 }, (_, i) => part(new THREE.ConeGeometry(0.014, 0.08, 6), '#f3c77c', { p: [Math.cos(i * 2.4) * 0.035 * Math.sqrt(i), 0.26, Math.sin(i * 2.4) * 0.035 * Math.sqrt(i)] })),
];
export const jati = (): Geo => [
  ...pipa([[0, 0, 0], [0.02, 0.9, 0], [0, 1.75, 0]], (t) => 0.13 - 0.05 * t, (t) => gradasi('#a08a6c', '#c9b594', 0.5 + 0.5 * Math.sin(t * 30)), 20, 14), ...[0.5, 2.5, 4.4].flatMap((f, i) => pipa([[0, 1.15 + i * 0.12, 0], [Math.cos(f) * 0.3, 1.42 + i * 0.1, Math.sin(f) * 0.3], [Math.cos(f) * 0.48, 1.75, Math.sin(f) * 0.48]], (t) => 0.05 - 0.025 * t, () => '#b19c7c', 10, 8)),
  ...([[0, 2.0, 0, 0.42], [0.45, 1.78, 0.18, 0.3], [-0.42, 1.8, 0.12, 0.32], [0.05, 1.75, -0.42, 0.3], [0, 2.32, 0, 0.27]] as const).map(([x, y, z, r]) => rimbun([x, y, z], r, '#4c8038', '#a2c25c')),
  ...Array.from({ length: 24 }, (_, i) => { const f = i * 2.4; const h = 1.6 + (i % 6) * 0.14; const r = 0.42 + 0.1 * (i % 3); return pelepah([Math.cos(f) * r * 0.6, h, Math.sin(f) * r * 0.6], f, 0.36, 0.14, 0.14, 0.14, '#5d9440', '#b4cf6a'); }),
];
const bungaAnggrek = (p: V3, s: number, arah: number): Geo => {
  const g = [...[0, 1, 2, 3, 4].map((i) => part(bola(16, 8), (v) => gradasi('#7fae3f', '#d3e88f', v.x * 0.5 + 0.5), { p: [Math.cos(i * TAU / 5 + R90) * 0.13, Math.sin(i * TAU / 5 + R90) * 0.13, 0], r: [0, 0, i * TAU / 5 + R90], s: [0.14, 0.05, 0.018] })), part(bola(18, 12), (v) => (Math.abs(v.x) < 0.22 ? '#e8f0b8' : '#17130f'), { p: [0, -0.07, 0.05], s: [0.062, 0.1, 0.04], r: [0.45, 0, 0] }), part(bola(10, 8), '#cfe08a', { p: [0, 0.02, 0.045], s: [0.025, 0.045, 0.03] })];
  return geser(geser(g, [0, 0, 0], s, arah), p);
};
export const anggrekHitam = (): Geo => [
  part(bola(20, 14), '#6b9a3c', { p: [-0.12, 0.13, 0], s: [0.1, 0.16, 0.09] }), part(bola(20, 14), '#7fae45', { p: [0.1, 0.12, 0.05], s: [0.09, 0.14, 0.08] }), ...[2.7, 0.35, 1.7, -1.1].map((f, i) => pelepah([0, 0.2, 0], f, 0.75, 0.5, 0.24, 0.12, '#2f7535', i % 2 ? '#7fbf52' : '#5fa446')),
  ...pipa([[0, 0.2, 0], [0.02, 0.8, 0.05], [0.25, 1.2, 0.12], [0.62, 1.22, 0.16], [0.88, 1.02, 0.18]], () => 0.018, () => '#7ea04a', 30, 8), ...bungaAnggrek([0.1, 1.1, 0.16], 1.15, 0.1), ...bungaAnggrek([0.36, 1.26, 0.22], 1.2, 0.25), ...bungaAnggrek([0.62, 1.16, 0.26], 1.1, 0.35), ...bungaAnggrek([0.85, 0.98, 0.26], 0.95, 0.5), ...bungaAnggrek([-0.08, 0.86, 0.14], 0.95, -0.2),
];
/** Cut log; the axis runs along x. */
export const gelondong = (L: number, r: number, kulit: string, isi: string, inti: string): Geo => [
  part(silinder(r, r, L, 30), (v) => gradasi(kulit, '#000000', 0.12 + 0.12 * Math.sin(Math.atan2(v.z, v.x) * 13)), { r: [0, 0, R90] }), ...[-1, 1].flatMap((k) => [part(silinder(r * 0.93, r * 0.93, 0.02, 30), isi, { p: [(k * L) / 2, 0, 0], r: [0, 0, R90] }), ...[0.7, 0.45].map((q) => part(cincin(r * q, r * 0.028, 30), inti, { p: [k * (L / 2 + 0.01), 0, 0], r: [0, R90, 0] })), part(silinder(r * 0.22, r * 0.22, 0.03, 18), inti, { p: [(k * L) / 2, 0, 0], r: [0, 0, R90] })]),
];
export const cendana = (): Geo => [
  ...geser(batangPohon(0.8, 0.075), [-0.18, 0, -0.1]), ...([[0, 1.22, 0, 0.36], [-0.3, 1.04, 0.08, 0.26], [0.3, 1.06, 0.02, 0.27], [0, 1.02, -0.26, 0.25], [0.04, 1.5, 0, 0.24]] as const).map(([x, y, z, r]) => rimbun([x - 0.18, y, z - 0.1], r, '#4a7f45', '#a4c478')), ...geser(gelondong(0.62, 0.13, '#8a6238', '#e8bb74', '#b57c39'), [0.42, 0.14, 0.32], 1, 0.4),
];
export const cengkih = (): Geo => [
  ...batangPohon(0.55, 0.075), part(bola(48, 34), (v) => gradasi('#256b38', '#74b552', v.y * 0.5 + 0.5 + 0.2 * Math.sin(v.x * 12) * Math.sin(v.z * 11 + v.y * 7)), { p: [0, 1.12, 0], s: [0.46, 0.68, 0.46] }), part(new THREE.ConeGeometry(0.34, 0.6, 30, 4), (v) => gradasi('#3d8a42', '#8cca60', v.y + 0.4), { p: [0, 1.78, 0] }),
  ...Array.from({ length: 20 }, (_, i) => { const [f, h] = [i * 2.4, 0.72 + ((i * 0.7247) % 1) * 0.95]; const r = 0.45 * Math.sqrt(Math.max(0.1, 1 - ((h - 1.12) / 0.72) ** 2)); return [0, 1, 2].map((q) => part(bola(8, 6), q ? '#e4606a' : '#f3a08a', { p: [Math.cos(f + q * 0.13) * (r + 0.03), h + q * 0.035, Math.sin(f + q * 0.13) * (r + 0.03)], s: [0.024, 0.045, 0.024] })); }).flat(),
];
export const matoa = (): Geo => [
  ...batangPohon(0.95, 0.1), ...([[0, 1.55, 0, 0.5], [-0.42, 1.36, 0.08, 0.35], [0.42, 1.4, 0.05, 0.36], [0.04, 1.35, 0.36, 0.33], [0, 1.36, -0.36, 0.33], [0.06, 1.95, 0, 0.32]] as const).map(([x, y, z, r]) => rimbun([x, y, z], r, '#2d7238', '#7fbd55')),
  ...[[0.42, 1.12, 0.32], [-0.4, 1.1, 0.34], [0.02, 1.08, 0.6], [0.62, 1.24, -0.05]].flatMap(([x, y, z]) => [...batang([x, y + 0.2, z], [x, y, z], 0.012, '#7d5a34'), ...Array.from({ length: 6 }, (_, i) => part(bola(12, 9), i % 2 ? '#7a3b2c' : '#9a5238', { p: [x + Math.cos(i * 1.05) * 0.06, y - 0.02 - (i % 3) * 0.055, z + Math.sin(i * 1.05) * 0.06], s: [0.048, 0.054, 0.048] }))]),
];
/** Palm trunks of one unit system: `dasar` tells the look. */
const batangLurus = (h: number, r: number, warna: (t: number) => string, kasar = 0.08): Geo => pipa([[0, 0, 0], [0, h * 0.5, 0], [0, h, 0]], (t) => r * (1.18 - 0.25 * t) * (1 + kasar * Math.sin(t * h * 26)), warna, 60, 16);
export const sagu = (): Geo => [
  ...batangLurus(0.95, 0.19, (t) => gradasi('#6d5636', '#a08457', 0.5 + 0.5 * Math.sin(t * 26))), ...Array.from({ length: 13 }, (_, i) => pelepah([0, 0.95, 0], i * 2.4, 1.05, 0.95 - (i % 4) * 0.2, 0.42, 0.17, '#2c7a38', '#86c455', 0.32)), ...geser(gelondong(0.5, 0.19, '#6d5636', '#fff4e2', '#ecd5b4'), [0.55, 0.19, 0.5], 1, 0.6), part(bola(18, 8), '#fff9ee', { p: [0.9, 0.05, 0.62], s: [0.17, 0.08, 0.14] }),
];
export const lontarBatang = (h: number): Geo => batangLurus(h, 0.12, (t) => gradasi('#5d4c3c', '#8b7660', 0.5 + 0.5 * Math.sin(t * 60)), 0.05);
/** Fan leaves of the lontar palm. */
export const lontarDaun = (h: number): Geo =>
  Array.from({ length: 18 }, (_, i) => {
    const [f, e] = [i * 2.4, -0.45 + ((i * 0.7247) % 1) * 1.6];
    const g = new THREE.CircleGeometry(0.44, 20, R90 - 1.3, 2.6);
    const p = g.attributes.position;
    for (let j = 1; j < p.count; j++) p.setXYZ(j, p.getX(j) * (j % 2 ? 1 : 0.86), p.getY(j) * (j % 2 ? 1 : 0.86), j % 2 ? 0.05 : -0.03);
    g.computeVertexNormals();
    const y = new THREE.Vector3(Math.cos(f) * Math.cos(e), Math.sin(e), Math.sin(f) * Math.cos(e));
    const x = new THREE.Vector3(-Math.sin(f), 0, Math.cos(f));
    const m = new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)).setPosition(y.x * 0.34, h + 0.05 + y.y * 0.34, y.z * 0.34);
    return [part(g, (v) => gradasi('#3e7a45', '#a2c878', Math.hypot(v.x, v.y) * 2.2)).applyMatrix4(m), ...batang([0, h, 0], [y.x * 0.36, h + 0.05 + y.y * 0.36, y.z * 0.36], 0.018, '#8ba05a')];
  }).flat();
/** Mangrove on its stilt roots. */
export const bakau = (): Geo => [
  ...Array.from({ length: 11 }, (_, i) => { const f = i * 2.4; const r = 0.5 + 0.28 * ((i * 0.618) % 1); return pipa([[0, 0.95 - (i % 3) * 0.14, 0], [Math.cos(f) * r * 0.6, 0.72, Math.sin(f) * r * 0.6], [Math.cos(f) * r, -0.05, Math.sin(f) * r]], (t) => 0.05 - 0.018 * t, () => (i % 2 ? '#7a5638' : '#8d6745'), 14, 8); }).flat(),
  ...pipa([[0, 0.7, 0], [0.04, 1.3, 0], [0, 1.8, 0]], (t) => 0.105 - 0.04 * t, () => '#7a5638', 12, 12), ...([[0, 2.0, 0, 0.55], [-0.5, 1.8, 0.1, 0.4], [0.5, 1.84, 0.06, 0.42], [0.02, 1.75, 0.45, 0.38], [0, 1.78, -0.45, 0.38], [0.08, 2.4, 0, 0.36]] as const).map(([x, y, z, r]) => rimbun([x, y, z], r, '#2f7a44', '#7dc061')),
];
export const rumput = (n: number, w: number, d: number, a = '#b8963f', b = '#ecd27c', t = 0.55): Geo => Array.from({ length: n }, (_, i) => { const [x, z] = [(acak(i, 3) - 0.5) * w, (acak(i, 4) - 0.5) * d]; return [0, 1, 2, 3].map((q) => pelepah([x, 0, z], q * 1.7 + i, 0.2, t * (0.8 + 0.4 * acak(i, q)), 0.05, 0.025, a, b)); }).flat();

/* ------------------------------------------------- Modul 1: mangoes, rice, palms */
type Mangga = 'harumanis' | 'manalagi' | 'gedong';
const BUAH: Record<Mangga, { a: string; b: string; c: string; daging: string; s: V3 }> = {
  harumanis: { a: '#2c6b3a', b: '#5b9a57', c: '#8fbb86', daging: '#f7a823', s: [0.62, 0.4, 0.38] },
  manalagi: { a: '#6f9a45', b: '#a4c36c', c: '#cfdc9c', daging: '#f6cf52', s: [0.5, 0.4, 0.38] },
  gedong: { a: '#e8952a', b: '#f4b83f', c: '#d9452c', daging: '#f08a1f', s: [0.43, 0.42, 0.4] },
};
const bentukMangga = (w = 56, h = 40) => {
  const g = new THREE.SphereGeometry(1, w, h);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const k = 1 - 0.13 * x - 0.06 * x * x;
    p.setXYZ(i, x, p.getY(i) * k + 0.1 * (1 - x * x) * (x > 0 ? -0.6 : 0.4), p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
};
export const manggaUtuh = (id: Mangga): Geo => {
  const m = BUAH[id];
  return [
    part(bentukMangga(), (v) => (id === 'gedong' ? gradasi(m.b, m.c, Math.max(0, v.y * 0.7 - v.x * 0.5 + 0.25)) : gradasi(m.a, m.b, v.y * 0.5 + 0.5 + 0.12 * Math.sin(v.x * 21) * Math.sin(v.z * 19 + v.y * 13))), { p: [0, m.s[1], 0], s: m.s }),
    ...batang([-m.s[0] * 0.97, m.s[1] * 1.05, 0], [-m.s[0] * 1.18, m.s[1] * 1.35, 0.02], 0.026, '#7a5a35'),
  ];
};
/** Half a mango, its cut face up: skin, flesh and the flat stone all varieties share. */
export const manggaBelah = (id: Mangga): Geo => {
  const m = BUAH[id];
  const g = new THREE.SphereGeometry(1, 56, 24, 0, TAU, R90, R90);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 1 - 0.13 * p.getX(i); p.setXYZ(i, p.getX(i), p.getY(i), p.getZ(i) * k); }
  g.computeVertexNormals();
  const muka = (r: number, c: string, y: number) => { const f = new THREE.CircleGeometry(1, 56).rotateX(-R90); const q = f.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, q.getZ(i) * (1 - 0.13 * q.getX(i))); return part(f, c, { p: [0, y, 0], s: [m.s[0] * r, 1, m.s[2] * r] }); };
  return [part(g, gradasi(m.a, m.c, 0.4), { p: [0, m.s[2], 0], s: [m.s[0], m.s[2], m.s[2]] }), muka(1, gradasi(m.a, m.c, 0.5), m.s[2]), muka(0.945, m.daging, m.s[2] + 0.004), part(bola(32, 18), (v) => gradasi('#e2c184', '#f8e8bf', 0.5 + 0.5 * Math.sin(v.z * 24 + v.x * 3)), { p: [0.01, m.s[2], 0], s: [0.3, 0.05, 0.13] })];
};
export const daunMangga = (n: number, x = 0, y = 0.06, z = 0): Geo => Array.from({ length: n }, (_, i) => pelepah([x, y, z], i * 0.75 - 0.75 + 2.6, 0.85, 0.12, 0.06, 0.13, '#2f7a3a', '#74b552'));

type Padi = 'rojolele' | 'pandan' | 'merah';
const PADI: Record<Padi, { bulir: string; b2: string; beras: string; tinggi: number; r: number }> = { rojolele: { bulir: '#d9ac4b', b2: '#f1d58a', beras: '#fffdf6', tinggi: 1.6, r: 1.12 }, pandan: { bulir: '#e2be57', b2: '#f5e19a', beras: '#f4efd9', tinggi: 1.45, r: 1 }, merah: { bulir: '#a9632f', b2: '#d99a5c', beras: '#a8432f', tinggi: 1.35, r: 0.95 } };
/** One clump of rice with hanging ears. */
export const rumpunPadi = (id: Padi, s = 1): Geo => {
  const m = PADI[id];
  return geser([
    ...Array.from({ length: 9 }, (_, i) => pelepah([Math.cos(i) * 0.05, 0, Math.sin(i) * 0.05], i * 2.4, 0.62, m.tinggi * (0.45 + 0.1 * (i % 3)), 0.32, 0.045, '#5f9a3c', '#b9cf62')),
    ...Array.from({ length: 6 }, (_, i) => {
      const f = i * 1.05 + 0.3;
      const [dx, dz] = [Math.cos(f), Math.sin(f)];
      const h = m.tinggi * (0.86 + 0.07 * (i % 3));
      const jalur: V3[] = [[0, 0, 0], [dx * 0.1, h * 0.7, dz * 0.1], [dx * 0.3, h, dz * 0.3], [dx * 0.58, h * 0.84, dz * 0.58], [dx * 0.68, h * 0.6, dz * 0.68]];
      const c = new THREE.CatmullRomCurve3(jalur.map((q) => new THREE.Vector3(...q)));
      return [...pipa(jalur, (t) => 0.016 - 0.007 * t, () => '#a5b04c', 26, 6), ...Array.from({ length: 26 }, (_, j) => { const q = c.getPointAt(0.56 + (j / 26) * 0.43); const g = j * 2.4; return part(bola(8, 6), j % 3 ? m.bulir : m.b2, { p: [q.x + Math.cos(g) * 0.035, q.y - 0.01, q.z + Math.sin(g) * 0.035], s: [0.025 * m.r, 0.052, 0.025 * m.r], r: [Math.sin(g) * 0.5, 0, Math.cos(g) * -0.5] }); })];
    }).flat(),
  ], [0, 0, 0], s);
};
/** Bowl full of rice grains of this variety. */
export const mangkukBeras = (id: Padi): Geo => {
  const m = PADI[id];
  return [
    part(putar([[0.24, 0], [0.26, 0.05], [0.42, 0.14], [0.6, 0.36], [0.62, 0.4], [0.57, 0.38], [0.4, 0.2], [0.05, 0.14]], 48), (v) => (v.y > 0.34 ? '#26477d' : '#f7f8fa')), part(bola(36, 14), gradasi(m.beras, '#000000', 0.12), { p: [0, 0.32, 0], s: [0.55, 0.16, 0.55] }),
    ...Array.from({ length: 190 }, (_, i) => { const [f, r] = [i * 2.39996, 0.53 * Math.sqrt((i + 0.5) / 190)]; return part(bola(8, 6), i % 4 ? m.beras : gradasi(m.beras, '#8a7350', 0.17), { p: [Math.cos(f) * r, 0.33 + 0.155 * Math.sqrt(Math.max(0, 1 - (r / 0.55) ** 2)), Math.sin(f) * r], s: [(id === 'pandan' ? 0.044 : 0.056) , 0.021, (id === 'rojolele' ? 0.026 : 0.021)], r: [acak(i, 1) - 0.5, acak(i, 2) * TAU, acak(i, 3) - 0.5] }); }),
  ];
};
export const kelapaBatang = (): Geo => [...pipa([[0, 0, 0], [0.1, 1.2, 0], [0.32, 2.6, 0]], (t) => 0.13 * (1.3 - 0.55 * t) * (1 + 0.06 * Math.sin(t * 80)), (t) => gradasi('#8f6b45', '#b99468', 0.5 + 0.5 * Math.sin(t * 80)), 60, 14), ...[0.4, 1.7, 2.9, 4.2, 5.4].map((f) => part(bola(18, 14), (v) => gradasi('#5c8a32', '#a4c65a', v.y * 0.5 + 0.5), { p: [0.32 + Math.cos(f) * 0.21, 2.42, Math.sin(f) * 0.21], s: [0.15, 0.18, 0.15] }))];
export const kelapaDaun = (): Geo => Array.from({ length: 13 }, (_, i) => pelepah([0.32, 2.6, 0], i * 2.4, 1.35, 0.62 - (i % 4) * 0.2, 0.62, 0.2, '#2f8a3a', '#8cc95a', 0.3));
export const arenBatang = (): Geo => [
  ...batangLurus(2.1, 0.2, (t) => gradasi('#1e1a18', '#4a3f38', 0.5 + 0.5 * Math.sin(t * 90)), 0.1), ...Array.from({ length: 70 }, (_, i) => { const [f, h] = [i * 2.4, 0.35 + (i / 70) * 1.75]; const [x, z] = [Math.cos(f), Math.sin(f)]; return batang([x * 0.2, h, z * 0.2], [x * 0.33, h - 0.26, z * 0.33], 0.011, i % 2 ? '#1e1a18' : '#39302b'); }).flat(),
  ...[0.7, 2.6, 4.9].flatMap((f) => Array.from({ length: 5 }, (_, q) => { const [x, z] = [Math.cos(f + (q - 2) * 0.13), Math.sin(f + (q - 2) * 0.13)]; return [...lekuk([[x * 0.2, 1.75, z * 0.2], [x * 0.42, 1.72, z * 0.42], [x * 0.46, 1.1, z * 0.46]], 0.01, '#8a9a4a', 10), ...Array.from({ length: 6 }, (_, j) => part(bola(9, 7), j % 2 ? '#7da03c' : '#a3bf55', { p: [x * (0.455 + (j % 2) * 0.03), 1.62 - j * 0.095, z * (0.455 + (j % 2) * 0.03)], s: 0.042 }))]; }).flat()),
];
export const arenDaun = (): Geo => Array.from({ length: 11 }, (_, i) => pelepah([0, 2.1, 0], i * 2.4, 1.2, 1.15 - (i % 4) * 0.22, 0.4, 0.17, '#2a6b45', '#7fb27a', 0.34));
export const sawitBatang = (): Geo => [
  ...batangLurus(1.15, 0.27, () => '#5d4a35', 0.05), ...Array.from({ length: 60 }, (_, i) => { const [f, h] = [i * 2.4, 0.08 + (i / 60) * 1.05]; return part(kotak(0.13, 0.16, 0.1, 0.02), i % 2 ? '#7a6143' : '#6a5338', { p: [Math.cos(f) * 0.29, h, Math.sin(f) * 0.29], r: [0, -f, -0.45] }); }),
  ...[0.75, 2.2, 3.9, 5.3].flatMap((f) => geser(tandanSawit(), [Math.cos(f) * 0.38, 1.06, Math.sin(f) * 0.38], 0.5, -f)),
];
export const sawitDaun = (): Geo => Array.from({ length: 16 }, (_, i) => pelepah([0, 1.2, 0], i * 2.4, 1.35, 0.95 - (i % 5) * 0.2, 0.6, 0.19, '#256b33', '#79b94f', 0.34));
/** Bunch of oil palm fruit about 1 unit high. */
export const tandanSawit = (): Geo => [
  part(bola(24, 18), '#5a2c17', { p: [0, 0.42, 0], s: [0.34, 0.4, 0.34] }), ...Array.from({ length: 110 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 110; const [f, r] = [i * 2.39996, Math.sqrt(1 - y * y)]; return part(bola(9, 7), (v) => gradasi('#4a1812', i % 3 ? '#f0702a' : '#d9401f', 0.75 - v.y * 0.5), { p: [Math.cos(f) * r * 0.36, 0.42 + y * 0.42, Math.sin(f) * r * 0.36], s: [0.068, 0.082, 0.068] }); }), ...batang([0, 0.8, 0], [0, 1.02, 0], 0.07, '#a98a55'),
];
