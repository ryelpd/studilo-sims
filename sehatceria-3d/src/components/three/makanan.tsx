import React from 'react';
import * as THREE from 'three';
import { Diam } from './alat';
import { lebur, lentur, ruas, type Jarak } from './lentur';
import { HALUS, batang, bola, cincin, gradasi, kotak, lekuk, papan, part, pindah, pipa, putar, silinder, type Geo, type V3 } from './model';
import type { MakananId } from '../../math/sehat';

/* Food on the table, about one unit wide, standing on y = 0. */

const acak = (i: number, k = 1) => { const x = Math.sin(i * 127.1 * k + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const daun = (l: number, w: number, warna: string, warna2: string, lekukan = 0.12, tangkai = 0.42): Geo => {
  // a leaf that bends: a grid folded along its middle rib
  const g = new THREE.PlaneGeometry(1, 1, 8, 14);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [u, t] = [p.getX(i) * 2, p.getY(i) + 0.5];
    const b = Math.sin(Math.PI * Math.min(1, t * 1.02) ** 0.75) * w;
    p.setXYZ(i, u * b, Math.sin(t * Math.PI) * lekukan + Math.abs(u) * b * 0.35 + 0.012 * Math.sin(t * 24) * Math.abs(u), t * l);
  }
  g.computeVertexNormals();
  const balikan = g.clone();
  balikan.translate(0, -0.012, 0);
  const x = balikan.index!;
  for (let k = 0; k < x.count; k += 3) { const a = x.getX(k); x.setX(k, x.getX(k + 1)); x.setX(k + 1, a); }
  balikan.computeVertexNormals();
  const c = (v: THREE.Vector3) => (Math.abs(v.x) < 0.014 ? '#cfe6a3' : gradasi(warna, warna2, v.z / l));
  // lighter side up
  return [part(g, c), part(balikan, c), ...lekuk([[0, 0, -l * tangkai], [0, 0.0, -0.05], [0, lekukan * 0.5, l * 0.2]], 0.02, '#a9cf7a', 10)];
};
const mangkuk = (R: number, warna: string): Geo => [part(putar([[0, 0], [R * 0.45, 0], [R * 0.5, 0.05], [R * 0.86, 0.2], [R, 0.4], [R * 0.95, 0.41], [R * 0.8, 0.24], [0, 0.12]], 44), (v) => (Math.hypot(v.x, v.z) > R * 0.93 || v.y < 0.06 ? '#ffffff' : warna))];
const jagung = (): Geo => {
  const biji: Geo = [];
  for (let j = 0; j < 17; j++) {
    const t = j / 16;
    const R = 0.185 * Math.sin(Math.PI * (0.16 + 0.72 * (1 - t) ** 0.8)) ** 0.7 + 0.02;
    const n = 12;
    for (let i = 0; i < n; i++) {
      const a = ((i + (j % 2) * 0.5) / n) * Math.PI * 2;
      biji.push(part(bola(7, 5), acak(i + j * 13) > 0.6 ? '#ffd84a' : '#f9c42c', { p: [-0.42 + t * 0.94, Math.cos(a) * R, Math.sin(a) * R], s: [0.038, 0.05, 0.05] }));
    }
  }
  return pindah([part(bola(20, 14), '#f3bb2a', { p: [0.02, 0, 0], s: [0.5, 0.17, 0.17] }), ...biji, ...[0.4, 1.6, 2.75, 3.9, 5.1].flatMap((a) => pindah(daun(0.68, 0.17, '#7dbb4c', '#a9d46c', 0.1, 0.08), { p: [-0.56, Math.cos(a) * 0.1, Math.sin(a) * 0.1], r: [a, Math.PI / 2, 0] })), ...batang([-0.7, 0, 0], [-0.5, 0, 0], 0.05, '#9cc76a')], { p: [0.04, 0.24, 0], r: [0, 0.35, 0.03] });
};
const ikan = (): Geo => {
  const f: Jarak = (() => {
    const b = [ruas([-0.4, 0, 0], [-0.1, 0.01, 0], 0.12, 0.23), ruas([-0.1, 0.01, 0], [0.18, 0, 0], 0.23, 0.17), ruas([0.18, 0, 0], [0.42, 0, 0], 0.17, 0.06)];
    return (x, y, z) => b.reduce((m, q) => lebur(m, q(x, y * 1.0, z * 1.9), 0.1), 9);
  })();
  const sirip = (pts: Array<[number, number]>, z = 0): Geo => [papan(pts, 0.04, 0.012, (v) => (Math.sin(v.x * 60 + v.y * 40) > 0.3 ? '#d98a35' : '#eda24a'), { p: [0, 0, z] })];
  return pindah([
    part(lentur(f, [-0.6, -0.3, -0.2], [0.55, 0.3, 0.2], 0.026), (v) => (v.x < -0.24 ? '#e9973f' : Math.sin(v.x * 48) * Math.sin(v.y * 48 + v.x * 20) > 0.45 ? '#d47f2c' : v.y < -0.1 ? '#fbdda0' : '#f2a648')),
    ...sirip([[0.38, 0.03], [0.6, 0.24], [0.56, 0], [0.6, -0.24], [0.38, -0.03]]), ...sirip([[-0.12, 0.2], [0.02, 0.36], [0.22, 0.28], [0.24, 0.12]]), ...sirip([[-0.02, -0.18], [0.06, -0.3], [0.18, -0.26], [0.16, -0.12]]),
    ...[-1, 1].flatMap((s) => [part(bola(14, 10), '#ffffff', { p: [-0.36, 0.05, s * 0.075], s: [0.05, 0.05, 0.025] }), part(bola(10, 8), '#231a16', { p: [-0.365, 0.05, s * 0.093], s: [0.026, 0.026, 0.014] })]),
    ...lekuk([[-0.22, 0.13, 0.115], [-0.18, 0, 0.13], [-0.23, -0.12, 0.112]], 0.012, '#c27224', 12), ...lekuk([[-0.5, -0.03, 0.03], [-0.45, -0.055, 0.05], [-0.4, -0.04, 0.07]], 0.01, '#8a4a18', 8),
  ], { p: [0, 0.22, 0], r: [-0.95, 0.12, 0] }).concat([papan([[-0.62, -0.2], [0.62, -0.26], [0.66, 0.2], [-0.6, 0.27]], 0.03, 0.01, '#7dbb4c', { r: [-Math.PI / 2, 0, 0], p: [0, 0.02, 0] })]);
};
const telur = (): Geo => {
  // one boiled egg whole, one cut open
  const bentuk = (s: number): V3 => [s, s, s];
  const kulit = putar([[0, -0.26], [0.13, -0.235], [0.215, -0.08], [0.2, 0.09], [0.11, 0.25], [0, 0.3]], 34);
  const belah = () => putar([[0, 0], [0.2, 0], [0.215, 0.02], [0.19, 0.12], [0.1, 0.2], [0, 0.22]], 34);
  return [
    part(kulit, (v) => (acak(Math.round(v.x * 60) + Math.round(v.y * 60) * 7 + Math.round(v.z * 60) * 3) > 0.94 ? '#c98f63' : '#e8b98f'), { p: [-0.26, 0.215, -0.08], r: [0, 0, 1.35], s: bentuk(1) }),
    ...[[0.2, -0.16, 0.2], [0.2, 0.27, -0.5]].flatMap(([x, z, r]) => pindah([part(belah(), '#fffdf7', { r: [Math.PI, 0, 0], p: [0, 0.22, 0], s: [1, 1, 1.22] }), part(bola(22, 12), '#ffb32c', { p: [0, 0.215, 0.02], s: [0.105, 0.035, 0.105] })], { p: [x, 0.0, z], r: [0, r, 0] })),
  ];
};
const tempe = (): Geo => {
  const satu = (): Geo => [
    part(kotak(0.56, 0.17, 0.4, 0.035), (v) => (Math.abs(v.y) > 0.075 || Math.abs(v.x) > 0.26 || Math.abs(v.z) > 0.18 ? '#d9a04e' : '#efd6a0')),
    ...Array.from({ length: 22 }, (_, i) => part(bola(8, 6), acak(i, 3) > 0.4 ? '#f3dcaa' : '#e4bf7d', { p: [(acak(i) - 0.5) * 0.47, 0.083, (acak(i, 2) - 0.5) * 0.32], s: [0.042, 0.014, 0.03], r: [0, acak(i, 4) * 3, 0] })),
    ...Array.from({ length: 10 }, (_, i) => part(bola(8, 6), '#f0d59c', { p: [-0.23 + i * 0.051, (acak(i, 5) - 0.5) * 0.09, 0.198], s: [0.03, 0.026, 0.012] })),
  ];
  return [...pindah(satu(), { p: [-0.16, 0.09, 0.06], r: [0, 0.35, 0] }), ...pindah(satu(), { p: [0.2, 0.1, -0.12], r: [0, -0.4, 0.02] }), ...pindah(satu(), { p: [0.03, 0.27, 0.03], r: [0.03, 0.1, 0] })];
};
const ayam = (): Geo => {
  const f: Jarak = (() => {
    const b = [ruas([-0.2, 0, 0], [0.02, 0, 0], 0.24, 0.17), ruas([0.02, 0, 0], [0.26, 0.02, 0], 0.17, 0.07)];
    return (x, y, z) => lebur(b[0](x, y, z), b[1](x, y, z), 0.16) + 0.008 * Math.sin(x * 38) * Math.sin(y * 34 + 1) * Math.sin(z * 36);
  })();
  return pindah([part(lentur(f, [-0.55, -0.34, -0.34], [0.42, 0.34, 0.34], 0.03), (v) => (Math.sin(v.x * 17) * Math.sin(v.z * 19 + v.y * 8) > 0.5 ? '#a85a22' : gradasi('#cf7f35', '#e29a4a', v.y * 2 + 0.5))), ...batang([0.24, 0.02, 0], [0.5, 0.05, 0], 0.045, '#fbf1dd'), ...[-1, 1].map((s) => part(bola(12, 8), '#fbf1dd', { p: [0.53, 0.05, s * 0.045], s: 0.065 }))], { p: [-0.04, 0.24, 0], r: [0, 0.5, 0.05] }).concat(pindah(daun(0.5, 0.16, '#5fa83f', '#8cc85a'), { p: [-0.2, 0.02, 0.2], r: [0, 1.1, 0] }));
};
const bayam = (): Geo => [
  ...Array.from({ length: 11 }, (_, i) => { const a = -1.1 + (i / 10) * 2.2; const k = i % 3; return pindah(daun(0.5 - k * 0.05, 0.2, '#3c9a42', '#6cbf54', 0.12), { p: [Math.sin(a) * 0.1, 0.05 + k * 0.1, 0.02 - k * 0.03], r: [0, Math.PI - a, 0] }).map((g) => g.rotateX(0.16 + k * 0.1)); }).flat(),
  ...Array.from({ length: 7 }, (_, i) => lekuk([[(i - 3) * 0.026, 0.1, 0], [(i - 3) * 0.032, 0.09, 0.22], [(i - 3) * 0.055, 0.05, 0.5]], 0.028, i % 2 ? '#c4e09a' : '#a9d07a', 10)).flat(),
  part(cincin(0.105, 0.03, 26), '#e2453c', { p: [0, 0.09, 0.2], s: [1.08, 0.75, 1.5] }),
];
const wortel = (): Geo => [[-0.12, 0.09, 0.12, 0.2], [0.14, 0.09, -0.12, -0.18], [0.02, 0.24, 0.0, 0.04]].flatMap(([x, y, z, r]) => pindah([
  ...pipa([[0, 0, -0.3], [0, 0, 0.0], [0.01, 0, 0.46]], (t) => 0.108 * (1 - t) ** 0.55 + 0.012, (t) => (Math.sin(t * 46) > 0.86 ? '#dc6a17' : '#f58a26'), 40, 18),
  ...Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2; return lekuk([[0, 0, -0.34], [Math.cos(a) * 0.05, Math.sin(a) * 0.05 + 0.03, -0.46], [Math.cos(a) * 0.13, Math.abs(Math.sin(a)) * 0.1 + 0.02, -0.62]], 0.02, i % 2 ? '#4f9d3a' : '#6cb84c', 8); }).flat(),
], { p: [x, y, z], r: [0, r, 0] }));
const brokoli = (): Geo => {
  const kuntum = (s: number): Geo => [
    ...pipa([[0, 0, 0], [0, 0.16, 0], [0, 0.3, 0]], (t) => 0.085 + 0.03 * t, (t) => gradasi('#b7d88a', '#7fb655', t), 10, 14), ...[0, 1, 2, 3].flatMap((i) => { const a = i * 1.57 + 0.5; return batang([0, 0.16, 0], [Math.cos(a) * 0.15, 0.32, Math.sin(a) * 0.15], 0.045, '#8fc062'); }),
    ...Array.from({ length: 34 }, (_, i) => { const t = (i + 0.5) / 34; const y = 1 - t * 1.15; const r = Math.sqrt(Math.max(0, 1 - y * y)); const a = i * 2.39996; return part(new THREE.IcosahedronGeometry(1, 1), acak(i) > 0.5 ? '#3d8f3a' : acak(i, 2) > 0.5 ? '#54a646' : '#2f7d34', { p: [Math.cos(a) * r * 0.22, 0.38 + y * 0.15, Math.sin(a) * r * 0.22], s: 0.082 + acak(i, 3) * 0.02 }); }),
  ].map((g) => g.scale(s, s, s));
  return [...pindah(kuntum(1.06), { p: [-0.14, 0, -0.08], r: [0, 0, 0.12] }), ...pindah(kuntum(0.82), { p: [0.27, 0, 0.0], r: [0.1, 1, -0.22] }), ...pindah(kuntum(0.7), { p: [-0.02, 0, 0.29], r: [0.35, 2, 0] })];
};
const pisang = (): Geo => [-0.52, -0.18, 0.16, 0.5].flatMap((a, i) => pindah(pipa([[0, 0.3, -0.36], [0, 0.16, -0.26], [0, 0.07, -0.02], [0, 0.11, 0.24], [0, 0.22, 0.4]], (t) => (t < 0.1 ? 0.035 + t * 0.3 : t > 0.93 ? 0.07 - (t - 0.93) * 0.6 : 0.055 + 0.06 * Math.sin(Math.PI * Math.min(0.9, (t - 0.05) * 1.02))), (t) => (t < 0.06 ? '#7a5a2a' : t > 0.965 ? '#5a4020' : t < 0.18 ? '#cfd45a' : '#ffd93b'), 36, 9), { p: [Math.sin(a) * 0.28, 0.02 + (i % 2) * 0.015, Math.abs(a) * -0.1], r: [0, a * 0.95, a * -0.25] })).concat(pindah([part(kotak(0.2, 0.1, 0.1, 0.04), '#7a5a2a')], { p: [0, 0.33, -0.4] }));
const pepaya = (): Geo => {
  // half a papaya, lying open
  const kulit = new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);

  const g = part(kulit, (v) => gradasi('#f2a33a', '#5f9e3c', (v.x + 0.9) / 1.5), { p: [0, 0.28, 0], s: [0.58, 0.27, 0.3] });
  const daging = new THREE.CylinderGeometry(1, 1, 0.02, 48);

  return pindah([
    g, part(daging, '#ff9a4a', { p: [0, 0.28, 0], s: [0.565, 1, 0.288] }), part(bola(30, 14), '#ffb469', { p: [0, 0.285, 0], s: [0.36, 0.03, 0.14] }), part(bola(30, 14), '#f47a34', { p: [0, 0.292, 0], s: [0.32, 0.03, 0.115] }),
    ...Array.from({ length: 26 }, (_, i) => { const a = i * 2.4; const r = Math.sqrt((i + 0.5) / 26); return part(bola(9, 7), i % 4 ? '#2f2a28' : '#4b413c', { p: [Math.cos(a) * r * 0.26, 0.32 + (1 - r) * 0.025, Math.sin(a) * r * 0.085], s: [0.036, 0.03, 0.03] }); }),
    ...batang([0.56, 0.24, 0], [0.64, 0.25, 0], 0.03, '#6b8f3a'),
  ], { r: [0.32, 0.4, 0], p: [0, 0.02, 0] });
};
const jeruk = (): Geo => [
  part(bola(36, 26), (v) => (acak(Math.round(v.x * 24) + Math.round(v.y * 24) * 9 + Math.round(v.z * 24) * 5) > 0.86 ? '#f08a14' : '#fb9b22'), { p: [-0.2, 0.27, -0.1], s: [0.29, 0.265, 0.29] }), part(silinder(0.03, 0.04, 0.03, 8), '#5b8c36', { p: [-0.2, 0.535, -0.1] }), ...pindah(daun(0.3, 0.1, '#3f8f3a', '#6cb84c', 0.05), { p: [-0.18, 0.53, -0.1], r: [-0.1, 1.0, 0] }),
  ...pindah([
    part(new THREE.SphereGeometry(0.27, 36, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), '#fb9b22', { s: [1, 0.92, 1] }), part(silinder(0.268, 0.268, 0.015, 40), '#fff0d2'),
    ...Array.from({ length: 9 }, (_, i) => papan([[0.03, 0], [0.225, 0.07], [0.238, 0], [0.225, -0.07]], 0.03, 0.01, '#ffae3d', { r: [-Math.PI / 2, 0, (i / 9) * Math.PI * 2], p: [0, 0.008, 0] })),
  ], { p: [0.26, 0.23, 0.16], r: [0.62, 0, -0.25] }),
];
const apel = (): Geo => {
  const f: Jarak = (x, y, z) => { const r = Math.hypot(x, z); return Math.hypot(r - 0.14, (y - 0.02) * (y > 0 ? 0.92 : 0.82)) - 0.245 + Math.max(0, -y) * 0.14 + (y < -0.12 ? 0.012 * Math.cos(Math.atan2(z, x) * 5) : 0); };
  return pindah([part(lentur(f, [-0.46, -0.34, -0.46], [0.46, 0.36, 0.46], 0.032), (v) => { const s = Math.sin(Math.atan2(v.z, v.x) * 13 + v.y * 6); const r = Math.hypot(v.x, v.z); return r < 0.1 && v.y > 0 ? '#e6c65a' : s > 0.86 && v.y > -0.1 ? '#f0705a' : gradasi('#c3202a', '#e63c3a', v.y * 1.6 + 0.6); }), ...lekuk([[0, 0.16, 0], [0.02, 0.3, 0], [0.07, 0.42, 0]], 0.022, '#6b4526', 10), ...pindah(daun(0.3, 0.1, '#4d9e3e', '#7cc257', 0.06), { p: [0.05, 0.34, 0.02], r: [-0.35, 0.9, 0] })], { p: [0, 0.31, 0] });
};
const nasi = (): Geo => [
  ...mangkuk(0.52, '#5f8fc9'),
  part(bola(36, 20), '#fdfaf0', { p: [0, 0.32, 0], s: [0.45, 0.28, 0.45] }),
  ...Array.from({ length: 190 }, (_, i) => { const t = (i + 0.5) / 190; const r = Math.sqrt(t); const a = i * 2.39996; const y = Math.sqrt(1 - r * r * 0.96); return part(bola(6, 5), acak(i) > 0.3 ? '#ffffff' : '#f1ecdc', { p: [Math.cos(a) * r * 0.45, 0.32 + y * 0.28, Math.sin(a) * r * 0.45], s: [0.044, 0.02, 0.02], r: [0, acak(i, 2) * 6, (acak(i, 3) - 0.5) * 0.9] }); }),
];
const roti = (): Geo => {
  const iris = (): Geo => { const p: Array<[number, number]> = [[-0.27, -0.24], [0.27, -0.24], [0.28, 0.08], [0.33, 0.15], [0.29, 0.27], [0.12, 0.31], [-0.12, 0.31], [-0.29, 0.27], [-0.33, 0.15], [-0.28, 0.08]]; return [papan(p, 0.13, 0.03, '#c98642', {}), papan(p.map(([x, y]) => [x * 0.9, y * 0.9 + 0.004]), 0.142, 0.012, (v) => (acak(Math.round(v.x * 40) + Math.round(v.y * 40) * 11) > 0.88 ? '#ecd09a' : '#fbe9c4'), {})]; };
  return [...pindah(iris(), { p: [-0.02, 0.07, 0.03], r: [-Math.PI / 2, 0, 0.12] }), ...pindah(iris(), { p: [0.03, 0.21, -0.02], r: [-Math.PI / 2, 0, -0.16] }), ...pindah(iris(), { p: [-0.01, 0.35, 0.0], r: [-Math.PI / 2, 0, 0.05] })];
};
const donat = (): Geo => [
  part(new THREE.TorusGeometry(0.29, 0.16, 20, 44), (v) => (Math.abs(v.z) < 0.03 ? '#f3d199' : '#d99a4c'), { p: [0, 0.16, 0], r: [Math.PI / 2, 0, 0] }),
  (() => { const g = new THREE.TorusGeometry(0.29, 0.172, 18, 60); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)); p.setZ(i, Math.max(p.getZ(i), 0.03 + 0.03 * Math.sin(a * 7) + 0.02 * Math.sin(a * 11))); } g.computeVertexNormals(); return part(g, '#f48bb0', { p: [0, 0.165, 0], r: [-Math.PI / 2, 0, 0] }); })(),
  ...Array.from({ length: 34 }, (_, i) => { const [a, q] = [acak(i) * 6.28, (acak(i, 2) - 0.5) * 1.7]; const R = 0.29 + Math.sin(q) * 0.172; return part(new THREE.CapsuleGeometry(0.012, 0.04, 3, 6), ['#ffffff', '#ffd84a', '#6cc4e8', '#8fd07a'][i % 4], { p: [Math.cos(a) * R, 0.168 + Math.cos(q) * 0.172, Math.sin(a) * R], r: [1.5, 0, acak(i, 3) * 6] }); }),
];
const permen = (): Geo => [['#ef5d6c', -0.22, 0.1, 0.3], ['#58b9e0', 0.2, 0.2, -0.5], ['#8fc63f', 0.0, -0.22, 0.05]].flatMap(([w, x, z, r]) => pindah([
  part(bola(26, 18), (v) => (Math.sin(Math.atan2(v.y, v.z) * 4 + v.x * 5) > 0 ? '#ffffff' : (w as string)), { p: [0, 0.14, 0], s: [0.17, 0.14, 0.14] }),
  ...[-1, 1].map((s) => part(new THREE.ConeGeometry(0.12, 0.17, 9, 1, true), w as string, { p: [s * 0.23, 0.14, 0], r: [0, 0, s * Math.PI / 2], s: [1, 1, 0.55] })), ...[-1, 1].map((s) => part(new THREE.ConeGeometry(0.118, 0.165, 9), '#ffffff', { p: [s * 0.233, 0.14, 0], r: [0, 0, s * Math.PI / 2], s: [0.9, 1, 0.5] })),
], { p: [x as number, 0, z as number], r: [0, r as number, 0] }));
const keripik = (): Geo => [
  ...mangkuk(0.5, '#e8654f'),
  ...Array.from({ length: 15 }, (_, i) => { const g = new THREE.CylinderGeometry(0.19, 0.19, 0.022, 26, 1); const p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) + (p.getX(k) ** 2 - p.getZ(k) ** 2) * 1.7); g.computeVertexNormals(); const a = i * 2.4; const r = i < 9 ? 0.27 : i < 14 ? 0.14 : 0; return part(g, (v) => (Math.hypot(v.x, v.z) > 0.17 ? '#d99a2c' : acak(Math.round(v.x * 30) + i * 7) > 0.8 ? '#e3a83c' : '#f8cf62'), { p: [Math.cos(a) * r, i < 9 ? 0.33 : i < 14 ? 0.45 : 0.53, Math.sin(a) * r], r: [(acak(i) - 0.5) * 1.1, acak(i, 2) * 6, (acak(i, 3) - 0.5) * 1.1] }); }),
];
export const BUAT: Record<MakananId, () => Geo> = { nasi, roti, jagung, ikan, telur, tempe, ayam, bayam, wortel, brokoli, pisang, pepaya, jeruk, apel, donat, permen, keripik };
export const Makanan: React.FC<{ id: MakananId }> = ({ id }) => <Diam n={`mk-${id}`} b={BUAT[id]} m={HALUS} />;

