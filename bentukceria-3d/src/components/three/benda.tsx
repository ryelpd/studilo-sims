import React from 'react';
import * as THREE from 'three';
import { BENDA, type BendaId, type Pt } from '../../math/bentuk';
import { Diam } from './alat';
import { bola, cincin, gradasi, kotak, lekuk, papan, part, pindah, pipa, putar, silinder, type Geo, type V3 } from './model';

/* Twelve everyday things, seen from the front (+z), about 2 units high. Their edge is exactly the outline of the maths. */

const garis = (b: BendaId) => BENDA[b].garis as Pt[];
/** Shape pulled in by `d` on every side, corners kept. */
function ciut(p: Pt[], d: number): Pt[] {
  const s = Math.sign(p.reduce((a, q, i) => { const w = p[(i + 1) % p.length]; return a + q[0] * w[1] - w[0] * q[1]; }, 0));
  return p.map((q, i) => {
    const [a, b] = [p[(i + p.length - 1) % p.length], p[(i + 1) % p.length]];
    const n = (u: Pt, v: Pt): Pt => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]); return [(-s * (v[1] - u[1])) / l, (s * (v[0] - u[0])) / l]; };
    const [m, k] = [n(a, q), n(q, b)];
    const t = 1 + m[0] * k[0] + m[1] * k[1];
    return [q[0] + ((m[0] + k[0]) * d) / t, q[1] + ((m[1] + k[1]) * d) / t];
  });
}
const lempeng = (p: Pt[], tebal: number, w: string, z = 0, r = 0.03) => papan(ciut(p, r), tebal, r, w, { p: [0, 0, z] }, true);
/** Frame: a shape with a hole. */
function rangka(luar: Pt[], dalam: Pt[], tebal: number, w: string, z = 0) {
  const r = 0.03;
  const sh = new THREE.Shape(ciut(luar, r).map(([x, y]) => new THREE.Vector2(x, y)));
  sh.holes.push(new THREE.Path(ciut(dalam, -r).map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ExtrudeGeometry(sh, { depth: tebal - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 3 });
  g.translate(0, 0, -(tebal - 2 * r) / 2);
  return part(g, w, { p: [0, 0, z] });
}
const disk = (R: number, tebal: number, w: string, z = 0) => part(silinder(R, R, tebal, 64), w, { p: [0, 0, z], r: [Math.PI / 2, 0, 0] });
const kapur = (pts: Array<[number, number]>, z: number, r = 0.022, w = '#f7f5ea', seg = 18) => lekuk(pts.map(([x, y]): V3 => [x, y, z]), r, w, seg);
const kali = (n: number, f: (i: number, a: number) => Geo): Geo => Array.from({ length: n }, (_, i) => f(i, (i / n) * Math.PI * 2)).flat();

const semangka = (): Geo => {
  const [a, b, c] = garis('semangka');
  const lebar = (y: number, s: number): Pt => { const t = (y - a[1]) / (c[1] - a[1]); return s < 0 ? [a[0] + (c[0] - a[0]) * t, y] : [b[0] + (c[0] - b[0]) * t, y]; };
  const lapis = (y0: number, y1: number, w: string, d = 0.36) => lempeng([lebar(y0, -1), lebar(y0, 1), lebar(y1, 1), lebar(y1, -1)], d, w, 0, 0.012);
  return [
    lapis(a[1], a[1] + 0.13, '#2f7d3b'), lapis(a[1] + 0.12, a[1] + 0.2, '#8cc66a', 0.355), lapis(a[1] + 0.19, a[1] + 0.29, '#f3f6dc', 0.35),
    lempeng([lebar(a[1] + 0.28, -1), lebar(a[1] + 0.28, 1), c], 0.36, '#e8433f', 0, 0.012),
    ...([[-0.42, -0.28], [0, -0.3], [0.42, -0.28], [-0.22, 0.06], [0.22, 0.06], [0, 0.42]] as Pt[]).map(([x, y]) => part(bola(12, 10), '#2b1c18', { p: [x, y, 0.17], s: [0.045, 0.075, 0.03], r: [0, 0, -x * 0.5] })),
    ...[-0.8, -0.4, 0, 0.4, 0.8].map((x) => part(kotak(0.07, 0.09, 0.02, 0.008), '#1d5a2a', { p: [x, a[1] + 0.066, 0.18] })),
  ];
};
const pizza = (): Geo => {
  const p = garis('pizza');
  return [
    lempeng(p, 0.18, '#e3a14c', -0.03), lempeng(ciut(p, 0.07), 0.12, '#f9cf5e', 0.05),
    ...pipa([[-0.8, 0.74, 0.06], [-0.4, 0.75, 0.09], [0, 0.74, 0.09], [0.4, 0.75, 0.09], [0.8, 0.74, 0.06]], () => 0.11, (t) => gradasi('#c97b30', '#e6a551', 0.5 + 0.5 * Math.sin(t * 19))),
    ...([[-0.36, 0.4, 0.17], [0.34, 0.36, 0.18], [0.0, 0.02, 0.17], [0.02, -0.45, 0.13]] as V3[]).flatMap(([x, y, r]) => [disk(r, 0.05, '#c73b2c', 0.13).translate(x, y, 0), disk(r * 0.84, 0.052, '#dd5443', 0.136).translate(x, y, 0)]),
    ...([[0.0, 0.5, 0.4], [-0.24, 0.1, -0.6], [0.24, -0.1, 1.2]] as V3[]).map(([x, y, a]) => part(bola(14, 8), '#3f8a3c', { p: [x, y, 0.13], s: [0.1, 0.05, 0.025], r: [0, 0, a] })),
    ...kali(7, (i) => [part(bola(10, 8), '#fff0ad', { p: [Math.sin(i * 2.3) * 0.36 * (1 - i * 0.08), 0.52 - i * 0.17, 0.112], s: [0.05, 0.035, 0.014] })]),
  ];
};
const penggaris = (): Geo => {
  const p = garis('penggaris');
  const dalam: Pt[] = [[-0.55, -0.55], [0.0, -0.55], [-0.55, 0.0]];
  return [
    rangka(p, dalam, 0.12, '#58b7d6'),
    ...Array.from({ length: 16 }, (_, i) => { const t = -0.8 + i * 0.1; const l = i % 5 ? 0.08 : 0.15; return [part(kotak(0.016, l, 0.012, 0.004), '#123a55', { p: [t, p[0][1] + 0.05 + l / 2, 0.062] }), part(kotak(l, 0.016, 0.012, 0.004), '#123a55', { p: [p[0][0] + 0.05 + l / 2, t, 0.062] })]; }).flat(),
    rangka(ciut(dalam, -0.03), dalam, 0.13, '#8fd6ea'),
  ];
};
const rambu = (): Geo => {
  const p = garis('rambu');
  return [
    lempeng(p, 0.12, '#d63a31'), lempeng(ciut(p, 0.055), 0.05, '#ffffff', 0.055, 0.012), lempeng(ciut(p, 0.085), 0.05, '#d63a31', 0.062, 0.012), lempeng(ciut(p, 0.27), 0.05, '#fdfdfb', 0.07, 0.012),
    part(kotak(0.14, 1.5, 0.08, 0.03), '#8f979e', { p: [0, 0, -0.1] }), ...[0.5, -0.2].map((y) => part(silinder(0.045, 0.045, 0.03, 16), '#9aa1a8', { p: [0, y, 0.1], r: [Math.PI / 2, 0, 0] })),
  ];
};
const buku = (): Geo => {
  const p = garis('buku');
  return [
    lempeng(p, 0.05, '#2f68b4', 0.09), lempeng(p, 0.05, '#2f68b4', -0.09), part(kotak(1.44, 1.92, 0.15, 0.02), '#f6f1e2', { p: [0.01, 0, 0] }), part(kotak(0.17, 1.99, 0.235, 0.04), '#f0b93a', { p: [-0.675, 0, 0] }),
    part(kotak(0.94, 0.56, 0.02, 0.008), '#ffffff', { p: [0.1, 0.42, 0.12] }), ...[0.54, 0.42, 0.3].map((y, i) => part(kotak(i ? 0.7 : 0.5, 0.025, 0.012, 0.004), i ? '#9fb4d4' : '#26477d', { p: [0.1, y, 0.134] })),
    part(silinder(0.24, 0.24, 0.02, 5), '#f7d768', { p: [0.1, -0.42, 0.12], r: [Math.PI / 2, 0, 0] }), part(silinder(0.12, 0.12, 0.03, 28), '#ffffff', { p: [0.1, -0.42, 0.125], r: [Math.PI / 2, 0, 0] }),
  ];
};
const jendela = (): Geo => {
  const p = garis('jendela');
  const kaca = (x: number, y: number) => part(kotak(0.66, 0.66, 0.03, 0.01), (v) => gradasi('#dff2fb', '#86c5ea', v.y / 0.66 + 0.5), { p: [x, y, -0.03] });
  return [
    rangka(p, ciut(p, 0.17), 0.26, '#f7f4ec'), rangka(ciut(p, 0.05), ciut(p, 0.12), 0.28, '#e4decf'), ...[-0.38, 0.38].flatMap((x) => [-0.38, 0.38].map((y) => kaca(x, y))),
    part(kotak(0.1, 1.56, 0.16, 0.03), '#f7f4ec'), part(kotak(1.56, 0.1, 0.16, 0.03), '#f7f4ec'),
    ...pindah([part(bola(14, 10), '#ffffff', { p: [-0.1, 0, 0], s: [0.13, 0.09, 0.015] }), part(bola(14, 10), '#ffffff', { p: [0.06, 0.03, 0], s: [0.15, 0.12, 0.015] }), part(bola(14, 10), '#ffffff', { p: [0.2, -0.01, 0], s: [0.1, 0.07, 0.015] })], { p: [0.34, 0.42, -0.01] }),
    ...[-0.12, 0.12].map((x) => part(kotak(0.05, 0.16, 0.06, 0.02), '#d9a441', { p: [x, 0, 0.1] })),
  ];
};
const papanTulis = (): Geo => {
  const p = garis('papan');
  return [
    rangka(p, ciut(p, 0.11), 0.16, '#b87c3f'), lempeng(ciut(p, 0.1), 0.08, '#2f6b4f', -0.02),
    ...kapur([[-0.82, 0.18], [-0.68, 0.36], [-0.68, -0.2]], 0.03), ...kapur([[-0.4, 0.2], [-0.24, 0.36], [-0.08, 0.2], [-0.4, -0.2], [-0.06, -0.2]], 0.03), ...kapur([[0.22, 0.32], [0.46, 0.32], [0.33, 0.1], [0.5, -0.04], [0.36, -0.22], [0.2, -0.14]], 0.03),
    ...kapur([[0.72, -0.08], [0.72, 0.2], [0.94, 0.2], [0.94, -0.08], [0.7, -0.08]], 0.03, 0.014),
    part(kotak(0.2, 0.05, 0.05, 0.02), '#ffffff', { p: [0.2, -0.62, 0.1] }), part(kotak(0.24, 0.08, 0.09, 0.02), '#4f7fc4', { p: [0.62, -0.61, 0.11] }),
  ];
};
const bingkai = (): Geo => {
  const p = garis('bingkai');
  return [
    rangka(p, ciut(p, 0.2), 0.2, '#c4743c'), rangka(ciut(p, 0.06), ciut(p, 0.16), 0.23, '#e2a35c'), lempeng(ciut(p, 0.18), 0.06, '#fbf8ef', -0.03),
    part(kotak(0.94, 1.3, 0.03, 0.01), (v) => (v.y > -0.2 ? gradasi('#d4eefa', '#7fc0e8', v.y + 0.3) : '#7fbf62'), { p: [0, 0, 0.005] }), part(kotak(0.94, 0.46, 0.034, 0.01), '#79bb5c', { p: [0, -0.42, 0.006] }),
    part(silinder(0.13, 0.13, 0.03, 28), '#ffcf3f', { p: [0.26, 0.42, 0.02], r: [Math.PI / 2, 0, 0] }), part(bola(24, 12), '#4f9a48', { p: [-0.2, -0.22, 0.01], s: [0.42, 0.24, 0.025] }),
    part(kotak(0.05, 0.3, 0.03, 0.01), '#8b5a2c', { p: [0.22, -0.18, 0.03] }), part(bola(16, 12), '#3c8a43', { p: [0.22, 0.06, 0.03], s: [0.18, 0.2, 0.03] }),
  ];
};
const jam = (): Geo => [
  disk(1, 0.2, '#d8443a'), part(cincin(0.93, 0.07, 72), '#e5574c', { p: [0, 0, 0.09] }), disk(0.88, 0.05, '#fffdf6', 0.09),
  ...kali(12, (i, a) => [part(kotak(i % 3 ? 0.035 : 0.06, i % 3 ? 0.1 : 0.18, 0.02, 0.008), '#26477d', { p: [Math.sin(a) * (i % 3 ? 0.77 : 0.73), Math.cos(a) * (i % 3 ? 0.77 : 0.73), 0.125], r: [0, 0, -a] })]),
  part(kotak(0.08, 0.5, 0.03, 0.012), '#2b2b30', { p: [Math.sin(-1.05) * 0.2, Math.cos(-1.05) * 0.2, 0.14], r: [0, 0, 1.05] }), part(kotak(0.055, 0.72, 0.03, 0.012), '#2b2b30', { p: [Math.sin(1.05) * 0.3, Math.cos(1.05) * 0.3, 0.16], r: [0, 0, -1.05] }),
  disk(0.075, 0.05, '#d8443a', 0.17),
];
const roda = (): Geo => [
  part(cincin(0.905, 0.095, 84), '#2c2d31'), part(cincin(0.9, 0.06, 84), '#3b3c42', { p: [0, 0, 0.05] }), part(cincin(0.775, 0.04, 72), '#d5dade'),
  ...kali(18, (i, a) => [part(silinder(0.011, 0.011, 0.72, 6), '#c3c9ce', { p: [Math.sin(a) * 0.41, Math.cos(a) * 0.41, i % 2 ? 0.03 : -0.03], r: [i % 2 ? 0.07 : -0.07, 0, -a] })]),
  part(silinder(0.1, 0.1, 0.24, 28), '#8f979e', { r: [Math.PI / 2, 0, 0] }), part(silinder(0.05, 0.05, 0.32, 20), '#e0b13c', { r: [Math.PI / 2, 0, 0] }),
  part(kotak(0.05, 0.12, 0.05, 0.02), '#e07a2f', { p: [0.45, 0.45, 0.02], r: [0, 0, -0.78] }),
];
const koin = (): Geo => {
  const w = '#e9b63d';
  return [
    disk(0.92, 0.14, '#c98f22'), part(cincin(0.86, 0.06, 72), '#f3cc62', { p: [0, 0, 0.06] }), disk(0.8, 0.02, w, 0.07), part(cincin(0.68, 0.014, 64), '#c98f22', { p: [0, 0, 0.082] }),
    ...kali(56, (_, a) => [part(kotak(0.03, 0.02, 0.13, 0.006), '#b47d18', { p: [Math.cos(a) * 0.918, Math.sin(a) * 0.918, 0], r: [0, 0, a + Math.PI / 2] })]),
    // the number 100
    ...kapur([[-0.42, 0.16], [-0.32, 0.28], [-0.32, -0.26]], 0.085, 0.045, '#fbe08a'),
    ...[-0.03, 0.34].map((x) => part(cincin(0.2, 0.045, 40), '#fbe08a', { p: [x, 0, 0.085], s: [0.74, 1.3, 1] })),
  ];
};
const piring = (): Geo => [
  part(putar([[0, 0], [0.5, 0.0], [0.6, 0.03], [0.68, 0.09], [0.85, 0.13], [0.985, 0.17], [1, 0.19], [0.98, 0.205], [0.85, 0.17], [0.66, 0.125], [0.57, 0.06], [0.48, 0.045], [0, 0.045]], 84), (v) => { const r = Math.hypot(v.x, v.z); return r > 0.76 && r < 0.81 && v.y > 0.12 ? '#3f7fd0' : r > 0.9 && r < 0.93 ? '#8fb6e6' : '#fdfdfb'; }, { r: [Math.PI / 2, 0, 0], p: [0, 0, -0.08] }),
  part(cincin(0.78, 0.018, 72), '#3f7fd0', { p: [0, 0, 0.075] }), part(cincin(0.9, 0.012, 72), '#7fa9de', { p: [0, 0, 0.105] }),
  ...kali(8, (_, a) => [part(bola(12, 8), '#e0574b', { p: [Math.cos(a) * 0.845, Math.sin(a) * 0.845, 0.085], s: [0.026, 0.026, 0.014] })]),
];
const MODEL: Record<BendaId, () => Geo> = { semangka, pizza, penggaris, rambu, buku, jendela, papan: papanTulis, bingkai, jam, roda, koin, piring };
/** Middle at the origin, front towards +z. */
export const Barang: React.FC<{ id: BendaId }> = ({ id }) => <Diam n={`bd-${id}`} b={MODEL[id]} />;

/* ------------------------------------------------- tools */
/** One half of the scissors; the pivot lies at the origin and the point towards +x. */
const bilah = (s: 1 | -1) => (): Geo => [
  papan([[-0.12, -0.1 * s], [1.55, 0.0], [1.5, 0.05 * s], [0.6, 0.15 * s], [-0.12, 0.12 * s]].map(([x, y]): [number, number] => [x, y]), 0.05, 0.012, '#d3dae0', { p: [0, 0, s * 0.028] }, true),
  ...pipa([[-0.08, 0, s * 0.03], [-0.35, -0.1 * s, s * 0.03], [-0.62, -0.26 * s, s * 0.02]], () => 0.075, () => '#d8443a', 14, 12),
  part(cincin(0.27, 0.075, 40), '#d8443a', { p: [-0.93, -0.36 * s, 0], s: [1.15, 0.86, 1], r: [0, 0, 0.35 * s] }),
  ...(s > 0 ? [part(silinder(0.075, 0.075, 0.16, 24), '#f1c24a', { r: [Math.PI / 2, 0, 0] }), part(kotak(0.09, 0.018, 0.02, 0.004), '#8a6a1c', { p: [0, 0, 0.08] })] : []),
];
/** Scissors that open by `buka` (radians per blade), tip along +x. */
export const Gunting: React.FC<{ a: React.Ref<THREE.Group>; b: React.Ref<THREE.Group> }> = ({ a, b }) => <><group ref={a} rotation={[0, 0, 0.3]}><Diam n="gt-a" b={bilah(1)} /></group><group ref={b} rotation={[0, 0, -0.3]}><Diam n="gt-b" b={bilah(-1)} /></group></>;
