import * as THREE from 'three';
import { belah, tepi, type Kaki, type Sisi } from './pecahan';

/* ============================================================================
 * Really cutting a thing: every triangle is clipped at the planes of the knife
 * and the cut faces are closed. A thing is a list of parts; an inner part (sponge,
 * jam) is only seen on the cut faces, a hair in front of the part around it.
 * ========================================================================== */

export interface Bagian {
  g: THREE.BufferGeometry;
  /** colour of the cut face */
  isi: string;
  /** seen only on cut faces */
  dalam?: boolean;
  lapis?: number;
}
type V = [number, number, number, number, number, number, number, number, number]; // position, normal, colour
type Seg = [number, number, number, number]; // t0, y0, t1, y1 on the cut face

function baca(g: THREE.BufferGeometry): V[][] {
  const { position: p, normal: n, color: c } = g.attributes;
  const out: V[][] = [];
  for (let i = 0; i < p.count; i += 3) out.push([0, 1, 2].map((k) => [p.getX(i + k), p.getY(i + k), p.getZ(i + k), n.getX(i + k), n.getY(i + k), n.getZ(i + k), c.getX(i + k), c.getY(i + k), c.getZ(i + k)] as V));
  return out;
}
function jepitTri(tri: V[][], s: Sisi, seg?: Seg[]): V[][] {
  const out: V[][] = [];
  for (const t of tri) {
    const h = t.map((v) => {
      const u = v[0] * s.n[0] + v[2] * s.n[1] - s.d;
      return Math.abs(u) < 1e-7 ? 0 : u;
    });
    if (h.every((u) => u >= 0)) continue;
    const poly: V[] = [];
    const di: V[] = [];
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      if (h[i] <= 0) poly.push(t[i]);
      if (h[i] === 0) di.push(t[i]);
      if (h[i] * h[j] < 0) {
        const k = h[i] / (h[i] - h[j]);
        const v = t[i].map((a, q) => a + (t[j][q] - a) * k) as V;
        poly.push(v);
        di.push(v);
      }
    }
    for (let i = 2; i < poly.length; i++) out.push([poly[0], poly[i - 1], poly[i]]);
    if (seg && di.length === 2) {
      const T = (v: V) => v[2] * s.n[0] - v[0] * s.n[1];
      seg.push([T(di[0]), di[0][1], T(di[1]), di[1][1]]);
    }
  }
  return out;
}
/** Cut face between the lowest and the highest line of the section. */
function tutup(seg: Seg[], s: Sisi, warna: THREE.Color, maju: number): V[][] {
  const t = [...new Set(seg.flatMap((q) => [Math.round(q[0] * 1e4), Math.round(q[2] * 1e4)]))].sort((a, b) => a - b).map((v) => v / 1e4);
  const out: V[][] = [];
  const titik = (u: number, y: number): V => [s.n[0] * (s.d + maju) - s.n[1] * u, y, s.n[1] * (s.d + maju) + s.n[0] * u, s.n[0], 0, s.n[1], warna.r, warna.g, warna.b];
  for (let i = 1; i < t.length; i++) {
    const [a, b] = [t[i - 1], t[i]];
    if (b - a < 2e-4) continue;
    const batas = (u: number) => {
      let [lo, hi] = [Infinity, -Infinity];
      for (const [t0, y0, t1, y1] of seg) {
        if (Math.min(t0, t1) > u || Math.max(t0, t1) < u || t0 === t1) continue;
        const y = y0 + ((y1 - y0) * (u - t0)) / (t1 - t0);
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
      }
      return [lo, hi];
    };
    const [l0, h0] = batas(a + (b - a) * 0.01);
    const [l1, h1] = batas(b - (b - a) * 0.01);
    if (h0 - l0 < 1e-5 && h1 - l1 < 1e-5) continue;
    if (!isFinite(l0 + h0 + l1 + h1)) continue;
    const [A, B, C, D] = [titik(a, l0), titik(b, l1), titik(b, h1), titik(a, h0)];
    out.push([A, C, B], [A, D, C]);
  }
  return out;
}
/** The part of a thing on the kept side of every cut, as one mesh with vertex colours. */
export function iris(bagian: Bagian[], sisi: Sisi[]): THREE.BufferGeometry {
  const semua: V[][] = [];
  for (const b of bagian) {
    let luar = baca(b.g);
    let muka: V[][] = [];
    const warna = new THREE.Color(b.isi);
    for (const s of sisi) {
      const seg: Seg[] = [];
      luar = jepitTri(luar, s, seg);
      muka = jepitTri(muka, s);
      muka.push(...tutup(seg, s, warna, 0.004 * (b.lapis ?? 0)));
    }
    if (!b.dalam) for (const t of luar) semua.push(t);
    for (const t of muka) semua.push(t);
  }
  const n = semua.length * 9;
  const [p, q, c] = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
  let i = 0;
  for (const t of semua)
    for (const v of t) {
      p.set(v.slice(0, 3), i);
      q.set(v.slice(3, 6), i);
      c.set(v.slice(6, 9), i);
      i += 3;
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(q, 3));
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.computeBoundingSphere();
  return g;
}
export { belah };

/** Level of a prism: how far the outline is moved inwards, height, and the colour of the band that starts here. `u` runs 0…1 around. */
export type Tingkat = [number | ((u: number) => number), number | ((u: number) => number), string?];
/** Solid over a footprint, with soft edges: the outline at every level, closed at the bottom and the top. */
export function prisma(k: Kaki, tingkat: Tingkat[], warnaAtas: string): THREE.BufferGeometry {
  const val = (v: number | ((u: number) => number), u: number) => (typeof v === 'number' ? v : v(u));
  const dasar = tepi(k);
  const N = dasar.length;
  const ring = tingkat.map(([e, y]) =>
    Array.from({ length: N }, (_, i) => {
      const u = i / N;
      const t = tepi1(k, val(e, u), i);
      return { x: t.p[0], y: val(y, u), z: t.p[1], n: t.n, e: val(e, u) };
    }),
  );
  const [p, q, c]: number[][] = [[], [], []];
  const col = tingkat.map((t) => new THREE.Color(t[2] ?? warnaAtas));
  const atas = new THREE.Color(warnaAtas);
  // slope of the band above level j at point i: [outward, up]
  const miring = (j: number, i: number): [number, number] => {
    if (j < 0) return [0, -1];
    if (j >= tingkat.length - 1) return [0, 1];
    const [a, b] = [ring[j][i], ring[j + 1][i]];
    const l = Math.hypot(b.y - a.y, b.e - a.e) || 1;
    return [(b.y - a.y) / l, (b.e - a.e) / l];
  };
  const normal = (j: number, lain: number, i: number) => {
    const a = miring(j, i);
    const b = miring(lain, i);
    const v = a[0] * b[0] + a[1] * b[1] > 0.55 ? [a[0] + b[0], a[1] + b[1]] : a;
    const l = Math.hypot(v[0], v[1]) || 1;
    const n = dasar[i].n;
    return [(n[0] * v[0]) / l, v[1] / l, (n[1] * v[0]) / l];
  };
  const taruh = (r: { x: number; y: number; z: number }, n: number[], w: THREE.Color) => {
    p.push(r.x, r.y, r.z);
    q.push(...n);
    c.push(w.r, w.g, w.b);
  };
  for (let j = 0; j < tingkat.length - 1; j++)
    for (let i = 0; i < N; i++) {
      const m = (i + 1) % N;
      const [a, b, d, e] = [ring[j][i], ring[j][m], ring[j + 1][m], ring[j + 1][i]];
      const [na, nb] = [normal(j, j - 1, i), normal(j, j - 1, m)];
      const [nd, ne] = [normal(j, j + 1, m), normal(j, j + 1, i)];
      for (const [r, n] of [[a, na], [d, nd], [b, nb], [a, na], [e, ne], [d, nd]] as const) taruh(r, n, col[j]);
    }
  for (const [r, up] of [[ring[0], -1], [ring[ring.length - 1], 1]] as const) {
    const y = r.reduce((s, v) => s + v.y, 0) / N;
    for (let i = 0; i < N; i++) {
      const [a, b] = [r[i], r[(i + 1) % N]];
      for (const v of up > 0 ? [{ x: 0, y, z: 0 }, b, a] : [{ x: 0, y, z: 0 }, a, b]) taruh(v, [0, up, 0], up > 0 ? atas : col[0]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}
const simpan = new Map<string, ReturnType<typeof tepi>>();
function tepi1(k: Kaki, e: number, i: number) {
  const kunci = `${JSON.stringify(k)}${e}`;
  let t = simpan.get(kunci);
  if (!t) simpan.set(kunci, (t = tepi(k, e)));
  return t[i];
}
