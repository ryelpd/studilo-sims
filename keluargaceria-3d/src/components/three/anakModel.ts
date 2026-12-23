import * as THREE from 'three';
import { bola, gradasi, lekuk, part, pipa, type V3 } from './model';

/* ============================================================================
 * Shapes of the child. Bodies are lofted: smooth skins over oval rings, so that
 * clothes, limbs and shoes flow instead of being stacked balls and boxes. The
 * face lies on the head's own surface.
 * ========================================================================== */

export const KULIT_M = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.62, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ff9d73'), envMapIntensity: 0.8 });
export const KAIN_M = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.88, sheen: 0.25, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffd9cf'), envMapIntensity: 0.7 });
export const RAMBUT_M = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, envMapIntensity: 0.75 });

const KULIT = '#d79f73';
const KULIT2 = '#c98d62';
const BAJU = '#dc443a';
const KREM = '#fbf3e2';
const CELANA = '#2f4f86';
const [R0, R1] = ['#231711', '#523a2b'];
const mulus = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Oval ring: height, half width, half depth (same as the width when left out), forward offset. */
type Ring = [y: number, rx: number, rz?: number, cz?: number];
/** Skin over rings, in the order in which they come; `n` > 2 makes the ovals squarer. */
function loft(rings: Ring[], { seg = 36, baris = 48, n = 2.15 } = {}) {
  // the child is seen from the table, not from nearby: lighter skins do
  seg = Math.round(seg * 0.62);
  baris = Math.round(baris * 0.55);
  const k = rings.map(([y, rx, rz = rx, cz = 0]) => [y, rx, rz, cz]);
  const pos: number[] = [];
  const idx: number[] = [];
  const cr = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
  for (let i = 0; i <= baris; i++) {
    const f = (i / baris) * (k.length - 1);
    const j = Math.min(k.length - 2, Math.floor(f));
    const [a, b, c, d] = [k[Math.max(0, j - 1)], k[j], k[j + 1], k[Math.min(k.length - 1, j + 2)]];
    const [y, rx, rz, cz] = [0, 1, 2, 3].map((q) => cr(a[q], b[q], c[q], d[q], f - j));
    for (let s = 0; s < seg; s++) {
      const w = (s / seg) * Math.PI * 2;
      const [co, si] = [Math.cos(w), Math.sin(w)];
      pos.push(Math.max(0, rx) * Math.sign(co) * Math.abs(co) ** (2 / n), y, cz + Math.max(0, rz) * Math.sign(si) * Math.abs(si) ** (2 / n));
      if (i < baris) {
        const [p, q] = [i * seg + s, i * seg + ((s + 1) % seg)];
        idx.push(p, p + seg, q, q, p + seg, q + seg);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ------------------------------------------------- head */
const [HX, HY, HZ] = [0.385, 0.41, 0.375];
/** Fuller at the cheeks, narrower towards the chin. */
const lebar = (ny: number) => 1 + 0.045 * Math.exp(-(((ny + 0.28) / 0.26) ** 2)) - 0.2 * Math.max(0, -ny - 0.35) ** 1.4;
/** Point on the face at (x, y), `e` above the skin. */
export const muka = (x: number, y: number, e = 0): V3 => [x, y, HZ * Math.sqrt(Math.max(0, 1 - (x / (HX * lebar(y / HY))) ** 2 - (y / HY) ** 2)) + e];
/** Something painted on the face: (u, v) in 0…1 → place on the face. */
function tempel(f: (u: number, v: number) => [number, number], e: number, nu = 28, nv = 10) {
  const g = new THREE.PlaneGeometry(1, 1, nu, nv);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...muka(...f(p.getX(i) + 0.5, 0.5 - p.getY(i)), e));
  g.computeVertexNormals();
  return g;
}
const bola2 = (w: number, h: number, ubah: (d: THREE.Vector3) => void) => {
  const g = new THREE.SphereGeometry(1, w, h);
  const p = g.attributes.position;
  const d = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    ubah(d.fromBufferAttribute(p, i));
    p.setXYZ(i, d.x, d.y, d.z);
  }
  g.computeVertexNormals();
  // one normal along the seam
  const n = g.attributes.normal;
  for (let r = 0; r <= h; r++) {
    const [a, b] = [r * (w + 1), r * (w + 1) + w];
    d.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, d.x, d.y, d.z);
    n.setXYZ(b, d.x, d.y, d.z);
  }
  return g;
};
export const kepala = () => [
  part(bola2(40, 30, (d) => d.set(d.x * HX * lebar(d.y), d.y * HY, d.z * HZ)), KULIT),
  part(bola(20, 14), KULIT, { p: muka(0, -0.052, 0.008), s: [0.036, 0.031, 0.036] }),
  // ears with a hollow
  ...[-1, 1].flatMap((s) => [
    part(bola(22, 16), KULIT, { p: [s * 0.385, -0.03, -0.025], r: [0, s * 0.35, s * 0.12], s: [0.034, 0.082, 0.058] }),
    part(bola(16, 12), KULIT2, { p: [s * 0.409, -0.028, -0.006], r: [0, s * 0.35, s * 0.12], s: [0.018, 0.05, 0.032] }),
  ]),
  // blush that fades into the skin
  ...[-1, 1].map((s) => part(tempel((u, v) => [s * 0.225 + 0.068 * v * Math.cos(u * Math.PI * 2) * s, -0.115 + 0.046 * v * Math.sin(u * Math.PI * 2)], 0.0025, 26, 6), (p) => gradasi('#e58a6c', KULIT, Math.hypot((p.x - s * 0.225) / 0.068, (p.y + 0.115) / 0.046)))),
];
/** Lower edge of the hair around the head: forehead, temple, over the ear, neck. */
const TEPI: Array<[number, number]> = [[0, 0.5], [0.75, 0.42], [1.12, 0.12], [1.3, -0.14], [1.5, -0.1], [1.72, 0.12], [2.05, -0.3], [2.6, -0.5], [Math.PI, -0.54]];
const tepi = (a: number) => {
  const i = Math.max(1, TEPI.findIndex((t) => t[0] >= a));
  const [p, q] = [TEPI[i - 1], TEPI[i]];
  return p[1] + (q[1] - p[1]) * mulus(p[0], q[0], a);
};
const UBUN = new THREE.Vector3(-0.22, 0.9, -0.38).normalize();
const [U1, U2] = [new THREE.Vector3(1, 0, 0).cross(UBUN).normalize(), new THREE.Vector3()];
U2.crossVectors(UBUN, U1);
/** Strands turn out of the crown: −1 (between) … 1 (on a strand). */
const helai = (d: THREE.Vector3) => {
  const l = d.length() || 1;
  const jauh = Math.acos(Math.min(1, Math.max(-1, d.dot(UBUN) / l)));
  const phi = Math.atan2(d.dot(U2), d.dot(U1)) + jauh * 0.55;
  return mulus(0.05, 0.4, jauh) * (0.6 * Math.sin(phi * 17) + 0.4 * Math.sin(phi * 41 + 1.3));
};
const D = new THREE.Vector3();
const warnaRambut = (h: number) => gradasi(R0, R1, 0.42 + 0.4 * h);
/** Lock of hair that lies on the head and ends in a point. */
const ikal = (pts: V3[], r: number, terang = 0) => pipa(pts, (t) => r * (0.35 + 0.65 * Math.sin(Math.min(1, t * 1.7 + 0.25) * Math.PI * 0.5)) * Math.max(0.05, 1 - t ** 2.4), (t) => gradasi(R0, R1, 0.3 + terang + 0.35 * t), 22, 12);
/** Hair that lies close to the head, without a fringe. */
export const cangkang = () => [
  part(
    bola2(104, 58, (d) => {
      const a = Math.abs(Math.atan2(d.x, d.z));
      const t = mulus(0, 0.13, d.y - tepi(a) - 0.018 * Math.sin(a * 19));
      const r = 0.93 + t * (0.155 + 0.05 * Math.max(0, d.y) + 0.016 * helai(d));
      d.set(d.x * HX * r * lebar(d.y), d.y * HY * r, d.z * HZ * r);
    }),
    (p) => warnaRambut(helai(D.set(p.x / HX, p.y / HY, p.z / HZ))),
  ),
];
export const poni = () => [
  // fringe, combed to the side
  ...([[0.2, 0.33, 0.1, 0.05], [0.12, 0.27, 0.165, 0.062], [0.03, 0.2, 0.175, 0.066], [-0.06, 0.11, 0.18, 0.068], [-0.15, 0.02, 0.185, 0.066], [-0.23, -0.09, 0.18, 0.06], [-0.29, -0.2, 0.15, 0.05]] as const).flatMap(([x0, x1, y1, r], i) => {
    const y0 = 0.4 * Math.sqrt(1 - (x0 / 0.39) ** 2) - 0.05;
    const t = (k: number, e: number, naik = 0): V3 => muka(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k ** 1.5 + naik, e);
    return ikal([t(0, 0.02), t(0.35, 0.052, 0.02), t(0.7, 0.05), t(1, 0.016)], r, i % 2 ? 0.1 : 0);
  }),
  ...[-1, 1].flatMap((s) => ikal([[s * 0.365, 0.12, 0.13], [s * 0.392, 0.03, 0.115], [s * 0.383, -0.07, 0.1]], 0.036)),
];
export const jambul = () => [
  ...([[[-0.13, 0.39, -0.1], [-0.04, 0.438, -0.08], [0.07, 0.428, -0.03]], [[-0.13, 0.37, -0.17], [-0.05, 0.43, -0.18], [0.04, 0.442, -0.17]], [[-0.09, 0.405, -0.03], [0.0, 0.43, 0.02], [0.1, 0.4, 0.08]]] as V3[][]).flatMap((p, i) => ikal(p, 0.048, i * 0.08)),
];
const [HITAM, COKLAT] = ['#2f2019', '#3b2a20'];
export const kuncir = (ikat: string) => [-1, 1].flatMap((s) => [
  part(bola(22, 16), HITAM, { p: [s * 0.47, 0.02, -0.08], r: [0, 0, s * 0.25], s: [0.12, 0.2, 0.13] }),
  part(bola(16, 12), COKLAT, { p: [s * 0.5, -0.16, -0.07], r: [0, 0, s * 0.1], s: [0.075, 0.13, 0.085] }),
  part(new THREE.TorusGeometry(0.055, 0.026, 8, 18), ikat, { p: [s * 0.41, 0.15, -0.09], r: [0, s * 0.9, s * 0.5] }),
]);
export const sanggul = (ikat: string) => [part(bola(24, 18), HITAM, { p: [0, 0.36, -0.3], s: [0.2, 0.19, 0.17] }), part(new THREE.TorusGeometry(0.13, 0.03, 8, 26), ikat, { p: [0, 0.3, -0.24], r: [0.85, 0, 0] })];
/** Hair that falls behind the shoulders (`y` = lower end) and in two locks beside the cheeks. */
export const tirai = (y: number) => [
  part(loft(([[0.12, 0.3, 0.15, -0.2], [0, 0.4, 0.2, -0.17], [-0.2, 0.425, 0.21, -0.16], [y * 0.6, 0.4, 0.17, -0.2], [y * 0.9, 0.35, 0.13, -0.22], [y, 0.27, 0.08, -0.22], [y - 0.01, 0]] as Ring[]).reverse() as Ring[], { seg: 56, baris: 50, n: 2.3 }), (v) => warnaRambut(0.7 * Math.sin(Math.atan2(v.z + 0.2, v.x) * 14))),
  ...[-1, 1].flatMap((s) => ikal([[s * 0.34, 0.2, 0.16], [s * 0.4, 0, 0.12], [s * 0.405, -0.22, 0.09], [s * 0.38, Math.max(y, -0.5), 0.05]], 0.07)),
];
export const keriting = () => Array.from({ length: 118 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 118;
  const w = i * 2.39996;
  const r = Math.sqrt(1 - y * y);
  const d = [Math.cos(w) * r, y, Math.sin(w) * r];
  if (y < tepi(Math.abs(Math.atan2(d[0], d[2]))) + 0.06) return null;
  const q = 1.1 + 0.05 * Math.sin(i * 7.3);
  return part(bola(11, 8), gradasi(R0, R1, 0.25 + 0.5 * (((i * 0.618) % 1))), { p: [d[0] * HX * q, d[1] * HY * q, d[2] * HZ * q], s: 0.076 + 0.022 * ((i * 0.37) % 1) });
}).filter((g) => g !== null);
/** Head scarf: one cloth from a clean edge around the face to the back of the head. */
export const hijab = (warna: string, tua: string) => {
  const [nu, nv] = [60, 24];
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i < nu; i++) {
      const f = (i / nu) * Math.PI * 2;
      const sf = Math.sin(f);
      const a0 = THREE.MathUtils.degToRad(sf > 0 ? 50 - 14 * sf ** 1.4 : 50 + 27 * (-sf) ** 1.4);
      const v = j / nv;
      const a = a0 + (Math.PI - a0) * Math.max(0, v - 0.07) / 0.93 - (j === 0 ? 0 : 0.03 * Math.exp(-v * 20));
      const q = 0.95 + 0.17 * mulus(0, 0.085, v) + 0.05 * Math.exp(-(((a - Math.PI * 0.86) / 0.5) ** 2)) + 0.009 * Math.sin(f * 7 + a * 5) * mulus(0.1, 0.35, v) * (1 - mulus(0.8, 1, v));
      const [x, y, z] = [Math.sin(a) * Math.cos(f), Math.sin(a) * sf, Math.cos(a)];
      pos.push(x * HX * q * lebar(y), y * HY * q, z * HZ * q);
      if (j < nv) {
        const [p, r] = [j * nu + i, j * nu + ((i + 1) % nu)];
        idx.push(p, p + nu, r, r, p + nu, r + nu);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return [part(g, (p) => (p.z > 0.2 && Math.hypot(p.x / 0.3, (p.y + 0.07) / 0.36) < 0.98 ? tua : warna))];
};
/** The part of the scarf that lies on the shoulders; belongs to the body. */
export const bahuHijab = (warna: string, tua: string, bawah = 0.5) => [part(loft(([[1.0, 0.18, 0.17, 0.01], [0.92, 0.215, 0.2, 0.015], [0.84, 0.31, 0.24, 0.02], [0.74, 0.4, 0.275, 0.025], [0.64, 0.432, 0.292, 0.03], [bawah + 0.04, 0.43, 0.3, 0.035], [bawah, 0.42, 0.295, 0.035], [bawah + 0.02, 0.39, 0.27, 0.03], [bawah + 0.1, 0.36, 0.24, 0.03]] as Ring[]).reverse() as Ring[], { seg: 60, baris: 60, n: 2.2 }), (p) => (p.y < bawah + 0.03 ? tua : warna))];
export const peci = () => [part(loft([[0.14, 0.4, 0.39], [0.15, 0.418, 0.408], [0.28, 0.41, 0.4], [0.43, 0.385, 0.375], [0.462, 0.36, 0.35], [0.468, 0.3, 0.29], [0.47, 0]], { seg: 56, baris: 40 }), (p) => (p.y > 0.4 && p.y < 0.425 ? '#4b4650' : '#26222b'))];
export const topi = (warna: string) => [
  part(bola2(48, 26, (d) => { d.y = Math.max(d.y, 0.28); const t = mulus(0.28, 0.34, d.y); d.set(d.x * HX * (0.9 + 0.23 * t), d.y * HY * 1.17, d.z * HZ * (0.9 + 0.23 * t)); }), (p) => (Math.abs(Math.sin(Math.atan2(p.z, p.x) * 3)) < 0.05 ? '#a82c28' : warna)),
  part(bola(14, 8), '#ffffff', { p: [0, 0.482, 0], s: [0.035, 0.018, 0.035] }),
  part(bola(36, 14), warna, { p: [0, 0.135, 0.36], r: [0.16, 0, 0], s: [0.3, 0.022, 0.26] }),
  part(bola(20, 10), '#ffffff', { p: [0, 0.27, 0.352], r: [-0.42, 0, 0], s: [0.085, 0.07, 0.02] }),
];
export const bando = (warna: string) => [part(new THREE.TorusGeometry(0.425, 0.03, 10, 44, Math.PI), warna, { p: [0, 0.02, 0.05], r: [-0.12, 0, 0], s: [1, 1.07, 1] }), ...[-1, 1].map((s) => part(bola(16, 10), warna, { p: [0.24 + s * 0.075, 0.435, 0.03], r: [0, 0, s * 0.5 - 0.5], s: [0.08, 0.055, 0.035] })), part(bola(12, 8), '#ffffff', { p: [0.24, 0.435, 0.05], s: 0.03 })];
export const kacamata = (warna: string) => {
  const q = [-1, 1].map((s) => muka(s * 0.142, 0.012, 0.036));
  return [
    ...[-1, 1].map((s, i) => part(new THREE.TorusGeometry(0.088, 0.0125, 10, 34), warna, { p: q[i], r: [-0.03, s * 0.36, 0] })),
    ...lekuk([[-0.06, 0.03, 0.402], [0, 0.044, 0.415], [0.06, 0.03, 0.402]], 0.011, warna, 10),
    ...[-1, 1].flatMap((s) => lekuk([[s * 0.222, 0.03, 0.335], [s * 0.345, 0.035, 0.2], [s * 0.402, 0.03, 0.02]], 0.0105, warna, 12)),
  ];
};
export const kumis = (warna: string) => [-1, 1].flatMap((s) => pipa([muka(s * 0.008, -0.108, 0.01), muka(s * 0.05, -0.112, 0.014), muka(s * 0.105, -0.142, 0.004)], (t) => 0.024 * (1 - t * 0.72), () => warna, 12, 8));
export const mata = () => [
  part(bola(28, 20), (p) => gradasi('#1d120d', '#7a4a2c', Math.max(0, -p.y - 0.1) * 1.15), { s: [0.05, 0.069, 0.026] }),
  part(bola(12, 10), '#ffffff', { p: [0.015, 0.027, 0.021], s: [0.017, 0.019, 0.008] }),
  part(bola(10, 8), '#f3dcc8', { p: [-0.018, -0.03, 0.021], s: [0.008, 0.009, 0.005] }),
  ...pipa([[-0.056, 0.03, 0.004], [-0.034, 0.062, 0.012], [0.004, 0.077, 0.015], [0.042, 0.06, 0.011], [0.064, 0.036, 0.0]], (t) => 0.004 + 0.0075 * Math.sin(t * Math.PI), () => '#2a1a13', 18, 8),
];
/** Closed eye: a soft curve of lashes. */
export const pejam = () => pipa([[-0.056, 0.004, -0.004], [-0.03, -0.018, 0.006], [0.004, -0.025, 0.009], [0.038, -0.016, 0.005], [0.06, 0.006, -0.006]], (t) => 0.005 + 0.006 * Math.sin(t * Math.PI), () => '#2a1a13', 16, 8);
export const alis = () => pipa([[-0.066, -0.012, -0.002], [-0.02, 0.011, 0.007], [0.03, 0.013, 0.005], [0.07, -0.006, -0.008]], (t) => 0.0075 + 0.009 * Math.sin(Math.min(1, t * 1.15) * Math.PI) ** 0.7, () => '#38261c', 18, 10);

const [BIBIR, DALAM, GIGI, LIDAH] = ['#b2624c', '#7a2a22', '#fffdf8', '#e2796a'];
const garis = (w: number, y: number, dalam: number) => pipa([-1, -0.5, 0, 0.5, 1].map((t) => muka(t * w, y - dalam * (1 - t * t), 0.001)), (t) => 0.0055 + 0.004 * Math.sin(t * Math.PI), () => '#8d4534', 20, 8);
/** Open mouth: upper edge, lower edge as functions of −1…1; teeth and tongue inside. */
const terbuka = (w: number, atas: (k: number) => number, bawah: (k: number) => number, gigi: number, lidah: boolean) => {
  const di = (l: number, a: number, b: number) => (u: number, v: number): [number, number] => {
    const k = (2 * u - 1) * l;
    const [p, q] = [atas(k), bawah(k)];
    return [k * w, p + (q - p) * (a + (b - a) * v)];
  };
  return [part(tempel(di(1, -0.1, 1.08), 0.0015), BIBIR), part(tempel(di(0.96, 0.02, 0.98), 0.003), DALAM), part(tempel(di(0.88, 0.05, gigi), 0.0045), GIGI), ...(lidah ? [part(tempel(di(0.55, 0.66, 0.96), 0.0045), LIDAH)] : [])];
};
export const MULUT = {
  biasa: () => garis(0.082, -0.158, 0.03),
  kuat: () => [...terbuka(0.078, (k) => -0.168 + 0.024 * (1 - k ** 4) ** 0.5, (k) => -0.168 - 0.024 * (1 - k ** 4) ** 0.5, 0.95, false), ...lekuk([-0.8, 0, 0.8].map((k) => muka(k * 0.078, -0.168, 0.004)), 0.0022, '#c9b8ac', 10)],
  senang: () => terbuka(0.1, (k) => -0.143 - 0.02 * (1 - k * k), (k) => -0.143 - 0.092 * (1 - k * k) ** 0.62, 0.3, true),
  kecewa: () => garis(0.06, -0.19, -0.022),
};

/* ------------------------------------------------- body and clothes */
/** T-shirt: soft shoulders, a little loose at the hem; origin at the hips. */
export const baju = () => [
  part(loft([[-0.05, 0.22, 0.165], [-0.092, 0.288, 0.222], [-0.08, 0.303, 0.236], [-0.01, 0.298, 0.23], [0.18, 0.272, 0.205], [0.4, 0.276, 0.202], [0.58, 0.296, 0.208], [0.7, 0.306, 0.2], [0.785, 0.27, 0.178], [0.838, 0.178, 0.146], [0.868, 0.122, 0.122]], { seg: 48, baris: 120, n: 2.35 }), (p) => (p.y > 0.42 && p.y < 0.52 ? KREM : p.y < -0.068 ? '#c23a31' : BAJU)),
  // ribbed collar
  part(new THREE.TorusGeometry(0.112, 0.021, 14, 40), KREM, { p: [0, 0.868, 0.004], r: [Math.PI / 2 + 0.1, 0, 0], s: [1.04, 1.02, 1.15] }),
];
export const leher = () => [part(loft([[0.78, 0.1], [0.86, 0.092], [0.95, 0.088], [1.06, 0.1]], { baris: 10 }), KULIT2)];
/** Seat of the shorts, with a waistband. */
export const celana = () => [part(loft([[-0.165, 0], [-0.16, 0.12, 0.1], [-0.13, 0.22, 0.17], [-0.08, 0.262, 0.2], [-0.02, 0.255, 0.192], [0.04, 0.2, 0.15], [0.05, 0]], { seg: 44, n: 2.4 }), CELANA)];
/** Leg of the shorts; hangs from the hip. */
export const kakiCelana = () => [part(loft([[-0.3, 0.07], [-0.345, 0.11, 0.116], [-0.352, 0.142, 0.15], [-0.335, 0.147, 0.155], [-0.2, 0.143, 0.152], [-0.09, 0.134, 0.15], [-0.01, 0.112, 0.13], [0.045, 0.07, 0.085], [0.065, 0]], { baris: 70, n: 2.2 }), (p) => (p.y < -0.31 ? '#f1d678' : Math.abs(p.x) > 0.128 && Math.abs(p.z) < 0.03 ? KREM : CELANA))];
export const paha = () => [part(loft([[-0.575, 0], [-0.56, 0.045], [-0.51, 0.074], [-0.44, 0.079, 0.082], [-0.34, 0.088], [-0.24, 0.094], [-0.22, 0]]), KULIT)];
export const betis = () => [part(loft([[-0.5, 0], [-0.49, 0.045], [-0.38, 0.052], [-0.24, 0.07, 0.074, -0.01], [-0.12, 0.077, 0.082, -0.012], [-0.02, 0.071, 0.074], [0.04, 0.06], [0.075, 0]]), KULIT)];
export const kausKaki = () => [part(loft([[-0.5, 0], [-0.49, 0.058], [-0.42, 0.06], [-0.34, 0.063], [-0.326, 0.07], [-0.285, 0.0715], [-0.274, 0.066], [-0.275, 0.03]], { baris: 40 }), (p) => (p.y > -0.324 && p.y < -0.302 ? BAJU : '#fbfaf6'))];
/** Trainer; origin in the ankle. */
export const sepatu = () => [
  part(loft([[-0.14, 0, 0, 0.05], [-0.14, 0.066, 0.15, 0.05], [-0.128, 0.083, 0.182, 0.052], [-0.1, 0.086, 0.187, 0.052], [-0.09, 0.0835, 0.183, 0.05], [-0.088, 0.079, 0.177, 0.048], [-0.055, 0.082, 0.172, 0.044], [-0.015, 0.079, 0.144, 0.026], [0.025, 0.072, 0.108, 0.004], [0.065, 0.068, 0.085, -0.01], [0.09, 0.069, 0.082, -0.013], [0.098, 0.062, 0.074, -0.013], [0.07, 0.04, 0.05, -0.013]], { baris: 90, n: 2.3 }), (p) => (p.y < -0.09 ? '#fbfaf6' : p.y > 0.078 ? '#2b6aa8' : p.z > 0.158 && p.y < -0.03 ? '#eef3f7' : p.z < -0.075 && p.y < 0.03 ? '#2b6aa8' : '#3f8fd8')),
  // tongue and laces
  part(bola(18, 12), '#eef3f7', { p: [0, 0.055, 0.066], r: [-0.75, 0, 0], s: [0.04, 0.062, 0.02] }),
  ...[[0.045, 0.092], [0.018, 0.12], [-0.008, 0.143]].flatMap(([y, z]) => pipa([[-0.046, y - 0.014, z - 0.012], [0, y + 0.006, z + 0.004], [0.046, y - 0.014, z - 0.012]], () => 0.0085, () => '#ffffff', 10, 8)),
];
/** Sleeve: its cap goes into the shoulder; hangs from there. */
export const lengan = () => [part(loft([[-0.16, 0.06], [-0.205, 0.092], [-0.213, 0.113, 0.118], [-0.2, 0.117, 0.122], [-0.12, 0.114, 0.12], [-0.03, 0.105, 0.115], [0.035, 0.086, 0.1], [0.075, 0.05, 0.062], [0.088, 0]], { baris: 64 }), (p) => (p.y < -0.182 ? KREM : BAJU))];
export const lenganKulit = () => [part(loft([[-0.475, 0], [-0.462, 0.035], [-0.42, 0.056], [-0.32, 0.06], [-0.2, 0.066], [-0.12, 0.066], [-0.1, 0]]), KULIT)];
export const bawahLengan = () => [part(loft([[-0.39, 0], [-0.38, 0.034], [-0.32, 0.043], [-0.2, 0.053], [-0.08, 0.059], [0, 0.056], [0.042, 0.035], [0.055, 0]]), KULIT)];
/** Hand that holds a bar lying across (its x); `s` = side of the thumb. */
export const kepal = (s: number) => () => [
  part(bola(24, 18), KULIT, { p: [0, 0.022, -0.012], s: [0.062, 0.066, 0.05] }),
  ...[0, 1, 2, 3].flatMap((i) => {
    const x = (-0.045 + i * 0.03) * s;
    const p = 1 - 0.09 * Math.abs(i - 1.3);
    return pipa([[x, 0.01, -0.035], [x, -0.042 * p, -0.032], [x, -0.07 * p, 0.012], [x, -0.045 * p, 0.05], [x, -0.008, 0.05]], (t) => 0.0185 - 0.003 * t, (t) => gradasi(KULIT, KULIT2, t * 0.35), 16, 10);
  }),
  ...pipa([[s * 0.045, 0.045, 0.012], [s * 0.05, 0.028, 0.05], [s * 0.018, -0.002, 0.071]], (t) => 0.022 - 0.004 * t, () => KULIT, 12, 10),
];
/** Shirt collar and buttons. */
export const kerah = (warna: string, kancing: string) => [
  ...[-1, 1].map((s) => part(bola(18, 10), warna, { p: [s * 0.082, 0.838, 0.125], r: [0.75, s * 0.5, s * 0.62], s: [0.09, 0.022, 0.06] })),
  ...[[0.66, 0.206], [0.48, 0.203], [0.3, 0.204], [0.12, 0.214]].map(([y, z]) => part(bola(10, 8), kancing, { p: [0, y, z], s: [0.017, 0.017, 0.009] })),
];
export const dasi = (warna: string, tua: string) => [part(loft([[0.42, 0], [0.445, 0.03, 0.012], [0.5, 0.058, 0.016], [0.66, 0.042, 0.016], [0.79, 0.028, 0.018], [0.81, 0]], { baris: 24 }), warna, { p: [0, 0, 0.214], r: [-0.02, 0, 0] }), part(bola(14, 10), tua, { p: [0, 0.812, 0.186], s: [0.043, 0.036, 0.032] })];
/** Skirt that hangs from the hips; `y` = hem. */
export const rok = (y: number, warna: string, tua: string) => [part(loft(([[0.055, 0], [0.05, 0.2, 0.15], [0.03, 0.268, 0.21], [-0.07, 0.312, 0.25], [y * 0.5, 0.332, 0.282], [y * 0.9, 0.352 - 0.03 * y, 0.307 - 0.03 * y], [y, 0.355 - 0.03 * y, 0.31 - 0.03 * y], [y + 0.01, 0.32, 0.28]] as Ring[]).reverse() as Ring[], { seg: 60, baris: 46 }), (p) => (p.y < y + 0.045 ? tua : Math.sin(Math.atan2(p.z, p.x) * 12) > 0.86 && p.y < -0.12 ? tua : warna))];
/** Apron over the front of the body. */
export const celemek = (warna: string) => [part(new THREE.SphereGeometry(1, 30, 20, Math.PI * 0.12, Math.PI * 0.76), warna, { p: [0, 0.2, 0], s: [0.325, 0.62, 0.262] }), part(bola(14, 8), '#ffffff', { p: [0, 0.1, 0.262], s: [0.1, 0.075, 0.012] })];
