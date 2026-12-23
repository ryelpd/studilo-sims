import * as THREE from 'three';
import { gradasi, part, pipa, type Geo, type V3 } from './model';
import { lebur, lentur, ruas, type Jarak } from './lentur';

/* ============================================================================
 * The body with its two circuits (PRD §3.2), seen from the front. The heart is
 * drawn larger than it is. Every route is one closed loop; `u` runs from the
 * pumping ventricle (0) over the capillaries (0.42…0.58) to the atrium (1).
 * ========================================================================== */

const { max, min, sin, cos, PI } = Math;
export const HS = 0.235;
export const HP: V3 = [0.1, 4.52, 0.12];
const H = (x: number, y: number, z = 0): V3 => [HP[0] + x * HS, HP[1] + y * HS, HP[2] + z * HS];
export type DaerahId = 'paruA' | 'paruB' | 'kepala' | 'tanganA' | 'tanganB' | 'perut' | 'kakiA' | 'kakiB';
/** `a`: from the heart to the capillaries, `b`: back, `arah`: where the net bulges, `jauh`: how far. */
interface Rute { jalur: 'kecil' | 'besar'; a: V3[]; b: V3[]; arah: V3; jauh: number; sempit: number }
const LV: V3[] = [H(1.02, -1.0), H(0.86, -0.2), H(0.5, 0.62), H(0.0, 1.9, -0.4)];
const ATAS: V3[] = [...LV, H(-0.02, 3.0, -0.48)];
const TURUN: V3[] = [...ATAS, H(0.62, 3.44, -0.46), H(1.42, 2.86, -0.8), [0.42, 4.3, -0.28], [0.36, 3.72, -0.02], [0.31, 3.4, 0.08]];
const RA = H(-1.6, 1.05);
const DARI_ATAS: V3[] = [H(-1.74, 3.6), H(-1.68, 2.2), RA];
const DARI_BAWAH: V3[] = [[-0.27, 3.35, 0.08], H(-1.84, -2.6, -0.3), H(-1.8, -0.4, -0.2), RA];
const RV: V3[] = [H(-0.35, -1.1), H(-0.42, 0.1), H(-0.4, 1.05, 0.1), H(0.1, 2.0, 0.4)];
const LA = H(1.55, 1.45);
export const RUTE: Record<DaerahId, Rute> = {
  paruA: { jalur: 'kecil', a: [...RV, H(-0.8, 2.52, -1.0), [-0.42, 4.98, -0.02], [-0.72, 4.98, 0.14]], b: [[-0.7, 4.22, 0.14], [-0.45, 4.3, -0.12], [0.1, 4.55, -0.3], [0.55, 4.78, -0.2], LA], arah: [-1, 0, 0.12], jauh: 0.62, sempit: 0.9 },
  paruB: { jalur: 'kecil', a: [...RV, H(1.5, 2.56, 0.1), [0.7, 5.05, 0.1], [0.92, 4.98, 0.14]], b: [[0.94, 4.22, 0.14], [0.84, 4.46, 0.12], H(3.1, 1.2, -0.1), LA], arah: [1, 0, 0.12], jauh: 0.62, sempit: 0.9 },
  kepala: { jalur: 'besar', a: [...ATAS, H(0.5, 3.75, -0.44), [0.24, 5.65, 0.06], [0.27, 6.12, 0.1]], b: [[-0.27, 6.12, 0.1], [-0.26, 5.65, 0.06], ...DARI_ATAS], arah: [0, 1, 0.05], jauh: 0.72, sempit: 1.1 },
  tanganA: { jalur: 'besar', a: [...ATAS, H(-0.05, 4.0, -0.44), [-0.45, 5.6, 0.06], [-1.15, 5.52, 0.08], [-1.72, 5.05, 0.08], [-1.92, 4.3, 0.08], [-2.02, 3.7, 0.1]], b: [[-1.72, 3.7, 0.1], [-1.64, 4.3, 0.08], [-1.42, 4.95, 0.08], [-0.98, 5.32, 0.08], [-0.42, 5.4, 0.08], ...DARI_ATAS], arah: [0, -1, 0.05], jauh: 0.72, sempit: 0.9 },
  tanganB: { jalur: 'besar', a: [...ATAS, H(0.62, 3.44, -0.46), H(1.12, 4.0, -0.44), [0.72, 5.62, 0.06], [1.2, 5.52, 0.08], [1.72, 5.05, 0.08], [1.92, 4.3, 0.08], [2.02, 3.7, 0.1]], b: [[1.72, 3.7, 0.1], [1.64, 4.3, 0.08], [1.42, 4.95, 0.08], [1.02, 5.34, 0.1], [0.4, 5.48, 0.14], [-0.12, 5.44, 0.1], ...DARI_ATAS], arah: [0, -1, 0.05], jauh: 0.72, sempit: 0.9 },
  perut: { jalur: 'besar', a: [...TURUN, [0.52, 3.2, 0.14], [0.72, 3.06, 0.18]], b: [[-0.72, 3.06, 0.18], [-0.5, 3.2, 0.14], ...DARI_BAWAH], arah: [0, -1, 0.12], jauh: 0.66, sempit: 0.62 },
  kakiA: { jalur: 'besar', a: [...TURUN, [0.24, 2.85, 0.06], [-0.2, 2.5, 0.04], [-0.5, 2.0, 0.06], [-0.55, 1.5, 0.08], [-0.55, 1.05, 0.1]], b: [[-0.88, 1.05, 0.1], [-0.88, 1.5, 0.08], [-0.82, 2.1, 0.06], [-0.6, 2.62, 0.06], ...DARI_BAWAH], arah: [0, -1, 0.05], jauh: 0.66, sempit: 0.9 },
  kakiB: { jalur: 'besar', a: [...TURUN, [0.42, 2.75, 0.06], [0.76, 2.2, 0.06], [0.87, 1.5, 0.08], [0.88, 1.05, 0.1]], b: [[0.55, 1.05, 0.1], [0.53, 1.5, 0.08], [0.42, 2.1, 0.06], [0.02, 2.62, 0.1], [-0.2, 2.95, 0.1], ...DARI_BAWAH], arah: [0, -1, 0.05], jauh: 0.66, sempit: 0.9 },
};
export const DAERAH = Object.keys(RUTE) as DaerahId[];
/** The parts of the ways that lie in the heart itself; no tube is drawn there. */
const DI_JANTUNG = { kecil: { a: 4, b: 1 }, besar: { a: 6, b: 2 } };
const kurva = (p: V3[]) => new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q)), false, 'centripetal');
const K = Object.fromEntries(DAERAH.map((d) => [d, { a: kurva(RUTE[d].a), b: kurva(RUTE[d].b) }])) as Record<DaerahId, { a: THREE.CatmullRomCurve3; b: THREE.CatmullRomCurve3 }>;
export const HELAI = 6;
/** Hair-thin vessel number h of a net, s = 0…1 from the artery to the vein. */
export function helai(d: DaerahId, h: number, s: number, out: THREE.Vector3): THREE.Vector3 {
  const r = RUTE[d];
  const [p, q] = [r.a[r.a.length - 1], r.b[0]];
  const k = (h + 0.55) / HELAI;
  const j = r.jauh * k * sin(PI * s) ** 0.72;
  // the outer ones bulge sideways too
  const buka = 0.32 * k * sin(2 * PI * s) * r.sempit;
  const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
  const l = Math.hypot(dx, dy);
  const riak = 0.035 * sin(s * 15 + h * 2.3) * sin(PI * s);
  return out.set(p[0] + dx * s + r.arah[0] * j - (dx / l) * buka + r.arah[1] * riak, p[1] + dy * s + r.arah[1] * j - (dy / l) * buka + r.arah[0] * riak, p[2] + (q[2] - p[2]) * s + 0.1 * sin(PI * s) * cos(h * 1.9));
}
export const [KA, KB] = [0.42, 0.58];
/** Place of a cell on its loop. */
export function diTubuh(d: DaerahId, u: number, h: number, out: THREE.Vector3): THREE.Vector3 {
  if (u < KA) return K[d].a.getPointAt(max(0, u / KA), out);
  if (u < KB) return helai(d, h, (u - KA) / (KB - KA), out);
  return K[d].b.getPointAt(min(1, (u - KB) / (1 - KB)), out);
}
const MERAH = '#f0564e', BIRU = '#4b82ee', UNGU = '#a464b8';
/** All tubes of one circuit. */
export const pembuluhTubuh = (jalur: 'kecil' | 'besar') => (): Geo => DAERAH.filter((d) => RUTE[d].jalur === jalur).flatMap((d) => {
  const r = RUTE[d];
  const [pergi, pulang] = jalur === 'besar' ? [MERAH, BIRU] : [BIRU, MERAH];
  const potong = DI_JANTUNG[jalur];
  const rb = (n: number) => (d === 'perut' || n > 8 ? 0.062 : 0.078);
  const net = Array.from({ length: HELAI }, (_, h) => pipa(Array.from({ length: 15 }, (_, i) => helai(d, h, i / 14, new THREE.Vector3()).toArray() as V3), () => 0.02, (s) => (s < 0.5 ? gradasi(pergi, UNGU, s * 2) : gradasi(UNGU, pulang, s * 2 - 1)), 40, 7)).flat();
  return [...pipa(r.a.slice(potong.a - 1), () => rb(r.a.length), () => pergi, 60, 14), ...pipa(r.b.slice(0, r.b.length - potong.b), () => rb(r.b.length), () => pulang, 60, 14), ...net];
});
/** The figure behind it, a shallow relief. */
export const badan = (): Geo => {
  const l: Jarak[] = [
    ruas([0, 6.62, 0], [0, 6.5, 0], 0.68, 0.62), ruas([0, 6.0, 0], [0, 5.5, 0], 0.34, 0.42), ruas([-1.05, 5.12, 0], [1.05, 5.12, 0], 0.62, 0.62), ruas([-0.72, 4.8, 0], [-0.5, 3.2, 0], 0.86, 0.72), ruas([0.72, 4.8, 0], [0.5, 3.2, 0], 0.86, 0.72), ruas([-0.4, 2.85, 0], [0.4, 2.85, 0], 0.82, 0.82),
    ...[-1, 1].flatMap((k) => [ruas([k * 1.42, 5.12, 0], [k * 1.86, 3.9, 0], 0.5, 0.36), ruas([k * 1.86, 3.9, 0], [k * 1.9, 3.15, 0], 0.36, 0.33), ruas([k * 0.66, 2.6, 0], [k * 0.72, 1.3, 0], 0.62, 0.44), ruas([k * 0.72, 1.3, 0], [k * 0.72, 0.42, 0], 0.44, 0.34), ruas([k * 0.76, 0.28, 0], [k * 0.86, 0.24, 0], 0.24, 0.24)]),
  ];
  const f: Jarak = (x, y, z) => { let d = 9; for (const q of l) d = lebur(d, q(x, y, z * 3.4), 0.16); return d * 0.55; };
  return [part(lentur(f, [-2.4, -0.05, -0.36], [2.4, 7.45, 0.36], 0.075), (v) => gradasi('#fbe3cf', '#efc4a4', min(1, max(0, 0.55 - v.z * 2.6))), { p: [0, 0, -0.42] })];
};
/** Lungs around the nets of the small circuit. */
export const paruTubuh = (): Geo => [-1, 1].map((k) => {
  const c = k < 0 ? -0.96 : 1.16;
  const f: Jarak = (x, y, z) => { const d = lebur(ruas([c - k * 0.1, 5.12, 0], [c + k * 0.02, 4.4, 0], 0.26, 0.44)(x, y, z * 1.7), ruas([c - k * 0.08, 4.2, 0], [c + k * 0.12, 4.12, 0], 0.34, 0.3)(x, y, z * 1.7), 0.2); return d * 0.7; };
  return part(lentur(f, [c - 0.7, 3.6, -0.4], [c + 0.7, 5.6, 0.4], 0.055), (v) => gradasi('#ffb3b0', '#f58d92', 0.5 + 0.5 * sin(v.x * 9 + v.y * 7)), { p: [0, 0, 0.02] });
});
export const tubuhKaki = (): Geo => [part(new THREE.CylinderGeometry(1.75, 1.85, 0.22, 56), '#a8743f', { p: [0, 0.11, -0.2], s: [1, 1, 0.62] }), part(new THREE.CylinderGeometry(1.68, 1.68, 0.05, 56), '#c4925a', { p: [0, 0.23, -0.2], s: [1, 1, 0.62] })];
