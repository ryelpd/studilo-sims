import * as THREE from 'three';
import { batang, bola, gradasi, lekuk, part, type Geo, type V3 } from './model';
import { lebur, lentur, ruas, type Jarak } from './lentur';
import type { GangguanId, TempatId } from '../../math/napas';

/* ============================================================================
 * What the magnifier shows (PRD §3.1, §3.3): four places of the airway, cut
 * open, healthy or ill. All of them about 4.4 wide, middle at the origin, cut
 * face towards the child at z ≈ 0.1.
 * ========================================================================== */

const { abs, atan2, cos, exp, hypot, max, min, sin, sqrt, PI } = Math;
const lembut = (a: number, b: number, x: number) => { const u = max(0, min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const smax = (a: number, b: number, k: number) => -lebur(-a, -b, k);
const acak = (i: number) => { const v = sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };
export type Keadaan = 'sehat' | GangguanId;

/* ------------------------------------------------- 1. alveoli */
const MUKA = 0.1;
const DUKTUS: [V3, V3] = [[0, 2.9, -0.1], [0, 0.2, -0.1]];
const kantung = (k: Keadaan): Array<[number, number, number]> => (k === 'emfisema' ? [[-0.72, 0.16, 0.98], [0.82, 0.3, 0.86], [0.12, -0.72, 0.9]] : [...[0, 1, 2, 3, 4, 5, 6].map((i): [number, number, number] => { const a = PI * 0.79 + (i / 6) * PI * 1.42; return [cos(a) * 1.1, sin(a) * 1.1 - 0.02, 0.56]; }), [0, 0, 0.72]]);
const rongga = (k: Keadaan): Jarak => {
  const q = kantung(k);
  const d = ruas(DUKTUS[0], DUKTUS[1], 0.3, 0.34);
  return (x, y, z) => { let r = d(x, y, z); for (const [a, b, c] of q) r = lebur(r, hypot(x - a, y - b, z + 0.12) - c, 0.07); return r; };
};
const LUARAN = new Map<Keadaan, THREE.CatmullRomCurve3>();
/** The way of the blood: from the upper left around all the sacs to the upper right. */
export function kapiler(k: Keadaan) {
  let c = LUARAN.get(k);
  if (c) return c;
  const f = rongga(k);
  const p: THREE.Vector3[] = [new THREE.Vector3(-1.5, 2.7, MUKA)];
  for (let i = 0; i <= 40; i++) {
    const a = PI * 0.74 + (i / 40) * PI * 1.52;
    let r = 2.6;
    for (let n = 0; n < 40; n++) r -= max(0.004, (f(cos(a) * r, sin(a) * r - 0.02, -0.12) - 0.27) * 0.8);
    p.push(new THREE.Vector3(cos(a) * r, sin(a) * r - 0.02, MUKA));
  }
  p.push(new THREE.Vector3(1.5, 2.7, MUKA));
  // a vessel does not follow every dent
  for (let n = 0; n < 2; n++) for (let i = 2; i < p.length - 2; i++) p[i] = p[i].clone().multiplyScalar(0.5).addScaledVector(p[i - 1], 0.25).addScaledVector(p[i + 1], 0.25);
  LUARAN.set(k, (c = new THREE.CatmullRomCurve3(p, false, 'centripetal')));
  return c;
}
export const MARUN = '#7d3f63';
export const MERAH = '#e2443f';
/** Share of the vessel in which the blood takes up oxygen. */
const tukar = (u: number) => lembut(0.16, 0.8, u);
export const alveolus = (k: Keadaan) => (): Geo => {
  const f = rongga(k);
  const radang = k === 'pneumonia' ? 1 : k === 'tbc' ? 0.45 : 0;
  const rusak = k === 'emfisema';
  const dinding: Jarak = (x, y, z) => {
    const l = f(x, y, z);
    if (l > 0.35) return l - 0.08;
    // broken walls leave stumps behind
    const sisa = rusak ? min(ruas([-0.02, 0.86, -0.7], [0.1, 0.42, -0.5], 0.07, 0.035)(x, y, z), ruas([-0.5, -0.86, -0.6], [-0.3, -0.42, -0.5], 0.07, 0.03)(x, y, z), ruas([1.05, -0.62, -0.5], [0.66, -0.4, -0.5], 0.07, 0.03)(x, y, z)) : 9;
    return smax(min(smax(l - 0.085 + 0.02 * radang * sin(x * 17) * sin(y * 15), -l, 0.02), sisa), z - MUKA, 0.03);
  };
  const [luar, dalam, tepi] = rusak ? ['#a58f8a', '#8a7672', '#cfbdb4'] : radang === 1 ? ['#e0696a', '#e57c78', '#ffc2b5'] : ['#f0a3a3', '#f6bcb8', '#ffe6df'];
  const out: Geo = [part(lentur(dinding, [-2.0, -2.0, k === 'emfisema' ? -1.3 : -1.0], [2.0, 2.95, 0.24], 0.052), (v) => {
    const l = f(v.x, v.y, v.z);
    const muka = lembut(MUKA - 0.07, MUKA - 0.02, v.z);
    let c = gradasi(l < 0.03 ? dalam : luar, tepi, muka);
    if (rusak) c = gradasi(c, '#3b3231', lembut(0.35, 0.85, sin(v.x * 5.1 + 1) * sin(v.y * 4.3) + 0.5 * sin(v.x * 11 + v.y * 9)) * 0.85);
    return c;
  })];
  // the capillary, open at the front so that the blood cells can be followed
  const q = kapiler(k);
  const n = 64;
  const t = q.getSpacedPoints(n);
  const jauh = (x: number, y: number) => { let [d, u] = [9, 0]; for (let i = 0; i < n; i++) { const [a, b] = [t[i], t[i + 1]]; const [ex, ey] = [b.x - a.x, b.y - a.y]; const s = max(0, min(1, ((x - a.x) * ex + (y - a.y) * ey) / (ex * ex + ey * ey))); const l = hypot(x - a.x - ex * s, y - a.y - ey * s); if (l < d) [d, u] = [l, (i + s) / n]; } return [d, u] as const; };
  const simpan = new Map<number, readonly [number, number]>();
  const J = (x: number, y: number) => { const i = Math.round((x + 9) * 2048) * 65536 + Math.round((y + 9) * 2048); let r = simpan.get(i); if (!r) simpan.set(i, (r = jauh(x, y))); return r; };
  out.push(part(lentur((x, y, z) => { const [d] = J(x, y); if (d > 0.4) return d - 0.2; const r = hypot(d, z - MUKA + 0.02); return smax(abs(r - 0.165) - 0.028, z - MUKA - 0.01, 0.015); }, [-2.4, -2.3, -0.2], [2.4, 2.85, 0.2], 0.042), (v) => { const [d, u] = J(v.x, v.y); return gradasi(gradasi(MARUN, MERAH, tukar(u)), '#ffffff', 0.12 + 0.3 * lembut(0.1, 0.2, d) * lembut(MUKA - 0.06, MUKA, v.z)); }));
  if (k === 'pneumonia') {
    const isi = kantung(k).map(([, b, c], i) => b - c + c * 2 * [0.62, 0.7, 0.78, 0.86, 0.7, 0.6, 0.5, 0.52][i]);
    const cair: Jarak = (x, y, z) => { let r = 9; kantung(k).forEach(([a, b, c], i) => { r = lebur(r, smax(hypot(x - a, y - b, z + 0.12) - c + 0.02, y - isi[i] - 0.02 * sin(x * 9), 0.05), 0.05); }); return smax(r, z - MUKA + 0.03, 0.03); };
    out.push(part(lentur(cair, [-1.8, -1.8, -0.8], [1.8, 0.95, 0.2], 0.05), (v) => gradasi('#e8d67a', '#c9b24c', lembut(0.4, -1.6, v.y))));
    for (let i = 0; i < 16; i++) { const [a, b, c] = kantung(k)[i % 8]; out.push(part(bola(10, 8), i % 3 ? '#fbf6df' : '#9cc26a', { p: [a + (acak(i) - 0.5) * c, b - c * 0.35 - acak(i + 40) * c * 0.3, MUKA - 0.01], s: 0.05 + 0.03 * acak(i + 9) })); }
  }
  if (k === 'tbc') {
    for (const [x, y, r] of [[-0.62, 0.62, 0.3], [0.62, -0.5, 0.36], [-0.5, -0.78, 0.24], [0.86, 0.62, 0.22]]) {
      out.push(part(bola(28, 20), (v) => (v.z > 0.75 ? '#fbf0c4' : v.z > 0.55 ? '#e9c987' : '#c98a7a'), { p: [x, y, -0.02], s: [r, r, r * 0.7] }));
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + x; const p: V3 = [x + cos(a) * r * 0.55, y + sin(a) * r * 0.55, MUKA + 0.12]; out.push(...batang(p, [p[0] + 0.1 * cos(a * 2.3), p[1] + 0.1 * sin(a * 2.3), p[2] + 0.01], 0.022, '#c2365f')); }
    }
    for (let i = 0; i < 9; i++) { const [a, b, c] = kantung(k)[i % 8]; const p: V3 = [a + (acak(i + 3) - 0.5) * c, b + (acak(i + 17) - 0.5) * c, 0.02]; const s = acak(i) * 6; out.push(...batang(p, [p[0] + 0.12 * cos(s), p[1] + 0.12 * sin(s), p[2]], 0.026, '#c2365f')); }
  }
  return out;
};

/* ------------------------------------------------- 2. bronchus and bronchiole: a look into the tube */
interface Tabung { R: number; L: number; lipat: number; otot: number; lendir: number; mukosa: [string, string]; rawan: boolean }
const TABUNG: Record<'bronkus' | 'bronkiolus', (k: Keadaan) => Tabung> = {
  bronkus: (k) => (k === 'bronkitis' ? { R: 1.72, L: 0.74, lipat: 0.05, otot: 0.1, lendir: 1, mukosa: ['#d8433c', '#f0685c'], rawan: true } : { R: 1.72, L: 1.14, lipat: 0.03, otot: 0.1, lendir: 0, mukosa: ['#ef9a94', '#f8bdb5'], rawan: true }),
  bronkiolus: (k) => (k === 'asma' ? { R: 1.42, L: 0.42, lipat: 0.12, otot: 0.36, lendir: 0.35, mukosa: ['#e2736e', '#f09a92'], rawan: false } : { R: 1.42, L: 1.06, lipat: 0.03, otot: 0.12, lendir: 0, mukosa: ['#ef9a94', '#f8bdb5'], rawan: false }),
};
export const lubang = (t: 'bronkus' | 'bronkiolus', k: Keadaan) => TABUNG[t](k).L;
export const tabung = (t: 'bronkus' | 'bronkiolus', k: Keadaan) => (): Geo => {
  const { R, L, lipat, otot, lendir, mukosa, rawan } = TABUNG[t](k);
  const [z0, z1] = [-2.1, 0.5];
  const dalam = (x: number, y: number) => L + lipat * cos(atan2(y, x) * 9) + lipat * 0.4 * cos(atan2(y, x) * 17 + 1);
  // the tightened muscle pulls the tube in between its bands
  const ikat = (z: number) => (otot > 0.2 ? 0.09 * cos(z * 7.2) : 0.012 * cos(z * 7.2));
  const f: Jarak = (x, y, z) => { const r = hypot(x, y); return smax(smax(r - R - ikat(z), dalam(x, y) - r, 0.04), max(z - z1, z0 - z), 0.05); };
  const out: Geo = [part(lentur(f, [-1.95, -1.95, -2.2], [1.95, 1.95, 0.62], 0.05), (v) => {
    const r = hypot(v.x, v.y);
    const d = dalam(v.x, v.y);
    if (v.z > z1 - 0.07) {
      const tebal = R - d;
      const u = (r - d) / tebal;
      const m = otot / tebal;
      if (u < 0.3 * min(1, 0.5 / tebal + 0.3)) return gradasi(mukosa[0], mukosa[1], u * 3);
      if (rawan && u > 0.58 && u < 0.86 && sin(atan2(v.y, v.x) * 3 + 0.8) > -0.45) return '#e8f0f4';
      if (!rawan && u > 0.86 - m && u < 0.88) return sin(atan2(v.y, v.x) * 26) > 0 ? '#c63f3a' : '#d9574f';
      return u > 0.88 ? '#f7ddc0' : '#fbd0c4';
    }
    if (r < d + 0.1) return gradasi(mukosa[1], mukosa[0], lembut(0.4, -1.8, v.z) * 0.8 + 0.2 * sin(atan2(v.y, v.x) * 9));
    return !rawan && cos(v.z * 7.2) > (otot > 0.2 ? -0.1 : 0.55) ? (sin(v.z * 60) > 0 ? '#c9463f' : '#b93a35') : rawan && cos(v.z * 5.2) > 0.1 ? '#e3ecef' : '#f3c7b3';
  })];
  if (lendir) {
    const lapis: Jarak = (x, y, z) => {
      const r = hypot(x, y);
      const a = atan2(x, -y);
      const isi = (lendir > 0.5 ? 0.12 + 0.3 * exp(-((a / 0.8) ** 2)) : 0.03 + 0.12 * exp(-((a / 0.7) ** 2))) * (0.85 + 0.25 * sin(a * 5 + z * 4));
      return smax(smax(dalam(x, y) - isi - r, r - dalam(x, y) - 0.03, 0.04), max(z - z1 + 0.03, z0 + 0.3 - z), 0.06);
    };
    out.push(part(lentur(lapis, [-1.0, -1.0, -1.95], [1.0, 1.0, 0.6], 0.05), (v) => gradasi('#d9cf6a', '#f1ecae', 0.5 + 0.5 * sin(v.x * 9 + v.z * 7))));
    if (lendir > 0.5) out.push(...lekuk([[-0.42, 0.52, 0.2], [-0.16, 0.1, 0.24], [0.1, -0.1, 0.2], [0.36, -0.44, 0.2]], 0.045, '#ebe49a', 16));
  }
  return out;
};

/* ------------------------------------------------- 3. the cavity of the nose */
export const hidung = (k: Keadaan) => (): Geo => {
  const flu = k === 'flu';
  const lubangnya: Jarak = (x, y, z) => lebur(ruas([-1.0, -0.55, -0.15], [1.5, 0.35, -0.15], 0.72, 0.9)(x, y, z), ruas([-2.7, -1.15, -0.1], [-1.2, -0.62, -0.1], 0.3, 0.55)(x, y, z), 0.3);
  const r = flu ? 0.3 : 0.13;
  const kerang = [[-0.6, -0.72, 1.5, -0.3], [-0.5, -0.12, 1.6, 0.26], [0.1, 0.4, 1.6, 0.76]].map(([a, b, c, d]) => ruas([a, b, -0.55], [c, d, -0.55], r, r * 1.15));
  const f: Jarak = (x, y, z) => {
    const l = lubangnya(x, y, z);
    if (l > 0.6) return l - 0.3;
    let d = smax(l - (flu ? 0.34 : 0.26), -l - (flu ? 0.12 : 0), 0.05);
    for (const q of kerang) d = lebur(d, q(x, y, z), 0.08);
    return smax(d, z - MUKA, 0.03);
  };
  const [m0, m1] = flu ? ['#d9463f', '#f07a6c'] : ['#ee9a92', '#f8c0b6'];
  const out: Geo = [part(lentur(f, [-3.1, -1.95, -1.4], [2.8, 1.7, 0.24], 0.062), (v) => {
    const l = lubangnya(v.x, v.y, v.z);
    const muka = lembut(MUKA - 0.08, MUKA - 0.02, v.z);
    if (l > 0.12) return gradasi('#e6b189', '#fbdcc0', muka);
    return gradasi(gradasi(m0, m1, 0.5 + 0.5 * sin(v.x * 4 + v.y * 6)), '#ffd8cc', muka * 0.7);
  })];
  // hairs behind the nostril catch the dust
  for (let i = 0; i < 9; i++) { const x = -2.35 + i * 0.13; const b = -1.02 + (i * 0.13) * 0.36; const s = i % 2 ? 1 : -1; out.push(...lekuk([[x, b - s * (0.34 + i * 0.02), -0.05], [x + 0.08, b - s * 0.16, 0.02], [x + 0.2, b - s * 0.02, 0.04]], 0.018, '#4a3226', 8)); }
  for (let i = 0; i < 7; i++) out.push(part(bola(8, 6), '#8a7f74', { p: [-2.3 + acak(i) * 1.0, -0.95 + acak(i) * 0.3 + (acak(i + 5) - 0.5) * 0.4, 0.06], s: 0.035 + 0.02 * acak(i + 8) }));
  if (flu) {
    const ingus: Jarak = (x, y, z) => { const alas = -1.12 + 0.36 * (x + 1); return smax(smax(lubangnya(x, y, z) + 0.06, y - alas - 0.1 - 0.07 * sin(x * 5), 0.08), z - MUKA + 0.02, 0.03); };
    out.push(part(lentur(ingus, [-2.9, -1.7, -1.0], [2.0, 0.3, 0.2], 0.06), (v) => gradasi('#cfe08a', '#eef4c2', 0.5 + 0.5 * sin(v.x * 7))));
    out.push(...lekuk([[-2.55, -1.36, 0.1], [-2.8, -1.55, 0.16], [-2.82, -1.85, 0.16]], 0.1, '#dbe89f', 12));
    [[-0.9, -0.28], [0.35, 0.06], [1.2, 0.52], [-1.5, -0.72], [0.95, -0.12], [-0.25, 0.32], [1.75, 0.1]].forEach(([x, y], i) => out.push(...virus([x, y, 0.12], 0.13 + 0.03 * (i % 3))));
  }
  return out;
};
export const virus = (p: V3, r: number, w = '#8a5fc7'): Geo => [part(bola(18, 12), w, { p, s: r }), ...Array.from({ length: 16 }, (_, i) => { const y = 1 - (i + 0.5) / 8; const a = i * 2.4; const q = sqrt(1 - y * y); const d: V3 = [cos(a) * q, y, sin(a) * q]; return part(bola(8, 6), '#c9a5f0', { p: [p[0] + d[0] * r * 1.22, p[1] + d[1] * r * 1.22, p[2] + d[2] * r * 1.22], s: r * 0.2 }); })];

export const JARINGAN: Record<TempatId, (k: Keadaan) => () => Geo> = { alveolus, bronkus: (k) => tabung('bronkus', k), bronkiolus: (k) => tabung('bronkiolus', k), hidung };
/** Tubes are seen a little from the side. */
export const PUTAR: Record<TempatId, V3> = { alveolus: [0, 0, 0], bronkus: [0.12, 0.42, 0], bronkiolus: [0.12, 0.42, 0], hidung: [0, 0, 0] };
/** Which illness a place shows for a patient. */
export const keadaanDi = (kasus: GangguanId, sakitDi: TempatId, t: TempatId): Keadaan => (sakitDi === t ? kasus : 'sehat');
