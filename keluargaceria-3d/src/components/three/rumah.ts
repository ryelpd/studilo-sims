import { batang, bola, cincin, gradasi, kotak, lekuk, papan, part, pindah, pipa, putar, silinder, type Geo } from './model';
import { kursi, meja, nasi, ayam, sayur, piring, gelas, ranjang, semak } from './perabot';
import { bunga, pagar, pohon } from './taman';
import type { RuangId } from '../../math/keluarga';

/* The cut-open doll's house: two rooms downstairs, a bedroom under the roof, a yard beside it. */

export const LT = 2.75;
export interface Kamar { x: number; y: number; z: number; w: number; d: number; h: number }
/** Middle of the floor of every room. */
export const KAMAR: Record<RuangId, Kamar> = {
  tamu: { x: -4.75, y: 0.24, z: -2.1, w: 4.3, d: 3.1, h: 2.55 },
  makan: { x: -0.35, y: 0.24, z: -2.1, w: 4.3, d: 3.1, h: 2.55 },
  tidur: { x: -2.55, y: 0.24 + LT, z: -2.1, w: 5.2, d: 3.1, h: 2.5 },
  halaman: { x: 4.5, y: 0.21, z: -1.75, w: 4.9, d: 4.2, h: 2.6 },
};
const WARNA: Record<'tamu' | 'makan' | 'tidur', [dinding: string, lantai: string, lis: string]> = { tamu: ['#fbe3c0', '#c98f58', '#fff8ea'], makan: ['#d3ecd8', '#d8b083', '#fbfff8'], tidur: ['#d5def6', '#c79a6c', '#fafbff'] };
const ruang = (k: 'tamu' | 'makan' | 'tidur'): Geo => {
  const { x, y, z, w, d, h } = KAMAR[k];
  const [a, b, c] = WARNA[k];
  return pindah([
    part(kotak(w, 0.08, d, 0.01), b, { p: [0, -0.04, 0] }), ...Array.from({ length: 6 }, (_, i) => part(kotak(w, 0.012, 0.02, 0.003), gradasi(b, '#7a5230', 0.45), { p: [0, 0.004, -d / 2 + ((i + 0.5) * d) / 6] })),
    part(kotak(w, h, 0.1, 0.01), a, { p: [0, h / 2, -d / 2] }), part(kotak(w, 0.16, 0.05, 0.015), c, { p: [0, 0.08, -d / 2 + 0.07] }),
    ...[-1, 1].flatMap((s) => [part(kotak(0.1, h, d, 0.01), gradasi(a, '#b98a5a', 0.16), { p: [s * (w / 2 + 0.0), h / 2, 0] }), part(kotak(0.05, 0.16, d - 0.1, 0.015), c, { p: [s * (w / 2 - 0.07), 0.08, 0] })]),
  ], { p: [x, y, z] });
};
const genting = (w: number, d: number): Geo => {
  const [t, a] = [1.35, Math.atan2(1.35, w / 2 + 0.35)];
  const l = Math.hypot(1.35, w / 2 + 0.35) + 0.08;
  return [
    papan([[-w / 2 - 0.05, 0], [w / 2 + 0.05, 0], [0, t - 0.06]], 0.1, 0.01, '#d5def6', { p: [0, 0, -d / 2 + 0.05] }, true),
    ...[-1, 1].flatMap((s) => [part(kotak(l, 0.14, d + 0.3, 0.05), '#d9603f', { p: [(s * (w / 2 + 0.35)) / 2, t / 2 + 0.05, 0], r: [0, 0, -s * a] }), ...Array.from({ length: 5 }, (_, i) => part(silinder(0.045, 0.045, d + 0.32, 10), '#c24e30', { p: [s * ((w / 2 + 0.35) * (i + 0.7)) / 5.2, t * (1 - (i + 0.7) / 5.2) + 0.13, 0], r: [Math.PI / 2, 0, 0] }))]),
    part(silinder(0.1, 0.1, d + 0.34, 16), '#b9452a', { p: [0, t + 0.1, 0], r: [Math.PI / 2, 0, 0] }),
    part(silinder(0.36, 0.36, 0.08, 36), '#ffffff', { p: [0, 0.55, -d / 2 + 0.13], r: [Math.PI / 2, 0, 0] }), part(silinder(0.28, 0.28, 0.09, 36), '#a9dcf5', { p: [0, 0.55, -d / 2 + 0.14], r: [Math.PI / 2, 0, 0] }),
  ];
};
export const cangkangRumah = (): Geo => {
  const { tamu, makan, tidur } = KAMAR;
  const kiri = tamu.x - tamu.w / 2 - 0.1;
  const kanan = makan.x + makan.w / 2 + 0.1;
  const [L, X] = [kanan - kiri, (kanan + kiri) / 2];
  return [
    part(kotak(L + 0.3, 0.2, tamu.d + 0.4, 0.05), '#b0a697', { p: [X, 0.1, tamu.z] }), ...ruang('tamu'), ...ruang('makan'), ...ruang('tidur'),
    // ceiling of the ground floor, with a white edge
    part(kotak(L + 0.24, 0.16, tamu.d + 0.22, 0.03), '#fffaf0', { p: [X, tidur.y - 0.12, tamu.z] }),
    // low roofs beside the bedroom
    ...[-1, 1].map((s) => { const a = s < 0 ? kiri : kanan; const b = tidur.x + s * (tidur.w / 2 + 0.05); return part(kotak(Math.abs(a - b) + 0.34, 0.13, tamu.d + 0.3, 0.05), '#d9603f', { p: [(a + b) / 2 + s * 0.1, tidur.y + 0.2, tamu.z], r: [0, 0, -s * 0.24] }); }),
    ...pindah(genting(tidur.w, tidur.d), { p: [tidur.x, tidur.y + tidur.h, tidur.z] }),
    part(kotak(0.36, 1.0, 0.36, 0.04), '#c06a4a', { p: [tidur.x + 1.75, tidur.y + tidur.h + 0.95, tidur.z - 0.5] }), part(kotak(0.46, 0.12, 0.46, 0.04), '#fffaf0', { p: [tidur.x + 1.75, tidur.y + tidur.h + 1.47, tidur.z - 0.5] }),
  ];
};
const jendela = (x: number, y: number, w = 0.9, h = 0.95, tirai = '#f28b5b'): Geo => [
  part(kotak(w + 0.14, h + 0.14, 0.08, 0.02), '#ffffff', { p: [x, y, 0] }), part(kotak(w, h, 0.09, 0.01), (v) => gradasi('#a4d8f4', '#e9f8ff', v.y / h + 0.5), { p: [x, y, 0.005] }), part(kotak(0.05, h, 0.1, 0.01), '#ffffff', { p: [x, y, 0.01] }), part(kotak(w, 0.05, 0.1, 0.01), '#ffffff', { p: [x, y, 0.01] }),
  part(silinder(0.025, 0.025, w + 0.5, 10), '#a86f3d', { p: [x, y + h / 2 + 0.12, 0.1], r: [0, 0, Math.PI / 2] }), ...[-1, 1].flatMap((s) => [0, 1, 2].map((i) => part(silinder(0.05, 0.075, h + 0.18, 10), i % 2 ? tirai : gradasi(tirai, '#ffffff', 0.25), { p: [x + s * (w / 2 + 0.14 - i * 0.09), y, 0.1] }))),
];
const bingkai = (x: number, y: number, w: number, h: number): Geo => [part(kotak(w, h, 0.06, 0.02), '#a86f3d', { p: [x, y, 0] }), part(kotak(w - 0.1, h - 0.1, 0.07, 0.01), '#fff7e2', { p: [x, y, 0.004] })];
const keluargaKecil = (x: number, y: number, s: number): Geo => [[-0.17, 0.02, '#4a86c5', 1], [0.17, 0, '#c9578a', 0.94], [0, -0.06, '#e2483d', 0.7]].flatMap(([a, b, w, k]) => [part(bola(12, 8), '#d79f73', { p: [x + (a as number) * s, y + ((b as number) + 0.1 * (k as number)) * s, 0.045], s: [0.075 * s * (k as number), 0.08 * s * (k as number), 0.012] }), part(bola(12, 8), w as string, { p: [x + (a as number) * s, y + ((b as number) - 0.09) * s, 0.042], s: [0.1 * s * (k as number), 0.12 * s * (k as number), 0.01] })]);
export const sofa = (w = 1.5, warna = '#4fa3a0'): Geo => [
  part(kotak(w, 0.3, 0.7, 0.09), warna, { p: [0, 0.27, 0] }), part(kotak(w, 0.72, 0.24, 0.1), gradasi(warna, '#ffffff', 0.12), { p: [0, 0.58, -0.32], r: [-0.08, 0, 0] }), ...[-1, 1].map((s) => part(kotak(0.22, 0.5, 0.74, 0.1), gradasi(warna, '#103030', 0.12), { p: [s * (w / 2 + 0.04), 0.37, 0] })),
  ...[-1, 1].map((s) => part(kotak(0.36, 0.34, 0.13, 0.06), s < 0 ? '#ffd86b' : '#f2a0b8', { p: [s * (w / 2 - 0.26), 0.58, -0.12], r: [-0.25, 0, s * -0.12] })), ...[-1, 1].flatMap((s) => [-0.25, 0.25].map((z) => part(silinder(0.04, 0.03, 0.14, 10), '#7a4a2a', { p: [s * (w / 2 - 0.08), 0.07, z] }))),
];
const karpet = (rx: number, rz: number, a: string, b: string): Geo => [part(silinder(1, 1, 0.03, 56), b, { p: [0, 0.015, 0], s: [rx, 1, rz] }), part(silinder(1, 1, 0.032, 56), a, { p: [0, 0.018, 0], s: [rx * 0.86, 1, rz * 0.84] }), part(silinder(1, 1, 0.034, 56), b, { p: [0, 0.02, 0], s: [rx * 0.6, 1, rz * 0.56] })];
export const tanaman = (s = 1): Geo => pindah([part(putar([[0, 0], [0.16, 0], [0.22, 0.3], [0.24, 0.32], [0.19, 0.33], [0, 0.28]], 28), '#e8734f'), ...Array.from({ length: 9 }, (_, i) => { const a = i * 2.4; const l = 0.35 + (i % 3) * 0.14; return pipa([[0, 0.28, 0], [Math.cos(a) * l * 0.4, 0.28 + l * 0.9, Math.sin(a) * l * 0.4], [Math.cos(a) * l, 0.3 + l * (0.9 + (i % 2) * 0.3), Math.sin(a) * l]], (t) => 0.055 * Math.sin(Math.min(1, t * 0.92 + 0.1) * Math.PI) + 0.006, () => (i % 2 ? '#4f9a3c' : '#6cb84c'), 10, 7); }).flat()], { s });
const lampu = (x: number, y: number, z: number, warna: string): Geo => [...batang([x, y, z], [x, y - 0.42, z], 0.015, '#6b6862'), part(putar([[0, 0.2], [0.09, 0.2], [0.26, 0], [0.24, 0], [0.08, 0.17], [0, 0.17]], 30), warna, { p: [x, y - 0.6, z] }), part(bola(14, 10), '#fff3c4', { p: [x, y - 0.55, z], s: 0.08 })];
const buku3 = (x: number, y: number, z: number): Geo => ['#e2653f', '#4a90e2', '#ffd23f', '#5aa469', '#b06bc9'].map((w, i) => part(kotak(0.075, 0.24 + (i % 3) * 0.04, 0.2, 0.01), w, { p: [x + i * 0.085, y + 0.13 + (i % 3) * 0.02, z], r: [0, 0, i === 4 ? -0.18 : 0] }));
export const isiRuang: Record<RuangId, () => Geo> = {
  tamu: () => [
    ...pindah([...jendela(0.95, 1.55, 0.9, 0.95, '#f2a55b'), ...bingkai(-0.95, 1.72, 0.86, 0.66), ...keluargaKecil(-0.95, 1.72, 1.15)], { p: [0, 0, -1.47] }),
    ...pindah(sofa(1.5), { p: [-1.02, 0, -1.0] }), ...pindah(karpet(1.5, 0.85, '#f7dcc0', '#d9774f'), { p: [0.1, 0, 0.35] }), ...pindah(tanaman(0.95), { p: [1.75, 0, -1.1] }), ...lampu(0.1, 2.5, -0.5, '#f2a55b'),
    ...pindah([part(kotak(0.62, 0.42, 0.4, 0.04), '#b07c43', { p: [0, 0.21, 0] }), ...buku3(-0.16, 0.42, 0)], { p: [0.75, 0, -1.2] }),
  ],
  makan: () => [
    ...pindah([...jendela(-1.05, 1.6, 0.8, 0.85, '#5aa469'), part(kotak(1.7, 0.07, 0.3, 0.02), '#b07c43', { p: [0.95, 1.55, 0.15] }), ...['#e8654f', '#ffd23f', '#58b7c9', '#8a6fd0'].map((w, i) => part(putar([[0, 0], [0.1, 0], [0.11, 0.22], [0.08, 0.26], [0.09, 0.3], [0, 0.31]], 20), (v) => (v.y > 0.24 ? '#fffaf0' : w), { p: [0.35 + i * 0.38, 1.585, 0.16] }))], { p: [0, 0, -1.47] }),
    ...pindah([part(kotak(1.75, 0.86, 0.42, 0.04), '#fffaf0', { p: [0, 0.43, 0] }), part(kotak(1.82, 0.07, 0.5, 0.02), '#b07c43', { p: [0, 0.89, 0] }), ...[-0.44, 0.44].flatMap((x) => [part(kotak(0.78, 0.66, 0.03, 0.02), '#e6f3e8', { p: [x, 0.44, 0.215] }), part(bola(10, 8), '#c58a4a', { p: [x + (x < 0 ? 0.28 : -0.28), 0.5, 0.24], s: 0.03 })]), ...pindah([part(putar([[0, 0], [0.18, 0], [0.2, 0.2], [0.21, 0.22], [0, 0.24]], 28), '#e8654f'), part(bola(10, 8), '#3a3a3a', { p: [0, 0.26, 0], s: 0.035 })], { p: [0.4, 0.92, 0] })], { p: [0.95, 0, -1.22] }),
    ...pindah(meja(2.75, 0.82, 0.62), { p: [-0.25, 0, 0.18] }), ...[-1.3, -0.25, 0.8].flatMap((x, i) => pindah(kursi(['#4a90e2', '#f2a03b', '#e8659c'][i]), { p: [x, 0, -0.62] })),
    ...[-1.3, -0.25, 0.8].flatMap((x) => [...pindah(piring(0.24, '#ffffff'), { p: [x, 0.65, 0.22] }), ...pindah(nasi(0.11), { p: [x - 0.06, 0.69, 0.18] }), ...pindah(ayam(), { p: [x + 0.09, 0.69, 0.2], s: 0.72 }), ...pindah(sayur(), { p: [x + 0.01, 0.69, 0.32], s: 0.8 }), ...pindah(gelas('#a9dcf0'), { p: [x + 0.38, 0.655, 0.3], s: 0.85 })]),
    ...pindah([part(putar([[0, 0], [0.16, 0], [0.27, 0.17], [0.25, 0.17], [0.14, 0.04], [0, 0.04]], 32), '#e2a33a'), ...[[0, 0.17, 0, '#e8453c'], [0.12, 0.16, 0.05, '#ffd23f'], [-0.11, 0.16, 0.04, '#6bbf59'], [0.01, 0.16, 0.12, '#f28b30']].map(([a, b, c, w]) => part(bola(14, 10), w as string, { p: [a as number, b as number, c as number], s: 0.085 }))], { p: [-0.78, 0.65, 0.02], s: 0.85 }), ...lampu(-0.25, 2.5, 0, '#5aa469'),
  ],
  tidur: () => [
    ...pindah([...jendela(0.1, 1.55, 1.0, 0.95, '#8a6fd0'), part(kotak(1.15, 0.07, 0.3, 0.02), '#b07c43', { p: [1.75, 1.35, 0.15] }), ...buku3(1.35, 1.385, 0.15), ...bingkai(-1.75, 1.75, 0.62, 0.5), part(cincin(0.13, 0.03, 20), '#ffd23f', { p: [-1.75, 1.75, 0.045] })], { p: [0, 0, -1.47] }),
    ...pindah(ranjang(true), { p: [-1.05, 0, -0.35], s: 1.12 }), ...pindah(karpet(1.0, 0.62, '#fbe6ef', '#b9a3e3'), { p: [0.75, 0, 0.75] }),
    ...pindah([part(kotak(0.5, 0.56, 0.42, 0.04), '#b07c43', { p: [0, 0.28, 0] }), part(kotak(0.4, 0.2, 0.03, 0.02), '#e0b887', { p: [0, 0.38, 0.21] }), part(silinder(0.09, 0.11, 0.05, 20), '#fffaf0', { p: [-0.08, 0.585, -0.02] }), ...batang([-0.08, 0.6, -0.02], [-0.08, 0.84, -0.02], 0.015, '#c5ccd1'), part(silinder(0.1, 0.17, 0.2, 24), '#ffe08a', { p: [-0.08, 0.92, -0.02] }), ...pindah(gelas('#a9dcf0'), { p: [0.14, 0.56, 0.06], s: 0.8 })], { p: [0.45, 0, -1.15] }),
    ...pindah([part(kotak(0.95, 1.75, 0.5, 0.05), '#cf9f68', { p: [0, 0.88, 0] }), ...[-0.23, 0.23].flatMap((x) => [part(kotak(0.42, 1.55, 0.03, 0.02), '#e0b887', { p: [x, 0.9, 0.25] }), part(bola(10, 8), '#fffaf0', { p: [x * 0.25, 0.9, 0.285], s: 0.028 })])], { p: [1.95, 0, -1.15] }),
  ],
  halaman: () => [
    ...pindah(pagar(4.4)(), { p: [0, 0, -1.72] }), ...pohon(0.82, 1).map((g) => g.translate(1.62, 0, -1.15)), ...semak(-1.85, -1.25, 1.7), ...semak(-1.2, -1.42, 1.3), ...pindah(bunga('#f08cc6', 0.95), { p: [-2.0, 0, 0.55] }), ...pindah(bunga('#ffd23f', 0.8), { p: [-1.72, 0, 1.1] }), ...pindah(bunga('#e8654f', 0.8), { p: [2.1, 0, 0.2] }),
    ...[0.9, 1.55].map((z) => part(silinder(0.26, 0.28, 0.05, 24), '#d6cdbd', { p: [1.35, 0.02, z], s: [1.3, 1, 1] })),
  ],
};
export const DAUN: Array<[number, number, number]> = [[-1.5, 0.72, 0.3], [-1.1, 1.25, 1.2], [-0.72, 0.95, 2.1], [-1.32, 0.98, 4], [-0.95, 0.62, 5.2], [-0.5, 1.4, 0.8], [-1.62, 1.42, 3.1]];
export const daun = (i: number): Geo => [papan([[0, -0.11], [0.07, -0.02], [0.05, 0.08], [0, 0.13], [-0.05, 0.08], [-0.07, -0.02]], 0.022, 0.008, ['#e2872f', '#d9a93b', '#c8552f'][i % 3], { r: [-Math.PI / 2, 0, 0], p: [0, 0.02, 0] }), ...lekuk([[0, 0.022, 0.1], [0.01, 0.03, 0.18]], 0.008, '#8a5629', 4)];
/** Broom; its grip lies in the origin. */
export const sapu = (): Geo => [...batang([0, 0.45, 0], [0, -0.75, 0], 0.024, '#c58a4a'), part(kotak(0.2, 0.1, 0.09, 0.03), '#4a90e2', { p: [0, -0.78, 0] }), ...Array.from({ length: 9 }, (_, i) => part(silinder(0.016, 0.022, 0.3, 6), i % 2 ? '#e6c06a' : '#d3a64c', { p: [(i - 4) * 0.028, -0.95, 0], r: [0, 0, (i - 4) * 0.05] }))];
export const hp = (): Geo => [part(kotak(0.15, 0.28, 0.025, 0.02), '#2b2f38'), part(kotak(0.125, 0.23, 0.027, 0.01), '#8fd0f0', { p: [0, 0, -0.002] })];
export const mangkuk = (): Geo => [part(putar([[0, 0], [0.12, 0], [0.24, 0.17], [0.225, 0.17], [0.11, 0.03], [0, 0.03]], 32), '#e8654f'), part(silinder(0.2, 0.2, 0.02, 28), '#ffcf6b', { p: [0, 0.14, 0] }), ...[0, 1, 2, 3].map((i) => part(bola(10, 8), i % 2 ? '#6cb84c' : '#f28b30', { p: [Math.cos(i * 1.7) * 0.1, 0.155, Math.sin(i * 1.7) * 0.1], s: 0.04 }))];
export const bukuBuka = (): Geo => [-1, 1].flatMap((s) => [part(kotak(0.3, 0.4, 0.025, 0.01), '#e2653f', { p: [s * 0.145, 0, 0], r: [0, -s * 0.22, 0] }), part(kotak(0.27, 0.36, 0.03, 0.01), '#fffdf6', { p: [s * 0.14, 0, 0.018], r: [0, -s * 0.22, 0] }), part(kotak(0.15, 0.13, 0.01, 0.003), s < 0 ? '#8fd0f0' : '#ffd86b', { p: [s * 0.14, 0.06, 0.036], r: [0, -s * 0.22, 0] }), ...[-0.06, -0.1, -0.14].map((y) => part(kotak(0.17, 0.012, 0.008, 0.002), '#b9b4aa', { p: [s * 0.14, y, 0.036], r: [0, -s * 0.22, 0] }))]);
export const kompres = (): Geo => [part(kotak(0.3, 0.055, 0.15, 0.025), '#ffffff'), part(kotak(0.31, 0.02, 0.05, 0.008), '#8fc7ea', { p: [0, 0.02, 0] })];
export const awan = (): Geo => [[0, 0, 0.3], [0.32, -0.04, 0.23], [-0.33, -0.03, 0.24], [0.14, 0.15, 0.22], [-0.15, 0.12, 0.21]].map(([x, y, r]) => part(bola(20, 14), (v) => gradasi('#6f7a90', '#a3adbf', (v.y + 0.8) / 1.6), { p: [x, y, 0], s: r }));
export const bolaMain = (): Geo => [part(bola(40, 26), (v) => ['#e2453c', '#ffffff', '#3f7fd0', '#ffffff', '#ffd23f', '#ffffff'][Math.floor(((Math.atan2(v.z, v.x) / Math.PI + 1) * 3) % 6)], { s: 0.24, flat: true })];
export const selimut = (): Geo => [...[0, 1, 2, 3, 4, 5].map((i) => part(kotak(0.25, 0.36 - 0.01 * i, 1.12, 0.08), i % 2 ? '#7fb2e8' : '#5a8fd0', { p: [-0.1 + i * 0.196, 0.18 - 0.005 * i, 0] })), part(kotak(0.2, 0.38, 1.14, 0.1), '#eef4fb', { p: [-0.25, 0.185, 0] })];
