import React from 'react';
import * as THREE from 'three';
import { Diam } from './alat';
import { DOF, HALUS, KACA, LOGAM, batang, bola, cincin, gradasi, kotak, lekuk, part, putar, silinder, type V3 } from './model';
import type { BarangId, SatuanId } from '../../math/berat';

/* The things that are weighed. They stand on y = 0 and are drawn about as large as a child knows
   them next to each other: the size never tells the weight. */

export type Geo = THREE.BufferGeometry[];
const TAU = Math.PI * 2;
const acak = (i: number) => (Math.sin(i * 127.1) * 43758.5453) % 1;
/** Side view pushed out to a thickness, with soft edges. */
export function papan(pts: Array<[number, number]>, tebal: number, r: number, warna: string | ((p: THREE.Vector3) => string), o: { p?: V3; r?: V3 } = {}, lurus = false) {
  const sh = new THREE.Shape();
  if (lurus) pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
  else sh.setFromPoints(new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'catmullrom', 0.45).getPoints(pts.length * 7).map((q) => new THREE.Vector2(q.x, q.y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: tebal - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 4, curveSegments: 10 });
  g.translate(0, 0, -(tebal - 2 * r) / 2);
  return part(g, warna, o);
}
const daun = (p: V3, r: V3, s: number, warna = '#4c9b3c') => part(bola(14, 8), (v) => (Math.abs(v.z) < 0.12 ? '#6cb957' : warna), { p, r, s: [0.34 * s, 0.035 * s, 0.15 * s], flat: true });

const semangka = (): Geo => [
  part(bola(170, 100), (v) => {
    const a = Math.atan2(v.z, v.x) + 0.07 * Math.sin(v.y * 13) + 0.04 * Math.sin(v.y * 29 + v.x * 6);
    return Math.cos(a * 11) > 0.12 ? '#2f7d3f' : '#7cc05c';
  }, { p: [0, 0.88, 0], s: [0.96, 0.88, 0.92] }),
  ...lekuk([[0, 1.74, 0], [0.02, 1.86, 0.01], [0.1, 1.95, 0.03], [0.17, 1.92, 0.06]], 0.035, '#7d6a3c'),
];
const melon = (): Geo => [
  part(bola(170, 110), (v) => (Math.abs(Math.sin(v.x * 11 + Math.sin(v.y * 8))) < 0.13 || Math.abs(Math.sin(v.y * 12 + Math.sin(v.z * 9 + v.x * 4))) < 0.13 ? '#efe9c4' : '#a9c873'), { p: [0, 0.78, 0], s: [0.81, 0.78, 0.81] }),
  ...lekuk([[-0.16, 1.68, 0], [0.16, 1.68, 0]], 0.035, '#7f8b4a'),
  ...lekuk([[0, 1.52, 0], [0, 1.68, 0]], 0.035, '#7f8b4a'),
];
const nanas = (): Geo => {
  const d: Geo = [];
  [[0.36, 8, 0.62, 0.9], [0.24, 7, 0.78, 0.55], [0.12, 5, 0.9, 0.25]].forEach(([r, n, h, m], k) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + k * 0.5;
      const c = new THREE.ConeGeometry(0.11, h, 8);
      c.translate(0, h / 2, 0);
      const q = c.attributes.position;
      for (let j = 0; j < q.count; j++) {
        const y = q.getY(j) / h;
        q.setZ(j, q.getZ(j) * 0.35 + y * y * m * 0.42);
      }
      c.computeVertexNormals();
      d.push(part(c, (v) => gradasi('#2f7f3d', '#7fc05a', v.y / h), { p: [Math.sin(a) * r * 0.5, 1.42, Math.cos(a) * r * 0.5], r: [0, a, 0] }));
    }
  });
  const g = putar([[0, 0], [0.4, 0.02], [0.56, 0.3], [0.6, 0.72], [0.54, 1.15], [0.36, 1.44], [0, 1.52]], 80);
  return [part(g, (v) => {
    const a = Math.atan2(v.z, v.x);
    const [m, n] = [Math.sin(a * 6 + v.y * 9), Math.sin(a * 6 - v.y * 9)];
    return Math.min(Math.abs(m), Math.abs(n)) < 0.16 ? '#a9691f' : Math.abs(m) > 0.94 && Math.abs(n) > 0.94 ? '#6f7a2c' : '#f0ac32';
  }, { flat: true }), ...d];
};
const pepaya = (): Geo => [
  part(putar([[0, -0.86], [0.3, -0.8], [0.5, -0.42], [0.47, 0.05], [0.33, 0.45], [0.2, 0.72], [0.08, 0.84], [0, 0.86]], 48), (v) => gradasi('#f39a33', '#6aa644', (v.y + 0.35) / 1.1), { p: [0, 0.49, 0], r: [0, 0.2, Math.PI / 2] }),
  ...batang([-0.84, 0.49, 0.17], [-0.97, 0.53, 0.2], 0.045, '#6f7d3a'),
];
const apel = (): Geo => [
  part(putar([[0, 0.1], [0.14, 0.02], [0.34, 0.1], [0.47, 0.36], [0.46, 0.6], [0.32, 0.8], [0.14, 0.8], [0, 0.7]], 44), (v) => gradasi('#d92f35', '#f2b13f', Math.max(0, Math.sin(Math.atan2(v.z, v.x) - 0.8) - 0.55) * 1.9)),
  ...lekuk([[0, 0.7, 0], [0.02, 0.86, 0], [0.08, 0.98, 0.02]], 0.026, '#6a4727'),
  daun([0.24, 0.94, 0.03], [0.2, 0.3, 0.35], 0.66),
];
const jeruk = (): Geo => [
  part(bola(40, 28), (v) => (v.y > 0.95 ? '#e58a1d' : acak(Math.round(v.x * 23) * 7 + Math.round(v.y * 23) * 13 + Math.round(v.z * 23)) > 0.86 ? '#f08a14' : '#f79b26'), { p: [0, 0.44, 0], s: [0.46, 0.43, 0.46] }),
  part(silinder(0.05, 0.06, 0.05, 10), '#5e7a34', { p: [0, 0.87, 0] }),
  daun([0.17, 0.91, 0], [0, 0, 0.25], 0.6),
];
const stroberi = (): Geo => [
  part(putar([[0, 0], [0.13, 0.06], [0.27, 0.3], [0.31, 0.48], [0.22, 0.6], [0, 0.62]], 50), (v) => (Math.sin(Math.atan2(v.z, v.x) * 9 + Math.round(v.y * 13) * Math.PI) > 0.86 && Math.abs(Math.sin(v.y * 13 * Math.PI)) < 0.45 ? '#ffdf8e' : '#e5353b'), { flat: true }),
  ...Array.from({ length: 6 }, (_, i) => part(bola(10, 6), '#4f9d3f', { p: [Math.cos((i * TAU) / 6) * 0.14, 0.625, Math.sin((i * TAU) / 6) * 0.14], r: [0, (-i * TAU) / 6, -0.25], s: [0.15, 0.022, 0.062] })),
  ...batang([0, 0.61, 0], [0.02, 0.74, 0], 0.022, '#5d8f3c'),
];

const tas = (): Geo => [
  part(kotak(1.42, 1.62, 0.72, 0.26), '#3c78c3', { p: [0, 0.84, 0] }),
  part(kotak(1.46, 0.6, 0.78, 0.26), '#2f64a8', { p: [0, 1.36, 0.0] }),
  part(kotak(1.08, 0.72, 0.3, 0.13), '#4a8ad6', { p: [0, 0.5, 0.42] }),
  part(kotak(1.1, 0.16, 0.33, 0.07), '#2f64a8', { p: [0, 0.82, 0.42] }),
  part(kotak(0.24, 0.24, 0.05, 0.05), '#ffd45e', { p: [0, 0.48, 0.58] }),
  ...[-0.42, 0.42].flatMap((x) => [part(kotak(0.13, 0.5, 0.05, 0.02), '#f0c24b', { p: [x, 1.2, 0.41] }), part(kotak(0.19, 0.13, 0.08, 0.03), '#e9ecef', { p: [x, 1.0, 0.43] })]),
  ...lekuk([[-0.22, 1.62, -0.05], [-0.2, 1.83, -0.05], [0, 1.91, -0.05], [0.2, 1.83, -0.05], [0.22, 1.62, -0.05]], 0.05, '#25507f'),
  ...[-0.4, 0.4].flatMap((x) => lekuk([[x, 1.5, -0.35], [x * 1.1, 1.2, -0.55], [x * 1.1, 0.6, -0.55], [x, 0.2, -0.36]], 0.07, '#25507f')),
];
/** Smooth body along x: half width and height at every place, closed and round at both ends. */
function badanSepatu(warna: (x: number, y: number) => string): THREE.BufferGeometry {
  const kurva = (k: Array<[number, number]>, u: number) => {
    const i = Math.max(1, k.findIndex(([x]) => x >= u));
    const [a, b] = [k[i - 1], k[i]];
    const t = (u - a[0]) / (b[0] - a[0]);
    return a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t);
  };
  const T: Array<[number, number]> = [[0, 0.72], [0.1, 0.84], [0.34, 0.76], [0.44, 0.7], [0.74, 0.36], [1, 0.26]];
  const L: Array<[number, number]> = [[0, 0.25], [0.35, 0.24], [0.72, 0.33], [1, 0.27]];
  const g = new THREE.PlaneGeometry(1, 1, 90, 36);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5;
    const a = (0.5 + p.getY(i)) * Math.PI;
    const uj = (u < 0.09 ? Math.sqrt(Math.max(0, 1 - ((0.09 - u) / 0.09) ** 2)) : 1) * Math.min(1, u > 0.84 ? Math.sqrt(Math.max(0, 1 - ((u - 0.84) / 0.16) ** 2)) : 1);
    const pangkat = (x: number, e: number) => Math.sign(x) * Math.abs(x) ** e;
    p.setXYZ(i, -0.78 + u * 1.58, 0.16 + (kurva(T, u) - 0.02) * pangkat(Math.sin(a), 0.62) * (0.25 + 0.75 * uj), pangkat(Math.cos(a), 0.7) * kurva(L, u) * uj);
  }
  g.computeVertexNormals();
  return part(g, (v) => warna(v.x, v.y), { flat: true });
}
const sepatu = (): Geo => [
  papan([[-0.8, 0.02], [0, 0], [0.62, 0], [0.84, 0.07], [0.84, 0.2], [0.6, 0.2], [0, 0.19], [-0.8, 0.21], [-0.86, 0.11]], 0.68, 0.09, '#f6f5f1'),
  badanSepatu((x) => (x > 0.5 ? '#f6f5f1' : x < -0.62 ? '#b8332c' : '#e2483d')),
  part(bola(26, 14), '#33302d', { p: [-0.42, 0.93, 0], r: [0, 0, -0.16], s: [0.27, 0.07, 0.15] }),
  ...[0, 1, 2, 3].map((i) => part(kotak(0.055, 0.045, 0.3 + i * 0.03, 0.02), '#ffffff', { p: [-0.05 + i * 0.12, 0.885 - i * 0.085, 0], r: [0, 0, -0.62] })),
  ...[-1, 1].flatMap((k) => lekuk([[-0.5, 0.4, 0.262 * k], [-0.24, 0.5, 0.262 * k], [0.06, 0.36, 0.305 * k]], 0.035, '#ffffff')),
  ...[-1, 1].flatMap((k) => lekuk([[-0.08, 0.9, 0], [-0.14, 1.02, 0.13 * k], [0.02, 0.98, 0.2 * k], [-0.06, 0.9, 0.02 * k]], 0.022, '#ffffff')),
];
const buku = (): Geo => [
  part(kotak(1.44, 0.06, 1.06, 0.025), '#d84f45', { p: [0, 0.035, 0] }),
  part(kotak(1.38, 0.24, 0.98, 0.02), (v) => (Math.floor((v.y + 0.2) * 60) % 2 ? '#f7f2e4' : '#e9e1cc'), { p: [0.015, 0.18, 0], flat: true }),
  part(kotak(1.44, 0.06, 1.06, 0.025), '#e65a4e', { p: [0, 0.325, 0] }),
  part(kotak(0.08, 0.35, 1.06, 0.035), '#c8423a', { p: [-0.71, 0.18, 0] }),
  part(kotak(0.8, 0.02, 0.4, 0.008), '#fff6dc', { p: [0.04, 0.358, -0.18] }),
  part(silinder(0.14, 0.14, 0.02, 30), '#ffd45e', { p: [0.04, 0.358, 0.24] }),
  ...[-0.05, 0.05].map((z) => part(kotak(0.5, 0.012, 0.03, 0.005), '#8a6d50', { p: [0.04, 0.37, -0.18 + z] })),
];
const susu = (): Geo => [
  part(kotak(0.78, 1.0, 0.78, 0.04), (v) => (v.y < -0.12 + 0.07 * Math.sin((v.x + v.z) * 9) ? '#4aa3dc' : '#fbfaf6'), { p: [0, 0.5, 0] }),
  papan([[-0.38, 0], [0.38, 0], [0, 0.4]], 0.76, 0.02, '#4aa3dc', { p: [0, 1.0, 0] }, true),
  part(kotak(0.06, 0.2, 0.76, 0.02), '#fbfaf6', { p: [0, 1.46, 0] }),
  part(silinder(0.2, 0.2, 0.02, 30), '#ffffff', { p: [0, 0.56, 0.392], r: [Math.PI / 2, 0, 0] }),
  part(putar([[0, 0], [0.09, 0.03], [0.11, 0.1], [0.05, 0.2], [0, 0.26]], 20), '#4aa3dc', { p: [0, 0.44, 0.39], s: [1, 1, 0.24] }),
];
const bekal = (): Geo => [
  part(kotak(1.48, 0.56, 1.0, 0.14), '#f6b63f', { p: [0, 0.29, 0] }),
  part(kotak(1.54, 0.2, 1.06, 0.09), '#4db38a', { p: [0, 0.62, 0] }),
  part(kotak(1.1, 0.05, 0.62, 0.02), '#66c7a0', { p: [0, 0.72, 0] }),
  ...[-0.76, 0.76].map((x) => part(kotak(0.09, 0.32, 0.36, 0.035), '#f7f4ec', { p: [x, 0.53, 0] })),
  part(silinder(0.13, 0.13, 0.02, 26), '#fff4d6', { p: [0, 0.755, 0] }),
  part(bola(14, 8), '#e5534b', { p: [-0.04, 0.77, 0], s: [0.05, 0.015, 0.05] }),
  part(bola(14, 8), '#e5534b', { p: [0.04, 0.77, 0], s: [0.05, 0.015, 0.05] }),
];
const pensil = (): Geo => {
  const o = { r: [0, 0, -Math.PI / 2] as V3 };
  return [
    part(silinder(0.1, 0.1, 1.02, 6), (v) => (Math.round((Math.atan2(v.z, v.x) / TAU) * 6 + 6) % 2 ? '#f3b72f' : '#ffd04f'), { p: [0, 0.1, 0], ...o, flat: true }),
    part(new THREE.CylinderGeometry(0.03, 0.098, 0.2, 18), '#f0d3a2', { p: [0.61, 0.1, 0], ...o }),
    part(new THREE.CylinderGeometry(0.002, 0.03, 0.07, 14), '#34302d', { p: [0.745, 0.1, 0], ...o }),
    part(silinder(0.104, 0.104, 0.13, 20), (v) => (Math.abs(v.y) < 0.02 ? '#9aa3aa' : '#d5dade'), { p: [-0.57, 0.1, 0], ...o }),
    part(putar([[0, 0], [0.095, 0.0], [0.1, 0.08], [0.07, 0.13], [0, 0.14]], 20), '#ee8493', { p: [-0.63, 0.1, 0], r: [0, 0, Math.PI / 2] }),
  ];
};

const mobil = (): Geo => [
  papan([[-0.86, 0.24], [0.86, 0.22], [0.9, 0.46], [0.6, 0.6], [0.36, 0.64], [0.12, 0.96], [-0.46, 0.98], [-0.68, 0.66], [-0.9, 0.6]], 0.86, 0.12, '#e2453c'),
  ...[-1, 1].flatMap((k) => [papan([[0.24, 0.62], [0.05, 0.88], [-0.13, 0.88], [-0.13, 0.62]], 0.04, 0.012, '#d9eef8', { p: [0, 0, 0.42 * k] }, true), papan([[-0.2, 0.62], [-0.2, 0.88], [-0.42, 0.88], [-0.55, 0.62]], 0.04, 0.012, '#d9eef8', { p: [0, 0, 0.42 * k] }, true)]),
  part(kotak(0.04, 0.24, 0.6, 0.015), '#d9eef8', { p: [0.29, 0.76, 0], r: [0, 0, 0.62] }),
  part(kotak(0.1, 0.1, 0.82, 0.04), '#f4f2ec', { p: [0.89, 0.3, 0] }),
  part(kotak(0.1, 0.1, 0.82, 0.04), '#f4f2ec', { p: [-0.89, 0.32, 0] }),
  ...[-0.27, 0.27].flatMap((z) => [part(bola(14, 10), '#ffe9a3', { p: [0.88, 0.45, z], s: [0.05, 0.085, 0.085] }), part(bola(12, 8), '#a6231d', { p: [-0.9, 0.5, z], s: [0.04, 0.06, 0.1] })]),
  ...[-0.52, 0.52].flatMap((x) => [-0.4, 0.4].flatMap((z) => {
    const r: V3 = [Math.PI / 2, 0, 0];
    return [part(new THREE.TorusGeometry(0.17, 0.075, 14, 30), '#2d2b2a', { p: [x, 0.245, z] }), part(silinder(0.16, 0.16, 0.12, 24), '#3b3937', { p: [x, 0.245, z], r }), part(silinder(0.1, 0.1, 0.16, 20), '#eceae4', { p: [x, 0.245, z], r }), part(silinder(0.035, 0.035, 0.18, 12), '#e2453c', { p: [x, 0.245, z], r })];
  })),
];
const beruang = (): Geo => {
  const [c, m] = ['#b87d47', '#efd2a2'];
  const b = (p: V3, s: V3 | number, w = c) => part(bola(26, 18), w, { p, s });
  return [
    b([0, 0.56, 0], [0.46, 0.5, 0.4]), b([0, 0.52, 0.12], [0.33, 0.37, 0.32], m),
    b([0, 1.24, 0.02], [0.44, 0.39, 0.38]), b([0, 1.15, 0.3], [0.2, 0.155, 0.16], m),
    b([0, 1.23, 0.45], [0.066, 0.05, 0.04], '#3a2a20'),
    ...[-1, 1].flatMap((k) => [
      b([0.34 * k, 1.56, 0], [0.16, 0.16, 0.1]), b([0.34 * k, 1.56, 0.06], [0.1, 0.1, 0.06], m),
      b([0.155 * k, 1.32, 0.345], 0.048, '#2a201b'), b([0.142 * k, 1.336, 0.385], 0.015, '#ffffff'),
      part(bola(20, 14), c, { p: [0.47 * k, 0.72, 0.13], r: [0.5, 0, 0.6 * k], s: [0.14, 0.32, 0.14] }),
      part(bola(20, 14), c, { p: [0.33 * k, 0.17, 0.36], r: [0, 0.35 * k, 0], s: [0.17, 0.17, 0.3] }),
      b([0.42 * k, 0.18, 0.62], [0.11, 0.115, 0.05], m),
    ]),
    ...lekuk([[-0.05, 1.08, 0.455], [0, 1.055, 0.465], [0.05, 1.08, 0.455]], 0.013, '#3a2a20', 8),
    ...[-1, 1].map((k) => part(new THREE.ConeGeometry(0.11, 0.22, 16), '#d6433f', { p: [0.12 * k, 0.94, 0.35], r: [0, 0, (Math.PI / 2) * k], s: [1, 1, 0.55] })),
    b([0, 0.94, 0.37], 0.06, '#b73330'),
  ];
};
/** Only the head, for the bear that sleeps under its blanket. */
export const kepalaBeruang = (): Geo => beruang().filter((g) => {
  g.computeBoundingBox();
  return g.boundingBox!.min.y > 0.84 && g.boundingBox!.max.y > 1.07;
});
const bolaKaki = (): Geo => {
  const ico = new THREE.IcosahedronGeometry(1, 0).attributes.position;
  const sudut: THREE.Vector3[] = [];
  for (let i = 0; i < ico.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(ico, i).applyEuler(new THREE.Euler(0.32, 0.1, 0));
    if (!sudut.some((s) => s.distanceTo(v) < 0.01)) sudut.push(v);
  }
  return [part(bola(170, 110), (v) => {
    const d = sudut.map((s) => s.dot(v)).sort((a, b) => b - a);
    return d[0] > 0.925 ? '#2f3338' : d[0] - d[1] < 0.02 ? '#b9bfc4' : '#fbfaf7';
  }, { p: [0, 0.65, 0], s: 0.65 })];
};
const rubik = (): Geo => {
  const g: Geo = [part(kotak(0.88, 0.88, 0.88, 0.07), '#2b2a29', { p: [0, 0.44, 0] })];
  const W = ['#e2453c', '#ffd045', '#4a90dd', '#46a862', '#f28b30', '#f8f7f3'];
  const muka: V3[] = [[0, 0, 0], [0, Math.PI, 0], [0, Math.PI / 2, 0], [0, -Math.PI / 2, 0], [-Math.PI / 2, 0, 0]];
  muka.forEach((r, f) => {
    for (let i = 0; i < 9; i++) {
      const q = new THREE.Vector3(((i % 3) - 1) * 0.275, (Math.floor(i / 3) - 1) * 0.275, 0.443).applyEuler(new THREE.Euler(...r));
      g.push(part(kotak(0.24, 0.24, 0.02, 0.009), W[(i * 5 + f * 2 + (i >> 1)) % 6], { p: [q.x, q.y + 0.44, q.z], r }));
    }
  });
  return g;
};
const gasing = (): Geo => [
  part(putar([[0, 0], [0.03, 0.02], [0.05, 0.13], [0.16, 0.22], [0.42, 0.42], [0.46, 0.52], [0.38, 0.63], [0.14, 0.7], [0.06, 0.76], [0.05, 0.98], [0.08, 1.02], [0.06, 1.08], [0, 1.09]], 48), (v) => (v.y < 0.15 ? '#c9a15c' : v.y < 0.33 ? '#4a90dd' : v.y < 0.44 ? '#ffd045' : v.y < 0.57 ? '#e2453c' : v.y < 0.72 ? '#ffd045' : '#c9a15c'), { flat: true }),
];
const bebek = (): Geo => [
  part(putar([[0, 0], [0.3, 0.01], [0.46, 0.2], [0.44, 0.42], [0.24, 0.55], [0, 0.57]], 36), '#ffd23f', { s: [1.08, 1, 0.9] }),
  part(new THREE.ConeGeometry(0.17, 0.36, 18), '#ffd23f', { p: [-0.46, 0.48, 0], r: [0, 0, 0.95], s: [1, 1, 0.8] }),
  part(bola(28, 20), '#ffd23f', { p: [0.2, 0.78, 0], s: 0.29 }),
  part(bola(18, 10), '#f28b30', { p: [0.5, 0.75, 0], s: [0.15, 0.035, 0.13] }),
  part(bola(18, 10), '#e2752a', { p: [0.47, 0.71, 0], s: [0.12, 0.03, 0.11] }),
  ...[-1, 1].flatMap((k) => [part(bola(12, 8), '#26221f', { p: [0.36, 0.87, 0.185 * k], s: 0.045 }), part(bola(8, 6), '#ffffff', { p: [0.385, 0.885, 0.215 * k], s: 0.015 }), part(bola(20, 14), '#f6bf2c', { p: [-0.1, 0.36, 0.38 * k], r: [0, 0, 0.25], s: [0.25, 0.15, 0.08] })]),
];

const balon = (): Geo => [
  part(putar([[0, 0.12], [0.1, 0.17], [0.44, 0.48], [0.82, 1.0], [0.86, 1.35], [0.6, 1.76], [0.24, 1.92], [0, 1.94]], 48), (v) => gradasi('#c94f9b', '#f08cc6', v.y / 1.9)),
  part(new THREE.ConeGeometry(0.09, 0.12, 16), '#c04492', { p: [0, 0.08, 0] }),
  ...lekuk([[0, 0.04, 0], [0.18, 0.02, 0.18], [0.1, 0.02, 0.42], [0.36, 0.02, 0.5], [0.52, 0.02, 0.34]], 0.014, '#f7f4ee', 40),
];
const bantal = (): Geo => {
  const g = new THREE.SphereGeometry(1, 150, 80);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = (x: number, e: number) => Math.sign(x) * Math.abs(x) ** e;
    const [x, z] = [k(v.x, 0.42), k(v.z, 0.42)];
    const t = (1 - Math.abs(x) ** 4) * (1 - Math.abs(z) ** 4);
    p.setXYZ(i, x * 0.94 * (1 - 0.07 * (1 - z * z)), 0.34 + v.y * 0.36 * (0.12 + 0.88 * Math.sqrt(Math.max(0, t))), z * 0.68 * (1 - 0.09 * (1 - x * x)));
  }
  g.computeVertexNormals();
  const tepi = Array.from({ length: 49 }, (_, i): V3 => {
    const a = (i / 48) * TAU;
    const k = (x: number) => Math.sign(x) * Math.abs(x) ** 0.42;
    const [x, z] = [k(Math.cos(a)), k(Math.sin(a))];
    return [x * 0.945 * (1 - 0.07 * (1 - z * z)), 0.34, z * 0.685 * (1 - 0.09 * (1 - x * x))];
  });
  return [part(g, '#cfe0f7'), ...lekuk(tepi, 0.03, '#ffffff', 120), ...[-0.42, 0, 0.42].map((x) => part(silinder(0.07, 0.07, 0.03, 24), '#8fb8e6', { p: [x, 0.7, 0] }))];
};
const kardus = (): Geo => {
  const [c, d] = ['#c99a62', '#b4854f'];
  const flap = (p: V3, r: V3, w: number) => part(kotak(w, 0.035, 0.42, 0.012), '#d6aa74', { p, r });
  return [
    part(kotak(1.5, 0.05, 1.1, 0.02), d, { p: [0, 0.025, 0] }),
    ...[-1, 1].flatMap((k) => [part(kotak(1.5, 0.98, 0.05, 0.015), c, { p: [0, 0.5, 0.53 * k] }), part(kotak(0.05, 0.98, 1.06, 0.015), d, { p: [0.73 * k, 0.5, 0] }), flap([0, 0.95, 0.69 * k], [0.72 * k, 0, 0], 1.48), flap([0.89 * k, 0.95, 0], [0.72, (Math.PI / 2) * k, 0], 1.04)]),
    part(kotak(0.2, 0.7, 0.012, 0.005), '#e8d9a8', { p: [0, 0.36, 0.557] }),
    ...[0, 0.24].flatMap((x) => [part(kotak(0.03, 0.17, 0.012, 0.005), '#6f4c28', { p: [0.42 + x, 0.27, 0.557] }), part(new THREE.ConeGeometry(0.065, 0.09, 3), '#6f4c28', { p: [0.42 + x, 0.39, 0.557], s: [1, 1, 0.12] })]),
  ];
};
const batu = (): Geo => {
  const g = new THREE.SphereGeometry(1, 56, 40);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = 1 + 0.07 * Math.sin(v.x * 2.6 + 1) * Math.cos(v.z * 3.1) + 0.05 * Math.sin(v.y * 4 + v.x * 3) + 0.018 * Math.sin(v.x * 9 + v.z * 8);
    p.setXYZ(i, v.x * 0.62 * n, Math.max(0, 0.42 + v.y * 0.44 * n), v.z * 0.52 * n);
  }
  g.computeVertexNormals();
  return [part(g, (q) => { const a = Math.abs(acak(Math.round(q.x * 40) * 3 + Math.round(q.y * 40) * 17 + Math.round(q.z * 40) * 7)); return a > 0.93 ? '#c3c6c6' : a < 0.09 ? '#656a6d' : gradasi('#7d8386', '#a0a5a6', q.y); }, { flat: true })];
};
const barbel = (): Geo => {
  const r: V3 = [0, 0, Math.PI / 2];
  return [
    part(silinder(0.075, 0.075, 0.72, 24), (v) => (Math.floor((v.y + 1) * 26) % 2 ? '#aeb6bc' : '#dfe4e7'), { p: [0, 0.33, 0], r, flat: true }),
    ...[-1, 1].flatMap((k) => [part(silinder(0.33, 0.33, 0.24, 48), '#363c44', { p: [0.42 * k, 0.33, 0], r }), part(new THREE.TorusGeometry(0.31, 0.035, 10, 48), '#4b535d', { p: [0.54 * k, 0.33, 0], r: [0, Math.PI / 2, 0] }), part(silinder(0.12, 0.12, 0.05, 28), '#d7dcdf', { p: [0.555 * k, 0.33, 0], r })]),
  ];
};
const WK = ['#e2453c', '#4a90dd', '#ffd045', '#46a862', '#9b63c9', '#f28b30'];
const toplesIsi = (): Geo => {
  const g: Geo = [part(silinder(0.44, 0.44, 0.16, 40), '#e2453c', { p: [0, 1.17, 0] }), part(cincin(0.44, 0.025), '#b8332c', { p: [0, 1.1, 0], r: [Math.PI / 2, 0, 0] })];
  let i = 0;
  for (let l = 0; l < 5; l++)
    for (const [r, n] of [[0.3, 7], [0.09, l % 2 ? 1 : 2]] as const)
      for (let k = 0; k < n; k++, i++) {
        const a = (k / n) * TAU + l * 0.45;
        g.push(part(bola(14, 10), WK[(i * 5 + l) % 6], { p: [Math.cos(a) * r, 0.17 + l * 0.185, Math.sin(a) * r], s: 0.112 }));
      }
  return g;
};
const toplesKaca = (): Geo => [part(putar([[0, 0.02], [0.4, 0.02], [0.48, 0.12], [0.48, 0.5], [0.48, 0.88], [0.42, 1.06], [0.4, 1.1]], 48), '#ffffff')];

const RESEP: Record<BarangId, () => Geo> = { semangka, melon, nanas, pepaya, apel, jeruk, stroberi, tas, sepatu, buku, susu, bekal, pensil, mobil, beruang, bola: bolaKaki, rubik, gasing, bebek, balon, bantal, kardus, batu, barbel, toples: toplesIsi };
const LATEKS = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.12 });
const BESI = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.55 });
const BAHAN: Partial<Record<BarangId, THREE.Material>> = { nanas: DOF, tas: DOF, buku: DOF, beruang: DOF, bantal: DOF, kardus: DOF, batu: DOF, balon: LATEKS, bebek: LATEKS, barbel: BESI };
export const Barang: React.FC<{ id: BarangId }> = ({ id }) => (
  <>
    <Diam n={`b-${id}`} b={RESEP[id]} m={BAHAN[id] ?? HALUS} />
    {id === 'toples' && <Diam n="b-kaca" b={toplesKaca} m={KACA} bayang={false} renderOrder={2} />}
  </>
);

/* --- units ------------------------------------------------------------------ */
export const KUBUS = 0.56;
export const KELERENG = 0.25;
export const [KOIN_R, KOIN_T] = [0.4, 0.17];
const kubusKayu = (): Geo => [part(kotak(KUBUS, KUBUS, KUBUS, 0.05), (v) => (Math.abs(Math.sin(v.y * 34 + Math.sin(v.x * 7) * 1.4)) < 0.2 ? '#cf9a5c' : '#e6b87c'), { p: [0, KUBUS / 2, 0] }), ...([0, 1, 2, 3] as const).map((k) => part(kotak(KUBUS * 0.62, KUBUS * 0.62, 0.012, 0.004), '#f1cd98', { p: [Math.sin((k * Math.PI) / 2) * (KUBUS / 2), KUBUS / 2, Math.cos((k * Math.PI) / 2) * (KUBUS / 2)], r: [0, (k * Math.PI) / 2, 0] }))];
const kelereng = (w: string) => (): Geo => [part(bola(64, 44), (v) => (Math.abs(Math.sin(Math.atan2(v.z, v.x) * 1.5 + v.y * 2.6)) < 0.34 ? '#ffffff' : w), { p: [0, KELERENG, 0], s: KELERENG })];
const koin = (): Geo => {
  const y = KOIN_T / 2;
  const bintang = Array.from({ length: 10 }, (_, i): [number, number] => [Math.sin((i * TAU) / 10) * (i % 2 ? 0.085 : 0.2), Math.cos((i * TAU) / 10) * (i % 2 ? 0.085 : 0.2)]);
  return [
    part(silinder(KOIN_R, KOIN_R, KOIN_T - 0.04, 60), (v) => (Math.floor((Math.atan2(v.z, v.x) / TAU + 1) * 60) % 2 ? '#d99c22' : '#ffd050'), { p: [0, y, 0], flat: true }),
    ...[0.012, KOIN_T - 0.012].map((h) => part(cincin(KOIN_R - 0.035, 0.03, 52), '#ffd862', { p: [0, h, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.6] })),
    papan(bintang, 0.04, 0.01, '#ffe48a', { p: [0, KOIN_T - 0.02, 0], r: [-Math.PI / 2, 0, 0] }, true),
  ];
};
const EMAS = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.5 });
export const Satuan: React.FC<{ id: SatuanId; i?: number }> = ({ id, i = 0 }) =>
  id === 'kubus' ? <Diam n="s-kubus" b={kubusKayu} m={DOF} /> : id === 'koin' ? <Diam n="s-koin" b={koin} m={EMAS} /> : <Diam n={`s-kelereng${i % 6}`} b={kelereng(WK[i % 6])} m={LATEKS} />;

/* --- balance ----------------------------------------------------------------- */
/** beam pivot, arm, length of the hangers down to the pan, and its inner floor */
export const [POROS_Y, LENGAN, GANTUNG, PIRING_R] = [6.05, 4.05, 4.35, 1.95];
export const PIRING_Y = POROS_Y - GANTUNG + 0.07;
const KAYU = '#a86f3d';
const tiang = (): Geo => [
  part(putar([[0, 0], [1.72, 0], [1.76, 0.12], [1.66, 0.26], [1.3, 0.3], [0.72, 0.4], [0.38, 0.62], [0, 0.62]], 56), (v) => (v.y > 0.1 && v.y < 0.2 ? '#8a5629' : KAYU)),
  part(putar([[0.36, 0.5], [0.3, 0.8], [0.2, 1.1], [0.17, 2.2], [0.17, 4.2], [0.21, 5.2], [0.28, 5.5], [0.2, 5.75], [0.17, 5.95]], 36), (v) => ((v.y > 0.95 && v.y < 1.1) || (v.y > 5.4 && v.y < 5.56) ? '#8a5629' : KAYU)),
];
const kuningan = (): Geo => [
  part(cincin(0.32, 0.05), '#e3b557', { p: [0, 0.72, 0], r: [Math.PI / 2, 0, 0] }),
  part(cincin(0.2, 0.045), '#e3b557', { p: [0, 1.32, 0], r: [Math.PI / 2, 0, 0] }),
  ...[-1, 1].map((k) => part(kotak(0.16, 0.62, 0.05, 0.02), '#d8a848', { p: [0, POROS_Y - 0.08, 0.17 * k] })),
  part(silinder(0.075, 0.075, 0.66, 24), '#f0cb78', { p: [0, POROS_Y, 0], r: [Math.PI / 2, 0, 0] }),
  part(bola(20, 14), '#f0cb78', { p: [0, POROS_Y, 0.35], s: 0.12 }),
];
const lengan = (): Geo => [
  papan([[-LENGAN - 0.14, -0.07], [-LENGAN - 0.14, 0.09], [-2, 0.17], [-0.5, 0.3], [0, 0.42], [0.5, 0.3], [2, 0.17], [LENGAN + 0.14, 0.09], [LENGAN + 0.14, -0.07], [2, -0.09], [0.5, -0.16], [0, -0.2], [-0.5, -0.16], [-2, -0.09]], 0.2, 0.05, '#dfae4e'),
  ...[-1, 1].flatMap((k) => [part(cincin(0.13, 0.035, 26), '#f0cb78', { p: [LENGAN * k, -0.14, 0] }), part(bola(18, 12), '#f0cb78', { p: [(LENGAN + 0.18) * k, 0.01, 0], s: 0.13 })]),
  part(putar([[0, 0], [0.1, 0.03], [0.14, 0.16], [0.07, 0.3], [0, 0.42]], 24), '#f0cb78', { p: [0, 0.38, 0] }),
];
const RANTAI = Array.from({ length: 3 }, (_, i): [number, number] => [Math.cos(Math.PI / 2 + (i * TAU) / 3 + Math.PI) * (PIRING_R - 0.05), Math.sin(Math.PI / 2 + (i * TAU) / 3 + Math.PI) * (PIRING_R - 0.05)]);
/** Pan with its three cords; the origin is the end of the beam. */
const piring = (): Geo => [
  part(putar([[0, -GANTUNG + 0.02], [1.2, -GANTUNG + 0.02], [1.66, -GANTUNG + 0.06], [1.9, -GANTUNG + 0.2], [PIRING_R + 0.03, -GANTUNG + 0.27], [PIRING_R - 0.03, -GANTUNG + 0.29], [1.84, -GANTUNG + 0.24], [1.6, -GANTUNG + 0.1], [1.2, -GANTUNG + 0.07], [0, -GANTUNG + 0.07]], 64), (v) => (Math.hypot(v.x, v.z) > PIRING_R - 0.06 ? '#f6d68c' : '#e6b95f')),
  ...RANTAI.map(([x, z]) => part(bola(12, 8), '#f0cb78', { p: [x, -GANTUNG + 0.32, z], s: 0.07 })),
  part(cincin(0.11, 0.03, 24), '#f0cb78', { p: [0, -0.27, 0], r: [0, Math.PI / 2, 0] }),
  part(putar([[0, 0], [0.14, 0.02], [0.17, 0.09], [0.07, 0.18], [0, 0.2]], 24), '#dfae4e', { p: [0, -0.6, 0] }),
];
const tali = (): Geo => RANTAI.flatMap(([x, z]) => batang([x, -GANTUNG + 0.33, z], [x * 0.05, -0.52, z * 0.05], 0.018, '#8a7350'));
const jarumPenunjuk = (): Geo => [papan([[-0.055, 0], [0.055, 0], [0.028, -2.3], [0, -2.5], [-0.028, -2.3]], 0.05, 0.012, '#d8413a', {}, true)];
export const Tiang: React.FC = () => <><Diam n="tiang" b={tiang} m={HALUS} /><Diam n="kuningan" b={kuningan} m={LOGAM} /></>;
export const Lengan: React.FC = () => <><Diam n="lengan" b={lengan} m={LOGAM} /><Diam n="penunjuk" b={jarumPenunjuk} position={[0, -0.12, 0.3]} /></>;
export const PiringGantung: React.FC = () => <><Diam n="piring" b={piring} m={LOGAM} /><Diam n="tali" b={tali} m={DOF} /></>;

/* --- wooden trays and steps ----------------------------------------------------- */
const nampan = (w: number, d: number) => (): Geo => [
  part(kotak(w, 0.12, d, 0.05), '#c08a53', { p: [0, 0.07, 0] }),
  ...[-1, 1].flatMap((k) => [part(kotak(w, 0.26, 0.13, 0.05), '#a86f3d', { p: [0, 0.14, (d / 2 - 0.065) * k] }), part(kotak(0.13, 0.26, d, 0.05), '#a86f3d', { p: [(w / 2 - 0.065) * k, 0.14, 0] })]),
];
export const NAMPAN_Y = 0.13;
export const Nampan: React.FC<{ w: number; d: number }> = ({ w, d }) => <Diam n={`nampan-${w}-${d}`} b={nampan(w, d)} m={DOF} />;
export const [TANGGA_DX, TANGGA_H] = [2.25, [0.66, 0.98, 1.3]];
const tangga = (): Geo => TANGGA_H.flatMap((h, i) => [part(kotak(2.17, h, 2.2, 0.07), ['#d9b07c', '#c8995f', '#b58147'][i], { p: [(i - 1) * TANGGA_DX, h / 2, 0] }), part(kotak(1.9, 0.03, 1.92, 0.012), '#fbf6ea', { p: [(i - 1) * TANGGA_DX, h + 0.01, 0] })]);
export const Tangga: React.FC = () => <Diam n="tangga" b={tangga} m={DOF} />;
