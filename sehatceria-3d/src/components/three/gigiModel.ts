import * as THREE from 'three';
import { balok, lebur, lentur, ruas, type Jarak } from './lentur';
import { batang, bola, gradasi, kotak, lekuk, part, putar, silinder, type Geo, type V3 } from './model';
import { sisiGigi, type SisiId } from '../../math/sehat';

/* A dentist's model of a child's mouth: two gums with ten milk teeth each, a tongue and a hinge.
   The front teeth look at the child (+z); the arch opens towards the back. */

export interface Gigi { id: string; rahang: 'atas' | 'bawah'; n: number; sisi: SisiId; /** middle of the crown in the space of its jaw, turned by `yaw` */ p: V3; yaw: number; w: number; h: number; d: number }
/** Point on the arch: u from −1 (left end) over 0 (front) to 1. */
const [AX, AZ] = [1.95, 2.5];
const busur = (u: number): [number, number] => { const a = u * 1.34; return [Math.sin(a) * AX, (Math.cos(a) - 1) * AZ]; };
const LEBAR = [0.52, 0.46, 0.46, 0.55, 0.62];
export const GIGI: Gigi[] = (['bawah', 'atas'] as const).flatMap((rahang) => {
  // walk along the arch in small steps, so that neighbours just touch
  const titik: Array<{ u: number; s: number }> = [];
  let s = 0;
  let q = busur(0);
  for (let i = 0; i <= 400; i++) {
    const r = busur(i / 400);
    s += Math.hypot(r[0] - q[0], r[1] - q[1]);
    q = r;
    titik.push({ u: i / 400, s });
  }
  const k = rahang === 'atas' ? 1.05 : 0.97;
  let jalan = 0;
  return LEBAR.flatMap((l, i) => {
    const w = l * k;
    const tengah = jalan + w / 2 + 0.012;
    jalan += w + 0.024;
    const u = titik.find((t) => t.s >= tengah)?.u ?? 1;
    return [-1, 1].map((m): Gigi => {
      const [x, z] = busur(u * m);
      const [x2, z2] = busur(u * m + 0.01);
      return { id: `${rahang}${m < 0 ? 'k' : 'n'}${i + 1}`, rahang, n: i + 1, sisi: sisiGigi(rahang, i + 1), p: [x, 0, z], yaw: Math.atan2(-(z2 - z), x2 - x), w, h: [0.66, 0.6, 0.66, 0.54, 0.54][i], d: [0.26, 0.26, 0.32, 0.46, 0.54][i] };
    });
  });
});
/** Crown standing on y = 0, growing upwards. */
export const mahkota = (n: number, w: number, h: number, d: number) => (): Geo => {
  const geraham = n > 3;
  const f: Jarak = (() => {
    const b = balok([0, h * 0.42, 0], [w * 0.5, h * 0.56, d * 0.5], geraham ? 0.13 : 0.11);
    if (!geraham) {
      const t = ruas([0, h * 0.2, 0], [0, h * (n === 3 ? 0.98 : 0.8), 0.0], d * 0.4, n === 3 ? d * 0.2 : d * 0.24);
      // the biting edge is thinner than the neck
      return (x, y, z) => lebur(b(x, y, z * (1 + Math.max(0, y / h) * 0.5)), t(x * (n === 3 ? 1 : 0.42), y, z), 0.08);
    }
    const c = [-1, 1].flatMap((i) => [-1, 1].map((k) => ruas([i * w * 0.24, h * 0.5, k * d * 0.24], [i * w * 0.24, h * 0.88, k * d * 0.24], 0.13, 0.11)));
    return (x, y, z) => c.reduce((m, q) => lebur(m, q(x, y, z), 0.09), b(x, y + 0.02, z));
  })();
  return [part(lentur(f, [-w * 0.75, -0.16, -d * 0.85], [w * 0.75, h * 1.3, d * 0.85], 0.036), '#ffffff')];
};
/** Gum with small arches around every tooth; teeth grow in +y. */
export const gusi = (rahang: 'atas' | 'bawah') => (): Geo => {
  const g = GIGI.filter((x) => x.rahang === rahang);
  const pts = Array.from({ length: 25 }, (_, i) => busur((i / 24) * 2.1 - 1.05));
  const alas = pts.slice(1).map((p, i) => ruas([pts[i][0], -0.26, pts[i][1]], [p[0], -0.26, p[1]], 0.36, 0.36));
  const bukit = g.map((x) => ruas([x.p[0], -0.18, x.p[2]], [x.p[0], -0.02, x.p[2]], 0.29, 0.24));
  const f: Jarak = (x, y, z) => {
    let d = 9;
    for (const a of alas) d = Math.min(d, a(x, Math.max(y, -0.4), z));
    for (const b of bukit) d = lebur(d, b(x, y, z), 0.1);
    return -lebur(-d, y + 0.62, 0.18);
  };
  return [part(lentur(f, [-2.6, -0.8, -2.8], [2.6, 0.35, 0.6], 0.068), (v) => gradasi('#e87f86', '#f7a5a6', (v.y + 0.5) / 0.6))];
};
export const lidah = (): Geo => {
  const f: Jarak = (() => {
    const a = ruas([0, -0.1, -2.1], [0, 0.08, -1.1], 0.62, 0.58);
    const b = ruas([0, 0.08, -1.1], [0, 0.0, -0.62], 0.58, 0.44);
    const c = ruas([0, 0.62, -2.0], [0, 0.5, -0.5], 0.1, 0.06);
    return (x, y, z) => { const d = lebur(a(x, y * 1.55, z), b(x, y * 1.55, z), 0.3); return Math.max(d, -(c(x * 0.9, y, z) - 0.02) - 0.03); };
  })();
  return [part(lentur(f, [-0.9, -0.7, -2.9], [0.9, 0.7, 0.05], 0.07), (v) => gradasi('#e2626f', '#f08a90', v.y + 0.5))];
};
/** Two round boards, a back plate and a brass hinge. */
export const papanRahang = (warna: string) => (): Geo => {
  const s = new THREE.Shape();
  s.absellipse(0, 1.05, 2.55, 2.0, 0, Math.PI * 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 4, curveSegments: 48 });
  return [part(g, warna, { r: [-Math.PI / 2, 0, 0], p: [0, -0.8, 0] })];
};
export const engsel = (): Geo => [
  ...[-1, 1].flatMap((s) => [...batang([s * 1.2, -0.5, -2.75], [s * 1.2, 1.15, -2.95], 0.09, '#c9a24a'), part(silinder(0.2, 0.2, 0.3, 24), '#e0ba5e', { p: [s * 1.2, 1.2, -2.95], r: [0, 0, Math.PI / 2] })]),
  ...batang([-1.2, 1.2, -2.95], [1.2, 1.2, -2.95], 0.07, '#c9a24a'),
];
/** Food left between the teeth. */
export const sisaMakanan = (i: number) => (): Geo => {
  const w = ['#5b9a3c', '#8a5228', '#e0a63a'][i % 3];
  return [[0, 0, 0.075], [0.07, 0.03, 0.05], [-0.05, 0.05, 0.045]].map(([x, y, r]) => part(new THREE.IcosahedronGeometry(1, 2), (v) => (v.y > 0.2 ? gradasi(w, '#ffffff', 0.15) : w), { p: [x, y, 0], s: [r, r * 0.9, r * 0.55] }));
};
/** Tooth brush: bristles at the origin pointing to −z, handle along +x and up. */
export const sikatGigi = (): Geo => [
  ...lekuk([[-0.28, 0, 0.2], [0.3, 0, 0.2], [0.75, 0.02, 0.24], [1.5, 0.1, 0.34], [3.0, 0.34, 0.5], [3.5, 0.42, 0.52]], 0.1, '#ef5d6c', 50),
  part(kotak(0.78, 0.26, 0.14, 0.06), '#ef5d6c', { p: [0, 0, 0.2] }), ...lekuk([[1.7, 0.13, 0.46], [2.3, 0.22, 0.52], [3.0, 0.34, 0.6]], 0.055, '#ffffff', 20),
  ...Array.from({ length: 7 }, (_, i) => [-1, 0, 1].map((k) => part(silinder(0.042, 0.05, 0.27, 8), i === 0 || i === 6 ? '#6cc4e8' : '#ffffff', { p: [-0.31 + i * 0.103, k * 0.075, 0.02], r: [Math.PI / 2, 0, 0] }))).flat(),
];
export const pastaDiSikat = (): Geo => [...lekuk([[-0.2, 0, -0.16], [-0.08, 0.05, -0.19], [0.05, -0.04, -0.19], [0.17, 0.02, -0.17]], 0.075, '#7fd3c4', 16)];
export const tabungPasta = (): Geo => [
  part(putar([[0.0, 0], [0.24, 0], [0.26, 0.02], [0.26, 0.3], [0.2, 0.34], [0, 0.34]], 28), '#ffffff'),
  part(new THREE.CylinderGeometry(0.4, 0.34, 1.5, 36, 12), (v) => (v.y > -0.42 && v.y < 0.28 ? '#ffffff' : v.y < -0.42 && v.y > -0.5 ? '#ef5d6c' : '#3fae95'), { p: [0, 1.15, 0], flat: true }),
  part(kotak(0.86, 0.1, 0.1, 0.03), '#2f8f79', { p: [0, 1.92, 0] }),
].map((g, i) => {
  if (i !== 1) return g;
  // flattened towards the crimped end
  const p = g.attributes.position;
  for (let q = 0; q < p.count; q++) { const t = Math.max(0, Math.min(1, (p.getY(q) - 0.5) / 1.4)); p.setZ(q, p.getZ(q) * (1 - 0.88 * t * t)); }
  g.computeVertexNormals();
  return g;
});
export const gelasKumur = (): Geo => [part(putar([[0, 0], [0.36, 0], [0.4, 0.05], [0.46, 0.95], [0.48, 1.0], [0.44, 1.0], [0.4, 0.8], [0, 0.78]], 40), (v) => (v.y > 0.76 && Math.hypot(v.x, v.z) < 0.415 ? '#a9dcf0' : v.y > 0.34 && v.y < 0.56 ? '#ffd76a' : '#5aa7dd')), ...lekuk([[0.44, 0.8, 0], [0.72, 0.74, 0], [0.72, 0.34, 0], [0.4, 0.24, 0]], 0.055, '#5aa7dd'), part(bola(8, 6), '#ffffff', { p: [0, 0.79, 0.1], s: 0.001 })];
