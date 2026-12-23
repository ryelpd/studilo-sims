import * as THREE from 'three';
import { gradasi, part, type Geo, type V3 } from './model';
import { lebur, lentur, ruas, type Jarak } from './lentur';
import { lenturkan } from './alatlab';
import type { BagianId, RuangId } from '../../math/darah';

/* ============================================================================
 * The heart, cut open from the front (PRD §3.1). We look at somebody: the right
 * side of the heart is on our left. Four rooms are carved out of one muscle;
 * around the left ventricle it is thickest. One field presses the rooms
 * together, so that walls, valves and blood always move as one.
 * ========================================================================== */

const { abs, exp, hypot, max, min, sin } = Math;
const lembut = (a: number, b: number, x: number) => { const u = max(0, min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const smax = (a: number, b: number, k: number) => -lebur(-a, -b, k);
const bercak = (x: number, y: number, z: number, k: number) => sin(x * k + 1.7 * sin(y * k * 0.7)) * sin(y * k * 1.1 + z * k) * 0.5 + 0.5;
const [V, W] = [new THREE.Vector3(), new THREE.Vector3()];

/* ------------------------------------------------- the rooms */
const Z = -0.06;
const gabungan = (l: Jarak[], k: number): Jarak => (x, y, z) => { let d = l[0](x, y, z); for (let i = 1; i < l.length; i++) d = lebur(d, l[i](x, y, z), k); return d; };
export const RUANG: Record<RuangId, Jarak> = {
  serambiKanan: ruas([-1.66, 1.62, Z], [-1.56, 0.86, Z], 0.6, 0.6),
  bilikKanan: gabungan([ruas([-0.92, -0.3, Z], [0.02, -2.0, Z], 0.6, 0.17), ruas([-0.5, -0.6, Z], [-0.42, 0.42, Z], 0.46, 0.33)], 0.2),
  serambiKiri: ruas([1.3, 1.56, Z], [1.86, 1.42, Z], 0.52, 0.5),
  bilikKiri: ruas([0.98, -0.2, Z], [1.1, -2.02, Z], 0.62, 0.24),
};
const DINDING: Record<RuangId, number> = { serambiKanan: 0.15, bilikKanan: 0.23, serambiKiri: 0.17, bilikKiri: 0.52 };
export const NAMA = Object.keys(RUANG) as RuangId[];

/* ------------------------------------------------- the valves */
export type KatupId = 'trikuspid' | 'mitral' | 'paru' | 'aorta';
export interface Cincin { p: V3; /** where the blood goes */ d: [number, number]; r: number; l: number; bulan: boolean; /** tips of the small muscles that hold the threads */ tali?: V3[] }
const arah = (x: number, y: number): [number, number] => { const l = hypot(x, y); return [x / l, y / l]; };
export const KATUP: Record<KatupId, Cincin> = {
  trikuspid: { p: [-1.24, 0.3, Z], d: arah(0.5, -0.72), r: 0.43, l: 0.5, bulan: false, tali: [[-0.86, -1.12, -0.26], [-0.44, -1.1, -0.3]] },
  mitral: { p: [1.3, 0.7, Z], d: arah(-0.22, -0.9), r: 0.42, l: 0.5, bulan: false, tali: [[0.78, -1.02, -0.3], [1.32, -1.02, -0.3]] },
  paru: { p: [-0.42, 0.82, Z], d: arah(0.06, 1), r: 0.33, l: 0.36, bulan: true },
  aorta: { p: [0.5, 0.62, Z], d: arah(-0.36, 0.9), r: 0.32, l: 0.35, bulan: true },
};
const lubangKatup = Object.values(KATUP).map(({ p, d, r }) => ruas([p[0] - d[0] * 0.34, p[1] - d[1] * 0.34, p[2]], [p[0] + d[0] * 0.3, p[1] + d[1] * 0.3, p[2]], r, r));

/* ------------------------------------------------- the vessels */
type PembuluhJ = 'aorta' | 'arteriParu' | 'venaKava' | 'venaParu';
interface Pipa { jalan: V3[]; r: number; t: number; /** open end is cut off flat */ ujung: V3 }
const P = (jalan: V3[], r: number, t: number): Pipa => ({ jalan, r, t, ujung: jalan[jalan.length - 1] });
export const PIPA: Record<PembuluhJ, Pipa[]> = {
  aorta: [
    P([[0.62, 0.36, Z], [0.42, 0.84, -0.12], [0.12, 1.5, -0.4], [-0.06, 2.3, -0.5], [0.06, 3.0, -0.48], [0.52, 3.44, -0.46], [1.08, 3.34, -0.56], [1.42, 2.86, -0.8], [1.5, 2.3, -1.0]], 0.33, 0.12),
    P([[0.12, 3.1, -0.48], [0.0, 3.6, -0.46], [-0.06, 4.02, -0.44]], 0.13, 0.07), P([[0.52, 3.4, -0.46], [0.52, 3.72, -0.44], [0.54, 4.08, -0.42]], 0.13, 0.07), P([[0.94, 3.36, -0.52], [1.04, 3.7, -0.48], [1.14, 4.0, -0.46]], 0.13, 0.07),
  ],
  arteriParu: [
    P([[-0.43, 0.6, Z], [-0.4, 1.05, 0.06], [-0.22, 1.55, 0.32], [0.16, 2.04, 0.4], [0.72, 2.36, 0.3], [1.5, 2.56, 0.08], [2.6, 2.7, -0.05]], 0.32, 0.09),
    P([[0.2, 2.06, 0.2], [-0.2, 2.42, -0.5], [-0.8, 2.52, -1.06], [-1.6, 2.5, -1.06], [-2.7, 2.42, -0.8]], 0.27, 0.09),
  ],
  venaKava: [P([[-1.64, 1.4, Z], [-1.68, 2.2, Z], [-1.72, 2.9, -0.08], [-1.76, 3.7, -0.1]], 0.32, 0.07), P([[-1.64, 0.9, Z], [-1.78, 0.1, -0.2], [-1.84, -1.0, -0.3], [-1.84, -2.8, -0.3]], 0.32, 0.07)],
  venaParu: [P([[1.86, 1.62, Z], [2.4, 1.78, -0.12], [3.2, 1.98, -0.14]], 0.21, 0.07), P([[1.86, 1.24, Z], [2.4, 1.14, -0.12], [3.2, 0.98, -0.14]], 0.21, 0.07)],
};
const sampel = (p: V3[], n: number) => new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q)), false, 'centripetal').getSpacedPoints(n).map((q) => q.toArray() as V3);
/** Distance to the axis of a pipe and the depth of that axis there. */
function sumbu(p: Pipa): (x: number, y: number, z: number) => [number, number] {
  const s = sampel(p.jalan, p.jalan.length * 3);
  const kotak = new THREE.Box3().setFromPoints(s.map((q) => V.clone().set(...q))).expandByScalar(p.r + 0.4);
  return (x, y, z) => {
    if (x < kotak.min.x || x > kotak.max.x || y < kotak.min.y || y > kotak.max.y) return [9, 0];
    let [d, zc] = [9, 0];
    for (let i = 0; i < s.length - 1; i++) {
      const [a, b] = [s[i], s[i + 1]];
      const [ex, ey, ez] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const t = max(0, min(1, ((x - a[0]) * ex + (y - a[1]) * ey + (z - a[2]) * ez) / (ex * ex + ey * ey + ez * ez)));
      const l = hypot(x - a[0] - ex * t, y - a[1] - ey * t, z - a[2] - ez * t);
      if (l < d) [d, zc] = [l, a[2] + ez * t];
    }
    return [d, zc];
  };
}
const SUMBU = Object.fromEntries((Object.keys(PIPA) as PembuluhJ[]).map((k) => [k, PIPA[k].map((p) => ({ p, f: sumbu(p) }))])) as Record<PembuluhJ, Array<{ p: Pipa; f: ReturnType<typeof sumbu> }>>;
const lumen = (k: PembuluhJ, x: number, y: number, z: number) => { let d = 9; for (const { p, f } of SUMBU[k]) d = min(d, f(x, y, z)[0] - p.r); return d; };

/* ------------------------------------------------- how it presses */
const KUAT: Record<RuangId, number> = { serambiKanan: 0.17, serambiKiri: 0.15, bilikKanan: 0.2, bilikKiri: 0.21 };
const BESAR: Record<RuangId, number> = { serambiKanan: 0.6, serambiKiri: 0.5, bilikKanan: 0.45, bilikKiri: 0.5 };
/** Movement of the point (x, y, z) when the two upper (`atas`) or the two lower rooms press with full strength. */
export function desak(x: number, y: number, z: number, atas: boolean, out: THREE.Vector3): THREE.Vector3 {
  out.set(0, 0, 0);
  const e = 0.03;
  for (const k of NAMA) {
    if (k.startsWith('serambi') !== atas) continue;
    const f = RUANG[k];
    const d = f(x, y, z);
    if (d > 1.4) continue;
    const w = KUAT[k] * (d > 0 ? exp(-d / 0.34) : max(0, 1 + d / BESAR[k]));
    W.set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize();
    out.addScaledVector(W, -w);
  }
  // the cut face stays flat; the floor between the rooms sinks towards the tip
  out.z *= lembut(0, -0.4, z);
  if (!atas) out.y -= 0.1 * exp(-(((y - 0.45) / 0.6) ** 2)) * lembut(2.4, 1.2, abs(x));
  return out;
}
/** `tambah`: vessels that leave the heart swell with every beat. */
const berdenyut = (g: THREE.BufferGeometry, tambah = 0) => lenturkan(g, [(v) => desak(v.x, v.y, v.z, true, new THREE.Vector3()), (v, n) => { const o = desak(v.x, v.y, v.z, false, new THREE.Vector3()); return tambah ? o.multiplyScalar(lembut(2, 0.8, v.y)).addScaledVector(n, tambah) : o; }]);

/* ------------------------------------------------- the muscle, parted into its rooms */
/** Flesh that carries the valves, and the tip that both ventricles share. */
const massa = [ruas([-1.1, 0.42, -0.42], [1.4, 0.82, -0.42], 0.5, 0.5), ruas([0.3, -1.5, -0.4], [0.8, -2.0, -0.4], 0.5, 0.46)];
const isiRuang: Jarak = (x, y, z) => { let d = 9; for (const k of NAMA) d = min(d, RUANG[k](x, y, z)); for (const f of lubangKatup) d = lebur(d, f(x, y, z), 0.06); return d; };
const papiler = [ruas([-0.9, -1.0, -0.26], [-0.66, -1.72, -0.4], 0.075, 0.16), ruas([-0.42, -1.0, -0.32], [-0.2, -1.7, -0.42], 0.07, 0.14), ruas([0.78, -0.95, -0.32], [0.84, -1.9, -0.44], 0.09, 0.2), ruas([1.33, -0.95, -0.32], [1.34, -1.9, -0.44], 0.09, 0.2)];
const WR: Record<RuangId, [string, string]> = { serambiKanan: ['#8fb2f0', '#6f98e6'], bilikKanan: ['#84a9ee', '#6590e2'], serambiKiri: ['#f59a94', '#ec7d77'], bilikKiri: ['#f28d87', '#e66d68'] };
/** One mesh; `aRuang` says how much a corner belongs to each of the four rooms. */
export function otot(): THREE.BufferGeometry {
  const semua: Jarak = (x, y, z) => { let d = 9; for (const k of NAMA) d = lebur(d, RUANG[k](x, y, z) - DINDING[k], 0.36); for (const q of massa) d = lebur(d, q(x, y, z), 0.3); return d; };
  const jal = (x: number, y: number, z: number) => 0.035 * sin(x * 13 + y * 5) * sin(y * 11 - x * 4 + z * 9) * lembut(-0.2, -0.7, y);
  const f: Jarak = (x, y, z) => {
    const m = max(semua(x, y, z), z);
    if (m > 0.3) return m;
    let c = isiRuang(x, y, z) + jal(x, y, z);
    for (const q of papiler) c = smax(c, -q(x, y, z), 0.06);
    for (const k of ['aorta', 'arteriParu', 'venaKava', 'venaParu'] as const) c = min(c, lumen(k, x, y, z) - 0.045);
    return smax(m, -c, 0.08);
  };
  const g = part(lentur(f, [-2.6, -2.95, -1.3], [2.7, 2.5, 0.12], 0.05), (v) => {
    let [k, d] = [NAMA[0], 9];
    for (const q of NAMA) { const l = RUANG[q](v.x, v.y, v.z); if (l < d) [k, d] = [q, l]; }
    const c = isiRuang(v.x, v.y, v.z);
    const di = lembut(0.13, 0.05, c);
    const dalam = gradasi(...WR[k], bercak(v.x, v.y, v.z, 6));
    const luar = gradasi('#d4544d', '#b93f3c', bercak(v.x, v.y, v.z, 5));
    const daging = gradasi('#ec8a7f', '#e0766b', 0.5 * bercak(v.x * 0.6, v.y * 2.2, 0, 7) + 0.5 * bercak(v.x, v.y, 3, 3));
    return gradasi(gradasi(luar, dalam, di), gradasi(daging, '#ffdcd3', lembut(0.14, 0.04, c)), lembut(-0.13, -0.03, v.z));
  });
  const p = g.attributes.position;
  const w = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]; NAMA.forEach((k, j) => (w[i * 4 + j] = lembut(0.17, 0.07, RUANG[k](x, y, z)) * lembut(0.0, -0.07, z))); }
  g.setAttribute('aRuang', new THREE.BufferAttribute(w, 4));
  return berdenyut(g);
}
/** One vessel with its branches: a pipe that is open towards us. */
const WP: Record<PembuluhJ, [string, string, string]> = { aorta: ['#e2574f', '#f7a49e', '#ffe6de'], arteriParu: ['#4f7fe0', '#a9c5f7', '#e6efff'], venaKava: ['#5b84d6', '#a4bff0', '#e6efff'], venaParu: ['#e8706a', '#f8b3ad', '#ffe6de'] };
export const pipaJantung = (k: PembuluhJ) => (): THREE.BufferGeometry => {
  const l = SUMBU[k];
  const kotak = new THREE.Box3().setFromPoints(PIPA[k].flatMap((p) => p.jalan.map((q) => new THREE.Vector3(...q)))).expandByScalar(0.52);
  // the free end is cut straight across
  const akhir = PIPA[k].map((p) => { const n = p.jalan.length; const a = new THREE.Vector3(...p.jalan[n - 1]); return { a, d: a.clone().sub(new THREE.Vector3(...p.jalan[n - 2])).normalize() }; });
  const f: Jarak = (x, y, z) => {
    let [luar, dalam] = [9, 9];
    l.forEach(({ p, f: s }, i) => {
      const [d, zc] = s(x, y, z);
      if (d > p.r + 0.4) { luar = min(luar, d - p.r - p.t); return; }
      const { a, d: n } = akhir[i];
      const lewat = hypot(x - a.x, y - a.y, z - a.z) < 0.9 ? (x - a.x) * n.x + (y - a.y) * n.y + (z - a.z) * n.z : -9;
      luar = lebur(luar, max(d - p.r - p.t, z - zc - 0.09, lewat), 0.05);
      dalam = min(dalam, d - p.r);
    });
    for (const q of NAMA) dalam = min(dalam, RUANG[q](x, y, z));
    return smax(luar, -dalam, 0.02);
  };
  const [w0, w1, w2] = WP[k];
  return berdenyut(part(lentur(f, kotak.min.toArray() as V3, kotak.max.toArray() as V3, 0.046), (v) => {
    let [d, t, zc] = [9, 0, 0];
    for (const { p, f: s } of l) { const [e, z] = s(v.x, v.y, v.z); if (e - p.r < d) [d, t, zc] = [e - p.r, p.t, z]; }
    const muka = lembut(-0.03, 0.05, v.z - zc);
    if (muka > 0) return gradasi(d < t * 0.5 ? w1 : w0, w2, muka);
    return d < t * 0.5 ? w1 : gradasi(w0, w1, 0.25 * bercak(v.x, v.y, v.z, 6));
  }), k === 'aorta' || k === 'arteriParu' ? 0.035 : 0);
};

/* ------------------------------------------------- the way of the blood */
interface Rute { s: number[]; k: THREE.CatmullRomCurve3 }
const rute = (l: Array<[number, V3]>): Rute => ({ s: l.map(([s]) => s), k: new THREE.CatmullRomCurve3(l.map(([, p]) => new THREE.Vector3(...p)), false, 'centripetal') });
const KANAN: Array<[number, V3]> = [[0.36, [-1.58, 1.12, Z]], [0.51, [-1.24, 0.3, Z]], [0.59, [-0.84, -0.42, Z]], [0.66, [-0.5, -0.9, Z]], [0.71, [-0.42, 0.1, Z]], [0.75, [-0.42, 0.82, Z]], [0.79, [-0.28, 1.42, 0.26]], [0.84, [0.16, 2.04, 0.4]]];
const KIRI: Array<[number, V3]> = [[0.36, [1.5, 1.42, Z]], [0.51, [1.3, 0.7, Z]], [0.59, [1.08, -0.2, Z]], [0.66, [1.0, -0.85, Z]], [0.71, [0.74, 0.1, Z]], [0.75, [0.5, 0.62, Z]], [0.79, [0.2, 1.34, -0.32]], [0.84, [-0.05, 2.2, -0.48]], [0.9, [0.12, 3.1, -0.48]], [0.94, [0.8, 3.44, -0.48]], [0.97, [1.42, 2.86, -0.78]], [1, [1.5, 2.4, -0.98]]];
/** Two ways into and two ways out of the right side, two ways into the left side. */
export const RUTE: { kanan: Rute[]; kiri: Rute[] } = {
  kanan: [
    rute([[0, [-1.76, 3.62, -0.1]], [0.17, [-1.69, 2.3, Z]], ...KANAN, [0.91, [0.9, 2.42, 0.24]], [1, [2.55, 2.7, -0.04]]]),
    rute([[0, [-1.84, -2.7, -0.3]], [0.17, [-1.84, -1.1, -0.28]], [0.28, [-1.76, 0.2, -0.16]], ...KANAN, [0.89, [-0.3, 2.46, -0.62]], [0.94, [-1.2, 2.52, -1.06]], [1, [-2.65, 2.42, -0.82]]]),
  ],
  kiri: [rute([[0, [3.15, 1.97, -0.14]], [0.17, [2.4, 1.78, -0.12]], ...KIRI]), rute([[0, [3.15, 0.99, -0.14]], [0.17, [2.4, 1.14, -0.12]], ...KIRI])],
};
export function diRute({ s, k }: Rute, w: number, out: THREE.Vector3) {
  let i = 0;
  while (i < s.length - 2 && w > s[i + 1]) i++;
  return k.getPoint((i + max(0, min(1, (w - s[i]) / (s[i + 1] - s[i])))) / (s.length - 1), out);
}
/** Room around the way at `w`. */
export const lebarDi = (w: number) => 0.17 + 0.24 * exp(-(((w - 0.34) / 0.08) ** 2)) + 0.2 * exp(-(((w - 0.655) / 0.05) ** 2));
/** Stretches of the way that the arrows show for every part: [side, route, from, to]. */
export const PANAH: Record<BagianId, Array<['kanan' | 'kiri', 0 | 1, number, number]>> = {
  serambiKanan: [['kanan', 0, 0.06, 0.29], ['kanan', 1, 0.1, 0.32], ['kanan', 0, 0.41, 0.58]],
  bilikKanan: [['kanan', 0, 0.43, 0.6], ['kanan', 0, 0.685, 0.83]],
  serambiKiri: [['kiri', 0, 0.03, 0.27], ['kiri', 1, 0.03, 0.27], ['kiri', 0, 0.41, 0.57]],
  bilikKiri: [['kiri', 0, 0.43, 0.6], ['kiri', 0, 0.69, 0.83]],
  katup: [['kanan', 0, 0.42, 0.59], ['kiri', 0, 0.42, 0.59], ['kanan', 0, 0.7, 0.8], ['kiri', 0, 0.7, 0.8]],
  aorta: [['kiri', 0, 0.76, 0.87], ['kiri', 0, 0.885, 0.965]],
  arteriParu: [['kanan', 0, 0.755, 0.85], ['kanan', 0, 0.87, 0.98]],
  venaKava: [['kanan', 0, 0.02, 0.26], ['kanan', 1, 0.03, 0.26]],
  venaParu: [['kiri', 0, 0.02, 0.24], ['kiri', 1, 0.02, 0.24]],
};
/** Middle and size of what the finger can touch. */
export const RABA: Array<[BagianId, number, number, number, number]> = [
  ['serambiKanan', -1.62, 1.2, 1.2, 1.3], ['bilikKanan', -0.5, -0.9, 1.1, 1.7], ['serambiKiri', 1.6, 1.46, 1.2, 1.0], ['bilikKiri', 1.04, -1.0, 1.1, 1.9],
  ['katup', -1.24, 0.24, 0.8, 0.5], ['katup', 1.32, 0.62, 0.8, 0.5], ['aorta', 0.3, 3.2, 1.5, 0.9], ['aorta', -0.1, 2.6, 0.6, 0.7], ['arteriParu', 1.5, 2.55, 1.9, 0.6], ['arteriParu', -0.25, 1.4, 0.8, 0.8], ['arteriParu', -2.35, 2.45, 0.6, 0.6],
  ['venaKava', -1.72, 2.9, 0.8, 1.5], ['venaKava', -1.84, -1.4, 0.8, 2.6], ['venaParu', 2.7, 1.86, 0.9, 0.5], ['venaParu', 2.7, 1.08, 0.9, 0.5],
];
export const geoTali = (): Geo => [part(new THREE.CylinderGeometry(0.012, 0.012, 1, 6).translate(0, 0.5, 0), '#fff3e6')];
