import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LabLabel } from '../LabLabel';
import { SteelMaterial } from '../labGlassware';
import {
  Arrow,
  Beat,
  V2,
  V3,
  Vessel,
  clamp,
  fbm2,
  heightToNormalCanvas,
  lerp,
  makeCanvas,
  noise2,
  quatFromY,
  rng,
  setArrowLength,
  shellGeometry,
  smoothstep,
  spanMesh,
  tissueMaps,
  toTex,
  useDisposable,
} from './bioFluidKit';

/* ============================================================================
 * Cutaway heart (four-chamber section) for the anatomical teaching model.
 * Local frame: cut plane z = 0 facing +z, viewer's left = patient's right.
 * ========================================================================== */

const HEART_CTRL: V2[] = [
  [0.05, 0.66],
  [-0.35, 0.62],
  [-0.72, 0.5],
  [-0.92, 0.25],
  [-0.95, -0.02],
  [-0.86, -0.32],
  [-0.62, -0.66],
  [-0.25, -0.98],
  [0.12, -1.2],
  [0.32, -1.27],
  [0.52, -1.15],
  [0.78, -0.78],
  [0.95, -0.38],
  [1.0, 0.0],
  [0.9, 0.33],
  [0.62, 0.58],
  [0.32, 0.68],
];
const HC: V2 = [0.03, -0.2];
const Y_AV = -0.04;
const SHELL_DEPTH = 0.8;

interface Chamber {
  id: 'RA' | 'LA' | 'RV' | 'LV' | 'AO';
  c: V2;
  rx: number;
  ry: number;
  rot: number;
  depth: number;
  label: string;
}

const CHAMBERS: Chamber[] = [
  { id: 'RA', c: [-0.55, 0.27], rx: 0.27, ry: 0.21, rot: 0.1, depth: 0.3, label: 'Serambi kanan' },
  { id: 'LA', c: [0.56, 0.26], rx: 0.25, ry: 0.17, rot: -0.15, depth: 0.32, label: 'Serambi kiri' },
  { id: 'RV', c: [-0.42, -0.34], rx: 0.3, ry: 0.34, rot: 0.5, depth: 0.34, label: 'Bilik kanan' },
  { id: 'LV', c: [0.38, -0.5], rx: 0.21, ry: 0.44, rot: 0.42, depth: 0.44, label: 'Bilik kiri' },
  { id: 'AO', c: [0.1, 0.2], rx: 0.085, ry: 0.22, rot: -0.15, depth: 0.26, label: '' },
];

const chamber = (id: Chamber['id']) => CHAMBERS.find((c) => c.id === id)!;

/** Point on a chamber's (unwobbled) ellipse. */
function ellipsePt(ch: Chamber, t: number, scale = 1): THREE.Vector2 {
  const lx = ch.rx * Math.cos(t) * scale;
  const ly = ch.ry * Math.sin(t) * scale;
  const c = Math.cos(ch.rot);
  const s = Math.sin(ch.rot);
  return new THREE.Vector2(ch.c[0] + lx * c - ly * s, ch.c[1] + lx * s + ly * c);
}

function chamberAxis(ch: Chamber) {
  // local +y of the ellipse in heart space
  return new THREE.Vector2(-Math.sin(ch.rot), Math.cos(ch.rot));
}

function blob(ch: Chamber, n: number, seed: number): V2[] {
  const out: V2[] = [];
  for (let k = 0; k < n; k++) {
    const t = (k / n) * Math.PI * 2;
    const w = 1 + 0.035 * Math.sin(3 * t + seed) + 0.025 * Math.sin(5 * t + seed * 2.3) + 0.015 * Math.sin(9 * t + seed);
    const p = ellipsePt(ch, t, w);
    out.push([p.x, p.y]);
  }
  return out;
}

function sampleClosed(ctrl: V2[], n: number): V2[] {
  const curve = new THREE.CatmullRomCurve3(
    ctrl.map(([x, y]) => new THREE.Vector3(x, y, 0)),
    true,
    'centripetal',
  );
  return curve
    .getSpacedPoints(n)
    .slice(0, n)
    .map((p) => [p.x, p.y] as V2);
}

const OUTLINE = sampleClosed(HEART_CTRL, 160);

/** Outline radius (from HC) in direction theta, by interpolation over the sampled outline. */
const OUTLINE_POLAR = (() => {
  const arr = OUTLINE.map(([x, y]) => ({ a: Math.atan2(y - HC[1], x - HC[0]), r: Math.hypot(x - HC[0], y - HC[1]) }));
  arr.sort((p, q) => p.a - q.a);
  return arr;
})();
function outlineR(theta: number) {
  const a = OUTLINE_POLAR;
  let t = theta;
  if (t < a[0].a) t += Math.PI * 2;
  for (let i = 0; i < a.length; i++) {
    const p = a[i];
    const q = i + 1 < a.length ? a[i + 1] : { a: a[0].a + Math.PI * 2, r: a[0].r };
    if (t >= p.a && t <= q.a) return lerp(p.r, q.r, (t - p.a) / Math.max(1e-6, q.a - p.a));
  }
  return a[0].r;
}

/** Point on the back (posterior) surface of the heart plus its outward normal. */
function shellPoint(x: number, y: number, lift = 0) {
  const dx = x - HC[0];
  const dy = y - HC[1];
  const R = outlineR(Math.atan2(dy, dx));
  const s = Math.min(0.999, Math.hypot(dx, dy) / R);
  const z = -SHELL_DEPTH * Math.sqrt(1 - s * s);
  const n = new THREE.Vector3(dx / (R * R), dy / (R * R), z / (SHELL_DEPTH * SHELL_DEPTH)).normalize();
  return new THREE.Vector3(x, y, z).addScaledVector(n, lift);
}

/** Half-ellipsoid dome behind a closed outline (rim at z = 0, bulging towards -z). */
function domeGeometry(
  outline: V2[],
  c: V2,
  depth: number,
  rings: number,
  disp: (x: number, y: number, z: number, phi: number, j: number) => number,
  color?: (x: number, y: number, z: number) => THREE.Color,
) {
  const M = outline.length;
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const phi = (i / rings) * (Math.PI / 2);
    const s = Math.sin(phi);
    for (let j = 0; j <= M; j++) {
      const [ox, oy] = outline[j % M];
      const x = c[0] + (ox - c[0]) * s;
      const y = c[1] + (oy - c[1]) * s;
      const z0 = -depth * Math.cos(phi);
      const k = disp(x, y, z0, phi, j);
      const xx = c[0] + (x - c[0]) * (1 + k * 0.4 * s * Math.cos(phi));
      const yy = c[1] + (y - c[1]) * (1 + k * 0.4 * s * Math.cos(phi));
      const zz = z0 * (1 + k);
      pos.push(xx, yy, i === rings ? 0 : zz);
      uv.push(j / M, i / rings);
      if (color) {
        const cc = color(xx, yy, zz);
        col.push(cc.r, cc.g, cc.b);
      }
    }
  }
  const idx: number[] = [];
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < M; j++) {
      const a = i * (M + 1) + j;
      const b = (i + 1) * (M + 1) + j;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ---------------------------------------------------------------------------
 * Heartbeat vertex deformation (ventricles squeeze towards the apex axis in systole)
 * ------------------------------------------------------------------------- */

interface BeatUniforms {
  uBeatV: { value: number };
  uBeatA: { value: number };
}

const BEAT_GLSL = /* glsl */ `
  {
    float wv = 1.0 - smoothstep(${(Y_AV - 0.16).toFixed(3)}, ${(Y_AV + 0.12).toFixed(3)}, transformed.y);
    vec3 kk = vec3(1.0, 0.5, 1.0);
    transformed -= (transformed - vec3(0.2, -0.42, -0.36)) * kk * (0.085 * uBeatV * wv);
    transformed -= (transformed - vec3(0.0, 0.3, -0.3)) * kk * (0.06 * uBeatA * (1.0 - wv));
  }
`;

function patchBeat(m: THREE.Material, u: BeatUniforms) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uBeatV = u.uBeatV;
    sh.uniforms.uBeatA = u.uBeatA;
    sh.vertexShader =
      'uniform float uBeatV;\nuniform float uBeatA;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${BEAT_GLSL}`);
  };
  m.customProgramCacheKey = () => 'bio-heart-beat-v1';
}

/* ---------------------------------------------------------------------------
 * Cut-face texture painted in heart space (fat rim, myocardium, endocardium, annuli)
 * ------------------------------------------------------------------------- */

const BOUNDS = (() => {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  OUTLINE.forEach(([x, y]) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  });
  return { minX: minX - 0.02, minY: minY - 0.02, w: maxX - minX + 0.04, h: maxY - minY + 0.04 };
})();

function cutFaceMaps(holes: V2[][]) {
  const S = 512;
  const { canvas, ctx } = makeCanvas(S);
  const toPx = ([x, y]: V2): V2 => [((x - BOUNDS.minX) / BOUNDS.w) * S, (1 - (y - BOUNDS.minY) / BOUNDS.h) * S];
  const unit = S / BOUNDS.w;
  const path = (pts: V2[]) => {
    ctx.beginPath();
    pts.forEach((p, i) => {
      const [px, py] = toPx(p);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
  };
  ctx.fillStyle = '#c9a052';
  ctx.fillRect(0, 0, S, S);
  // Myocardium inset from the epicardial fat rim
  const inset = OUTLINE.map(([x, y]): V2 => {
    const dx = x - HC[0];
    const dy = y - HC[1];
    const d = Math.hypot(dx, dy);
    const k = Math.max(0, d - 0.04) / d;
    return [HC[0] + dx * k, HC[1] + dy * k];
  });
  ctx.save();
  path(OUTLINE);
  ctx.clip();
  path(inset);
  ctx.fillStyle = '#8e3a31';
  ctx.fill();
  // Fat pads in the atrioventricular groove and around the base
  const fat = (x: number, y: number, rx: number, ry: number) => {
    const [px, py] = toPx([x, y]);
    const g = ctx.createRadialGradient(px, py, 0, px, py, rx * unit);
    g.addColorStop(0, 'rgba(218,180,96,1)');
    g.addColorStop(0.7, 'rgba(210,170,88,0.9)');
    g.addColorStop(1, 'rgba(210,170,88,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(px, py, rx * unit, ry * unit, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  fat(-0.95, Y_AV, 0.13, 0.09);
  fat(1.0, Y_AV - 0.02, 0.13, 0.09);
  fat(0.05, 0.66, 0.16, 0.06);
  fat(0.34, -1.25, 0.09, 0.05);
  // Coronary vessels in section inside the fat pads
  const vesselDot = (x: number, y: number, r: number, wall: string) => {
    const [px, py] = toPx([x, y]);
    ctx.fillStyle = wall;
    ctx.beginPath();
    ctx.arc(px, py, r * unit, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a0c0a';
    ctx.beginPath();
    ctx.arc(px, py, r * unit * 0.55, 0, Math.PI * 2);
    ctx.fill();
  };
  vesselDot(-0.9, Y_AV + 0.01, 0.028, '#b8463a');
  vesselDot(-0.88, Y_AV - 0.06, 0.022, '#4d5288');
  vesselDot(0.95, Y_AV - 0.01, 0.026, '#b8463a');
  vesselDot(0.93, Y_AV - 0.08, 0.02, '#4d5288');
  // Fibrous annuli between atria and ventricles / LV and aortic root
  const band = (a: V2, b: V2, w: number) => {
    const [ax, ay] = toPx(a);
    const [bx, by] = toPx(b);
    ctx.strokeStyle = '#e3cfb2';
    ctx.lineCap = 'round';
    ctx.lineWidth = w * unit;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  };
  const RA = chamber('RA');
  const RV = chamber('RV');
  const LA = chamber('LA');
  const LV = chamber('LV');
  const AO = chamber('AO');
  const p2 = (v: THREE.Vector2): V2 => [v.x, v.y];
  const mid = (a: THREE.Vector2, b: THREE.Vector2) => p2(a.clone().add(b).multiplyScalar(0.5));
  // Annulus = the bridge between an atrium's floor and its ventricle's roof
  band(
    mid(ellipsePt(RA, -Math.PI / 2 - 0.45), ellipsePt(RV, Math.PI / 2 + 0.45)),
    mid(ellipsePt(RA, -Math.PI / 2 + 0.45), ellipsePt(RV, Math.PI / 2 - 0.45)),
    0.04,
  );
  band(
    mid(ellipsePt(LA, -Math.PI / 2 - 0.45), ellipsePt(LV, Math.PI / 2 + 0.35)),
    mid(ellipsePt(LA, -Math.PI / 2 + 0.45), ellipsePt(LV, Math.PI / 2 - 0.35)),
    0.04,
  );
  band(mid(ellipsePt(AO, -Math.PI / 2 - 0.6), ellipsePt(LV, Math.PI / 2 + 0.5)), mid(ellipsePt(AO, -Math.PI / 2 + 0.6), ellipsePt(LV, Math.PI / 2 + 0.1)), 0.035);
  // Endocardium lining around every cavity
  holes.forEach((h) => {
    path(h);
    ctx.strokeStyle = 'rgba(92,24,20,0.55)';
    ctx.lineWidth = 0.05 * unit;
    ctx.stroke();
    ctx.strokeStyle = '#4e1411';
    ctx.lineWidth = 0.022 * unit;
    ctx.stroke();
  });
  ctx.restore();

  // Fibre grain + height for the normal map
  const img = ctx.getImageData(0, 0, S, S);
  const height = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      // anisotropic noise = short, irregular muscle fascicles (no regular stripes)
      const warpU = u + 0.04 * fbm2(u * 6, v * 6, 1e6, 2, 4);
      const fib = fbm2(warpU * 90, v * 14, 1e6, 3, 5);
      const n = fbm2(u * 30, v * 30, 1e6, 3, 9);
      const k = 0.9 + 0.09 * fib + 0.06 * n;
      const i = (y * S + x) * 4;
      img.data[i] = Math.min(255, img.data[i] * k);
      img.data[i + 1] = Math.min(255, img.data[i + 1] * k);
      img.data[i + 2] = Math.min(255, img.data[i + 2] * k);
      const lum = (img.data[i] + img.data[i + 1] + img.data[i + 2]) / 765;
      height[y * S + x] = fib * 0.35 + n * 0.5 + lum * 0.6;
    }
  }
  ctx.putImageData(img, 0, 0);
  const map = toTex(canvas, true, [1 / BOUNDS.w, 1 / BOUNDS.h], false);
  map.offset.set(-BOUNDS.minX / BOUNDS.w, -BOUNDS.minY / BOUNDS.h);
  const normalMap = toTex(heightToNormalCanvas(height, S, S, 1.6, false), false, [1 / BOUNDS.w, 1 / BOUNDS.h], false);
  normalMap.offset.copy(map.offset);
  return {
    map,
    normalMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
    },
  };
}

/* ---------------------------------------------------------------------------
 * Heart model
 * ------------------------------------------------------------------------- */

const MYO = new THREE.Color('#7a2a22');
const MYO_DARK = new THREE.Color('#5e1d18');
const FAT = new THREE.Color('#d2aa58');

function fatWeight(x: number, y: number, z: number) {
  const g1 = Math.exp(-(((y - Y_AV) / 0.085) ** 2));
  const g2 = smoothstep(0.36, 0.62, y) * 0.8;
  const grooveX = 0.12 - 0.25 * (Y_AV - y);
  const g3 = y < Y_AV ? Math.exp(-(((x - grooveX) / 0.07) ** 2)) * 0.9 * smoothstep(-0.1, -0.4, z) : 0;
  const n = fbm2(x * 7 + 3, y * 7 + 1, 1e6, 3, 21);
  return clamp(Math.max(g1, g2, g3) * (0.7 + 0.6 * n), 0, 1);
}

interface Leaflet {
  anchor: THREE.Vector2;
  open: number;
  closed: number;
  len: number;
  kind: 'av' | 'sl';
  papillary?: THREE.Vector3;
}

function angleOf(v: THREE.Vector2) {
  return Math.atan2(v.y, v.x);
}

function buildLeaflets(): Leaflet[] {
  const out: Leaflet[] = [];
  const av = (ventricle: Chamber) => {
    const a = ellipsePt(ventricle, Math.PI / 2 + 0.5);
    const b = ellipsePt(ventricle, Math.PI / 2 - 0.5);
    const axis = chamberAxis(ventricle);
    const down = axis.clone().multiplyScalar(-1);
    const lowC = new THREE.Vector2(...ventricle.c).addScaledVector(axis, -ventricle.ry * 0.5);
    const len = a.distanceTo(b) * 0.56;
    [
      [a, b],
      [b, a],
    ].forEach(([p, q], k) => {
      const away = p.clone().sub(q).normalize();
      const open = lowC.clone().sub(p).normalize().addScaledVector(away, 0.35).normalize();
      const closed = q.clone().sub(p).normalize().multiplyScalar(1).addScaledVector(down, 0.3).normalize();
      const pp = ellipsePt(ventricle, -Math.PI / 2 + (k === 0 ? 0.9 : -0.9), 0.55);
      out.push({ anchor: p, open: angleOf(open), closed: angleOf(closed), len, kind: 'av', papillary: new THREE.Vector3(pp.x, pp.y, -0.16) });
    });
  };
  av(chamber('RV'));
  av(chamber('LV'));
  const ao = chamber('AO');
  const a = ellipsePt(ao, -0.55);
  const b = ellipsePt(ao, Math.PI + 0.55);
  const up = chamberAxis(ao);
  const len = a.distanceTo(b) * 0.55;
  [
    [a, b],
    [b, a],
  ].forEach(([p, q]) => {
    const away = p.clone().sub(q).normalize();
    out.push({
      anchor: p,
      open: angleOf(up.clone().addScaledVector(away, 0.12).normalize()),
      closed: angleOf(q.clone().sub(p).normalize().addScaledVector(up, 0.15).normalize()),
      len,
      kind: 'sl',
    });
  });
  return out;
}

function lerpAngle(a: number, b: number, t: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export const HeartModel: React.FC<{ beat: React.RefObject<Beat> }> = ({ beat }) => {
  const uniforms = useMemo<BeatUniforms>(() => ({ uBeatV: { value: 0 }, uBeatA: { value: 0 } }), []);
  const holes = useMemo(() => CHAMBERS.map((c, i) => blob(c, 56, i * 1.7 + 0.4)), []);

  const shellMaps = useDisposable(
    () => tissueMaps({ base: '#ffffff', seed: 5, streaks: 6, warp: 2.6, contrast: 0.07, mottle: 0.22, normalStrength: 0.9, repeat: [2, 1] }),
    [],
  );
  const cavityMaps = useDisposable(
    () => tissueMaps({ base: '#ffffff', seed: 9, streaks: 5, warp: 3, contrast: 0.1, mottle: 0.45, normalStrength: 2.6, repeat: [2, 2] }),
    [],
  );
  const capMaps = useDisposable(() => cutFaceMaps(holes), [holes]);

  const shellGeo = useDisposable(
    () =>
      domeGeometry(
        OUTLINE,
        HC,
        SHELL_DEPTH,
        30,
        (x, y, z) => {
          const f = fatWeight(x, y, z);
          return 0.035 * (fbm2(x * 6, y * 6, 1e6, 3, 2) - 0.5) + 0.03 * f * noise2(x * 22, y * 22, 1e6, 8);
        },
        (x, y, z) => {
          const f = smoothstep(0.35, 0.72, fatWeight(x, y, z));
          const shade = 0.85 + 0.3 * fbm2(x * 9, y * 9, 1e6, 3, 13);
          return MYO_DARK.clone().lerp(MYO, shade - 0.5).lerp(FAT, f).multiplyScalar(0.95 + 0.1 * shade);
        },
      ),
    [],
  );
  const capGeo = useDisposable(() => {
    const shape = new THREE.Shape(OUTLINE.map(([x, y]) => new THREE.Vector2(x, y)));
    holes.forEach((h) => shape.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))));
    return new THREE.ShapeGeometry(shape);
  }, [holes]);
  const cavityGeos = useMemo(
    () =>
      CHAMBERS.map((ch, i) =>
        domeGeometry(holes[i], ch.c, ch.depth, 12, (x, y, _z, phi) => {
          const trab = ch.id === 'RV' || ch.id === 'LV' ? 0.16 : 0.08;
          return trab * (noise2(x * 26 + i, y * 9, 1e6, 3 + i) - 0.5) * Math.sin(phi) + 0.05 * (fbm2(x * 8, y * 8, 1e6, 2, i) - 0.5);
        }),
      ),
    [holes],
  );
  useEffect(() => () => cavityGeos.forEach((g) => g.dispose()), [cavityGeos]);

  const mats = useMemo(() => {
    const shell = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      map: shellMaps.map,
      normalMap: shellMaps.normalMap,
      normalScale: new THREE.Vector2(0.3, 0.3),
      roughness: 0.36,
      clearcoat: 0.85,
      clearcoatRoughness: 0.22,
      sheen: 0.55,
      sheenColor: new THREE.Color('#ff9c88'),
      sheenRoughness: 0.45,
      side: THREE.DoubleSide,
    });
    const cap = new THREE.MeshPhysicalMaterial({
      map: capMaps.map,
      normalMap: capMaps.normalMap,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.42,
      clearcoat: 0.55,
      clearcoatRoughness: 0.3,
      sheen: 0.35,
      sheenColor: new THREE.Color('#ffb4a4'),
      side: THREE.DoubleSide,
    });
    const cavity = new THREE.MeshPhysicalMaterial({
      color: '#5a1612',
      map: cavityMaps.map,
      normalMap: cavityMaps.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.26,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
      sheen: 0.25,
      sheenColor: new THREE.Color('#ff7060'),
      side: THREE.DoubleSide,
    });
    [shell, cap, cavity].forEach((m) => patchBeat(m, uniforms));
    return { shell, cap, cavity };
  }, [shellMaps, capMaps, cavityMaps, uniforms]);
  useEffect(
    () => () => {
      mats.shell.dispose();
      mats.cap.dispose();
      mats.cavity.dispose();
    },
    [mats],
  );

  const vesselMats = useMemo(() => {
    const mk = (color: string, sheen: string) =>
      new THREE.MeshPhysicalMaterial({
        color,
        map: shellMaps.map,
        roughness: 0.34,
        clearcoat: 0.75,
        clearcoatRoughness: 0.2,
        sheen: 0.4,
        sheenColor: new THREE.Color(sheen),
        side: THREE.DoubleSide,
      });
    return {
      artery: mk('#a4302a', '#ff9a8a'),
      vein: mk('#3e5c9c', '#9fb4ff'),
      pulmVein: mk('#8a3046', '#ff9ab4'),
      coronary: mk('#b5382c', '#ffa090'),
      coronaryVein: mk('#4a4f86', '#a0a8ff'),
    };
  }, [shellMaps]);
  useEffect(() => () => Object.values(vesselMats).forEach((m) => m.dispose()), [vesselMats]);

  // Coronary vessels hug the posterior surface along the grooves
  const coronaries = useMemo(() => {
    const onShell = (pts: V2[], lift: number): V3[] => pts.map(([x, y]) => shellPoint(x, y, lift).toArray() as V3);
    return {
      rca: onShell(
        [
          [-0.45, 0.02],
          [-0.72, Y_AV + 0.02],
          [-0.9, Y_AV],
          [-0.9, -0.22],
          [-0.8, -0.46],
          [-0.62, -0.7],
        ],
        0.03,
      ),
      lcx: onShell(
        [
          [0.45, 0.0],
          [0.78, Y_AV],
          [0.95, Y_AV - 0.04],
          [0.92, -0.32],
          [0.8, -0.66],
          [0.6, -0.98],
        ],
        0.03,
      ),
      gcv: onShell(
        [
          [0.5, -0.06],
          [0.8, Y_AV - 0.07],
          [0.93, -0.14],
          [0.88, -0.42],
        ],
        0.025,
      ),
      pd: onShell(
        [
          [0.1, -0.08],
          [0.12, -0.4],
          [0.22, -0.75],
          [0.3, -1.05],
        ],
        0.028,
      ),
    };
  }, []);

  const leaflets = useMemo(() => buildLeaflets(), []);
  const leafletRefs = useRef<(THREE.Group | null)[]>([]);
  const chordRefs = useRef<(THREE.Mesh | null)[]>([]);
  const valveState = useRef({ av: 0, sl: 0 });
  const tmpA = useMemo(() => new THREE.Vector3(), []);
  const tmpB = useMemo(() => new THREE.Vector3(), []);
  const leafletGeo = useDisposable(() => new THREE.SphereGeometry(1, 20, 12), []);
  const chordGeo = useDisposable(() => new THREE.CylinderGeometry(1, 1, 1, 5).translate(0, 0.5, 0), []);

  useFrame((_, delta) => {
    const b = beat.current;
    if (!b) return;
    uniforms.uBeatV.value = b.v;
    uniforms.uBeatA.value = b.a;
    const vs = valveState.current;
    const k = Math.min(1, delta * 22);
    vs.av += ((b.v > 0.04 ? 1 : 0) - vs.av) * k;
    vs.sl += ((b.v > 0.12 ? 1 : 0) - vs.sl) * k;
    leaflets.forEach((l, i) => {
      const g = leafletRefs.current[i];
      if (!g) return;
      const t = l.kind === 'av' ? vs.av : 1 - vs.sl;
      const ang = lerpAngle(l.open, l.closed, t);
      g.rotation.z = ang + Math.PI / 2;
      if (l.papillary) {
        // tip of the leaflet in heart space
        tmpA.set(l.anchor.x + Math.cos(ang) * l.len, l.anchor.y + Math.sin(ang) * l.len, -0.035);
        tmpB.copy(l.papillary);
        spanMesh(chordRefs.current[i * 2], tmpA, tmpB, 0.0045);
        tmpA.set(l.anchor.x + Math.cos(ang) * l.len * 0.7, l.anchor.y + Math.sin(ang) * l.len * 0.7, -0.04);
        spanMesh(chordRefs.current[i * 2 + 1], tmpA, tmpB, 0.0035);
      }
    });
  });

  const leafletMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#ead2bd',
        roughness: 0.3,
        clearcoat: 0.9,
        clearcoatRoughness: 0.15,
        sheen: 0.5,
        sheenColor: new THREE.Color('#fff0e0'),
        transmission: 0,
      }),
    [],
  );
  const chordMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#f1e4d2', roughness: 0.4 }), []);
  useEffect(
    () => () => {
      leafletMat.dispose();
      chordMat.dispose();
    },
    [leafletMat, chordMat],
  );

  // Great vessels (heart space)
  const aorta: V3[] = [
    [0.12, 0.42, -0.3],
    [0.13, 0.85, -0.3],
    [0.2, 1.17, -0.36],
    [0.42, 1.3, -0.48],
    [0.66, 1.22, -0.62],
    [0.82, 0.95, -0.74],
    [0.86, 0.45, -0.82],
    [0.86, -0.4, -0.86],
    [0.85, -1.4, -0.86],
    [0.85, -2.45, -0.86],
  ];
  const branches: { path: V3[]; r: number }[] = [
    { path: [[0.27, 1.22, -0.4], [0.24, 1.45, -0.38], [0.2, 1.66, -0.36]], r: 0.065 },
    { path: [[0.44, 1.3, -0.5], [0.45, 1.5, -0.52], [0.46, 1.66, -0.53]], r: 0.048 },
    { path: [[0.6, 1.26, -0.6], [0.66, 1.45, -0.64], [0.74, 1.6, -0.68]], r: 0.052 },
  ];
  const pulmTrunk: V3[] = [
    [0.29, 0.54, -0.14],
    [0.32, 0.8, -0.12],
    [0.31, 1.0, -0.2],
  ];
  const lpa: V3[] = [
    [0.31, 1.0, -0.2],
    [0.55, 1.03, -0.28],
    [0.84, 0.99, -0.4],
  ];
  const rpa: V3[] = [
    [0.31, 1.0, -0.2],
    [0.12, 1.02, -0.5],
    [-0.16, 0.98, -0.66],
  ];
  const svc: V3[] = [
    [-0.58, 0.45, -0.32],
    [-0.6, 0.85, -0.33],
    [-0.62, 1.28, -0.34],
  ];
  const ivc: V3[] = [
    [-0.6, -0.05, -0.42],
    [-0.62, -0.35, -0.44],
    [-0.64, -0.62, -0.45],
  ];
  const pv1: V3[] = [
    [0.72, 0.34, -0.36],
    [0.92, 0.4, -0.42],
    [1.1, 0.44, -0.46],
  ];
  const pv2: V3[] = [
    [0.72, 0.16, -0.36],
    [0.92, 0.12, -0.44],
    [1.08, 0.06, -0.5],
  ];

  return (
    <group>
      {/* Myocardium */}
      <mesh geometry={shellGeo} material={mats.shell} castShadow receiveShadow />
      <mesh geometry={capGeo} material={mats.cap} receiveShadow />
      {cavityGeos.map((g, i) => (
        <mesh key={CHAMBERS[i].id} geometry={g} material={mats.cavity} receiveShadow />
      ))}

      {/* Papillary muscles */}
      {leaflets
        .filter((l) => l.papillary)
        .map((l, i) => (
          <mesh
            key={`pap${i}`}
            position={[l.papillary!.x, l.papillary!.y - 0.03, l.papillary!.z - 0.04]}
            rotation={[0.5, 0, 0]}
            material={mats.cavity}
          >
            <coneGeometry args={[0.04, 0.12, 12]} />
          </mesh>
        ))}

      {/* Valve leaflets + chordae tendineae */}
      {leaflets.map((l, i) => (
        <group key={`lf${i}`} ref={(g) => void (leafletRefs.current[i] = g)} position={[l.anchor.x, l.anchor.y, -0.035]}>
          <mesh
            geometry={leafletGeo}
            material={leafletMat}
            position={[0, -l.len / 2, 0]}
            scale={[l.kind === 'av' ? 0.02 : 0.015, l.len / 2, 0.035]}
          />
        </group>
      ))}
      {leaflets.map((l, i) =>
        l.papillary
          ? [0, 1].map((k) => (
              <mesh key={`ch${i}${k}`} ref={(m) => void (chordRefs.current[i * 2 + k] = m)} geometry={chordGeo} material={chordMat} />
            ))
          : null,
      )}

      {/* Great vessels */}
      <Vessel path={aorta} r0={0.15} r1={0.13} material={vesselMats.artery} cutEnd={false} tubular={120} />
      {branches.map((b, i) => (
        <Vessel key={`br${i}`} path={b.path} r0={b.r} r1={b.r * 0.92} material={vesselMats.artery} />
      ))}
      <Vessel path={pulmTrunk} r0={0.12} r1={0.11} material={vesselMats.vein} cutEnd={false} />
      <mesh position={[0.31, 1.0, -0.2]} material={vesselMats.vein}>
        <sphereGeometry args={[0.11, 20, 14]} />
      </mesh>
      <Vessel path={lpa} r0={0.085} r1={0.075} material={vesselMats.vein} />
      <Vessel path={rpa} r0={0.085} r1={0.075} material={vesselMats.vein} />
      <Vessel path={svc} r0={0.11} r1={0.1} material={vesselMats.vein} />
      <Vessel path={ivc} r0={0.11} r1={0.105} material={vesselMats.vein} />
      <Vessel path={pv1} r0={0.06} r1={0.055} material={vesselMats.pulmVein} />
      <Vessel path={pv2} r0={0.06} r1={0.055} material={vesselMats.pulmVein} />

      {/* Coronary circulation on the epicardium */}
      <Vessel path={coronaries.rca} r0={0.026} r1={0.018} material={vesselMats.coronary} cutEnd={false} castShadow={false} />
      <Vessel path={coronaries.lcx} r0={0.026} r1={0.017} material={vesselMats.coronary} cutEnd={false} castShadow={false} />
      <Vessel path={coronaries.pd} r0={0.022} r1={0.014} material={vesselMats.coronary} cutEnd={false} castShadow={false} />
      <Vessel path={coronaries.gcv} r0={0.022} r1={0.016} material={vesselMats.coronaryVein} cutEnd={false} castShadow={false} />

      {/* Chamber labels */}
      {CHAMBERS.filter((c) => c.label).map((c) => (
        <LabLabel key={c.id} position={[c.c[0], c.c[1], 0.12]} text={c.label} fontSize={0.085} color="#1e293b" />
      ))}
      <LabLabel position={[0.48, 1.52, -0.45]} text="Aorta" fontSize={0.11} color="#991b1b" />
      <LabLabel position={[1.08, 1.08, -0.35]} text="Arteri paru-paru" fontSize={0.09} color="#1e3a8a" />
      <LabLabel position={[-0.68, 1.44, -0.3]} text="Vena kava" fontSize={0.09} color="#1e3a8a" />
      <LabLabel position={[0.12, -0.1, 0.12]} text="Katup" fontSize={0.075} color="#334155" />
    </group>
  );
};

/* ============================================================================
 * Artery segment (magnified cutaway): intima / media / adventitia, plaque,
 * red blood cells and Pascal pressure arrows.
 * ========================================================================== */

export const ART_L = 4.2;
export const ART_R_LUMEN = 0.3;
const R_INTIMA = 0.33;
const R_MEDIA = 0.42;
const R_ADV = 0.48;
const PLAQUE_C = ART_L * 0.55;
const PLAQUE_HALF = 0.55;
const PLAQUE_FALL = 0.5;

/** 0–1 plaque profile along the artery (local y = axial). */
export function plaqueBump(y: number) {
  const d = Math.abs(y - PLAQUE_C);
  if (d <= PLAQUE_HALF) return 1;
  if (d >= PLAQUE_HALF + PLAQUE_FALL) return 0;
  const t = (d - PLAQUE_HALF) / PLAQUE_FALL;
  return Math.cos((t * Math.PI) / 2) ** 2;
}

// Cutaway wedge facing the camera (world (y, z) ≈ (0.6, 0.8) after the -90° roll about z)
const ART_PSI_C = -Math.asin(0.6);
const ART_W = 1.25;
const ART_PSI0 = ART_PSI_C + ART_W;
const ART_PSI1 = ART_PSI_C + Math.PI * 2 - ART_W;

function biconcaveGeometry() {
  const pts: THREE.Vector2[] = [];
  const N = 18;
  const h = (r: number) => 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r ** 4);
  for (let k = 0; k <= N; k++) {
    const r = Math.sin(((k / N) * Math.PI) / 2) * 0.999;
    pts.push(new THREE.Vector2(Math.max(0.001, r), -Math.max(0.035, h(r))));
  }
  for (let k = N; k >= 0; k--) {
    const r = Math.sin(((k / N) * Math.PI) / 2) * 0.999;
    pts.push(new THREE.Vector2(Math.max(0.001, r), Math.max(0.035, h(r))));
  }
  return new THREE.LatheGeometry(pts, 24);
}

export function useRbcGeometry() {
  return useDisposable(() => biconcaveGeometry(), []);
}

/** Per-cell colour variation; re-applied whenever the instanced mesh is (re)created. */
export function colorCells(m: THREE.InstancedMesh, count: number, seed: number) {
  const c = new THREE.Color();
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    c.set('#a3141b').offsetHSL((r() - 0.5) * 0.02, 0, (r() - 0.5) * 0.08);
    m.setColorAt(i, c);
  }
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
  m.userData.colored = true;
}

export function makeRbcMaterial() {
  return new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    roughness: 0.36,
    clearcoat: 0.5,
    clearcoatRoughness: 0.3,
    sheen: 0.7,
    sheenColor: new THREE.Color('#ff6a55'),
    sheenRoughness: 0.4,
  });
}

const RBC_COUNT = 300;
const RBC_R = 0.055;

interface Layer {
  rIn: number;
  rOut: number;
  surface: THREE.Material;
  section: THREE.Material;
}

export const ArterySegment: React.FC<{
  beat: React.RefObject<Beat>;
  lumenFraction: number;
  speedRatio: number;
  showVectors: boolean;
}> = ({ beat, lumenFraction, speedRatio, showVectors }) => {
  const lf = Math.round(lumenFraction * 100) / 100;

  /* Materials --------------------------------------------------------------- */
  const intimaMaps = useDisposable(() => tissueMaps({ base: '#ecc0b4', seed: 31, streaks: 8, contrast: 0.12, mottle: 0.2, normalStrength: 0.8, repeat: [4, 2] }), []);
  const mediaMaps = useDisposable(() => tissueMaps({ base: '#c4625a', seed: 32, streaks: 40, warp: 0.25, contrast: 0.3, mottle: 0.2, normalStrength: 1.6, repeat: [3, 1] }), []);
  const advMaps = useDisposable(
    () => tissueMaps({ base: '#e2c3a6', seed: 33, streaks: 14, warp: 1.6, contrast: 0.35, mottle: 0.35, speckle: '#b54436', speckleAmount: 0.04, normalStrength: 2.2, repeat: [3, 2] }),
    [],
  );
  const plaqueMaps = useDisposable(
    () => tissueMaps({ base: '#e3bb58', seed: 34, streaks: 6, warp: 2, contrast: 0.3, mottle: 0.45, speckle: '#fff6d8', speckleAmount: 0.08, normalStrength: 3, repeat: [2, 2] }),
    [],
  );

  const layers = useMemo(() => {
    const phys = (maps: { map: THREE.Texture; normalMap: THREE.Texture }, rough: number, cc: number, sheen: string) =>
      new THREE.MeshPhysicalMaterial({
        map: maps.map,
        normalMap: maps.normalMap,
        normalScale: new THREE.Vector2(0.6, 0.6),
        roughness: rough,
        clearcoat: cc,
        clearcoatRoughness: 0.2,
        sheen: 0.4,
        sheenColor: new THREE.Color(sheen),
        side: THREE.DoubleSide,
      });
    const intima = phys(intimaMaps, 0.22, 1, '#fff0ea');
    const media = phys(mediaMaps, 0.38, 0.6, '#ffb0a0');
    const adv = phys(advMaps, 0.55, 0.3, '#fff2e4');
    const plaque = phys(plaqueMaps, 0.32, 0.7, '#fff6d0');
    return { intima, media, adv, plaque };
  }, [intimaMaps, mediaMaps, advMaps, plaqueMaps]);
  useEffect(() => () => Object.values(layers).forEach((m) => m.dispose()), [layers]);

  const layerList: Layer[] = [
    { rIn: ART_R_LUMEN, rOut: R_INTIMA, surface: layers.intima, section: layers.intima },
    { rIn: R_INTIMA, rOut: R_MEDIA, surface: layers.media, section: layers.media },
    { rIn: R_MEDIA, rOut: R_ADV, surface: layers.adv, section: layers.adv },
  ];

  const layerGeos = useMemo(
    () =>
      layerList.map((l, i) =>
        wallLayerGeometry(i, l.rIn, l.rOut),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  useEffect(() => () => layerGeos.forEach((g) => g.dispose()), [layerGeos]);

  const plaqueGeo = useMemo(() => {
    if (lf > 0.995) return null;
    const depth = (y: number, psi: number) => {
      const b = plaqueBump(y);
      const lump = 1 + 0.18 * (fbm2(y * 3, psi * 2, 1e6, 3, 7) - 0.5);
      return ART_R_LUMEN * (1 - lf) * b * lump;
    };
    return shellGeometry({
      y0: PLAQUE_C - PLAQUE_HALF - PLAQUE_FALL,
      y1: PLAQUE_C + PLAQUE_HALF + PLAQUE_FALL,
      ny: 40,
      psi0: ART_PSI0,
      psi1: ART_PSI1,
      npsi: 64,
      rOut: () => ART_R_LUMEN + 0.004,
      rIn: (y, psi) => ART_R_LUMEN + 0.003 - depth(y, psi),
    });
  }, [lf]);
  useEffect(() => () => plaqueGeo?.dispose(), [plaqueGeo]);

  /* Red blood cells ----------------------------------------------------------- */
  const rbcGeo = useRbcGeometry();
  const rbcMat = useMemo(() => makeRbcMaterial(), []);
  useEffect(() => () => rbcMat.dispose(), [rbcMat]);
  const cellsRef = useRef<THREE.InstancedMesh>(null);
  const cells = useMemo(() => {
    const r = rng(77);
    return Array.from({ length: RBC_COUNT }, () => ({
      u: r() * ART_L,
      rho: Math.sqrt(r()) * 0.92,
      ang: r() * Math.PI * 2,
      drift: (r() - 0.5) * 0.6,
      q: new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6.28, r() * 6.28, r() * 6.28)),
      axis: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(),
      spin: 0.8 + r() * 2.2,
      s: 0.85 + r() * 0.3,
    }));
  }, []);

  const params = useRef({ lf, speedRatio });
  useEffect(() => {
    params.current = { lf, speedRatio };
  }, [lf, speedRatio]);

  const wallGroup = useRef<THREE.Group>(null);
  const arrowRefs = useRef<(THREE.Group | null)[]>([]);
  const tmp = useMemo(() => ({ o: new THREE.Object3D(), q: new THREE.Quaternion() }), []);
  const time = useRef(0);

  const arrows = useMemo(() => {
    const out: { pos: V3; dir: V3; u: number }[] = [];
    [0.55, 1.45, 3.7].forEach((u) => {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + 0.3;
        out.push({ pos: [u, 0, 0], dir: [0, Math.cos(a), Math.sin(a)], u });
      }
    });
    return out;
  }, []);

  useFrame((_, delta) => {
    const b = beat.current;
    const d = Math.min(delta, 0.05);
    time.current += d;
    if (!b) return;
    const { lf: f0, speedRatio: sr } = params.current;
    // Wall distends slightly with each pressure wave
    const s = 1 + 0.03 * b.pulse;
    wallGroup.current?.scale.set(1, s, s);

    const m = cellsRef.current;
    if (m) {
      if (!m.userData.colored) colorCells(m, RBC_COUNT, 12);
      const vBase = 0.22 + 1.05 * b.flowArt;
      const { o, q } = tmp;
      for (let i = 0; i < RBC_COUNT; i++) {
        const c = cells[i];
        const f = 1 - (1 - f0) * plaqueBump(c.u);
        const local = Math.min(sr, 1 / Math.max(0.05, f * f));
        c.u += vBase * local * (1.2 - 0.55 * c.rho * c.rho) * d;
        if (c.u > ART_L) {
          c.u -= ART_L;
          c.ang = Math.random() * Math.PI * 2;
        }
        c.ang += c.drift * d;
        const rMax = Math.max(0.01, ART_R_LUMEN * f * s - RBC_R * 0.8);
        const rr = c.rho * rMax;
        o.position.set(c.u, Math.cos(c.ang) * rr, Math.sin(c.ang) * rr);
        q.setFromAxisAngle(c.axis, time.current * c.spin * (0.6 + local * 0.4));
        o.quaternion.copy(c.q).multiply(q);
        const squeeze = clamp(f * 1.6, 0.7, 1);
        o.scale.set(RBC_R * c.s * squeeze, RBC_R * c.s, RBC_R * c.s * squeeze);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    }

    if (showVectors) {
      const len = 0.12 + 0.17 * b.pulse;
      arrows.forEach((a, i) => {
        const g = arrowRefs.current[i];
        if (!g) return;
        const f = 1 - (1 - f0) * plaqueBump(a.u);
        const wallR = ART_R_LUMEN * f * s;
        const l = Math.min(len, wallR * 0.85);
        g.position.set(a.pos[0], a.dir[1] * (wallR - l), a.dir[2] * (wallR - l));
        setArrowLength(g, l, 0.018);
      });
    }
  });

  return (
    <group>
      {/* Wall layers: shell axis is local +y, rolled -90° about z so it runs along +x */}
      <group ref={wallGroup}>
        <group rotation={[0, 0, -Math.PI / 2]}>
          {layerGeos.map((g, i) => (
            <mesh key={i} geometry={g} material={[layerList[i].surface, layerList[i].section, layerList[i].surface]} castShadow receiveShadow />
          ))}
          {plaqueGeo && <mesh geometry={plaqueGeo} material={[layers.plaque, layers.plaque, layers.plaque]} receiveShadow />}
        </group>
      </group>

      <instancedMesh ref={cellsRef} args={[rbcGeo, rbcMat, RBC_COUNT]} frustumCulled={false} />

      {showVectors &&
        arrows.map((a, i) => (
          <ArrowLocal
            key={i}
            ref={(g) => void (arrowRefs.current[i] = g)}
            dir={a.dir}
          />
        ))}
    </group>
  );
};

function wallLayerGeometry(i: number, rIn: number, rOut: number) {
  return shellGeometry({
    y0: 0,
    y1: ART_L,
    ny: 24,
    psi0: ART_PSI0,
    psi1: ART_PSI1,
    npsi: 72,
    nr: 2,
    rOut: (y, psi) => rOut + (i === 2 ? 0.006 * Math.sin(psi * 7 + y * 3) : 0),
    rIn: () => rIn,
    capBottom: true,
    capTop: true,
  });
}

const ArrowLocal = React.forwardRef<THREE.Group, { dir: V3 }>(({ dir }, ref) => {
  const q = useMemo(() => quatFromY(dir), [dir]);
  return <Arrow ref={ref} color="#f59e0b" thickness={0.018} quaternion={q} />;
});
ArrowLocal.displayName = 'ArrowLocal';

/* Display base shared by the heart + artery model */
export const DisplayPlinth: React.FC<{ width: number; depth: number; position: V3 }> = ({ width, depth, position }) => {
  const geo = useDisposable(() => {
    const w = width / 2 - 0.25;
    const d = depth / 2 - 0.25;
    const s = new THREE.Shape();
    const r = 0.25;
    s.moveTo(-w, -d - r);
    s.lineTo(w, -d - r);
    s.quadraticCurveTo(w + r, -d - r, w + r, -d);
    s.lineTo(w + r, d);
    s.quadraticCurveTo(w + r, d + r, w, d + r);
    s.lineTo(-w, d + r);
    s.quadraticCurveTo(-w - r, d + r, -w - r, d);
    s.lineTo(-w - r, -d);
    s.quadraticCurveTo(-w - r, -d - r, -w, -d - r);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 4, curveSegments: 12 });
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0.04, 0);
    return g;
  }, [width, depth]);
  return (
    <group position={position}>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshPhysicalMaterial color="#17191c" roughness={0.3} clearcoat={1} clearcoatRoughness={0.08} />
      </mesh>
    </group>
  );
};

/** Chrome support rod with a soft pad. */
export const SupportRod: React.FC<{ from: V3; to: V3 }> = ({ from, to }) => {
  const ref = useRef<THREE.Mesh>(null);
  useEffect(() => {
    spanMesh(ref.current, new THREE.Vector3(...from), new THREE.Vector3(...to), 0.035);
  }, [from, to]);
  const unit = useDisposable(() => new THREE.CylinderGeometry(1, 1, 1, 16).translate(0, 0.5, 0), []);
  return (
    <group>
      <mesh ref={ref} geometry={unit} castShadow>
        <SteelMaterial roughness={0.14} />
      </mesh>
      <mesh position={to}>
        <sphereGeometry args={[0.07, 16, 12]} />
        <meshPhysicalMaterial color="#2a2c30" roughness={0.6} />
      </mesh>
      <mesh position={[from[0], from[1] + 0.02, from[2]]}>
        <cylinderGeometry args={[0.12, 0.14, 0.04, 24]} />
        <SteelMaterial roughness={0.2} />
      </mesh>
    </group>
  );
};

