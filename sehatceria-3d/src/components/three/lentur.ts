import * as THREE from 'three';
import type { V3 } from './model';

/* Soft shapes: a surface around blended balls and rods (surface nets over a distance field), so that
   a hand or a pepper is ONE smooth skin instead of overlapping pieces. */

export type Jarak = (x: number, y: number, z: number) => number;
/** Smooth union: parts within `k` of each other flow together. */
export const lebur = (a: number, b: number, k: number) => {
  const h = Math.max(0, k - Math.abs(a - b)) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
/** Distance to a rod from a to b whose radius goes from r0 to r1. */
export const ruas = (a: V3, b: V3, r0: number, r1: number): Jarak => {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l = dx * dx + dy * dy + dz * dz || 1e-9;
  return (x, y, z) => {
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / l));
    return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - (r0 + (r1 - r0) * t);
  };
};
/** Rounded box: centre, half sizes, corner radius. */
export const balok = (c: V3, h: V3, r: number): Jarak => (x, y, z) => {
  const [a, b, d] = [Math.abs(x - c[0]) - h[0] + r, Math.abs(y - c[1]) - h[1] + r, Math.abs(z - c[2]) - h[2] + r];
  return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(Math.max(a, b, d), 0) - r;
};
export function lentur(f: Jarak, lo: V3, hi: V3, h: number): THREE.BufferGeometry {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1);
  const [nx, ny, nz] = n;
  const v = new Float32Array(nx * ny * nz);
  for (let k = 0, q = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[q++] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const langkah = [1, nx, nx * ny];
  const no = new Int32Array(v.length).fill(-1);
  const pos: number[] = [];
  const idx: number[] = [];
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const o = i + j * nx + k * nx * ny;
        let [x, y, z, c] = [0, 0, 0, 0];
        for (let a = 0; a < 3; a++) {
          const [b, d] = [(a + 1) % 3, (a + 2) % 3];
          for (let m = 0; m < 4; m++) {
            const [u, w] = [m & 1, m >> 1];
            const p = o + u * langkah[b] + w * langkah[d];
            const [s, t] = [v[p], v[p + langkah[a]]];
            if (s < 0 === t < 0) continue;
            const q = [0, 0, 0];
            q[a] = s / (s - t);
            q[b] = u;
            q[d] = w;
            x += q[0];
            y += q[1];
            z += q[2];
            c++;
          }
        }
        if (!c) continue;
        no[o] = pos.length / 3;
        pos.push(lo[0] + (i + x / c) * h, lo[1] + (j + y / c) * h, lo[2] + (k + z / c) * h);
      }
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const o = i + j * nx + k * nx * ny;
        for (let a = 0; a < 3; a++) {
          if (v[o] < 0 === v[o + langkah[a]] < 0) continue;
          const [b, d] = [langkah[(a + 1) % 3], langkah[(a + 2) % 3]];
          const [p, q, r, s] = [no[o - b - d], no[o - d], no[o], no[o - b]];
          if (v[o] < 0) idx.push(p, q, r, p, r, s);
          else idx.push(p, r, q, p, s, r);
        }
      }
  // normals straight from the field: smooth even on a coarse net
  const nor = new Float32Array(pos.length);
  const e = h * 0.6;
  for (let i = 0; i < pos.length; i += 3) {
    const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]];
    const g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)];
    const l = Math.hypot(g[0], g[1], g[2]) || 1;
    for (let c = 0; c < 3; c++) nor[i + c] = g[c] / l;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
/** Mirror image (left hand from right hand). */
export const cermin = (g: THREE.BufferGeometry) => {
  const o = g.clone();
  o.scale(-1, 1, 1);
  const p = o.index;
  if (p) for (let k = 0; k < p.count; k += 3) { const a = p.getX(k); p.setX(k, p.getX(k + 1)); p.setX(k + 1, a); }
  else for (const a of Object.values(o.attributes) as THREE.BufferAttribute[]) for (let k = 0; k < a.count; k += 3) for (let c = 0; c < a.itemSize; c++) { const t = a.getComponent(k, c); a.setComponent(k, c, a.getComponent(k + 1, c)); a.setComponent(k + 1, c, t); }
  return o;
};
