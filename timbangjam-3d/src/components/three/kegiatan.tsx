import React from 'react';
import * as THREE from 'three';
import { Diam } from './alat';
import { DOF, HALUS, KACA, batang, bola, cincin, gradasi, kotak, lekuk, part, putar, silinder, type V3 } from './model';
import { Barang, kepalaBeruang, papan, type Geo } from './barang';
import type { KegiatanId } from '../../math/jam';

/* One small still life for each activity of the day, on a round wooden stand (radius 1.25). */

export const ALAS_T = 0.27;
const alas = (): Geo => [part(putar([[0, 0], [1.24, 0], [1.3, 0.06], [1.28, 0.17], [1.18, 0.23], [0, 0.23]], 64), '#c08a53'), part(silinder(1.14, 1.14, 0.03, 64), '#fbf6ea', { p: [0, 0.25, 0] })];

const ranjang = (tidur: boolean) => (): Geo => [
  part(kotak(1.9, 0.2, 1.14, 0.05), '#a86f3d', { p: [0, 0.3, 0] }),
  part(kotak(0.12, 0.98, 1.2, 0.05), '#8a5629', { p: [-0.95, 0.5, 0] }),
  part(kotak(0.12, 0.6, 1.2, 0.05), '#8a5629', { p: [0.95, 0.32, 0] }),
  ...[-0.9, 0.9].flatMap((x) => [-0.5, 0.5].map((z) => part(silinder(0.06, 0.05, 0.24, 14), '#8a5629', { p: [x, 0.12, z] }))),
  part(kotak(1.78, 0.24, 1.06, 0.1), '#fbf8f0', { p: [0, 0.48, 0] }),
  part(kotak(0.46, 0.18, 0.8, 0.09), '#dbe8f7', { p: [-0.64, 0.66, 0], r: [0, 0, 0.12] }),
  ...(tidur
    ? [part(kotak(1.24, 0.34, 1.16, 0.14), (v: THREE.Vector3) => (Math.floor((v.x + 3) * 5) % 2 ? '#3f66b5' : '#5580cf'), { p: [0.3, 0.62, 0], flat: true }), part(kotak(0.2, 0.36, 1.18, 0.09), '#eef3fb', { p: [-0.27, 0.625, 0] })]
    : [part(kotak(0.56, 0.3, 1.14, 0.12), (v: THREE.Vector3) => (Math.floor((v.x + 3) * 7) % 2 ? '#f3b63d' : '#ffd26b'), { p: [0.58, 0.68, 0], flat: true }), ...bebek([0.05, 0, 0.8])]),
];
/** slippers beside the bed */
const bebek = ([x, , z]: V3): Geo => [-0.13, 0.13].flatMap((d) => [part(bola(16, 10), '#e2483d', { p: [x + d, 0.05, z], s: [0.1, 0.05, 0.2] }), part(cincin(0.09, 0.035, 18, Math.PI), '#ff8a7a', { p: [x + d, 0.06, z + 0.04] })]);
const gigi = (): Geo => [
  part(putar([[0, 0.04], [0.36, 0.04], [0.4, 0.1], [0.46, 0.92], [0.44, 0.95], [0.4, 0.92], [0.34, 0.12], [0, 0.1]], 40), '#5cb8dd', { p: [-0.36, 0, 0] }),
  ...[0.42, 0.62].map((y) => part(cincin(0.4 + y * 0.065, 0.028, 44), '#ffffff', { p: [-0.36, y, 0], r: [Math.PI / 2, 0, 0] })),
  ...lekuk([[-0.42, 0.14, 0], [-0.24, 0.8, 0.04], [0.02, 1.62, 0.02]], 0.05, '#ef5d6c'),
  part(kotak(0.13, 0.36, 0.14, 0.04), '#ef5d6c', { p: [0.06, 1.74, 0.02], r: [0, 0, -0.26] }),
  part(kotak(0.13, 0.3, 0.12, 0.02), (v) => (Math.floor((v.y + 1) * 18) % 2 ? '#ffffff' : '#bfe3f4'), { p: [-0.06, 1.77, 0.02], r: [0, 0, -0.26], flat: true }),
  part(kotak(0.98, 0.22, 0.38, 0.1), (v) => (v.x > 0.25 ? '#f7f7f4' : '#46a88a'), { p: [0.42, 0.13, 0.42], r: [0, 0.35, 0] }),
  part(silinder(0.09, 0.11, 0.16, 20), '#ef5d6c', { p: [0.94, 0.13, 0.23], r: [0, 0.35, Math.PI / 2] }),
];
const piring = (R = 0.86): Geo => [part(putar([[0, 0.03], [R * 0.6, 0.03], [R * 0.72, 0.06], [R, 0.14], [R * 1.01, 0.165], [R * 0.7, 0.1], [R * 0.6, 0.07], [0, 0.07]], 56), (v) => (Math.hypot(v.x, v.z) > R * 0.86 ? '#5f8fc9' : '#ffffff'))];
const sarapan = (): Geo => [
  ...piring().map((g) => g.translate(-0.12, 0, 0.1)),
  part(putar([[0, 0], [0.38, 0.0], [0.43, 0.03], [0.36, 0.07], [0, 0.08]], 40), '#fffdf6', { p: [-0.36, 0.08, 0.16], s: [1, 1, 0.86] }),
  part(bola(24, 14), '#ffb52e', { p: [-0.36, 0.15, 0.16], s: [0.17, 0.1, 0.17] }),
  papan([[-0.27, -0.27], [0.27, -0.27], [0.27, 0.12], [0.3, 0.26], [0, 0.33], [-0.3, 0.26], [-0.27, 0.12]], 0.12, 0.03, (v) => (Math.abs(v.z) > 0.055 ? '#f3d190' : '#c98a45'), { p: [0.26, 0.24, 0.12], r: [-1.1, 0, -0.2] }),
  part(silinder(0.235, 0.2, 0.62, 32), '#fdfcf7', { p: [0.7, 0.36, -0.56] }),
];
const gelas = (): Geo => [part(putar([[0, 0.02], [0.22, 0.02], [0.24, 0.08], [0.29, 0.86]], 36), '#ffffff', { p: [0.7, 0, -0.56] })];
const sekolah = (): Geo => [
  part(kotak(1.7, 0.86, 0.8, 0.03), '#fff3d6', { p: [0, 0.45, 0] }),
  part(kotak(0.62, 1.1, 0.94, 0.03), '#ffe6b0', { p: [0, 0.56, 0.02] }),
  papan([[-0.46, 0], [0.46, 0], [0, 0.42]], 1.06, 0.02, '#d5563f', { p: [0, 1.1, 0.02] }, true),
  ...[-1, 1].map((k) => papan([[-0.5, 0], [0.5, 0], [0.4, 0.26], [-0.4, 0.26]], 0.96, 0.02, '#e06a50', { p: [0.59 * k, 0.87, 0] }, true)),
  part(kotak(0.3, 0.5, 0.04, 0.02), '#8a5629', { p: [0, 0.27, 0.49] }), part(bola(10, 8), '#ffd45e', { p: [0.09, 0.27, 0.52], s: 0.025 }),
  ...[-0.68, -0.44, 0.44, 0.68].map((x) => part(kotak(0.17, 0.3, 0.03, 0.012), '#7cc4e6', { p: [x, 0.5, 0.4] })),
  part(silinder(0.14, 0.14, 0.03, 30), '#ffffff', { p: [0, 0.92, 0.49], r: [Math.PI / 2, 0, 0] }), part(kotak(0.02, 0.1, 0.02, 0.005), '#31302d', { p: [0, 0.955, 0.51] }), part(kotak(0.08, 0.02, 0.02, 0.005), '#31302d', { p: [0.035, 0.915, 0.51] }),
  ...batang([-1.0, 0, 0.45], [-1.0, 1.75, 0.45], 0.025, '#d5dade'),
  part(kotak(0.5, 0.16, 0.02, 0.005), '#e2342f', { p: [-0.74, 1.64, 0.45] }), part(kotak(0.5, 0.16, 0.02, 0.005), '#ffffff', { p: [-0.74, 1.48, 0.45] }),
  part(silinder(0.11, 0.13, 0.05, 20), '#b9bfc4', { p: [-1.0, 0.03, 0.45] }),
];
const makan = (): Geo => [
  ...piring(0.98),
  part(putar([[0, 0], [0.42, 0.0], [0.43, 0.12], [0.3, 0.36], [0, 0.42]], 40), (v) => (Math.sin(v.x * 60) * Math.sin(v.z * 57 + v.y * 40) > 0.55 ? '#ece8db' : '#fffef9'), { p: [-0.26, 0.07, -0.1] }),
  part(bola(26, 18), '#c9762f', { p: [0.38, 0.22, -0.08], r: [0, 0.5, 0.3], s: [0.32, 0.2, 0.22] }), ...batang([0.6, 0.29, -0.2], [0.86, 0.4, -0.34], 0.045, '#fbf3e0'), part(bola(12, 8), '#fbf3e0', { p: [0.88, 0.41, -0.35], s: 0.075 }),
  ...Array.from({ length: 7 }, (_, i) => part(bola(12, 8), i % 2 ? '#5fae48' : '#4a9638', { p: [0.02 + Math.cos(i * 2.4) * 0.19, 0.16 + (i % 3) * 0.04, 0.42 + Math.sin(i * 2.4) * 0.11], s: 0.105 })),
  ...[0, 1, 2].map((i) => part(silinder(0.1, 0.1, 0.05, 22), '#f28b30', { p: [0.36 + i * 0.11, 0.13 + i * 0.025, 0.4 - i * 0.05], r: [0.25, 0, 0.3] })),
  ...[-1.12].flatMap((x) => [part(bola(18, 10), '#d5dade', { p: [x, 0.05, -0.35], s: [0.1, 0.035, 0.15] }), ...batang([x, 0.05, -0.22], [x, 0.05, 0.55], 0.03, '#d5dade')]),
];
const bukuBuka = (y: number, s = 1): Geo => {
  const lembar = (k: number) => {
    const g = new THREE.BoxGeometry(0.86, 0.1, 1.12, 24, 1, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = (p.getX(i) + 0.43) / 0.86;
      p.setY(i, p.getY(i) * (0.35 + 0.65 * Math.sin(Math.min(1, x * 1.1) * Math.PI * 0.5)) + 0.1 * Math.sin(x * Math.PI * 0.9));
      p.setX(i, k * (x * 0.86 + 0.01));
    }
    if (k < 0) for (let i = 0; i < g.index!.count; i += 3) { const a = g.index!.getX(i); g.index!.setX(i, g.index!.getX(i + 1)); g.index!.setX(i + 1, a); }
    g.computeVertexNormals();
    return part(g, '#fffdf5', { p: [0, y + 0.11, 0], s });
  };
  return [part(kotak(1.86, 0.05, 1.22, 0.02), '#3f7fd0', { p: [0, y + 0.03, 0], s }), lembar(-1), lembar(1)];
};
const garisTulis = (x: number, y: number, z: number, w: number, warna = '#9aa3ad') => part(kotak(w, 0.012, 0.035, 0.005), warna, { p: [x, y, z] });
const membaca = (): Geo => [
  ...bukuBuka(0.02),
  ...[0, 1, 2, 3].map((i) => garisTulis(0.46, 0.25, 0.02 + i * 0.13, i === 3 ? 0.34 : 0.52)),
  part(kotak(0.5, 0.012, 0.3, 0.005), '#ffe08a', { p: [0.46, 0.25, -0.28] }), part(bola(14, 6), '#f28b30', { p: [0.58, 0.26, -0.34], s: [0.06, 0.012, 0.06] }),
  part(kotak(0.54, 0.012, 0.72, 0.005), '#bfe3f4', { p: [-0.46, 0.25, -0.06] }), part(bola(18, 6), '#5fae48', { p: [-0.46, 0.258, 0.2], s: [0.24, 0.012, 0.12] }), part(kotak(0.05, 0.014, 0.24, 0.005), '#8a5629', { p: [-0.5, 0.262, 0.04] }), part(bola(18, 6), '#3f8a3c', { p: [-0.5, 0.268, -0.13], s: [0.16, 0.012, 0.15] }),
  part(kotak(0.07, 0.012, 0.62, 0.004), '#e2453c', { p: [0.04, 0.17, 0.62] }),
  // two closed books behind
  ...[0, 1].flatMap((i) => [part(kotak(1.1, 0.16, 0.34, 0.03), ['#46a862', '#f28b30'][i], { p: [0.03 * i, 0.1 + i * 0.17, -0.9], r: [0, 0.08 - i * 0.2, 0] }), part(kotak(1.04, 0.11, 0.35, 0.01), '#f7f2e4', { p: [0.05 + 0.03 * i, 0.1 + i * 0.17, -0.88], r: [0, 0.08 - i * 0.2, 0] })]),
];
const gawang = (): Geo => {
  const w = '#ffffff';
  const net: Geo = [];
  for (let i = 1; i < 8; i++) net.push(...batang([-0.95 + i * 0.2375, 1.18, -0.42], [-0.95 + i * 0.2375, 0.02, -0.92], 0.008, '#c9ced2'));
  for (let i = 1; i < 6; i++) net.push(...batang([-0.95, 1.18 - i * 0.2, -0.42 - i * 0.086], [0.95, 1.18 - i * 0.2, -0.42 - i * 0.086], 0.008, '#c9ced2'));
  return [part(silinder(1.14, 1.14, 0.03, 64), '#7dbb5a', { p: [0, 0.012, 0] }), ...batang([-0.95, 0, -0.42], [-0.95, 1.2, -0.42], 0.045, w), ...batang([0.95, 0, -0.42], [0.95, 1.2, -0.42], 0.045, w), ...batang([-0.95, 1.2, -0.42], [0.95, 1.2, -0.42], 0.045, w), ...net];
};
const gambar = (): Geo => [
  part(kotak(1.5, 0.03, 1.1, 0.01), '#ffffff', { p: [-0.1, 0.03, 0.12], r: [0, 0.1, 0] }),
  ...[
    part(kotak(0.42, 0.012, 0.32, 0.005), '#f5b942', { p: [-0.28, 0.052, 0.22], r: [0, 0.1, 0] }),
    part(new THREE.CylinderGeometry(0.29, 0.29, 0.012, 3), '#e2453c', { p: [-0.31, 0.054, -0.06], r: [0, 0.1, 0], s: [1.05, 1, 0.75] }),
    part(silinder(0.12, 0.12, 0.012, 26), '#ffd23f', { p: [0.36, 0.052, -0.22] }),
    part(silinder(0.15, 0.15, 0.012, 26), '#5fae48', { p: [0.3, 0.054, 0.2] }), part(kotak(0.05, 0.01, 0.2, 0.003), '#8a5629', { p: [0.32, 0.052, 0.4] }),
    part(kotak(1.3, 0.012, 0.05, 0.004), '#7dbb5a', { p: [-0.1, 0.052, 0.5], r: [0, 0.1, 0] }),
  ],
  part(kotak(0.86, 0.3, 0.3, 0.03), '#4a90dd', { p: [0.3, 0.16, -0.78], r: [0, -0.15, 0] }),
  ...['#e2453c', '#f28b30', '#ffd23f', '#46a862', '#9b63c9'].flatMap((w, i) => [part(silinder(0.065, 0.065, 0.34, 16), w, { p: [0.0 + i * 0.152, 0.42, -0.83 + i * 0.022] }), part(new THREE.ConeGeometry(0.06, 0.13, 16), w, { p: [0.0 + i * 0.152, 0.65, -0.83 + i * 0.022] })]),
  part(silinder(0.065, 0.065, 0.5, 16), '#3f7fd0', { p: [0.78, 0.09, 0.42], r: [Math.PI / 2, 0, 0.6] }), part(new THREE.ConeGeometry(0.06, 0.13, 16), '#3f7fd0', { p: [0.6, 0.09, 0.68], r: [Math.PI / 2, 0, 0.6] }),
];
const renang = (): Geo => [
  part(kotak(2.1, 0.44, 1.5, 0.1), '#eef4f6', { p: [0, 0.22, 0] }),
  part(kotak(1.8, 0.03, 1.2, 0.01), (v) => (Math.abs(Math.sin(v.x * 11 + Math.sin(v.z * 9) * 1.3)) < 0.18 ? '#c9f0fa' : '#58c1e2'), { p: [0, 0.435, 0] }),
  part(new THREE.TorusGeometry(0.36, 0.145, 20, 60), (v) => (Math.floor((Math.atan2(v.y, v.x) / Math.PI + 1) * 4) % 2 ? '#ffffff' : '#e8453d'), { p: [-0.32, 0.5, 0.12], r: [Math.PI / 2 + 0.1, 0.1, 0], flat: true }),
  ...[-0.2, 0.2].flatMap((z) => lekuk([[0.66, 0.36, z - 0.28], [0.68, 0.92, z - 0.28], [0.86, 1.02, z - 0.28], [1.0, 0.9, z - 0.28], [1.0, 0.44, z - 0.28]], 0.035, '#c5ccd1')),
  ...batang([0.67, 0.62, -0.48], [0.67, 0.62, -0.08], 0.03, '#c5ccd1'),
  part(bola(24, 16), (v) => (Math.floor((Math.atan2(v.z, v.x) / Math.PI + 1) * 3) % 2 ? '#ffd23f' : '#3f7fd0'), { p: [0.34, 0.62, 0.32], s: 0.2, flat: true }),
];
const kelompok = (): Geo => [
  part(kotak(1.3, 0.09, 0.8, 0.04), '#d9a765', { p: [0, 0.72, 0] }),
  ...[-0.54, 0.54].flatMap((x) => [-0.3, 0.3].map((z) => part(silinder(0.045, 0.045, 0.7, 14), '#b07c43', { p: [x, 0.35, z] }))),
  ...[-0.32, 0.32].flatMap((x, i) => [part(kotak(0.36, 0.05, 0.26, 0.02), ['#e2453c', '#46a862'][i], { p: [x, 0.79, 0.06], r: [0, 0.2 - i * 0.4, 0] }), part(kotak(0.32, 0.03, 0.22, 0.01), '#fffdf5', { p: [x, 0.82, 0.06], r: [0, 0.2 - i * 0.4, 0] })]),
  part(silinder(0.09, 0.08, 0.2, 20), '#4a90dd', { p: [0, 0.86, -0.22] }), ...[[-0.03, '#ffd23f'], [0.03, '#e2453c']].flatMap(([x, w]) => batang([x as number, 0.9, -0.22], [(x as number) * 2.6, 1.16, -0.24], 0.018, w as string)),
  ...[-0.36, 0.36].flatMap((x, i) => { const w = ['#5a94dd', '#f2a03b'][i]; return [part(kotak(0.44, 0.08, 0.4, 0.035), w, { p: [x, 0.42, 0.68] }), ...[-0.16, 0.16].flatMap((d) => [-0.14, 0.14].map((z) => part(silinder(0.028, 0.028, 0.4, 10), '#8a939a', { p: [x + d, 0.2, 0.68 + z] }))), part(kotak(0.44, 0.34, 0.07, 0.03), w, { p: [x, 0.68, 0.88], r: [0.1, 0, 0] })]; }),
];
const belajar = (): Geo => [
  ...bukuBuka(0.02, 0.8).map((g) => g.translate(-0.12, 0, 0.22)),
  ...[0, 1, 2].flatMap((i) => [garisTulis(-0.48, 0.225, 0.06 + i * 0.15, 0.4, '#7d9fd0'), garisTulis(0.24, 0.225, 0.06 + i * 0.15, i === 2 ? 0.2 : 0.4, '#7d9fd0')]),
  part(putar([[0, 0], [0.36, 0], [0.38, 0.06], [0.3, 0.11], [0, 0.12]], 36), '#e2483d', { p: [0.62, 0, -0.66] }),
  ...lekuk([[0.62, 0.1, -0.66], [0.86, 0.7, -0.72], [0.62, 1.26, -0.62], [0.36, 1.42, -0.46]], 0.045, '#c5ccd1'),
  part(putar([[0.1, 0.34], [0.14, 0.3], [0.2, 0.2], [0.38, 0], [0.36, 0], [0.17, 0.19], [0, 0.26]], 36), '#e2483d', { p: [0.2, 1.2, -0.34], r: [0.35, 0, -0.45] }),
  part(silinder(0.05, 0.05, 0.7, 6), '#ffcf4a', { p: [0.8, 0.07, 0.34], r: [Math.PI / 2, 0, -0.35] }), part(new THREE.ConeGeometry(0.05, 0.13, 12), (v) => gradasi('#f0d3a2', '#34302d', v.y * 8), { p: [0.936, 0.07, 0.72], r: [Math.PI / 2, 0, -0.35] }),
];

const RESEP: Record<KegiatanId, () => Geo> = { bangun: ranjang(false), tidur: ranjang(true), gigi, sarapan, sekolah, makan, membaca, bola: gawang, gambar, renang, kelompok, belajar };
const LAMPU = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe9a8').multiplyScalar(1.25), toneMapped: false });
export const Kegiatan: React.FC<{ id: KegiatanId; tanpaAlas?: boolean }> = ({ id, tanpaAlas }) => (
  <group>
    {!tanpaAlas && <Diam n="k-alas" b={alas} m={DOF} />}
    <group position={[0, tanpaAlas ? 0 : ALAS_T, 0]} scale={0.93}>
      <Diam n={`k-${id}`} b={RESEP[id]} m={HALUS} />
      {id === 'bola' && <group position={[0.2, 0.03, 0.42]} scale={0.56}><Barang id="bola" /></group>}
      {id === 'tidur' && <group position={[-0.56, 0.88, 0]} rotation={[0, Math.PI / 2, 0]}><group rotation={[-1.05, 0, 0]} scale={0.66}><group position={[0, -1.24, 0]}><Diam n="k-kepala" b={kepalaBeruang} m={DOF} /></group></group></group>}
      {id === 'sarapan' && <Diam n="k-gelas" b={gelas} m={KACA} bayang={false} renderOrder={2} />}
      {id === 'belajar' && <mesh material={LAMPU} position={[0.235, 1.26, -0.32]}><sphereGeometry args={[0.11, 16, 12]} /></mesh>}
    </group>
  </group>
);
