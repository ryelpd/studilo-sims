import * as THREE from 'three';
import { batang, bola, cincin, gradasi, kotak, lekuk, papan, part, pindah, putar, silinder, type Geo, type V3 } from './model';
import { bunga } from './taman';
import { HIJAU, dedaunan } from './pohon';

/* Small buildings for the neighbourhood and the child's map. They stand on y = 0 and look towards +z. */

const R90 = Math.PI / 2;
const TAU = Math.PI * 2;
export const jendela = (x: number, y: number, z: number, w: number, h: number, kaca = '#a9d6ee'): Geo => [part(kotak(w + 0.1, h + 0.1, 0.05, 0.015), '#ffffff', { p: [x, y, z] }), part(kotak(w, h, 0.06, 0.01), (v) => gradasi(kaca, '#e6f6fd', v.y / h + 0.5), { p: [x, y, z + 0.005] }), part(kotak(0.03, h, 0.07, 0.005), '#ffffff', { p: [x, y, z + 0.008] }), part(kotak(w + 0.16, 0.05, 0.1, 0.015), '#ffffff', { p: [x, y - h / 2 - 0.05, z + 0.03] })];
const pintu = (x: number, z: number, w = 0.42, h = 0.8, c = '#8a5a34'): Geo => [part(kotak(w + 0.1, h + 0.05, 0.05, 0.015), '#ffffff', { p: [x, h / 2 + 0.02, z] }), part(kotak(w, h, 0.07, 0.02), c, { p: [x, h / 2, z] }), part(kotak(w * 0.6, h * 0.3, 0.08, 0.01), gradasi(c, '#ffffff', 0.18), { p: [x, h * 0.7, z] }), part(bola(8, 6), '#e8c15a', { p: [x + w * 0.32, h * 0.46, z + 0.045], s: 0.026 })];
/** Gable roof over w × d with rows of tiles; the ridge runs along x. Origin at its lower edge. */
export const genting = (w: number, h: number, d: number, c: string): Geo => {
  const a = Math.atan2(h, d / 2);
  const l = Math.hypot(h, d / 2) + 0.05;
  const n = Math.max(4, Math.round(l / 0.15));
  return [
    ...[-1, 1].flatMap((s) => pindah([part(kotak(w, 0.07, l, 0.025), c, {}), ...Array.from({ length: n }, (_, i) => part(kotak(w + 0.01, 0.045, l / n - 0.02, 0.018), i % 2 ? c : gradasi(c, '#ffffff', 0.12), { p: [0, 0.045, -l / 2 + ((i + 0.5) * l) / n], r: [s * 0.08, 0, 0] }))], { p: [0, h / 2 + 0.03, (s * d) / 4], r: [s * a, 0, 0] })),
    part(silinder(0.06, 0.06, w + 0.04, 14), gradasi(c, '#000000', 0.18), { p: [0, h + 0.07, 0], r: [0, 0, R90] }),
  ];
};
const segitiga = (w: number, h: number, x: number, y: number, c: string): Geo => [part(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]), { depth: 0.04, bevelEnabled: false }).rotateY(R90), c, { p: [x - 0.02, y, 0] })];
const badan = (w: number, h: number, d: number, c: string, kaki = '#cfc4b1'): Geo => [part(kotak(w, h, d, 0.03), c, { p: [0, h / 2, 0] }), part(kotak(w + 0.1, 0.13, d + 0.1, 0.03), kaki, { p: [0, 0.065, 0] })];
const semak = (x: number, z: number, s = 1): Geo => dedaunan(([[0, 0.1, 0, 0.13], [0.12, 0.07, 0.03, 0.1], [-0.12, 0.07, 0.02, 0.1]] as Array<[number, number, number, number]>).map(([a, y, b, r]) => [x + a * s, y * s, z + b * s, r * s]), 0.075, HIJAU);
const papanNama = (x: number, y: number, z: number, w: number, c: string): Geo => [part(kotak(w, 0.22, 0.05, 0.02), c, { p: [x, y, z] }), ...[-0.24, 0, 0.24].map((q) => part(kotak(w * 0.2, 0.05, 0.02, 0.005), '#ffffff', { p: [x + q * w, y, z + 0.03] }))];

export const rumahku = (): Geo => [
  ...badan(2.05, 1.15, 1.35, '#fff1d2'), ...genting(2.45, 0.78, 1.85, '#d9553b').map((g) => g.translate(0, 1.1, 0)), ...[-1, 1].flatMap((k) => segitiga(1.35, 0.6, k * 1.0, 1.13, '#fff1d2')),
  ...pintu(0, 0.68, 0.44, 0.82, '#2f7f9f'), ...jendela(-0.64, 0.68, 0.68, 0.4, 0.42), ...jendela(0.64, 0.68, 0.68, 0.4, 0.42),
  // porch
  ...pindah(genting(0.86, 0.24, 0.72, '#d9553b'), { p: [0, 0.98, 0.95] }), ...[-0.34, 0.34].flatMap((x) => batang([x, 0.08, 1.2], [x, 1.02, 1.2], 0.035, '#ffffff')), part(kotak(0.9, 0.1, 0.62, 0.03), '#e2d6c1', { p: [0, 0.05, 1.0] }),
  part(kotak(0.24, 0.6, 0.24, 0.03), '#b9674a', { p: [0.62, 1.78, -0.32] }), part(kotak(0.32, 0.08, 0.32, 0.03), '#fff6e4', { p: [0.62, 2.1, -0.32] }),
  ...[-0.64, 0.64].flatMap((x) => [part(kotak(0.5, 0.1, 0.16, 0.03), '#c98a52', { p: [x, 0.36, 0.78] }), ...[-0.15, 0, 0.15].map((q, i) => part(bola(10, 8), ['#e8453c', '#ffd23f', '#f08cc6'][(i + (x > 0 ? 1 : 0)) % 3], { p: [x + q, 0.45, 0.79], s: 0.055 }))]), ...semak(-0.88, 0.86, 1.15), ...semak(0.9, 0.86, 1.15),
  ...pindah([part(new THREE.ExtrudeGeometry((() => { const s = new THREE.Shape(); s.moveTo(0, -0.5); s.bezierCurveTo(-0.95, 0.1, -0.55, 0.72, 0, 0.3); s.bezierCurveTo(0.55, 0.72, 0.95, 0.1, 0, -0.5); return s; })(), { depth: 0.12, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 16 }), '#ffffff')], { p: [0, 1.42, 0.8], r: [-0.1, 0, 0], s: 0.24 }),
];
export const tetangga = (): Geo => [
  ...badan(1.95, 1.1, 1.3, '#dfeef2'), ...genting(2.3, 0.68, 1.75, '#4d84b8').map((g) => g.translate(0, 1.05, 0)), ...[-1, 1].flatMap((k) => segitiga(1.3, 0.54, k * 0.95, 1.08, '#dfeef2')),
  ...pintu(-0.5, 0.66, 0.42, 0.8, '#a5673b'), part(kotak(0.62, 0.08, 0.32, 0.02), '#d8cfbf', { p: [-0.5, 0.04, 0.84] }), ...jendela(0.36, 0.66, 0.66, 0.74, 0.42), ...semak(0.22, 0.86, 1.2), ...semak(0.62, 0.84, 1.0),
];
export const bendera = (h = 2.3): Geo => {
  const kain = (y0: number, c: string) => { const g = new THREE.PlaneGeometry(0.66, 0.22, 18, 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.05 * Math.sin((p.getX(i) + 0.33) * 9)); g.computeVertexNormals(); const b = g.clone(); b.scale(1, 1, 1); b.index!.array.reverse(); b.computeVertexNormals(); return [part(g, c, { p: [0.35, y0, 0] }), part(b, c, { p: [0.35, y0, -0.004] })]; };
  return [part(silinder(0.12, 0.15, 0.1, 20), '#d5d0c5', { p: [0, 0.05, 0] }), ...batang([0, 0, 0], [0, h, 0], 0.024, '#e3e6e8'), part(bola(10, 8), '#e6b83a', { p: [0, h + 0.02, 0], s: 0.045 }), ...kain(h - 0.15, '#d3222a'), ...kain(h - 0.37, '#ffffff')];
};
export const sekolah = (): Geo => [
  ...badan(2.7, 1.12, 1.3, '#fff3d6'), part(kotak(2.72, 0.28, 1.32, 0.02), '#d0503a', { p: [0, 0.16, 0] }), ...genting(3.0, 0.62, 1.75, '#b5472f').map((g) => g.translate(0, 1.08, 0)), ...[-1, 1].flatMap((k) => segitiga(1.3, 0.48, k * 1.32, 1.1, '#fff3d6')),
  // tower over the door
  part(kotak(0.78, 1.72, 0.4, 0.03), '#ffe6b0', { p: [0, 0.86, 0.62] }), papan([[-0.5, 0], [0.5, 0], [0, 0.42]], 0.5, 0.02, '#c9482f', { p: [0, 1.7, 0.62] }, true), part(silinder(0.2, 0.2, 0.04, 32), '#ffffff', { p: [0, 1.42, 0.83], r: [R90, 0, 0] }), part(kotak(0.022, 0.14, 0.02, 0.004), '#31302d', { p: [0, 1.47, 0.86] }), part(kotak(0.1, 0.022, 0.02, 0.004), '#31302d', { p: [0.045, 1.42, 0.86] }),
  ...pintu(0, 0.82, 0.48, 0.82), ...[-1.05, -0.63, 0.63, 1.05].flatMap((x) => jendela(x, 0.7, 0.65, 0.27, 0.38)), ...papanNama(0, 1.06, 0.83, 0.68, '#26477d'), ...pindah(bendera(), { p: [-1.45, 0, 1.05] }),
];
export const toko = (): Geo => [
  ...badan(2.1, 1.42, 1.2, '#f6ead2'), part(kotak(2.24, 0.14, 1.34, 0.03), '#c8573a', { p: [0, 1.46, 0] }), part(kotak(1.3, 0.72, 0.05, 0.02), '#8cc4e4', { p: [-0.26, 0.6, 0.61] }), part(kotak(1.42, 0.12, 0.26, 0.02), '#b07c43', { p: [-0.26, 0.28, 0.72] }),
  ...[[-0.78, '#e4572e'], [-0.52, '#2f9468'], [-0.26, '#f2b52d'], [0, '#3f78c2'], [0.24, '#c86ba0']].map(([x, c], i) => part(i % 2 ? silinder(0.075, 0.075, 0.24, 18) : kotak(0.16, 0.2, 0.1, 0.02), c as string, { p: [x as number, 0.45, 0.72] })), ...pintu(0.76, 0.6, 0.38, 0.86),
  ...Array.from({ length: 11 }, (_, i) => part(kotak(0.198, 0.045, 0.62, 0.012), i % 2 ? '#ffffff' : '#2f9468', { p: [-1.0 + i * 0.2, 1.1, 0.84], r: [0.36, 0, 0] })), ...papanNama(0, 1.32, 0.63, 1.1, '#26477d'),
  ...pindah([part(kotak(0.36, 0.2, 0.28, 0.02), '#c98a52', { p: [0, 0.1, 0] }), ...[[-0.09, -0.06], [0.09, -0.05], [0, 0.05], [-0.1, 0.07], [0.11, 0.08]].map(([x, z], i) => part(bola(12, 9), i % 2 ? '#f28b30' : '#e8453c', { p: [x, 0.23, z], s: 0.068 }))], { p: [-1.0, 0, 1.0] }),
];
/** Slide, swing and sandpit. */
export const taman = (): Geo => [
  part(silinder(1.28, 1.32, 0.06, 56), '#ecd9ae', { p: [0, 0.03, 0], s: [1, 1, 0.74] }), ...Array.from({ length: 26 }, (_, i) => { const a = (i / 26) * TAU; return part(bola(10, 8), i % 2 ? '#c9b48a' : '#d9c79c', { p: [Math.cos(a) * 1.3, 0.05, Math.sin(a) * 0.96], s: [0.12, 0.07, 0.1] }); }),
  // slide
  ...[[-1.0, -0.42], [-1.0, 0.1], [-0.62, -0.42], [-0.62, 0.1]].flatMap(([x, z]) => batang([x, 0.05, z], [x, 1.35, z], 0.036, '#e8453c')), part(kotak(0.5, 0.06, 0.62, 0.02), '#ffd23f', { p: [-0.81, 0.86, -0.16] }), ...[0.2, 0.4, 0.6, 0.8].flatMap((y) => batang([-1.0, y, -0.16 - 0.26], [-1.0, y, 0.1], 0.022, '#ffd23f')), papan([[-0.4, 0], [0.4, 0], [0, 0.34]], 0.7, 0.02, '#3f8fd8', { p: [-0.81, 1.34, -0.16], r: [0, 0, 0] }, true),
  ...pindah([part(kotak(1.12, 0.05, 0.44, 0.02), '#ff9f43'), ...[-1, 1].map((k) => part(kotak(1.12, 0.14, 0.05, 0.02), '#f0862a', { p: [0, 0.06, k * 0.22] }))], { p: [-0.13, 0.52, -0.16], r: [0, 0, -0.72] }), part(kotak(0.3, 0.05, 0.44, 0.02), '#ff9f43', { p: [0.38, 0.14, -0.16] }),
  // swing
  ...[0.55, 1.22].flatMap((x) => [...batang([x, 0.04, 0.02], [x, 1.18, 0.34], 0.034, '#3f9a5f'), ...batang([x, 0.04, 0.66], [x, 1.18, 0.34], 0.034, '#3f9a5f')]), ...batang([0.48, 1.18, 0.34], [1.29, 1.18, 0.34], 0.04, '#3f9a5f'), ...[0.74, 1.04].flatMap((x) => batang([x, 1.18, 0.34], [x, 0.42, 0.5], 0.012, '#8b8f94')), part(kotak(0.4, 0.05, 0.18, 0.02), '#e8453c', { p: [0.89, 0.41, 0.5] }),
];
export const petakBunga = (): Geo => [...[[0, 0.16, '#e8453c', 1.15], [-0.26, 0, '#ffd23f', 1], [0.27, 0.02, '#f08cc6', 1.05], [0.04, -0.16, '#ffffff', 1.2], [-0.2, 0.26, '#f28b30', 0.85], [0.24, 0.28, '#8a6fd0', 0.85]].flatMap(([x, z, w, s]) => pindah(bunga(w as string, s as number), { p: [x as number, 0.02, z as number], s: 1.35 })), part(silinder(0.52, 0.56, 0.06, 36), '#8fc768', { p: [0, 0.03, 0.06], s: [1, 1, 0.78] })];
/** Wooden bridge over a river that flows along x. */
export const jembatan = (l = 1.5): Geo => [
  ...Array.from({ length: 9 }, (_, i) => { const u = (i + 0.5) / 9 - 0.5; return part(kotak(0.86, 0.06, l / 9 - 0.015, 0.015), i % 2 ? '#c98f58' : '#b97f49', { p: [0, 0.12 + 0.2 * Math.cos(u * Math.PI), u * l], r: [Math.sin(u * Math.PI) * 0.4, 0, 0] }); }),
  ...[-1, 1].flatMap((k) => [...lekuk([-0.5, -0.25, 0, 0.25, 0.5].map((u): V3 => [k * 0.42, 0.5 + 0.2 * Math.cos(u * Math.PI), u * l]), 0.032, '#8a5a34', 20), ...[-0.48, -0.16, 0.16, 0.48].flatMap((u) => batang([k * 0.42, 0.08 + 0.2 * Math.cos(u * Math.PI), u * l], [k * 0.42, 0.52 + 0.2 * Math.cos(u * Math.PI), u * l], 0.03, '#a9713d'))]),
];
const roda = (x: number, z: number, r = 0.155): Geo => [part(silinder(r, r, 0.12, 24), '#25282c', { p: [x, r, z], r: [R90, 0, 0] }), part(silinder(r * 0.52, r * 0.52, 0.13, 18), '#d6dadd', { p: [x, r, z], r: [R90, 0, 0] })];
/** Drives towards +x. */
export const mobil = (c: string) => (): Geo => [
  part(kotak(1.3, 0.3, 0.62, 0.1), c, { p: [0, 0.32, 0] }), part(kotak(0.74, 0.3, 0.54, 0.11), c, { p: [-0.06, 0.55, 0] }), part(kotak(0.64, 0.19, 0.56, 0.05), '#2a3b4d', { p: [-0.06, 0.57, 0] }), part(kotak(0.75, 0.17, 0.46, 0.05), '#2a3b4d', { p: [-0.06, 0.57, 0] }), part(kotak(0.05, 0.24, 0.57, 0.015), c, { p: [-0.07, 0.56, 0] }),
  ...[-1, 1].map((k) => part(bola(10, 8), '#fff3c4', { p: [0.64, 0.36, 0.2 * k], s: [0.03, 0.05, 0.06] })), part(kotak(0.03, 0.06, 0.5, 0.01), '#a8231e', { p: [-0.645, 0.38, 0] }), ...[-0.4, 0.4].flatMap((x) => [-0.28, 0.28].flatMap((z) => roda(x, z))),
];

export const gawang = (w = 1.5, h = 1.15): Geo => [...batang([-w / 2, 0, 0], [-w / 2, h, 0], 0.045, '#ffffff'), ...batang([w / 2, 0, 0], [w / 2, h, 0], 0.045, '#ffffff'), ...batang([-w / 2, h, 0], [w / 2, h, 0], 0.045, '#ffffff'), ...Array.from({ length: 7 }, (_, i) => batang([-w / 2 + ((i + 0.5) * w) / 7, h, 0], [-w / 2 + ((i + 0.5) * w) / 7, 0, -0.5], 0.008, '#cfd6dc')).flat(), ...[0.25, 0.5, 0.75].flatMap((u) => batang([-w / 2, h * u, -0.5 * (1 - u)], [w / 2, h * u, -0.5 * (1 - u)], 0.008, '#cfd6dc'))];

/* ------------------------------------------------- places on the map */
const tiang = (x: number, z: number, h: number, c = '#ffffff', r = 0.06): Geo => [part(silinder(r, r * 1.1, h, 20), c, { p: [x, h / 2, z] }), part(kotak(r * 3, 0.07, r * 3, 0.015), c, { p: [x, 0.035, z] }), part(kotak(r * 3, 0.07, r * 3, 0.015), c, { p: [x, h - 0.035, z] })];
const bukuTegak = (x: number, y: number, z: number, n: number, s = 1): Geo => Array.from({ length: n }, (_, i) => { const h = (0.24 + ((i * 7) % 4) * 0.035) * s; return part(kotak(0.07 * s, h, 0.16 * s, 0.01), ['#e8694f', '#3f7fd0', '#f2b52d', '#4fb58c', '#8a6fd0'][(i * 3) % 5], { p: [x + i * 0.082 * s, y + h / 2, z] }); });
/** Library: columns, a big open book over the door, books behind the window. */
export const perpustakaan = (): Geo => [
  ...badan(2.4, 1.3, 1.35, '#e6e0f3'), part(kotak(2.56, 0.12, 1.75, 0.03), '#6b55a8', { p: [0, 1.36, 0.12] }), part(kotak(2.3, 0.16, 1.5, 0.03), '#7d68b8', { p: [0, 1.48, 0.1] }),
  part(kotak(2.5, 0.09, 0.5, 0.02), '#d5cdbd', { p: [0, 0.045, 0.9] }), part(kotak(2.3, 0.09, 0.34, 0.02), '#e2dbcc', { p: [0, 0.135, 0.86] }), ...[-1.05, -0.42, 0.42, 1.05].flatMap((x) => pindah(tiang(x, 0.9, 1.14), { p: [0, 0.17, 0] })),
  ...pintu(0, 0.68, 0.5, 0.84, '#8a5a34').map((g) => g.translate(0, 0.14, 0)), ...[-0.73, 0.73].flatMap((x) => [...jendela(x, 0.76, 0.68, 0.46, 0.56, '#fbe9b8'), ...bukuTegak(x - 0.17, 0.51, 0.76, 5, 0.9)]),
  ...pindah([-1, 1].flatMap((k) => [part(kotak(0.5, 0.05, 0.62, 0.02), '#e8694f', { p: [k * 0.24, 0.0, 0], r: [0, 0, k * 0.22] }), part(kotak(0.46, 0.07, 0.56, 0.025), '#ffffff', { p: [k * 0.23, 0.05, 0], r: [0, 0, k * 0.22] }), ...[0.15, 0.05, -0.05, -0.15].map((z) => part(kotak(0.3, 0.012, 0.025, 0.004), '#9aa7b8', { p: [k * 0.24, 0.094, z], r: [0, 0, k * 0.22] }))]), { p: [0, 1.86, 0.35], r: [0.85, 0, 0], s: 1.25 }),
];
/** Community health centre with a green cross and an ambulance. */
export const puskesmas = (): Geo => [
  ...badan(2.2, 1.1, 1.25, '#f7fbf8'), part(kotak(2.22, 0.2, 1.27, 0.02), '#4fb58c', { p: [0, 0.98, 0] }), part(kotak(2.36, 0.12, 1.42, 0.03), '#e4efe8', { p: [0, 1.15, 0] }),
  part(kotak(0.86, 0.76, 0.2, 0.05), '#ffffff', { p: [0, 1.56, 0.42] }), part(kotak(0.52, 0.18, 0.08, 0.02), '#2f9468', { p: [0, 1.56, 0.53] }), part(kotak(0.18, 0.52, 0.08, 0.02), '#2f9468', { p: [0, 1.56, 0.53] }),
  ...pintu(0, 0.63, 0.56, 0.78, '#8cc4e4'), part(kotak(0.96, 0.07, 0.5, 0.02), '#4fb58c', { p: [0, 0.94, 0.84] }), ...[-0.42, 0.42].flatMap((x) => batang([x, 0, 1.04], [x, 0.92, 1.04], 0.03, '#e4efe8')), ...[-0.74, 0.74].flatMap((x) => jendela(x, 0.62, 0.63, 0.42, 0.4)),
  ...pindah([...mobil('#ffffff')(), part(kotak(0.62, 0.42, 0.56, 0.06), '#ffffff', { p: [-0.3, 0.62, 0] }), part(kotak(1.31, 0.06, 0.63, 0.02), '#e8453c', { p: [0, 0.36, 0] }), part(kotak(0.16, 0.08, 0.3, 0.03), '#e8453c', { p: [0.08, 0.84, 0] }), part(kotak(0.24, 0.08, 0.02, 0.005), '#e8453c', { p: [-0.32, 0.64, 0.285] }), part(kotak(0.08, 0.24, 0.02, 0.005), '#e8453c', { p: [-0.32, 0.64, 0.285] })], { p: [-1.02, 0, 1.12], r: [0, 0.12, 0], s: 0.66 }), ...semak(0.98, 0.86, 1.2),
];
/** Traditional market: three stalls under striped awnings. */
export const pasar = (): Geo => [
  part(kotak(2.8, 0.06, 1.9, 0.02), '#e5d5b5', { p: [0, 0.03, 0] }),
  ...([[-0.92, '#e8694f', ['#e8453c', '#f28b30', '#6cb84c']], [0, '#3f7fd0', ['#f2c230', '#f2c230', '#e8453c']], [0.92, '#4fb58c', ['#8a6fd0', '#6cb84c', '#f28b30']]] as Array<[number, string, string[]]>).flatMap(([x, c, buah]) => [
    ...[-0.38, 0.38].flatMap((a) => [...batang([x + a, 0, -0.5], [x + a, 1.36, -0.5], 0.028, '#a8733c'), ...batang([x + a, 0, 0.42], [x + a, 1.1, 0.42], 0.028, '#a8733c')]), part(kotak(0.8, 0.46, 0.5, 0.02), '#c98a52', { p: [x, 0.28, 0.16] }), part(kotak(0.86, 0.05, 0.56, 0.015), '#dfae75', { p: [x, 0.53, 0.16], r: [0.16, 0, 0] }),
    ...buah.flatMap((w, i) => Array.from({ length: 6 }, (_, j) => part(bola(10, 8), w, { p: [x - 0.27 + i * 0.27 + ((j % 2) - 0.5) * 0.1, 0.61 - Math.floor(j / 2) * 0.022, 0.03 + Math.floor(j / 2) * 0.13], s: 0.062 }))),
    ...Array.from({ length: 6 }, (_, i) => part(kotak(0.148, 0.04, 1.2, 0.012), i % 2 ? '#ffffff' : c, { p: [x - 0.37 + i * 0.148, 1.27, 0.0], r: [0.26, 0, 0] })),
  ]),
  ...pindah([part(kotak(0.34, 0.2, 0.28, 0.02), '#b07c43', { p: [0, 0.1, 0] }), ...[[-0.08, -0.05], [0.08, -0.05], [0, 0.06]].map(([a, b]) => part(bola(12, 9), '#f28b30', { p: [a, 0.23, b], s: 0.075 }))], { p: [-0.46, 0.05, 0.74] }),
];
/** Football field with lines and two goals. */
export const lapangan = (): Geo => [
  part(kotak(3.2, 0.08, 2.1, 0.03), '#c9b48a', { p: [0, 0.04, 0] }), ...Array.from({ length: 8 }, (_, i) => part(kotak(0.375, 0.03, 1.9, 0.004), i % 2 ? '#6fb54e' : '#82c45f', { p: [-1.3125 + i * 0.375, 0.09, 0] })),
  ...[[0, 0.86, 2.86, 0.035], [0, -0.86, 2.86, 0.035], [-1.42, 0, 0.035, 1.75], [1.42, 0, 0.035, 1.75], [0, 0, 0.035, 1.72], [-1.06, 0.42, 0.72, 0.035], [-1.06, -0.42, 0.72, 0.035], [-0.7, 0, 0.035, 0.86], [1.06, 0.42, 0.72, 0.035], [1.06, -0.42, 0.72, 0.035], [0.7, 0, 0.035, 0.86]].map(([x, z, w, d]) => part(kotak(w, 0.012, d, 0.004), '#ffffff', { p: [x, 0.108, z] })), part(cincin(0.34, 0.018, 40), '#ffffff', { p: [0, 0.106, 0], r: [R90, 0, 0] }),
  ...pindah(gawang(0.72, 0.5), { p: [-1.42, 0.1, 0], r: [0, R90, 0] }), ...pindah(gawang(0.72, 0.5), { p: [1.42, 0.1, 0], r: [0, -R90, 0] }), part(bola(16, 12), '#ffffff', { p: [0.22, 0.2, 0.2], s: 0.095 }), ...[0, 1, 2, 3, 4].map((i) => part(bola(8, 6), '#31302d', { p: [0.22 + Math.cos(i * 1.26) * 0.066, 0.24 + (i % 2) * 0.02, 0.2 + Math.sin(i * 1.26) * 0.066], s: 0.03 })),
];
/** A little architect with a yellow helmet and a roll of plans. */
export const arsitek = (): Geo => [
  ...[-1, 1].flatMap((k) => [part(silinder(0.075, 0.085, 0.3, 18), '#2f4b7c', { p: [k * 0.1, 0.2, 0] }), part(bola(14, 10), '#7a4a2c', { p: [k * 0.1, 0.055, 0.035], s: [0.09, 0.055, 0.14] }), ...lekuk([[k * 0.17, 0.62, 0], [k * 0.29, 0.5, 0.03], [k * 0.25, 0.4, 0.14]], 0.05, '#e8694f', 10), part(bola(12, 10), '#e9b48c', { p: [k * 0.245, 0.385, 0.16], s: 0.058 })]),
  part(putar([[0, 0.3], [0.17, 0.31], [0.2, 0.42], [0.17, 0.62], [0.08, 0.7], [0, 0.71]], 28), '#e8694f'), part(bola(26, 20), '#e9b48c', { p: [0, 0.89, 0], s: [0.23, 0.225, 0.22] }), ...[-1, 1].flatMap((k) => [part(bola(12, 10), '#2b211c', { p: [k * 0.08, 0.885, 0.207], s: [0.028, 0.037, 0.016] }), part(bola(8, 6), '#ffffff', { p: [k * 0.08 + 0.01, 0.898, 0.222], s: 0.009 }), part(bola(10, 8), '#ef9f86', { p: [k * 0.135, 0.83, 0.18], s: [0.036, 0.024, 0.014] }), part(bola(10, 8), '#e9b48c', { p: [k * 0.225, 0.88, 0], s: [0.035, 0.05, 0.04] })]), ...lekuk([[-0.05, 0.808, 0.2], [0, 0.79, 0.205], [0.05, 0.808, 0.2]], 0.011, '#a3473a', 8),
  ...pindah([part(putar([[0.252, 0], [0.245, 0.05], [0.2, 0.14], [0.1, 0.2], [0.01, 0.215]], 30), '#f2b52d'), part(silinder(0.262, 0.268, 0.028, 34), '#e5a51d', { p: [0, 0, 0.02], s: [1, 1, 1.1] }), ...lekuk([[0, 0.06, -0.245], [0, 0.155, -0.18], [0, 0.216, 0], [0, 0.155, 0.18], [0, 0.06, 0.245]], 0.028, '#fbd468', 20)], { p: [0, 1.0, -0.015], r: [-0.16, 0, 0] }),
  part(silinder(0.05, 0.05, 0.5, 18), '#ffffff', { p: [0, 0.4, 0.2], r: [0, 0, R90] }), part(silinder(0.052, 0.052, 0.06, 18), '#3f7fd0', { p: [0, 0.4, 0.2], r: [0, 0, R90] }),
];

/* ------------------------------------------------- road, river, grass */
export const sungaiZ = (x: number) => 0.2 * Math.sin((x - 2.45) * 0.75);
/** Ribbon that follows the river; `l` is its half width. */
const pitaAir = (x0: number, x1: number, l: number, y: number, c: string | ((v: THREE.Vector3) => string | THREE.Color)): THREE.BufferGeometry => {
  const n = Math.round((x1 - x0) * 8);
  const g = new THREE.BufferGeometry();
  const p: number[] = []; const id: number[] = []; const uv: number[] = [];
  for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; for (const s of [-1, 1]) { p.push(x, y, sungaiZ(x) + s * l * (1 + 0.08 * Math.sin(x * 2.3 + s))); uv.push(i / n, s < 0 ? 0 : 1); } if (i < n) { const a = i * 2; id.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); g.computeVertexNormals();
  return part(g, c as string, { flat: true });
};
export const sungai = (x0: number, x1: number): Geo => [pitaAir(x0, x1, 0.62, 0.012, '#d9c79c'), pitaAir(x0, x1, 0.49, 0.022, (v) => gradasi('#4fa9dc', '#8fd3f2', 0.5 + 0.5 * Math.sin(v.x * 1.7 + v.z * 5))), ...Array.from({ length: Math.round((x1 - x0) * 1.1) }, (_, i) => { const x = x0 + 0.4 + i / 1.1; const s = i % 2 ? 1 : -1; return x > x1 - 0.2 ? null : part(bola(12, 8), i % 3 ? '#b8b2a7' : '#a39d92', { p: [x, 0.04, sungaiZ(x) + s * 0.6], s: [0.13, 0.08, 0.1] }); }).filter((g): g is THREE.BufferGeometry => !!g)];
export const jalanRaya = (w: number): Geo => [part(kotak(w, 0.03, 1.5, 0.008), '#d9d4ca', { p: [0, 0.012, 0] }), part(kotak(w, 0.034, 1.24, 0.008), '#767b83', { p: [0, 0.016, 0] }), ...Array.from({ length: Math.floor(w / 0.9) }, (_, i, a = Math.floor(w / 0.9)) => part(kotak(0.46, 0.006, 0.07, 0.002), '#ffffff', { p: [(i - (a - 1) / 2) * 0.9, 0.036, 0] }))];
export const rumput = (w = 1.2, d = 0.7, n = 46): Geo => Array.from({ length: n }, (_, i) => { const r = Math.sqrt((i + 0.5) / n); const a = i * 2.4; const [x, z] = [Math.cos(a) * r * w * 0.5, Math.sin(a) * r * d * 0.5]; return [-0.3, 0, 0.3].map((q, k) => part(new THREE.ConeGeometry(0.02, 0.2 + 0.07 * ((i * 0.37 + k * 0.3) % 1), 5), k === 1 ? '#5fae45' : '#7cc45a', { p: [x + q * 0.12, 0.1, z], r: [0.15 * Math.sin(i), 0, -q] })); }).flat();
export const petakJalan = (): Geo => [part(kotak(2.4, 0.16, 1.7, 0.04), '#8fc768', { p: [0, -0.08, 0] }), ...jalanRaya(2.3), ...pindah(mobil('#e8453c')(), { p: [0.1, 0.03, 0.1], s: 0.85 })];
export const petakSungai = (): Geo => [part(kotak(2.4, 0.16, 1.7, 0.04), '#8fc768', { p: [0, -0.08, 0] }), ...sungai(-1.18, 1.18)];
export const petakRumput = (): Geo => [part(silinder(1.0, 1.05, 0.12, 40), '#8fc768', { p: [0, -0.06, 0], s: [1, 1, 0.7] }), ...rumput(1.7, 1.1, 60)];
