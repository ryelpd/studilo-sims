import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { BendaId, ZonaId } from '../../math/tubuh';
import { Diam } from './alat';
import { Aliran, Nada, titikBagian } from './arus';
import { ARAH_P, GORES, KERTAS_T, YAW_B, YAW_K, bolaDi, pensilDi, putaranTali, tulisan } from './gerak';
import { lentur, type Jarak } from './lentur';
import { DOF, G, HALUS, LOGAM, batang, bola, cincin, gradasi, kotak, lekuk, papan, part, pindah, pipa, putar, silinder, type Geo, type V3 } from './model';
import type { Rangka } from './orang';

/* The eight things: once as they stand on the shelf (about 1.3 high, foot at y = 0), once as the child uses them. */

const KUNING = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.62, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 1.25 });
/* pencil: point at the origin, 1.4 long */
const pensil = (): Geo => [
  part(silinder(0.075, 0.075, 1.0, 6), (v) => (Math.abs(Math.sin(Math.atan2(v.z, v.x) * 3)) > 0.6 ? '#ffc933' : '#f2ae1f'), { p: [0, 0.74, 0], flat: true }),
  part(putar([[0, 0.05], [0.018, 0.05], [0.074, 0.24], [0, 0.24]], 24), '#f1cf9f'), part(putar([[0, 0], [0.012, 0.012], [0.026, 0.075], [0, 0.075]], 18), '#2f2c33'),
  part(silinder(0.079, 0.079, 0.13, 24), (v) => (Math.sin(v.y * 130) > 0.3 ? '#aeb6bf' : '#dfe4e9'), { p: [0, 1.29, 0] }), part(putar([[0, 1.35], [0.074, 1.35], [0.076, 1.44], [0.05, 1.48], [0, 1.485]], 24), '#ef8a9b'),
];
/* football: twelve dark patches, seams between the others */
const bolaKaki = (): Geo => {
  const f = (1 + Math.sqrt(5)) / 2;
  const n = (a: V3) => new THREE.Vector3(...a).normalize();
  const lima = [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [n([0, a, b * f]), n([a, b * f, 0]), n([b * f, 0, a])]));
  const enam = [...[-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [n([0, a / f, b * f]), n([a / f, b * f, 0]), n([b * f, 0, a / f])])), ...[-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [-1, 1].map((c) => n([a, b, c]))))];
  const v = new THREE.Vector3();
  return [part(new THREE.IcosahedronGeometry(1, 46), (q) => {
    v.copy(q).normalize();
    let [p, a, b] = [-1, -1, -1];
    for (const c of lima) p = Math.max(p, v.dot(c));
    for (const c of enam) { const d = v.dot(c); if (d > a) [a, b] = [d, a]; else if (d > b) b = d; }
    return p > 0.944 ? '#2d3038' : p > 0.934 || a - b < 0.011 ? '#c3c7ce' : '#ffffff';
  }, { s: 0.5 })];
};
/* story book, open; the spine is the y axis, the pages look to +z */
const LB = 0.62;
const isiKiri = (): Geo => [part(kotak(0.46, 0.34, 0.01, 0.004), '#bfe6f7', { p: [0, 0.16, 0] }), part(bola(24, 14), '#8fc768', { p: [0.02, 0.03, 0.004], s: [0.22, 0.09, 0.006] }), part(silinder(0.05, 0.05, 0.012, 24), '#ffc93c', { p: [-0.13, 0.25, 0.006], r: [Math.PI / 2, 0, 0] }), papan([[-0.07, 0], [0.07, 0], [0.07, 0.1], [0, 0.17], [-0.07, 0.1]], 0.014, 0.003, (v) => (v.y > 0.1 ? '#e2483d' : '#fff3d6'), { p: [0.08, 0.05, 0.006] }, true), ...[0, 1, 2].map((i) => part(kotak(i === 2 ? 0.26 : 0.44, 0.022, 0.006, 0.002), '#8a93a3', { p: [i === 2 ? -0.09 : 0, -0.12 - i * 0.075, 0] }))];
const isiKanan = (): Geo => [part(bola(24, 16), '#f0a04a', { p: [0.02, -0.12, 0.004], s: [0.17, 0.12, 0.012] }), part(bola(20, 14), '#f0a04a', { p: [-0.1, 0.03, 0.006], s: [0.1, 0.09, 0.012] }), ...[-1, 1].map((s) => papan([[-0.03, 0], [0.03, 0], [0, 0.06]], 0.01, 0.002, '#f0a04a', { p: [-0.1 + s * 0.06, 0.1, 0.006] }, true)), ...[-1, 1].map((s) => part(bola(8, 6), '#2a1d14', { p: [-0.1 + s * 0.035, 0.04, 0.017], s: 0.011 })), ...lekuk([[0.17, -0.14, 0.008], [0.23, -0.05, 0.008], [0.19, 0.04, 0.008]], 0.018, '#f0a04a', 12), ...[0, 1].map((i) => part(kotak(0.42, 0.022, 0.006, 0.002), '#8a93a3', { p: [0, 0.3 - i * 0.075, 0] })), part(kotak(0.42, 0.022, 0.006, 0.002), '#8a93a3', { p: [0, -0.31, 0] })];
const lembar = (s: 1 | -1, x0: number, tebal: number): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(LB - 0.03, 0.84, tebal, 18, 1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / (LB - 0.03) + 0.5; p.setXYZ(i, s * (x0 + u * (LB - 0.03)), p.getY(i), p.getZ(i) + 0.075 * Math.sin(Math.min(1, u * 1.15) * Math.PI) * (1 - u * 0.4)); }
  if (s < 0) { const k = g.index!; for (let i = 0; i < k.count; i += 3) { const a = k.getX(i); k.setX(i, k.getX(i + 1)); k.setX(i + 1, a); } }
  g.computeVertexNormals();
  return g;
};
const T_BUKU = 0.32;
const bukuTerbuka = (): Geo => ([-1, 1] as const).flatMap((s) => pindah([
  part(kotak(LB + 0.03, 0.93, 0.035, 0.016), '#d8433b', { p: [s * (LB / 2 + 0.01), 0, -0.03] }),
  part(lembar(s, 0.01, 0.05), (v) => (Math.abs(v.y) > 0.415 || Math.abs(v.x) > LB - 0.03 ? '#e9dfc6' : '#fffdf6'), { p: [0, 0, 0.012] }),
  ...pindah(s < 0 ? isiKiri() : isiKanan(), { p: [s * 0.33, 0, 0.1], r: [0, s * 0.06, 0] }),
], { r: [0, -s * T_BUKU, 0] })).concat([
  part(silinder(0.045, 0.045, 0.93, 16), '#b52f2a', { p: [0, 0, -0.035] }),
  // the cover, seen by whoever sits opposite
  ...pindah([papan(Array.from({ length: 10 }, (_, i): [number, number] => { const a = (i / 10) * Math.PI * 2 + Math.PI / 2; const q = i % 2 ? 0.075 : 0.17; return [Math.cos(a) * q, Math.sin(a) * q]; }), 0.016, 0.005, '#ffd23f', { p: [0, 0.1, 0] }, true), ...[0, 1].map((i) => part(kotak(0.36 - i * 0.1, 0.04, 0.014, 0.005), '#fff3d6', { p: [0, -0.18 - i * 0.09, 0] }))], { p: [-LB / 2 - 0.01, 0, -0.155], r: [0, Math.PI + T_BUKU, 0] }),
]);
const halaman = (): Geo => [part(lembar(1, 0.01, 0.006), '#fffdf6'), ...pindah(isiKanan(), { p: [0.33, 0, 0.06], r: [0, 0.06, 0], s: 0.98 })];
/* hand bell */
const lonceng = (): Geo => [
  part(putar([[0.0, 0.98], [0.24, 0.97], [0.36, 0.86], [0.42, 0.6], [0.5, 0.34], [0.7, 0.12], [0.75, 0.05], [0.73, 0.02], [0.66, 0.07], [0.46, 0.34], [0.36, 0.6], [0.26, 0.86], [0, 0.9]], 64), (v) => (v.y < 0.14 ? '#e8b93e' : Math.abs(v.y - 0.44) < 0.025 || Math.abs(v.y - 0.76) < 0.02 ? '#b98722' : '#f3c951')),
  part(silinder(0.12, 0.16, 0.12, 28), '#d9a52e', { p: [0, 1.03, 0] }),
];
const gagang = (): Geo => [part(putar([[0, 1.06], [0.1, 1.07], [0.13, 1.16], [0.1, 1.28], [0.15, 1.46], [0.16, 1.6], [0.1, 1.72], [0, 1.75]], 30), (v) => (Math.sin(v.y * 40) > 0.94 ? '#7a3d1f' : '#a4552b'))];
const anakLonceng = (): Geo => [...batang([0, 0, 0], [0, -0.72, 0], 0.03, '#8a8f98'), part(bola(18, 12), '#9aa0aa', { p: [0, -0.76, 0], s: 0.1 })];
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
/* flower on its stem, foot of the stem at the origin */
const BUNGA_Y = 1.12;
const kelopakB = (n: number, R: number, l: number, w: number, naik: number, a: string, b: string, f = 0): Geo => Array.from({ length: n }, (_, i) => { const t = ((i + f) / n) * Math.PI * 2; return part(bola(14, 8), (v) => gradasi(a, b, v.x * 0.5 + 0.5), { p: [Math.cos(t) * R, naik * 0.32, Math.sin(t) * R], r: [0, -t, naik], s: [l, 0.02, w] }); });
const kepalaBunga = (): Geo => [...kelopakB(13, 0.235, 0.165, 0.062, 0.16, '#e0447f', '#ff9cc0'), ...kelopakB(12, 0.175, 0.13, 0.052, 0.42, '#d63573', '#ff86b1', 0.5), part(bola(26, 14), (v) => (Math.sin(v.x * 40) * Math.sin(v.z * 40) > 0.25 ? '#e79a1f' : '#ffcf3d'), { p: [0, 0.045, 0], s: [0.115, 0.06, 0.115] })];
const daunB = (p: V3, r: V3, s: number): Geo => pindah(daun(0.62, 0.15, '#4d9e3e', '#86c95f', 0.12), { p, r, s });
const bunga = (): Geo => [...lekuk([[0, 0, 0], [0.03, 0.4, 0.01], [0, 0.8, 0.0], [0, BUNGA_Y, 0.02]], 0.026, '#5a9e3f', 30), ...pindah(kepalaBunga(), { p: [0, BUNGA_Y, 0.04], r: [0.95, 0, 0] }), ...daunB([0.02, 0.36, 0], [0.4, 0, -0.95], 0.85), ...daunB([0.02, 0.56, 0], [0.4, 0, 0.95], 0.72)];
/* apple, whole and with one bite out of it */
const apel = (gigit: boolean): Geo => {
  const luar: Jarak = (x, y, z) => { const r = Math.hypot(x, z); return Math.hypot(r - 0.14, (y - 0.02) * (y > 0 ? 0.78 : 0.62)) - 0.24 + Math.max(0, -y) * 0.24 + (y < -0.12 ? 0.007 * Math.cos(Math.atan2(z, x) * 5) : 0); };
  const G1: V3[] = [[-0.09, 0.1, 0.42], [0.09, 0.1, 0.42], [-0.06, -0.05, 0.43], [0.07, -0.05, 0.43]];
  const mulut = (x: number, y: number, z: number) => Math.min(...G1.map((c) => Math.hypot(x - c[0], y - c[1], z - c[2]) - 0.15));
  const f: Jarak = gigit ? (x, y, z) => Math.max(luar(x, y, z), -mulut(x, y, z)) : luar;
  return pindah([part(lentur(f, [-0.46, -0.34, -0.46], [0.46, 0.36, 0.46], 0.026), (v) => {
    if (gigit && mulut(v.x, v.y, v.z) < 0.012 && luar(v.x, v.y, v.z) < -0.008) return '#fff2cf';
    const s = Math.sin(Math.atan2(v.z, v.x) * 13 + v.y * 6);
    const r = Math.hypot(v.x, v.z);
    return r < 0.09 && v.y > 0 ? '#d9b24f' : s > 0.93 && v.y > 0.02 ? '#e2503f' : gradasi('#b81a25', '#e23a36', v.y * 1.4 + 0.55 + 0.2 * Math.sin(Math.atan2(v.z, v.x)));
  }), ...lekuk([[0, 0.16, 0], [0.02, 0.3, 0], [0.07, 0.42, 0]], 0.022, '#6b4526', 10), ...pindah(daun(0.3, 0.1, '#4d9e3e', '#7cc257', 0.06), { p: [0.05, 0.34, 0.02], r: [-0.35, 0.9, 0] })], { p: [0, 0.31, 0] });
};
/* school bag as it hangs on the back (the child looks to +z) */
const ransel = (): Geo => [
  part(kotak(0.56, 0.68, 0.27, 0.12), (v) => gradasi('#2766b0', '#3f8fe0', v.y + 0.55), { p: [0, 0.42, -0.37] }),
  part(kotak(0.42, 0.29, 0.12, 0.05), '#ffc63d', { p: [0, 0.27, -0.51] }), part(kotak(0.36, 0.025, 0.02, 0.008), '#c98a17', { p: [0, 0.35, -0.573] }), part(kotak(0.03, 0.06, 0.02, 0.008), '#f4f4f2', { p: [0.12, 0.32, -0.58] }),
  ...lekuk([[-0.27, 0.44, -0.42], [-0.24, 0.62, -0.47], [0, 0.69, -0.49], [0.24, 0.62, -0.47], [0.27, 0.44, -0.42]], 0.013, '#f4f4f2', 30), part(kotak(0.035, 0.075, 0.02, 0.008), '#ffc63d', { p: [0.15, 0.625, -0.5] }),
  part(cincin(0.075, 0.02, 24, Math.PI), '#1b4a86', { p: [0, 0.74, -0.33] }),
  ...[-1, 1].map((s) => part(kotak(0.07, 0.3, 0.19, 0.03), '#ffc63d', { p: [s * 0.29, 0.26, -0.37] })),
  part(silinder(0.05, 0.05, 0.3, 18), '#58c1c9', { p: [0.3, 0.42, -0.37] }), part(silinder(0.035, 0.045, 0.06, 18), '#ffffff', { p: [0.3, 0.6, -0.37] }),
];
const tali2 = (): Geo => [-1, 1].flatMap((s) => pipa([[s * 0.17, 0.72, -0.27], [s * 0.19, 0.89, -0.06], [s * 0.2, 0.8, 0.15], [s * 0.205, 0.58, 0.235], [s * 0.225, 0.34, 0.22], [s * 0.3, 0.18, 0.02], [s * 0.22, 0.14, -0.24]], () => 0.038, () => '#1b4a86', 40, 12));
export const tasDipakai = (): Geo => [...ransel(), ...tali2()];
/* skipping rope: coiled, and swinging between two hands */
const pegangan = (p: V3, r: V3): Geo => pindah([part(putar([[0, -0.15], [0.042, -0.15], [0.05, -0.1], [0.036, 0.02], [0.048, 0.13], [0.03, 0.16], [0, 0.16]], 20), (v) => (Math.abs(v.y + 0.02) < 0.03 ? '#ffffff' : '#ffc63d'))], { p, r });
const taliGulung = (): Geo => [
  ...pipa(Array.from({ length: 60 }, (_, i): V3 => { const a = (i / 59) * Math.PI * 2 * 3.4 - 0.6; const r = 0.44 + 0.035 * Math.sin(i * 0.9); return [Math.cos(a) * r, 0.62 + Math.sin(a) * r * 1.12, 0.05 * Math.sin(i * 0.35)]; }), () => 0.034, () => '#e8453c', 220, 10),
  ...lekuk([[-0.4, 0.62, 0.07], [-0.12, 0.72, 0.12], [0.02, 1.0, 0.1]], 0.034, '#e8453c'), ...lekuk([[0.41, 0.6, 0.07], [0.18, 0.55, 0.13], [0.06, 0.34, 0.12]], 0.034, '#e8453c'),
  ...pegangan([0.06, 1.12, 0.09], [0, 0, -0.35]), ...pegangan([0.0, 0.2, 0.12], [0, 0, 2.7]),
];
const taliAyun = (): Geo => pipa(Array.from({ length: 25 }, (_, i): V3 => { const a = (i / 24) * Math.PI; return [Math.cos(a) ** 1 * 0.76, -(Math.sin(a) ** 0.75) * 1.24, 0]; }), () => 0.024, () => '#e8453c', 90, 10);
const pegangTali = (): Geo => pegangan([0, 0, 0], [0, 0, Math.PI / 2]);

type Lapis = [n: string, b: () => Geo, m: THREE.Material];
const RAK: Record<BendaId, Lapis[]> = {
  pensil: [['b-pensil-r', () => pindah(pensil(), { p: [-0.32, 0.12, 0], r: [0, 0, -0.45], s: 0.95 }), HALUS]],
  bola: [['b-bola-r', () => pindah(bolaKaki(), { p: [0, 0.5, 0] }), HALUS]],
  buku: [['b-buku-r', () => pindah(bukuTerbuka(), { p: [0, 0.5, 0], r: [-0.18, 0, 0], s: 1.02 }), DOF]],
  lonceng: [['b-lonceng-r', () => pindah(lonceng(), { s: 0.72 }), KUNING], ['b-gagang-r', () => pindah(gagang(), { s: 0.72 }), HALUS]],
  bunga: [['b-bunga-r', () => [...pindah(bunga(), { p: [0, 0.16, 0], s: 0.98 }), part(putar([[0, 0], [0.15, 0], [0.2, 0.1], [0.12, 0.26], [0.13, 0.3], [0.1, 0.3], [0.08, 0.24], [0, 0.2]], 32), '#5aa7c9')], DOF]],
  apel: [['b-apel-r', () => pindah(apel(false), { s: 1.35 }), HALUS]],
  tas: [['b-tas-r', () => pindah(tasDipakai(), { p: [0, 0.0, -0.32], r: [0, Math.PI, 0], s: 1.32 }), DOF]],
  tali: [['b-tali-r', taliGulung, HALUS]],
};
/** A thing as it stands on the shelf. */
export const Barang: React.FC<{ id: BendaId }> = ({ id }) => <>{RAK[id].map(([n, b, m]) => <Diam key={n} n={n} b={b} m={m} />)}</>;

/* ------------------------------------------------- in use; drawn in the units of the child */
const [O1, O2, O3, UP] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
const M = new THREE.Matrix4();
const Ikut: React.FC<{ di: (o: THREE.Group) => void; children: React.ReactNode }> = ({ di, children }) => {
  const g = useRef<THREE.Group>(null);
  useFrame(() => di(g.current!));
  return <group ref={g}>{children}</group>;
};
const kudaKuda = (): Geo => [
  ...[-1, 1].flatMap((s) => batang([s * 0.3, 1.36, -0.05], [s * 0.46, 0, 0.16], 0.03, '#b9803f')), ...batang([0, 1.4, -0.08], [0, 0, -0.55], 0.03, '#a86f33'), part(kotak(1.24, 0.06, 0.12, 0.02), '#b9803f', { p: [0, 1.36, 0.0] }),
  part(kotak(1.2, 0.86, 0.05, 0.02), '#d9a765', { p: [0, 1.92, -0.035] }), ...batang([0, 1.3, -0.06], [0, 2.44, -0.06], 0.03, '#b9803f'),
  part(kotak(1.08, 0.74, 0.012, 0.004), '#ffffff', { p: [0, 1.92, 0.0] }), ...[0.13, -0.13].map((y) => part(kotak(1.0, 0.008, 0.004, 0.001), '#a9c4e8', { p: [0, 1.92 + y - 0.012, 0.007] })), part(kotak(0.2, 0.07, 0.05, 0.015), '#8a9099', { p: [0, 2.31, 0.01] }),
];
const gores = (i: number): Geo => [...pipa(GORES[i].map(([x, y]): V3 => [x, y, 0]), () => 0.019, () => '#26477d', 60, 8)];
const Menulis: React.FC<{ w: () => number }> = ({ w }) => {
  const g = useRef<THREE.Group>(null);
  // own copies, because only a part of every stroke is drawn
  const geo = useMemo(() => GORES.map((_, i) => G(`t-gores-${i}`, () => gores(i)).clone()), []);
  useFrame(() => {
    const { isi } = tulisan(w());
    geo.forEach((q, i) => { const n = q.index ? q.index.count : q.attributes.position.count; q.setDrawRange(0, Math.floor((n * isi[i]) / 48) * 48); });
  });
  return (
    <>
      <group position={[KERTAS_T[0], 0, KERTAS_T[2]]} rotation={[0, YAW_K, 0]}><Diam n="t-kuda" b={kudaKuda} m={DOF} /></group>
      <group ref={g} position={KERTAS_T} rotation={[0, YAW_K, 0]}>{geo.map((q, i) => <mesh key={i} geometry={q} material={DOF} position={[0, 0, 0.012]} />)}</group>
      <Ikut di={(o) => { o.position.set(...pensilDi(w())); o.quaternion.setFromUnitVectors(UP, O1.set(...ARAH_P).normalize()); }}><group scale={0.42}><Diam n="t-pensil" b={pensil} /></group></Ikut>
    </>
  );
};
/* small goal; its net gives way when the ball comes */
const gawang = (): Geo => [...[-1, 1].flatMap((s) => [...batang([s * 0.62, 0, 0], [s * 0.62, 1.02, 0], 0.036, '#ffffff'), ...lekuk([[s * 0.62, 1.02, 0], [s * 0.62, 0.9, 0.3], [s * 0.62, 0.02, 0.5]], 0.022, '#e6e9ee', 16)]), ...batang([-0.62, 1.02, 0], [0.62, 1.02, 0], 0.036, '#ffffff'), ...batang([-0.62, 0.02, 0.5], [0.62, 0.02, 0.5], 0.022, '#e6e9ee')];
const Jala: React.FC<{ k: () => number }> = ({ k }) => {
  const garis = useMemo(() => {
    const p: number[] = [];
    const [nx, ny] = [14, 12];
    const t = (u: number, v: number): V3 => [(u - 0.5) * 1.22, 1.0 - v * 0.98, 0.5 * Math.sin(Math.min(1, v * 1.02) * Math.PI * 0.5) ** 0.8];
    for (let i = 0; i <= nx; i++) for (let j = 0; j < ny; j++) p.push(...t(i / nx, j / ny), ...t(i / nx, (j + 1) / ny));
    for (let j = 0; j <= ny; j++) for (let i = 0; i < nx; i++) p.push(...t(i / nx, j / ny), ...t((i + 1) / nx, j / ny));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    return { g, p: Float32Array.from(p) };
  }, []);
  useFrame(() => {
    const q = k();
    const a = garis.g.attributes.position;
    for (let i = 0; i < a.count; i++) { const [x, y, z] = [garis.p[i * 3], garis.p[i * 3 + 1], garis.p[i * 3 + 2]]; a.setZ(i, z + 0.32 * q * Math.exp(-((x / 0.32) ** 2) - ((y - 0.5) / 0.3) ** 2)); }
    a.needsUpdate = true;
  });
  return <lineSegments geometry={garis.g}><lineBasicMaterial color="#aab3bf" /></lineSegments>;
};
const Bermain: React.FC<{ w: () => number }> = ({ w }) => (
  <group rotation={[0, YAW_B, 0]}>
    <group position={[0, 0, 2.42]}><Diam n="t-gawang" b={gawang}  /><Jala k={() => bolaDi(w()).jala} /></group>
    <Ikut di={(o) => { const b = bolaDi(w()); o.position.set(...b.p); o.rotation.x = b.putar; }}><group scale={0.4}><Diam n="t-bola" b={bolaKaki} /></group></Ikut>
  </group>
);
/** The page that is being turned, every three seconds. */
const Membaca: React.FC<{ w: () => number; r: Rangka }> = ({ w, r }) => {
  const h = useRef<THREE.Group>(null);
  useFrame(() => {
    const u = Math.min(1, ((w() + 1.4) % 3.4) / 0.9);
    const e = u * u * (3 - 2 * u);
    h.current!.rotation.y = -T_BUKU - 0.03 - e * (Math.PI - T_BUKU * 2 - 0.06);
    h.current!.visible = u < 1;
  });
  return (
    <Ikut di={(o) => {
      // lies in both hands and looks up to the face
      O1.copy(r.tangan[0]).add(r.tangan[1]).multiplyScalar(0.5);
      O2.setFromMatrixPosition(r.kepala);
      O3.copy(r.tangan[0]).sub(r.tangan[1]).normalize();
      const z = O2.sub(O1).normalize();
      z.addScaledVector(O3, -z.dot(O3)).normalize();
      const x = O3.clone().negate();
      M.makeBasis(x, new THREE.Vector3().crossVectors(z, x), z);
      o.quaternion.setFromRotationMatrix(M);
      o.position.copy(O1).addScaledVector(z, 0.07);
      o.position.y += 0.1;
    }}>
      <group scale={0.66}><Diam n="t-buku" b={bukuTerbuka} m={DOF} /><group ref={h}><Diam n="t-halaman" b={halaman} m={DOF} /></group></group>
    </Ikut>
  );
};
const Berbunyi: React.FC<{ w: () => number; r: Rangka }> = ({ w, r }) => {
  const a = useRef<THREE.Group>(null);
  return (
    <Ikut di={(o) => { const k = 0.34 * Math.sin(w() * 13); o.position.copy(r.tangan[0]); o.rotation.set(0.1, 0, k); a.current!.rotation.z = -k * 1.7; }}>
      <group scale={0.44} position={[0, -0.62, 0]}><Diam n="t-lonceng" b={lonceng} m={KUNING} /><Diam n="t-gagang" b={gagang} /><group ref={a} position={[0, 0.92, 0]}><Diam n="t-anak" b={anakLonceng} m={LOGAM} /></group></group>
    </Ikut>
  );
};
const Makan: React.FC<{ w: () => number; r: Rangka }> = ({ w, r }) => {
  const [a, b] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  return (
    <Ikut di={(o) => {
      const sudah = w() > 0.84;
      a.current!.visible = !sudah;
      b.current!.visible = sudah;
      o.position.copy(r.tangan[1]);
      O1.setFromMatrixPosition(r.kepala).sub(o.position).setY(0);
      o.rotation.set(0, Math.atan2(O1.x, O1.z), 0);
      o.position.y += 0.05;
      // it lies in front of the fingers
      o.position.z += 0.05;
    }}>
      <group scale={0.44} position={[0, -0.05, 0]}><group ref={a}><Diam n="t-apel" b={() => apel(false)} /></group><group ref={b}><Diam n="t-apel-g" b={() => apel(true)} /></group></group>
    </Ikut>
  );
};
const Melompat: React.FC<{ w: () => number; r: Rangka }> = ({ w, r }) => (
  <>
    <Ikut di={(o) => { o.position.copy(r.tangan[0]).add(r.tangan[1]).multiplyScalar(0.5); o.rotation.x = putaranTali(w()); }}><Diam n="t-tali" b={taliAyun} /></Ikut>
    {([0, 1] as const).map((i) => <Ikut key={i} di={(o) => o.position.copy(r.tangan[i])}><Diam n="t-pegang" b={pegangTali} /></Ikut>)}
  </>
);
/** Everything a child needs to use a thing. `w` = seconds since it began. */
export const Dipakai: React.FC<{ id: BendaId; w: () => number; r: Rangka }> = ({ id, w, r }) => {
  const k = () => Math.min(1, Math.max(0, w() * 2 - 0.4));
  const ke = (b: 'mata' | 'telinga' | 'hidung' | 'mulut') => () => titikBagian(r, b, 1, 0, 0, O2);
  switch (id) {
    case 'pensil': return <Menulis w={w} />;
    case 'bola': return <Bermain w={w} />;
    case 'buku': return <><Membaca w={w} r={r} /><Aliran jenis={['cahaya']} dari={() => O1.copy(r.tangan[0]).add(r.tangan[1]).multiplyScalar(0.5).setY(r.tangan[0].y + 0.25)} ke={ke('mata')} k={k} n={6} s={0.42} lengkung={0.12} /></>;
    case 'lonceng': return <><Berbunyi w={w} r={r} /><Aliran jenis={['bunyi']} dari={() => O1.copy(r.tangan[0]).setY(r.tangan[0].y - 0.2)} ke={ke('telinga')} k={k} n={4} s={0.5} lengkung={0.1} lama={1.4} /><Nada at={[1.05, 2.3, 0.3]} k={k} s={0.55} /></>;
    case 'bunga': return <><Ikut di={(o) => { o.position.copy(r.tangan[0]); o.rotation.set(-0.25, 0, 0.18); }}><group position={[0, -0.22, 0]} scale={0.6}><Diam n="t-bunga" b={bunga} m={DOF} /></group></Ikut><Aliran jenis={['aroma']} dari={() => O1.copy(r.tangan[0]).setY(r.tangan[0].y + 0.42)} ke={ke('hidung')} k={k} n={6} s={0.5} lengkung={0.18} /></>;
    case 'apel': return <Makan w={w} r={r} />;
    case 'tali': return <Melompat w={w} r={r} />;
    default: return null; // the bag is worn
  }
};
/** Where a thing lands that was given to the wrong place, in the units of the child. */
export const MENDARAT: Record<ZonaId, V3> = { wajah: [0, 3.02, 0], bahu: [0.44, 1.98, 0], tangan: [0.78, 1.7, 0.42], kaki: [0.1, 0.28, 0.24] };
