import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Diam } from './alat';
import { DOF, G, HALUS, batang, bola, cincin, gradasi, kotak, lekuk, papan, part, pindah, putar, silinder, type Geo, type V3 } from './model';
import { ORANG_M, Orang, patung, rangkaBaru, type Gaya, type Pose, type Rangka } from './orang';
import type { DioramaId } from '../../math/sehat';

/* One small scene for each activity, on a round wooden stand (radius 1.25): people who do it, and
   the things they need. On the shelf it is one still mesh; `hidup` brings it to life. */

export const ALAS_T = 0.27;
const alas = (): Geo => [part(putar([[0, 0], [1.24, 0], [1.3, 0.06], [1.28, 0.17], [1.18, 0.23], [0, 0.23]], 64), '#c08a53'), part(silinder(1.14, 1.14, 0.03, 64), '#fbf6ea', { p: [0, 0.25, 0] })];

/* ------------------------------------------------- clothes */
const PIYAMA: Gaya = { baju: '#74aee8', garis: '#ffffff', celana: '#74aee8', panjang: true, nyeker: true };
const SERAGAM: Gaya = { baju: '#fdfdfb', garis: '#fdfdfb', celana: '#d23b35', sepatu: '#33343a' };
const RUMAH: Gaya = { baju: '#3fa56a', garis: '#fff0bd', celana: '#3d5a94', sepatu: '#e2725b' };
const MAIN: Gaya = { baju: '#f08a34', garis: '#fff0c4', celana: '#3d5a94' };

/* ------------------------------------------------- things */
const meja = (w: number, d: number, y = 0.66, warna = '#d9a765'): Geo => [
  part(kotak(w, 0.07, d, 0.03), warna, { p: [0, y, 0] }),
  ...[-1, 1].flatMap((i) => [-1, 1].map((k) => part(silinder(0.04, 0.032, y, 14), '#b07c43', { p: [i * (w / 2 - 0.09), y / 2, k * (d / 2 - 0.08)] }))),
];
const kursi = (warna: string): Geo => [
  part(kotak(0.52, 0.07, 0.46, 0.03), warna, { p: [0, 0.32, 0] }),
  ...[-0.2, 0.2].flatMap((x) => [-0.17, 0.17].map((z) => part(silinder(0.028, 0.028, 0.3, 10), '#a4744a', { p: [x, 0.15, z] }))),
  part(kotak(0.52, 0.34, 0.06, 0.03), warna, { p: [0, 0.68, -0.23] }),
  ...[-0.2, 0.2].flatMap((x) => batang([x, 0.33, -0.23], [x, 0.6, -0.23], 0.025, '#a4744a')),
];
const piring = (R: number, warna = '#5f8fc9'): Geo => [part(putar([[0, 0.02], [R * 0.6, 0.02], [R, 0.09], [R * 1.01, 0.11], [R * 0.62, 0.05], [0, 0.05]], 40), (v) => (Math.hypot(v.x, v.z) > R * 0.84 ? warna : '#ffffff'))];
const gelas = (isi: string): Geo => [part(putar([[0, 0], [0.075, 0], [0.095, 0.24], [0.082, 0.24], [0.078, 0.2], [0, 0.2]], 24), (v) => (v.y > 0.19 && Math.hypot(v.x, v.z) < 0.081 ? isi : '#dff1f8'))];
const nasi = (r: number): Geo => [part(putar([[0, 0], [r, 0], [r * 1.02, r * 0.3], [r * 0.7, r * 0.8], [0, r * 0.95]], 30), (v) => (Math.sin(v.x * 90) * Math.sin(v.z * 83 + v.y * 60) > 0.5 ? '#ece8db' : '#fffef9'))];
const ayam = (): Geo => [part(bola(22, 16), '#c9762f', { p: [0, 0.07, 0], r: [0, 0, 0.25], s: [0.12, 0.075, 0.085] }), ...batang([0.09, 0.1, 0], [0.2, 0.14, 0], 0.017, '#fbf3e0'), part(bola(10, 8), '#fbf3e0', { p: [0.21, 0.145, 0], s: 0.028 })];
const sayur = (): Geo => [
  ...[0, 1, 2, 3, 4].map((i) => part(bola(12, 8), i % 2 ? '#5fae48' : '#4a9638', { p: [Math.cos(i * 2.4) * 0.07, 0.05 + (i % 2) * 0.03, Math.sin(i * 2.4) * 0.05], s: 0.045 })),
  ...[0, 1].map((i) => part(silinder(0.04, 0.04, 0.02, 16), '#f28b30', { p: [0.08 - i * 0.05, 0.08, 0.06 + i * 0.01], r: [0.3, 0, 0.2] })),
];
const telur = (): Geo => [part(putar([[0, 0], [0.14, 0], [0.15, 0.015], [0, 0.03]], 28), '#fffdf6', { s: [1, 1, 0.86] }), part(bola(18, 12), '#ffb52e', { p: [0.01, 0.035, 0], s: [0.06, 0.035, 0.06] })];
const roti = (): Geo => [papan([[-0.13, -0.13], [0.13, -0.13], [0.13, 0.06], [0.145, 0.12], [0, 0.155], [-0.145, 0.12], [-0.13, 0.06]], 0.06, 0.015, (v) => (Math.abs(v.z) > 0.028 ? '#f3d190' : '#c98a45'), { r: [-Math.PI / 2, 0, 0], p: [0, 0.035, 0] })];
const sendok = (): Geo => [...batang([-0.02, 0, 0], [0.2, 0.015, 0], 0.012, '#c5ccd1'), part(bola(16, 10), '#c5ccd1', { p: [0.25, 0.012, 0], s: [0.055, 0.016, 0.036] })];
const dasi = (): Geo => [papan([[-0.03, 0], [0.03, 0], [0.06, -0.3], [0, -0.38], [-0.06, -0.3]], 0.03, 0.01, '#d23b35', { p: [0, 0.8, 0.185], r: [-0.13, 0, 0] }, true), part(bola(12, 8), '#b52d28', { p: [0, 0.81, 0.18], s: [0.042, 0.035, 0.03] })];
const ubin = (): Geo => [part(silinder(1.12, 1.12, 0.03, 64), '#dff2f8', { p: [0, 0.015, 0] }), ...[-3, -2, -1, 0, 1, 2, 3].flatMap((i) => { const x = i * 0.29; const l = 2 * Math.sqrt(1.09 ** 2 - x * x); return [part(kotak(0.018, 0.006, l, 0.002), '#a5d3e4', { p: [x, 0.031, 0] }), part(kotak(l, 0.006, 0.018, 0.002), '#a5d3e4', { p: [0, 0.031, x] })]; })];
const semak = (x: number, z: number, s = 1): Geo => [[0, 0.1, 0, 0.13], [0.12, 0.07, 0.03, 0.1], [-0.12, 0.07, 0.02, 0.1]].map(([a, y, b, r]) => part(bola(14, 10), (v) => gradasi('#3f8a3c', '#74b856', (v.y + 0.7) / 1.6), { p: [x + a * s, y * s, z + b * s], s: r * s }));
const ranjang = (tidur: boolean): Geo => [
  part(kotak(2.0, 0.18, 1.1, 0.05), '#a86f3d', { p: [0, 0.27, 0] }),
  part(kotak(0.12, 0.98, 1.16, 0.05), '#8a5629', { p: [-1.0, 0.5, 0] }), part(kotak(0.12, 0.56, 1.16, 0.05), '#8a5629', { p: [1.0, 0.3, 0] }),
  ...[-0.94, 0.94].flatMap((x) => [-0.48, 0.48].map((z) => part(silinder(0.06, 0.05, 0.22, 14), '#8a5629', { p: [x, 0.11, z] }))),
  part(kotak(1.86, 0.2, 1.02, 0.09), '#fbf8f0', { p: [0, 0.43, 0] }), part(kotak(0.46, 0.15, 0.78, 0.07), '#dbe8f7', { p: [-0.68, 0.57, 0], r: [0, 0, 0.1] }),
  ...(tidur ? [] : [...[0, 1, 2].map((i) => part(kotak(0.25, 0.24, 1.08, 0.08), i % 2 ? '#ffd26b' : '#f3b63d', { p: [0.42 + i * 0.2, 0.56, 0] }))]),
];
const sandal = (x: number, z: number): Geo => [-0.1, 0.1].flatMap((d) => [part(bola(14, 8), '#e2483d', { p: [x + d, 0.03, z], s: [0.075, 0.035, 0.14] }), part(cincin(0.06, 0.025, 14, Math.PI), '#ff8a7a', { p: [x + d, 0.035, z + 0.03] })]);
const boneka = (): Geo => [
  part(bola(18, 14), '#b98250', { p: [0, 0.13, 0], s: [0.12, 0.13, 0.1] }), part(bola(18, 14), '#c48d59', { p: [0, 0.32, 0.01], s: [0.115, 0.105, 0.1] }),
  ...[-1, 1].flatMap((s) => [part(bola(12, 8), '#b98250', { p: [s * 0.09, 0.41, 0], s: 0.042 }), part(bola(12, 8), '#b98250', { p: [s * 0.13, 0.17, 0.04], r: [0, 0, s * 0.6], s: [0.04, 0.08, 0.045] }), part(bola(12, 8), '#b98250', { p: [s * 0.07, 0.03, 0.08], s: [0.05, 0.045, 0.08] }), part(bola(8, 6), '#2a1d14', { p: [s * 0.04, 0.345, 0.1], s: 0.013 })]),
  part(bola(12, 8), '#ecd2ab', { p: [0, 0.295, 0.09], s: [0.05, 0.038, 0.035] }), part(bola(8, 6), '#2a1d14', { p: [0, 0.31, 0.124], s: [0.017, 0.012, 0.01] }),
];
const tetes = (): Geo => [part(bola(10, 8), '#7fd0f2', { s: [0.022, 0.034, 0.022] })];
const sikat = (): Geo => [...batang([-0.06, 0, 0], [0.24, 0, 0], 0.013, '#ef5d6c'), part(kotak(0.08, 0.022, 0.03, 0.008), '#ef5d6c', { p: [0.25, 0, 0] }), part(kotak(0.07, 0.036, 0.026, 0.006), '#ffffff', { p: [0.25, 0, -0.026], r: [Math.PI / 2, 0, 0] })];
const wastafel = (): Geo => [
  part(putar([[0, 0], [0.16, 0], [0.09, 0.1], [0.08, 0.46], [0.14, 0.52]], 28), '#f4f8fa'), part(putar([[0.1, 0.5], [0.3, 0.56], [0.36, 0.68], [0.37, 0.7], [0.33, 0.69], [0.26, 0.6], [0, 0.57]], 40), (v) => (v.y < 0.61 && Math.hypot(v.x, v.z) < 0.26 ? '#cfeaf4' : '#ffffff')),
  ...lekuk([[0, 0.68, -0.31], [0, 0.9, -0.31], [0, 0.93, -0.2], [0, 0.86, -0.13]], 0.026, '#c5ccd1'), ...[-1, 1].map((s) => part(bola(12, 8), '#c5ccd1', { p: [s * 0.1, 0.72, -0.31], s: [0.04, 0.03, 0.04] })),
];
const cermin = (): Geo => [...batang([-0.3, 0, 0], [-0.3, 0.9, 0], 0.03, '#a86f3d'), ...batang([0.3, 0, 0], [0.3, 0.9, 0], 0.03, '#a86f3d'), part(silinder(0.44, 0.44, 0.06, 48), '#a86f3d', { p: [0, 1.28, 0], r: [Math.PI / 2, 0, 0] }), part(silinder(0.38, 0.38, 0.07, 48), (v) => (Math.abs(v.x - v.z * 0.7 + 0.1) < 0.06 ? '#f4fbff' : '#c4e2ef'), { p: [0, 1.28, 0.004], r: [Math.PI / 2, 0, 0] })];
const ember = (): Geo => [
  part(putar([[0, 0], [0.32, 0], [0.42, 0.52], [0.45, 0.53], [0.45, 0.57], [0.4, 0.56], [0.38, 0.48], [0, 0.48]], 44), (v) => (v.y > 0.47 && v.y < 0.5 && Math.hypot(v.x, v.z) < 0.385 ? '#8bd7f0' : '#e8654f')),
  ...[[-0.2, 0.12, 0.07], [0.05, 0.2, 0.09], [0.2, 0.05, 0.06], [-0.05, -0.16, 0.075], [-0.24, -0.08, 0.05]].map(([x, z, r]) => part(bola(14, 10), '#ffffff', { p: [x, 0.5, z], s: r })),
];
const bebekKaret = (): Geo => [part(bola(18, 12), '#ffd23f', { p: [0, 0.05, 0], s: [0.11, 0.07, 0.085] }), part(bola(16, 12), '#ffd23f', { p: [0.06, 0.14, 0], s: 0.06 }), part(bola(10, 8), '#f28b30', { p: [0.125, 0.135, 0], s: [0.035, 0.014, 0.028] }), ...[-1, 1].map((s) => part(bola(8, 6), '#2a1d14', { p: [0.1, 0.16, s * 0.032], s: 0.01 }))];
const gayung = (): Geo => [part(putar([[0, 0], [0.1, 0], [0.125, 0.16], [0.112, 0.16], [0.09, 0.02], [0, 0.02]], 26), '#3f7fd0', { p: [0.24, -0.09, 0] }), ...batang([-0.05, 0.03, 0], [0.13, 0.04, 0], 0.019, '#3f7fd0')];
const handuk = (): Geo => [part(new THREE.TorusGeometry(0.17, 0.058, 12, 34), '#ffd86b', { p: [0, 0.86, 0.0], r: [Math.PI / 2 + 0.16, 0, 0], s: [1.05, 1.2, 1] }), ...[-1, 1].map((s) => part(kotak(0.13, 0.44, 0.05, 0.022), (v) => (v.y < -0.14 && v.y > -0.18 ? '#ffffff' : '#ffd86b'), { p: [s * 0.13, 0.62, 0.22], r: [-0.08, 0, s * 0.06], flat: true }))];
const bulanDinding = (): Geo => { const p: Array<[number, number]> = []; for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + (i / 12) * Math.PI; p.push([-Math.cos(a) * 0.17, Math.sin(a) * 0.17]); } for (let i = 1; i < 12; i++) { const a = Math.PI / 2 - (i / 12) * Math.PI; p.push([-Math.cos(a) * 0.07, Math.sin(a) * 0.17]); } return [papan(p, 0.04, 0.01, '#ffe08a', {}, true)]; };

const teko = (): Geo => [
  part(putar([[0, 0], [0.13, 0], [0.17, 0.08], [0.15, 0.26], [0.11, 0.36], [0.13, 0.4], [0.12, 0.4], [0.1, 0.35], [0, 0.3]], 32), (v) => (v.y > 0.28 && Math.hypot(v.x, v.z) < 0.1 ? '#a9dcf0' : v.y < 0.27 ? '#bfe6f5' : '#e6f5fb')),
  ...lekuk([[-0.12, 0.36, 0], [-0.24, 0.33, 0], [-0.25, 0.18, 0], [-0.16, 0.1, 0]], 0.022, '#7dbfe0'), papan([[-0.04, 0], [0.04, 0], [0.02, 0.07], [-0.02, 0.07]], 0.05, 0.01, '#e6f5fb', { p: [0.13, 0.37, 0], r: [0, Math.PI / 2, -0.7] }),
];
/** The rope hangs between two hands; turned about the line through them it swings. */
export const taliLompat = (): Geo => [...lekuk(Array.from({ length: 19 }, (_, i): V3 => { const a = (i / 18) * Math.PI; return [Math.cos(a) * 0.72, -Math.sin(a) * 1.22, 0]; }), 0.024, '#e8453c', 60), ...[-1, 1].map((s) => part(silinder(0.036, 0.036, 0.2, 14), '#ffd23f', { p: [s * 0.72, 0.03, 0], r: [0, 0, s * 0.3] }))];
const TT = 0.62;
export const putaranTali = (t: number) => (t / TT) * Math.PI * 2;
/** Jumps when the rope passes under the feet (angle 0). */
export const lompatTali = (t: number): Pose => {
  const a = putaranTali(t);
  const naik = Math.max(0, Math.cos(a)) ** 0.8 * 0.2;
  const jongkok = Math.max(0, -Math.cos(a)) * 0.07;
  return { p: [0, 1.08 + naik - jongkok, 0], condong: 0.03, kaki: [[0.11, 0.14 + naik, 0], [-0.11, 0.14 + naik, 0]], jinjit: [naik * 2.4, naik * 2.4], tangan: [[0.72, 1.28 + naik * 0.6, 0.16 + 0.03 * Math.sin(a)], [-0.72, 1.28 + naik * 0.6, 0.16 + 0.03 * Math.sin(a)]], siku: [[0.6, -0.6, -0.6], [-0.6, -0.6, -0.6]], raut: 'senang', mata: kedip(t) };
};
const tongKecil = (): Geo => [
  part(putar([[0, 0], [0.22, 0], [0.24, 0.02], [0.3, 0.56], [0.33, 0.57], [0.33, 0.62], [0.28, 0.62], [0.26, 0.5], [0, 0.44]], 40), (v) => (v.y > 0.42 && Math.hypot(v.x, v.z) < 0.275 ? '#1f5a2b' : '#4fae5c')),
  papan([[-0.08, 0], [0, 0.1], [0.1, 0.12], [0.08, 0.02], [0, -0.03]], 0.02, 0.006, '#ffffff', { p: [-0.02, 0.26, 0.262], r: [-0.1, 0, 0] }),
];
const remas = (): Geo => [part(new THREE.IcosahedronGeometry(0.085, 1), (v) => (Math.sin(v.x * 90 + v.y * 70) > 0.4 ? '#e3e6ea' : '#ffffff'), { flat: true, s: [1, 0.9, 1.05] })];

/* ------------------------------------------------- recipes */
type Tangan = (orang: number, tangan: 0 | 1) => THREE.Vector3;
interface Resep {
  benda: () => Geo;
  orang: Array<{ gaya: Gaya; at: V3; yaw?: number; s?: number; pose: (t: number) => Pose; /** worn on the body */ pakai?: () => Geo }>;
  gerak?: Array<{ b: () => Geo; m: (t: number, out: THREE.Matrix4, tangan: Tangan) => void; nyala?: string }>;
  /** the moment that is shown on the shelf */
  diam?: number;
}
const [V, W, SK] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const [E, Q] = [new THREE.Euler(), new THREE.Quaternion()];
const taruh = (out: THREE.Matrix4, p: THREE.Vector3, r: V3 = [0, 0, 0], s = 1) => out.compose(p, Q.setFromEuler(E.set(...r)), SK.set(s, s, s));
const halus = THREE.MathUtils.smoothstep;
/** 0 → 1 → stays → 0, once per `T` seconds */
const ayun = (t: number, T: number, naik = 0.28) => { const u = (((t % T) + T) % T) / T; return halus(u, 0.06, 0.06 + naik) * (1 - halus(u, 0.66, 0.66 + naik)); };
export const kedip = (t: number) => { const w = t % 3.3; return w < 0.14 ? Math.abs(w - 0.07) / 0.07 : 1; };
const campur = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** Sits on a chair behind the table and eats: the right hand goes from the plate to the mouth. */
const makanDuduk = (T: number, piringZ = 0.62, geser = 0) => (t: number): Pose => {
  const k = ayun(t + geser, T);
  return { p: [0, 0.72, 0], condong: 0.1 + 0.04 * k, kaki: [[0.15, 0.14, 0.46], [-0.15, 0.14, 0.46]], tangan: [[0.34, 1.2, 0.5], campur([-0.26, 1.27, piringZ], [-0.27, 1.8, 0.47], k)], siku: [[1, -0.5, -0.1], [-1, -0.45, 0]], tunduk: 0.12 - 0.06 * k, mata: kedip(t), raut: k > 0.8 ? 'senang' : 'biasa' };
};
const sendokDi = (o: number): NonNullable<Resep['gerak']>[number] => ({ b: sendok, m: (_, out, tg) => taruh(out, tg(o, 1), [0, -0.12, 0], 0.62) });
const air = (i: number, n: number, dari: (tg: Tangan) => THREE.Vector3, ke: V3, T = 0.7): NonNullable<Resep['gerak']>[number] => ({
  b: tetes,
  m: (t, out, tg) => {
    const u = (((t / T + i / n) % 1) + 1) % 1;
    V.copy(dari(tg));
    W.set(...ke);
    const y = V.y + (W.y - V.y) * u * u;
    V.lerp(W, u).setY(y);
    taruh(out, V, [0, 0, 0], 0.5 + 0.7 * Math.sin(u * Math.PI));
  },
});

const RESEP: Record<DioramaId, Resep> = {
  bangun: {
    benda: () => [...ranjang(false), ...sandal(-0.1, 0.86)],
    orang: [{ gaya: PIYAMA, at: [-0.12, -0.05, 0.26], s: 0.58, pose: (t: number): Pose => { const k = ayun(t + 1.2, 4.2); return { p: [0, 1.17, 0], condong: 0.04 - 0.14 * k, miring: 0.05 * Math.sin(t * 1.5) * k, kaki: [[0.16, 0.66, 0.5], [-0.16, 0.66, 0.5]], jinjit: [0.25, 0.25], tangan: [campur([0.34, 1.2, 0.3], [0.86, 2.36, 0.06], k), campur([-0.34, 1.2, 0.3], [-0.8, 2.42, 0.06], k)], siku: [[1, 0.2, -0.2], [-1, 0.2, -0.2]], tunduk: -0.16 * k, mata: k > 0.35 ? 0 : kedip(t), raut: k > 0.35 ? 'senang' : 'biasa' }; } }],
    diam: 0.7,
  },
  lesu: {
    benda: () => [...ranjang(false), ...sandal(-0.1, 0.86)],
    orang: [{ gaya: PIYAMA, at: [-0.12, -0.05, 0.26], s: 0.58, pose: (t: number): Pose => { const m = ayun(t, 5.2, 0.2); const n = 0.05 * Math.sin(t * 0.9); return { p: [0, 1.16, 0], condong: 0.3 - 0.12 * m, miring: 0.07 + n, kaki: [[0.16, 0.66, 0.5], [-0.16, 0.66, 0.5]], jinjit: [0.3, 0.3], tangan: [[0.3, 1.18, 0.42], campur([-0.26, 1.18, 0.42], [-0.2, 2.02, 0.56], m)], siku: [[1, -0.3, -0.2], [-1, -0.5, 0]], tunduk: 0.36 - 0.4 * m, teleng: 0.2 + n, mata: m > 0.4 ? 0 : 0.34 + 0.14 * Math.sin(t * 1.3), raut: m > 0.4 ? 'kuat' : 'biasa' }; } }],
    diam: 0.1,
  },
  cucitangan: {
    benda: () => [...ubin(), ...pindah(wastafel(), { p: [0, 0.03, 0.34], r: [0, Math.PI / 2, 0], s: 1.08 }), part(kotak(0.2, 0.08, 0.13, 0.035), '#f29ac0', { p: [0.52, 0.075, 0.72], r: [0, 0.4, 0] }), ...semak(-0.8, -0.6, 1.1), ...pindah(ember(), { p: [0.74, 0.03, -0.42], s: 0.5 })],
    orang: [{ gaya: MAIN, at: [0, 0.03, -0.2], s: 0.62, pose: (t) => { const g = 0.05 * Math.sin(t * 7); return { p: [0, 1.06, -0.04], condong: 0.2, kaki: [[0.17, 0.14, -0.06], [-0.17, 0.14, -0.06]], tangan: [[0.075, 1.4 + g * 0.3, 0.76 + g], [-0.075, 1.4 - g * 0.3, 0.76 - g]], siku: [[1, -0.35, 0], [-1, -0.35, 0]], tunduk: 0.2, raut: 'senang', mata: kedip(t) }; } }],
    gerak: [{ b: () => [[0, 0.03, 0, 0.055], [0.06, 0, 0.03, 0.045], [-0.06, 0, 0.02, 0.048], [0.02, -0.03, 0.05, 0.04], [-0.02, 0.05, 0.04, 0.038], [0.05, 0.05, -0.02, 0.034]].map(([x, y, z, r]) => part(bola(14, 10), '#ffffff', { p: [x, y, z], s: r })), m: (t, out, tg) => { V.copy(tg(0, 0)).add(tg(0, 1)).multiplyScalar(0.5); V.y -= 0.01; taruh(out, V, [0, t * 0.8, 0], 1 + 0.08 * Math.sin(t * 7)); } }, ...[0, 1, 2, 3].map((i) => air(i, 4, () => W.set(-0.02 + (i % 2) * 0.03, 0.9, 0.36).clone(), [0, 0.66, 0.36], 0.5))],
    diam: 0.3,
  },
  minum: {
    benda: () => [part(silinder(1.12, 1.12, 0.03, 64), '#8fc768', { p: [0, 0.015, 0] }), ...semak(-0.72, -0.62, 1.3), ...pindah(meja(0.8, 0.6, 0.56), { p: [0.62, 0.03, -0.1] }), ...pindah(teko(), { p: [0.55, 0.62, -0.14], s: 0.92 }), ...pindah(gelas('#a9dcf0'), { p: [0.86, 0.62, 0.06] })],
    orang: [{ gaya: RUMAH, at: [-0.28, 0.03, 0.06], yaw: 0.18, s: 0.64, pose: (t) => { const k = ayun(t + 1.3, 3.6); return { p: [0, 1.08, 0], condong: 0.03 - 0.1 * k, kaki: [[0.17, 0.14, 0.05], [-0.17, 0.14, -0.03]], tangan: [[0.46, 1.1, 0.12], campur([-0.32, 1.42, 0.5], [-0.12, 2.0, 0.6], k)], siku: [[1, -0.6, -0.2], [-1, -0.4, 0]], tunduk: -0.14 * k, mata: k > 0.6 ? 0 : kedip(t), raut: k > 0.6 ? 'biasa' : 'senang' }; } }],
    gerak: [{ b: () => gelas('#a9dcf0'), m: (t, out, tg) => { const k = ayun(t + 1.3, 3.6); taruh(out, tg(0, 1).add(V.set(0.05, -0.1 + 0.02 * k, 0.07 + 0.02 * k)), [-0.75 * k, 0, 0], 1.05); } }],
    diam: 0.35,
  },
  tali: {
    benda: () => [part(silinder(1.12, 1.12, 0.03, 64), '#8fc768', { p: [0, 0.015, 0] }), part(silinder(0.72, 0.72, 0.02, 48), '#ecd9ae', { p: [0, 0.035, 0] }), ...semak(-0.62, -0.78, 1.3), ...semak(0.6, -0.8, 1.1), ...[[-0.82, 0.5, '#ffd23f'], [0.86, 0.42, '#f08cc6']].map(([x, z, w]) => part(bola(10, 6), w as string, { p: [x as number, 0.06, z as number], s: [0.045, 0.03, 0.045] }))],
    orang: [{ gaya: MAIN, at: [0, 0.045, 0], s: 0.62, pose: (t) => lompatTali(t) }],
    gerak: [{ b: taliLompat, m: (t, out, tg) => { V.copy(tg(0, 0)).add(tg(0, 1)).multiplyScalar(0.5); taruh(out, V, [putaranTali(t), 0, 0], 0.62); } }],
    diam: 0.23,
  },
  sampah: {
    benda: () => [part(silinder(1.12, 1.12, 0.03, 64), '#8fc768', { p: [0, 0.015, 0] }), ...semak(-0.78, -0.55, 1.2), ...semak(0.1, -0.88, 1), ...pindah(tongKecil(), { p: [0.52, 0.03, 0.16] })],
    orang: [{ gaya: RUMAH, at: [-0.34, 0.03, 0.04], yaw: 1.0, s: 0.64, pose: (t) => { const k = ayun(t + 0.8, 3); return { p: [0, 1.07, 0], condong: 0.1 + 0.08 * k, kaki: [[0.17, 0.14, 0.12], [-0.17, 0.14, -0.08]], tangan: [campur([0.3, 1.42, 0.42], [0.12, 1.66, 0.72], k), [-0.44, 1.12, 0.05]], siku: [[1, -0.5, 0], [-1, -0.7, -0.2]], tunduk: 0.14, raut: 'senang', mata: kedip(t) }; } }],
    gerak: [{ b: remas, m: (t, out, tg) => { const u = ((((t + 0.8) % 3) + 3) % 3) / 3; const l = THREE.MathUtils.clamp((u - 0.5) / 0.16, 0, 1); V.copy(tg(0, 0)); V.y += 0.05; W.set(0.52, 0.62, 0.16); V.lerp(W, l).setY(V.y + Math.sin(l * Math.PI) * 0.16 - (l >= 1 ? 0.3 : 0)); taruh(out, V, [l * 5, 0, l * 3], l >= 1 && u < 0.97 ? 0.001 : 1); } }],
    diam: 0.55,
  },
  mandi: {
    benda: () => [...ubin(), ...pindah(ember(), { p: [0.52, 0.03, 0.2] }), ...pindah(bebekKaret(), { p: [0.44, 0.52, 0.34], r: [0, -0.5, 0] }), part(kotak(0.24, 0.09, 0.15, 0.04), '#f29ac0', { p: [-0.1, 0.075, 0.82], r: [0, 0.4, 0] }), ...[[0.02, 0.14, 0.78, 0.05], [-0.2, 0.13, 0.86, 0.04], [-0.05, 0.17, 0.86, 0.035]].map(([x, y, z, r]) => part(bola(12, 8), '#ffffff', { p: [x, y, z], s: r })), part(putar([[0, 0], [0.1, 0], [0.11, 0.26], [0.06, 0.32], [0.05, 0.38], [0, 0.38]], 24), (v) => (v.y > 0.3 ? '#ffffff' : '#46a88a'), { p: [0.98, 0.03, -0.32] })],
    orang: [{ gaya: { ...PIYAMA, baju: '#ffffff', celana: '#58b9c9', panjang: false, garis: '#58b9c9' }, at: [-0.34, 0.03, -0.18], yaw: 0.5, s: 0.6, pakai: handuk, pose: (t) => { const k = ayun(t + 0.9, 3); return { p: [0, 1.08, 0], condong: 0.1, kaki: [[0.17, 0.14, 0.04], [-0.17, 0.14, -0.04]], tangan: [campur([0.5, 1.12, 0.62], [0.44, 1.62, 0.66], k), [-0.42, 1.3 + 0.03 * Math.sin(t * 2), 0.3]], siku: [[1, -0.4, 0], [-1, -0.6, 0]], tunduk: 0.12, toleh: 0.2, raut: 'senang', mata: kedip(t) }; } }],
    gerak: [{ b: gayung, m: (t, out, tg) => taruh(out, tg(0, 0), [0, 0.1, -1.05 * ayun(t + 0.6, 3)], 1) }, ...[0, 1, 2, 3].map((i) => air(i, 4, (tg) => tg(0, 0).add(new THREE.Vector3(0.28, -0.04, 0.0)), [0.56, 0.52, 0.16]))],
    diam: 0.55,
  },
  sarapan: {
    benda: () => [...pindah(kursi('#f2a03b'), { p: [0, 0, -0.42] }), ...pindah(meja(1.7, 0.76), { p: [0, 0, 0.32] }), ...pindah(piring(0.3), { p: [0, 0.69, 0.32] }), ...pindah(telur(), { p: [-0.07, 0.74, 0.36] }), ...pindah(roti(), { p: [0.12, 0.74, 0.26], r: [0, 0.4, 0] }), ...pindah(gelas('#ffffff'), { p: [0.52, 0.695, 0.36] }), ...pindah(roti(), { p: [-0.56, 0.7, 0.34], r: [0, 0.2, 0] }), ...pindah(roti(), { p: [-0.55, 0.76, 0.33], r: [0, -0.3, 0] })],
    orang: [{ gaya: SERAGAM, at: [0, 0, -0.42], s: 0.6, pakai: dasi, pose: makanDuduk(2.6, 0.98) }],
    gerak: [sendokDi(0)],
    diam: 0.2,
  },
  makansehat: {
    benda: () => [...pindah(kursi('#46a862'), { p: [0, 0, -0.42] }), ...pindah(meja(1.7, 0.76, 0.66, '#e8c08a'), { p: [0, 0, 0.32] }), ...pindah(piring(0.34, '#e8654f'), { p: [0, 0.69, 0.32] }), ...pindah(nasi(0.15), { p: [-0.09, 0.735, 0.26] }), ...pindah(ayam(), { p: [0.13, 0.735, 0.3], r: [0, 0.4, 0] }), ...pindah(sayur(), { p: [0.02, 0.735, 0.46] }), ...pindah(gelas('#a9dcf0'), { p: [0.56, 0.695, 0.34] }), ...pindah([part(putar([[0, 0], [0.12, 0], [0.2, 0.13], [0.185, 0.13], [0.1, 0.03], [0, 0.03]], 30), '#5f8fc9'), ...[[0, 0.13, 0, '#f2c230'], [0.08, 0.12, 0.05, '#e2453c'], [-0.08, 0.12, 0.03, '#8cc04c']].map(([x, y, z, w]) => part(bola(16, 12), w as string, { p: [x as number, y as number, z as number], s: 0.075 }))], { p: [-0.56, 0.69, 0.34] })],
    orang: [{ gaya: RUMAH, at: [0, 0, -0.42], s: 0.6, pose: makanDuduk(2.5, 0.98) }],
    gerak: [sendokDi(0)],
    diam: 1.05,
  },
  gigi: {
    benda: () => [...ubin(), ...pindah(cermin(), { p: [0.52, 0.03, -0.62], r: [0, -0.3, 0], s: 1.05 }), ...pindah(wastafel(), { p: [0.55, 0.03, 0.1], r: [0, -0.4, 0], s: 1.02 }), part(kotak(0.3, 0.07, 0.11, 0.03), (v) => (v.x > 0.08 ? '#ffffff' : '#46a88a'), { p: [-0.1, 0.07, 0.86], r: [0, 0.35, 0], flat: true })],
    orang: [{ gaya: PIYAMA, at: [-0.3, 0.03, -0.02], yaw: 0.12, s: 0.64, pose: (t) => { const g = 0.05 * Math.sin(t * 12); return { p: [0, 1.09, 0], condong: 0.05, miring: 0.03 * Math.sin(t * 3), kaki: [[0.17, 0.14, 0.02], [-0.17, 0.14, 0.02]], tangan: [[0.4, 1.32, 0.42], [-0.32 + g, 2.23, 0.53]], siku: [[1, -0.7, 0], [-1, -0.35, 0]], teleng: 0.05 * Math.sin(t * 3), raut: 'kuat', mata: kedip(t) }; } }],
    gerak: [{ b: sikat, m: (_, out, tg) => taruh(out, tg(0, 1), [0, 0.0, 0.03], 0.86) }, { b: () => gelas('#a9dcf0'), m: (_, out, tg) => taruh(out, tg(0, 0).add(V.set(0, -0.12, 0.05)), [0, 0, 0], 0.95) }, { b: () => [[0, 0, 0.03], [0.03, -0.012, 0.022], [-0.026, -0.01, 0.024]].map(([x, y, r]) => part(bola(10, 8), '#ffffff', { p: [x, y, 0], s: r })), m: (t, out, tg) => { V.copy(tg(0, 1)); V.x += 0.2 - 0.03 * Math.sin(t * 12); V.y -= 0.035; taruh(out, V, [0, 0, 0], 1 + 0.12 * Math.sin(t * 6)); } }],
    diam: 0.32,
  },
  tidur: {
    benda: () => [...ranjang(true), ...pindah(bulanDinding(), { p: [-0.93, 0.8, 0.0], r: [0, Math.PI / 2, 0] }), ...sandal(0.1, 0.84), ...pindah(boneka(), { p: [-0.42, 0.55, 0.36], r: [-0.5, 0.5, 0.1], s: 0.86 })],
    orang: [{ gaya: PIYAMA, at: [0.14, 0, -0.06], yaw: Math.PI / 2, s: 0.6, pose: (t) => ({ p: [0, 1.17 + 0.01 * Math.sin(t * 1.7), 0], rebah: true, tangan: [[0.36, 1.1, -0.04], [-0.36, 1.1, -0.04]], tunduk: 0.24, toleh: -0.7, mata: 0, raut: 'biasa' }) }],
    gerak: [{ b: () => [...[0, 1, 2, 3, 4, 5].map((i) => part(kotak(0.25, 0.36 - 0.01 * i, 1.12, 0.08), i % 2 ? '#7672ca' : '#5b57b0', { p: [-0.1 + i * 0.196, 0.18 - 0.005 * i, 0] })), part(kotak(0.2, 0.38, 1.14, 0.1), '#eef0fb', { p: [-0.25, 0.185, 0] })], m: (t, out) => { V.set(0, 0.46, 0); out.compose(V, Q.identity(), SK.set(1, 1 + 0.05 * Math.sin(t * 1.7), 1)); } }],
    diam: 0,
  },
};

/* ------------------------------------------------- drawing */
const mOrang = (o: Resep['orang'][number], out = new THREE.Matrix4()) => out.compose(new THREE.Vector3(...o.at), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, o.yaw ?? 0, 0)), new THREE.Vector3().setScalar(o.s ?? 0.6));
const nyala = new Map<string, THREE.Material>();
const bahanNyala = (w: string) => nyala.get(w) ?? (nyala.set(w, new THREE.MeshBasicMaterial({ color: new THREE.Color(w).multiplyScalar(1.3), toneMapped: false })), nyala.get(w)!);
const beku = new Map<DioramaId, THREE.BufferGeometry[]>();
function bekukan(id: DioramaId) {
  let k = beku.get(id);
  if (k) return k;
  const c = RESEP[id];
  const t = c.diam ?? 0;
  const jadi = c.orang.map((o) => ({ ...patung(o.pose(t), o.gaya), m: mOrang(o), o }));
  const tg: Tangan = (i, h) => W.copy(jadi[i].r.tangan[h]).applyMatrix4(jadi[i].m).clone();
  const benda = [...c.benda(), ...jadi.flatMap(({ o, m, r }) => (o.pakai ? o.pakai().map((g) => g.applyMatrix4(r.m.badan).applyMatrix4(m)) : [])), ...(c.gerak ?? []).filter((g) => !g.nyala).flatMap((g) => { const m = new THREE.Matrix4(); g.m(t, m, tg); return g.b().map((q) => q.applyMatrix4(m)); })];
  k = [G(`beku-${id}`, () => benda), G(`beku-orang-${id}`, () => jadi.flatMap(({ geo, m }) => geo.map((g) => g.applyMatrix4(m))))];
  beku.set(id, k);
  return k;
}
const Hidup: React.FC<{ id: DioramaId }> = ({ id }) => {
  const c = RESEP[id];
  const jam = useRef(c.diam ?? 0);
  const invalidate = useThree((s) => s.invalidate);
  const r = useMemo<Rangka[]>(() => c.orang.map(rangkaBaru), [c]);
  const m = useMemo(() => c.orang.map((o) => mOrang(o)), [c]);
  const [pakai, gerak] = [useRef<Array<THREE.Group | null>>([]), useRef<Array<THREE.Mesh | null>>([])];
  // the clock first, then the people (priority −1), then what they hold
  useFrame((_, dt) => {
    jam.current += Math.min(dt, 0.05);
    invalidate();
  }, -2);
  useFrame(() => {
    const tg: Tangan = (i, h) => W.copy(r[i].tangan[h]).applyMatrix4(m[i]).clone();
    c.orang.forEach((_, i) => {
      const g = pakai.current[i];
      if (g) {
        g.matrix.copy(m[i]).multiply(r[i].m.badan);
        g.matrixWorldNeedsUpdate = true;
      }
    });
    c.gerak?.forEach((q, i) => {
      const g = gerak.current[i]!;
      q.m(jam.current, g.matrix, tg);
      g.matrixWorldNeedsUpdate = true;
    });
  });
  return (
    <>
      <Diam n={`benda-${id}`} b={c.benda} m={HALUS} />
      {c.orang.map((o, i) => (
        <React.Fragment key={i}>
          <group position={o.at} rotation={[0, o.yaw ?? 0, 0]} scale={o.s ?? 0.6}><Orang gaya={o.gaya} pose={() => o.pose(jam.current)} r={r[i]} /></group>
          {o.pakai && <group ref={(g) => void (pakai.current[i] = g)} matrixAutoUpdate={false}><Diam n={`pakai-${id}-${i}`} b={o.pakai} m={HALUS} /></group>}
        </React.Fragment>
      ))}
      {c.gerak?.map((q, i) => <mesh key={i} ref={(g) => void (gerak.current[i] = g)} geometry={G(`gerak-${id}-${i}`, q.b)} material={q.nyala ? bahanNyala(q.nyala) : HALUS} matrixAutoUpdate={false} castShadow={!q.nyala} />)}
    </>
  );
};
export const Kegiatan: React.FC<{ id: DioramaId; hidup?: boolean; tanpaAlas?: boolean }> = ({ id, hidup, tanpaAlas }) => {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [hidup, invalidate]);
  const [a, b] = hidup ? [null, null] : bekukan(id);
  return (
    <group>
      {!tanpaAlas && <Diam n="k-alas" b={alas} m={DOF} />}
      <group position={[0, tanpaAlas ? 0 : ALAS_T, 0]}>
        {hidup ? <Hidup id={id} /> : (<><mesh geometry={a!} material={HALUS} castShadow receiveShadow /><mesh geometry={b!} material={ORANG_M} castShadow receiveShadow />{RESEP[id].gerak?.filter((q) => q.nyala).map((q, i) => { const m = new THREE.Matrix4(); q.m(0, m, () => W); return <mesh key={i} geometry={G(`nyala-${id}-${i}`, q.b)} material={bahanNyala(q.nyala!)} matrixAutoUpdate={false} matrix={m} />; })}</>)}
      </group>
    </group>
  );
};
