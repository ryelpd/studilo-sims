import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { G, batang, bola, gradasi, kotak, lekuk, papan, part, pindah, putar, silinder, type Geo, type V3 } from './model';
import { bintang } from './efek';
import { gelap, senja, sudutBulan, sudutMatahari, type Bentuk, type LangitId } from '../../math/langit';

/* ============================================================================
 * The stage of the day: a half-round sky with sun, clouds, moon and stars, and
 * in front of it a house with its garden. `jam` is a ref with the hour (0–24);
 * everything follows it: colours, lamps, animals.
 * ========================================================================== */

export const LANGIT_R = 5.3;
/** where sun and moon travel, and how high the horizon lies above the table */
export const BUSUR = { r: 4.05, y: 0.34, z: -2.02 };
export type JamRef = React.RefObject<number>;
export const diBusur = (a: number): [number, number] => [-Math.cos(a) * BUSUR.r, Math.sin(a) * BUSUR.r];

/* ------------------------------------------------- colours of the hour */
const WARNA: Array<[number, string, string]> = [[0, '#2b3b78', '#0e1a44'], [4.2, '#35478a', '#142257'], [5.3, '#f0a184', '#4c68b0'], [6.5, '#ffdca4', '#74b4e8'], [8.6, '#d6f0ff', '#57aeec'], [14.8, '#d6f0ff', '#4aa5e8'], [16.4, '#ffe3ab', '#6cb0e4'], [17.6, '#ff9a5a', '#5a68aa'], [18.7, '#7a5b9c', '#26337a'], [20, '#2b3b78', '#0e1a44'], [24, '#2b3b78', '#0e1a44']];
const [B, C] = [new THREE.Color(), new THREE.Color()];
const ambil = (j: number, k: 1 | 2, out: THREE.Color) => {
  const i = Math.max(1, WARNA.findIndex(([h]) => h >= j));
  return out.set(WARNA[i - 1][k]).lerp(B.set(WARNA[i][k]), (j - WARNA[i - 1][0]) / (WARNA[i][0] - WARNA[i - 1][0]));
};
const [PUTIH, NILA, JINGGA] = ['#ffffff', '#5f76c4', '#ffcf9a'].map((c) => new THREE.Color(c));
/** What daylight does to the colour of things in the garden. */
export const warnaCahaya = (j: number, out: THREE.Color) => out.copy(PUTIH).lerp(JINGGA, senja(j) * 0.75).lerp(NILA, gelap(j)).multiplyScalar(1 - 0.26 * gelap(j));

/* ------------------------------------------------- shapes */
const pulau = (): Geo => [
  part(putar([[0, 0], [5.0, 0], [5.14, 0.06], [5.1, 0.22], [4.9, 0.32], [0, 0.34]], 96), (v) => (v.y > 0.2 ? gradasi('#7cbb58', '#98cf70', 0.5 + 0.5 * Math.sin(v.x * 2.2) * Math.cos(v.z * 2)) : '#a9713f'), { s: [1, 1, 0.56], p: [0, 0, -0.1] }),
  // path to the door
  ...[0, 1, 2, 3, 4].map((i) => part(silinder(0.3, 0.32, 0.05, 26), i % 2 ? '#e9dcc0' : '#dccba8', { p: [1.4 + Math.sin(i * 1.3) * 0.12 - i * 0.12, 0.35, 0.55 + i * 0.4], s: [1, 1, 0.52] })),
  // fence
  ...[-1, 1].flatMap((s) => [0, 1, 2, 3, 4].map((i) => { const a = 0.32 + i * 0.13; return papan([[-0.075, 0], [0.075, 0], [0.075, 0.4], [0, 0.5], [-0.075, 0.4]], 0.045, 0.012, '#fffaf0', { p: [s * Math.cos(a) * 4.62, 0.33, Math.sin(a) * 2.5 - 0.1], r: [0, -s * (Math.PI / 2 - a) * 0.72, 0] }, true); })),
  ...[-1, 1].flatMap((s) => [0.47, 0.64].flatMap((y) => lekuk([0, 1, 2, 3, 4].map((i): V3 => { const a = 0.32 + i * 0.13; return [s * Math.cos(a) * 4.62, y, Math.sin(a) * 2.5 - 0.14]; }), 0.024, '#efe6d2', 20))),
  ...[[-0.95, 0.62, 0.8], [2.75, 0.5, 1.0]].flatMap(([x, z, s]) => ([[0, 0.17, 0, 0.24], [0.22, 0.11, 0.05, 0.17], [-0.22, 0.12, 0.03, 0.18]] as const).map(([a, y, b, r]) => part(bola(20, 14), (v) => gradasi('#3f8a3c', '#74b856', (v.y + 0.7) / 1.6), { p: [x + a * s, 0.33 + y * s, z + b * s], s: r * s }))),
];
const bunga = (): Geo => ([[-1.55, 1.75, '#f08cc6', 1], [-1.15, 1.95, '#ffd23f', 0.9], [-1.85, 2.0, '#ffffff', 0.85], [1.55, 1.85, '#e2453c', 1], [1.95, 1.6, '#ffd23f', 1.05], [2.3, 1.85, '#f08cc6', 0.9], [2.75, 1.45, '#ffffff', 0.95]] as const).flatMap(([x, z, w, s]) => pindah([
  ...batang([0, 0, 0], [0, 0.42, 0], 0.018, '#4c9b3c'), part(bola(12, 8), '#5fae48', { p: [0.09, 0.16, 0], r: [0, 0, 0.6], s: [0.1, 0.02, 0.045] }), part(bola(12, 8), '#5fae48', { p: [-0.08, 0.22, 0], r: [0, 0, -0.6], s: [0.09, 0.02, 0.04] }),
  ...Array.from({ length: 6 }, (_, i) => part(bola(14, 8), w, { p: [Math.cos((i * Math.PI) / 3) * 0.1, 0.46 + Math.sin((i * Math.PI) / 3) * 0.1, 0.02], s: [0.068, 0.068, 0.03] })), part(bola(14, 10), w === '#ffd23f' ? '#f28b30' : '#ffd23f', { p: [0, 0.46, 0.045], s: [0.058, 0.058, 0.035] }),
], { p: [x, 0.32, z], r: [-0.18, 0, 0], s }));
const rumah = (): Geo => {
  const atap = (i: number): Geo => { const l = 1.7; const n = 14; return Array.from({ length: n }, (_, k) => part(kotak((l * 2) / n + 0.012, 0.075, 0.34, 0.03), (k + i) % 2 ? '#d9583f' : '#cd4c36', { p: [-l + ((k + 0.5) * l * 2) / n, 1.63 + i * 0.196, 0.985 - i * 0.18], r: [0.7, 0, 0] })); };
  return [
    part(kotak(2.96, 0.2, 1.72, 0.04), '#b9ab95', { p: [0, 0.1, 0] }),
    part(kotak(2.7, 1.42, 1.5, 0.03), '#fff3d8', { p: [0, 0.88, 0] }),
    // roof: a body with rows of tiles on the side the child sees
    papan([[-1.02, 0], [1.02, 0], [0.12, 0.98], [-0.12, 0.98]], 3.36, 0.03, '#b8432f', { p: [0, 1.56, 0], r: [0, Math.PI / 2, 0] }, true),
    ...[0, 1, 2, 3, 4].flatMap((i) => atap(i)),
    part(silinder(0.09, 0.09, 3.44, 18), '#a83c2a', { p: [0, 2.56, 0], r: [0, 0, Math.PI / 2] }),
    // porch
    part(kotak(1.04, 0.07, 0.62, 0.03), '#d9583f', { p: [0.52, 1.36, 0.98], r: [0.24, 0, 0] }), ...[0.08, 0.96].flatMap((x) => batang([x, 0.12, 1.2], [x, 1.3, 1.2], 0.038, '#fffaf0')),
    part(kotak(1.04, 0.13, 0.56, 0.03), '#cbbda5', { p: [0.52, 0.09, 1.08] }),
    part(kotak(0.62, 1.02, 0.05, 0.02), '#fffaf0', { p: [0.52, 0.7, 0.755] }), part(kotak(0.5, 0.94, 0.06, 0.02), '#9a5f2e', { p: [0.52, 0.67, 0.765] }), ...[0.88, 0.48].map((y) => part(kotak(0.34, 0.3, 0.03, 0.02), '#b57440', { p: [0.52, y, 0.795] })), part(bola(12, 8), '#ffd45e', { p: [0.7, 0.67, 0.81], s: 0.032 }),
    // window frames, shutters, sills
    ...[-0.72].flatMap((x) => [part(kotak(0.86, 0.72, 0.05, 0.02), '#fffaf0', { p: [x, 0.98, 0.755] }), ...[-1, 1].map((s) => part(kotak(0.24, 0.72, 0.05, 0.015), '#3f9a8c', { p: [x + s * 0.56, 0.98, 0.765] })), ...[-1, 1].flatMap((s) => [-0.2, 0, 0.2].map((y) => part(kotak(0.17, 0.05, 0.02, 0.008), '#5bb4a6', { p: [x + s * 0.56, 0.98 + y, 0.795] }))), part(kotak(0.98, 0.15, 0.22, 0.03), '#b57440', { p: [x, 0.54, 0.85] }), ...[-0.34, -0.17, 0, 0.17, 0.34].flatMap((d, i) => [part(bola(12, 8), '#5fae48', { p: [x + d, 0.64, 0.87], s: 0.075 }), part(bola(12, 8), ['#f08cc6', '#ffd23f', '#e2453c', '#ffffff', '#f28b30'][i], { p: [x + d, 0.71, 0.91], s: 0.055 })])]),
    // round attic window
    part(new THREE.TorusGeometry(0.17, 0.04, 10, 30), '#fffaf0', { p: [1.37, 0.98, 0], r: [0, Math.PI / 2, 0] }),
  ];
};
const kisi = (): Geo => [part(kotak(0.045, 0.6, 0.03, 0.01), '#fffaf0'), part(kotak(0.72, 0.045, 0.03, 0.01), '#fffaf0')];
const pohon = (): Geo => [
  part(putar([[0.42, 0], [0.26, 0.12], [0.2, 0.5], [0.17, 1.2], [0.2, 1.75], [0.06, 2.0]], 24), (v) => (Math.sin(Math.atan2(v.z, v.x) * 9 + v.y * 3) > 0.4 ? '#7a4f2c' : '#8f6038')),
  ...lekuk([[0.05, 1.25, 0.05], [0.42, 1.42, 0.25], [0.92, 1.46, 0.42]], 0.075, '#855832'), ...lekuk([[0, 1.3, 0], [-0.4, 1.7, 0.05], [-0.62, 2.0, 0]], 0.08, '#855832'),
  ...([[0, 2.62, -0.1, 0.8], [-0.62, 2.2, 0, 0.6], [0.6, 2.32, -0.1, 0.58], [-0.12, 2.12, 0.42, 0.52], [0.24, 2.92, 0.12, 0.46], [-0.5, 2.72, 0.1, 0.46]] as const).map(([x, y, z, r]) => part(bola(34, 24), (v) => gradasi('#3f8a3a', '#8fd066', (v.y + 0.75) / 1.6 + 0.09 * Math.sin(v.x * 13) * Math.cos(v.z * 11)), { p: [x, y, z], s: r })),
  ...[[-0.5, 2.2, 0.52], [0.05, 2.28, 0.86], [0.62, 2.12, 0.42], [-0.86, 1.98, 0.42], [0.2, 2.74, 0.62]].flatMap(([x, y, z]) => [part(bola(14, 10), '#e2453c', { p: [x, y, z], s: 0.085 }), ...batang([x, y + 0.07, z], [x + 0.02, y + 0.13, z], 0.01, '#5a3c22')]),
];
const tiangLampu = (): Geo => [
  ...batang([0, 0, 0], [0, 1.72, 0], 0.052, '#33434f'), part(silinder(0.13, 0.17, 0.12, 24), '#33434f', { p: [0, 0.06, 0] }), part(silinder(0.075, 0.075, 0.08, 20), '#4a5d6b', { p: [0, 0.9, 0] }),
  part(silinder(0.13, 0.08, 0.07, 6), '#33434f', { p: [0, 1.75, 0] }), part(new THREE.ConeGeometry(0.27, 0.2, 6), '#33434f', { p: [0, 2.24, 0] }), part(bola(12, 8), '#33434f', { p: [0, 2.37, 0], s: 0.045 }),
  ...[0, 1, 2, 3, 4, 5].flatMap((i) => { const a = (i / 6) * Math.PI * 2; return batang([Math.sin(a) * 0.13, 1.78, Math.cos(a) * 0.13], [Math.sin(a) * 0.21, 2.16, Math.cos(a) * 0.21], 0.013, '#33434f'); }),
];
const matahari = (): Geo => [
  part(bola(44, 30), (v) => gradasi('#ffb72b', '#ffd94a', v.y * 0.5 + 0.6), { s: [0.56, 0.56, 0.3] }),
];
const sinarMatahari = (): Geo => Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; const p = i % 2; return part(new THREE.ConeGeometry(0.105, p ? 0.24 : 0.36, 14), p ? '#ffc53d' : '#ffa62b', { p: [Math.sin(a) * (p ? 0.73 : 0.79), Math.cos(a) * (p ? 0.73 : 0.79), 0], r: [0, 0, -a], s: [1, 1, 0.55] }); });
const awan = (): Geo => ([[0, 0.02, 0.36], [0.4, -0.05, 0.28], [-0.41, -0.05, 0.27], [0.19, 0.17, 0.28], [-0.17, 0.14, 0.26], [0.68, -0.12, 0.18], [-0.68, -0.12, 0.17]] as const).map(([x, y, r]) => part(bola(28, 18), (v) => gradasi('#dcebf6', '#ffffff', v.y * 0.7 + 0.75), { p: [x, y, 0], s: [r, r * 0.86, r * 0.5] }));

/* ------------------------------------------------- animals */
const sayap = (): Geo => [
  papan([[0, 0.02], [0.1, 0.17], [0.23, 0.2], [0.26, 0.1], [0.15, 0], [0.2, -0.1], [0.12, -0.18], [0.03, -0.1]], 0.02, 0.006, (v) => (Math.hypot(v.x - 0.16, v.y - 0.11) < 0.045 || Math.hypot(v.x - 0.12, v.y + 0.1) < 0.03 ? '#fff6c9' : Math.hypot(v.x, v.y * 1.1) > 0.215 ? '#5b3a8c' : '#f27bb5')),
];
const badanKupu = (): Geo => [part(bola(12, 10), '#4a3350', { s: [0.022, 0.1, 0.022] }), part(bola(10, 8), '#4a3350', { p: [0, 0.12, 0], s: 0.03 }), ...[-1, 1].flatMap((s) => lekuk([[0, 0.13, 0], [s * 0.03, 0.2, 0.01], [s * 0.06, 0.22, 0.02]], 0.005, '#4a3350', 8))];
const ayamBadan = (): Geo => [
  part(bola(30, 22), (v) => (v.x < -0.4 && v.y > -0.1 ? '#8c3f22' : '#d9773a'), { p: [0, 0.34, 0], s: [0.27, 0.21, 0.19] }), part(bola(20, 14), '#b85a2a', { p: [-0.02, 0.36, 0.16], r: [0, 0, -0.15], s: [0.17, 0.11, 0.05] }), part(bola(20, 14), '#b85a2a', { p: [-0.02, 0.36, -0.16], r: [0, 0, -0.15], s: [0.17, 0.11, 0.05] }),
  ...[-0.05, 0, 0.05].flatMap((z, i) => lekuk([[-0.2, 0.42, z], [-0.34, 0.66 - i * 0.03, z * 1.6], [-0.48, 0.62 - i * 0.06, z * 2.2], [-0.5, 0.48 - i * 0.03, z * 2.4]], 0.036, i % 2 ? '#2f6b52' : '#33434f', 16)),
  ...[-0.07, 0.07].flatMap((z) => [...batang([0.02, 0.18, z], [0.03, 0.02, z], 0.014, '#f2b53a'), ...[-0.4, 0, 0.4].flatMap((a) => batang([0.03, 0.015, z], [0.03 + Math.cos(a) * 0.09, 0.012, z + Math.sin(a) * 0.09], 0.01, '#f2b53a'))]),
];
const ayamKepala = (): Geo => [
  part(putar([[0.13, -0.16], [0.1, 0], [0.075, 0.12], [0.085, 0.2], [0.06, 0.27], [0, 0.285]], 22), '#e88b45', { r: [0, 0, -0.16] }), ...[0, 1, 2].map((i) => part(bola(12, 8), '#e2342f', { p: [0.005 + i * 0.045, 0.3 - Math.abs(i - 1) * 0.02, 0], s: [0.032, 0.05, 0.018] })),
  part(new THREE.ConeGeometry(0.035, 0.1, 12), '#f7c33f', { p: [0.16, 0.19, 0], r: [0, 0, -Math.PI / 2] }), part(bola(10, 8), '#e2342f', { p: [0.11, 0.11, 0], s: [0.022, 0.045, 0.02] }), ...[-1, 1].map((s) => part(bola(10, 8), '#1f1712', { p: [0.095, 0.22, s * 0.062], s: 0.014 })),
];
const hantuBadan = (): Geo => [
  part(bola(32, 24), (v) => (v.z > 0.45 && v.y < 0.55 ? (Math.sin(v.x * 16) * Math.sin(v.y * 15) > 0.35 ? '#b98a57' : '#ecd9b4') : '#8a5f38'), { p: [0, 0.23, 0], s: [0.2, 0.25, 0.18] }), ...[-1, 1].map((s) => part(bola(20, 14), '#6e4827', { p: [s * 0.175, 0.22, -0.01], r: [0, 0, s * 0.16], s: [0.055, 0.19, 0.12] })),
  ...[-0.07, 0.07].flatMap((x) => [-0.02, 0.02].map((d) => part(bola(10, 8), '#f2b53a', { p: [x + d, 0.0, 0.1], s: [0.016, 0.022, 0.035] }))),
];
const hantuKepala = (): Geo => [
  part(bola(30, 22), '#8a5f38', { s: [0.2, 0.165, 0.165] }), ...[-1, 1].flatMap((s) => [part(new THREE.ConeGeometry(0.05, 0.12, 12), '#6e4827', { p: [s * 0.125, 0.155, 0], r: [0, 0, -s * 0.35] }), part(bola(22, 16), '#f3e4c4', { p: [s * 0.078, 0.01, 0.105], r: [0, s * 0.3, 0], s: [0.09, 0.09, 0.06] })]),
  part(new THREE.ConeGeometry(0.028, 0.075, 10), '#f2a03b', { p: [0, -0.035, 0.18], r: [Math.PI * 0.85, 0, 0] }),
];
const hantuMata = (): Geo => [-1, 1].flatMap((s) => [part(bola(18, 12), '#ffc93d', { p: [s * 0.08, 0.012, 0.15], s: [0.054, 0.054, 0.028] }), part(bola(14, 10), '#1f1712', { p: [s * 0.078, 0.012, 0.171], s: [0.03, 0.032, 0.016] }), part(bola(8, 6), '#ffffff', { p: [s * 0.078 + 0.012, 0.026, 0.185], s: 0.008 })]);

/* ------------------------------------------------- shaders */
const V_DATAR = 'varying vec3 q; void main(){ q = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const bahanLangit = () => new THREE.ShaderMaterial({
  uniforms: { bawah: { value: new THREE.Color() }, atas: { value: new THREE.Color() }, sumber: { value: new THREE.Vector2() }, pijar: { value: new THREE.Color() } },
  side: THREE.DoubleSide,
  toneMapped: false,
  vertexShader: V_DATAR,
  fragmentShader: `uniform vec3 bawah; uniform vec3 atas; uniform vec2 sumber; uniform vec3 pijar; varying vec3 q;
    void main(){ vec3 c = mix(bawah, atas, smoothstep(0.0, ${(LANGIT_R * 0.92).toFixed(2)}, q.y)); float d = distance(q.xy, sumber); c += pijar * (exp(-d * d * 0.32) * 0.55 + exp(-d * 0.55) * 0.18); gl_FragColor = vec4(c, 1.0); }`,
});
/** The moon is lit from one side; the rest of the disc is almost lost in the sky. */
const bahanBulan = () => new THREE.ShaderMaterial({
  uniforms: { fase: { value: 1 }, terang: { value: 1 } },
  transparent: true,
  depthWrite: false,
  toneMapped: false,
  vertexShader: V_DATAR,
  fragmentShader: `uniform float fase; uniform float terang; varying vec3 q;
    float kawah(vec2 p, vec2 c, float r){ return smoothstep(r, r * 0.72, distance(p, c)); }
    void main(){
      float r = length(q.xy); if (r > 1.0) discard;
      vec3 n = vec3(q.xy, sqrt(1.0 - r * r));
      float a = (1.0 - fase) * 3.14159;
      float l = smoothstep(-0.05, 0.13, dot(n, vec3(sin(a), 0.0, cos(a))));
      float k = kawah(q.xy, vec2(-0.32, 0.3), 0.2) + kawah(q.xy, vec2(0.3, -0.16), 0.26) + kawah(q.xy, vec2(-0.2, -0.45), 0.15) + kawah(q.xy, vec2(0.42, 0.42), 0.13) + kawah(q.xy, vec2(0.02, 0.62), 0.1);
      vec3 c = mix(vec3(1.0, 0.965, 0.82), vec3(0.86, 0.79, 0.6), k * 0.75) * (0.86 + 0.2 * n.z) * terang;
      float tepi = smoothstep(1.0, 0.97, r);
      gl_FragColor = vec4(mix(vec3(0.24, 0.3, 0.52), c, l), tepi * mix(0.32, 1.0, l)); }`,
});
export const FASE: Record<Bentuk, number> = { sabit: 0.24, setengah: 0.5, purnama: 1 };
const bahanPendar = (warna: string) => new THREE.ShaderMaterial({ uniforms: { warna: { value: new THREE.Color(warna) }, o: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, vertexShader: V_DATAR, fragmentShader: 'uniform vec3 warna; uniform float o; varying vec3 q; void main(){ float d = length(q.xy); float a = pow(max(0.0, 1.0 - d), 2.4); gl_FragColor = vec4(warna * a * o, 1.0); }' });
const PIRING = new THREE.CircleGeometry(1, 40);
const lengkung = (r: number) => { const g = new THREE.CircleGeometry(r, 96, 0, Math.PI); return g; };

/* ------------------------------------------------- stars, fireflies */
const BINTANG: Array<[number, number, number]> = [[-3.75, 1.6, 0.17], [-2.85, 3.05, 0.2], [-1.35, 3.0, 0.15], [-0.75, 4.55, 0.19], [0.9, 3.25, 0.15], [2.05, 4.2, 0.2], [2.8, 2.55, 0.16], [4.1, 1.75, 0.19], [-4.45, 2.35, 0.13], [3.55, 3.35, 0.14], [0.35, 4.85, 0.13]];
const BINTIK = Array.from({ length: 90 }, (_, i) => { const a = 0.06 + ((i * 0.618034) % 1) * (Math.PI - 0.12); const r = LANGIT_R * (0.4 + 0.56 * Math.sqrt((i * 0.754877) % 1)); return [Math.cos(a) * r, Math.sin(a) * r, 0.03]; });
export const PUSAT_BINTANG: V3 = [2.05, 4.2, 0.12];
const KUNANG = Array.from({ length: 12 }, (_, i) => ({ x: [-3.3, -2.6, -1.8, -0.6, 0.1, 1.5, 2.1, 2.7, 3.1, -3.0, 0.8, 2.4][i], y: 0.75 + ((i * 0.618) % 1) * 1.0, z: 0.9 + ((i * 0.37) % 1) * 1.2, f: i * 1.7 }));
const KUPU = [{ x: -1.5, z: 1.7, f: 0 }, { x: 1.9, z: 1.65, f: 2.1 }, { x: 2.65, z: 1.35, f: 4.4 }];
/** For tags and highlights, in the frame of the stage. */
export const TEMPAT = { kupu: [1.95, 1.35, 1.65] as V3, ayam: [-2.5, 0.95, 1.55] as V3, hantu: [-1.2, 2.45, 0.1] as V3, kunang: [2.1, 1.45, 1.6] as V3, lampu: [3.75, 2.35, 0.75] as V3 };
const AYAM: V3 = [-2.55, 0.33, 1.55];

const halus = THREE.MathUtils.smoothstep;
export interface PanggungProps {
  jam: JamRef;
  bentuk?: Bentuk;
  /** 0…1: which things grow a little and pulse, to invite a finger */
  ajak?: Partial<Record<LangitId | 'kupu' | 'ayam' | 'hantu' | 'kunang' | 'lampu', boolean>>;
  /** time of the last tap on a thing in the sky (performance.now) */
  ketuk?: React.RefObject<Partial<Record<string, number>>>;
  onTekan?: (id: LangitId, e: ThreeEvent<PointerEvent>) => void;
  /** without animals and flowers */
  sederhana?: boolean;
  tanpaLampu?: boolean;
  children?: React.ReactNode;
}
export const Panggung: React.FC<PanggungProps> = ({ jam, bentuk = 'sabit', ajak = {}, ketuk, onTekan, sederhana, tanpaLampu, children }) => {
  const b = useMemo(() => {
    const kusam = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, envMapIntensity: 0.7 });
    const licin = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.35 });
    const awan = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    const bintik = new THREE.BufferGeometry();
    bintik.setAttribute('position', new THREE.Float32BufferAttribute(BINTIK.flat(), 3));
    return {
      kusam, licin, awan, bintik, langit: bahanLangit(), bulan: bahanBulan(),
      surya: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), kaca: new THREE.MeshBasicMaterial({ toneMapped: false }), lampu: new THREE.MeshBasicMaterial({ toneMapped: false }), bintang: new THREE.MeshBasicMaterial({ color: '#fff1b0', toneMapped: false }),
      mata: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), titik: new THREE.PointsMaterial({ color: '#fff7d6', size: 0.075, transparent: true, toneMapped: false, depthWrite: false }),
      pSurya: bahanPendar('#ffca55'), pBulan: bahanPendar('#a9b8ff'), pLampu: bahanPendar('#ffb84a'), pKunang: bahanPendar('#d8ff5a'),
    };
  }, []);
  const r = useRef<Record<string, THREE.Object3D | null>>({});
  const set = (n: string) => (o: THREE.Object3D | null) => void (r.current[n] = o);
  const cahaya = useRef<THREE.PointLight>(null);
  const waktu = useRef(0);
  const fase = useRef(FASE[bentuk]);
  useFrame((_, dt) => {
    const o = r.current;
    const t = (waktu.current += Math.min(dt, 0.05));
    const j = (((jam.current ?? 12) % 24) + 24) % 24;
    const [g, s] = [gelap(j), senja(j)];
    ambil(j, 1, b.langit.uniforms.bawah.value);
    ambil(j, 2, b.langit.uniforms.atas.value);
    warnaCahaya(j, C);
    b.kusam.color.copy(C);
    b.licin.color.copy(C);
    b.kusam.envMapIntensity = b.licin.envMapIntensity = 0.7 - 0.35 * g;
    const kini = performance.now();
    /** a tap makes it jump once; an invitation makes it breathe */
    const denyut = (id: string, aktif?: boolean) => {
      const u = (kini - (ketuk?.current?.[id] ?? -9e9)) / 1000;
      return 1 + (u < 1.2 ? Math.sin(u * 13) * 0.22 * Math.exp(-u * 3.2) : 0) + (aktif ? 0.07 + 0.05 * Math.sin(t * 3.4) : 0);
    };
    /* sun and moon on their arc */
    const naik = (n: string, a: number, k: number) => {
      const [x, y] = diBusur(a);
      const e = halus(y, -0.75, 0.25);
      o[n]!.position.set(x, y, 0.3);
      o[n]!.visible = e > 0.01 && a > -0.6 && a < Math.PI + 0.6;
      o[n]!.scale.setScalar(Math.max(0.001, e * k));
      return [x, y] as const;
    };
    const p = naik('matahari', sudutMatahari(j), denyut('matahari', ajak.matahari) * (1 + 0.1 * s));
    const q = naik('bulan', sudutBulan(j), denyut('bulan', ajak.bulan));
    o.sinar!.rotation.z = t * 0.12;
    b.surya.color.set('#ffffff').lerp(B.set('#ff9a55'), s * 0.55).multiplyScalar(1.12);
    b.pSurya.uniforms.o.value = 0.55 * (1 - g);
    b.pBulan.uniforms.o.value = 0.6 * g * (0.5 + 0.5 * fase.current);
    b.langit.uniforms.sumber.value.set(...(g > 0.6 ? q : p));
    b.langit.uniforms.pijar.value.set(g > 0.6 ? '#8fa0ff' : s > 0.3 ? '#ffb45c' : '#fff0c0').multiplyScalar(g > 0.6 ? 0.16 * g : 0.22 + 0.45 * s);
    fase.current += (FASE[bentuk] - fase.current) * (1 - Math.exp(-dt * 6));
    b.bulan.uniforms.fase.value = fase.current;
    /* clouds drift; at night they are only shadows */
    b.awan.color.set('#ffffff').lerp(B.set('#ffd0a4'), s * 0.8).lerp(B.set('#33458a'), g);
    ([['awan0', -2.0, 2.05, 1.12], ['awan1', 1.95, 1.75, 1.3], ['awan2', 0.35, 2.85, 0.86]] as const).forEach(([n, x, y, k], i) => {
      o[n]!.position.set(x + 0.32 * Math.sin(t * 0.13 + i * 2), y + 0.04 * Math.sin(t * 0.7 + i), 0.55);
      o[n]!.scale.setScalar(k * (g > 0.6 ? 0.9 : denyut('awan', ajak.awan)));
    });
    /* stars */
    const bin = halus(g, 0.45, 0.95);
    b.titik.opacity = bin * 0.9;
    o.bintik!.visible = o.bintang!.visible = bin > 0.01;
    o.bintang!.children.forEach((c, i) => {
      const kelip = 0.86 + 0.2 * Math.sin(t * (1.7 + (i % 4) * 0.5) + i * 2.1);
      c.scale.setScalar(Math.max(0.001, BINTANG[i][2] * bin * kelip * halus(Math.hypot(BINTANG[i][0] - q[0], BINTANG[i][1] - q[1]), 0.75, 1.15) * (1 + (denyut('bintang', ajak.bintang) - 1) * 1.8)));
      c.rotation.z = 0.14 * Math.sin(t * 0.8 + i);
    });
    b.bintang.color.set('#fff0ae').multiplyScalar(1.08);
    /* lamps */
    const nyala = halus(g, 0.35, 0.8);
    b.kaca.color.set('#a9d8ee').lerp(B.set('#ffc64f'), nyala).multiplyScalar(0.92 + 0.4 * nyala);
    b.lampu.color.set('#f1efe4').lerp(B.set('#ffdb7d'), nyala).multiplyScalar(0.9 + 0.55 * nyala);
    b.pLampu.uniforms.o.value = nyala * (0.5 + (ajak.lampu ? 0.2 * Math.sin(t * 3.4) : 0));
    if (cahaya.current) cahaya.current.intensity = nyala * 9;
    if (sederhana) return;
    /* day animals */
    const siang = 1 - halus(g, 0.25, 0.6);
    KUPU.forEach((k, i) => {
      const u = o[`kupu${i}`]!;
      const w = t * 0.55 + k.f;
      u.visible = siang > 0.01;
      u.position.set(k.x + 0.42 * Math.sin(w) + 0.12 * Math.sin(w * 2.7), 1.12 + 0.24 * Math.sin(w * 1.7) + 0.04 * Math.sin(t * 9 + i), k.z + 0.26 * Math.cos(w * 1.3));
      u.rotation.set(-0.55, 0, -0.5 * Math.cos(w));
      u.scale.setScalar(Math.max(0.001, siang * 1.25 * denyut('kupu', ajak.kupu)));
      const f = 0.25 + 1.0 * Math.abs(Math.sin(t * 8.5 + i * 2));
      u.children[1].rotation.y = -f;
      u.children[2].rotation.y = Math.PI + f;
    });
    // pecks three times, then looks around
    const c = (t * 0.42) % 1;
    const patuk = c < 0.5 ? Math.max(0, Math.sin(c * 2 * Math.PI * 3)) ** 0.7 : 0;
    o.ayam!.visible = siang > 0.01;
    o.ayam!.scale.setScalar(Math.max(0.001, siang * 1.45 * denyut('ayam', ajak.ayam)));
    o.ayamKepala!.rotation.set(0, c > 0.55 ? 0.5 * Math.sin((c - 0.55) * 14) : 0, -1.75 * patuk);
    /* night animals */
    const malam = halus(g, 0.45, 0.85);
    o.hantu!.visible = malam > 0.01;
    o.hantu!.scale.setScalar(Math.max(0.001, malam * 1.55 * denyut('hantu', ajak.hantu)));
    const h = (t * 0.16) % 1;
    o.hantuKepala!.rotation.y = 0.95 * (halus(h, 0.1, 0.18) - halus(h, 0.38, 0.46) - halus(h, 0.6, 0.68) + halus(h, 0.88, 0.96));
    const kd = t % 3.7;
    o.hantuMata!.scale.y = kd < 0.2 ? Math.max(0.08, Math.abs(kd - 0.1) / 0.1) : 1;
    KUNANG.forEach((k, i) => {
      const u = o[`kunang${i}`]!;
      const w = t * 0.4 + k.f;
      const pijar = malam * (0.25 + 0.75 * Math.max(0, Math.sin(t * 1.6 + k.f * 2)) ** 1.5) * (ajak.kunang ? 1.5 : 1);
      u.visible = pijar > 0.02;
      u.position.set(k.x + 0.35 * Math.sin(w) + 0.1 * Math.sin(w * 3.1), k.y + 0.2 * Math.sin(w * 1.6), k.z + 0.2 * Math.cos(w * 1.2));
      u.scale.setScalar(Math.max(0.001, 0.17 * (0.5 + pijar * 0.5) * denyut('kunang')));
    });
  });
  const tekan = (id: LangitId) => (onTekan ? { onPointerDown: (e: ThreeEvent<PointerEvent>) => onTekan(id, e), onPointerOver: () => (document.body.style.cursor = 'pointer'), onPointerOut: () => (document.body.style.cursor = '') } : {});
  const M = (n: string, f: () => Geo, m: THREE.Material, p: Partial<React.JSX.IntrinsicElements['mesh']> = {}, bayang = true) => <mesh geometry={G(n, f)} material={m} castShadow={bayang} receiveShadow={bayang} {...(p as object)} />;
  return (
    <group>
      {/* the sky board and its paper frame */}
      <group position={[0, BUSUR.y, BUSUR.z]}>
        <mesh geometry={useMemo(() => lengkung(LANGIT_R), [])} material={b.langit} />
        <mesh geometry={G('l-rangka', () => [part(new THREE.TorusGeometry(LANGIT_R, 0.1, 14, 110, Math.PI), '#ffffff'), part(kotak(LANGIT_R * 2 + 0.2, 0.2, 0.2, 0.06), '#ffffff'), part(new THREE.RingGeometry(0, LANGIT_R, 96, 1, 0, Math.PI), '#e9e6de', { p: [0, 0, -0.03], r: [0, Math.PI, 0] })])} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.9} envMapIntensity={0.6} /></mesh>
        <mesh geometry={useMemo(() => { const v: number[] = []; for (let i = 0; i < 46; i++) { const a = ((i + 0.2) / 46) * Math.PI; const w = (0.55 / 46) * Math.PI; const k = (x: number, d: number) => [-Math.cos(x) * (BUSUR.r + d), Math.sin(x) * (BUSUR.r + d), 0.02]; const [p0, p1, p2, p3] = [k(a, -0.02), k(a, 0.02), k(a + w, 0.02), k(a + w, -0.02)]; v.push(...p0, ...p2, ...p1, ...p0, ...p3, ...p2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return g; }, [])}><meshBasicMaterial color="#ffffff" transparent opacity={0.6} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} /></mesh>
        <points ref={set('bintik')} geometry={b.bintik} material={b.titik} />
        <group ref={set('bintang')}>{BINTANG.map(([x, y], i) => <mesh key={i} geometry={G('l-bintang', () => [papan(bintang(5, 1, 0.5), 0.34, 0.12, '#ffffff', {}, true)])} material={b.bintang} position={[x, y, 0.12]} />)}</group>
        {onTekan && BINTANG.map(([x, y], i) => <mesh key={i} position={[x, y, 0.1]} {...tekan('bintang')} userData={{ malam: true }}><circleGeometry args={[0.5, 16]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} /></mesh>)}
        <group ref={set('matahari')} {...tekan('matahari')}>
          <mesh geometry={PIRING} material={b.pSurya} scale={1.7} position={[0, 0, -0.12]} />
          <group ref={set('sinar')}>{M('l-sinar', sinarMatahari, b.surya, {}, false)}</group>
          {M('l-matahari', matahari, b.surya, {}, false)}
        </group>
        <group ref={set('bulan')} {...tekan('bulan')}>
          <mesh geometry={PIRING} material={b.pBulan} scale={1.9} position={[0, 0, -0.12]} />
          <mesh geometry={PIRING} material={b.bulan} scale={0.66} renderOrder={1} />
        </group>
        {[0, 1, 2].map((i) => <group key={i} ref={set(`awan${i}`)} {...tekan('awan')}>{M('l-awan', awan, b.awan, {}, false)}</group>)}
      </group>
      {M('p-pulau', pulau, b.kusam)}
      <group position={[0.95, 0.32, -0.55]}>
        {M('p-rumah', rumah, b.licin)}
        <mesh material={b.kaca} position={[-0.72, 0.98, 0.786]}><planeGeometry args={[0.72, 0.6]} /></mesh>
        <group position={[-0.72, 0.98, 0.8]}>{M('p-kisi', kisi, b.licin, {}, false)}</group>
      </group>
      <group position={[-2.05, 0.3, -0.35]} scale={0.94}>{M('p-pohon', pohon, b.kusam)}</group>
      <group position={[3.75, 0.32, 0.75]}>
        {M('p-lampu', tiangLampu, b.licin)}
        <mesh material={b.lampu} position={[0, 1.96, 0]}><sphereGeometry args={[0.15, 24, 16]} /></mesh>
        <mesh geometry={PIRING} material={b.pLampu} scale={1.15} position={[0, 1.96, 0.25]} />
      </group>
      {!tanpaLampu && <pointLight ref={cahaya} position={[2.9, 1.7, 1.15]} color="#ffb84f" distance={4.2} decay={1.5} intensity={0} />}
      {!sederhana && (
        <>
          {M('p-bunga', bunga, b.kusam)}
          {KUPU.map((_, i) => <group key={i} ref={set(`kupu${i}`)}>{M('h-kupu', badanKupu, b.kusam)}{[0, 1].map((k) => <group key={k}>{M('h-sayap', sayap, b.kusam)}</group>)}</group>)}
          <group ref={set('ayam')} position={AYAM} rotation={[0, -0.5, 0]}>{M('h-ayam', ayamBadan, b.kusam)}<group ref={set('ayamKepala')} position={[0.2, 0.44, 0]}>{M('h-ayam-kepala', ayamKepala, b.kusam)}</group></group>
          <group ref={set('hantu')} position={[-1.2, 1.75, 0.05]}>{M('h-hantu', hantuBadan, b.kusam)}<group ref={set('hantuKepala')} position={[0, 0.56, 0.01]}>{M('h-hantu-kepala', hantuKepala, b.kusam)}<group ref={set('hantuMata')}>{M('h-hantu-mata', hantuMata, b.mata, {}, false)}</group></group></group>
          {KUNANG.map((_, i) => <group key={i} ref={set(`kunang${i}`)}><mesh geometry={PIRING} material={b.pKunang} scale={1.5} /><mesh scale={0.26}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color="#eaff8a" toneMapped={false} /></mesh></group>)}
        </>
      )}
      {children}
    </group>
  );
};
