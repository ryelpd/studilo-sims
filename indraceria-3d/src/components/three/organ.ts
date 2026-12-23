import * as THREE from 'three';
import { balok, lebur, lentur, ruas, type Jarak } from './lentur';
import { batang, bola, gradasi, kotak, lekuk, papan, part, pipa, putar, silinder, type Geo, type V3 } from './model';

/* Five large models of the senses, like the ones in a school cabinet: about 2 high, standing on y = 0,
   looking at the child (+z). */

export const KULIT = '#dca67a';
const TERANG = '#efbd97';
const TUA = '#c98a63';
/** Ellipsoid, as a distance that is good enough for blending. */
const telur = (c: V3, r: V3): Jarak => {
  const m = Math.min(...r);
  return (x, y, z) => (Math.hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]) - 1) * m;
};
const potong = (a: number, b: number, k: number) => -lebur(-a, b, k);
/** Turned foot with a brass collar on which every model stands. */
export const alas = (warna: string) => (): Geo => [
  part(putar([[0, 0], [0.8, 0], [0.86, 0.05], [0.86, 0.14], [0.8, 0.2], [0.62, 0.24], [0, 0.26]], 56), (v) => (v.y > 0.03 && v.y < 0.17 ? warna : gradasi('#a86f3d', '#c98f56', v.y * 4)), {}),
  part(silinder(0.075, 0.1, 0.36, 24), '#d9b04c', { p: [0, 0.4, 0] }), part(new THREE.TorusGeometry(0.13, 0.04, 12, 30), '#e8c566', { p: [0, 0.27, 0], r: [Math.PI / 2, 0, 0] }),
];
export const TINGGI = 1.45;

/* ------------------------------------------------- eye: a true ball, lids that lie on it, and the skin around them */
/** Middle and radius of the eyeball; everything else is a layer on this ball. */
export const BOLA: { p: V3; r: number } = { p: [0, -0.12, -0.3], r: 0.74 };
const R_TUTUP = [0.752, 0.808];
const LEBAR_M = 0.69;
/** Upper and lower edge of the opening in the skin, seen from the front: an almond that rises a little outwards. */
const celah = (x: number, atas: boolean) => 0.05 * x + (atas ? 0.5 : -0.4) * Math.max(0, 1 - (x / LEBAR_M) ** 2) ** (atas ? 0.72 : 0.8);
const kulitMata: Jarak = (x, y, z) => {
  const [, cy, cz] = BOLA.p;
  const r = Math.hypot(x, y - cy, z - cz);
  let d = lebur(telur([0, 0.02, -0.26], [1.16, 1.02, 0.4])(x, y, z), r - 0.935, 0.3);
  const v = y - cy;
  const lubang = Math.max(v - celah(x, true), celah(x, false) - v, Math.abs(x) - LEBAR_M, cz - z) * 0.72;
  d = potong(d, lubang, 0.06);
  return Math.max(potong(d, r - 0.826, 0.045), -z - 0.42);
};
/** Front of the skin at a point, for the hairs that grow on it. */
const mukaKulit = (x: number, y: number) => { let z = 1; for (let i = 0; i < 60; i++) { const d = kulitMata(x, y, z); if (d < 0.002) break; z -= d * 0.8; } return z; };
export const kelopakMata = (): Geo => {
  // eyebrow: a soft dark bed, and three layers of fine hairs that stand up near the nose and lie down outwards
  const garis = (u: number): [number, number] => [-0.66 + 1.32 * u, 0.6 + 0.19 * Math.sin(Math.min(1, u * 1.12) * Math.PI * 0.74) - 0.1 * u * u];
  const lebar = (u: number) => 0.062 * Math.min(1, 0.55 + u * 5) * (1 - 0.72 * u ** 1.6);
  const acak = (i: number) => { const q = Math.sin(i * 91.7 + 3.1) * 43758.5453; return q - Math.floor(q); };
  const dasar = [-0.5, 0, 0.5].flatMap((k) => pipa(Array.from({ length: 13 }, (_, i): V3 => { const u = 0.02 + (i / 12) * 0.95; const [x, y] = garis(u); const yy = y + k * lebar(u) * 1.1; return [x, yy, mukaKulit(x, yy) - 0.004]; }), (t) => 0.03 * Math.min(1, 0.35 + t * 5) * (1 - 0.8 * t ** 1.7) + 0.003, () => '#3a251c', 40, 10));
  const alis = [...dasar, ...Array.from({ length: 150 }, (_, i) => {
    const u = ((i * 0.618034) % 1) * 0.97;
    const [gx, gy] = garis(u);
    const k = (acak(i) - 0.5) * 2;
    const [x, y] = [gx, gy + k * lebar(u)];
    const arah = 1.05 - 1.5 * Math.min(1, u * 1.15) - k * 0.38 + (acak(i + 400) - 0.5) * 0.16;
    const l = 0.15 - 0.03 * u + 0.03 * acak(i + 200);
    const pts = [0, 0.5, 1].map((t): V3 => { const w = arah - t * 0.35; const [px, py] = [x + Math.cos(w) * l * t, y + Math.sin(w) * l * t]; return [px, py, mukaKulit(px, py) + 0.018 + 0.016 * Math.sin(t * Math.PI)]; });
    return pipa(pts, (t) => 0.0125 * (1 - t) ** 0.7 + 0.0015, () => ['#4a3024', '#33201a', '#5a3b2c', '#3d271d'][i % 4], 7, 6);
  }).flat()];
  return [
    part(lentur(kulitMata, [-1.28, -1.12, -0.5], [1.28, 1.16, 0.78], 0.03), (v) => {
      const y = v.y - BOLA.p[1];
      const tepi = Math.max(y - celah(v.x, true), celah(v.x, false) - y, (Math.abs(v.x) - LEBAR_M) * 0.8);
      return gradasi('#dc9a7c', gradasi(KULIT, TERANG, 0.35 + v.z), THREE.MathUtils.smoothstep(tepi, -0.06, 0.2));
    }),
    ...alis,
    // the pink corner next to the nose
    part(bola(20, 14), '#e58f86', { p: [-0.61, BOLA.p[1] - 0.035, 0.12], s: [0.07, 0.055, 0.05] }),
    part(silinder(0.09, 0.09, 0.3, 18), '#d9b04c', { p: [0, -1.06, -0.24] }),
  ];
};
/** Ball with iris and pupil, looking to +z; its middle is the origin. */
export const bolaMata = (): Geo => {
  const R = BOLA.r;
  const iris = new THREE.SphereGeometry(R + 0.003, 200, 56, 0, Math.PI * 2, 0, 0.52);
  return [
    part(new THREE.SphereGeometry(R, 72, 54), (v) => gradasi('#fffdfb', '#f0cfc6', (Math.acos(Math.min(1, v.y / R)) - 0.75) * 1.1), { r: [Math.PI / 2, 0, 0] }),
    part(iris, (v) => {
      const a = Math.acos(Math.min(1, v.y / (R + 0.003))) / 0.5;
      const p = Math.atan2(v.z, v.x);
      if (a < 0.4) return '#130d0b';
      if (a > 1) return '#e9ded8';
      const serat = 0.5 + 0.28 * Math.sin(p * 41 + 2.2 * Math.sin(p * 5)) + 0.22 * Math.sin(p * 67 + 3 * Math.sin(p * 9 + 1));
      // dark ring, honey-brown fibres, a lighter crown around the pupil
      const dasar = a < 0.6 ? gradasi('#7a4319', '#d99a4c', (a - 0.4) * 3.4 * (0.55 + 0.45 * serat)) : gradasi('#c98540', '#6b3a18', (a - 0.6) * 2.1 + (0.5 - serat) * 0.5);
      return a > 0.88 ? gradasi(dasar, '#2b170d', (a - 0.88) * 11) : dasar;
    }, { r: [Math.PI / 2, 0, 0] }),
  ];
};
/** Clear dome over the iris. */
export const kornea = (): Geo => [part(new THREE.SphereGeometry(0.42, 56, 30, 0, Math.PI * 2, 0, 1.12), '#1c1512', { p: [0, 0, 0.357], r: [Math.PI / 2, 0, 0] })];
/** The window that mirrors in the eye: it stays where it is while the eye turns. */
export const kilauMata = (): Geo => [part(bola(24, 16), '#ffffff', { p: [0.13, 0.15, 0.755], r: [-0.18, 0.16, -0.35], s: [0.052, 0.07, 0.012] }), part(bola(16, 12), '#ffffff', { p: [-0.12, -0.13, 0.76], s: [0.024, 0.024, 0.01] })];
/** A lid is a rounded shell on the ball, turned about x; its rim carries the lashes. */
export const tutupMata = (atas: boolean) => (): Geo => {
  const [a, b] = R_TUTUP;
  const m = (a + b) / 2;
  const t = (b - a) / 2;
  const luar = Array.from({ length: 22 }, (_, i): [number, number] => { const q = (i / 21) * (Math.PI / 2); return [Math.sin(q) * b, Math.cos(q) * b]; });
  const bibir = Array.from({ length: 7 }, (_, i): [number, number] => { const q = ((i + 1) / 8) * Math.PI; return [m + t * Math.cos(q), -t * Math.sin(q)]; });
  const dalam = Array.from({ length: 12 }, (_, i): [number, number] => { const q = (1 - i / 11) * (Math.PI / 2); return [Math.sin(q) * a, Math.cos(q) * a]; });
  const s = atas ? 1 : -1;
  const kulit = part(putar([...luar, ...bibir, ...dalam].reverse(), 96), (v) => (v.y < 0.012 ? (atas ? '#8a5140' : '#dc9480') : gradasi(atas ? '#d29470' : '#dd9f7d', TERANG, v.y * 3.2)), { r: [atas ? 0 : Math.PI, 0, 0] });
  const n = atas ? 21 : 13;
  const bulu = Array.from({ length: n }, (_, i) => {
    const u = (i / (n - 1)) * 2 - 1;
    const q = u * (atas ? 0.52 : 0.5);
    const arah = q + u * (atas ? 0.62 : 0.4);
    const l = (atas ? 0.23 : 0.1) * (0.86 + 0.14 * Math.cos(i * 2.1)) * (1 - 0.24 * u * u);
    const [x, z] = [Math.sin(q) * (b - 0.012), Math.cos(q) * (b - 0.012)];
    const pts = [0, 0.35, 0.7, 1].map((k): V3 => [x + Math.sin(arah) * l * k * 1.05, s * (-0.012 + (atas ? 0.85 * (1 - 0.65 * u * u) : 0.55) * l * k ** 2.4), z + Math.cos(arah) * l * (k - 0.2 * k * k)]);
    return pipa(pts, (k) => (atas ? 0.017 : 0.0085) * (1 - k) ** 0.75 + 0.0015, () => '#24160f', 12, 8);
  }).flat();
  return [kulit, ...bulu];
};

/* ------------------------------------------------- ear */
export const telinga = (): Geo => {
  const pinggir: V3[] = [[0.18, 0.06, 0.12], [0.02, 0.24, 0.17], [0.0, 0.55, 0.24], [0.16, 0.86, 0.27], [-0.06, 1.0, 0.24], [-0.38, 0.92, 0.2], [-0.62, 0.62, 0.17], [-0.68, 0.22, 0.15], [-0.56, -0.18, 0.13], [-0.36, -0.52, 0.13]];
  // smooth the rim once, so that it is one curl
  const c = new THREE.CatmullRomCurve3(pinggir.map((p) => new THREE.Vector3(...p))).getPoints(30).map((q): V3 => [q.x, q.y, q.z]);
  const heliks = c.slice(1).map((p, i) => ruas(c[i], p, 0.115, 0.115));
  const e = new THREE.CatmullRomCurve3([[-0.1, 0.7, 0.1], [-0.3, 0.46, 0.14], [-0.38, 0.12, 0.15], [-0.28, -0.22, 0.14], [-0.04, -0.34, 0.15]].map((p) => new THREE.Vector3(...(p as V3)))).getPoints(16).map((q): V3 => [q.x, q.y, q.z]);
  const dalam = e.slice(1).map((p, i) => ruas(e[i], p, 0.095, 0.095));
  const piring = telur([-0.2, 0.24, 0], [0.56, 0.84, 0.17]);
  const cuping = telur([-0.14, -0.64, 0.1], [0.27, 0.3, 0.16]);
  const lubang = telur([-0.05, 0.02, 0.2], [0.26, 0.34, 0.3]);
  const liang = ruas([-0.02, 0.0, 0.2], [0.14, 0.0, -0.3], 0.14, 0.13);
  const kepala = telur([0.12, 0.05, -0.36], [1.12, 1.1, 0.3]);
  const f: Jarak = (x, y, z) => {
    let d = piring(x, y, z);
    let h = 9;
    for (const q of heliks) h = Math.min(h, q(x, y, z));
    d = lebur(d, h, 0.09);
    h = 9;
    for (const q of dalam) h = Math.min(h, q(x, y, z));
    d = lebur(d, h, 0.1);
    d = lebur(d, cuping(x, y, z), 0.2);
    d = lebur(d, kepala(x, y, z), 0.16);
    d = potong(d, lubang(x, y, z), 0.1);
    // the little flap in front of the canal
    d = lebur(d, telur([0.2, 0.0, 0.22], [0.1, 0.17, 0.12])(x, y, z), 0.09);
    return Math.max(potong(d, liang(x, y, z), 0.05), -z - 0.52);
  };
  return [
    part(lentur(f, [-1.15, -1.2, -0.72], [1.35, 1.3, 0.5], 0.042), (v) => { const k = Math.hypot(v.x + 0.03, (v.y - 0.01) * 0.8); return k < 0.24 && v.z < 0.12 ? gradasi('#7d4431', '#c07f5c', (v.z + 0.25) * 3) : gradasi(gradasi(TUA, TERANG, 0.35 + v.z * 2.4), KULIT, (-0.02 - v.z) * 6); }),
    part(silinder(0.09, 0.09, 0.3, 18), '#d9b04c', { p: [0.1, -1.12, -0.34] }),
  ].map((g) => g.translate(0.02, 0, 0.1));
};

/* ------------------------------------------------- nose */
export const hidung = (): Geo => {
  // a child's nose: low bridge, round tip, wide wings with the openings turned a little to the front
  const jembatan = ruas([0, 0.72, -0.02], [0, 0.0, 0.3], 0.16, 0.27);
  const ujung = telur([0, -0.2, 0.42], [0.4, 0.36, 0.36]);
  const muka = telur([0, 0.05, -0.24], [1.2, 1.12, 0.38]);
  const sayap = [-1, 1].map((s) => telur([s * 0.43, -0.3, 0.27], [0.27, 0.25, 0.26]));
  const lub = [-1, 1].map((s) => ruas([s * 0.23, -0.52, 0.56], [s * 0.2, -0.22, 0.3], 0.125, 0.09));
  const philtrum = ruas([0, -0.66, 0.24], [0, -1.0, 0.12], 0.07, 0.09);
  const f: Jarak = (x, y, z) => {
    let d = lebur(muka(x, y, z), jembatan(x, y, z), 0.5);
    d = lebur(d, ujung(x, y, z), 0.22);
    for (const q of sayap) d = lebur(d, q(x, y, z), 0.16);
    d = potong(d, philtrum(x, y, z), 0.12);
    for (const q of lub) d = potong(d, q(x * 0.94, y, z), 0.05);
    return Math.max(d, -z - 0.36);
  };
  return [
    part(lentur(f, [-1.32, -1.2, -0.45], [1.32, 1.3, 0.95], 0.043), (v) => { const k = Math.min(...[-1, 1].map((s) => Math.hypot((v.x - s * 0.23) / 0.15, (v.y + 0.46) / 0.16, (v.z - 0.45) / 0.24))); return k < 1 ? gradasi('#5f2c20', '#b9785a', k * 1.5 - 0.55) : gradasi(KULIT, TERANG, 0.25 + v.z * 1.2); }),
    part(silinder(0.09, 0.09, 0.3, 18), '#d9b04c', { p: [0, -1.12, -0.1] }),
  ];
};

/* ------------------------------------------------- mouth with the tongue */
export const mulut = (): Geo => {
  const muka = telur([0, 0, -0.3], [1.22, 1.0, 0.42]);
  // lips: a ring that is thicker below
  const N = 40;
  const bib = Array.from({ length: N + 1 }, (_, i): V3 => { const a = (i / N) * Math.PI * 2; const s = Math.sin(a); return [Math.cos(a) * 0.72, s * (s > 0 ? 0.4 : 0.52) - (s > 0.85 ? (s - 0.85) * 0.5 : 0), 0.14 - 0.12 * Math.cos(a) ** 2]; });
  const bibir = bib.slice(1).map((p, i) => ruas(bib[i], p, p[1] < 0 ? 0.135 : 0.115, p[1] < 0 ? 0.135 : 0.115));
  const rongga = telur([0, -0.05, 0.06], [0.66, 0.42, 0.62]);
  const fb: Jarak = (x, y, z) => { let d = 9; for (const q of bibir) d = Math.min(d, q(x, y, z)); return d; };
  const fk: Jarak = (x, y, z) => Math.max(potong(muka(x, y, z), rongga(x, y, z), 0.05), -z - 0.5);
  return [
    part(lentur(fk, [-1.35, -1.1, -0.56], [1.35, 1.1, 0.24], 0.05), (v) => (Math.hypot(v.x / 0.7, (v.y + 0.05) / 0.46) < 1 && v.z < 0.06 ? gradasi('#5e1c1f', '#9a3a3a', v.z + 0.6) : gradasi(KULIT, TERANG, v.z * 4 + 0.4))),
    part(lentur(fb, [-0.95, -0.75, -0.2], [0.95, 0.65, 0.36], 0.042), (v) => gradasi('#c4574f', '#e58c7e', (v.z + 0.05) * 3.4)),
    // upper milk teeth
    ...Array.from({ length: 8 }, (_, i) => { const u = (i - 3.5) / 3.5; return part(kotak(Math.abs(u) < 0.2 ? 0.185 : 0.16, 0.22 - Math.abs(u) * 0.05, 0.09, 0.04), '#fffdf6', { p: [u * 0.5, 0.27 - u * u * 0.1, 0.06 - u * u * 0.13], r: [0, u * 0.5, 0] }); }),
    part(silinder(0.09, 0.09, 0.3, 18), '#d9b04c', { p: [0, -1.02, -0.26] }),
  ];
};
/** The tongue lies in the mouth and hangs over the lower lip; its little bumps taste everywhere, not in zones. */
const lidahF = (() => {
  const a = ruas([0, -0.16, -0.25], [0, -0.1, 0.28], 0.4, 0.42);
  const b = ruas([0, -0.1, 0.28], [0, -0.42, 0.58], 0.42, 0.38);
  const c = ruas([0, -0.42, 0.58], [0, -0.82, 0.6], 0.38, 0.29);
  const alur = [ruas([0, 0.12, 0.1], [0, 0.0, 0.5], 0.045, 0.045), ruas([0, 0.0, 0.5], [0, -0.42, 0.84], 0.045, 0.04), ruas([0, -0.42, 0.84], [0, -0.76, 0.86], 0.04, 0.01)];
  // flat: the ball that runs along the middle line is pressed against its own path
  return (x: number, y: number, z: number) => {
    const w = 0.82;
    const d0 = lebur(lebur(a(x * w, y, z), b(x * w, y, z), 0.12), c(x * w, y, z), 0.12);
    const inti = Math.min(ruas([0, -0.16, -0.25], [0, -0.1, 0.28], 0.17, 0.17)(0, y, z), ruas([0, -0.1, 0.28], [0, -0.42, 0.58], 0.17, 0.16)(0, y, z), ruas([0, -0.42, 0.58], [0, -0.82, 0.6], 0.16, 0.12)(0, y, z));
    let d = -lebur(-d0, -inti, 0.14);
    for (const q of alur) d = potong(d, q(x, y, z), 0.09);
    return d;
  };
})();
export const lidahBesar = (): Geo => {
  const g = lentur(lidahF, [-0.62, -1.25, -0.6], [0.62, 0.45, 1.1], 0.044);
  const [p, n] = [g.attributes.position, g.attributes.normal];
  const bintik: Geo = [];
  const letak: THREE.Vector3[] = [];
  for (let i = 0; i < p.count && bintik.length < 120; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, (i * 617) % p.count);
    const m = new THREE.Vector3().fromBufferAttribute(n, (i * 617) % p.count);
    if (m.z + m.y * 0.8 < 0.62 || v.z < 0.12 || Math.abs(v.x) < 0.05 || letak.some((q) => q.distanceTo(v) < 0.085)) continue;
    letak.push(v);
    bintik.push(part(bola(8, 6), '#f7a3a3', { p: [v.x, v.y, v.z], s: 0.021 }));
  }
  return [part(g, (v) => gradasi('#d9535f', '#f08488', (v.z + 0.1) * 1.2)), ...bintik];
};

/* ------------------------------------------------- hand */
interface Jari { a: V3; arah: number; l: number; r: number }
const JARI: Jari[] = [{ a: [0.4, 1.06, 0.0], arah: 0.17, l: 0.88, r: 0.142 }, { a: [0.135, 1.13, 0.0], arah: 0.05, l: 0.98, r: 0.146 }, { a: [-0.135, 1.1, 0.0], arah: -0.07, l: 0.9, r: 0.14 }, { a: [-0.385, 0.99, 0.0], arah: -0.2, l: 0.7, r: 0.122 }];
const ruasJari = ({ a, arah, l }: Jari, t: number, z: number): V3 => [a[0] + Math.sin(arah) * l * t, a[1] + Math.cos(arah) * l * t, a[2] + z];
/** Palm towards the child, wrist at the origin, fingers up. */
export const tangan = (): Geo => {
  const jari = JARI.map((j) => {
    const p = [ruasJari(j, -0.35, -0.02), ruasJari(j, 0.4, 0.0), ruasJari(j, 0.74, 0.045), ruasJari(j, 1, 0.12)];
    const s = [ruas(p[0], p[1], j.r * 1.02, j.r), ruas(p[1], p[2], j.r, j.r * 0.95), ruas(p[2], p[3], j.r * 0.95, j.r * 0.86)];
    return (x: number, y: number, z: number) => lebur(lebur(s[0](x, y, z), s[1](x, y, z), 0.04), s[2](x, y, z), 0.04);
  });
  const ibu = [ruas([0.3, 0.3, 0.06], [0.66, 0.62, 0.13], 0.2, 0.165), ruas([0.66, 0.62, 0.13], [0.84, 0.98, 0.15], 0.165, 0.135)];
  const telapak = balok([0, 0.64, 0], [0.54, 0.56, 0.17], 0.16);
  const bantal = [ruas([0.27, 0.28, 0.07], [0.3, 0.5, 0.08], 0.2, 0.15), ruas([-0.3, 0.26, 0.06], [-0.32, 0.6, 0.06], 0.18, 0.15), ruas([-0.38, 0.98, 0.03], [0.4, 1.04, 0.03], 0.15, 0.16)];
  const lengan = ruas([0, 0.12, 0], [0, -0.5, 0], 0.27, 0.31);
  const f: Jarak = (x, y, z) => {
    let d = lebur(telapak(x, y, z), lengan(x * 0.92, y, z * 1.18), 0.34);
    for (const b of bantal) d = lebur(d, b(x, y, z), 0.12);
    d = lebur(d, lebur(ibu[0](x, y, z), ibu[1](x, y, z), 0.05), 0.2);
    let j = 9;
    for (const q of jari) j = Math.min(j, q(x, y, z));
    return lebur(d, j, 0.1);
  };
  const garis = (pts: V3[]) => pipa(pts, (t) => 0.004 + 0.011 * Math.sin(Math.PI * t), () => TUA, 24, 6);
  return [
    part(lentur(f, [-0.75, -0.85, -0.45], [1.1, 2.3, 0.45], 0.042), (v) => gradasi(KULIT, TERANG, (v.z + 0.02) / 0.16)),
    ...garis([[0.5, 0.78, 0.175], [0.2, 0.84, 0.172], [-0.05, 0.72, 0.172], [-0.36, 0.52, 0.215]]), ...garis([[-0.5, 0.86, 0.17], [-0.2, 0.86, 0.176], [0.1, 0.98, 0.19], [0.22, 1.08, 0.18]]), ...garis([[0.46, 0.74, 0.18], [0.16, 0.66, 0.178], [0.02, 0.42, 0.2], [0.02, 0.2, 0.225]]),
    part(putar([[0, -0.86], [0.42, -0.85], [0.46, -0.79], [0.44, -0.5], [0.46, -0.44], [0.45, -0.36], [0.3, -0.35]], 34), (v) => (v.y > -0.5 ? '#fbf3e2' : '#3f8f6a'), { s: [1, 1, 0.92] }),
  ];
};

/* ------------------------------------------------- what flows from a thing to a sense */
/** One petal of a scent. */
export const kelopakAroma = (): Geo => [papan([[0, -0.5], [0.3, -0.05], [0.24, 0.36], [0, 0.55], [-0.24, 0.36], [-0.3, -0.05]], 0.12, 0.05, (v) => gradasi('#f39cc0', '#ffe0ee', v.y + 0.5))];
/** Taste drop with a little shine. */
export const tetesRasa = (w: string) => (): Geo => [part(putar([[0, -0.42], [0.26, -0.34], [0.36, -0.1], [0.22, 0.24], [0.06, 0.48], [0, 0.56]], 24), w), part(bola(10, 8), '#ffffff', { p: [-0.12, 0.02, 0.27], s: [0.05, 0.09, 0.03] })];
export const kristal = (): Geo => [...[0, 1, 2].flatMap((i) => { const a = (i / 3) * Math.PI; const [x, y] = [Math.cos(a) * 0.5, Math.sin(a) * 0.5]; return [...batang([-x, -y, 0], [x, y, 0], 0.05, '#ffffff'), ...[-1, 1].flatMap((s) => [-1, 1].flatMap((k) => batang([x * s * 0.6, y * s * 0.6, 0], [x * s * 0.6 + Math.cos(a + k * 0.9) * s * 0.2, y * s * 0.6 + Math.sin(a + k * 0.9) * s * 0.2, 0], 0.036, '#d6f0ff')))]; })];
export const bulu = (): Geo => [...[[0, 0, 0.3], [0.22, 0.05, 0.2], [-0.22, 0.03, 0.22], [0.04, 0.22, 0.2]].map(([x, y, r]) => part(bola(14, 10), '#ffffff', { p: [x, y, 0], s: r }))];
export const pasir = (): Geo => [part(new THREE.IcosahedronGeometry(0.34, 0), '#8d9096', { flat: true })];
export const hangatIkal = (): Geo => pipa(Array.from({ length: 14 }, (_, i): V3 => [0.16 * Math.sin((i / 13) * 7), -0.5 + (i / 13) * 1.0, 0]), (t) => 0.075 * Math.sin(Math.PI * Math.min(0.96, Math.max(0.06, t))) + 0.01, (t) => gradasi('#ff8a3c', '#ffd06b', t), 26, 10);
export const nada = (): Geo => [part(bola(16, 12), '#7a55c4', { p: [-0.1, -0.34, 0], r: [0, 0, 0.4], s: [0.2, 0.15, 0.09] }), ...batang([0.07, -0.3, 0], [0.07, 0.4, 0], 0.036, '#7a55c4'), ...lekuk([[0.07, 0.4, 0], [0.2, 0.26, 0], [0.28, 0.06, 0]], 0.045, '#7a55c4', 12)];
