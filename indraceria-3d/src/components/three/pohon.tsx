import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Diam } from './alat';
import { DOF, bola, gradasi, part, pindah, type Geo, type V3 } from './model';

/* Trees and bushes made of real leaves: clumps of foliage around a dark heart, on a trunk with roots, bark and limbs. */

const acak = (i: number, k = 1) => { const x = Math.sin(i * 78.233 * k + k * 12.9898) * 43758.5453; return x - Math.floor(x); };
type Gumpal = [x: number, y: number, z: number, r: number];
export interface Hijau { gelap: string; muda: string; pucuk: string }
export const HIJAU: Hijau = { gelap: '#2c6f35', muda: '#5fae45', pucuk: '#a5d65f' };
export const HIJAU_MUDA: Hijau = { gelap: '#35803a', muda: '#74bd4c', pucuk: '#bfe06a' };

/** Leaves on the outside of a group of clumps. A leaf is folded along its middle; it is lit like the clump it grows on, so the crown stays soft. */
export function dedaunan(g: Gumpal[], l: number, { gelap, muda, pucuk }: Hijau, rapat = 1.7, inti = true): Geo {
  const [y0, y1] = [Math.min(...g.map((q) => q[1] - q[3])), Math.max(...g.map((q) => q[1] + q[3]))];
  const [pos, nor, war]: number[][] = [[], [], []];
  const [n, a, s, t, v, m, b] = Array.from({ length: 7 }, () => new THREE.Vector3());
  const [c1, c2] = [new THREE.Color(), new THREE.Color()];
  const [cg, cm, cp] = [gelap, muda, pucuk].map((w) => new THREE.Color(w));
  let no = 0;
  g.forEach(([x, y, z, r], k) => {
    const banyak = Math.round(((4 * Math.PI * r * r) / (l * l * 0.42)) * rapat);
    for (let i = 0; i < banyak; i++) {
      no++;
      const h = 1 - (2 * (i + 0.5)) / banyak;
      const w = Math.sqrt(1 - h * h);
      n.set(Math.cos(i * 2.39996) * w, h, Math.sin(i * 2.39996) * w);
      n.x += (acak(no) - 0.5) * 0.25; n.z += (acak(no, 2) - 0.5) * 0.25; n.normalize();
      const jauh = r * (0.84 + 0.24 * acak(no, 3));
      v.set(x, y, z).addScaledVector(n, jauh);
      // nothing grows inside the next clump, and it is darker where two clumps meet
      let celah = 1;
      let dalam = false;
      g.forEach(([gx, gy, gz, gr], j) => { if (j === k) return; const d = Math.hypot(v.x - gx, v.y - gy, v.z - gz) - gr; if (d < -0.16 * gr) dalam = true; celah = Math.min(celah, Math.max(0, (d + 0.14 * gr) / (0.42 * gr))); });
      if (dalam) continue;
      // the tip points outwards and hangs a little
      s.set(acak(no, 4) - 0.5, acak(no, 5) - 0.5, acak(no, 6) - 0.5).multiplyScalar(1.7);
      a.copy(n).multiplyScalar(0.5).add(s).setY(a.y - 0.38);
      a.normalize();
      t.crossVectors(a, n);
      if (t.lengthSq() < 0.02) t.set(1, 0, 0);
      t.normalize();
      m.crossVectors(t, a).normalize();
      if (m.dot(n) < 0) { m.negate(); t.negate(); }
      const L = l * (0.78 + 0.5 * acak(no, 7));
      const W = L * 0.31;
      const P = (u: number, e: number, tinggi: number) => new THREE.Vector3().copy(v).addScaledVector(a, u * L).addScaledVector(t, e * W).addScaledVector(m, tinggi * L);
      const [pa, kl, kr, tl, tr, tg, uj] = [P(-0.45, 0, 0), P(-0.12, -0.92, 0.09), P(-0.12, 0.92, 0.09), P(0.2, -0.72, 0.07), P(0.2, 0.72, 0.07), P(0.05, 0, 0.0), P(0.58, 0, -0.07)];
      const naik = (v.y - y0) / (y1 - y0);
      c1.copy(cg).lerp(cm, Math.min(1, 0.12 + naik * 0.95 + n.y * 0.22 + (acak(no, 8) - 0.5) * 0.32)).lerp(cp, Math.max(0, naik * 0.62 + n.y * 0.42 - 0.38 + (acak(no, 9) - 0.5) * 0.4));
      c1.multiplyScalar((0.5 + 0.5 * celah) * (0.72 + 0.34 * ((jauh / r - 0.84) / 0.24)));
      c2.copy(c1).multiplyScalar(0.86);
      b.copy(n).lerp(m, 0.34).normalize();
      const [nl, nr] = [b.clone().addScaledVector(t, -0.26).normalize(), b.clone().addScaledVector(t, 0.26).normalize()];
      for (const [p, q, e, sisi] of [[pa, tg, kl, 0], [kl, tg, tl, 0], [tl, tg, uj, 0], [pa, kr, tg, 1], [kr, tr, tg, 1], [tr, uj, tg, 1]] as Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3, number]>) {
        const [N, C] = [sisi ? nr : nl, sisi ? c2 : c1];
        for (const o of [p, q, e, p, e, q]) { pos.push(o.x, o.y, o.z); nor.push(N.x, N.y, N.z); war.push(C.r, C.g, C.b); }
      }
    }
  });
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  o.setAttribute('color', new THREE.Float32BufferAttribute(war, 3));
  const hati = gradasi(gelap, '#0f2a18', 0.35);
  return [o, ...(inti ? g.map(([x, y, z, r]) => part(bola(20, 14), (q) => gradasi(hati, gelap, q.y * 0.6 + 0.4), { p: [x, y, z], s: r * 0.83 })) : [])];
}

/** A limb with ridges of bark; `akar` spreads its foot into roots. */
export function dahan(titik: V3[], r0: number, r1: number, akar = 0, alur = 0.07, seg = 40): Geo {
  const c = new THREE.CatmullRomCurve3(titik.map((p) => new THREE.Vector3(...p)));
  const f = c.computeFrenetFrames(seg);
  const R = 40;
  const pos: number[] = [];
  const dalam: number[] = [];
  const ix: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const p = c.getPointAt(t);
    const kaki = akar * Math.exp(-t * 11);
    for (let k = 0; k < R; k++) {
      const a = (k / R) * Math.PI * 2;
      const kulit = Math.sin(a * 9 + 2.2 * Math.sin(t * 9 + a) + t * 3) * 0.6 + Math.sin(a * 17 - t * 14) * 0.4;
      const r = (r0 + (r1 - r0) * t ** 0.8) * (1 + alur * kulit) * (1 + kaki * (0.55 + 0.75 * Math.max(0, Math.cos(a * 5 + 0.6)) ** 1.4));
      const u = f.normals[i].clone().multiplyScalar(Math.cos(a) * r).addScaledVector(f.binormals[i], Math.sin(a) * r);
      pos.push(p.x + u.x, p.y + u.y, p.z + u.z);
      dalam.push(kulit);
      if (i < seg) { const [q, w] = [i * R + k, i * R + ((k + 1) % R)]; ix.push(q, w, q + R, w, w + R, q + R); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  // the seen side must be the outside, whichever way the frames turn
  const n = g.attributes.normal;
  const luar = new THREE.Vector3(pos[0], pos[1], pos[2]).sub(c.getPointAt(0));
  if (luar.dot(new THREE.Vector3().fromBufferAttribute(n, 0)) < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.setIndex(ix); g.computeVertexNormals(); }
  let no = 0;
  return [part(g, () => { const k = dalam[ix[no++]]; return k < 0 ? gradasi('#8a5a34', '#5f3b20', -k) : gradasi('#8a5a34', '#b07c4c', k); })];
}

const TAJUK: Gumpal[] = [[0, 1.98, 0, 0.6], [0.56, 1.72, 0.12, 0.45], [-0.58, 1.7, 0.1, 0.47], [0.1, 1.66, 0.46, 0.4], [0.32, 2.4, -0.04, 0.41], [-0.3, 2.36, 0.04, 0.44], [0.02, 2.1, 0.44, 0.38], [0.8, 2.08, 0, 0.34], [-0.78, 2.1, -0.04, 0.34], [0, 1.72, -0.42, 0.42], [-0.3, 1.52, 0.36, 0.3]];
const kayu = (): Geo => [
  ...dahan([[0, 0, 0], [0.03, 0.45, 0.02], [-0.03, 0.95, 0], [0.02, 1.7, 0]], 0.165, 0.085, 0.75),
  ...dahan([[-0.01, 0.92, 0.02], [0.2, 1.2, 0.06], [0.5, 1.55, 0.1]], 0.078, 0.04, 0, 0.06, 18), ...dahan([[-0.02, 0.84, 0.02], [-0.22, 1.12, 0.06], [-0.52, 1.5, 0.1]], 0.082, 0.04, 0, 0.06, 18), ...dahan([[0, 1.0, 0.04], [0.05, 1.22, 0.2], [0.08, 1.5, 0.4]], 0.06, 0.035, 0, 0.06, 16),
];
const SEMAK: Gumpal[] = [[0, 0.32, 0, 0.36], [0.38, 0.25, 0.05, 0.28], [-0.36, 0.26, 0.04, 0.29], [0.08, 0.24, 0.26, 0.26], [-0.12, 0.5, -0.04, 0.25]];
/** Wood and leaves apart, because only the leaves move in the wind. */
export const kayuPohon = (s: number) => (): Geo => pindah(kayu(), { s });
export const daunPohon = (s: number, w: Hijau, l = 0.15) => (): Geo => pindah(dedaunan(TAJUK, l, w), { s });
export const pohonMini = (s: number): Geo => pindah([...kayu(), ...dedaunan(TAJUK, 0.24, HIJAU_MUDA)], { s });
export const semak = (s: number, w: Hijau, l = 0.13) => (): Geo => pindah(dedaunan(SEMAK, l, w), { s });

/* ------------------------------------------------- the bough on which the birds sit */
const BOUGH: V3[] = [[0.05, 1.7, 0.1], [0.75, 2.08, 0.75], [2.0, 2.3, 1.25], [3.7, 2.42, 1.35]];
const kurva = new THREE.CatmullRomCurve3(BOUGH.map((p) => new THREE.Vector3(...p)));
const jari = (t: number) => 0.13 + (0.045 - 0.13) * t ** 0.8;
/** Top of the bough above a given x. */
export function atasDahan(x: number): V3 {
  let [a, b] = [0, 1];
  for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (kurva.getPointAt(m).x < x) a = m; else b = m; }
  const p = kurva.getPointAt(a);
  return [p.x, p.y + jari(a) * 0.96, p.z];
}
export const dahanBurung = (): Geo => [...dahan(BOUGH, 0.13, 0.045, 0, 0.07, 46), ...dahan([[1.75, 2.27, 1.2], [1.95, 2.1, 1.42], [2.1, 1.98, 1.6]], 0.04, 0.016, 0, 0.05, 12), ...dahan([[3.35, 2.4, 1.34], [3.62, 2.58, 1.26], [3.8, 2.74, 1.2]], 0.032, 0.014, 0, 0.05, 12), part(bola(10, 8), '#a06d40', { p: [3.7, 2.42, 1.35], s: 0.044 })];
export const daunBurung = (): Geo => dedaunan([[2.12, 1.96, 1.62, 0.2], [3.84, 2.78, 1.18, 0.21], [3.8, 2.42, 1.36, 0.15], [1.3, 2.36, 0.98, 0.24]], 0.2, HIJAU_MUDA, 1.5, false);

/* ------------------------------------------------- wind */
const WAKTU = { value: 0 };
/** Leaves tremble one by one, and the crown sways as a whole. */
export const DAUN = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, envMapIntensity: 0.75 });
DAUN.onBeforeCompile = (s) => {
  s.uniforms.uWaktu = WAKTU;
  s.vertexShader = `uniform float uWaktu;\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
    float f = dot(position, vec3(3.1, 1.7, 2.3));
    transformed.x += 0.012 * position.y * sin(uWaktu * 1.1 + position.x * 0.3) + 0.014 * sin(uWaktu * 3.3 + f * 2.0);
    transformed.y += 0.012 * sin(uWaktu * 2.7 + f * 2.6);
    transformed.z += 0.012 * sin(uWaktu * 3.0 + f * 1.9);`);
};
export const Rimbun: React.FC<{ n: string; daun: () => Geo; kayu?: () => Geo } & Omit<React.JSX.IntrinsicElements['group'], 'ref'>> = ({ n, daun, kayu: k, ...rest }) => {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { WAKTU.value = clock.elapsedTime; });
  return <group ref={g} {...rest}>{k && <Diam n={`${n}-kayu`} b={k} m={DOF} />}<Diam n={`${n}-daun`} b={daun} m={DAUN} /></group>;
};
