import { batang, bola, gradasi, kotak, lekuk, part, putar, silinder, type Geo } from './model';

/* Furniture, food and small things for the rooms and the comic. */

export const meja = (w: number, d: number, y = 0.66, warna = '#d9a765'): Geo => [
  part(kotak(w, 0.07, d, 0.03), warna, { p: [0, y, 0] }),
  ...[-1, 1].flatMap((i) => [-1, 1].map((k) => part(silinder(0.04, 0.032, y, 14), '#b07c43', { p: [i * (w / 2 - 0.09), y / 2, k * (d / 2 - 0.08)] }))),
];
export const kursi = (warna: string): Geo => [
  part(kotak(0.52, 0.07, 0.46, 0.03), warna, { p: [0, 0.32, 0] }),
  ...[-0.2, 0.2].flatMap((x) => [-0.17, 0.17].map((z) => part(silinder(0.028, 0.028, 0.3, 10), '#a4744a', { p: [x, 0.15, z] }))),
  part(kotak(0.52, 0.34, 0.06, 0.03), warna, { p: [0, 0.68, -0.23] }),
  ...[-0.2, 0.2].flatMap((x) => batang([x, 0.33, -0.23], [x, 0.6, -0.23], 0.025, '#a4744a')),
];
export const piring = (R: number, warna = '#5f8fc9'): Geo => [part(putar([[0, 0.02], [R * 0.6, 0.02], [R, 0.09], [R * 1.01, 0.11], [R * 0.62, 0.05], [0, 0.05]], 40), (v) => (Math.hypot(v.x, v.z) > R * 0.84 ? warna : '#ffffff'))];
export const gelas = (isi: string): Geo => [part(putar([[0, 0], [0.075, 0], [0.095, 0.24], [0.082, 0.24], [0.078, 0.2], [0, 0.2]], 24), (v) => (v.y > 0.19 && Math.hypot(v.x, v.z) < 0.081 ? isi : '#dff1f8'))];
export const nasi = (r: number): Geo => [part(putar([[0, 0], [r, 0], [r * 1.02, r * 0.3], [r * 0.7, r * 0.8], [0, r * 0.95]], 30), (v) => (Math.sin(v.x * 90) * Math.sin(v.z * 83 + v.y * 60) > 0.5 ? '#ece8db' : '#fffef9'))];
export const ayam = (): Geo => [part(bola(22, 16), '#c9762f', { p: [0, 0.07, 0], r: [0, 0, 0.25], s: [0.12, 0.075, 0.085] }), ...batang([0.09, 0.1, 0], [0.2, 0.14, 0], 0.017, '#fbf3e0'), part(bola(10, 8), '#fbf3e0', { p: [0.21, 0.145, 0], s: 0.028 })];
export const sayur = (): Geo => [
  ...[0, 1, 2, 3, 4].map((i) => part(bola(12, 8), i % 2 ? '#5fae48' : '#4a9638', { p: [Math.cos(i * 2.4) * 0.07, 0.05 + (i % 2) * 0.03, Math.sin(i * 2.4) * 0.05], s: 0.045 })),
  ...[0, 1].map((i) => part(silinder(0.04, 0.04, 0.02, 16), '#f28b30', { p: [0.08 - i * 0.05, 0.08, 0.06 + i * 0.01], r: [0.3, 0, 0.2] })),
];
export const semak = (x: number, z: number, s = 1): Geo => [[0, 0.1, 0, 0.13], [0.12, 0.07, 0.03, 0.1], [-0.12, 0.07, 0.02, 0.1]].map(([a, y, b, r]) => part(bola(14, 10), (v) => gradasi('#3f8a3c', '#74b856', (v.y + 0.7) / 1.6), { p: [x + a * s, y * s, z + b * s], s: r * s }));
export const ranjang = (tidur: boolean): Geo => [
  part(kotak(2.0, 0.18, 1.1, 0.05), '#a86f3d', { p: [0, 0.27, 0] }),
  part(kotak(0.12, 0.98, 1.16, 0.05), '#8a5629', { p: [-1.0, 0.5, 0] }), part(kotak(0.12, 0.56, 1.16, 0.05), '#8a5629', { p: [1.0, 0.3, 0] }),
  ...[-0.94, 0.94].flatMap((x) => [-0.48, 0.48].map((z) => part(silinder(0.06, 0.05, 0.22, 14), '#8a5629', { p: [x, 0.11, z] }))),
  part(kotak(1.86, 0.2, 1.02, 0.09), '#fbf8f0', { p: [0, 0.43, 0] }), part(kotak(0.46, 0.15, 0.78, 0.07), '#dbe8f7', { p: [-0.68, 0.57, 0], r: [0, 0, 0.1] }),
  ...(tidur ? [] : [...[0, 1, 2].map((i) => part(kotak(0.25, 0.24, 1.08, 0.08), i % 2 ? '#ffd26b' : '#f3b63d', { p: [0.42 + i * 0.2, 0.56, 0] }))]),
];
export const boneka = (): Geo => [
  part(bola(18, 14), '#b98250', { p: [0, 0.13, 0], s: [0.12, 0.13, 0.1] }), part(bola(18, 14), '#c48d59', { p: [0, 0.32, 0.01], s: [0.115, 0.105, 0.1] }),
  ...[-1, 1].flatMap((s) => [part(bola(12, 8), '#b98250', { p: [s * 0.09, 0.41, 0], s: 0.042 }), part(bola(12, 8), '#b98250', { p: [s * 0.13, 0.17, 0.04], r: [0, 0, s * 0.6], s: [0.04, 0.08, 0.045] }), part(bola(12, 8), '#b98250', { p: [s * 0.07, 0.03, 0.08], s: [0.05, 0.045, 0.08] }), part(bola(8, 6), '#2a1d14', { p: [s * 0.04, 0.345, 0.1], s: 0.013 })]),
  part(bola(12, 8), '#ecd2ab', { p: [0, 0.295, 0.09], s: [0.05, 0.038, 0.035] }), part(bola(8, 6), '#2a1d14', { p: [0, 0.31, 0.124], s: [0.017, 0.012, 0.01] }),
];
export const buku = (): Geo => [
  part(kotak(0.62, 0.03, 0.4, 0.01), '#3f7fd0', { p: [0, 0.015, 0] }),
  ...[-1, 1].map((k) => part(kotak(0.29, 0.03, 0.37, 0.012), '#fffdf5', { p: [k * 0.147, 0.04, 0], r: [0, 0, k * 0.05] })),
  ...[-1, 1].flatMap((k) => [0, 1, 2].map((i) => part(kotak(i === 2 && k > 0 ? 0.1 : 0.19, 0.006, 0.016, 0.002), '#7d9fd0', { p: [k * 0.147, 0.061, -0.09 + i * 0.08] }))),
];
export const ransel = (): Geo => [
  part(kotak(0.52, 0.62, 0.26, 0.11), '#2f7fd0', { p: [0, 0.42, -0.36] }),
  part(kotak(0.4, 0.28, 0.1, 0.045), '#f5c23e', { p: [0, 0.3, -0.5] }), part(kotak(0.44, 0.05, 0.05, 0.02), '#1f5c9f', { p: [0, 0.58, -0.48] }),
  ...[-1, 1].flatMap((s) => lekuk([[s * 0.17, 0.72, -0.27], [s * 0.18, 0.83, -0.05], [s * 0.185, 0.7, 0.17], [s * 0.2, 0.42, 0.235], [s * 0.26, 0.2, 0.05], [s * 0.2, 0.16, -0.24]], 0.032, '#1f5c9f', 30)),
];
