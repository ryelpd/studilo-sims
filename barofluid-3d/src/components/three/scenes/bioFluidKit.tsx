import React, { forwardRef, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Glass, GLASS_RENDER_ORDER, SteelMaterial } from '../labGlassware';

/* ============================================================================
 * BioFluid kit: procedural geometry (cutaway shells, tapered vessels), organic
 * PBR textures, the shared heartbeat clock, pressure arrows and analog gauges.
 * ========================================================================== */

export type V2 = [number, number];
export type V3 = [number, number, number];

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export function smoothstep(e0: number, e1: number, x: number) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function rng(seed: number) {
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
 * Periodic value noise (tileable when x, y span whole periods)
 * ------------------------------------------------------------------------- */

function hash(ix: number, iy: number, seed: number) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed + 1, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function noise2(x: number, y: number, period = 1e6, seed = 0) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const p = Math.max(1, Math.round(period));
  const w = (v: number) => ((v % p) + p) % p;
  const a = hash(w(ix), w(iy), seed);
  const b = hash(w(ix + 1), w(iy), seed);
  const c = hash(w(ix), w(iy + 1), seed);
  const d = hash(w(ix + 1), w(iy + 1), seed);
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function fbm2(x: number, y: number, period = 1e6, octaves = 4, seed = 0) {
  let s = 0;
  let amp = 0.5;
  let f = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    s += amp * noise2(x * f, y * f, period * f, seed + o * 17);
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return s / norm;
}

/* ---------------------------------------------------------------------------
 * Canvas textures
 * ------------------------------------------------------------------------- */

export function makeCanvas(w: number, h = w) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  return { canvas, ctx };
}

export function toTex(canvas: HTMLCanvasElement, srgb: boolean, repeat: V2 = [1, 1], wrap = true) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

export function heightToNormalCanvas(height: Float32Array, w: number, h: number, strength: number, wrap = true) {
  const { canvas, ctx } = makeCanvas(w, h);
  const img = ctx.createImageData(w, h);
  const at = (x: number, y: number) => {
    const xx = wrap ? (x + w) % w : clamp(x, 0, w - 1);
    const yy = wrap ? (y + h) % h : clamp(y, 0, h - 1);
    return height[yy * w + xx];
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1));
      const dy = at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1));
      const nx = -dx * strength;
      const ny = dy * strength;
      const len = Math.hypot(nx, ny, 1);
      const i = (y * w + x) * 4;
      img.data[i] = ((nx / len) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((ny / len) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export interface MapSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  dispose: () => void;
}

function mapSet(map: THREE.CanvasTexture, normalMap: THREE.CanvasTexture): MapSet {
  return {
    map,
    normalMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
    },
  };
}

/**
 * Tileable organic tissue: wavy parallel fibres (muscle, collagen, bark) plus mottling.
 * `streaks` whole cycles across v keeps it seamless.
 */
export function tissueMaps(opts: {
  base: string;
  seed?: number;
  size?: number;
  streaks?: number;
  warp?: number;
  contrast?: number;
  mottle?: number;
  speckle?: string;
  speckleAmount?: number;
  normalStrength?: number;
  repeat?: V2;
}): MapSet {
  const {
    base,
    seed = 1,
    size = 256,
    streaks = 24,
    warp = 0.6,
    contrast = 0.35,
    mottle = 0.25,
    speckle,
    speckleAmount = 0,
    normalStrength = 1.4,
    repeat = [1, 1],
  } = opts;
  const c = new THREE.Color(base);
  const sp = speckle ? new THREE.Color(speckle) : null;
  const { canvas, ctx } = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const wv = fbm2(u * 4, v * 4, 4, 3, seed);
      const streak = 0.5 + 0.5 * Math.sin(2 * Math.PI * (v * streaks + warp * wv * 2));
      const fine = fbm2(u * 32, v * 32, 32, 2, seed + 7);
      const mot = fbm2(u * 6, v * 6, 6, 3, seed + 3);
      const hgt = 0.55 * streak + 0.3 * fine + 0.15 * mot;
      height[y * size + x] = hgt;
      let shade = 1 - contrast * 0.5 + contrast * (0.6 * streak + 0.4 * fine);
      shade *= 1 - mottle * 0.5 + mottle * mot;
      let r = c.r * shade;
      let g = c.g * shade;
      let b = c.b * shade;
      if (sp && speckleAmount > 0) {
        const s = noise2(u * 64, v * 64, 64, seed + 11);
        const k = smoothstep(1 - speckleAmount, 1, s);
        r = lerp(r, sp.r, k);
        g = lerp(g, sp.g, k);
        b = lerp(b, sp.b, k);
      }
      const i = (y * size + x) * 4;
      // Colours are linear (THREE.Color) – convert to sRGB bytes
      img.data[i] = linToSrgb(r);
      img.data[i + 1] = linToSrgb(g);
      img.data[i + 2] = linToSrgb(b);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return mapSet(
    toTex(canvas, true, repeat),
    toTex(heightToNormalCanvas(height, size, size, normalStrength), false, repeat),
  );
}

export function linToSrgb(v: number) {
  const x = clamp(v, 0, 1);
  const s = x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
  return Math.round(s * 255);
}

export interface Band {
  /** upper bound of this band in v (0 = inner, 1 = outer) */
  to: number;
  color: string;
  /** fibre streaks running along u (0–1) */
  fibres?: number;
}

/**
 * Banded section texture for cut faces: v runs from the inner radius (0) to the outer surface (1),
 * u along the length (or around the cap). Boundaries are slightly wavy, bands carry fibres.
 */
export function bandMaps(bands: Band[], seed = 3, noise = 0.14, normalStrength = 2.2, w = 128, h = 256): MapSet {
  const cols = bands.map((b) => new THREE.Color(b.color));
  const { canvas, ctx } = makeCanvas(w, h);
  const img = ctx.createImageData(w, h);
  const height = new Float32Array(w * h);
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const u = px / w;
      const v = 1 - (py + 0.5) / h;
      const vj = v + (fbm2(u * 10, v * 3, 1e6, 3, seed) - 0.5) * 0.035;
      let k = bands.findIndex((b) => vj <= b.to);
      if (k < 0) k = bands.length - 1;
      const band = bands[k];
      const col = cols[k];
      const n = fbm2(u * 24, v * 48, 1e6, 3, seed + 5);
      const fib = band.fibres ? 0.5 + 0.5 * Math.sin(2 * Math.PI * (vj * band.fibres * 8 + fbm2(u * 6, v * 6, 1e6, 2, seed + 9) * 1.5)) : 0.5;
      const shade = (1 - noise * 0.5 + noise * n) * (band.fibres ? 0.88 + 0.24 * fib : 1);
      const i = (py * w + px) * 4;
      img.data[i] = linToSrgb(col.r * shade);
      img.data[i + 1] = linToSrgb(col.g * shade);
      img.data[i + 2] = linToSrgb(col.b * shade);
      img.data[i + 3] = 255;
      height[py * w + px] = k * 0.35 + n * 0.5 + fib * 0.3;
    }
  }
  ctx.putImageData(img, 0, 0);
  return mapSet(toTex(canvas, true, [1, 1], false), toTex(heightToNormalCanvas(height, w, h, normalStrength, false), false, [1, 1], false));
}

/* ---------------------------------------------------------------------------
 * Disposal helper
 * ------------------------------------------------------------------------- */

export function useDisposable<T extends { dispose: () => void }>(factory: () => T, deps: React.DependencyList): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const obj = useMemo(factory, deps);
  useEffect(() => () => obj.dispose(), [obj]);
  return obj;
}

/* ---------------------------------------------------------------------------
 * Cutaway shell of revolution (axis = local +y, radial e(psi) = (sin psi, 0, cos psi)).
 * Groups: 0 = outer surface, 1 = section (cut faces + end caps), 2 = inner surface.
 * ------------------------------------------------------------------------- */

export interface ShellOpts {
  y0: number;
  y1: number;
  ny?: number;
  psi0: number;
  psi1: number;
  npsi?: number;
  nr?: number;
  rOut: (y: number, psi: number) => number;
  rIn?: (y: number, psi: number) => number;
  cuts?: boolean;
  capBottom?: boolean;
  capTop?: boolean;
}

export function shellGeometry(o: ShellOpts): THREE.BufferGeometry {
  const ny = o.ny ?? 32;
  const npsi = o.npsi ?? 48;
  const nr = o.nr ?? 4;
  const pos: number[] = [];
  const uv: number[] = [];
  const groups: number[][] = [[], [], []];
  const rIn = o.rIn ?? (() => 0);
  const full = Math.abs(o.psi1 - o.psi0) >= Math.PI * 2 - 1e-4;

  const grid = (nu: number, nv: number, f: (u: number, v: number) => [number, number, number, number, number], g: number) => {
    const start = pos.length / 3;
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        const [x, y, z, s, t] = f(i / nu, j / nv);
        pos.push(x, y, z);
        uv.push(s, t);
      }
    }
    const row = nu + 1;
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const a = start + j * row + i;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        groups[g].push(a, c, b, b, c, d);
      }
    }
  };
  const P = (r: number, y: number, psi: number): [number, number, number] => [r * Math.sin(psi), y, r * Math.cos(psi)];

  grid(
    npsi,
    ny,
    (u, v) => {
      const psi = lerp(o.psi0, o.psi1, u);
      const y = lerp(o.y0, o.y1, v);
      return [...P(o.rOut(y, psi), y, psi), u, v];
    },
    0,
  );
  if (o.rIn) {
    grid(
      npsi,
      ny,
      (u, v) => {
        const psi = lerp(o.psi0, o.psi1, u);
        const y = lerp(o.y0, o.y1, v);
        return [...P(rIn(y, psi), y, psi), u, v];
      },
      2,
    );
  }
  if (o.cuts !== false && !full) {
    for (const psi of [o.psi0, o.psi1]) {
      grid(
        ny,
        nr,
        (u, v) => {
          const y = lerp(o.y0, o.y1, u);
          const r = lerp(rIn(y, psi), o.rOut(y, psi), v);
          return [...P(r, y, psi), u, v];
        },
        1,
      );
    }
  }
  const caps: number[] = [];
  if (o.capBottom) caps.push(o.y0);
  if (o.capTop) caps.push(o.y1);
  for (const y of caps) {
    grid(
      npsi,
      nr,
      (u, v) => {
        const psi = lerp(o.psi0, o.psi1, u);
        const r = lerp(rIn(y, psi), o.rOut(y, psi), v);
        return [...P(r, y, psi), u, v];
      },
      1,
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const index: number[] = [];
  groups.forEach((g, m) => {
    if (!g.length) return;
    geo.addGroup(index.length, g.length, m);
    index.push(...g);
  });
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

/* ---------------------------------------------------------------------------
 * Tapered tube along a smooth curve (same winding/normals as THREE.TubeGeometry).
 * ------------------------------------------------------------------------- */

export function taperTube(
  path: V3[] | THREE.Curve<THREE.Vector3>,
  radius: (t: number) => number,
  tubular = 64,
  radial = 16,
): THREE.BufferGeometry {
  const curve = Array.isArray(path)
    ? new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), false, 'centripetal', 0.5)
    : path;
  const frames = curve.computeFrenetFrames(tubular, false);
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const P = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular;
    curve.getPointAt(t, P);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = radius(t);
    for (let j = 0; j <= radial; j++) {
      const v = (j / radial) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);
      n.set(cos * N.x + sin * B.x, cos * N.y + sin * B.y, cos * N.z + sin * B.z).normalize();
      pos.push(P.x + r * n.x, P.y + r * n.y, P.z + r * n.z);
      nor.push(n.x, n.y, n.z);
      uv.push(t, j / radial);
    }
  }
  for (let i = 1; i <= tubular; i++) {
    for (let j = 1; j <= radial; j++) {
      const a = (radial + 1) * (i - 1) + (j - 1);
      const b = (radial + 1) * i + (j - 1);
      const c = (radial + 1) * i + j;
      const d = (radial + 1) * (i - 1) + j;
      idx.push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

/** End point and outward direction of a CatmullRom path (for cut vessel ends). */
export function pathEnd(path: V3[], atStart = false) {
  const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), false, 'centripetal', 0.5);
  const t = atStart ? 0 : 1;
  const p = curve.getPointAt(t);
  const d = curve.getTangentAt(t).normalize();
  if (atStart) d.negate();
  return { p, d };
}

/** A tissue tube with an optional cut (open) end showing wall + dark lumen. */
export const Vessel: React.FC<{
  path: V3[];
  r0: number;
  r1?: number;
  material: THREE.Material;
  cutEnd?: boolean;
  cutStart?: boolean;
  wall?: string;
  tubular?: number;
  castShadow?: boolean;
}> = ({ path, r0, r1 = r0, material, cutEnd = true, cutStart = false, wall = '#d9a08a', tubular = 64, castShadow = true }) => {
  const key = JSON.stringify(path);
  const geo = useDisposable(() => taperTube(path, (t) => lerp(r0, r1, t), tubular, 18), [key, r0, r1, tubular]);
  const end = useMemo(() => pathEnd(path), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = useMemo(() => pathEnd(path, true), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <group>
      <mesh geometry={geo} material={material} castShadow={castShadow} receiveShadow />
      {cutEnd && <VesselEnd at={end.p} dir={end.d} r={r1} wall={wall} />}
      {cutStart && <VesselEnd at={start.p} dir={start.d} r={r0} wall={wall} />}
    </group>
  );
};

export const VesselEnd: React.FC<{ at: THREE.Vector3; dir: THREE.Vector3; r: number; wall?: string }> = ({
  at,
  dir,
  r,
  wall = '#d9a08a',
}) => {
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize()), [dir]);
  return (
    <group position={at} quaternion={q}>
      <mesh>
        <ringGeometry args={[r * 0.66, r * 1.005, 32]} />
        <meshPhysicalMaterial color={wall} roughness={0.42} clearcoat={0.6} clearcoatRoughness={0.3} sheen={0.4} sheenColor="#ffd0c0" side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0, -r * 0.3]}>
        <circleGeometry args={[r * 0.7, 28]} />
        <meshStandardMaterial color="#2a0907" roughness={0.55} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

/* ---------------------------------------------------------------------------
 * Heartbeat clock (shared by heart, artery and brachial artery)
 * ------------------------------------------------------------------------- */

export interface Beat {
  /** 0–1 position in the cardiac cycle (0 = start of atrial contraction) */
  phase: number;
  /** atrial contraction 0–1 */
  a: number;
  /** ventricular contraction (systole) 0–1 */
  v: number;
  /** arterial pressure, 0 = diastolic, 1 = systolic */
  pulse: number;
  /** aortic outflow arriving in the artery segment 0–1 */
  flowArt: number;
  count: number;
}

const atrial = (p: number) => (p < 0.12 ? Math.sin((Math.PI * p) / 0.12) : 0);
export function ventricular(p: number) {
  const x = (p - 0.14) / 0.32;
  return x > 0 && x < 1 ? Math.pow(Math.sin(Math.PI * x), 0.8) : 0;
}
const PULSE_BASE = Math.exp(-(1 - 0.16) * 3.2);
export function arterialPulse(p: number) {
  const q = (p - 0.14 + 1) % 1;
  if (q < 0.16) {
    const e = Math.sin(((q / 0.16) * Math.PI) / 2);
    return PULSE_BASE + (1 - PULSE_BASE) * e * e;
  }
  return Math.exp(-(q - 0.16) * 3.2) + 0.07 * Math.exp(-(((q - 0.36) / 0.035) ** 2));
}

export function useBeat(heartRate: number) {
  const hr = useRef(heartRate);
  useEffect(() => {
    hr.current = heartRate;
  }, [heartRate]);
  const beat = useRef<Beat>({ phase: 0.5, a: 0, v: 0, pulse: 0.3, flowArt: 0, count: 0 });
  useFrame((_, delta) => {
    const b = beat.current;
    const d = Math.min(delta, 0.05);
    const prev = b.phase;
    b.phase = (b.phase + (d * Math.max(20, hr.current)) / 60) % 1;
    if (b.phase < prev) b.count++;
    b.a = atrial(b.phase);
    b.v = ventricular(b.phase);
    b.pulse = arterialPulse(b.phase);
    b.flowArt = ventricular((b.phase - 0.05 + 1) % 1);
  }, -1);
  return beat;
}

/** Live cuff pressure (mmHg), animated smoothly; the store is updated at most ~5×/s. */
export const cuffLive = { value: 0 };

/* ---------------------------------------------------------------------------
 * Pressure / force arrows
 * ------------------------------------------------------------------------- */

let shaftGeo: THREE.BufferGeometry | null = null;
let headGeo: THREE.BufferGeometry | null = null;
const arrowMats = new Map<string, THREE.MeshStandardMaterial>();
function arrowParts(color: string) {
  if (!shaftGeo) shaftGeo = new THREE.CylinderGeometry(1, 1, 1, 12).translate(0, 0.5, 0);
  if (!headGeo) headGeo = new THREE.ConeGeometry(1, 1, 16).translate(0, 0.5, 0);
  let m = arrowMats.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.35, metalness: 0.1 });
    arrowMats.set(color, m);
  }
  return { shaft: shaftGeo, head: headGeo, mat: m };
}

/** Arrow along local +y with its tail at the origin. Resize with setArrowLength. */
export const Arrow = forwardRef<
  THREE.Group,
  { color: string; thickness?: number; position?: V3 | THREE.Vector3; quaternion?: THREE.Quaternion; length?: number }
>(({ color, thickness = 0.022, position, quaternion, length = 0.4 }, ref) => {
  const { shaft, head, mat } = arrowParts(color);
  const hl = thickness * 5;
  const sl = Math.max(0.001, length - hl);
  return (
    <group ref={ref} position={position} quaternion={quaternion}>
      <mesh geometry={shaft} material={mat} scale={[thickness, sl, thickness]} />
      <mesh geometry={head} material={mat} position={[0, sl, 0]} scale={[thickness * 2.6, hl, thickness * 2.6]} />
    </group>
  );
});
Arrow.displayName = 'Arrow';

export function setArrowLength(g: THREE.Group | null | undefined, len: number, thickness = 0.022) {
  if (!g) return;
  const hl = thickness * 5;
  const sl = Math.max(0.001, len - hl);
  g.visible = len > 0.02;
  const shaft = g.children[0];
  const head = g.children[1];
  if (shaft) shaft.scale.y = sl;
  if (head) head.position.y = sl;
}

export function quatFromY(dir: THREE.Vector3 | V3) {
  const d = Array.isArray(dir) ? new THREE.Vector3(...dir) : dir.clone();
  return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
}

/** Place a unit (+y, base at 0) cylinder mesh between two points. */
export function spanMesh(m: THREE.Object3D | null | undefined, a: THREE.Vector3, b: THREE.Vector3, radius: number) {
  if (!m) return;
  const d = _span.subVectors(b, a);
  const len = d.length();
  m.position.copy(a);
  if (len > 1e-5) m.quaternion.setFromUnitVectors(_up, d.multiplyScalar(1 / len));
  m.scale.set(radius, Math.max(1e-4, len), radius);
}
const _span = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/* ---------------------------------------------------------------------------
 * Analog gauge (aneroid sphygmomanometer dial, hygrometer). Face in local xy, facing +z.
 * ------------------------------------------------------------------------- */

export interface GaugeSpec {
  min: number;
  max: number;
  minor: number;
  major: number;
  labelStep: number;
  /** clockwise from 12 o'clock, degrees */
  startDeg: number;
  sweepDeg: number;
  unit: string;
  brand?: string;
  zones?: { from: number; to: number; color: string }[];
}

function gaugeAngle(spec: GaugeSpec, v: number) {
  const t = clamp((v - spec.min) / (spec.max - spec.min), 0, 1);
  return THREE.MathUtils.degToRad(spec.startDeg + t * spec.sweepDeg);
}

function dialTexture(spec: GaugeSpec) {
  const S = 512;
  const { canvas, ctx } = makeCanvas(S);
  const cx = S / 2;
  const cy = S / 2;
  const g = ctx.createRadialGradient(cx, cy * 0.8, 20, cx, cy, S / 2);
  g.addColorStop(0, '#fbfaf6');
  g.addColorStop(1, '#e9e6dc');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const R = S * 0.46;
  const pt = (a: number, r: number): V2 => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
  spec.zones?.forEach((z) => {
    ctx.strokeStyle = z.color;
    ctx.lineWidth = 14;
    ctx.beginPath();
    const a0 = gaugeAngle(spec, z.from) - Math.PI / 2;
    const a1 = gaugeAngle(spec, z.to) - Math.PI / 2;
    ctx.arc(cx, cy, R * 0.8, a0, a1);
    ctx.stroke();
  });
  ctx.strokeStyle = '#1b1d20';
  ctx.fillStyle = '#1b1d20';
  const steps = Math.round((spec.max - spec.min) / spec.minor);
  for (let i = 0; i <= steps; i++) {
    const v = spec.min + i * spec.minor;
    const a = gaugeAngle(spec, v);
    const isMajor = Math.abs(v / spec.major - Math.round(v / spec.major)) < 1e-6;
    const isLabel = Math.abs(v / spec.labelStep - Math.round(v / spec.labelStep)) < 1e-6;
    const len = isLabel ? 30 : isMajor ? 20 : 11;
    ctx.lineWidth = isLabel ? 4 : isMajor ? 3 : 1.6;
    const [x0, y0] = pt(a, R);
    const [x1, y1] = pt(a, R - len);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    if (isLabel) {
      const [tx, ty] = pt(a, R - 58);
      ctx.font = 'bold 34px "Google Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${Math.round(v)}`, tx, ty);
    }
  }
  ctx.font = 'bold 36px "Google Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(spec.unit, cx, cy + R * 0.42);
  if (spec.brand) {
    ctx.font = '600 22px "Google Sans", system-ui, sans-serif';
    ctx.fillStyle = '#5b6168';
    ctx.fillText(spec.brand, cx, cy - R * 0.36);
  }
  return toTex(canvas, true, [1, 1], false);
}

export const AnalogGauge: React.FC<{
  spec: GaugeSpec;
  radius?: number;
  getValue: () => number;
  needleColor?: string;
  caseColor?: string;
}> = ({ spec, radius = 0.5, getValue, needleColor = '#111418', caseColor }) => {
  const specKey = JSON.stringify(spec);
  const tex = useDisposable(() => dialTexture(spec), [specKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const needle = useRef<THREE.Group>(null);
  const angle = useRef(gaugeAngle(spec, getValue()));
  const R = radius;
  const caseGeo = useDisposable(() => {
    const pts = [
      new THREE.Vector2(0.001, -0.2 * R),
      new THREE.Vector2(R * 0.7, -0.2 * R),
      new THREE.Vector2(R * 0.98, -0.16 * R),
      new THREE.Vector2(R * 1.08, -0.06 * R),
      new THREE.Vector2(R * 1.1, 0.02 * R),
      new THREE.Vector2(R * 1.06, 0.05 * R),
      new THREE.Vector2(R * 1.0, 0.01 * R),
    ];
    return new THREE.LatheGeometry(pts, 64).rotateX(Math.PI / 2);
  }, [R]);
  const needleGeo = useDisposable(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.022 * R, -0.2 * R);
    s.lineTo(0.022 * R, -0.2 * R);
    s.lineTo(0.008 * R, 0.86 * R);
    s.lineTo(0, 0.9 * R);
    s.lineTo(-0.008 * R, 0.86 * R);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.012 * R, bevelEnabled: false });
  }, [R]);
  useFrame((_, delta) => {
    const target = gaugeAngle(spec, getValue());
    angle.current += (target - angle.current) * Math.min(1, delta * 14);
    if (needle.current) needle.current.rotation.z = -angle.current;
  });
  return (
    <group>
      <mesh geometry={caseGeo} castShadow receiveShadow>
        {caseColor ? (
          <meshPhysicalMaterial color={caseColor} roughness={0.35} metalness={0.2} clearcoat={0.8} clearcoatRoughness={0.15} side={THREE.DoubleSide} />
        ) : (
          <SteelMaterial roughness={0.16} />
        )}
      </mesh>
      <mesh position={[0, 0, 0.012 * R]}>
        <torusGeometry args={[R * 1.04, R * 0.055, 16, 72]} />
        <SteelMaterial roughness={0.1} />
      </mesh>
      <mesh position={[0, 0, 0.004 * R]} receiveShadow>
        <circleGeometry args={[R, 64]} />
        <meshStandardMaterial map={tex} roughness={0.55} />
      </mesh>
      <group ref={needle} position={[0, 0, 0.03 * R]}>
        <mesh geometry={needleGeo}>
          <meshStandardMaterial color={needleColor} roughness={0.4} metalness={0.3} />
        </mesh>
      </group>
      <mesh position={[0, 0, 0.05 * R]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.06 * R, 0.07 * R, 0.04 * R, 20]} />
        <SteelMaterial roughness={0.12} />
      </mesh>
      {/* Domed cover glass */}
      <group position={[0, 0, 0.02 * R]} scale={[1, 1, 0.14]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} renderOrder={GLASS_RENDER_ORDER}>
          <sphereGeometry args={[R * 1.01, 48, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <Glass opacity={0.05} edge={0.35} />
        </mesh>
      </group>
    </group>
  );
};
