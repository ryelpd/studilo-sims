import React, { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { cached, hash01, mulberry32, repeatClone, repeatMaps, smooth, smoothstep, type Rand } from '../pbr/canvas';
import { getFoliageMaps, getPavingMaps, getRoofTileMaps, getSandMaps, getWaterNormalMap } from '../pbr/maket';
import { usePbrSet, useWoodTexture } from '../pbr/pbrSets';
import { getFlagTexture, getGateSignTexture, getMaketPlateTexture } from '../pbr/printed';
import { flatExtrude, mergeParts, roundedRectShape, withColor } from './geometry';

/**
 * Procedural architectural model ("maket") of a school park: a walnut display
 * base with a printed nameplate and graphic scale bar, flock-grass terrain, a
 * paved assembly courtyard with a flagpole, a two-storey classroom block and a
 * library under clay-tile hip roofs, a playground, a pond, flower beds, lichen
 * trees and hedges, benches, lamps and white scale figures.
 *
 * Modelled in metres at 1 : 100 (1 m real = 1 cm of maket) and scaled into the
 * scene by MAKET_UNIT. It never changes, so it is merged once into a handful of
 * meshes (one per material); only the nameplate follows the chosen scale.
 */

type V3 = [number, number, number];
type G = THREE.BufferGeometry;

/** Scene units per model metre: 1 cm of maket = 0.15. */
export const MAKET_UNIT = 0.15;
const BOARD_W = 48;
const BOARD_D = 34;
const BOARD_H = 2;
const TERRAIN_H = 0.3;
const MARGIN = 0.8;
const GROUND = BOARD_H + TERRAIN_H;
const PAVE_TOP = GROUND + 0.05;
const SAND_TOP = GROUND + 0.08;
/** The nameplate's scale bar spans 8 cm of maket. */
const BAR_M = 8;
const PLATE_W = 30;
const PLATE_H = 1.4;

export const MAKET_HALF_W = (BOARD_W / 2) * MAKET_UNIT;
export const MAKET_HALF_D = (BOARD_D / 2) * MAKET_UNIT;

const C = {
  wall: '#ecdfc4',
  trim: '#f4f1ea',
  plinth: '#a59d90',
  frame: '#5a3b27',
  door: '#7b4a2b',
  doorFrame: '#4d311f',
  rail: '#3b6b86',
  libraryWall: '#d9e3bd',
  ridge: '#8f3f1f',
  bark: '#5a4232',
  curb: '#cdc7bb',
  stone: '#8f8b83',
  figure: '#f3f1ec',
  benchWood: '#8a5a35',
  iron: '#2b2f2d',
  lampPole: '#2b3a31',
  brick: '#9a4b35',
  gate: '#2f6b45',
  red: '#c8372d',
  yellow: '#f2b630',
  blue: '#2f6fb3',
  green: '#3f8f4f',
  timber: '#7b5434',
  steel: '#e6e9ec',
  gold: '#d2a640',
  chain: '#9aa0a6',
  lily: '#4c8a3c',
} as const;

interface Sets {
  paint: G[];
  metal: G[];
  glass: G[];
  roof: G[];
  foliage: G[];
  lamps: G[];
  paving: G[];
  soil: G[];
  sand: G[];
  water: G[];
}

/* ------------------------------------------------------------ primitives */

const UP = new THREE.Vector3(0, 1, 0);

/** Box resting on y. */
function box(w: number, h: number, d: number, x: number, y: number, z: number, color: THREE.ColorRepresentation): G {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y + h / 2, z);
  return withColor(g, color);
}

function cyl(rTop: number, rBot: number, h: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, seg = 10): G {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, seg);
  g.translate(x, y + h / 2, z);
  return withColor(g, color);
}

function sphere(r: number, x: number, y: number, z: number, color: THREE.ColorRepresentation): G {
  const g = new THREE.SphereGeometry(r, 12, 8);
  g.translate(x, y, z);
  return withColor(g, color);
}

/** Faceted little ball (flowers). */
function ball(r: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, detail = 0): G {
  const g = new THREE.IcosahedronGeometry(r, detail);
  g.translate(x, y, z);
  return withColor(g, color);
}

/** Round bar between two points. */
function bar(a: V3, b: V3, r: number, color: THREE.ColorRepresentation, seg = 6): G {
  const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1);
  g.translate(0, len / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()));
  g.translate(a[0], a[1], a[2]);
  return withColor(g, color);
}

/** Yaw + uniform scale + translation for a part built around the origin. */
function place(g: G, x: number, y: number, z: number, yaw = 0, scale = 1): G {
  g.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(UP, yaw),
      new THREE.Vector3(scale, scale, scale),
    ),
  );
  return g;
}

function rectShape(w: number, d: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, -d / 2);
  s.lineTo(w / 2, -d / 2);
  s.lineTo(w / 2, d / 2);
  s.lineTo(-w / 2, d / 2);
  s.closePath();
  return s;
}

/** Flat slab over [x0,x1]×[z0,z1] with world-metre UVs (patterns run on across slabs). */
function slab(x0: number, x1: number, z0: number, z1: number, y: number, h: number): G {
  const g = flatExtrude(rectShape(x1 - x0, z1 - z0), h);
  g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i), -pos.getZ(i));
  return g;
}

/* ------------------------------------------------------------ 3D noise */

function hash3(x: number, y: number, z: number, seed: number) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function noise3(x: number, y: number, z: number, seed: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const fx = smooth(x - xi);
  const fy = smooth(y - yi);
  const fz = smooth(z - zi);
  const l = (dx: number, dy: number, dz: number) => hash3(xi + dx, yi + dy, zi + dz, seed);
  const a = l(0, 0, 0) + (l(1, 0, 0) - l(0, 0, 0)) * fx;
  const b = l(0, 1, 0) + (l(1, 1, 0) - l(0, 1, 0)) * fx;
  const c = l(0, 0, 1) + (l(1, 0, 1) - l(0, 0, 1)) * fx;
  const d = l(0, 1, 1) + (l(1, 1, 1) - l(0, 1, 1)) * fx;
  const lo = a + (b - a) * fy;
  const hi = c + (d - c) * fy;
  return lo + (hi - lo) * fz;
}

function fbm3(x: number, y: number, z: number, seed: number) {
  return (
    noise3(x, y, z, seed) * 0.57 +
    noise3(x * 2.03, y * 2.03, z * 2.03, seed + 7) * 0.29 +
    noise3(x * 4.1, y * 4.1, z * 4.1, seed + 13) * 0.14
  );
}

/* ------------------------------------------------------------ foliage */

/** Metres covered by one foliage texture tile. */
const FOLIAGE_TILE = 2;

/** Averages normals of coincident vertices so UV seams don't show as creases. */
function weldNormals(g: G) {
  const pos = g.attributes.position;
  const nrm = g.attributes.normal;
  const acc = new Map<string, [number, number, number]>();
  const key = (i: number) => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
  for (let i = 0; i < pos.count; i++) {
    const k = key(i);
    const a = acc.get(k) ?? [0, 0, 0];
    a[0] += nrm.getX(i);
    a[1] += nrm.getY(i);
    a[2] += nrm.getZ(i);
    acc.set(k, a);
  }
  for (let i = 0; i < pos.count; i++) {
    const a = acc.get(key(i));
    if (!a) continue;
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    nrm.setXYZ(i, a[0] / l, a[1] / l, a[2] / l);
  }
}

/** Vertex colour = base colour, darkened on downward-facing surfaces (fake occlusion). */
function shadeByNormal(g: G, color: THREE.Color, floor: number) {
  const nrm = g.attributes.normal;
  const col = new Float32Array(nrm.count * 3);
  for (let i = 0; i < nrm.count; i++) {
    const ao = floor + (1 - floor) * smoothstep(-0.75, 0.85, nrm.getY(i));
    col[i * 3] = color.r * ao;
    col[i * 3 + 1] = color.g * ao;
    col[i * 3 + 2] = color.b * ao;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

function scaleUV(g: G, su: number, sv: number, offset: number) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su + offset, uv.getY(i) * sv + offset);
}

/** Lumpy lichen clump: a sphere pushed in/out by 3D noise, flatter underneath. */
function blob(c: V3, r: number, color: THREE.Color, seed: number, squash: V3 = [1, 1, 1], seg: [number, number] = [12, 9]): G {
  const g = new THREE.SphereGeometry(1, seg[0], seg[1]);
  const pos = g.attributes.position;
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    let k = 0.78 + fbm3(p.x * 1.7 + seed * 1.37, p.y * 1.7 + seed * 0.71, p.z * 1.7, seed) * 0.44;
    if (p.y < -0.2) k *= 1 - (-p.y - 0.2) * 0.4;
    pos.setXYZ(i, p.x * k * r * squash[0], p.y * k * r * squash[1], p.z * k * r * squash[2]);
  }
  g.computeVertexNormals();
  weldNormals(g);
  scaleUV(g, (2 * Math.PI * r) / FOLIAGE_TILE, (Math.PI * r) / FOLIAGE_TILE, hash01(seed, 3));
  shadeByNormal(g, color, 0.58);
  g.translate(c[0], c[1], c[2]);
  return g;
}

/** Ragged conifer tier. */
function cone(r: number, h: number, y: number, color: THREE.Color, seed: number): G {
  const g = new THREE.ConeGeometry(r, h, 11, 3);
  const pos = g.attributes.position;
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    if (Math.hypot(p.x, p.z) < 1e-5) continue;
    const k = 0.84 + fbm3(p.x * 1.9 + seed, p.y * 1.9, p.z * 1.9, seed) * 0.32;
    pos.setXYZ(i, p.x * k, p.y, p.z * k);
  }
  g.computeVertexNormals();
  weldNormals(g);
  scaleUV(g, (2 * Math.PI * r) / FOLIAGE_TILE, h / FOLIAGE_TILE, hash01(seed, 5));
  shadeByNormal(g, color, 0.62);
  g.translate(0, y + h / 2, 0);
  return g;
}

function tint(hex: string, rand: Rand): THREE.Color {
  return new THREE.Color(hex).offsetHSL((rand() - 0.5) * 0.03, (rand() - 0.5) * 0.1, (rand() - 0.5) * 0.05);
}

type TreeKind = 'round' | 'tall' | 'pine' | 'big';
interface TreeSpec {
  kind: TreeKind;
  x: number;
  z: number;
  s?: number;
}

const GREENS: Record<TreeKind, string[]> = {
  round: ['#5b8a36', '#4f7f31', '#679641'],
  tall: ['#3f6a2c', '#466f30'],
  pine: ['#2f5530', '#355d33'],
  big: ['#4c7a30', '#5a8838', '#42702b'],
};

function tree(o: Sets, spec: TreeSpec, seed: number) {
  const rand = mulberry32(seed * 7919 + 3);
  const base = GREENS[spec.kind][Math.floor(rand() * GREENS[spec.kind].length)];
  const leaves: G[] = [];
  const wood: G[] = [];
  switch (spec.kind) {
    case 'round': {
      wood.push(cyl(0.15, 0.24, 2.8, 0, 0, 0, C.bark, 8));
      wood.push(bar([0, 1.9, 0], [0.8, 3.0, 0.3], 0.08, C.bark, 5));
      wood.push(bar([0, 2.1, 0], [-0.7, 3.1, -0.4], 0.08, C.bark, 5));
      const n = 5 + Math.floor(rand() * 2);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + rand() * 0.6;
        const d = 0.7 + rand() * 0.5;
        leaves.push(blob([Math.cos(a) * d, 3.5 + rand() * 0.7, Math.sin(a) * d], 1.15 + rand() * 0.45, tint(base, rand), seed * 13 + k));
      }
      leaves.push(blob([0, 4.5, 0], 1.25, tint(base, rand), seed * 13 + 9));
      break;
    }
    case 'tall': {
      // glodokan tiang: the slender columnar tree of Indonesian school yards
      wood.push(cyl(0.09, 0.15, 1.4, 0, 0, 0, C.bark, 7));
      for (let k = 0; k < 7; k++) {
        const c: V3 = [(rand() - 0.5) * 0.2, 1.7 + k * 0.95, (rand() - 0.5) * 0.2];
        leaves.push(blob(c, 1.0 - k * 0.1, tint(base, rand), seed * 17 + k, [1, 1.15, 1], [11, 8]));
      }
      break;
    }
    case 'pine': {
      wood.push(cyl(0.07, 0.13, 1.2, 0, 0, 0, C.bark, 6));
      for (let k = 0; k < 4; k++) leaves.push(cone(1.35 - k * 0.27, 2.0, 0.8 + k * 1.15, tint(base, rand), seed * 19 + k));
      break;
    }
    case 'big': {
      wood.push(cyl(0.32, 0.55, 3.0, 0, 0, 0, C.bark, 10));
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + 0.4;
        wood.push(bar([0, 2.4, 0], [Math.cos(a) * 1.5, 3.7, Math.sin(a) * 1.5], 0.14, C.bark, 6));
      }
      for (let k = 0; k < 9; k++) {
        const a = (k / 8) * Math.PI * 2 + rand() * 0.4;
        const d = k === 8 ? 0 : 1.5 + rand() * 1.0;
        const y = 3.9 + rand() * 1.0 + (k === 8 ? 0.9 : 0);
        leaves.push(blob([Math.cos(a) * d, y, Math.sin(a) * d], 1.6 + rand() * 0.7, tint(base, rand), seed * 23 + k));
      }
      break;
    }
  }
  const yaw = rand() * Math.PI * 2;
  const s = spec.s ?? 1;
  for (const g of leaves) o.foliage.push(place(g, spec.x, GROUND, spec.z, yaw, s));
  for (const g of wood) o.paint.push(place(g, spec.x, GROUND, spec.z, yaw, s));
}

/* ------------------------------------------------------------ buildings */

/** Framed window in a wall facing ±z (outer face at z = fz). */
function windowZ(o: Sets, fz: number, dir: 1 | -1, cx: number, y: number, w: number, h: number) {
  const t = 0.08;
  const zc = fz + dir * 0.05;
  o.glass.push(box(w, h, 0.06, cx, y, fz + dir * 0.01, C.trim));
  o.paint.push(box(w + 2 * t, t, 0.12, cx, y - t, zc, C.frame));
  o.paint.push(box(w + 2 * t, t, 0.12, cx, y + h, zc, C.frame));
  o.paint.push(box(t, h, 0.12, cx - (w + t) / 2, y, zc, C.frame));
  o.paint.push(box(t, h, 0.12, cx + (w + t) / 2, y, zc, C.frame));
  o.paint.push(box(t * 0.7, h, 0.1, cx, y, zc, C.frame));
  o.paint.push(box(w + 0.36, 0.07, 0.24, cx, y - t - 0.07, fz + dir * 0.12, C.trim));
}

/** Framed window in a wall facing ±x (outer face at x = fx). */
function windowX(o: Sets, fx: number, dir: 1 | -1, cz: number, y: number, w: number, h: number) {
  const t = 0.08;
  const xc = fx + dir * 0.05;
  o.glass.push(box(0.06, h, w, fx + dir * 0.01, y, cz, C.trim));
  o.paint.push(box(0.12, t, w + 2 * t, xc, y - t, cz, C.frame));
  o.paint.push(box(0.12, t, w + 2 * t, xc, y + h, cz, C.frame));
  o.paint.push(box(0.12, h, t, xc, y, cz - (w + t) / 2, C.frame));
  o.paint.push(box(0.12, h, t, xc, y, cz + (w + t) / 2, C.frame));
  o.paint.push(box(0.1, h, t * 0.7, xc, y, cz, C.frame));
  o.paint.push(box(0.24, 0.07, w + 0.36, fx + dir * 0.12, y - t - 0.07, cz, C.trim));
}

/** Timber door with frame and a glazed transom, in a wall facing ±z. */
function doorZ(o: Sets, fz: number, dir: 1 | -1, cx: number, y: number, w = 0.95, h = 2.15) {
  o.paint.push(box(w, h, 0.08, cx, y, fz + dir * 0.03, C.door));
  o.paint.push(box(w + 0.16, 0.08, 0.12, cx, y + h, fz + dir * 0.05, C.doorFrame));
  o.paint.push(box(0.08, h, 0.12, cx - w / 2 - 0.04, y, fz + dir * 0.05, C.doorFrame));
  o.paint.push(box(0.08, h, 0.12, cx + w / 2 + 0.04, y, fz + dir * 0.05, C.doorFrame));
  o.glass.push(box(w, 0.34, 0.05, cx, y + h + 0.12, fz + dir * 0.01, C.trim));
}

/**
 * Clay-tile hip roof over [x0,x1]×[z0,z1] (x span ≥ z span) with soffit,
 * fascia boards and ridge / hip capping. UVs: metres along the eaves × up the slope.
 */
function hipRoof(o: Sets, x0: number, x1: number, z0: number, z1: number, yE: number, rise: number) {
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const yR = yE + rise;
  const A: V3 = [x0, yE, z1];
  const B: V3 = [x1, yE, z1];
  const Cc: V3 = [x1, yE, z0];
  const D: V3 = [x0, yE, z0];
  const R0: V3 = [x0 + d / 2, yR, cz];
  const R1: V3 = [x1 - d / 2, yR, cz];
  const pos: number[] = [];
  const uv: number[] = [];
  const face = (e0: V3, e1: V3, ridge: V3, tris: V3[][]) => {
    const e = new THREE.Vector3(e1[0] - e0[0], e1[1] - e0[1], e1[2] - e0[2]).normalize();
    const toR = new THREE.Vector3(ridge[0] - e0[0], ridge[1] - e0[1], ridge[2] - e0[2]);
    const up = toR.clone().sub(e.clone().multiplyScalar(toR.dot(e))).normalize();
    const rel = new THREE.Vector3();
    for (const tri of tris) {
      for (const q of tri) {
        pos.push(q[0], q[1], q[2]);
        rel.set(q[0] - e0[0], q[1] - e0[1], q[2] - e0[2]);
        uv.push(rel.dot(e), rel.dot(up));
      }
    }
  };
  face(A, B, R1, [[A, B, R1], [A, R1, R0]]); // front (+z)
  face(B, Cc, R1, [[B, Cc, R1]]); // right (+x)
  face(Cc, D, R0, [[Cc, D, R0], [Cc, R0, R1]]); // back (−z)
  face(D, A, R0, [[D, A, R0]]); // left (−x)
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  o.roof.push(g);

  o.paint.push(box(w, 0.12, d, cx, yE - 0.12, cz, C.trim)); // soffit
  o.paint.push(box(w + 0.04, 0.32, 0.1, cx, yE - 0.3, z1, C.trim));
  o.paint.push(box(w + 0.04, 0.32, 0.1, cx, yE - 0.3, z0, C.trim));
  o.paint.push(box(0.1, 0.32, d, x0, yE - 0.3, cz, C.trim));
  o.paint.push(box(0.1, 0.32, d, x1, yE - 0.3, cz, C.trim));
  o.paint.push(bar(R0, R1, 0.11, C.ridge));
  for (const [a, b] of [[A, R0], [B, R1], [Cc, R1], [D, R0]] as [V3, V3][]) o.paint.push(bar(a, b, 0.09, C.ridge));
}

/** Two-storey classroom block (3 classrooms per floor) with a colonnaded corridor facing the courtyard. */
function classroomBlock(o: Sets) {
  const y0 = GROUND;
  const fl = y0 + 0.5;
  o.paint.push(box(24.6, 0.5, 9.6, 0, y0, -10, C.plinth));
  o.paint.push(box(3.4, 0.17, 0.5, 0, y0, -4.95, C.plinth));
  o.paint.push(box(3.4, 0.34, 0.25, 0, y0, -5.075, C.plinth));
  o.paint.push(box(24, 7.1, 7, 0, fl, -11, C.wall));
  o.paint.push(box(24.14, 0.3, 7.14, 0, fl + 3.5, -11, C.trim)); // floor band
  o.paint.push(box(24.4, 0.3, 2.4, 0, fl + 3.5, -6.5, C.trim)); // upper corridor slab
  for (let k = 0; k <= 6; k++) {
    const x = -11.8 + (k * 23.6) / 6;
    o.paint.push(box(0.36, 3.5, 0.36, x, fl, -5.65, C.trim));
    o.paint.push(box(0.36, 3.3, 0.36, x, fl + 3.8, -5.65, C.trim));
  }
  o.paint.push(box(23.6, 1.0, 0.16, 0, fl + 3.8, -5.6, C.wall)); // parapet
  o.paint.push(box(24.0, 0.1, 0.3, 0, fl + 4.8, -5.6, C.rail)); // painted handrail
  for (let s = 0; s < 2; s++) {
    const fy = fl + s * 3.8;
    for (const cx of [-8, 0, 8]) {
      doorZ(o, -7.5, 1, cx - 2.7, fy);
      windowZ(o, -7.5, 1, cx - 0.5, fy + 0.95, 1.7, 1.35);
      windowZ(o, -7.5, 1, cx + 2.0, fy + 0.95, 1.7, 1.35);
      for (const dx of [-2.4, 0, 2.4]) windowZ(o, -14.5, -1, cx + dx, fy + 0.95, 1.6, 1.35);
    }
    windowX(o, 12, 1, -11, fy + 0.95, 1.6, 1.35);
    windowX(o, -12, -1, -11, fy + 0.95, 1.6, 1.35);
  }
  hipRoof(o, -12.7, 12.7, -15.2, -4.9, fl + 7.1, 2.8);
}

/** Single-storey library beside the classroom block. */
function library(o: Sets) {
  const cx = 18.1;
  const cz = -11.9;
  o.paint.push(box(7.4, 0.4, 5.8, cx, GROUND, cz, C.plinth));
  o.paint.push(box(1.8, 0.2, 0.4, cx, GROUND, -8.8, C.plinth));
  const fl = GROUND + 0.4;
  o.paint.push(box(7, 3.6, 5.4, cx, fl, cz, C.libraryWall));
  o.paint.push(box(7.12, 0.22, 5.52, cx, fl + 3.38, cz, C.trim));
  doorZ(o, -9.2, 1, cx, fl, 1.4, 2.2);
  windowZ(o, -9.2, 1, cx - 2.3, fl + 0.95, 1.4, 1.25);
  windowZ(o, -9.2, 1, cx + 2.3, fl + 0.95, 1.4, 1.25);
  windowZ(o, -14.6, -1, cx - 1.6, fl + 0.95, 1.6, 1.25);
  windowZ(o, -14.6, -1, cx + 1.6, fl + 0.95, 1.6, 1.25);
  windowX(o, cx + 3.5, 1, cz, fl + 0.95, 1.6, 1.25);
  windowX(o, cx - 3.5, -1, cz, fl + 0.95, 1.6, 1.25);
  hipRoof(o, 13.9, 22.3, -15.3, -8.5, fl + 3.6, 2.2);
}

/* ------------------------------------------------------------ grounds */

function paths(o: Sets) {
  const rects: [number, number, number, number][] = [
    [-12.6, 18.9, -5.4, -4.0], // apron along the buildings
    [17.4, 18.8, -9.0, -5.4], // to the library door
    [-8, 8, -4.0, 4.0], // assembly courtyard
    [-1.5, 1.5, 4.0, BOARD_D / 2 - MARGIN], // main path to the gate
    [-11.2, -1.5, 8.6, 10.2], // to the playground
    [1.5, 12.6, 8.6, 10.2], // to the pond
  ];
  for (const [x0, x1, z0, z1] of rects) o.paving.push(slab(x0, x1, z0, z1, GROUND, PAVE_TOP - GROUND));
}

const FLAG_X = 0;
const FLAG_Z = 2.2;
const POLE_BASE = PAVE_TOP + 0.6;
const POLE_H = 8.6;
const FLAG_W = 1.8;
const FLAG_H = 1.2;

function flagpole(o: Sets) {
  o.paint.push(box(2.6, 0.2, 2.6, FLAG_X, PAVE_TOP, FLAG_Z, '#b9b2a5'));
  o.paint.push(box(1.9, 0.2, 1.9, FLAG_X, PAVE_TOP + 0.2, FLAG_Z, '#c7c0b3'));
  o.paint.push(box(1.2, 0.2, 1.2, FLAG_X, PAVE_TOP + 0.4, FLAG_Z, '#d3ccbf'));
  o.metal.push(cyl(0.045, 0.075, POLE_H, FLAG_X, POLE_BASE, FLAG_Z, C.steel, 12));
  o.metal.push(sphere(0.13, FLAG_X, POLE_BASE + POLE_H + 0.1, FLAG_Z, C.gold));
}

function flowerBeds(o: Sets) {
  const blooms = ['#e63946', '#ff8fab', '#ffd166', '#f77f00', '#ffffff', '#c77dff'];
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? -12.2 : 8.8;
    const x1 = side < 0 ? -8.8 : 12.2;
    const cx = (x0 + x1) / 2;
    const z0 = -3.4;
    const z1 = 3.4;
    o.soil.push(slab(x0, x1, z0, z1, GROUND, 0.12));
    o.paint.push(box(x1 - x0 + 0.3, 0.22, 0.15, cx, GROUND, z0 - 0.075, C.curb));
    o.paint.push(box(x1 - x0 + 0.3, 0.22, 0.15, cx, GROUND, z1 + 0.075, C.curb));
    o.paint.push(box(0.15, 0.22, z1 - z0, x0 - 0.075, GROUND, 0, C.curb));
    o.paint.push(box(0.15, 0.22, z1 - z0, x1 + 0.075, GROUND, 0, C.curb));
    const rand = mulberry32(side < 0 ? 404 : 505);
    for (let k = 0; k < 7; k++) {
      const z = z0 + 0.55 + (k * (z1 - z0 - 1.1)) / 6;
      const x = cx + (rand() - 0.5) * 1.2;
      const r = 0.55 + rand() * 0.2;
      const cy = GROUND + 0.12 + r * 0.45;
      o.foliage.push(blob([x, cy, z], r, tint('#4e7f34', rand), 900 + k * 7 + (side + 1) * 50, [1, 0.72, 1], [10, 8]));
      const bloom = blooms[Math.floor(rand() * blooms.length)];
      for (let f = 0; f < 6; f++) {
        const a = rand() * Math.PI * 2;
        const b = 0.15 + rand() * 0.95;
        const rr = r * 1.06;
        o.paint.push(ball(0.11, x + Math.cos(a) * Math.sin(b) * rr, cy + Math.cos(b) * rr * 0.72, z + Math.sin(a) * Math.sin(b) * rr, bloom));
      }
    }
  }
}

function playground(o: Sets) {
  const x0 = -21.8;
  const x1 = -11.2;
  const z0 = 3.6;
  const z1 = 13.8;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const sand = flatExtrude(rectShape(x1 - x0, z1 - z0), SAND_TOP - GROUND);
  sand.translate(cx, GROUND, cz);
  o.sand.push(sand);
  const t = 0.22;
  o.paint.push(box(x1 - x0 + 2 * t, 0.25, t, cx, GROUND, z0 - t / 2, C.timber));
  o.paint.push(box(x1 - x0 + 2 * t, 0.25, t, cx, GROUND, z1 + t / 2, C.timber));
  o.paint.push(box(t, 0.25, z1 - z0, x0 - t / 2, GROUND, cz, C.timber));
  o.paint.push(box(t, 0.25, z1 - z0, x1 + t / 2, GROUND, cz, C.timber));

  // swing set (A-frames + top bar, two seats on chains)
  const sz = 11.6;
  const top = SAND_TOP + 2.4;
  const xa = -19.7;
  const xb = -16.3;
  for (const x of [xa, xb]) {
    o.paint.push(bar([x, SAND_TOP, sz - 0.95], [x, top, sz], 0.07, C.red));
    o.paint.push(bar([x, SAND_TOP, sz + 0.95], [x, top, sz], 0.07, C.red));
  }
  o.paint.push(bar([xa - 0.15, top, sz], [xb + 0.15, top, sz], 0.075, C.red));
  for (const x of [-18.8, -17.2]) {
    o.paint.push(box(0.5, 0.05, 0.22, x, SAND_TOP + 0.5, sz, C.yellow));
    for (const dx of [-0.21, 0.21]) o.metal.push(bar([x + dx, SAND_TOP + 0.55, sz], [x + dx, top, sz], 0.014, C.chain, 4));
  }

  // slide: tower with a roof, ladder at the back, chute towards +z
  const tx = -13.6;
  const tz = 5.6;
  const ph = SAND_TOP + 1.55;
  for (const [dx, dz] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) {
    o.paint.push(cyl(0.06, 0.06, 2.45, tx + dx, SAND_TOP, tz + dz, C.blue, 8));
  }
  o.paint.push(box(1.05, 0.1, 1.05, tx, ph - 0.1, tz, C.yellow));
  o.paint.push(box(1.3, 0.08, 1.3, tx, SAND_TOP + 2.45, tz, C.red));
  o.paint.push(box(0.05, 0.5, 1.0, tx - 0.47, ph, tz, C.blue));
  o.paint.push(box(0.05, 0.5, 1.0, tx + 0.47, ph, tz, C.blue));
  for (const dx of [-0.25, 0.25]) o.paint.push(bar([tx + dx, SAND_TOP, tz - 1.25], [tx + dx, ph, tz - 0.5], 0.04, C.blue));
  for (let k = 1; k <= 5; k++) {
    const f = k / 6;
    const y = SAND_TOP + f * 1.55;
    const z = tz - 1.25 + f * 0.75;
    o.paint.push(bar([tx - 0.25, y, z], [tx + 0.25, y, z], 0.03, C.yellow, 5));
  }
  const zA = tz + 0.5;
  const zB = tz + 3.1;
  const yA = ph - 0.05;
  const yB = SAND_TOP + 0.25;
  const len = Math.hypot(zB - zA, yA - yB);
  const ang = Math.atan2(yA - yB, zB - zA);
  const chute = (w: number, h: number, dx: number, dy: number) => {
    const g = new THREE.BoxGeometry(w, h, len);
    g.rotateX(ang);
    g.translate(tx + dx, (yA + yB) / 2 + dy, (zA + zB) / 2);
    return withColor(g, C.yellow);
  };
  o.paint.push(chute(0.6, 0.05, 0, 0), chute(0.04, 0.22, -0.3, 0.1), chute(0.04, 0.22, 0.3, 0.1));

  // seesaw
  const ex = -16.2;
  const ez = 6.6;
  const tilt = 0.16;
  o.paint.push(box(0.3, 0.5, 0.35, ex, SAND_TOP, ez, C.green));
  const plank = new THREE.BoxGeometry(3.2, 0.08, 0.32);
  plank.rotateZ(tilt);
  plank.translate(ex, SAND_TOP + 0.55, ez);
  o.paint.push(withColor(plank, C.red));
  for (const e of [-1, 1]) {
    const hx = ex + e * 1.35 * Math.cos(tilt);
    const hy = SAND_TOP + 0.55 + e * 1.35 * Math.sin(tilt);
    o.paint.push(bar([hx, hy + 0.04, ez], [hx, hy + 0.42, ez], 0.035, C.yellow, 5));
  }
}

const POND = { x: 17.0, z: 8.4, rx: 3.9, rz: 2.8 };
const pondRadius = (t: number) => 1 + 0.1 * Math.sin(2 * t + 0.7) + 0.07 * Math.sin(3 * t + 2.1) + 0.04 * Math.sin(5 * t + 0.4);

function stone(x: number, z: number, r: number, rand: Rand, seed: number): G {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const pos = g.attributes.position;
  const sx = r * (1 + rand() * 0.4);
  const sy = r * (0.5 + rand() * 0.25);
  const sz = r * (0.9 + rand() * 0.3);
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const k = 0.8 + fbm3(p.x * 1.3 + seed, p.y * 1.3, p.z * 1.3, seed + 3) * 0.4;
    pos.setXYZ(i, p.x * k * sx, p.y * k * sy, p.z * k * sz);
  }
  g.computeVertexNormals();
  g.rotateY(rand() * Math.PI);
  g.translate(x, GROUND + sy * 0.25, z);
  return withColor(g, new THREE.Color(C.stone).multiplyScalar(0.82 + rand() * 0.3));
}

function pond(o: Sets) {
  const shape = new THREE.Shape();
  const N = 64;
  for (let k = 0; k < N; k++) {
    const t = (k / N) * Math.PI * 2;
    const r = pondRadius(t);
    const px = Math.cos(t) * POND.rx * r;
    const py = Math.sin(t) * POND.rz * r;
    if (k === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  shape.closePath();
  const water = flatExtrude(shape, 0.07);
  water.translate(POND.x, GROUND, POND.z);
  o.water.push(water);
  // rim of river stones (shape y maps to −z)
  const rand = mulberry32(1717);
  const M = 44;
  for (let k = 0; k < M; k++) {
    const t = ((k + rand() * 0.4) / M) * Math.PI * 2;
    const r = pondRadius(t) * 1.02;
    o.paint.push(stone(POND.x + Math.cos(t) * POND.rx * r, POND.z - Math.sin(t) * POND.rz * r, 0.3 + rand() * 0.16, rand, k));
  }
  const pads: [number, number, boolean][] = [
    [-1.2, 0.5, true],
    [-0.6, 0.9, false],
    [1.1, -0.6, true],
    [1.6, -0.2, false],
    [0.2, -1.0, false],
  ];
  for (const [dx, dz, bloom] of pads) {
    o.paint.push(cyl(0.34, 0.34, 0.03, POND.x + dx, GROUND + 0.07, POND.z + dz, C.lily, 14));
    if (bloom) o.paint.push(ball(0.09, POND.x + dx + 0.08, GROUND + 0.15, POND.z + dz, '#f4a6c0', 1));
  }
}

const GATE_Z = BOARD_D / 2 - MARGIN - 0.9;
const GATE_BEAM_Y = GROUND + 3.04;

function gateAndHedges(o: Sets) {
  for (const x of [-2.35, 2.35]) {
    o.paint.push(box(0.7, 2.9, 0.7, x, GROUND, GATE_Z, C.brick));
    o.paint.push(box(0.86, 0.14, 0.86, x, GROUND + 2.9, GATE_Z, C.trim));
  }
  o.paint.push(box(5.4, 0.55, 0.32, 0, GATE_BEAM_Y, GATE_Z, C.gate));
  const rand = mulberry32(777);
  for (const [xa, xb] of [[-22.4, -3.1], [3.1, 22.4]]) {
    const len = xb - xa;
    const n = Math.round(len / 1.05);
    for (let k = 0; k < n; k++) {
      const x = xa + ((k + 0.5) * len) / n;
      o.foliage.push(blob([x, GROUND + 0.42, GATE_Z], 0.62, tint('#4a7a33', rand), 300 + k + (xa < 0 ? 0 : 100), [1.2, 0.82, 0.78], [10, 8]));
    }
  }
}

/* ------------------------------------------------------------ street furniture & people */

function bench(o: Sets, x: number, y: number, z: number, faceX: number, faceZ: number) {
  const yaw = Math.atan2(faceX - x, faceZ - z);
  const parts: G[] = [];
  for (let k = 0; k < 3; k++) parts.push(box(1.7, 0.05, 0.12, 0, 0.42, -0.14 + k * 0.14, C.benchWood));
  for (let k = 0; k < 2; k++) parts.push(box(1.7, 0.11, 0.04, 0, 0.58 + k * 0.17, -0.27, C.benchWood));
  for (const lx of [-0.72, 0.72]) {
    parts.push(box(0.06, 0.42, 0.45, lx, 0, -0.04, C.iron));
    parts.push(box(0.06, 0.48, 0.05, lx, 0.42, -0.27, C.iron));
  }
  for (const g of parts) o.paint.push(place(g, x, y, z, yaw));
}

function lamp(o: Sets, x: number, z: number) {
  o.paint.push(cyl(0.13, 0.15, 0.3, x, GROUND, z, C.lampPole, 8));
  o.paint.push(cyl(0.05, 0.07, 3.4, x, GROUND + 0.3, z, C.lampPole, 8));
  o.paint.push(cyl(0.2, 0.08, 0.1, x, GROUND + 3.95, z, C.lampPole, 10));
  o.lamps.push(sphere(0.22, x, GROUND + 3.86, z, C.trim));
}

/** Abstract white scale figure (architect style); s = 1 is a child ~1.3 m tall. */
function figure(o: Sets, x: number, y: number, z: number, s = 1) {
  const body = new THREE.CapsuleGeometry(0.17, 0.72, 3, 8);
  body.translate(0, 0.53, 0);
  const head = new THREE.SphereGeometry(0.13, 10, 8);
  head.translate(0, 1.2, 0);
  o.paint.push(place(withColor(body, C.figure), x, y, z, 0, s));
  o.paint.push(place(withColor(head, C.figure), x, y, z, 0, s));
}

const TREES: TreeSpec[] = [
  { kind: 'tall', x: -22.0, z: -14.6 },
  { kind: 'tall', x: -19.5, z: -15.0 },
  { kind: 'round', x: -16.7, z: -12.2 },
  { kind: 'tall', x: -22.3, z: -11.0 },
  { kind: 'tall', x: -14.1, z: -15.3, s: 0.85 },
  { kind: 'round', x: -19.3, z: -7.4, s: 0.95 },
  { kind: 'round', x: -16.6, z: -1.8, s: 1.05 },
  { kind: 'tall', x: -22.3, z: -3.6 },
  { kind: 'tall', x: -22.3, z: 0.8 },
  { kind: 'big', x: -19.6, z: 5.6, s: 0.85 },
  { kind: 'round', x: -10.3, z: 5.9, s: 0.9 },
  { kind: 'round', x: 10.3, z: 5.9, s: 0.9 },
  { kind: 'pine', x: -3.9, z: 13.7, s: 0.9 },
  { kind: 'pine', x: 3.9, z: 13.7, s: 0.9 },
  { kind: 'pine', x: 12.0, z: 13.0, s: 0.85 },
  { kind: 'round', x: 21.0, z: 13.1, s: 0.85 },
  { kind: 'tall', x: 22.4, z: 4.2 },
  { kind: 'round', x: 13.6, z: 3.0, s: 0.8 },
  { kind: 'round', x: 15.6, z: -2.2 },
  { kind: 'tall', x: 22.4, z: -2.4 },
  { kind: 'round', x: 20.4, z: -6.4, s: 0.85 },
];

const SHRUBS: [number, number, number][] = [
  [-13.4, -4.6, 0.75],
  [-13.9, -3.5, 0.6],
  [13.6, -3.0, 0.65],
  [14.0, 12.0, 0.6],
  [19.9, 11.6, 0.55],
  [14.3, -8.3, 0.6],
  [21.9, -8.3, 0.6],
];

const LAMPS: [number, number][] = [
  [-2.1, 6.6],
  [2.1, 6.6],
  [-2.1, 12.0],
  [2.1, 12.0],
  [-8.4, -3.6],
  [8.4, -3.6],
  [-8.4, 3.6],
  [8.4, 3.6],
  [13.4, 11.0],
  [21.2, 7.0],
];

const BENCHES: [number, number, number, number][] = [
  [17.0, 12.6, POND.x, POND.z],
  [12.4, 6.0, POND.x, POND.z],
  [20.4, 4.4, POND.x, POND.z],
  [-8.3, 0, 0, 0],
  [8.3, 0, 0, 0],
  [-10.3, 12.2, -16, 12.2],
];

const FIGURES: [number, number, number, number][] = [
  [-3.2, PAVE_TOP, -1.6, 1],
  [-2.3, PAVE_TOP, -1.0, 1],
  [2.6, PAVE_TOP, 1.0, 1],
  [5.0, PAVE_TOP, -2.6, 1],
  [-0.6, PAVE_TOP, -3.3, 1.25],
  [6.2, PAVE_TOP, -4.7, 1.2],
  [0.55, PAVE_TOP, 7.4, 1],
  [18.1, PAVE_TOP, -7.0, 1.2],
  [-17.4, SAND_TOP, 12.3, 1],
  [-13.0, SAND_TOP, 9.4, 1],
  [-15.6, SAND_TOP, 7.3, 1],
  [14.6, GROUND, 11.6, 1.2],
];

/* ------------------------------------------------------------ assembly */

function buildMaket() {
  const o: Sets = { paint: [], metal: [], glass: [], roof: [], foliage: [], lamps: [], paving: [], soil: [], sand: [], water: [] };
  classroomBlock(o);
  library(o);
  paths(o);
  flagpole(o);
  flowerBeds(o);
  playground(o);
  pond(o);
  gateAndHedges(o);
  TREES.forEach((t, i) => tree(o, t, i + 1));
  const rand = mulberry32(4545);
  SHRUBS.forEach(([x, z, r], i) => o.foliage.push(blob([x, GROUND + r * 0.5, z], r, tint('#4f7f33', rand), 700 + i, [1, 0.8, 1], [10, 8])));
  LAMPS.forEach(([x, z]) => lamp(o, x, z));
  BENCHES.forEach(([x, z, fx, fz]) => bench(o, x, GROUND, z, fx, fz));
  FIGURES.forEach(([x, y, z, s]) => figure(o, x, y, z, s));

  const board = flatExtrude(roundedRectShape(BOARD_W, BOARD_D, 0.5), BOARD_H, 0.16);
  const terrain = flatExtrude(roundedRectShape(BOARD_W - 2 * MARGIN, BOARD_D - 2 * MARGIN, 0.6), TERRAIN_H, 0.08);
  terrain.translate(0, BOARD_H, 0);
  const plate = new THREE.PlaneGeometry(PLATE_W, PLATE_H);
  plate.translate(0, BOARD_H / 2, BOARD_D / 2 + 0.012);
  const sign = new THREE.PlaneGeometry(4.6, 0.42);
  sign.translate(0, GATE_BEAM_Y + 0.275, GATE_Z + 0.17);

  return {
    board,
    terrain,
    plate,
    sign,
    paint: mergeParts(o.paint, true),
    metal: mergeParts(o.metal, true),
    foliage: mergeParts(o.foliage, true),
    glass: mergeParts(o.glass),
    roof: mergeParts(o.roof),
    lamps: mergeParts(o.lamps),
    paving: mergeParts(o.paving),
    soil: mergeParts(o.soil),
    sand: mergeParts(o.sand),
    water: mergeParts(o.water),
  };
}

const getMaketGeometry = () => cached('maket:geometry', buildMaket);

function getMaketMaterials() {
  return cached('maket:materials', () => ({
    paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, envMapIntensity: 0.6 }),
    metal: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.34, envMapIntensity: 0.9 }),
    foliage: new THREE.MeshStandardMaterial({ ...getFoliageMaps(), vertexColors: true, roughness: 1, envMapIntensity: 0.4 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: '#2e434e',
      roughness: 0.06,
      metalness: 0.15,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.5,
    }),
    roof: new THREE.MeshStandardMaterial({ ...repeatMaps(getRoofTileMaps(), 0.5, 0.5), roughness: 1, envMapIntensity: 0.55 }),
    lamps: new THREE.MeshStandardMaterial({ color: '#fff7e6', emissive: '#ffe7b3', emissiveIntensity: 0.6, roughness: 0.35 }),
    paving: new THREE.MeshStandardMaterial({ ...repeatMaps(getPavingMaps(), 0.25, 0.25), roughness: 1, envMapIntensity: 0.5 }),
    sand: new THREE.MeshStandardMaterial({ ...repeatMaps(getSandMaps(), 0.5, 0.5), roughness: 1, envMapIntensity: 0.4 }),
    // tinted casting resin: deep teal, glossy but without mirroring the studio softboxes
    water: new THREE.MeshPhysicalMaterial({
      color: '#1f5f6b',
      roughness: 0.1,
      specularIntensity: 0.7,
      normalMap: repeatClone(getWaterNormalMap(), 1 / 3, 1 / 3),
      normalScale: new THREE.Vector2(0.18, 0.18),
      envMapIntensity: 0.35,
    }),
    sign: new THREE.MeshStandardMaterial({ map: getGateSignTexture(), roughness: 0.6, envMapIntensity: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }),
  }));
}

/** Sang Merah Putih flying from the courtyard flagpole (gentle travelling wave). */
const Flag: React.FC = () => {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(FLAG_W, FLAG_H, 18, 8);
    g.translate(FLAG_W / 2, 0, 0);
    return g;
  }, []);
  const rest = useMemo(() => Float32Array.from(geo.attributes.position.array), [geo]);
  const mat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: getFlagTexture(), side: THREE.DoubleSide, roughness: 0.85, envMapIntensity: 0.5 }),
    [],
  );
  useEffect(() => () => {
    geo.dispose();
    mat.dispose();
  }, [geo, mat]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = rest[i * 3];
      const y = rest[i * 3 + 1];
      const a = x / FLAG_W;
      pos.setY(i, y - a * a * 0.1);
      pos.setZ(i, (Math.sin(x * 2.4 - t * 3.1 + y * 0.5) * 0.14 + Math.sin(x * 5.3 - t * 5.2) * 0.04) * a);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  });
  return (
    <mesh
      geometry={geo}
      material={mat}
      position={[FLAG_X + 0.06, POLE_BASE + POLE_H - 0.3 - FLAG_H / 2, FLAG_Z]}
      castShadow
      receiveShadow
    />
  );
};

/** The school-park maket; `scaleDenom` (100 / 200 / 500) relabels the nameplate's scale bar. */
export const SchoolParkMaket: React.FC<{ position?: V3; scaleDenom: number }> = ({ position = [0, 0, 0], scaleDenom }) => {
  const geo = getMaketGeometry();
  const mat = getMaketMaterials();
  const grass = usePbrSet('grass', [1 / 3, 1 / 3]);
  const soil = usePbrSet('potting_soil', [0.7, 0.7]);
  const wood = useWoodTexture([1 / 13, 1 / 13]);
  const local = useMemo(
    () => ({
      board: new THREE.MeshPhysicalMaterial({
        map: wood,
        color: '#7d5a42',
        roughness: 0.46,
        clearcoat: 0.4,
        clearcoatRoughness: 0.32,
        envMapIntensity: 0.65,
      }),
      grass: new THREE.MeshStandardMaterial({ ...grass, roughness: 1, envMapIntensity: 0.45 }),
      soil: new THREE.MeshStandardMaterial({ ...soil, color: '#b9a693', roughness: 1, envMapIntensity: 0.35 }),
    }),
    [wood, grass, soil],
  );
  useEffect(() => () => Object.values(local).forEach((m) => m.dispose()), [local]);
  const plate = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: getMaketPlateTexture(scaleDenom, PLATE_W, PLATE_H, BAR_M),
        roughness: 0.42,
        envMapIntensity: 0.5,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    [scaleDenom],
  );
  useEffect(() => () => plate.dispose(), [plate]);

  return (
    <group position={position} scale={MAKET_UNIT}>
      <mesh geometry={geo.board} material={local.board} castShadow receiveShadow />
      <mesh geometry={geo.plate} material={plate} />
      <mesh geometry={geo.terrain} material={local.grass} receiveShadow />
      <mesh geometry={geo.paving} material={mat.paving} receiveShadow />
      <mesh geometry={geo.soil} material={local.soil} receiveShadow />
      <mesh geometry={geo.sand} material={mat.sand} receiveShadow />
      <mesh geometry={geo.water} material={mat.water} receiveShadow />
      <mesh geometry={geo.paint} material={mat.paint} castShadow receiveShadow />
      <mesh geometry={geo.metal} material={mat.metal} castShadow receiveShadow />
      <mesh geometry={geo.glass} material={mat.glass} receiveShadow />
      <mesh geometry={geo.roof} material={mat.roof} castShadow receiveShadow />
      <mesh geometry={geo.foliage} material={mat.foliage} castShadow receiveShadow />
      <mesh geometry={geo.lamps} material={mat.lamps} />
      <mesh geometry={geo.sign} material={mat.sign} />
      <Flag />
    </group>
  );
};
