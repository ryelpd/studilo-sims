import { DIAM } from '../../math/robot';
import { RobotBalok } from './RobotBalok';
import React from 'react';
import * as THREE from 'three';
import { Diam } from './alat';
import { DOF, batang, bola, cincin, kotak, lekuk, part, putar, silinder } from './model';
import { HEX, type Bentuk, type Warna } from '../../math/pola';
import type { BendaId } from '../../math/posisi';

/* The toys (about 1.3 high, standing on y = 0) and the wooden pattern blocks: matte painted wood. */

export const CAT = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.45, envMapIntensity: 0.8 });
const PUTIH = '#fbf7ee';

const bolaMerah = () => {
  const r = 0.64;
  const g = new THREE.SphereGeometry(r, 48, 40);
  const garis = (p: THREE.Vector3) => (Math.abs(p.y) < 0.1 ? PUTIH : Math.abs(p.y) < 0.155 ? '#f5bd2c' : '#dd4238');
  const t = part(g, garis, { r: [0.35, 0, 0.42], p: [0, r, 0], flat: true });
  return [t, part(silinder(0.13, 0.13, 0.03, 24), PUTIH, { r: [0.35, 0, 0.42], p: [-0.255, r + 0.545, 0.2] })];
};
const kado = () => {
  const s = 1.12;
  const pita = '#f7c948';
  return [
    part(kotak(s, s * 0.8, s, 0.05), '#2f74c8', { p: [0, s * 0.4, 0] }),
    part(kotak(s + 0.1, 0.24, s + 0.1, 0.05), '#3b86de', { p: [0, s * 0.8 + 0.04, 0] }),
    part(kotak(0.2, s * 0.81, s + 0.025, 0.02), pita, { p: [0, s * 0.4, 0] }),
    part(kotak(s + 0.025, s * 0.81, 0.2, 0.02), pita, { p: [0, s * 0.4, 0] }),
    part(kotak(0.2, 0.25, s + 0.125, 0.02), pita, { p: [0, s * 0.8 + 0.045, 0] }),
    part(kotak(s + 0.125, 0.25, 0.2, 0.02), pita, { p: [0, s * 0.8 + 0.045, 0] }),
    ...[-1, 1].map((k) => part(cincin(0.17, 0.055, 28), pita, { p: [k * 0.19, s * 0.8 + 0.27, 0], r: [0.15, 0, k * -0.5], s: [1.25, 0.8, 1.6] })),
    part(bola(16, 12), '#e8b32e', { p: [0, s * 0.8 + 0.22, 0], s: [0.1, 0.09, 0.12] }),
  ];
};
const topi = () => {
  const h = 1.15;
  const R = 0.62;
  const g = new THREE.ConeGeometry(R, h, 48, 36);
  const warna = (p: THREE.Vector3) => {
    const t = Math.atan2(p.z, p.x) / (Math.PI * 2) + (p.y / h) * 1.1;
    const k = ((t * 5) % 1 + 1) % 1;
    return k < 0.5 ? '#3f9f5c' : k < 0.62 ? PUTIH : '#7cc68b';
  };
  return [
    part(g, warna, { p: [0, h / 2 + 0.04, 0], flat: true }),
    part(cincin(R + 0.01, 0.055, 48), '#f7c948', { p: [0, 0.055, 0], r: [Math.PI / 2, 0, 0] }),
    ...Array.from({ length: 11 }, (_, i) => {
      const y = 1 - (i / 10) * 2;
      const a = i * 2.4;
      const q = Math.sqrt(Math.max(0, 1 - y * y));
      return part(bola(10, 8), i % 2 ? '#f7c948' : '#fbdc7a', { p: [q * Math.cos(a) * 0.08, h + 0.09 + y * 0.08, q * Math.sin(a) * 0.08], s: 0.085 });
    }),
  ];
};
const gelas = () => [
  part(putar([[0, 0.05], [0.36, 0.05], [0.4, 0.1], [0.43, 0.5], [0.47, 0.98], [0.475, 1.02], [0.44, 1.03], [0.41, 0.98], [0.37, 0.4], [0.33, 0.14], [0, 0.13]], 44), '#f08a3c'),
  part(silinder(0.36, 0.34, 0.06, 40), '#d9702a', { p: [0, 0.03, 0] }),
  part(new THREE.CylinderGeometry(0.452, 0.441, 0.16, 44, 1, true), PUTIH, { p: [0, 0.6, 0], s: [1.015, 1, 1.015] }),
  part(silinder(0.4, 0.4, 0.02, 40), '#8fd0ea', { p: [0, 0.84, 0] }),
  ...lekuk([[0.62 - 0.17, 0.82, 0], [0.68, 0.78, 0], [0.74, 0.55, 0], [0.62, 0.32, 0], [0.41, 0.3, 0]], 0.055, '#f08a3c'),
  ...lekuk([[-0.12, 0.12, 0], [-0.24, 1.2, 0], [-0.27, 1.32, 0], [-0.42, 1.42, 0]], 0.04, '#e2574c'),
];
const BANGUN: Record<Exclude<BendaId, 'robot'>, () => THREE.BufferGeometry[]> = { bola: bolaMerah, kado, topi, gelas };
const berdiri = () => DIAM;
export const Mainan: React.FC<{ id: BendaId }> = ({ id }) => (id === 'robot' ? <group scale={0.345}><RobotBalok ambil={berdiri} /></group> : <Diam n={`mainan-${id}`} b={BANGUN[id]} m={CAT} />);

const balok = (b: Bentuk, w: Warna) => () => {
  const c = HEX[w];
  if (b === 'kubus') return [part(kotak(1.06, 1.06, 1.06, 0.09), c, { p: [0, 0.53, 0] })];
  if (b === 'bola') return [part(bola(44, 32), c, { p: [0, 0.6, 0], s: 0.6 })];
  if (b === 'silinder')
    return [part(silinder(0.52, 0.52, 1.02, 48), c, { p: [0, 0.57, 0] }), ...[0.07, 1.07].map((y) => part(cincin(0.47, 0.055, 48), c, { p: [0, y, 0], r: [Math.PI / 2, 0, 0] })), part(silinder(0.47, 0.47, 1.12, 48), c, { p: [0, 0.57, 0] })];
  if (b === 'kerucut')
    return [part(putar([[0, 0], [0.55, 0], [0.62, 0.04], [0.6, 0.12], [0.36, 0.62], [0.1, 1.17], [0.05, 1.22], [0, 1.23]], 48), c)];
  return [part(new THREE.TorusGeometry(0.4, 0.21, 28, 56), c, { p: [0, 0.61, 0] })];
};
export const Balok: React.FC<{ b: Bentuk; w: Warna }> = ({ b, w }) => <Diam n={`balok-${b}-${w}`} b={balok(b, w)} m={CAT} />;

/* --- toy furniture ---------------------------------------------------------- */
const [KAYU, KAYU2, KAYU3] = ['#efc48a', '#dfa966', '#c98f4e'];
/** Table: top at y = 1.75, 3.7 wide, 2.1 deep, open underneath. */
export const MEJA_T = 1.75;
const mejaMainan = () => [
  part(kotak(3.7, 0.2, 2.1, 0.08), KAYU, { p: [0, MEJA_T - 0.1, 0] }),
  part(kotak(3.2, 0.16, 0.1, 0.03), KAYU2, { p: [0, MEJA_T - 0.26, 0.86] }),
  part(kotak(3.2, 0.16, 0.1, 0.03), KAYU2, { p: [0, MEJA_T - 0.26, -0.86] }),
  ...[-1, 1].flatMap((k) => [part(kotak(0.1, 0.16, 1.7, 0.03), KAYU2, { p: [k * 1.62, MEJA_T - 0.26, 0] }), ...[-1, 1].flatMap((l) => [part(putar([[0, 0], [0.1, 0], [0.11, 0.05], [0.12, 0.5], [0.15, 1.2], [0.15, MEJA_T - 0.18], [0, MEJA_T - 0.18]], 24), KAYU2, { p: [k * 1.62, 0.03, l * 0.86] }), part(silinder(0.12, 0.13, 0.12, 24), '#2f74c8', { p: [k * 1.62, 0.06, l * 0.86] })])]),
];
/** Chair facing the child: seat at y = 1.62, open back. */
export const KURSI_T = 1.62;
const kursiMainan = () => [
  part(kotak(2.1, 0.2, 2.0, 0.09), '#e2574c', { p: [0, KURSI_T - 0.1, 0] }),
  ...[-1, 1].flatMap((k) => [
    part(putar([[0, 0], [0.09, 0], [0.1, 0.05], [0.14, 1.0], [0.14, KURSI_T - 0.16], [0, KURSI_T - 0.16]], 24), KAYU2, { p: [k * 0.86, 0.02, 0.8] }),
    ...batang([k * 0.86, 0.1, -0.86], [k * 0.86, 3.25, -0.98], 0.12, KAYU2),
    part(bola(18, 14), KAYU3, { p: [k * 0.86, 3.34, -0.985], s: 0.15 }),
    ...batang([k * 0.86, 0.5, 0.8], [k * 0.86, 0.5, -0.87], 0.06, KAYU3),
  ]),
  part(kotak(1.9, 0.42, 0.14, 0.06), KAYU, { p: [0, 2.98, -0.975], r: [-0.04, 0, 0] }),
  part(kotak(1.8, 0.16, 0.12, 0.05), KAYU, { p: [0, 2.3, -0.945], r: [-0.04, 0, 0] }),
];
export const MejaMainan = () => <Diam n="meja-mainan" b={mejaMainan} m={CAT} />;
export const KursiMainan = () => <Diam n="kursi-mainan" b={kursiMainan} m={CAT} />;

/** Shelf with 3 bays and 2 tiers; the boards are at y = RAK_Y. Open at the top so that nothing hides the upper toys. */
export const RAK_Y = [0.32, 2.42];
export const RAK_DX = 2.35;
const rak = () => {
  const [w, d] = [RAK_DX * 3 + 0.3, 1.9];
  return [
    ...RAK_Y.map((y) => part(kotak(w, 0.18, d, 0.05), KAYU, { p: [0, y - 0.09, 0] })),
    ...[-1.5, -0.5, 0.5, 1.5].map((k) => part(kotak(0.16, Math.abs(k) > 1 ? 4.15 : RAK_Y[1] - 0.1, d, 0.05), KAYU2, { p: [k * RAK_DX, Math.abs(k) > 1 ? 2.075 : RAK_Y[1] / 2 - 0.05, 0] })),
    part(kotak(w - 0.1, 4.0, 0.1, 0.03), '#f7e6c8', { p: [0, 2.06, -d / 2 + 0.05] }),
    part(kotak(w, 0.16, 0.2, 0.05), KAYU2, { p: [0, 4.12, -d / 2 + 0.07] }),
  ];
};
export const Rak = () => <Diam n="rak" b={rak} m={CAT} />;
/** Low class table with a 3 x 3 grid of round mats. */
export const [KELAS_Y, KELAS_DX, KELAS_DZ] = [0.82, 2.75, 1.85];
const mejaKelas = () => [
  part(kotak(8.9, 0.24, 6.0, 0.12), KAYU, { p: [0, KELAS_Y - 0.12, 0] }),
  part(kotak(8.3, 0.18, 5.4, 0.05), KAYU3, { p: [0, KELAS_Y - 0.3, 0] }),
  ...[-1, 1].flatMap((k) => [-1, 1].map((l) => part(kotak(0.42, KELAS_Y - 0.2, 0.42, 0.08), KAYU2, { p: [k * 3.95, (KELAS_Y - 0.2) / 2, l * 2.5] }))),
];
export const MejaKelas = () => <Diam n="meja-kelas" b={mejaKelas} m={CAT} />;

/** Rail of the pattern: wooden frame, dark belt with ribs, rollers at both ends; the belt is at y = REL_Y. */
export const REL_Y = 0.5;
export const REL_DX = 1.66;
const rel = (n: number) => () => {
  const w = n * REL_DX + 0.5;
  return [
    part(kotak(w, 0.12, 1.5, 0.03), '#59636f', { p: [0, REL_Y - 0.06, 0] }),
    ...Array.from({ length: Math.round(w / 0.31) }, (_, i) => part(kotak(0.05, 0.02, 1.46, 0.008), '#49525d', { p: [-w / 2 + 0.2 + i * 0.31, REL_Y, 0] })),
    ...[-1, 1].flatMap((k) => [
      part(kotak(w + 0.5, 0.42, 0.18, 0.07), KAYU, { p: [0, REL_Y - 0.12, k * 0.85] }),
      part(silinder(0.2, 0.2, 1.52, 28), '#e2574c', { p: [k * (w / 2), REL_Y - 0.19, 0], r: [Math.PI / 2, 0, 0] }),
      ...[-1, 0, 1].map((x) => part(kotak(0.34, REL_Y - 0.2, 0.3, 0.05), KAYU2, { p: [x * (w / 2 - 0.5), (REL_Y - 0.2) / 2, k * 0.85] })),
      ...[-1, 1].map((x) => part(silinder(0.09, 0.09, 0.06, 20), '#2f74c8', { p: [x * (w / 2), REL_Y - 0.14, k * 0.95], r: [Math.PI / 2, 0, 0] })),
    ]),
  ];
};
export const Rel: React.FC<{ n: number }> = ({ n }) => <Diam n={`rel-${n}`} b={rel(n)} m={CAT} />;

/** Wooden tray with `n` round hollows, `dx` apart; things stand at y = NAMPAN_Y. */
export const NAMPAN_Y = 0.34;
const nampan = (n: number, dx: number) => () => {
  const w = n * dx + 0.5;
  return [
    part(kotak(w, 0.3, 1.9, 0.12), KAYU, { p: [0, 0.17, 0] }),
    ...Array.from({ length: n }, (_, i) => part(silinder(0.78, 0.78, 0.03, 44), KAYU3, { p: [(i - (n - 1) / 2) * dx, 0.32, 0] })),
    ...[-1, 1].map((k) => part(kotak(0.14, 0.42, 1.94, 0.06), KAYU2, { p: [(k * w) / 2, 0.22, 0] })),
  ];
};
export const Nampan: React.FC<{ n: number; dx: number }> = ({ n, dx }) => <Diam n={`nampan-${n}-${dx}`} b={nampan(n, dx)} m={DOF} />;
