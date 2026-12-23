import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Diam } from './alat';
import { G, bola, cincin, kotak, part, putar, silinder, type V3 } from './model';
import { iris, prisma, type Bagian } from '../../math/iris';
import { BENDA, potong, type BendaId, type Garis, type JenisId, type Kaki, type Sisi } from '../../math/pecahan';

/* Toy food (PRD §2): matte and bright. The four wholes are lists of parts that the knife really cuts,
   so every slice shows its sponge, jam or crumb. All of them look the same from the left and the right
   and from the front and the back, so equal parts also look equal. */

export const MATTE = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.62, clearcoat: 0.18, clearcoatRoughness: 0.5, envMapIntensity: 0.75 });
const lahir = (o: Partial<THREE.MeshPhysicalMaterialParameters>) => {
  const m = MATTE.clone();
  m.setValues(o);
  return m;
};
/** Dyed in one clear colour: light and dark parts stay visible, but red and pink do not turn muddy. */
function celup(warna: string, k: number, o: Partial<THREE.MeshPhysicalMaterialParameters>) {
  const m = lahir(o);
  const c = new THREE.Color(warna);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.celup = { value: c };
    sh.fragmentShader = `uniform vec3 celup;\n${sh.fragmentShader}`.replace('#include <color_fragment>', `#include <color_fragment>\n  { float l = dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(celup * (0.35 + l), vec3(1.0), l * l * 0.35), ${k.toFixed(2)}); }`);
  };
  m.customProgramCacheKey = () => `celup${k}`;
  return m;
}
export type Rupa = 'padat' | 'hantu' | 'tembus' | 'hijau' | 'kuning';
/** Looks of a slice: solid, faint (only its place), see-through on top of another, and lit green or soft yellow. */
export const RUPA: Record<Rupa, THREE.Material> = {
  padat: MATTE,
  hantu: lahir({ transparent: true, opacity: 0.2, depthWrite: false }),
  tembus: celup('#4a9bf0', 0.78, { transparent: true, opacity: 0.7, emissive: new THREE.Color('#2f7fd6'), emissiveIntensity: 0.12 }),
  hijau: celup('#3fd079', 0.93, { transparent: true, opacity: 0.92, emissive: new THREE.Color('#25b35a'), emissiveIntensity: 0.2 }),
  kuning: celup('#ffc72e', 0.72, {}),
};

const TAU = Math.PI * 2;
const melingkar = (n: number, r: number, a0: number, f: (p: V3, a: number, i: number) => Bagian[]) => Array.from({ length: n }, (_, i) => f([r * Math.cos(a0 + (i / n) * TAU), 0, r * Math.sin(a0 + (i / n) * TAU)], a0 + (i / n) * TAU, i)).flat();
const beri = (k: Kaki, e: number): Kaki => ('R' in k ? { R: k.R - e } : { w: k.w - 2 * e, d: k.d - 2 * e, r: Math.max(0.02, k.r - e) });

const stroberi = (p: V3, y: number, s = 1): Bagian[] => [
  { g: part(putar([[0, 0], [0.24, 0.015], [0.29, 0.1], [0.24, 0.27], [0.12, 0.42], [0, 0.47]], 26), (v) => (Math.abs(Math.sin(v.y * 26 + Math.atan2(v.z, v.x) * 0.01)) > 0.93 && Math.sin(Math.atan2(v.z, v.x) * 9 + Math.round(v.y * 8) * 2) > 0.72 ? '#ffd98a' : '#e23c3f'), { p: [p[0], y, p[2]], s, flat: true }), isi: '#ff9d92' },
];
const krim = (p: V3, y: number, r = 0.36): Bagian[] => [{ g: part(putar([[0, 0], [r, 0], [r * 1.08, 0.05], [r * 0.9, 0.12], [r * 0.5, 0.17], [0, 0.18]], 28), '#fffaf0', { p: [p[0], y, p[2]] }), isi: '#fffaf0' }];

const tart = (): Bagian[] => {
  const k = BENDA.tart.kaki;
  const leleh = (u: number) => 0.8 + 0.13 * Math.cos(u * TAU * 16) + 0.05 * Math.cos(u * TAU * 8);
  const bolu = (y0: number, y1: number): Bagian => ({ g: prisma(beri(k, 0.13), [[0, y0], [0, y1]], '#f4cd7c'), isi: '#f4cd7c', dalam: true, lapis: 2 });
  return [
    { g: prisma(k, [[0.07, 0, '#ffe9c9'], [0, 0.07, '#fff1da'], [0, 1.02, '#fff1da'], [0.06, 1.14, '#fff1da'], [0.16, 1.18, '#fff1da']], '#fff1da'), isi: '#fff6e6' },
    { g: prisma(k, [[-0.01, leleh, '#f58fa6'], [-0.045, (u) => leleh(u) + 0.06, '#f58fa6'], [-0.045, 1.08, '#f58fa6'], [0.0, 1.2, '#f79db1'], [0.12, 1.255, '#f79db1'], [0.22, 1.26]], '#f9a9ba'), isi: '#f58fa6' },
    { g: prisma(beri(k, 0.06), [[0, 0.05], [0, 1.17]], '#fff6e6'), isi: '#fff6e6', dalam: true, lapis: 1 },
    bolu(0.07, 0.36),
    bolu(0.47, 0.74),
    bolu(0.85, 1.1),
    { g: prisma(beri(k, 0.13), [[0, 0.385], [0, 0.445]], '#e2465c'), isi: '#e2465c', dalam: true, lapis: 2 },
    { g: prisma(beri(k, 0.13), [[0, 0.765], [0, 0.825]], '#e2465c'), isi: '#e2465c', dalam: true, lapis: 2 },
    ...melingkar(8, 1.72, TAU / 16, (p) => [...krim(p, 1.25), ...stroberi(p, 1.36, 0.92)]),
    ...krim([0, 0, 0], 1.25, 0.56),
    { g: part(bola(30, 22), '#d8303a', { p: [0, 1.6, 0], s: 0.26 }), isi: '#ff8a80' },
    ...melingkar(16, 0.98, TAU / 32, (p, a) => [{ g: part(new THREE.CapsuleGeometry(0.035, 0.11, 4, 8), ['#ffffff', '#ffd45e'][Math.round(a * 4) % 2], { p: [p[0], 1.275, p[2]], r: [Math.PI / 2, 0, a * 3] }), isi: '#ffffff' }]),
  ];
};
const pizza = (): Bagian[] => {
  const k = BENDA.pizza.kaki;
  const g = (u: number) => 0.02 * Math.cos(u * TAU * 24);
  return [
    { g: prisma(k, [[0.14, 0, '#c98a45'], [0, 0.1, '#d3954c'], [0, 0.25, '#e0a75e'], [0.08, 0.38, '#e9b56d'], [0.2, 0.42, '#ecbd78'], [0.33, 0.36, '#e4ab62'], [0.4, 0.26, '#d9502f']], '#d9502f'), isi: '#f8e2b4' },
    { g: prisma(k, [[0.4, 0.2, '#d9502f'], [0.4, 0.285, '#d9502f']], '#d9502f'), isi: '#d9502f', lapis: 1 },
    { g: prisma(k, [[(u) => 0.5 + g(u), 0.24, '#ffc94d'], [(u) => 0.5 + g(u), 0.31, '#ffd25e'], [(u) => 0.56 + g(u), 0.33, '#ffd86f']], '#ffdb78'), isi: '#ffe08a', lapis: 2 },
    ...melingkar(8, 1.48, TAU / 16, (p) => [
      { g: part(putar([[0, 0], [0.33, 0], [0.35, 0.03], [0.33, 0.065], [0.27, 0.055], [0, 0.05]], 30), (v) => (Math.hypot(v.x - 0.1, v.z) < 0.05 || Math.hypot(v.x + 0.1, v.z - 0.12) < 0.05 || Math.hypot(v.x + 0.08, v.z + 0.13) < 0.045 ? '#e9836b' : '#c93f35'), { p: [p[0], 0.325, p[2]] }), isi: '#d8564a' } as Bagian,
    ]),
    ...melingkar(8, 0.72, TAU / 16, (p, a, i) =>
      i % 2
        ? [{ g: part(bola(16, 10), '#3f9a4d', { p: [p[0], 0.35, p[2]], s: [0.21, 0.03, 0.12], r: [0, -a, 0] }), isi: '#5db56a' }]
        : [{ g: part(silinder(0.13, 0.13, 0.07, 24), (v) => (Math.hypot(v.x, v.z) < 0.055 ? '#ffd86f' : '#3a3540'), { p: [p[0], 0.355, p[2]], flat: true }), isi: '#3a3540' }],
    ),
    ...melingkar(8, 1.0, 0, (p, a) => [{ g: part(bola(14, 8), '#3f9a4d', { p: [p[0] * 1.9, 0.345, p[2] * 1.9], s: [0.12, 0.024, 0.06], r: [0, -a + 0.7, 0] }), isi: '#5db56a' }]),
  ];
};
const roti = (): Bagian[] => {
  const k = BENDA.roti.kaki;
  const pori: Bagian[] = [[0.75, 1.5], [1.35, 0.95], [1.7, 1.65], [0.95, 0.75], [1.62, 0.4], [0.45, 1.05], [1.2, 1.35], [0.3, 1.7]].flatMap(([x, z], i) =>
    [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => ({ g: part(bola(10, 6), '#f0d6a4', { p: [a * x, 0.826, b * z], s: [0.05 + (i % 3) * 0.012, 0.006, 0.042] }), isi: '#f0d6a4' })),
  );
  return [
    { g: prisma(k, [[0.09, 0, '#b87635'], [0, 0.09, '#c47f3a'], [0, 0.66, '#cf8b43'], [0.05, 0.76, '#d79850'], [0.14, 0.8, '#dfa55e']], '#dfa55e'), isi: '#c98642' },
    { g: prisma(k, [[0.2, 0.6, '#fbe7c0'], [0.2, 0.805, '#fbe7c0'], [0.25, 0.83, '#fdeecd']], '#fdeecd'), isi: '#fdeecd', lapis: 1 },
    { g: prisma(beri(k, 0.12), [[0, 0.1], [0, 0.81]], '#fdeecd'), isi: '#fdeecd', dalam: true, lapis: 1 },
    ...pori,
    { g: prisma({ w: 1.15, d: 1.15, r: 0.12 }, [[0, 0.82, '#ffd23f'], [0, 0.95, '#ffd84f'], [0.05, 1.0, '#ffe06a']], '#ffe06a'), isi: '#ffe789' },
  ];
};
const cokelat = (): Bagian[] => {
  const petak: Kaki = { w: 1.13, d: 1.24, r: 0.07 };
  const pindah = (g: THREE.BufferGeometry, x: number, z: number) => g.translate(x, 0, z);
  return [
    { g: prisma(BENDA.cokelat.kaki, [[0.05, 0, '#6b3a20'], [0, 0.05, '#75411f'], [0, 0.27, '#7d4725'], [0.04, 0.31, '#7d4725']], '#74401f'), isi: '#94582f' },
    ...[-1.5, -0.5, 0.5, 1.5].flatMap((c) => [-0.5, 0.5].flatMap((r): Bagian[] => [
      { g: pindah(prisma(petak, [[0, 0.3, '#804826'], [0.015, 0.4, '#8a4f2b'], [0.11, 0.53, '#9a5b33'], [0.14, 0.545, '#8f5330']], '#8f5330'), c * 1.246, r * 1.37), isi: '#94582f' },
      { g: pindah(prisma({ w: 0.62, d: 0.72, r: 0.1 }, [[0, 0.54, '#a06238'], [0.03, 0.57, '#a5663b']], '#a5663b'), c * 1.246, r * 1.37), isi: '#94582f' },
    ])),
  ];
};
const EMPAT = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
/** Flat layers on top of each other; each one shows its own colour on the outside and where it is cut. */
const tumpukan = (k: Kaki, lapis: Array<[number, string]>, atas: string): Bagian[] => {
  let y = 0;
  return lapis.map(([h, w], i) => {
    const [a, b] = [y, (y += h)];
    const akhir = i === lapis.length - 1;
    return { g: prisma(k, akhir ? [[0, a, w], [0, b - 0.05, w], [0.05, b, w]] : [[i ? 0 : 0.03, a, w], [0, a + 0.03, w], [0, b, w]], akhir ? atas : w), isi: w };
  });
};
const semangka = (): Bagian[] => {
  const k = BENDA.semangka.kaki;
  return [
    { g: prisma(k, [[0.06, 0, '#2f8f46'], [0, 0.07, '#37a052'], [0, 0.63, '#37a052'], [0.06, 0.7, '#5cb96b']], '#d9f0c4'), isi: '#37a052' },
    ...melingkar(16, 2.44, TAU / 32, (p, a) => [{ g: part(kotak(0.05, 0.56, 0.3, 0.02), '#1f6d35', { p: [p[0], 0.35, p[2]], r: [0, -a, 0] }), isi: '#1f6d35' }]),
    { g: prisma(beri(k, 0.13), [[0, 0.01, '#eef8dc'], [0, 0.71, '#eef8dc']], '#eef8dc'), isi: '#eef8dc', lapis: 1 },
    { g: prisma(beri(k, 0.3), [[0, 0.02, '#f0515a'], [0, 0.715, '#f0515a'], [0.04, 0.725, '#f4636a']], '#f4636a'), isi: '#f0515a', lapis: 2 },
    ...[[16, 1.62, TAU / 32], [8, 0.95, TAU / 16]].flatMap(([n, r, a0]) => melingkar(n, r, a0, (p, a) => [{ g: part(bola(12, 8), '#3a2320', { p: [p[0], 0.73, p[2]], s: [0.12, 0.03, 0.065], r: [0, -a, 0] }), isi: '#3a2320' }])),
  ];
};
const jeruk = (): Bagian[] => {
  const k = BENDA.jeruk.kaki;
  const s = new THREE.Shape();
  const [r, h] = [1.92, TAU / 16 - 0.045];
  s.moveTo(0.2, 0);
  s.lineTo(r * Math.cos(h) - 0.12, r * Math.sin(h) - 0.05);
  s.quadraticCurveTo(r * 1.02, r * Math.sin(h) * 0.8, r * 1.02, 0);
  s.quadraticCurveTo(r * 1.02, -r * Math.sin(h) * 0.8, r * Math.cos(h) - 0.12, -r * Math.sin(h) + 0.05);
  s.closePath();
  return [
    { g: prisma(k, [[0.1, 0, '#f08a1d'], [0, 0.1, '#f7941d'], [0, 0.5, '#f7941d'], [0.09, 0.59, '#fba63a']], '#fff3d9'), isi: '#f7941d' },
    { g: prisma(beri(k, 0.13), [[0, 0.02, '#fff3d9'], [0, 0.595, '#fff3d9']], '#fff3d9'), isi: '#fff3d9', lapis: 1 },
    ...Array.from({ length: 8 }, (_, i): Bagian => ({ g: part(new THREE.ExtrudeGeometry(s, { depth: 0.54, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.025, bevelSegments: 2, curveSegments: 10 }).rotateX(-Math.PI / 2), '#ffab38', { p: [0, 0.055, 0], r: [0, TAU / 16 + (i / 8) * TAU, 0] }), isi: '#ffab38', lapis: 2 })),
    ...[1.45, 1.05].flatMap((q, j) => melingkar(j ? 8 : 16, q, j ? TAU / 16 : TAU / 32, (p, a) => [{ g: part(bola(8, 6), '#ffd086', { p: [p[0], 0.62, p[2]], s: [0.17, 0.012, 0.03], r: [0, -a, 0] }), isi: '#ffd086' }])),
  ];
};
const wafel = (): Bagian[] => {
  const k = BENDA.wafel.kaki;
  const rusuk = [-1.8, -1.08, -0.36, 0.36, 1.08, 1.8];
  return [
    { g: prisma(k, [[0.1, 0, '#c98236'], [0, 0.1, '#d6913f'], [0, 0.3, '#d6913f'], [0.05, 0.36, '#cf8a3a']], '#c47c30'), isi: '#f6d793' },
    ...rusuk.flatMap((q): Bagian[] => [
      { g: part(kotak(0.24, 0.34, 4.08, 0.07), '#eab25c', { p: [q, 0.44, 0] }), isi: '#f6d793' },
      { g: part(kotak(4.08, 0.335, 0.24, 0.07), '#eab25c', { p: [0, 0.44, q] }), isi: '#f6d793' },
    ]),
    { g: prisma({ w: 1.5, d: 1.5, r: 0.5 }, [[0, 0.56, '#a8521c'], [0, 0.625, '#a8521c'], [0.06, 0.65, '#bb6124']], '#bb6124'), isi: '#a8521c', lapis: 1 },
    { g: prisma({ w: 0.86, d: 0.86, r: 0.1 }, [[0, 0.63, '#ffd84f'], [0, 0.78, '#ffd84f'], [0.05, 0.83, '#ffe373']], '#ffe373'), isi: '#ffe789', lapis: 2 },
  ];
};
const puding = (): Bagian[] => [
  ...tumpukan(BENDA.puding.kaki, [[0.36, '#e8505f'], [0.24, '#fff6ea'], [0.36, '#7cc968'], [0.24, '#fff6ea']], '#fffaf2'),
  ...EMPAT.flatMap(([a, b]) => [...krim([a * 1.15, 0, b * 1.15], 1.19, 0.34), ...stroberi([a * 1.15, 0, b * 1.15], 1.3, 0.85)]),
  ...krim([0, 0, 0], 1.19, 0.42),
  { g: part(bola(24, 18), '#d8303a', { p: [0, 1.52, 0], s: 0.22 }), isi: '#ff8a80' },
];
const keju = (): Bagian[] => {
  const lubang: Array<[number, number, number]> = [[1.35, 0.62, 0.27], [0.62, 1.35, 0.27], [0.72, 0.55, 0.15], [1.62, 1.55, 0.17], [1.1, 1.05, 0.11], [0.28, 0.95, 0.1], [0.95, 0.24, 0.1]];
  return [
    { g: prisma(BENDA.keju.kaki, [[0.06, 0, '#f3ae24'], [0, 0.06, '#f9bd35'], [0, 0.83, '#f9bd35'], [0.07, 0.9, '#ffcf55']], '#ffd261'), isi: '#ffd976' },
    ...lubang.flatMap(([x, z, r]) => EMPAT.map(([a, b]): Bagian => ({ g: part(silinder(r, r, 0.02, 30), '#e59d1f', { p: [a * x, 0.897, b * z] }), isi: '#e59d1f' }))),
    ...[-1.2, -0.35, 0.35, 1.2].flatMap((q, i) => [-1, 1].flatMap((s): Bagian[] => {
      const [r, y] = i % 3 ? [0.13, 0.62] : [0.19, 0.4];
      return [
        { g: part(silinder(r, r, 0.02, 24), '#e59d1f', { p: [q, y, s * 2.045], r: [Math.PI / 2, 0, 0] }), isi: '#e59d1f' },
        { g: part(silinder(r, r, 0.02, 24), '#e59d1f', { p: [s * 2.045, y, q], r: [0, 0, Math.PI / 2] }), isi: '#e59d1f' },
      ];
    })),
  ];
};
const lapis = (): Bagian[] => tumpukan(BENDA.lapis.kaki, ['#e8505f', '#fff4e6', '#f58fa6', '#fff4e6', '#7cc968', '#fff4e6', '#e8505f'].map((w) => [0.18, w] as [number, string]), '#ee6572');
const brownies = (): Bagian[] => {
  const almon = (x: number, z: number, r: number): Bagian => ({ g: part(bola(16, 10), '#f1d3a0', { p: [x, 0.87, z], s: [0.24, 0.045, 0.13], r: [0, r, 0] }), isi: '#fbe7c4' });
  return [
    { g: prisma(BENDA.brownies.kaki, [[0.07, 0, '#54301f'], [0, 0.07, '#5d3522'], [0, 0.6, '#5d3522'], [0.02, 0.64, '#4a2817']], '#4a2817'), isi: '#6f4129' },
    { g: prisma(BENDA.brownies.kaki, [[0.0, 0.62, '#3d2013'], [-0.015, 0.7, '#43230f'], [0.02, 0.81, '#4d2a18'], [0.09, 0.86, '#573120']], '#573120'), isi: '#3d2013', lapis: 1 },
    ...[0.62, 1.86].flatMap((x, i) => EMPAT.map(([a, b]) => almon(a * x, b * 0.75, a * b * (i ? -0.6 : 0.6)))),
    ...[0.62, 1.24, 1.86].flatMap((x) => EMPAT.map(([a, b]): Bagian => ({ g: part(bola(10, 8), '#fff0d8', { p: [a * x, 0.865, b * (x === 1.24 ? 0.4 : 1.2)], s: [0.06, 0.03, 0.06] }), isi: '#fff0d8' }))),
  ];
};
const tempe = (): Bagian[] => {
  const biji = (x: number, y: number, z: number, i: number, dalam: boolean): Bagian => ({ g: part(bola(12, 8), '#e3bd76', { p: [x, y, z], s: [0.17, 0.1, 0.12], r: [0, (i % 5) * 0.6, 0] }), isi: '#e3bd76', dalam, lapis: 1 });
  const out: Bagian[] = [{ g: prisma(BENDA.tempe.kaki, [[0.08, 0, '#efe6d2'], [0, 0.08, '#f6efdf'], [0, 0.78, '#f6efdf'], [0.08, 0.86, '#fbf6ea']], '#fbf6ea'), isi: '#f4ead3' }];
  // the same beans mirrored to all four corners, so every half and quarter gets its share
  const atas: Array<[number, number]> = [[0.3, 0.22], [0.78, 0.36], [1.3, 0.2], [1.78, 0.42], [2.2, 0.2], [0.26, 0.72], [0.8, 0.84], [1.28, 0.66], [1.76, 0.9], [2.18, 0.68], [0.5, 1.08], [1.06, 1.1], [2.1, 1.08]];
  atas.forEach(([x, z], i) => EMPAT.forEach(([a, b]) => out.push(biji(a * x, 0.79, b * z, i * a * b, false))));
  [[0.35, 0.3], [0.8, 0.55], [1.25, 0.28], [1.7, 0.56], [2.1, 0.32]].forEach(([x, y], i) => EMPAT.forEach(([a, b]) => out.push(biji(a * x, y, b * 1.235, i * a * b, false))));
  [[0.3, 0.32], [0.75, 0.55]].forEach(([z, y], i) => EMPAT.forEach(([a, b]) => out.push(biji(a * 2.4, y, b * z, i + 2, false))));
  // beans inside, on the lines where the knife may pass
  let i = 0;
  for (let x = -2.2; x <= 2.21; x += 0.4) for (const y of [0.24, 0.52]) for (let z = -1.1; z <= 1.11; z += 0.44) out.push(biji(x, y, z, i++, true));
  return out;
};
const RESEP: Record<BendaId, () => Bagian[]> = { tart, pizza, semangka, jeruk, roti, wafel, puding, keju, cokelat, lapis, brownies, tempe };
const adonan = new Map<BendaId, Bagian[]>();
const irisan = new Map<string, THREE.BufferGeometry>();
/** Geometry of one slice; the last sixty are kept. */
export function geoIris(b: BendaId, sisi: Sisi[]) {
  const k = b + sisi.map((s) => `${s.n[0].toFixed(5)},${s.n[1].toFixed(5)},${s.d.toFixed(4)}`).join('|');
  let g = irisan.get(k);
  if (!g) {
    if (!adonan.has(b)) adonan.set(b, RESEP[b]());
    g = iris(adonan.get(b)!, sisi);
    irisan.set(k, g);
    if (irisan.size > 60) {
      const tua = irisan.keys().next().value!;
      irisan.get(tua)!.dispose();
      irisan.delete(tua);
    }
  }
  return g;
}

/** One speck of every look, hidden inside the table top: the graphics card prepares them before they are needed. */
export const Hangat: React.FC = () => (
  <group position={[0, -0.2, 0]}>
    {(Object.keys(RUPA) as Rupa[]).map((r, i) => <mesh key={r} geometry={G('titik', () => [part(kotak(0.02, 0.02, 0.02, 0.004), '#ffffff')])} material={RUPA[r]} position={[i * 0.1, 0, 0]} castShadow receiveShadow />)}
  </group>
);
/** Cuts the next slices ahead of time, one by one, while the knife is still on its way. */
export function siapkan(b: BendaId, garis: Garis[]) {
  const jam = potong(b, garis).map((p, i) => window.setTimeout(() => geoIris(b, p.sisi), 40 + i * 50));
  return () => jam.forEach(clearTimeout);
}

/* --- things to share (about 1 wide, standing on y = 0) ------------------------ */
const donat = () => {
  const gula = Array.from({ length: 18 }, (_, i) => {
    const a = i * 2.399;
    const r = 0.3 + ((i * 7) % 5) * 0.03 - 0.06;
    const y = 0.245 + Math.sqrt(Math.max(0, 0.043 - (r - 0.3) ** 2));
    return part(new THREE.CapsuleGeometry(0.016, 0.06, 3, 6), ['#ffffff', '#ffd45e', '#5cc3e8', '#8fd46a'][i % 4], { p: [r * Math.cos(a), y, r * Math.sin(a)], r: [Math.PI / 2, 0, i * 1.7] });
  });
  return [
    part(new THREE.TorusGeometry(0.3, 0.19, 22, 44), '#e2a55c', { p: [0, 0.19, 0], r: [Math.PI / 2, 0, 0] }),
    part(new THREE.TorusGeometry(0.3, 0.202, 22, 64), (v) => (v.z < -0.055 - 0.028 * Math.cos(Math.atan2(v.y, v.x) * 9) ? '#f47fa0' : '#e2a55c'), { p: [0, 0.198, 0], r: [Math.PI / 2, 0, 0], flat: true }),
    ...gula,
  ];
};
const mangkuk = () => [
  part(new THREE.CylinderGeometry(0.4, 0.29, 0.42, 48, 1), (v) => (Math.floor((Math.atan2(v.z, v.x) / TAU + 1) * 24) % 2 ? '#5cb8dd' : '#eaf7fc'), { p: [0, 0.21, 0], flat: true }),
  part(putar([[0, 0], [0.42, 0], [0.47, 0.06], [0.44, 0.15], [0.36, 0.19], [0.385, 0.25], [0.33, 0.33], [0.24, 0.36], [0.25, 0.42], [0.16, 0.5], [0, 0.54]], 40), '#fff0d8', { p: [0, 0.4, 0] }),
  part(bola(22, 16), '#dd3b41', { p: [0, 0.99, 0], s: 0.105 }),
  ...Array.from({ length: 9 }, (_, i) => part(bola(8, 6), ['#f47fa0', '#ffd45e', '#8fd46a'][i % 3], { p: [0.4 * Math.cos(i * 0.7), 0.56, 0.4 * Math.sin(i * 0.7)], s: 0.033 })),
];
const balok = () => {
  const jeruk = (p: V3, r: V3) => [
    part(silinder(0.27, 0.27, 0.025, 36), '#f58a1f', { p, r }),
    part(silinder(0.235, 0.235, 0.035, 36), (v) => (Math.hypot(v.x, v.z) < 0.03 || Math.abs(Math.sin(Math.atan2(v.z, v.x) * 4)) < 0.16 ? '#fff3d6' : '#ffb04a'), { p, r, flat: true }),
  ];
  return [part(kotak(0.78, 0.78, 0.78, 0.1), '#ffd966', { p: [0, 0.39, 0] }), ...jeruk([0, 0.785, 0], [0, 0, 0]), ...jeruk([0, 0.39, 0.395], [Math.PI / 2, 0, 0]), ...jeruk([0.395, 0.39, 0], [0, 0, Math.PI / 2]), ...jeruk([-0.395, 0.39, 0], [0, 0, Math.PI / 2])];
};
/** Radius of a turned shape at height y. */
const jari = (pts: Array<[number, number]>, y: number) => {
  const i = Math.max(1, pts.findIndex((q) => q[1] >= y));
  const [[r0, y0], [r1, y1]] = [pts[i - 1], pts[i]];
  return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
};
const BENTUK_STROBERI: Array<[number, number]> = [[0, 0], [0.12, 0.04], [0.29, 0.25], [0.39, 0.5], [0.35, 0.66], [0.18, 0.74], [0, 0.75]];
const BENTUK_TELUR: Array<[number, number]> = [[0, 0], [0.17, 0.03], [0.32, 0.17], [0.37, 0.36], [0.32, 0.6], [0.19, 0.81], [0.07, 0.89], [0, 0.9]];
const apel = () => [
  part(putar([[0, 0.05], [0.14, 0.01], [0.3, 0.06], [0.43, 0.25], [0.47, 0.46], [0.41, 0.66], [0.27, 0.76], [0.12, 0.73], [0, 0.66]], 40), (v) => (v.y > 0.7 && Math.hypot(v.x, v.z) < 0.16 ? '#c9b04a' : '#e0393e')),
  part(silinder(0.022, 0.03, 0.26, 10), '#6b4423', { p: [0.02, 0.8, 0], r: [0, 0, -0.18] }),
  part(bola(16, 10), '#4fae52', { p: [0.19, 0.87, 0.02], s: [0.17, 0.025, 0.085], r: [0, 0.3, 0.35] }),
];
const stroberiUtuh = () => [
  part(putar(BENTUK_STROBERI, 36), '#e5383f'),
  ...Array.from({ length: 34 }, (_, i) => {
    const t = 0.14 + ((i * 0.7549) % 1) * 0.5;
    const r = jari(BENTUK_STROBERI, t) + 0.008;
    const a = i * 2.399;
    return part(bola(6, 5), '#ffd98a', { p: [Math.cos(a) * r, t, Math.sin(a) * r], s: [0.022, 0.034, 0.022] });
  }),
  ...Array.from({ length: 6 }, (_, i) => part(bola(12, 8), '#4fae52', { p: [0.17 * Math.cos(i * 1.047), 0.765, 0.17 * Math.sin(i * 1.047)], s: [0.18, 0.03, 0.075], r: [0, -i * 1.047, -0.16] })),
  part(silinder(0.02, 0.026, 0.14, 8), '#4fae52', { p: [0, 0.83, 0] }),
];
const permen = () => [
  part(bola(96, 64), (v) => (Math.floor((Math.atan2(v.z, v.y) / TAU + 1) * 10 + v.x * 1.6) % 2 ? '#ffffff' : '#ef5a9a'), { p: [0, 0.32, 0], s: [0.33, 0.31, 0.31], flat: true }),
  ...[-1, 1].flatMap((k) => [
    part(new THREE.ConeGeometry(0.24, 0.27, 9, 1), '#f9a3c8', { p: [k * 0.42, 0.32, 0], r: [0, 0, (k * Math.PI) / 2], s: [1, 1, 0.75] }),
    part(cincin(0.075, 0.03, 18), '#d63f80', { p: [k * 0.325, 0.32, 0], r: [0, Math.PI / 2, 0] }),
  ]),
];
const telur = () => [
  part(putar(BENTUK_TELUR, 40), '#eec39a'),
  ...Array.from({ length: 22 }, (_, i) => {
const [a, t] = [i * 2.399, 0.16 + ((i * 0.7549) % 1) * 0.6];
    const r = jari(BENTUK_TELUR, t) + 0.002;
    return part(bola(8, 6), '#d3986a', { p: [Math.cos(a) * r, t, Math.sin(a) * r], s: [0.008, 0.02, 0.02], r: [0, -a, 0] });
  }),
];
const kelereng = () => [
  part(bola(120, 80), (v) => {
    const a = Math.atan2(v.z, v.x) + v.y * 2.2;
    const k = ((a / TAU) * 3 + 6) % 1;
    return k < 0.22 ? '#ffffff' : k < 0.4 ? '#ffd23f' : '#2f8fd8';
  }, { p: [0, 0.4, 0], s: 0.4, r: [0.5, 0, 0.4], flat: true }),
];
const BUAT: Record<JenisId, () => THREE.BufferGeometry[]> = { donat, mangkuk, balok, apel, stroberi: stroberiUtuh, permen, telur, kelereng };
export const Kudapan: React.FC<{ j: JenisId }> = ({ j }) => <Diam n={`kudapan-${j}`} b={BUAT[j]} m={MATTE} />;

/* --- kitchen things ------------------------------------------------------------ */
const [KAYU, KAYU2, KAYU3] = ['#efc48a', '#dfa966', '#c98f4e'];
/** Chopping board; its top is at y = ALAS_Y. */
export const ALAS_Y = 0.24;
const talenan = (w: number, d: number) => () => [
  prismaPart({ w, d, r: 0.7 }, [[0.08, 0, KAYU2], [0, 0.07, KAYU2], [0, 0.17, KAYU2], [0.07, 0.24, KAYU]], KAYU),
  prismaPart({ w: w - 0.5, d: d - 0.5, r: 0.5 }, [[0, 0.2, KAYU3], [0, 0.243, KAYU3]], KAYU3),
  prismaPart({ w: w - 0.6, d: d - 0.6, r: 0.46 }, [[0, 0.2, KAYU], [0, 0.246, KAYU]], '#f3cd98'),
];
const prismaPart = (...a: Parameters<typeof prisma>) => {
  const g = prisma(...a);
  g.deleteAttribute('uv');
  return g;
};
export const Talenan: React.FC<{ w?: number; d?: number }> = ({ w = 6, d = 5.6 }) => <Diam n={`talenan-${w}-${d}`} b={talenan(w, d)} m={MATTE} />;
/** White plate with a coloured ring; things lie at y = PIRING_Y. */
export const PIRING_Y = 0.13;
const piring = (R: number, warna: string) => () => [
  part(putar([[0, 0.03], [R * 0.55, 0.03], [R * 0.6, 0], [R * 0.66, 0.03], [R * 0.86, 0.16], [R * 0.985, 0.25], [R, 0.275], [R * 0.975, 0.285], [R * 0.86, 0.225], [R * 0.76, 0.15], [R * 0.68, 0.125], [0, 0.125]], 72), '#fdfcf8'),
  part(new THREE.TorusGeometry(R * 0.915, 0.035, 10, 80), warna, { p: [0, 0.252, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.45] }),
];
const PORSELEN = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.12, envMapIntensity: 0.7 });
export const Piring: React.FC<{ R: number; warna?: string }> = ({ R, warna = '#5f8fc9' }) => <Diam n={`piring-${R}-${warna}`} b={piring(R, warna)} m={PORSELEN} />;

const LOGAM2 = new THREE.MeshPhysicalMaterial({ color: '#dfe5ea', roughness: 0.22, metalness: 0.85, envMapIntensity: 1.15 });
/** Knife: blade in the plane x = 0 with its edge at y = 0, the handle towards +z. */
export const ModelPisau: React.FC = () => {
  const mata = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-2.7, 0.02);
    s.lineTo(-3.1, 0.3);
    s.quadraticCurveTo(-3.15, 0.75, -2.5, 0.86);
    s.lineTo(2.75, 0.86);
    s.lineTo(2.75, 0);
    s.lineTo(-2.6, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.02, bevelSegments: 2, curveSegments: 16 });
    g.translate(0, 0, -0.01);
    g.rotateY(-Math.PI / 2);
    return g;
  }, []);
  return (
    <group>
      <mesh geometry={mata} material={LOGAM2} castShadow />
      <Diam n="gagang" b={gagang} m={MATTE} />
    </group>
  );
};
const gagang = () => [
  part(kotak(0.2, 0.62, 0.22, 0.06), '#c3ccd4', { p: [0, 0.56, 2.82] }),
  part(kotak(0.32, 0.5, 1.75, 0.15), '#2f74c8', { p: [0, 0.58, 3.75] }),
  part(kotak(0.33, 0.42, 0.2, 0.09), '#26599c', { p: [0, 0.58, 4.58] }),
  ...[3.3, 3.75, 4.2].flatMap((z) => [part(silinder(0.065, 0.065, 0.34, 18), '#ffd45e', { p: [0, 0.6, z], r: [0, 0, Math.PI / 2] })]),
];
/** Wooden tray with `kol` × `bar` round hollows. */
export const [SAJI_Y, SAJI_DX] = [0.3, 1.32];
const nampan = (kol: number, bar: number) => () => [
  prismaPart({ w: kol * SAJI_DX + 0.5, d: bar * SAJI_DX + 0.45, r: 0.34 }, [[0.08, 0, KAYU2], [0, 0.08, KAYU2], [0, 0.23, KAYU2], [0.06, 0.29, KAYU]], KAYU),
  ...Array.from({ length: kol * bar }, (_, i) => part(silinder(0.52, 0.52, 0.03, 36), KAYU3, { p: [((i % kol) - (kol - 1) / 2) * SAJI_DX, 0.28, (Math.floor(i / kol) - (bar - 1) / 2) * SAJI_DX] })),
];
export const NampanSaji: React.FC<{ kol: number; bar: number }> = ({ kol, bar }) => <Diam n={`saji-${kol}-${bar}`} b={nampan(kol, bar)} m={MATTE} />;
