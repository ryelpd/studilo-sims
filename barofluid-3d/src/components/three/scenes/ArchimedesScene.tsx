import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { QuadraticBezierLine, RoundedBox } from '@react-three/drei';
import type { QuadraticBezierLineRef } from '@react-three/drei';
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  FLUIDS,
  archimedes,
  bubbleAtDepth,
  clamp01,
  fmt,
  steelVsHull,
  submarine,
} from '../../../physics/fluidEngine';
import type { FloatState, FluidId, MaterialId } from '../../../physics/fluidEngine';
import { getBaro, setBaro, useBaro } from '../../../store/baroStore';
import {
  BossHead,
  GLASS_RENDER_ORDER,
  Glass,
  GlassTube,
  LIQUID_RENDER_ORDER,
  RetortStand,
  Rod,
  SteelMaterial,
  getGlassMaterial,
  liquidLathe,
  thickLathe,
} from '../labGlassware';
import { getBrushedMetalMaps, getGranularMaps } from '../pbr/textures';
import { LabLabel } from '../LabLabel';
import { useAxisDrag } from '../interaction';
import { ScaledFrame } from '../scaledFrame';
import { TABLE_TOP_Y } from '../SceneViewport';

/* ============================================================================
 * Modul 3 — Archimedes (Sub-Lab 3A) & Teknologi apung (Sub-Lab 3B)
 * All physics comes from fluidEngine; this file only renders and animates.
 * ========================================================================== */

const T = TABLE_TOP_Y;
type V3 = [number, number, number];

const damp = (c: number, t: number, rate: number, dt: number) => c + (t - c) * (1 - Math.exp(-rate * dt));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------------------------------------------------------------------------
 * Procedural canvas textures (all created per mount and disposed by callers)
 * ------------------------------------------------------------------------- */

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  return { canvas, ctx };
}

function toTex(canvas: HTMLCanvasElement, srgb = true, repeat = false) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** Tileable bilinear value noise in [0, 1]. */
function valueNoise(size: number, cells: number, rand: () => number) {
  const g = Array.from({ length: cells * cells }, () => rand());
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const fy = (y / size) * cells;
    const y0 = Math.floor(fy);
    const ty = smooth(0, 1, fy - y0);
    const y1 = (y0 + 1) % cells;
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * cells;
      const x0 = Math.floor(fx);
      const tx = smooth(0, 1, fx - x0);
      const x1 = (x0 + 1) % cells;
      const a = lerp(g[y0 * cells + x0], g[y0 * cells + x1], tx);
      const b = lerp(g[y1 * cells + x0], g[y1 * cells + x1], tx);
      out[y * size + x] = lerp(a, b, ty);
    }
  }
  return out;
}

function normalFromHeight(height: Float32Array, size: number, strength: number) {
  const { canvas, ctx } = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const h = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = -(h(x + 1, y) - h(x - 1, y)) * strength;
      const ny = (h(x, y + 1) - h(x, y - 1)) * strength;
      const len = Math.hypot(nx, ny, 1);
      const i = (y * size + x) * 4;
      img.data[i] = ((nx / len) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((ny / len) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Pine: long-grain faces and an end-grain face with growth rings. */
function createWoodTextures() {
  const S = 512;
  const rand = mulberry32(2024);
  const p = Array.from({ length: 6 }, () => rand() * Math.PI * 2);
  const light = [216, 172, 116];
  const dark = [146, 92, 46];
  const ring = (r: number) => {
    const f = r - Math.floor(r);
    return smooth(0.6, 0.86, f) * (1 - smooth(0.9, 1, f)) * 0.85 + f * 0.12;
  };
  const paint = (fn: (x: number, y: number) => number) => {
    const { canvas, ctx } = makeCanvas(S, S);
    const img = ctx.createImageData(S, S);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const k = clamp01(fn(x, y));
        const n = 1 + (rand() - 0.5) * 0.07;
        const i = (y * S + x) * 4;
        for (let c = 0; c < 3; c++) img.data[i + c] = Math.max(0, Math.min(255, lerp(light[c], dark[c], k) * n));
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  };
  const side = paint((x, y) => {
    const warp = Math.sin(x * 0.012 + p[0]) * 10 + Math.sin(x * 0.031 + y * 0.006 + p[1]) * 4 + Math.sin(x * 0.07 + p[2]) * 1.2;
    return ring((y + warp) / 26) + Math.sin(y * 2.3 + Math.sin(x * 0.02) * 3) * 0.03;
  });
  const end = paint((x, y) => {
    const dx = x - S * 0.22;
    const dy = y - S * 1.45;
    const a = Math.atan2(dy, dx);
    const r = Math.hypot(dx, dy) + Math.sin(a * 9 + p[3]) * 3 + Math.sin(a * 23 + p[4]) * 1.2;
    return ring(r / 22);
  });
  return { side: toTex(side), end: toTex(end) };
}

/** Cast iron: dark speckled metal with rust blooms (albedo + packed rough/metal map). */
function createIronTextures() {
  const S = 256;
  const rand = mulberry32(77);
  const n1 = valueNoise(S, 8, rand);
  const n2 = valueNoise(S, 32, rand);
  const blobs = Array.from({ length: 14 }, () => ({
    x: rand() * S,
    y: rand() < 0.55 ? S * (0.72 + rand() * 0.28) : rand() * S,
    r: S * (0.05 + rand() * 0.14),
    w: 0.5 + rand() * 0.5,
  }));
  const albedo = makeCanvas(S, S);
  const orm = makeCanvas(S, S);
  const a = albedo.ctx.createImageData(S, S);
  const o = orm.ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const idx = y * S + x;
      let m = 0;
      for (const b of blobs) m = Math.max(m, (1 - smooth(b.r * 0.3, b.r, Math.hypot(x - b.x, y - b.y))) * b.w);
      m = clamp01(m * (0.55 + n1[idx] * 0.9) - 0.12 + (n2[idx] - 0.5) * 0.25);
      const speck = 0.82 + rand() * 0.3;
      const iron = [58 * speck, 61 * speck, 66 * speck];
      const rust = [lerp(112, 168, n2[idx]), lerp(56, 92, n2[idx]), lerp(26, 42, n2[idx])];
      const i = idx * 4;
      for (let c = 0; c < 3; c++) a.data[i + c] = lerp(iron[c], rust[c], m);
      a.data[i + 3] = 255;
      o.data[i] = 255;
      o.data[i + 1] = Math.round(lerp(0.5 + n2[idx] * 0.15, 0.93, m) * 255);
      o.data[i + 2] = Math.round(lerp(0.82, 0.08, m) * 255);
      o.data[i + 3] = 255;
    }
  }
  albedo.ctx.putImageData(a, 0, 0);
  orm.ctx.putImageData(o, 0, 0);
  return { map: toTex(albedo.canvas), orm: toTex(orm.canvas, false) };
}

/** Ice: cloudy core (trapped air), clear rim; frosty roughness toward the edges. */
function createIceTextures() {
  const S = 256;
  const rand = mulberry32(917);
  const n1 = valueNoise(S, 6, rand);
  const n2 = valueNoise(S, 28, rand);
  const map = makeCanvas(S, S);
  const rough = makeCanvas(S, S);
  const a = map.ctx.createImageData(S, S);
  const r = rough.ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const idx = y * S + x;
      const d = Math.max(Math.abs(x / S - 0.5), Math.abs(y / S - 0.5)) * 2;
      const cloud = (1 - smooth(0.1, 0.78, d)) * (0.55 + 0.45 * n1[idx]);
      const streak = smooth(0.62, 0.8, n2[idx]) * 0.35;
      const i = idx * 4;
      a.data[i] = lerp(212, 250, cloud + streak * 0.5);
      a.data[i + 1] = lerp(234, 253, cloud + streak * 0.5);
      a.data[i + 2] = 255;
      a.data[i + 3] = Math.round(clamp01(0.42 + 0.46 * cloud + streak * 0.3) * 255);
      const g = clamp01(0.06 + 0.38 * smooth(0.55, 1, d) * (0.4 + n2[idx]) + 0.08 * n1[idx]);
      r.data[i] = r.data[i + 1] = r.data[i + 2] = Math.round(g * 255);
      r.data[i + 3] = 255;
    }
  }
  map.ctx.putImageData(a, 0, 0);
  rough.ctx.putImageData(r, 0, 0);
  return { map: toTex(map.canvas), rough: toTex(rough.canvas, false) };
}

/* ---------------------------------------------------------------------------
 * Geometry helpers
 * ------------------------------------------------------------------------- */

/**
 * Rounded cube that keeps BoxGeometry's six material groups and per-face UVs, so each face can carry its
 * own texture (wood end grain vs long grain). Vertices are packed toward the edges before rounding.
 */
function roundedCubeGeometry(size: number, radius: number, seg = 16) {
  const g = new THREE.BoxGeometry(size, size, size, seg, seg, seg);
  const h = size / 2;
  const inner = h - radius;
  const k = inner / h;
  const flat = 0.55;
  const remap = (v: number) => {
    const t = v / h;
    const a = Math.abs(t);
    const f = a <= flat ? (a / flat) * k : k + ((a - flat) / (1 - flat)) * (1 - k);
    return Math.sign(t) * f * h;
  };
  const p = g.attributes.position as THREE.BufferAttribute;
  const n = g.attributes.normal as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const c = new THREE.Vector3();
  const d = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(remap(p.getX(i)), remap(p.getY(i)), remap(p.getZ(i)));
    c.set(
      THREE.MathUtils.clamp(v.x, -inner, inner),
      THREE.MathUtils.clamp(v.y, -inner, inner),
      THREE.MathUtils.clamp(v.z, -inner, inner),
    );
    d.subVectors(v, c);
    if (d.lengthSq() < 1e-12) d.set(n.getX(i), n.getY(i), n.getZ(i));
    d.normalize();
    v.copy(c).addScaledVector(d, radius);
    p.setXYZ(i, v.x, v.y, v.z);
    n.setXYZ(i, d.x, d.y, d.z);
  }
  return g;
}

/* ============================================================================
 * Shared bits
 * ========================================================================== */

const ForceArrow: React.FC<{ length: number; dir: 1 | -1; color: string; label: string; x?: number; z?: number }> = ({
  length,
  dir,
  color,
  label,
  x = 0,
  z = 0,
}) => {
  const root = useRef<THREE.Group>(null);
  const shaft = useRef<THREE.Mesh>(null);
  const head = useRef<THREE.Mesh>(null);
  const tag = useRef<THREE.Group>(null);
  const cur = useRef(length);
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.3,
        roughness: 0.35,
        metalness: 0.1,
        depthTest: false,
        transparent: true,
        opacity: 0.95,
      }),
    [color],
  );
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame((_, dt) => {
    cur.current = damp(cur.current, length, 7, Math.min(dt, 0.05));
    const L = cur.current;
    if (!root.current || !shaft.current || !head.current || !tag.current) return;
    root.current.visible = L > 0.02;
    const hl = Math.min(0.16, L * 0.5);
    const sl = Math.max(0.001, L - hl);
    shaft.current.scale.set(1, sl, 1);
    shaft.current.position.y = (dir * sl) / 2;
    head.current.scale.set(1, hl / 0.16, 1);
    head.current.position.y = dir * (sl + hl / 2);
    tag.current.position.y = dir * (L + 0.17);
  });
  return (
    <group ref={root} position={[x, 0, z]}>
      <mesh ref={shaft} material={mat} renderOrder={20}>
        <cylinderGeometry args={[0.026, 0.026, 1, 12]} />
      </mesh>
      <mesh ref={head} material={mat} renderOrder={20} rotation={[dir > 0 ? 0 : Math.PI, 0, 0]}>
        <coneGeometry args={[0.072, 0.16, 18]} />
      </mesh>
      <group ref={tag}>
        <LabLabel position={[0, 0, 0]} text={label} color={color} fontSize={0.16} />
      </group>
    </group>
  );
};

/** Clear water material shared by several meshes of one fluid. */
function makeLiquidMaterial(color: string, opacity: number) {
  return new THREE.MeshPhysicalMaterial({
    color,
    transparent: true,
    opacity,
    roughness: 0.03,
    metalness: 0,
    ior: 1.33,
    clearcoat: 0.6,
    clearcoatRoughness: 0.05,
    envMapIntensity: 0.75,
  });
}

/* ============================================================================
 * SUB-LAB 3A — Eureka can, spring balance, measuring cylinder
 * ========================================================================== */

const BLOCK = 0.56; // 5 cm cube
const GAP = 0.03; // block clearance above the surface at dip = 0
const EYE_H = 0.11; // eye-screw top above the block
const STRING_L = 0.24;

const JACK_H = 0.3;
const CAN_X = -1.7;
const CAN_R = 0.82;
const CAN_H = 1.75;
const CAN_T = 0.035;
const CAN_BASE_Y = T + JACK_H;
const SPOUT_LOCAL = 1.44;
const WATER_Y = CAN_BASE_Y + SPOUT_LOCAL;
const OUTLET: V3 = [CAN_X + CAN_R + 0.55, WATER_Y - 0.2, 0];

const MC_X = OUTLET[0];
const MC_R = 0.24;
const MC_GLASS = 0.022;
const MC_FOOT = 0.07;
const MC_H = 1.36;
const MC_FLOOR = 0.06; // inner bottom, local to the glass body
const MC_BASE_Y = T + MC_FOOT;
const ML_TO_Y = 0.0056;
const MC_MAX_ML = 200;
const GRAD_BOT = 0.03;
const GRAD_TOP = MC_H - 0.05;

const STAND_X = -3.55;

// Spring balance, local to the body top (y = 0)
const BAL_B = 1.35;
const BAL_R = 0.12;
const SLOT_TOP = -0.1;
const SLOT_BOT = -1.29;
const SLOT_W = 0.5;
const ZERO_Y = -0.5;
const SCALE_LEN = 0.75;
const STRIP_TOP = -0.4;
const STRIP_BOT = -1.31;
const ROD_LEN = BAL_B + ZERO_Y + 0.1;
const HOOK_R = 0.055;
const HOOK_DROP = ROD_LEN + HOOK_R * 2;
const RING_UP = 0.27;
const BALANCE_CAPS = [1, 2.5, 5, 10];
const CAP_COLORS: Record<number, string> = { 1: '#c62828', 2.5: '#1565c0', 5: '#2e7d32', 10: '#e8710a' };

const balanceCapacity = (w: number) => BALANCE_CAPS.find((c) => c >= w * 1.04) ?? 10;

const COIL = { turns: 14, R: 0.068, wire: 0.009, seg: 18, radial: 8 };

function createCoilGeometry() {
  const n = COIL.turns * COIL.seg + 1;
  const r = COIL.radial;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * r * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * r * 3), 3));
  const idx: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < r; j++) {
      const a = i * r + j;
      const b = i * r + ((j + 1) % r);
      const c = (i + 1) * r + j;
      const d = (i + 1) * r + ((j + 1) % r);
      idx.push(a, b, c, b, d, c);
    }
  }
  g.setIndex(idx);
  updateCoil(g, 0.42);
  return g;
}

/** Re-lays the helix in place for a new length (wire cross-section stays round). */
function updateCoil(g: THREE.BufferGeometry, length: number) {
  const pos = g.attributes.position as THREE.BufferAttribute;
  const nor = g.attributes.normal as THREE.BufferAttribute;
  const n = COIL.turns * COIL.seg + 1;
  const k = COIL.turns * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const th = t * k;
    const cs = Math.cos(th);
    const sn = Math.sin(th);
    const cx = COIL.R * cs;
    const cy = -t * length;
    const cz = COIL.R * sn;
    let tx = -COIL.R * sn * k;
    let ty = -length;
    let tz = COIL.R * cs * k;
    const tl = Math.hypot(tx, ty, tz);
    tx /= tl;
    ty /= tl;
    tz /= tl;
    const bx = ty * sn;
    const by = tz * cs - tx * sn;
    const bz = -ty * cs;
    for (let j = 0; j < COIL.radial; j++) {
      const ph = (j / COIL.radial) * Math.PI * 2;
      const ox = cs * Math.cos(ph) + bx * Math.sin(ph);
      const oy = by * Math.sin(ph);
      const oz = sn * Math.cos(ph) + bz * Math.sin(ph);
      pos.setXYZ(i * COIL.radial + j, cx + ox * COIL.wire, cy + oy * COIL.wire, cz + oz * COIL.wire);
      nor.setXYZ(i * COIL.radial + j, ox, oy, oz);
    }
  }
  pos.needsUpdate = true;
  nor.needsUpdate = true;
}

/** Enamel scale strip printed beside the slot of the spring balance. */
function createBalanceScale(cap: number) {
  const W = 128;
  const H = 1024;
  const { canvas, ctx } = makeCanvas(W, H);
  const ppu = H / (STRIP_TOP - STRIP_BOT);
  ctx.fillStyle = '#f2eee2';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(90,70,30,0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, W - 3, H - 3);
  const yAt = (v: number) => (STRIP_TOP - (ZERO_Y - (v / cap) * SCALE_LEN)) * ppu;
  const labelStep = cap === 1 ? 0.1 : cap === 2.5 ? 0.5 : 1;
  const digits = cap <= 2.5 ? 1 : 0;
  ctx.fillStyle = '#16181c';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 30px "Google Sans", system-ui, sans-serif';
  for (let i = 0; i <= 50; i++) {
    const v = (cap * i) / 50;
    const y = yAt(v);
    const labelled = Math.abs(v / labelStep - Math.round(v / labelStep)) < 1e-6;
    const mid = i % 5 === 0;
    const len = labelled ? 44 : mid ? 32 : 18;
    ctx.fillRect(6, y - (labelled ? 2 : 1), len, labelled ? 4 : 2);
    if (labelled) ctx.fillText(fmt(v, digits), 56, y);
  }
  ctx.font = 'bold 34px "Google Sans", system-ui, sans-serif';
  ctx.fillText('N', 52, yAt(0) - 60);
  ctx.font = 'bold 22px "Google Sans", system-ui, sans-serif';
  ctx.fillText(`0-${fmt(cap, cap === 2.5 ? 1 : 0)} N`, 22, H - 22);
  return toTex(canvas);
}

/** Blue enamel graduations for the 200 mL measuring cylinder. */
function createCylinderScale() {
  const W = 256;
  const H = 1024;
  const { canvas, ctx } = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);
  const ppu = H / (GRAD_TOP - GRAD_BOT);
  const yAt = (ml: number) => (GRAD_TOP - (MC_FLOOR + ml * ML_TO_Y)) * ppu;
  ctx.fillStyle = '#1c3f94';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 30px "Google Sans", system-ui, sans-serif';
  for (let ml = 2; ml <= MC_MAX_ML; ml += 2) {
    const y = yAt(ml);
    const major = ml % 20 === 0;
    const mid = ml % 10 === 0;
    ctx.fillRect(16, y - (major ? 2.5 : 1.5), major ? 74 : mid ? 52 : 30, major ? 5 : 3);
    if (major) ctx.fillText(`${ml}`, 100, y);
  }
  ctx.font = 'bold 26px "Google Sans", system-ui, sans-serif';
  ctx.fillText('mL', 100, yAt(MC_MAX_ML) - 52);
  ctx.font = '20px "Google Sans", system-ui, sans-serif';
  ctx.fillText('IN 20°C  A', 16, yAt(MC_MAX_ML) - 92);
  return toTex(canvas);
}

interface BlockLook {
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
  dispose: () => void;
}

function buildBlock(id: MaterialId): BlockLook {
  if (id === 'kayu') {
    const geometry = roundedCubeGeometry(BLOCK, 0.028);
    const { side, end } = createWoodTextures();
    const mk = (map: THREE.Texture) =>
      new THREE.MeshPhysicalMaterial({
        map,
        bumpMap: map,
        bumpScale: 1.4,
        roughness: 0.6,
        metalness: 0,
        clearcoat: 0.12,
        clearcoatRoughness: 0.55,
      });
    const sideM = mk(side);
    const endM = mk(end);
    return {
      geometry,
      // BoxGeometry groups: +x, -x, +y, -y, +z, -z — end grain on the x faces
      material: [endM, endM, sideM, sideM, sideM, sideM],
      dispose: () => {
        geometry.dispose();
        side.dispose();
        end.dispose();
        sideM.dispose();
        endM.dispose();
      },
    };
  }
  if (id === 'es') {
    const geometry = roundedCubeGeometry(BLOCK, 0.075);
    const { map, rough } = createIceTextures();
    const frost = getGranularMaps('#ffffff', 0.4, [1, 1]);
    const material = new THREE.MeshPhysicalMaterial({
      color: '#eef9ff',
      map,
      roughness: 1,
      roughnessMap: rough,
      normalMap: frost.normalMap,
      normalScale: new THREE.Vector2(0.12, 0.12),
      metalness: 0,
      transparent: true,
      depthWrite: false,
      clearcoat: 1,
      clearcoatRoughness: 0.42,
      ior: 1.31,
      specularIntensity: 1,
      envMapIntensity: 1.35,
      emissive: '#cdeeff',
      emissiveIntensity: 0.06,
    });
    return {
      geometry,
      material,
      dispose: () => {
        geometry.dispose();
        map.dispose();
        rough.dispose();
        material.dispose();
      },
    };
  }
  if (id === 'aluminium') {
    const geometry = roundedCubeGeometry(BLOCK, 0.022);
    const maps = getBrushedMetalMaps([1, 1]);
    const material = new THREE.MeshPhysicalMaterial({
      color: '#cfd4da',
      metalness: 1,
      roughness: 0.36,
      roughnessMap: maps.roughnessMap,
      normalMap: maps.normalMap,
      normalScale: new THREE.Vector2(0.3, 0.3),
      anisotropy: 0.6,
      clearcoat: 0.06,
    });
    return {
      geometry,
      material,
      dispose: () => {
        geometry.dispose();
        material.dispose();
      },
    };
  }
  const geometry = roundedCubeGeometry(BLOCK, 0.04);
  const { map, orm } = createIronTextures();
  const cast = getGranularMaps('#808080', 0.3, [2, 2]);
  const material = new THREE.MeshPhysicalMaterial({
    map,
    roughness: 1,
    metalness: 1,
    roughnessMap: orm,
    metalnessMap: orm,
    normalMap: cast.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
  });
  return {
    geometry,
    material,
    dispose: () => {
      geometry.dispose();
      map.dispose();
      orm.dispose();
      material.dispose();
    },
  };
}

/** Low scissor lab jack that lifts the overflow can so its spout clears the measuring cylinder. */
const LabJack: React.FC<{ x: number; z: number; w: number; d: number; h: number }> = ({ x, z, w, d, h }) => {
  const rise = h - 0.1;
  const span = w - 0.25;
  const ang = Math.atan2(rise, span);
  const len = Math.hypot(rise, span);
  return (
    <group position={[x, T, z]}>
      {[0.025, h - 0.025].map((y) => (
        <RoundedBox key={y} args={[w, 0.05, d]} radius={0.015} smoothness={3} position={[0, y, 0]} castShadow receiveShadow>
          <SteelMaterial roughness={0.32} color="#c9ced4" />
        </RoundedBox>
      ))}
      {[-1, 1].map((s) => (
        <group key={s} position={[0, h / 2, s * (d / 2 - 0.08)]}>
          {[-1, 1].map((k) => (
            <mesh key={k} rotation={[0, 0, k * ang]} castShadow>
              <boxGeometry args={[len, 0.05, 0.02]} />
              <SteelMaterial roughness={0.3} color="#b9bfc6" />
            </mesh>
          ))}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.028, 0.028, 0.06, 12]} />
            <SteelMaterial roughness={0.25} />
          </mesh>
        </group>
      ))}
      <Rod a={[0, h / 2, -d / 2 + 0.05]} b={[0, h / 2, d / 2 + 0.08]} radius={0.022}>
        <SteelMaterial roughness={0.28} />
      </Rod>
      <mesh position={[0, h / 2, d / 2 + 0.14]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.085, 0.085, 0.09, 24]} />
        <meshPhysicalMaterial color="#1a1c1f" roughness={0.55} clearcoat={0.3} />
      </mesh>
    </group>
  );
};

const EurekaLab: React.FC = () => {
  const material = useBaro((s) => s.archMaterial);
  const fluidId = useBaro((s) => s.archFluid);
  const dip = useBaro((s) => s.archDip);
  const showVectors = useBaro((s) => s.showVectors);

  const res = useMemo(() => archimedes(material, fluidId, dip), [material, fluidId, dip]);
  const fluid = FLUIDS[fluidId];
  const cap = balanceCapacity(res.weightAirN);
  const reading = res.weightFluidN;
  const inAir = dip < 0.005;

  /* ----- materials, textures, geometries ----- */
  const liquidMat = useMemo(() => makeLiquidMaterial(fluid.color, fluid.opacity), [fluid.color, fluid.opacity]);
  useEffect(() => () => liquidMat.dispose(), [liquidMat]);

  const block = useMemo(() => buildBlock(material), [material]);
  useEffect(() => () => block.dispose(), [block]);

  const coilGeo = useMemo(() => createCoilGeometry(), []);
  useEffect(() => () => coilGeo.dispose(), [coilGeo]);

  const scaleTex = useMemo(() => createBalanceScale(cap), [cap]);
  useEffect(() => () => scaleTex.dispose(), [scaleTex]);

  const gradTex = useMemo(() => createCylinderScale(), []);
  useEffect(() => () => gradTex.dispose(), [gradTex]);

  const brass = useMemo(() => {
    const maps = getBrushedMetalMaps([1, 2]);
    return new THREE.MeshPhysicalMaterial({
      color: '#c8a04a',
      metalness: 1,
      roughness: 0.27,
      normalMap: maps.normalMap,
      normalScale: new THREE.Vector2(0.2, 0.2),
      clearcoat: 0.3,
      clearcoatRoughness: 0.2,
      side: THREE.DoubleSide,
    });
  }, []);
  useEffect(() => () => brass.dispose(), [brass]);

  const geos = useMemo(() => {
    const canOuter: [number, number][] = [
      [0, 0],
      [CAN_R - 0.05, 0],
      [CAN_R - 0.01, 0.015],
      [CAN_R, 0.05],
      [CAN_R, CAN_H - 0.02],
      [CAN_R + 0.012, CAN_H],
    ];
    const canInner: [number, number][] = [
      [CAN_T, CAN_R - CAN_T - 0.04],
      [CAN_T + 0.04, CAN_R - CAN_T],
      [CAN_H, CAN_R - CAN_T],
    ];
    const mcOuter: [number, number][] = [
      [0, 0],
      [MC_R - 0.03, 0],
      [MC_R, 0.03],
      [MC_R, MC_H - 0.02],
      [MC_R + 0.01, MC_H],
    ];
    const canWall = thickLathe(canOuter, CAN_T, 72);
    const canLiquid = liquidLathe(canInner, CAN_T + 0.002, SPOUT_LOCAL, 64);
    const mcWall = thickLathe(mcOuter, MC_GLASS, 48, -2.4);
    const mcLiquid = new THREE.CylinderGeometry(MC_R - MC_GLASS - 0.004, MC_R - MC_GLASS - 0.004, 1, 36);
    mcLiquid.translate(0, 0.5, 0);
    const stream = new THREE.CylinderGeometry(1, 0.8, 1, 12, 1, true);
    stream.translate(0, -0.5, 0);
    const spoutCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(CAN_X + CAN_R - 0.12, WATER_Y + 0.02, 0),
        new THREE.Vector3(CAN_X + CAN_R + 0.2, WATER_Y + 0.01, 0),
        new THREE.Vector3(CAN_X + CAN_R + 0.42, WATER_Y - 0.08, 0),
        new THREE.Vector3(OUTLET[0], OUTLET[1] + 0.02, 0),
      ],
      false,
      'centripetal',
    );
    const spoutFlow = new THREE.TubeGeometry(spoutCurve, 32, 0.03, 10, false);
    const drop = new THREE.SphereGeometry(1, 12, 10);
    return { canWall, canLiquid, mcWall, mcLiquid, stream, spoutFlow, drop };
  }, []);
  useEffect(
    () => () => {
      Object.values(geos).forEach((g) => g.dispose());
    },
    [geos],
  );

  const spoutPts = useMemo<V3[]>(
    () => [
      [CAN_X + CAN_R - 0.03, WATER_Y + 0.045, 0],
      [CAN_X + CAN_R + 0.2, WATER_Y + 0.04, 0],
      [CAN_X + CAN_R + 0.42, WATER_Y - 0.05, 0],
      [OUTLET[0], OUTLET[1], 0],
    ],
    [],
  );

  /* ----- refs ----- */
  const blockRef = useRef<THREE.Group>(null);
  const arrowsRef = useRef<THREE.Group>(null);
  const balanceRef = useRef<THREE.Group>(null);
  const armRef = useRef<THREE.Group>(null);
  const pointerRef = useRef<THREE.Group>(null);
  const stringRef = useRef<QuadraticBezierLineRef>(null);
  const mcLiquidRef = useRef<THREE.Mesh>(null);
  const meniscusRef = useRef<THREE.Mesh>(null);
  const streamRef = useRef<THREE.Mesh>(null);
  const spoutFlowRef = useRef<THREE.Mesh>(null);
  const dropsRef = useRef<THREE.InstancedMesh>(null);
  const iceDropRef = useRef<THREE.Mesh>(null);
  const anim = useRef({ init: false, dip: 0, sub: 0, gap: GAP, read: 0, vol: 0, flow: 0, coil: -1, str: [0, 0, 0] });
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const stringStart = useMemo<V3>(() => [CAN_X, 1, 0], []);
  const stringEnd = useMemo<V3>(() => [CAN_X, 0.5, 0], []);

  useFrame((state, dtRaw) => {
    const dt = Math.min(0.05, dtRaw);
    const t = state.clock.getElapsedTime();
    const a = anim.current;
    const gapTarget = inAir ? GAP : 0;
    if (!a.init) {
      a.dip = dip;
      a.sub = res.submerged;
      a.gap = gapTarget;
      a.read = reading;
      a.vol = res.displacedCm3;
      a.init = true;
    }
    a.dip = damp(a.dip, dip, 5, dt);
    a.sub = damp(a.sub, res.submerged, 5, dt);
    a.gap = damp(a.gap, gapTarget, 8, dt);
    a.read = damp(a.read, reading, 6, dt);

    const ext = clamp01(a.read / cap) * SCALE_LEN;
    const blockBottom = WATER_Y + a.gap - a.sub * BLOCK;
    const eyeTop = blockBottom + BLOCK + EYE_H;
    const hookY = WATER_Y + a.gap - a.dip * BLOCK + BLOCK + EYE_H + STRING_L;
    const top = hookY - ZERO_Y + ext + HOOK_DROP;

    blockRef.current?.position.set(CAN_X, blockBottom + BLOCK / 2, 0);
    arrowsRef.current?.position.set(CAN_X, blockBottom + BLOCK / 2, 0);
    balanceRef.current?.position.set(CAN_X, top, 0);
    armRef.current?.position.set(0, top + RING_UP, 0);
    pointerRef.current?.position.set(0, ZERO_Y - ext, 0);

    const coilLen = -0.075 - (ZERO_Y - ext);
    if (Math.abs(coilLen - a.coil) > 1e-4) {
      updateCoil(coilGeo, coilLen);
      a.coil = coilLen;
    }

    // Thread: straight when taut, sagging sideways when the block floats and the hook keeps descending
    const d = hookY - eyeTop;
    const sag = d < STRING_L - 0.002 ? Math.sqrt(Math.max(0, STRING_L * STRING_L - d * d)) * 0.55 : 0;
    if (
      stringRef.current &&
      (Math.abs(a.str[0] - hookY) > 1e-4 || Math.abs(a.str[1] - eyeTop) > 1e-4 || Math.abs(a.str[2] - sag) > 1e-4)
    ) {
      stringRef.current.setPoints(
        [CAN_X, hookY, 0],
        [CAN_X, eyeTop - 0.012, 0],
        [CAN_X + sag, (hookY + eyeTop) / 2 - sag * 0.35, sag * 0.4],
      );
      a.str[0] = hookY;
      a.str[1] = eyeTop;
      a.str[2] = sag;
    }

    // Overflow into the measuring cylinder (pours at a finite rate while the displaced volume grows)
    const target = res.displacedCm3;
    if (target > a.vol) a.vol = Math.min(target, a.vol + 55 * dt);
    else a.vol = Math.max(target, a.vol - 160 * dt);
    const pouring = target - a.vol > 0.2;
    a.flow = damp(a.flow, pouring ? 1 : 0, pouring ? 10 : 1.6, dt);

    const levelY = MC_BASE_Y + MC_FLOOR + a.vol * ML_TO_Y;
    if (mcLiquidRef.current) {
      mcLiquidRef.current.visible = a.vol > 0.3;
      mcLiquidRef.current.scale.y = Math.max(0.0001, a.vol * ML_TO_Y);
    }
    if (meniscusRef.current) {
      meniscusRef.current.visible = a.vol > 0.3;
      meniscusRef.current.position.y = levelY - T - 0.004;
    }
    const fallLen = Math.max(0.01, OUTLET[1] - 0.02 - levelY);
    if (streamRef.current) {
      const r = 0.022 * Math.sqrt(clamp01((a.flow - 0.15) / 0.85));
      streamRef.current.visible = r > 0.002;
      streamRef.current.scale.set(r, fallLen, r);
    }
    if (spoutFlowRef.current) spoutFlowRef.current.visible = a.flow > 0.08;
    if (dropsRef.current) {
      const m = dropsRef.current;
      const n = m.count;
      for (let i = 0; i < n; i++) {
        const p = (t * 1.7 + i / n) % 1;
        const s = a.flow > 0.02 ? 0.016 * Math.min(1, a.flow * 4) : 0;
        dummy.position.set(OUTLET[0] + Math.sin(i * 7.3) * 0.006, OUTLET[1] - 0.03 - p * p * fallLen, 0);
        dummy.scale.set(s, s * 1.35, s);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    }

    // Melt drop forming under the ice block while it hangs in air
    if (iceDropRef.current) {
      const show = material === 'es' && a.sub < 0.02;
      iceDropRef.current.visible = show;
      if (show) {
        const c = (t / 2.6) % 1;
        const grow = smooth(0, 0.8, c);
        const fall = c > 0.8 ? (c - 0.8) / 0.2 : 0;
        const s = 0.012 + grow * 0.014;
        iceDropRef.current.scale.set(s, s * (1.2 + grow * 0.4), s);
        iceDropRef.current.position.set(0.05, -BLOCK / 2 - s - fall * fall * 0.25, 0.08);
      }
    }
  });

  /* ----- direct drag: block or balance body moves the hook vertically ----- */
  const dragStart = useRef<{ y: number; dip: number } | null>(null);
  const onDrag = useCallback((y: number) => {
    if (!dragStart.current) {
      dragStart.current = { y, dip: getBaro().archDip };
      return;
    }
    const next = Math.round(clamp01(dragStart.current.dip - (y - dragStart.current.y) / BLOCK) * 200) / 200;
    if (next !== getBaro().archDip) setBaro({ archDip: next });
  }, []);
  const onDragEnd = useCallback(() => {
    dragStart.current = null;
  }, []);
  const blockDrag = useAxisDrag('y', onDrag, onDragEnd);
  const balanceDrag = useAxisDrag('y', onDrag, onDragEnd);

  const vecScale = 0.9 / cap;
  const readingLabel = inAir ? `w_u = ${fmt(res.weightAirN, 2)} N` : `w_f = ${fmt(res.weightFluidN, 2)} N`;
  const stateWord = res.state === 'terapung' ? 'TERAPUNG' : res.state === 'melayang' ? 'MELAYANG' : 'TENGGELAM';
  const progress = inAir
    ? 'Benda di udara: neraca menunjukkan w_u'
    : res.slack
      ? `Terapung ${fmt(res.floatFraction * 100)}% tercelup: Fa = w, tali kendur`
      : res.submerged >= 0.999
        ? 'Benda tercelup seluruhnya'
        : `Benda tercelup ${fmt(res.submerged * 100)}%`;
  const capColor = CAP_COLORS[cap] ?? '#e8710a';

  return (
    <ScaledFrame scale={1.3} pivotX={-0.4}>
    <group>
      {/* ---------------- Retort stand + sliding clamp arm ---------------- */}
      <RetortStand x={STAND_X} z={0} height={5.45} baseOffsetX={-0.3} />
      <group ref={armRef}>
        <BossHead position={[STAND_X, 0, 0]} yaw={0} />
        <Rod a={[STAND_X, 0, 0]} b={[CAN_X + 0.02, 0, 0]} radius={0.028}>
          <SteelMaterial />
        </Rod>
        {/* J-hook at the end of the arm */}
        <mesh position={[CAN_X, -HOOK_R, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <torusGeometry args={[HOOK_R, 0.012, 8, 24, Math.PI * 1.5 + 0.4]} />
          <SteelMaterial roughness={0.25} />
        </mesh>
      </group>

      {/* ---------------- Spring balance (neraca pegas) ---------------- */}
      <group ref={balanceRef} {...balanceDrag}>
        {/* Suspension ring */}
        <mesh position={[0, 0.13, 0]} rotation={[0, Math.PI / 2, 0]} material={brass} castShadow>
          <torusGeometry args={[0.06, 0.012, 10, 28]} />
        </mesh>
        {/* Colour-coded range cap */}
        <mesh position={[0, 0.035, 0]} castShadow>
          <cylinderGeometry args={[0.132, 0.132, 0.07, 32]} />
          <meshPhysicalMaterial color={capColor} roughness={0.38} clearcoat={0.6} clearcoatRoughness={0.2} />
        </mesh>
        {/* Tube: solid collar, slotted body, solid foot */}
        <mesh position={[0, SLOT_TOP / 2, 0]} material={brass} castShadow>
          <cylinderGeometry args={[BAL_R, BAL_R, -SLOT_TOP, 40]} />
        </mesh>
        <mesh position={[0, (SLOT_TOP + SLOT_BOT) / 2, 0]} material={brass} castShadow>
          <cylinderGeometry
            args={[BAL_R, BAL_R, SLOT_TOP - SLOT_BOT, 48, 1, true, SLOT_W / 2, Math.PI * 2 - SLOT_W]}
          />
        </mesh>
        <mesh position={[0, (SLOT_BOT - BAL_B) / 2, 0]} material={brass} castShadow>
          <cylinderGeometry args={[BAL_R, BAL_R * 0.94, SLOT_BOT - -BAL_B, 40]} />
        </mesh>
        {/* Dark interior so the spring reads clearly through the slot */}
        <mesh position={[0, (SLOT_TOP + SLOT_BOT) / 2, 0]}>
          <cylinderGeometry args={[BAL_R - 0.012, BAL_R - 0.012, SLOT_TOP - SLOT_BOT, 32, 1, true]} />
          <meshStandardMaterial color="#2a2621" roughness={0.8} side={THREE.BackSide} />
        </mesh>
        {/* Printed newton scale */}
        <mesh position={[0, (STRIP_TOP + STRIP_BOT) / 2, 0]} renderOrder={2}>
          <cylinderGeometry
            args={[BAL_R + 0.003, BAL_R + 0.003, STRIP_TOP - STRIP_BOT, 24, 1, true, SLOT_W / 2 + 0.02, 1.0]}
          />
          <meshPhysicalMaterial map={scaleTex} roughness={0.32} clearcoat={0.5} clearcoatRoughness={0.15} />
        </mesh>
        {/* Coil spring */}
        <mesh geometry={coilGeo} position={[0, -0.06, 0]} frustumCulled={false} castShadow>
          <meshPhysicalMaterial color="#d9dde2" metalness={1} roughness={0.22} clearcoat={0.3} />
        </mesh>
        {/* Moving part: pointer collar + index + pull rod + hook */}
        <group ref={pointerRef}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.085, 0.085, 0.03, 24]} />
            <meshPhysicalMaterial color="#b88f3c" metalness={1} roughness={0.3} />
          </mesh>
          <group rotation={[0, -0.27, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[BAL_R + 0.006, 0.004, 6, 40, 1.6]} />
              <meshStandardMaterial color="#d32f2f" roughness={0.4} />
            </mesh>
          </group>
          <mesh position={[0, 0, BAL_R + 0.006]}>
            <boxGeometry args={[0.05, 0.014, 0.03]} />
            <meshStandardMaterial color="#d32f2f" roughness={0.4} />
          </mesh>
          <mesh position={[0, -ROD_LEN / 2, 0]} castShadow>
            <cylinderGeometry args={[0.02, 0.02, ROD_LEN, 14]} />
            <SteelMaterial roughness={0.2} />
          </mesh>
          <mesh position={[0, -ROD_LEN - HOOK_R, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <torusGeometry args={[HOOK_R, 0.012, 8, 24, Math.PI * 1.5 + 0.4]} />
            <SteelMaterial roughness={0.22} />
          </mesh>
        </group>
        <LabLabel position={[0.68, -0.55, 0]} text={`Neraca pegas 0-${fmt(cap, cap === 2.5 ? 1 : 0)} N`} color="#334155" fontSize={0.15} />
        <LabLabel position={[0.68, -0.82, 0]} text={readingLabel} color={inAir ? '#b91c1c' : '#b45309'} fontSize={0.2} />
      </group>

      {/* Thread */}
      <QuadraticBezierLine ref={stringRef} start={stringStart} end={stringEnd} color="#ece6d3" lineWidth={1.8} />

      {/* ---------------- Hanging block ---------------- */}
      <group ref={blockRef} {...blockDrag}>
        <group rotation={[0, 0.32, 0]}>
          <mesh geometry={block.geometry} material={block.material} castShadow receiveShadow />
          {/* Eye screw */}
          <mesh position={[0, BLOCK / 2 + 0.015, 0]}>
            <cylinderGeometry args={[0.012, 0.014, 0.03, 10]} />
            <meshPhysicalMaterial color="#c8a04a" metalness={1} roughness={0.3} />
          </mesh>
          <mesh position={[0, BLOCK / 2 + 0.065, 0]} castShadow>
            <torusGeometry args={[0.035, 0.009, 8, 20]} />
            <meshPhysicalMaterial color="#c8a04a" metalness={1} roughness={0.3} />
          </mesh>
          {material === 'es' && (
            <>
              {(
                [
                  [0.18, -BLOCK / 2 - 0.004, BLOCK / 2 - 0.05],
                  [-0.2, -BLOCK / 2 - 0.002, BLOCK / 2 - 0.08],
                  [BLOCK / 2 + 0.004, 0.05, 0.12],
                  [0.08, 0.12, BLOCK / 2 + 0.004],
                  [-0.15, -0.1, BLOCK / 2 + 0.004],
                ] as V3[]
              ).map((p, i) => (
                <mesh key={i} position={p} scale={[1, i < 2 ? 1.4 : 0.8, i < 2 ? 1 : 0.5]}>
                  <sphereGeometry args={[0.014 + (i % 3) * 0.004, 12, 10]} />
                  <meshPhysicalMaterial color="#f2fbff" transparent opacity={0.55} roughness={0} clearcoat={1} ior={1.33} />
                </mesh>
              ))}
              <mesh ref={iceDropRef}>
                <sphereGeometry args={[1, 12, 10]} />
                <meshPhysicalMaterial color="#f2fbff" transparent opacity={0.6} roughness={0} clearcoat={1} ior={1.33} />
              </mesh>
            </>
          )}
        </group>
      </group>

      {/* Force vectors */}
      {showVectors && (
        <group ref={arrowsRef}>
          <ForceArrow length={res.weightAirN * vecScale} dir={-1} color="#dc2626" label={`w = ${fmt(res.weightAirN, 2)} N`} x={-0.13} z={0.4} />
          <ForceArrow length={res.buoyancyN * vecScale} dir={1} color="#2563eb" label={`Fa = ${fmt(res.buoyancyN, 2)} N`} x={0.13} z={0.4} />
        </group>
      )}

      {/* ---------------- Overflow (eureka) can on a lab jack ---------------- */}
      <LabJack x={CAN_X} z={0} w={1.76} d={1.7} h={JACK_H} />
      <group position={[CAN_X, CAN_BASE_Y, 0]}>
        <mesh geometry={geos.canLiquid} material={liquidMat} renderOrder={LIQUID_RENDER_ORDER} />
        <mesh geometry={geos.canWall} renderOrder={GLASS_RENDER_ORDER}>
          <Glass opacity={0.09} edge={0.5} />
        </mesh>
        {/* Spout collar */}
        <mesh position={[CAN_R + 0.004, SPOUT_LOCAL + 0.045, 0]} rotation={[0, 0, Math.PI / 2]} renderOrder={GLASS_RENDER_ORDER}>
          <torusGeometry args={[0.058, 0.014, 8, 24]} />
          <Glass opacity={0.14} edge={0.5} />
        </mesh>
      </group>
      <GlassTube points={spoutPts} radius={0.05} opacity={0.1} />
      <mesh ref={spoutFlowRef} geometry={geos.spoutFlow} material={liquidMat} renderOrder={LIQUID_RENDER_ORDER} visible={false} />
      <mesh ref={streamRef} geometry={geos.stream} material={liquidMat} position={[OUTLET[0], OUTLET[1] - 0.02, 0]} renderOrder={LIQUID_RENDER_ORDER} visible={false} />
      <instancedMesh ref={dropsRef} args={[geos.drop, liquidMat, 7]} renderOrder={LIQUID_RENDER_ORDER} frustumCulled={false} />

      {/* ---------------- Measuring cylinder ---------------- */}
      <group position={[MC_X, T, 0]}>
        <mesh position={[0, MC_FOOT / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.34, 0.36, MC_FOOT, 6]} />
          <meshPhysicalMaterial color="#1f5fae" roughness={0.42} clearcoat={0.35} clearcoatRoughness={0.3} />
        </mesh>
        <group position={[0, MC_FOOT, 0]}>
          <mesh ref={mcLiquidRef} geometry={geos.mcLiquid} material={liquidMat} position={[0, MC_FLOOR, 0]} renderOrder={LIQUID_RENDER_ORDER} visible={false} />
          <mesh geometry={geos.mcWall} renderOrder={GLASS_RENDER_ORDER}>
            <Glass opacity={0.09} edge={0.55} />
          </mesh>
          <mesh position={[0, (GRAD_TOP + GRAD_BOT) / 2, 0]} renderOrder={GLASS_RENDER_ORDER + 1}>
            <cylinderGeometry args={[MC_R + 0.003, MC_R + 0.003, GRAD_TOP - GRAD_BOT, 40, 1, true, -0.1, 1.1]} />
            <meshStandardMaterial map={gradTex} transparent depthWrite={false} roughness={0.5} />
          </mesh>
        </group>
        <mesh ref={meniscusRef} material={liquidMat} rotation={[Math.PI / 2, 0, 0]} renderOrder={LIQUID_RENDER_ORDER} visible={false}>
          <torusGeometry args={[MC_R - MC_GLASS - 0.012, 0.009, 8, 36]} />
        </mesh>
      </group>
      <LabLabel position={[MC_X, T + MC_H + 0.42, 0]} text={`V tumpah = ${fmt(res.displacedCm3, 1)} cm3`} color="#047857" fontSize={0.2} />

      {/* ---------------- Compact readout ---------------- */}
      <group position={[1.75, 0, 0]}>
        <LabLabel position={[0, 1.2, 0]} text={`Fa = w_u - w_f = ${fmt(res.buoyancyN, 2)} N`} color="#1d4ed8" fontSize={0.17} />
        <LabLabel position={[0, 0.9, 0]} text={progress} color="#334155" fontSize={0.13} />
        <LabLabel position={[0, 0.66, 0]} text={`Di dalam ${fluid.name} benda ini ${stateWord}`} color="#0f172a" fontSize={0.13} />
      </group>
    </group>
    </ScaledFrame>
  );
};

/* ============================================================================
 * SUB-LAB 3B — aquarium test tank shared by the submarine and ship views
 * ========================================================================== */

const TANK_X = -1.0;
const TANK_W = 8.4;
const TANK_D = 3.0;
const PLINTH = 0.14;
const SAND = 0.32;
const TANK_FLOOR = T + PLINTH;
const SAND_TOP = TANK_FLOOR + SAND;
const M_PER_UNIT = 8; // diorama depth scale for the gauge and ruler

function createRippleNormal() {
  const S = 128;
  const h = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = (x / S) * Math.PI * 2;
      const v = (y / S) * Math.PI * 2;
      h[y * S + x] =
        Math.sin(u * 3 + v * 2) * 0.5 +
        Math.sin(u * 5 - v * 4 + 1.3) * 0.3 +
        Math.sin(-u * 2 + v * 7 + 2.1) * 0.2 +
        Math.sin(u * 9 + v + 0.4) * 0.12;
    }
  }
  const t = toTex(normalFromHeight(h, S, 3), false, true);
  t.repeat.set(3, 1.2);
  return t;
}

/** Worley-edge caustic pattern (tileable). */
function createCausticTexture() {
  const S = 128;
  const rand = mulberry32(5150);
  const pts = Array.from({ length: 18 }, () => [rand(), rand()] as [number, number]);
  const { canvas, ctx } = makeCanvas(S, S);
  const img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const px = x / S;
      const py = y / S;
      let f1 = 9;
      let f2 = 9;
      for (const [qx, qy] of pts) {
        let dx = Math.abs(px - qx);
        let dy = Math.abs(py - qy);
        dx = Math.min(dx, 1 - dx);
        dy = Math.min(dy, 1 - dy);
        const dd = Math.hypot(dx, dy);
        if (dd < f1) {
          f2 = f1;
          f1 = dd;
        } else if (dd < f2) f2 = dd;
      }
      const c = Math.pow(1 - smooth(0, 0.07, f2 - f1), 2.2);
      const i = (y * S + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(c * 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTex(canvas, true, true);
}

function createShaftTexture() {
  const W = 64;
  const H = 256;
  const { canvas, ctx } = makeCanvas(W, H);
  const img = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(Math.exp(-(((x - W / 2) / (W * 0.22)) ** 2)) * Math.pow(1 - y / H, 1.6) * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTex(canvas);
}

function createDepthRuler(maxM: number) {
  const W = 128;
  const H = 1024;
  const { canvas, ctx } = makeCanvas(W, H);
  ctx.fillStyle = 'rgba(250,252,255,0.7)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#0f2740';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 30px "Google Sans", system-ui, sans-serif';
  for (let m = 0; m <= Math.floor(maxM); m++) {
    const y = 6 + (m / maxM) * (H - 12);
    const major = m % 5 === 0;
    ctx.fillRect(0, y - (major ? 2 : 1), major ? 46 : 24, major ? 4 : 2);
    if (major && m > 0) ctx.fillText(`${m}`, 54, y);
  }
  ctx.font = 'bold 26px "Google Sans", system-ui, sans-serif';
  ctx.fillText('0 m', 52, 22);
  return toTex(canvas);
}

function createBladeGeometry() {
  const g = new THREE.PlaneGeometry(0.08, 1, 1, 10);
  g.translate(0, 0.5, 0);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setX(i, p.getX(i) * (1 - 0.8 * Math.pow(y, 1.4)));
    p.setZ(i, 0.14 * y * y);
  }
  g.computeVertexNormals();
  return g;
}

function createRockGeometry(seed: number) {
  const rand = mulberry32(seed);
  const dirs = Array.from({ length: 7 }, () => ({
    d: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(),
    a: 0.15 + rand() * 0.3,
  }));
  const base = new THREE.IcosahedronGeometry(1, 3);
  base.deleteAttribute('uv');
  base.deleteAttribute('normal');
  const g = mergeVertices(base);
  base.dispose();
  const p = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), p.getY(i), p.getZ(i)).normalize();
    let r = 1;
    for (const { d, a } of dirs) r -= a * Math.pow(Math.max(0, v.dot(d)), 3);
    r += Math.sin(v.x * 11 + v.y * 7) * 0.03 + Math.sin(v.z * 13 - v.x * 5) * 0.02;
    v.multiplyScalar(r);
    if (v.y < -0.35) v.y = -0.35 + (v.y + 0.35) * 0.25;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** Sand bed with instanced pebbles (tank-local x/z, world y). */
const PebbleBed: React.FC<{ w: number; d: number; count?: number }> = ({ w, d, count = 260 }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const sand = useMemo(() => getGranularMaps('#b7a17c', 0.35, [7, 3]), []);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    const rnd = mulberry32(99);
    for (let i = 0; i < count; i++) {
      o.position.set((rnd() - 0.5) * (w - 0.2), SAND_TOP + 0.01 + rnd() * 0.03, (rnd() - 0.5) * (d - 0.2));
      o.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      const s = 0.5 + rnd() * 0.9;
      o.scale.set(s * (1 + rnd() * 0.5), s * 0.55, s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      c.set(['#8a7353', '#6f6a62', '#a08a66', '#5e5a55', '#c2b08c'][i % 5]).offsetHSL(0, 0, (rnd() - 0.5) * 0.1);
      m.setColorAt(i, c);
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [w, d, count]);
  return (
    <group>
      <mesh position={[0, TANK_FLOOR + SAND / 2, 0]} receiveShadow>
        <boxGeometry args={[w, SAND, d]} />
        <meshStandardMaterial map={sand.map} normalMap={sand.normalMap} roughness={0.95} />
      </mesh>
      <instancedMesh ref={ref} args={[undefined, undefined, count]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.065, 1]} />
        <meshStandardMaterial roughness={0.75} />
      </instancedMesh>
    </group>
  );
};

const Seagrass: React.FC<{ position: V3; geo: THREE.BufferGeometry; blades?: number; height?: number; color?: string; seed?: number }> = ({
  position,
  geo,
  blades = 7,
  height = 1.2,
  color = '#3f7d36',
  seed = 1,
}) => {
  const refs = useRef<THREE.Mesh[]>([]);
  const layout = useMemo(() => {
    const r = mulberry32(seed);
    return Array.from({ length: blades }, () => ({
      x: (r() - 0.5) * 0.25,
      z: (r() - 0.5) * 0.25,
      ry: r() * Math.PI * 2,
      h: height * (0.55 + r() * 0.6),
      ph: r() * 6,
      lean: (r() - 0.5) * 0.3,
    }));
  }, [blades, height, seed]);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    refs.current.forEach((m, i) => {
      if (!m) return;
      const l = layout[i];
      m.rotation.set(Math.sin(t * 0.9 + l.ph) * 0.08 + l.lean, l.ry, Math.cos(t * 0.7 + l.ph) * 0.06);
    });
  });
  return (
    <group position={position}>
      {layout.map((l, i) => (
        <mesh
          key={i}
          ref={(el) => {
            if (el) refs.current[i] = el;
          }}
          geometry={geo}
          position={[l.x, 0, l.z]}
          scale={[1, l.h, 1]}
          castShadow
        >
          <meshStandardMaterial color={color} roughness={0.55} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
};

interface AquariumProps {
  h: number;
  waterY: number;
  fluid: FluidId;
  ruler?: boolean;
  plants?: V3[];
  rocks?: { p: V3; s: V3; seed: number }[];
  children?: React.ReactNode;
}

/** Glass test tank with a black anodised frame, sand bed, decor, rippling surface, caustics and light shafts. */
const Aquarium: React.FC<AquariumProps> = ({ h, waterY, fluid, ruler = false, plants = [], rocks = [], children }) => {
  const f = FLUIDS[fluid];
  const W = TANK_W;
  const D = TANK_D;
  const top = TANK_FLOOR + h;

  const tex = useMemo(
    () => ({
      ripple: createRippleNormal(),
      caustic: createCausticTexture(),
      caustic2: createCausticTexture(),
      shaft: createShaftTexture(),
      ruler: ruler ? createDepthRuler((waterY - SAND_TOP) * M_PER_UNIT) : null,
    }),
    [ruler, waterY],
  );
  useEffect(
    () => () => {
      tex.ripple.dispose();
      tex.caustic.dispose();
      tex.caustic2.dispose();
      tex.shaft.dispose();
      tex.ruler?.dispose();
    },
    [tex],
  );
  const blade = useMemo(() => createBladeGeometry(), []);
  useEffect(() => () => blade.dispose(), [blade]);
  const rockGeos = useMemo(() => rocks.map((r) => createRockGeometry(r.seed)), [rocks]);
  useEffect(() => () => rockGeos.forEach((g) => g.dispose()), [rockGeos]);

  const waterMats = useMemo(() => {
    const body = makeLiquidMaterial(f.color, Math.min(0.3, f.opacity * 0.55));
    body.roughness = 0.1;
    const hidden = new THREE.MeshBasicMaterial({ visible: false });
    const surface = new THREE.MeshPhysicalMaterial({
      color: f.color,
      transparent: true,
      opacity: 0.34,
      roughness: 0.04,
      metalness: 0,
      normalMap: tex.ripple,
      normalScale: new THREE.Vector2(0.55, 0.55),
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      ior: 1.33,
      envMapIntensity: 1.3,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const caustic = (map: THREE.Texture, opacity: number) =>
      new THREE.MeshBasicMaterial({
        map,
        color: '#d9f3ff',
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
    const shaft = () =>
      new THREE.MeshBasicMaterial({
        map: tex.shaft,
        color: '#e6f7ff',
        transparent: true,
        opacity: 0.075,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
    return {
      body,
      hidden,
      surface,
      c1: caustic(tex.caustic, 0.2),
      c2: caustic(tex.caustic2, 0.14),
      s0: shaft(),
      s1: shaft(),
      s2: shaft(),
      s3: shaft(),
    };
  }, [f.color, f.opacity, tex]);
  useEffect(() => () => Object.values(waterMats).forEach((m) => m.dispose()), [waterMats]);

  const frameMat = useMemo(() => {
    const maps = getBrushedMetalMaps([1, 4]);
    return new THREE.MeshPhysicalMaterial({
      color: '#1d2126',
      metalness: 0.7,
      roughness: 0.38,
      normalMap: maps.normalMap,
      normalScale: new THREE.Vector2(0.2, 0.2),
      clearcoat: 0.25,
      clearcoatRoughness: 0.3,
    });
  }, []);
  useEffect(() => () => frameMat.dispose(), [frameMat]);

  const shaftRefs = useRef<THREE.Mesh[]>([]);
  useFrame(({ clock }, dt) => {
    const t = clock.getElapsedTime();
    tex.ripple.offset.x += dt * 0.018;
    tex.ripple.offset.y += dt * 0.007;
    tex.caustic.offset.set(t * 0.012, t * 0.008);
    tex.caustic2.offset.set(-t * 0.009, t * 0.011);
    shaftRefs.current.forEach((m, i) => {
      if (!m) return;
      m.position.x = -2.6 + i * 1.75 + Math.sin(t * 0.25 + i * 1.7) * 0.18;
      (m.material as THREE.MeshBasicMaterial).opacity = 0.06 + Math.sin(t * 0.6 + i * 2.3) * 0.02;
    });
  });

  const waterH = waterY - TANK_FLOOR - 0.005;
  const shaftH = waterY - SAND_TOP;
  const posts: [number, number][] = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];

  return (
    <group position={[TANK_X, 0, 0]}>
      {/* Plinth */}
      <RoundedBox args={[W + 0.34, PLINTH, D + 0.34]} radius={0.03} smoothness={3} position={[0, T + PLINTH / 2, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial color="#17191c" roughness={0.42} clearcoat={0.5} clearcoatRoughness={0.25} />
      </RoundedBox>

      {/* Frame */}
      {posts.map(([sx, sz]) => (
        <mesh key={`p${sx}${sz}`} material={frameMat} position={[(sx * W) / 2, TANK_FLOOR + h / 2, (sz * D) / 2]} castShadow>
          <boxGeometry args={[0.09, h + 0.02, 0.09]} />
        </mesh>
      ))}
      {[TANK_FLOOR + 0.035, top - 0.03].map((y) => (
        <group key={y}>
          {[-1, 1].map((sz) => (
            <mesh key={`x${sz}`} material={frameMat} position={[0, y, (sz * D) / 2]} castShadow>
              <boxGeometry args={[W + 0.09, 0.07, 0.09]} />
            </mesh>
          ))}
          {[-1, 1].map((sx) => (
            <mesh key={`z${sx}`} material={frameMat} position={[(sx * W) / 2, y, 0]} castShadow>
              <boxGeometry args={[0.09, 0.07, D + 0.09]} />
            </mesh>
          ))}
        </group>
      ))}

      <PebbleBed w={W - 0.06} d={D - 0.06} />
      {rocks.map((r, i) => (
        <mesh key={i} geometry={rockGeos[i]} position={r.p} scale={r.s} castShadow receiveShadow>
          <meshStandardMaterial color={i % 2 ? '#6d6a64' : '#5b5853'} roughness={0.88} />
        </mesh>
      ))}
      {plants.map((p, i) => (
        <Seagrass key={i} position={p} geo={blade} seed={i * 13 + 3} height={0.9 + (i % 3) * 0.35} color={i % 3 === 1 ? '#5c8a2e' : '#2f6f3a'} />
      ))}

      {children}

      {/* Caustics on the sand and soft light shafts */}
      <mesh position={[0, SAND_TOP + 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} material={waterMats.c1} renderOrder={LIQUID_RENDER_ORDER + 1}>
        <planeGeometry args={[W - 0.1, D - 0.1]} />
      </mesh>
      <mesh position={[0, SAND_TOP + 0.014, 0]} rotation={[-Math.PI / 2, 0, 0.6]} scale={[1.3, 1.3, 1]} material={waterMats.c2} renderOrder={LIQUID_RENDER_ORDER + 1}>
        <planeGeometry args={[(W - 0.1) / 1.6, (D - 0.1) / 1.6]} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            if (el) shaftRefs.current[i] = el;
          }}
          position={[-2.6 + i * 1.75, SAND_TOP + shaftH / 2, -0.2 + (i % 2) * 0.5]}
          rotation={[0, 0.5, 0.14]}
          material={[waterMats.s0, waterMats.s1, waterMats.s2, waterMats.s3][i]}
          renderOrder={LIQUID_RENDER_ORDER + 2}
        >
          <planeGeometry args={[0.7 + (i % 2) * 0.35, shaftH]} />
        </mesh>
      ))}

      {/* Water body (top face omitted) and rippling surface */}
      <mesh
        position={[0, TANK_FLOOR + waterH / 2, 0]}
        material={[waterMats.body, waterMats.body, waterMats.hidden, waterMats.body, waterMats.body, waterMats.body]}
        renderOrder={LIQUID_RENDER_ORDER}
      >
        <boxGeometry args={[W - 0.03, waterH, D - 0.03]} />
      </mesh>
      <mesh position={[0, waterY, 0]} rotation={[-Math.PI / 2, 0, 0]} material={waterMats.surface} renderOrder={LIQUID_RENDER_ORDER + 1}>
        <planeGeometry args={[W - 0.03, D - 0.03]} />
      </mesh>

      {tex.ruler && (
        <mesh position={[-W / 2 + 0.03, (waterY + SAND_TOP) / 2, D / 2 - 0.35]} rotation={[0, Math.PI / 2, 0]} renderOrder={GLASS_RENDER_ORDER + 1}>
          <planeGeometry args={[0.32, waterY - SAND_TOP]} />
          <meshStandardMaterial map={tex.ruler} transparent depthWrite={false} roughness={0.4} />
        </mesh>
      )}

      {/* Glass */}
      <mesh position={[0, TANK_FLOOR + h / 2, 0]} renderOrder={GLASS_RENDER_ORDER}>
        <boxGeometry args={[W, h, D]} />
        <Glass opacity={0.06} edge={0.3} />
      </mesh>
    </group>
  );
};

/* ---------------------------------------------------------------------------
 * Submarine (cutaway)
 * ------------------------------------------------------------------------- */

const SUB_R = 0.42;
const SUB_Z = 0.1;
const CUT_C = -0.52; // cut centred toward the viewer and slightly up
const CUT_W = 2.2;
const PHI1 = CUT_C - CUT_W / 2;
const PHI2 = CUT_C + CUT_W / 2;
const MID = 0.9;
const TANK_BOT = -0.32;
const TANK_HGT = 0.29;
const TANK_CX = [-0.46, 0.46];
const VENTS: V3[] = [
  [-0.46, 0.37, 0.1],
  [0.46, 0.37, 0.1],
];
const PORTS: V3[] = [
  [-0.46, -0.36, 0.2],
  [0.46, -0.36, 0.2],
];

const hullPoint = (x: number, phi: number, r: number) => new THREE.Vector3(x, -r * Math.sin(phi), r * Math.cos(phi));

function createSubmarineGeometries() {
  const v = (r: number, y: number) => new THREE.Vector2(r, y);
  const stern = new THREE.LatheGeometry(
    [v(0, -2.1), v(0.06, -2.08), v(0.14, -1.95), v(0.25, -1.65), v(0.34, -1.3), v(0.4, -1.02), v(SUB_R, -MID)],
    48,
  );
  const bow = new THREE.LatheGeometry(
    [v(SUB_R, MID), v(SUB_R, 1.3), v(0.41, 1.55), v(0.38, 1.75), v(0.32, 1.92), v(0.22, 2.04), v(0.1, 2.1), v(0, 2.12)],
    48,
  );
  const mid = new THREE.LatheGeometry([v(SUB_R, -MID), v(SUB_R, MID)], 48, PHI2, Math.PI * 2 - CUT_W);
  [stern, bow, mid].forEach((g) => g.rotateZ(-Math.PI / 2));

  // Orange cut-edge trim: two straight edges and two arcs at the bulkheads
  const loop: THREE.Vector3[] = [];
  loop.push(hullPoint(-MID, PHI1, SUB_R), hullPoint(MID, PHI1, SUB_R));
  for (let i = 1; i <= 16; i++) loop.push(hullPoint(MID, PHI1 + (CUT_W * i) / 16, SUB_R));
  loop.push(hullPoint(-MID, PHI2, SUB_R));
  for (let i = 1; i < 16; i++) loop.push(hullPoint(-MID, PHI2 - (CUT_W * i) / 16, SUB_R));
  const path = new THREE.CurvePath<THREE.Vector3>();
  for (let i = 0; i < loop.length; i++) path.add(new THREE.LineCurve3(loop[i], loop[(i + 1) % loop.length]));
  const trim = new THREE.TubeGeometry(path, 240, 0.016, 6, true);
  return { stern, bow, mid, trim };
}

const Propeller: React.FC<{ spin: React.RefObject<THREE.Group | null> }> = ({ spin }) => (
  <group position={[-2.13, 0, 0]}>
    <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
      <coneGeometry args={[0.07, 0.14, 20]} />
      <meshPhysicalMaterial color="#b0814a" metalness={1} roughness={0.3} />
    </mesh>
    <group ref={spin}>
      {Array.from({ length: 7 }).map((_, i) => (
        <group key={i} rotation={[(i / 7) * Math.PI * 2, 0, 0]}>
          <RoundedBox args={[0.06, 0.2, 0.012]} radius={0.005} smoothness={2} position={[0, 0.13, 0]} rotation={[0, 0.55, 0.12]} castShadow>
            <meshPhysicalMaterial color="#b0814a" metalness={1} roughness={0.28} clearcoat={0.2} />
          </RoundedBox>
        </group>
      ))}
    </group>
  </group>
);

const SubmarineModel = React.memo<{
  propRef: React.RefObject<THREE.Group | null>;
  tankWaterRefs: React.RefObject<(THREE.Mesh | null)[]>;
  tankParticlesRef: React.RefObject<THREE.InstancedMesh | null>;
}>(function SubmarineModel({ propRef, tankWaterRefs, tankParticlesRef }) {
  const geos = useMemo(() => createSubmarineGeometries(), []);
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);
  const mats = useMemo(() => {
    const coat = getGranularMaps('#808080', 0.2, [6, 2]);
    const outer = new THREE.MeshPhysicalMaterial({
      color: '#2d3238',
      roughness: 0.6,
      metalness: 0.25,
      normalMap: coat.normalMap,
      normalScale: new THREE.Vector2(0.15, 0.15),
      clearcoat: 0.18,
      clearcoatRoughness: 0.4,
    });
    const inner = new THREE.MeshStandardMaterial({ color: '#c9ced3', roughness: 0.62, metalness: 0.2, side: THREE.BackSide });
    const trim = new THREE.MeshStandardMaterial({ color: '#e8590c', roughness: 0.5 });
    const ballastWater = new THREE.MeshPhysicalMaterial({
      color: '#2f8fae',
      transparent: true,
      opacity: 0.72,
      roughness: 0.05,
      ior: 1.33,
      clearcoat: 0.6,
    });
    const particle = new THREE.MeshPhysicalMaterial({ color: '#f3fbff', transparent: true, opacity: 0.6, roughness: 0.05, clearcoat: 1 });
    return { outer, inner, trim, ballastWater, particle };
  }, []);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);
  const particleGeo = useMemo(() => new THREE.SphereGeometry(1, 10, 8), []);
  useEffect(() => () => particleGeo.dispose(), [particleGeo]);
  const waterGeo = useMemo(() => new THREE.BoxGeometry(0.78, 1, 0.44).translate(0, 0.5, 0), []);
  useEffect(() => () => waterGeo.dispose(), [waterGeo]);
  const tankGlass = useMemo(() => getGlassMaterial(0.1, '#e8f6ff', 0.45), []);

  return (
    <group>
      {/* Hull */}
      <mesh geometry={geos.stern} material={mats.outer} castShadow receiveShadow />
      <mesh geometry={geos.bow} material={mats.outer} castShadow receiveShadow />
      <mesh geometry={geos.mid} material={mats.outer} castShadow receiveShadow />
      <mesh geometry={geos.mid} material={mats.inner} />
      <mesh geometry={geos.trim} material={mats.trim} />
      {[-1, 1].map((s) => (
        <group key={s} position={[s * (MID - 0.005), 0, 0]} rotation={[0, (-s * Math.PI) / 2, 0]}>
          <mesh>
            <circleGeometry args={[SUB_R - 0.004, 40]} />
            <meshStandardMaterial color="#b9bfc5" roughness={0.55} metalness={0.3} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 0.17, 0.004]}>
            <torusGeometry args={[0.09, 0.012, 8, 28]} />
            <SteelMaterial roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.17, 0.003]}>
            <circleGeometry args={[0.085, 28]} />
            <meshStandardMaterial color="#7d868f" roughness={0.45} metalness={0.5} />
          </mesh>
        </group>
      ))}

      {/* Sail, masts and fairwater planes */}
      <RoundedBox args={[0.64, 0.38, 0.17]} radius={0.07} smoothness={4} position={[1.28, SUB_R + 0.13, 0]} material={mats.outer} castShadow />
      <RoundedBox args={[0.2, 0.026, 0.56]} radius={0.012} smoothness={2} position={[1.36, SUB_R + 0.2, 0]} material={mats.outer} castShadow />
      {(
        [
          [1.16, 0.12, 0.016],
          [1.3, 0.09, 0.022],
          [1.42, 0.06, 0.012],
        ] as V3[]
      ).map(([x, h, r]) => (
        <mesh key={x} position={[x, SUB_R + 0.32 + h / 2, 0]} castShadow>
          <cylinderGeometry args={[r, r, h, 10]} />
          <meshStandardMaterial color="#3a4047" roughness={0.45} metalness={0.6} />
        </mesh>
      ))}

      {/* Stern cruciform: rudders + stern diving planes */}
      {[
        { p: [-1.78, 0.36, 0] as V3, a: [0.34, 0.3, 0.03] as V3 },
        { p: [-1.78, -0.36, 0] as V3, a: [0.34, 0.3, 0.03] as V3 },
        { p: [-1.78, 0, 0.36] as V3, a: [0.34, 0.03, 0.3] as V3 },
        { p: [-1.78, 0, -0.36] as V3, a: [0.34, 0.03, 0.3] as V3 },
      ].map(({ p, a }, i) => (
        <RoundedBox key={i} args={a} radius={0.012} smoothness={2} position={p} material={mats.outer} castShadow />
      ))}
      <Propeller spin={propRef} />

      {/* Flood ports along the lower hull */}
      {[-0.72, -0.48, -0.24, 0.24, 0.48, 0.72].map((x) => (
        <mesh key={x} position={hullPoint(x, 1.2, SUB_R + 0.002)} rotation={[-(Math.PI / 2 - 1.2), 0, 0]}>
          <boxGeometry args={[0.13, 0.012, 0.04]} />
          <meshStandardMaterial color="#0b0d0f" roughness={0.8} />
        </mesh>
      ))}

      {/* Interior: deck, ballast tanks, HP air flasks, vents */}
      <RoundedBox args={[2 * MID - 0.03, 0.024, 0.78]} radius={0.008} smoothness={2} position={[0, 0, 0]} receiveShadow>
        <meshStandardMaterial color="#8d949c" roughness={0.45} metalness={0.6} />
      </RoundedBox>
      {TANK_CX.map((cx, i) => (
        <group key={cx}>
          <mesh position={[cx, TANK_BOT + TANK_HGT / 2, 0]} material={tankGlass} renderOrder={GLASS_RENDER_ORDER}>
            <boxGeometry args={[0.8, TANK_HGT, 0.46]} />
          </mesh>
          <mesh
            ref={(el) => {
              if (tankWaterRefs.current) tankWaterRefs.current[i] = el;
            }}
            geometry={waterGeo}
            position={[cx, TANK_BOT + 0.005, 0]}
            material={mats.ballastWater}
            renderOrder={LIQUID_RENDER_ORDER - 1}
          />
          {/* Vent pipe + valve */}
          <Rod a={[cx, -0.03, 0.1]} b={[VENTS[i][0], VENTS[i][1], VENTS[i][2]]} radius={0.016}>
            <SteelMaterial roughness={0.3} />
          </Rod>
          <mesh position={[cx, 0.22, 0.1]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.045, 0.009, 8, 20]} />
            <meshStandardMaterial color="#c62828" roughness={0.4} />
          </mesh>
          {/* HP air flask feeding the tank */}
          <mesh position={[cx, 0.12, -0.2]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <capsuleGeometry args={[0.065, 0.56, 8, 18]} />
            <meshPhysicalMaterial color="#2e6b3c" roughness={0.35} clearcoat={0.7} clearcoatRoughness={0.15} />
          </mesh>
          <Rod a={[cx + 0.36, 0.12, -0.2]} b={[cx + 0.36, -0.03, -0.12]} radius={0.012}>
            <SteelMaterial roughness={0.3} />
          </Rod>
          <mesh position={[cx + 0.36, 0.05, -0.17]} rotation={[0, 0, 0]} castShadow>
            <torusGeometry args={[0.035, 0.008, 8, 18]} />
            <meshStandardMaterial color="#1565c0" roughness={0.4} />
          </mesh>
        </group>
      ))}
      <instancedMesh ref={tankParticlesRef} args={[particleGeo, mats.particle, 30]} frustumCulled={false} renderOrder={LIQUID_RENDER_ORDER} />
    </group>
  );
});

const LCD_W = 256;
const LCD_H = 128;
function drawLcd(ctx: CanvasRenderingContext2D, main: string, sub: string) {
  ctx.fillStyle = '#9bb88c';
  ctx.fillRect(0, 0, LCD_W, LCD_H);
  const g = ctx.createLinearGradient(0, 0, 0, LCD_H);
  g.addColorStop(0, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(0,0,0,0.1)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, LCD_W, LCD_H);
  ctx.fillStyle = '#182414';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 50px "Google Sans", system-ui, sans-serif';
  ctx.fillText(main, LCD_W / 2, 54);
  ctx.font = 'bold 20px "Google Sans", system-ui, sans-serif';
  ctx.fillText(sub, LCD_W / 2, 104);
}

const STATE_COLOR: Record<FloatState, string> = { terapung: '#047857', melayang: '#b45309', tenggelam: '#b91c1c' };

const SubmarineLab: React.FC = () => {
  const ballastPct = useBaro((s) => s.ballastPct);
  const showVectors = useBaro((s) => s.showVectors);
  const res = useMemo(() => submarine(ballastPct), [ballastPct]);
  const sea = FLUIDS.airLaut;

  const h = 4.5;
  const waterY = TANK_FLOOR + 3.92;
  const tankTop = TANK_FLOOR + h;

  const subRef = useRef<THREE.Group>(null);
  const arrowsRef = useRef<THREE.Group>(null);
  const propRef = useRef<THREE.Group>(null);
  const tankWaterRefs = useRef<(THREE.Mesh | null)[]>([]);
  const tankParticlesRef = useRef<THREE.InstancedMesh>(null);
  const bubblesRef = useRef<THREE.InstancedMesh>(null);

  const bubbleGeo = useMemo(() => new THREE.SphereGeometry(1, 12, 10), []);
  const bubbleMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#f5fcff',
        transparent: true,
        opacity: 0.55,
        roughness: 0.02,
        clearcoat: 1,
        clearcoatRoughness: 0.02,
        ior: 1.0,
        envMapIntensity: 1.6,
      }),
    [],
  );
  useEffect(
    () => () => {
      bubbleGeo.dispose();
      bubbleMat.dispose();
    },
    [bubbleGeo, bubbleMat],
  );

  const lcd = useMemo(() => {
    const { canvas, ctx } = makeCanvas(LCD_W, LCD_H);
    drawLcd(ctx, '0,0 m', 'KEDALAMAN');
    return { ctx, tex: toTex(canvas) };
  }, []);
  useEffect(() => () => lcd.tex.dispose(), [lcd]);

  const BUB = 48;
  const PART = 30;
  const sim = useRef({
    init: false,
    b: ballastPct,
    y: 0,
    v: 0,
    spin: 0,
    acc: 0,
    accIn: 0,
    lcdT: 0,
    lcdText: '',
    bub: Array.from({ length: BUB }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0, rel: 1 })),
    part: Array.from({ length: PART }, () => ({ on: false, x: 0, y: 0, z: 0, vy: 0, mode: 0, top: 0 })),
  });
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const restY = SAND_TOP + SUB_R + 0.07;
  const midY = (waterY + SAND_TOP) / 2 + 0.1;
  const targetY = (s: ReturnType<typeof submarine>) =>
    s.state === 'terapung' ? waterY + SUB_R - s.submergedFraction * 2 * SUB_R : s.state === 'melayang' ? midY : restY;
  // Initial pose only: afterwards the frame loop owns the transform (avoids snapping on re-render)
  const initY = useRef<number | null>(null);
  if (initY.current === null) initY.current = targetY(res);

  useFrame((state, dtRaw) => {
    const dt = Math.min(0.05, dtRaw);
    const t = state.clock.getElapsedTime();
    const s = sim.current;
    if (!s.init) {
      s.b = ballastPct;
      s.y = targetY(res);
      s.init = true;
    }
    // Ballast tanks flood / blow at a finite rate; the hull responds to the live ballast
    const prevB = s.b;
    const maxStep = 16 * dt;
    s.b += THREE.MathUtils.clamp(ballastPct - s.b, -maxStep, maxStep);
    const rate = (s.b - prevB) / Math.max(dt, 1e-4); // % per second, + = flooding
    const live = submarine(s.b);
    const ty = targetY(live);
    s.v += (2.0 * (ty - s.y) - 2.7 * s.v) * dt;
    s.v = THREE.MathUtils.clamp(s.v, -0.7, 0.7);
    s.y += s.v * dt;
    const surfaced = live.state === 'terapung' && Math.abs(ty - s.y) < 0.05;
    const bob = surfaced ? Math.sin(t * 1.3) * 0.012 : 0;
    const pitch = THREE.MathUtils.clamp(s.v * 0.35, -0.16, 0.16) + (surfaced ? Math.sin(t * 0.9) * 0.008 : 0);
    const sub = subRef.current;
    if (sub) {
      sub.position.set(0, s.y + bob, SUB_Z);
      sub.rotation.z = pitch;
    }
    arrowsRef.current?.position.set(0, s.y + bob, SUB_Z + 0.75);
    s.spin += dt * (1.2 + Math.abs(s.v) * 14);
    if (propRef.current) propRef.current.rotation.x = s.spin;

    const frac = s.b / 100;
    tankWaterRefs.current.forEach((m) => {
      if (m) m.scale.y = Math.max(0.001, frac * (TANK_HGT - 0.01));
    });

    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const toTank = (l: V3) => [l[0] * cp - l[1] * sp, s.y + bob + l[0] * sp + l[1] * cp, SUB_Z + l[2]] as V3;
    const activity = clamp01(Math.abs(rate) / 16);
    const flooding = rate > 0.3;
    const blowing = rate < -0.3;

    // World bubbles: flooding vents air out of the top valves; blowing pushes water + air out of the bottom ports
    s.acc = Math.min(3, s.acc + dt * 36 * activity);
    let spawnIdx = 0;
    while (s.acc >= 1) {
      s.acc -= 1;
      const slot = s.bub.findIndex((b) => !b.on);
      if (slot < 0) break;
      const b = s.bub[slot];
      const src = flooding ? VENTS[spawnIdx % 2] : PORTS[spawnIdx % 2];
      spawnIdx++;
      const [x, y, z] = toTank(src);
      b.on = true;
      b.x = x + (Math.random() - 0.5) * 0.05;
      b.y = y;
      b.z = z + (Math.random() - 0.5) * 0.05;
      b.vx = (Math.random() - 0.5) * 0.15;
      b.vy = flooding ? 0.35 : -0.15;
      b.vz = flooding ? 0.05 : 0.45 + Math.random() * 0.25;
      b.r = 0.018 + Math.random() * 0.022;
      b.rel = bubbleAtDepth(Math.max(0, (waterY - y) * M_PER_UNIT)).volumeRatio;
      if (!flooding && !blowing) b.on = false;
    }
    if (bubblesRef.current) {
      const m = bubblesRef.current;
      s.bub.forEach((b, i) => {
        if (b.on) {
          b.vy = Math.min(0.95, b.vy + 1.6 * dt);
          b.vx *= 1 - 1.5 * dt;
          b.vz *= 1 - 1.8 * dt;
          b.x += (b.vx + Math.sin(t * 9 + i) * 0.05) * dt;
          b.y += b.vy * dt;
          b.z += b.vz * dt;
          if (b.y > waterY - 0.015 || b.z > TANK_D / 2 - 0.1) b.on = false;
        }
        // Bubbles grow as they rise (Boyle): V scales with 1 / (P_atm + rho g h)
        const grow = b.on ? Math.cbrt(bubbleAtDepth(Math.max(0, (waterY - b.y) * M_PER_UNIT)).volumeRatio / b.rel) : 0;
        const r = b.on ? Math.min(0.07, b.r * grow) : 0;
        dummy.position.set(b.x, b.y, b.z);
        dummy.scale.set(r, r * 0.85, r);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    }

    // Inside the tanks: air bubbles while blowing, inflow jets while flooding
    s.accIn = Math.min(3, s.accIn + dt * 40 * activity);
    const waterTop = TANK_BOT + frac * TANK_HGT;
    while (s.accIn >= 1) {
      s.accIn -= 1;
      const slot = s.part.findIndex((p) => !p.on);
      if (slot < 0) break;
      const p = s.part[slot];
      const tank = TANK_CX[Math.random() < 0.5 ? 0 : 1];
      p.on = flooding || blowing;
      p.mode = flooding ? 1 : 0;
      p.x = tank + (Math.random() - 0.5) * 0.66;
      p.z = (Math.random() - 0.5) * 0.36;
      p.y = flooding ? TANK_BOT - 0.04 : TANK_BOT + 0.01;
      p.vy = flooding ? 0.9 + Math.random() * 0.4 : 0.35 + Math.random() * 0.2;
      if (waterTop < TANK_BOT + 0.02 && !flooding) p.on = false;
    }
    if (tankParticlesRef.current) {
      const m = tankParticlesRef.current;
      s.part.forEach((p, i) => {
        if (p.on) {
          p.y += p.vy * dt;
          const lim = p.mode === 1 ? Math.min(waterTop + 0.04, TANK_BOT + TANK_HGT - 0.02) : waterTop - 0.01;
          if (p.y > lim) p.on = false;
        }
        dummy.position.set(p.x, p.y, p.z);
        const r = p.on ? (p.mode === 1 ? 0.011 : 0.016 + (i % 3) * 0.005) : 0;
        dummy.scale.set(r, p.mode === 1 ? r * 4 : r, r);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    }

    // Depth gauge: redraw the LCD at most 5x per second and only when the reading changes
    s.lcdT += dt;
    if (s.lcdT > 0.2) {
      s.lcdT = 0;
      const depth = Math.max(0, (waterY - s.y) * M_PER_UNIT);
      const txt = `${fmt(depth, 1)} m`;
      if (txt !== s.lcdText) {
        s.lcdText = txt;
        drawLcd(lcd.ctx, txt, 'KEDALAMAN SUMBU');
        lcd.tex.needsUpdate = true;
      }
    }
  });

  const stateText =
    res.state === 'terapung'
      ? 'TERAPUNG: rho kapal < rho air laut'
      : res.state === 'melayang'
        ? 'MELAYANG: rho kapal = rho air laut'
        : 'TENGGELAM: rho kapal > rho air laut';
  const faN = res.state === 'terapung' ? res.weightN : res.buoyancyMaxN;
  const vScale = 1.25 / res.buoyancyMaxN;
  const rocks = useMemo(
    () => [
      { p: [-3.6, SAND_TOP + 0.08, -0.9] as V3, s: [0.42, 0.34, 0.36] as V3, seed: 11 },
      { p: [-3.2, SAND_TOP + 0.04, -1.15] as V3, s: [0.24, 0.2, 0.22] as V3, seed: 23 },
      { p: [3.5, SAND_TOP + 0.08, -0.95] as V3, s: [0.36, 0.3, 0.32] as V3, seed: 37 },
      { p: [3.75, SAND_TOP + 0.03, 0.9] as V3, s: [0.2, 0.15, 0.2] as V3, seed: 41 },
    ],
    [],
  );
  const plants = useMemo<V3[]>(
    () => [
      [-3.9, SAND_TOP, -1.1],
      [-2.7, SAND_TOP, -1.2],
      [-1.2, SAND_TOP, -1.25],
      [1.6, SAND_TOP, -1.2],
      [2.9, SAND_TOP, -1.15],
      [3.9, SAND_TOP, -0.4],
    ],
    [],
  );

  return (
    <group>
      <Aquarium h={h} waterY={waterY} fluid="airLaut" ruler rocks={rocks} plants={plants}>
        <group ref={subRef} position={[0, initY.current, SUB_Z]}>
          <SubmarineModel propRef={propRef} tankWaterRefs={tankWaterRefs} tankParticlesRef={tankParticlesRef} />
          <LabLabel position={[0.2, SUB_R + 0.75, 0]} text={`Tangki pemberat ${fmt(ballastPct)}% (${fmt(res.ballastKg)} kg air)`} color="#0e7490" fontSize={0.18} />
          <LabLabel position={[0.2, SUB_R + 0.5, 0]} text={`rho kapal = ${fmt(res.density)} kg/m3`} color={STATE_COLOR[res.state]} fontSize={0.17} />
        </group>
        <instancedMesh ref={bubblesRef} args={[bubbleGeo, bubbleMat, BUB]} frustumCulled={false} renderOrder={LIQUID_RENDER_ORDER + 1} />
        {showVectors && (
          <group ref={arrowsRef}>
            <ForceArrow length={res.weightN * vScale} dir={-1} color="#dc2626" label={`w = ${fmt(res.weightN / 1000, 1)} kN`} x={-0.25} />
            <ForceArrow length={faN * vScale} dir={1} color="#2563eb" label={`Fa = ${fmt(faN / 1000, 1)} kN`} x={0.25} />
          </group>
        )}
        {/* Depth gauge on the front rail */}
        <group position={[-TANK_W / 2 + 0.85, tankTop + 0.3, TANK_D / 2 + 0.02]}>
          <RoundedBox args={[0.96, 0.52, 0.12]} radius={0.04} smoothness={3} castShadow>
            <meshPhysicalMaterial color="#25292e" roughness={0.45} clearcoat={0.4} />
          </RoundedBox>
          <mesh position={[0, 0.01, 0.062]}>
            <planeGeometry args={[0.82, 0.41]} />
            <meshStandardMaterial map={lcd.tex} roughness={0.3} />
          </mesh>
          <mesh position={[0, -0.3, -0.02]}>
            <boxGeometry args={[0.16, 0.12, 0.06]} />
            <meshStandardMaterial color="#25292e" roughness={0.5} />
          </mesh>
        </group>
      </Aquarium>
      <LabLabel
        position={[TANK_X, tankTop + 0.42, 0]}
        text={`Kapal selam: rho = ${fmt(res.density)} kg/m3   |   Air laut: rho = ${fmt(sea.density)} kg/m3`}
        color="#0f172a"
        fontSize={0.2}
      />
      <LabLabel position={[TANK_X, tankTop + 0.76, 0]} text={stateText} color={STATE_COLOR[res.state]} fontSize={0.22} />
      <LabLabel
        position={[TANK_X + 1.6, tankTop + 0.12, 0]}
        text={`Melayang bila tangki pemberat ~${fmt(res.neutralPct, 1)}%`}
        color="#475569"
        fontSize={0.15}
      />
    </group>
  );
};

/* ---------------------------------------------------------------------------
 * Steel block vs steel ship hull (same mass)
 * ------------------------------------------------------------------------- */

const HULL_L = 3.4;
const HULL_B = 1.3;
const HULL_D = 0.9;

function createShipHull(draftFrac: number) {
  const NS = 44;
  const NK = 28;
  const L = HULL_L;
  const B = HULL_B;
  const D = HULL_D;
  const vmax = D + 0.18;
  const pos: number[] = [];
  const uv: number[] = [];
  const deckAt = (u: number) => D + 0.07 * u * u + (u > 0.6 ? 0.08 * ((u - 0.6) / 0.4) ** 2 : 0);
  const edgeS: THREE.Vector3[] = [];
  const edgeP: THREE.Vector3[] = [];
  const sections: THREE.Vector3[][] = [];
  for (let i = 0; i <= NS; i++) {
    const u = -1 + (2 * i) / NS;
    const x = (u * L) / 2;
    let f = 1;
    if (u > 0.25) f = Math.max(0, 1 - Math.pow((u - 0.25) / 0.75, 1.9));
    if (u < -0.8) f = 1 - 0.1 * ((-0.8 - u) / 0.2);
    const half = (B / 2) * f;
    const keel = u > 0.55 ? D * 0.4 * ((u - 0.55) / 0.45) ** 2 : u < -0.82 ? D * 0.12 * ((-0.82 - u) / 0.18) : 0;
    const deck = deckAt(u);
    const sec: THREE.Vector3[] = [];
    for (let k = 0; k <= NK; k++) {
      const a = -Math.PI / 2 + (Math.PI * k) / NK;
      const s = Math.sin(a);
      const c = Math.cos(a);
      const z = half * Math.sign(s) * Math.pow(Math.abs(s), 0.45);
      const y = keel + (deck - keel) * (1 - Math.pow(Math.abs(c), 0.45));
      pos.push(x, y, z);
      uv.push(i / NS, y / vmax);
      sec.push(new THREE.Vector3(x, y, z));
    }
    sections.push(sec);
    edgeP.push(sec[0].clone());
    edgeS.push(sec[NK].clone());
  }
  const idx: number[] = [];
  // Orientation test on a bottom quad: outward normal must point down
  const P = (n: number) => new THREE.Vector3(pos[n * 3], pos[n * 3 + 1], pos[n * 3 + 2]);
  const ta = (NS / 2) * (NK + 1) + NK / 2;
  const nrm = new THREE.Vector3()
    .subVectors(P(ta + NK + 1), P(ta))
    .cross(new THREE.Vector3().subVectors(P(ta + 1), P(ta)));
  const flip = nrm.y > 0;
  for (let i = 0; i < NS; i++) {
    for (let k = 0; k < NK; k++) {
      const a = i * (NK + 1) + k;
      const b = a + 1;
      const c = a + NK + 1;
      const d = c + 1;
      if (flip) idx.push(a, b, c, b, d, c);
      else idx.push(a, c, b, b, c, d);
    }
  }
  // Transom: fan from the middle of its deck line, facing aft (-x)
  const centre = pos.length / 3;
  pos.push(-L / 2, deckAt(-1), 0);
  uv.push(0, deckAt(-1) / vmax);
  const tn = new THREE.Vector3().subVectors(P(1), P(centre)).cross(new THREE.Vector3().subVectors(P(0), P(centre)));
  const tflip = tn.x > 0;
  for (let k = 0; k < NK; k++) {
    if (tflip) idx.push(centre, k, k + 1);
    else idx.push(centre, k + 1, k);
  }
  const hull = new THREE.BufferGeometry();
  hull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  hull.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  hull.setIndex(idx);
  hull.computeVertexNormals();

  // Gunwale rail around the open deck
  const rimPts = [...edgeS, ...edgeP.slice(0, -1).reverse()];
  const rim = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts, true, 'centripetal', 0.1), 220, 0.026, 8, true);

  // Internal frames (ribs) and two deck beams
  const ribs: THREE.BufferGeometry[] = [];
  [9, 15, 21, 27, 33].forEach((i) => {
    const pts = sections[i].map((p) => new THREE.Vector3(p.x, p.y + 0.02, p.z * 0.965));
    ribs.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.016, 6, false));
  });
  const beams = [15, 27].map((i) => {
    const a = sections[i][0];
    const b = sections[i][NK];
    return { a: [a.x, a.y - 0.02, a.z * 0.97] as V3, b: [b.x, b.y - 0.02, b.z * 0.97] as V3 };
  });

  // Paint: antifouling red below the waterline, black boot-top, grey topsides, faint plating seams
  const { canvas, ctx } = makeCanvas(512, 256);
  const wl = (draftFrac * D) / vmax;
  const yOf = (v: number) => (1 - v) * 256;
  ctx.fillStyle = '#3b4a5a';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#1b1d20';
  ctx.fillRect(0, yOf(wl + 0.06), 512, yOf(wl - 0.01) - yOf(wl + 0.06));
  ctx.fillStyle = '#8a2c22';
  ctx.fillRect(0, yOf(wl - 0.01), 512, 256 - yOf(wl - 0.01));
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let i = 1; i < 12; i++) ctx.fillRect((i * 512) / 12, 0, 2, 256);
  for (let j = 1; j < 5; j++) ctx.fillRect(0, (j * 256) / 5, 512, 2);
  const rand = mulberry32(8);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(${rand() < 0.5 ? '255,255,255' : '0,0,0'},${0.03 + rand() * 0.04})`;
    ctx.fillRect(rand() * 512, rand() * 256, 2 + rand() * 6, 1 + rand() * 2);
  }
  const paint = toTex(canvas);
  return { hull, rim, ribs, beams, paint };
}

const ShipLab: React.FC = () => {
  const r = useMemo(() => steelVsHull(), []);
  const f = FLUIDS.air;
  const h = 3.0;
  const waterY = TANK_FLOOR + 2.55;
  const tankTop = TANK_FLOOR + h;
  const blockSide = 0.5;
  const draft = r.hullDraftFraction * HULL_D;
  const blockX = -2.4;
  const hullX = 1.25;

  const ship = useMemo(() => createShipHull(r.hullDraftFraction), [r.hullDraftFraction]);
  useEffect(
    () => () => {
      ship.hull.dispose();
      ship.rim.dispose();
      ship.ribs.forEach((g) => g.dispose());
      ship.paint.dispose();
    },
    [ship],
  );
  const mats = useMemo(() => {
    const maps = getBrushedMetalMaps([2, 1]);
    const outer = new THREE.MeshPhysicalMaterial({
      map: ship.paint,
      roughness: 0.48,
      metalness: 0.35,
      normalMap: maps.normalMap,
      normalScale: new THREE.Vector2(0.15, 0.15),
      clearcoat: 0.35,
      clearcoatRoughness: 0.3,
    });
    const inner = new THREE.MeshStandardMaterial({ color: '#a3abb2', roughness: 0.68, metalness: 0.3, side: THREE.BackSide });
    return { outer, inner };
  }, [ship]);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);

  const hullRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const g = hullRef.current;
    if (!g) return;
    g.position.y = waterY - draft + Math.sin(t * 1.1) * 0.012;
    g.rotation.x = Math.sin(t * 0.8) * 0.022;
    g.rotation.z = Math.sin(t * 0.6 + 1) * 0.01;
  });

  const rocks = useMemo(
    () => [
      { p: [-3.7, SAND_TOP + 0.07, -0.95] as V3, s: [0.38, 0.3, 0.34] as V3, seed: 17 },
      { p: [3.6, SAND_TOP + 0.05, -1.0] as V3, s: [0.3, 0.24, 0.28] as V3, seed: 29 },
    ],
    [],
  );
  const plants = useMemo<V3[]>(
    () => [
      [-3.9, SAND_TOP, -1.15],
      [-1.0, SAND_TOP, -1.2],
      [3.9, SAND_TOP, -0.5],
    ],
    [],
  );

  return (
    <group>
      <Aquarium h={h} waterY={waterY} fluid="air" rocks={rocks} plants={plants}>
        {/* Solid steel block resting on the bottom */}
        <RoundedBox
          args={[blockSide, blockSide, blockSide]}
          radius={0.03}
          smoothness={4}
          position={[blockX, SAND_TOP + blockSide / 2 - 0.02, 0.2]}
          rotation={[0, 0.4, 0]}
          castShadow
          receiveShadow
        >
          <SteelMaterial roughness={0.3} color="#b9c0c8" />
        </RoundedBox>
        {/* Hollow steel hull floating with its draft */}
        <group ref={hullRef} position={[hullX, waterY - draft, 0.1]}>
          <mesh geometry={ship.hull} material={mats.outer} castShadow receiveShadow />
          <mesh geometry={ship.hull} material={mats.inner} />
          <mesh geometry={ship.rim} castShadow>
            <SteelMaterial roughness={0.3} color="#cfd5db" />
          </mesh>
          {ship.ribs.map((g, i) => (
            <mesh key={i} geometry={g}>
              <meshStandardMaterial color="#8e979f" roughness={0.6} metalness={0.4} />
            </mesh>
          ))}
          {ship.beams.map((b, i) => (
            <Rod key={i} a={b.a} b={b.b} radius={0.02}>
              <meshStandardMaterial color="#8e979f" roughness={0.6} metalness={0.4} />
            </Rod>
          ))}
          <LabLabel position={[-0.2, HULL_D * 0.55, 0]} text="rongga berisi udara" color="#0369a1" fontSize={0.16} />
        </group>
      </Aquarium>

      <LabLabel position={[TANK_X + blockX, tankTop + 0.85, 0]} text="Balok baja pejal 2.000 kg" color="#0f172a" fontSize={0.2} />
      <LabLabel
        position={[TANK_X + blockX, tankTop + 0.55, 0]}
        text={`V = ${fmt(r.blockVolume, 2)} m3 | rho = ${fmt(r.blockDensity)} kg/m3`}
        color="#334155"
        fontSize={0.16}
      />
      <LabLabel position={[TANK_X + blockX, tankTop + 0.25, 0]} text={r.blockState.toUpperCase()} color={STATE_COLOR[r.blockState]} fontSize={0.22} />

      <LabLabel position={[TANK_X + hullX, tankTop + 0.85, 0]} text="Lambung kapal baja 2.000 kg" color="#0f172a" fontSize={0.2} />
      <LabLabel
        position={[TANK_X + hullX, tankTop + 0.55, 0]}
        text={`V = 6 m3 | rho rata-rata = ${fmt(r.hullDensity)} kg/m3 (air ${fmt(f.density)})`}
        color="#334155"
        fontSize={0.16}
      />
      <LabLabel
        position={[TANK_X + hullX, tankTop + 0.25, 0]}
        text={`${r.hullState.toUpperCase()} - tercelup ${fmt(r.hullDraftFraction * 100)}%`}
        color={STATE_COLOR[r.hullState]}
        fontSize={0.22}
      />
    </group>
  );
};

/* ============================================================================
 * Root
 * ========================================================================== */

export const ArchimedesScene: React.FC = () => {
  const archSub = useBaro((s) => s.archSub);
  const tekView = useBaro((s) => s.tekView);
  if (archSub === 'archimedes') return <EurekaLab />;
  return tekView === 'kapalSelam' ? <SubmarineLab /> : <ShipLab />;
};
