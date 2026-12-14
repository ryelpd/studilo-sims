import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox, Text } from '@react-three/drei';
import * as THREE from 'three';
import { useMekano } from '../../../store/MekanoContext';
import { getBrushedMetalMaps } from '../pbr/textures';

/* ============================================================================
 * Modul 3 Katrol — realistic lab pulley rig.
 * Rig frame: y = 0 is the turntable deck, x to the right, all sheaves and rope
 * strands lie in the plane z = 0 so every strand is vertical and tangent to its
 * sheave. Load rise = effort travel / KM exactly (rope length is conserved).
 *   katrol_tetap   KM = 1  single fixed sheave, effort pulls down
 *   katrol_bebas   KM = 2  movable sheave, dead end on the beam, effort pulls up
 *   katrol_majemuk KM = 3  twin fixed block + movable block, dead end on the
 *                          movable block's becket, effort pulls down
 * Effort side: a tubular spring balance (reads w/KM) tied to a hand winch.
 * ========================================================================== */

type V3 = [number, number, number];

const ROPE_R = 0.018;
const ROPE_PITCH = 0.1;
const CORD_R = 0.012;
const CORD_PITCH = 0.066;
const BAR = 0.009; // tube radius of rings / hooks that ropes and hangers engage

const LOAD_N = 6; // 100 g hanger + 5 x 100 g slotted masses (g = 10 m/s^2)

/* ---------------------------------------------------------------- frame -- */
const S = 0.14; // aluminium profile size
const UX = 1.5; // upright x
const RAIL_Y = 0.1; // foot rail centre height (rests on levelling feet)
const RAIL_HALF = 0.55;
const BB = 3.36; // crossbeam underside
const BEAM_Y = BB + S / 2;

/* ---------------------------------------------------------------- winch -- */
const DRUM_CY = 0.2; // drum axis above the winch base
const DRUM_R = 0.042; // centre radius of the cord wound on the drum

/* ---------------------------------------------------------- pulley block -- */
const CHEEK_T = 0.012;
const CZ = 0.064; // cheek plate centre (|z|)
const STRAP_EXT = 0.09; // bridge centre beyond the sheave radius
const becketTop = (R: number) => R + STRAP_EXT + 0.02 + 0.016 + 0.056; // centreline of becket ring top bar
const hookBottom = (R: number) => R + STRAP_EXT + 0.02 + 0.03 + HOOK_DROP; // centreline of hook bowl bottom

/* ---------------------------------------------------------- spring balance -- */
const DYN_RIM = 0.45; // ring top -> lower edge of outer tube (reading line)
const DYN_B0 = 0.03; // inner tube showing at 0 N
const DYN_K = 0.024; // extension per newton
const DYN_INNER_L = 0.32;
const HOOK_S = 0.032;
const HOOK_RB = 0.028;
const HOOK_DROP = HOOK_S + HOOK_RB;
const HOOK_TIP = 0.95;
const dynLen = (F: number) => DYN_RIM + DYN_B0 + DYN_K * F + 0.012 + HOOK_DROP;

/* ------------------------------------------------------------- rope eye -- */
const TH_R = 0.028;
const TH_T = 0.0065;
const TH_C = TH_R - TH_T;
const EYE_DELTA = 0.45;
const loopR = (rho: number) => TH_R + TH_T + rho * 0.85;
const eyeLen = (rho: number) => TH_C + loopR(rho) + 0.047;
const EYE_R = eyeLen(ROPE_R);
const EYE_C = eyeLen(CORD_R);

/* ============================================================================
 * Materials & textures (module-level, shared)
 * ========================================================================== */

type MatKey =
  | 'alu'
  | 'turned'
  | 'zinc'
  | 'bright'
  | 'oxide'
  | 'rubber'
  | 'blue'
  | 'graphite'
  | 'yellow'
  | 'brass'
  | 'plastic'
  | 'anodRed'
  | 'ferrule';
let MATS: Record<MatKey, THREE.MeshPhysicalMaterial> | null = null;

function mats() {
  if (MATS) return MATS;
  const brushed = getBrushedMetalMaps([1, 1]);
  const turned = getBrushedMetalMaps([2, 1]);
  const P = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o);
  MATS = {
    // satin anodised aluminium extrusion
    alu: P({ color: '#c6cbd2', metalness: 0.85, roughness: 0.34, clearcoat: 0.12, clearcoatRoughness: 0.3, envMapIntensity: 1.5 }),
    // lathe-turned aluminium sheaves (circumferential turning marks)
    turned: P({
      color: '#dde1e6',
      metalness: 0.9,
      roughness: 0.26,
      normalMap: turned.normalMap,
      normalScale: new THREE.Vector2(0.1, 0.1),
      clearcoat: 0.25,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.8,
    }),
    zinc: P({ color: '#c9ced5', metalness: 0.88, roughness: 0.3, clearcoat: 0.15, clearcoatRoughness: 0.3, envMapIntensity: 1.6 }),
    bright: P({ color: '#e6e9ee', metalness: 0.95, roughness: 0.16, envMapIntensity: 1.8 }),
    oxide: P({ color: '#2b2f35', metalness: 0.7, roughness: 0.4, clearcoat: 0.3, clearcoatRoughness: 0.35 }),
    rubber: P({ color: '#141619', metalness: 0, roughness: 0.75 }),
    blue: P({ color: '#1f4f8f', metalness: 0.12, roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
    graphite: P({ color: '#3a4048', metalness: 0.2, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
    yellow: P({ color: '#e0a800', metalness: 0.1, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.25 }),
    brass: P({
      color: '#c9a24a',
      metalness: 0.92,
      roughness: 0.3,
      normalMap: brushed.normalMap,
      normalScale: new THREE.Vector2(0.08, 0.08),
      clearcoat: 0.2,
      clearcoatRoughness: 0.2,
      envMapIntensity: 1.6,
    }),
    plastic: P({ color: '#1a1c1f', metalness: 0, roughness: 0.55, clearcoat: 0.2, clearcoatRoughness: 0.5 }),
    anodRed: P({ color: '#b3261e', metalness: 0.55, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
    ferrule: P({ color: '#b9bec5', metalness: 0.85, roughness: 0.4, envMapIntensity: 1.4 }),
  };
  return MATS;
}

/** Height field -> tangent-space normal map (same convention as pbr/textures). */
function heightToNormalCanvas(height: Float32Array, size: number, strength: number) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const h = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = h(x + 1, y - 1) + 2 * h(x + 1, y) + h(x + 1, y + 1) - (h(x - 1, y - 1) + 2 * h(x - 1, y) + h(x - 1, y + 1));
      const dy = h(x - 1, y + 1) + 2 * h(x, y + 1) + h(x + 1, y + 1) - (h(x - 1, y - 1) + 2 * h(x, y - 1) + h(x + 1, y - 1));
      const nx = -dx * strength;
      const ny = dy * strength;
      const len = Math.hypot(nx, ny, 1);
      const i = (y * size + x) * 4;
      img.data[i] = ((nx / len) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((ny / len) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/**
 * Diamond-braided polyester rope: 2 x 4 carriers interlaced 1-over-1, each carrier
 * made of several yarns, one orange tracer carrier. One tile = full circumference (u)
 * x one braid pitch (v); seamless in both directions.
 */
let BRAID: { map: THREE.CanvasTexture; normal: THREE.CanvasTexture } | null = null;
function braidMaps() {
  if (BRAID) return BRAID;
  const size = 256;
  const N = 4;
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const height = new Float32Array(size * size);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const base = [238, 232, 216];
  const tracer = [214, 92, 30];
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const u = (px + 0.5) / size;
      const v = (py + 0.5) / size;
      const a = (u - v) * N;
      const b = (u + v) * N;
      const ca = Math.floor(a);
      const cb = Math.floor(b);
      const fa = a - ca;
      const fb = b - cb;
      const topA = ((ca + cb) & 1) === 0;
      const across = topA ? fa : fb;
      const along = topA ? fb : fa;
      const bulge = Math.pow(Math.sin(Math.PI * across), 0.55);
      const dive = 0.5 + 0.5 * Math.sin(Math.PI * along);
      const yarn = 0.84 + 0.16 * Math.abs(Math.sin(Math.PI * across * 3));
      const hgt = bulge * dive * yarn;
      height[py * size + px] = hgt;
      const isTracer = topA && ((ca % N) + N) % N === 0;
      const col = isTracer ? tracer : base;
      const shade = 0.42 + 0.58 * hgt + (rand() - 0.5) * 0.07;
      const i = (py * size + px) * 4;
      img.data[i] = Math.min(255, col[0] * shade);
      img.data[i + 1] = Math.min(255, col[1] * shade);
      img.data[i + 2] = Math.min(255, col[2] * shade);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const normal = new THREE.CanvasTexture(heightToNormalCanvas(height, size, 2.4));
  normal.colorSpace = THREE.NoColorSpace;
  for (const t of [map, normal]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
  }
  BRAID = { map, normal };
  return BRAID;
}

/** Per-piece rope material: own texture transforms so the braid follows the rope as it runs. */
class RopeMat {
  readonly material: THREE.MeshPhysicalMaterial;
  private readonly maps: THREE.Texture[];
  private readonly pitch: number;
  constructor(pitch: number) {
    this.pitch = pitch;
    const src = braidMaps();
    const map = src.map.clone();
    const normal = src.normal.clone();
    this.maps = [map, normal];
    this.material = new THREE.MeshPhysicalMaterial({
      map,
      normalMap: normal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.8,
      metalness: 0,
      sheen: 0.7,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color('#fff6e6'),
      envMapIntensity: 0.9,
    });
  }
  /** Map rope material coordinate u0 (at uv.y = 0) .. u1 (at uv.y = 1) onto the piece. */
  span(u0: number, u1: number) {
    for (const t of this.maps) {
      t.offset.y = u0 / this.pitch;
      t.repeat.y = (u1 - u0) / this.pitch;
    }
  }
  dispose() {
    this.maps.forEach((t) => t.dispose());
    this.material.dispose();
  }
}

/** Swap torus/tube uvs so v runs along the rope and u around it (like a cylinder). */
function swapUV(g: THREE.BufferGeometry) {
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    uv.setXY(i, uv.getY(i), u);
  }
  uv.needsUpdate = true;
  return g;
}

let SCALE_TEX: THREE.CanvasTexture | null = null;
/** Printed scale on the spring balance's inner tube: value v sits DYN_B0 + DYN_K*v above its bottom. */
function springScaleTexture() {
  if (SCALE_TEX) return SCALE_TEX;
  const W = 512;
  const H = 1024;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f6f5ef';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#1b1f24';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = 'bold 44px system-ui, sans-serif';
  for (let i = 0; i <= 20; i++) {
    const v = i * 0.5;
    const f = (DYN_B0 + DYN_K * v) / DYN_INNER_L;
    const y = (1 - f) * H;
    const major = i % 2 === 0;
    ctx.fillRect(major ? 150 : 185, y - (major ? 3 : 2), major ? 105 : 70, major ? 6 : 4);
    if (major) ctx.fillText(`${v}`, 268, y);
  }
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillStyle = '#b3261e';
  ctx.fillText('N', 268, (1 - (DYN_B0 + DYN_K * 10.8) / DYN_INNER_L) * H);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  SCALE_TEX = t;
  return t;
}

/* ============================================================================
 * Geometry helpers
 * ========================================================================== */

function useGeo<T extends THREE.BufferGeometry>(factory: () => T, deps: React.DependencyList): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const g = useMemo(factory, deps);
  useEffect(() => () => g.dispose(), [g]);
  return g;
}

type LP = [number, number, boolean?];
/** Lathe profile (r, axial) traversed with the outside on the right; sharp points are duplicated for hard edges. */
function latheY(pts: LP[], segs = 48) {
  const out: THREE.Vector2[] = [];
  pts.forEach(([r, y, sharp], i) => {
    out.push(new THREE.Vector2(r, y));
    if (sharp && i > 0 && i < pts.length - 1) out.push(new THREE.Vector2(r, y));
  });
  return new THREE.LatheGeometry(out, segs);
}
function latheZ(pts: LP[], segs = 48) {
  const g = latheY(pts, segs);
  g.rotateX(Math.PI / 2);
  return g;
}
const ringProfile = (r0: number, r1: number, h: number): LP[] => [
  [r0, -h],
  [r1, -h, true],
  [r1, h, true],
  [r0, h, true],
  [r0, -h],
];

/** Sheave rim with flanges and a round-bottom groove whose centre sits at the rope pitch radius R. */
function sheaveRimGeo(R: number) {
  const W = 0.1;
  const g = ROPE_R * 1.12;
  const Rf = R + 0.04;
  const Rin = R - g - 0.025;
  const pts: LP[] = [
    [Rin, -W / 2],
    [Rf - 0.006, -W / 2, true],
    [Rf, -W / 2 + 0.006, true],
    [Rf, -(g + 0.02), true],
  ];
  for (let i = 0; i <= 14; i++) {
    const a = -Math.PI / 2 + (i / 14) * Math.PI;
    pts.push([R - g * Math.cos(a), g * Math.sin(a), i === 0 || i === 14]);
  }
  pts.push([Rf, g + 0.02, true], [Rf, W / 2 - 0.006, true], [Rf - 0.006, W / 2, true], [Rin, W / 2, true], [Rin, -W / 2]);
  return latheZ(pts, 72);
}

/** Web disc with lightening holes (spins visibly). */
function sheaveWebGeo(R: number) {
  const Rin = R - ROPE_R * 1.12 - 0.025 + 0.004;
  const rh = 0.045;
  const s = new THREE.Shape();
  s.absarc(0, 0, Rin, 0, Math.PI * 2, false);
  const hub = new THREE.Path();
  hub.absarc(0, 0, rh, 0, Math.PI * 2, true);
  s.holes.push(hub);
  const n = R > 0.2 ? 6 : 5;
  const rm = (Rin + rh) / 2;
  const hr = Math.min((Rin - rh) * 0.3, Math.sin(Math.PI / n) * rm * 0.62);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const p = new THREE.Path();
    p.absarc(Math.cos(a) * rm, Math.sin(a) * rm, hr, 0, Math.PI * 2, true);
    s.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1, curveSegments: 40 });
  g.translate(0, 0, -0.01);
  return g;
}

/** Rounded strap (obround) between yBot and yTop, extruded to cheek thickness, centred on z = 0. */
function strapGeo(w: number, yTop: number, yBot: number) {
  const s = new THREE.Shape();
  s.moveTo(w / 2, yBot);
  s.lineTo(w / 2, yTop);
  s.absarc(0, yTop, w / 2, 0, Math.PI, false);
  s.lineTo(-w / 2, yBot);
  s.absarc(0, yBot, w / 2, Math.PI, Math.PI * 2, false);
  const d = CHEEK_T - 0.004;
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 20 });
  g.translate(0, 0, -d / 2);
  return g;
}

/** Slotted mass disc (U-slot along +x to the centre), lying flat, bottom at y = 0. */
function slottedDiscGeo(R: number) {
  const w = 0.03; // slot width (rod is 0.022)
  const a = Math.asin(w / 2 / R);
  // explicit outline (no coincident points): outer rim CCW, then back along the slot
  const pts: THREE.Vector2[] = [];
  const n = 72;
  for (let i = 0; i <= n; i++) {
    const t = a + (i / n) * (Math.PI * 2 - 2 * a);
    pts.push(new THREE.Vector2(R * Math.cos(t), R * Math.sin(t)));
  }
  // U-slot ending in a semicircle around the hanger rod
  const m = 16;
  for (let i = 0; i <= m; i++) {
    const t = -Math.PI / 2 - (i / m) * Math.PI;
    pts.push(new THREE.Vector2((w / 2) * Math.cos(t), (w / 2) * Math.sin(t)));
  }
  const s = new THREE.Shape(pts);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.0025, bevelSegments: 2, curveSegments: 56 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0.003, 0);
  return g;
}

/** 40-series style T-slot aluminium profile (S x S) with chamfered corners. */
function tSlotShape(size: number) {
  const h = size / 2;
  const c = size * 0.05;
  const w0 = size * 0.21;
  const lip = size * 0.08;
  const w1 = size * 0.52;
  const dm = size * 0.16;
  const d1 = size * 0.3;
  const side: [number, number][] = [
    [h - c, h],
    [w0 / 2, h],
    [w0 / 2, h - lip],
    [w1 / 2, h - lip],
    [w1 / 2, h - dm],
    [w0 * 0.55, h - d1],
    [-w0 * 0.55, h - d1],
    [-w1 / 2, h - dm],
    [-w1 / 2, h - lip],
    [-w0 / 2, h - lip],
    [-w0 / 2, h],
    [-h + c, h],
  ];
  const s = new THREE.Shape();
  let first = true;
  for (let k = 0; k < 4; k++) {
    for (const [x0, y0] of side) {
      let x = x0;
      let y = y0;
      for (let r = 0; r < k; r++) {
        const tmp = x;
        x = -y;
        y = tmp;
      }
      if (first) {
        s.moveTo(x, y);
        first = false;
      } else s.lineTo(x, y);
    }
  }
  s.closePath();
  return s;
}

function plateGeo(pts: [number, number][], depth: number) {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.002, bevelSegments: 1 });
}

class HookCurve extends THREE.Curve<THREE.Vector3> {
  private neck = new THREE.CubicBezierCurve3(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -HOOK_S / 3, 0),
    new THREE.Vector3(-HOOK_RB, (-2 * HOOK_S) / 3, 0),
    new THREE.Vector3(-HOOK_RB, -HOOK_S, 0),
  );
  constructor() {
    super();
  }
  getPoint(u: number, target = new THREE.Vector3()) {
    const neckLen = 0.048;
    const arcLen = HOOK_RB * (Math.PI + HOOK_TIP);
    const frac = neckLen / (neckLen + arcLen);
    if (u < frac) return target.copy(this.neck.getPoint(u / frac));
    const phi = Math.PI + ((u - frac) / (1 - frac)) * (Math.PI + HOOK_TIP);
    return target.set(HOOK_RB * Math.cos(phi), -HOOK_S + HOOK_RB * Math.sin(phi), 0);
  }
}

/* ============================================================================
 * Small hardware
 * ========================================================================== */

/** Forged hook in the XY plane; origin at the top of the neck, bowl bottom centreline at (0, -HOOK_DROP). */
const Hook: React.FC<{ material: THREE.Material }> = ({ material }) => {
  const curve = useMemo(() => new HookCurve(), []);
  const tube = useGeo(() => new THREE.TubeGeometry(curve, 56, 0.0095, 10, false), [curve]);
  const tip = useMemo(() => curve.getPoint(1), [curve]);
  return (
    <group>
      <mesh geometry={tube} material={material} castShadow />
      <mesh position={tip} material={material}>
        <sphereGeometry args={[0.0095, 12, 8]} />
      </mesh>
    </group>
  );
};

/** Hex bolt head / nut with its axis along local y. */
const Hex: React.FC<{ position?: V3; rotation?: V3; r: number; h: number; material?: THREE.Material }> = ({
  position,
  rotation,
  r,
  h,
  material,
}) => (
  <mesh position={position} rotation={rotation} material={material ?? mats().zinc} castShadow>
    <cylinderGeometry args={[r, r, h, 6]} />
  </mesh>
);

/** Button-head socket screw, head axis along local +y. */
const ButtonScrew: React.FC<{ position: V3; rotation?: V3 }> = ({ position, rotation }) => {
  const m = mats();
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0.003, 0]} scale={[1, 0.45, 1]} material={m.oxide}>
        <sphereGeometry args={[0.014, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <mesh position={[0, 0.0034, 0]} material={m.oxide}>
        <cylinderGeometry args={[0.014, 0.014, 0.0068, 16]} />
      </mesh>
      <mesh position={[0, 0.0098, 0]} material={m.rubber}>
        <cylinderGeometry args={[0.0055, 0.0055, 0.001, 6]} />
      </mesh>
    </group>
  );
};

/**
 * Spliced rope eye around a galvanised thimble with an aluminium ferrule.
 * Origin = inner contact point of the thimble. dir 1: rope leaves upward, -1: downward.
 * The rope end (ferrule face) is at eyeLen(rho) along dir.
 */
const RopeEye: React.FC<{ position: V3; dir: 1 | -1; plane: 'xy' | 'yz'; rho?: number }> = ({ position, dir, plane, rho = ROPE_R }) => {
  const m = mats();
  const LR = loopR(rho);
  const thimble = useGeo(() => new THREE.TorusGeometry(TH_R, TH_T, 10, 28), []);
  const loop = useGeo(() => swapUV(new THREE.TorusGeometry(LR, rho * 0.9, 8, 28, Math.PI * 2 - 2 * EYE_DELTA)), [LR, rho]);
  const ropeMat = useMemo(() => {
    const r = new RopeMat(rho >= ROPE_R ? ROPE_PITCH : CORD_PITCH);
    r.span(0, LR * (Math.PI * 2 - 2 * EYE_DELTA));
    return r;
  }, [LR, rho]);
  useEffect(() => () => ropeMat.dispose(), [ropeMat]);
  return (
    <group position={position} rotation={[0, plane === 'yz' ? Math.PI / 2 : 0, dir === -1 ? Math.PI : 0]}>
      <mesh geometry={thimble} position={[0, TH_C, 0]} material={m.zinc} castShadow />
      <mesh geometry={loop} position={[0, TH_C, 0]} rotation={[0, 0, Math.PI / 2 + EYE_DELTA]} material={ropeMat.material} castShadow />
      <RoundedBox
        args={[rho * 4.6, 0.05, rho * 2.8]}
        radius={rho * 0.9}
        smoothness={3}
        position={[0, TH_C + LR + 0.022, 0]}
        material={m.ferrule}
        castShadow
      />
    </group>
  );
};

/* ============================================================================
 * Sheave & pulley blocks
 * ========================================================================== */

/** Turned aluminium sheave on a sealed ball bearing; spins about z via wheelRef. */
const Sheave: React.FC<{ R: number; wheelRef: React.RefObject<THREE.Group | null> }> = ({ R, wheelRef }) => {
  const m = mats();
  const rim = useGeo(() => sheaveRimGeo(R), [R]);
  const web = useGeo(() => sheaveWebGeo(R), [R]);
  const hub = useGeo(
    () =>
      latheZ(
        [
          [0.016, -0.045],
          [0.046, -0.045, true],
          [0.05, -0.04, true],
          [0.05, 0.04, true],
          [0.046, 0.045, true],
          [0.016, 0.045, true],
          [0.016, -0.045],
        ],
        40,
      ),
    [],
  );
  const race = useGeo(() => latheZ(ringProfile(0.034, 0.04, 0.003), 40), []);
  const seal = useGeo(() => latheZ(ringProfile(0.018, 0.034, 0.002), 40), []);
  return (
    <group ref={wheelRef}>
      <mesh geometry={rim} material={m.turned} castShadow receiveShadow />
      <mesh geometry={web} material={m.turned} castShadow receiveShadow />
      <mesh geometry={hub} material={m.turned} castShadow />
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh geometry={race} material={m.bright} position={[0, 0, s * 0.0485]} />
          <mesh geometry={seal} material={m.rubber} position={[0, 0, s * 0.0475]} />
        </group>
      ))}
    </group>
  );
};

/** Axle bolt through both cheeks: hex head + washer in front, nyloc nut behind, spacer washers inside. */
const AxleBolt: React.FC<{ position?: V3 }> = ({ position = [0, 0, 0] }) => {
  const m = mats();
  const outer = CZ + CHEEK_T / 2;
  return (
    <group position={position}>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={m.zinc}>
        <cylinderGeometry args={[0.015, 0.015, 2 * outer + 0.034, 16]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, 0, s * 0.0538]} rotation={[Math.PI / 2, 0, 0]} material={m.zinc}>
          <cylinderGeometry args={[0.024, 0.024, 0.0084, 24]} />
        </mesh>
      ))}
      <mesh position={[0, 0, outer + 0.0016]} rotation={[Math.PI / 2, 0, 0]} material={m.zinc}>
        <cylinderGeometry args={[0.03, 0.03, 0.003, 24]} />
      </mesh>
      <Hex position={[0, 0, outer + 0.0102]} rotation={[Math.PI / 2, 0, 0]} r={0.026} h={0.014} />
      <mesh position={[0, 0, -outer - 0.0016]} rotation={[Math.PI / 2, 0, 0]} material={m.zinc}>
        <cylinderGeometry args={[0.03, 0.03, 0.003, 24]} />
      </mesh>
      <Hex position={[0, 0, -outer - 0.0112]} rotation={[Math.PI / 2, 0, 0]} r={0.026} h={0.016} />
    </group>
  );
};

/** Spacer bridge between the two cheeks with through-bolt heads. */
const Bridge: React.FC<{ y: number; w: number; x?: number }> = ({ y, w, x = 0 }) => {
  const m = mats();
  return (
    <group position={[x, y, 0]}>
      <RoundedBox args={[w - 0.012, 0.04, 2 * (CZ - CHEEK_T / 2) - 0.002]} radius={0.006} smoothness={3} material={m.zinc} castShadow />
      {[-1, 1].map((s) => (
        <Hex key={s} position={[0, 0, s * (CZ + CHEEK_T / 2 + 0.004)]} rotation={[Math.PI / 2, 0, 0]} r={0.016} h={0.008} />
      ))}
    </group>
  );
};

/** Threaded hanger rod + lock nuts + T-slot clamp plate under the crossbeam. Origin at the rod foot. */
const BeamMount: React.FC<{ len: number }> = ({ len }) => {
  const m = mats();
  return (
    <group>
      <Hex position={[0, 0.008, 0]} r={0.022} h={0.016} />
      <mesh position={[0, len / 2, 0]} material={m.zinc} castShadow>
        <cylinderGeometry args={[0.012, 0.012, len, 14]} />
      </mesh>
      <Hex position={[0, len - 0.008, 0]} r={0.022} h={0.016} />
      <RoundedBox args={[0.17, 0.014, 0.12]} radius={0.004} smoothness={2} position={[0, len + 0.007, 0]} material={m.zinc} castShadow receiveShadow />
      {[-0.06, 0.06].map((x) => (
        <ButtonScrew key={x} position={[x, len, 0]} rotation={[Math.PI, 0, 0]} />
      ))}
    </group>
  );
};

/** Single-sheave block. top: mounting rod to the beam or a becket ring; bottom: swivel hook. */
const PulleyBlock: React.FC<{
  R: number;
  wheelRef: React.RefObject<THREE.Group | null>;
  top?: 'mount' | 'becket';
  bottom?: boolean;
  mountLen?: number;
  children?: React.ReactNode;
}> = ({ R, wheelRef, top, bottom, mountLen = 0.1, children }) => {
  const m = mats();
  const w = R > 0.2 ? 0.11 : 0.09;
  const yTop = top ? R + STRAP_EXT : 0;
  const yBot = bottom ? -(R + STRAP_EXT) : 0;
  const strap = useGeo(() => strapGeo(w, yTop, yBot), [w, yTop, yBot]);
  return (
    <group>
      <Sheave R={R} wheelRef={wheelRef} />
      <AxleBolt />
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={strap} position={[0, 0, s * CZ]} material={m.blue} castShadow receiveShadow />
      ))}
      {top && <Bridge y={yTop} w={w} />}
      {bottom && <Bridge y={yBot} w={w} />}
      {top === 'mount' && (
        <group position={[0, yTop + 0.02, 0]}>
          <BeamMount len={mountLen} />
        </group>
      )}
      {top === 'becket' && (
        <group position={[0, yTop + 0.02, 0]}>
          <mesh position={[0, 0.008, 0]} material={m.zinc}>
            <cylinderGeometry args={[0.01, 0.012, 0.016, 12]} />
          </mesh>
          <mesh position={[0, 0.016 + 0.028, 0]} material={m.zinc} castShadow>
            <torusGeometry args={[0.028, BAR, 12, 32]} />
          </mesh>
        </group>
      )}
      {bottom && (
        <group position={[0, yBot - 0.02, 0]}>
          <Hex position={[0, -0.015, 0]} r={0.022} h={0.03} />
          <group position={[0, -0.03, 0]}>
            <Hook material={m.yellow} />
          </group>
        </group>
      )}
      {children}
    </group>
  );
};

/** Twin-sheave fixed block: two sheaves side by side (centres at +/-half) under one yoke. */
const TwinBlock: React.FC<{
  R: number;
  half: number;
  wheelA: React.RefObject<THREE.Group | null>;
  wheelB: React.RefObject<THREE.Group | null>;
  mountLen: number;
  arcA: THREE.Object3D;
  arcB: THREE.Object3D;
}> = ({ R, half, wheelA, wheelB, mountLen, arcA, arcB }) => {
  const m = mats();
  const w = 0.09;
  const yokeY = R + 0.1;
  const strap = useGeo(() => strapGeo(w, yokeY - 0.03, 0), [yokeY]);
  return (
    <group>
      {(
        [
          [half, wheelA, arcA],
          [-half, wheelB, arcB],
        ] as const
      ).map(([x, ref, arc]) => (
        <group key={x} position={[x, 0, 0]}>
          <Sheave R={R} wheelRef={ref} />
          <AxleBolt />
          {[-1, 1].map((s) => (
            <mesh key={s} geometry={strap} position={[0, 0, s * CZ]} material={m.blue} castShadow receiveShadow />
          ))}
          <primitive object={arc} />
        </group>
      ))}
      <RoundedBox
        args={[2 * half + w + 0.03, 0.05, 2 * (CZ + CHEEK_T / 2) + 0.012]}
        radius={0.008}
        smoothness={3}
        position={[0, yokeY, 0]}
        material={m.blue}
        castShadow
        receiveShadow
      />
      {[-half, half].map((x) =>
        [-1, 1].map((s) => (
          <ButtonScrew key={`${x}${s}`} position={[x, yokeY - 0.008, s * (CZ + CHEEK_T / 2 + 0.006)]} rotation={[(s * Math.PI) / 2, 0, 0]} />
        )),
      )}
      <group position={[0, yokeY + 0.025, 0]}>
        <BeamMount len={mountLen} />
      </group>
    </group>
  );
};
const TWIN_TOP = (R: number) => R + 0.1 + 0.025;

/* ============================================================================
 * Load, spring balance, winch, anchor
 * ========================================================================== */

/** Slotted-mass hanger: 100 g hanger + 5 x 100 g brass slotted masses. Origin = top ring bar centreline. */
const SlottedMassHanger: React.FC = () => {
  const m = mats();
  const disc = useGeo(() => slottedDiscGeo(0.15), []);
  const base = useGeo(
    () =>
      latheY(
        [
          [0, -0.013],
          [0.145, -0.013, true],
          [0.15, -0.008, true],
          [0.15, 0.008, true],
          [0.145, 0.013, true],
          [0, 0.013],
        ],
        56,
      ),
    [],
  );
  const stackBottom = -0.41;
  return (
    <group>
      <mesh position={[0, -0.026, 0]} rotation={[0, Math.PI / 2, 0]} material={m.zinc} castShadow>
        <torusGeometry args={[0.026, BAR, 12, 32]} />
      </mesh>
      <Hex position={[0, -0.066, 0]} r={0.017} h={0.014} />
      <mesh position={[0, (stackBottom - 0.06) / 2, 0]} material={m.zinc} castShadow>
        <cylinderGeometry args={[0.011, 0.011, -0.06 - stackBottom, 14]} />
      </mesh>
      <mesh geometry={base} position={[0, stackBottom - 0.013, 0]} material={m.zinc} castShadow receiveShadow />
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh
          key={i}
          geometry={disc}
          position={[0, stackBottom + i * 0.046 + 0.0005, 0]}
          rotation={[0, Math.PI / 2 + (i % 2) * Math.PI + (i === 2 ? 0.5 : 0), 0]}
          material={m.brass}
          castShadow
          receiveShadow
        />
      ))}
      <Text
        position={[0, stackBottom + 5 * 0.046 + 0.0045, 0.088]}
        depthOffset={-2}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.028}
        letterSpacing={0.06}
        color="#5a4212"
        anchorX="center"
        anchorY="middle"
      >
        100 g
      </Text>
    </group>
  );
};

/** Tubular spring balance (0..10 N). Origin = top ring bar centreline; hook bowl bottom at -dynLen(force). */
const SpringBalance: React.FC<{ force: number }> = ({ force }) => {
  const m = mats();
  const ext = DYN_B0 + DYN_K * force;
  const innerMat = useMemo(
    () => new THREE.MeshPhysicalMaterial({ map: springScaleTexture(), roughness: 0.35, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.15 }),
    [],
  );
  useEffect(() => () => innerMat.dispose(), [innerMat]);
  const inner = useGeo(() => new THREE.CylinderGeometry(0.024, 0.024, DYN_INNER_L, 40, 1, false, -Math.PI, Math.PI * 2), []);
  const collar = useGeo(() => latheY(ringProfile(0.0245, 0.034, 0.007), 40), []);
  const innerBottom = -DYN_RIM - ext;
  return (
    <group>
      <mesh position={[0, -0.026, 0]} material={m.zinc} castShadow>
        <torusGeometry args={[0.026, BAR, 12, 32]} />
      </mesh>
      <mesh position={[0, -0.068, 0]} material={m.zinc}>
        <cylinderGeometry args={[0.007, 0.007, 0.032, 12]} />
      </mesh>
      {/* zero-adjust cap */}
      <mesh position={[0, -0.095, 0]} material={m.alu} castShadow>
        <cylinderGeometry args={[0.034, 0.034, 0.03, 40]} />
      </mesh>
      <mesh position={[0, -0.0795, 0]} material={m.oxide}>
        <cylinderGeometry args={[0.012, 0.012, 0.002, 16]} />
      </mesh>
      {/* anodised outer tube */}
      <mesh position={[0, -(0.11 + DYN_RIM) / 2, 0]} material={m.anodRed} castShadow>
        <cylinderGeometry args={[0.03, 0.03, DYN_RIM - 0.11, 40, 1, true]} />
      </mesh>
      <Text position={[0, -0.29, 0.0318]} depthOffset={-2} rotation={[0, 0, Math.PI / 2]} fontSize={0.022} letterSpacing={0.1} color="#f4f4f4" anchorX="center" anchorY="middle">
        10 N
      </Text>
      <mesh geometry={collar} position={[0, -DYN_RIM + 0.007, 0]} material={m.bright} castShadow />
      {/* printed inner scale tube slides out by the measured force */}
      <mesh geometry={inner} position={[0, innerBottom + DYN_INNER_L / 2, 0]} material={innerMat} castShadow />
      <mesh position={[0, innerBottom - 0.006, 0]} material={m.zinc}>
        <cylinderGeometry args={[0.025, 0.025, 0.012, 24]} />
      </mesh>
      <group position={[0, innerBottom - 0.012, 0]}>
        <Hook material={m.zinc} />
      </group>
    </group>
  );
};

/** Hand winch with ratchet. Local: base at y = 0, drum axis along z at y = DRUM_CY; cord leaves at (+DRUM_R, DRUM_CY) going +y. */
const HandWinch: React.FC<{ drumRef: React.RefObject<THREE.Group | null> }> = ({ drumRef }) => {
  const m = mats();
  const frame = useGeo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.12, 0);
    s.lineTo(0.12, 0);
    s.lineTo(0.065, DRUM_CY);
    s.absarc(0, DRUM_CY, 0.065, 0, Math.PI, false);
    s.lineTo(-0.12, 0);
    const hole = new THREE.Path();
    hole.absarc(0, 0.085, 0.03, 0, Math.PI * 2, true);
    s.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1, curveSegments: 24 });
    g.translate(0, 0, -0.005);
    return g;
  }, []);
  const drum = useGeo(
    () =>
      latheZ(
        [
          [0.012, -0.075],
          [0.08, -0.075, true],
          [0.08, -0.063, true],
          [0.03, -0.063, true],
          [0.03, 0.063, true],
          [0.08, 0.063, true],
          [0.08, 0.075, true],
          [0.012, 0.075, true],
          [0.012, -0.075],
        ],
        48,
      ),
    [],
  );
  const coil = useGeo(() => swapUV(new THREE.TorusGeometry(DRUM_R, CORD_R * 0.95, 8, 40)), []);
  const coilMat = useMemo(() => {
    const r = new RopeMat(CORD_PITCH);
    r.span(0, 4 * CORD_PITCH);
    return r;
  }, []);
  useEffect(() => () => coilMat.dispose(), [coilMat]);
  const ratchet = useGeo(() => {
    const s = new THREE.Shape();
    const n = 14;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2;
      const a1 = ((i + 0.8) / n) * Math.PI * 2;
      const pts: [number, number][] = [
        [Math.cos(a0) * 0.045, Math.sin(a0) * 0.045],
        [Math.cos(a1) * 0.058, Math.sin(a1) * 0.058],
        [Math.cos(a1 + 0.02) * 0.045, Math.sin(a1 + 0.02) * 0.045],
      ];
      pts.forEach(([x, y], k) => (i === 0 && k === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
    }
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 1 });
    g.translate(0, 0, -0.004);
    return g;
  }, []);
  return (
    <group>
      <RoundedBox args={[0.34, 0.024, 0.26]} radius={0.006} smoothness={3} position={[0, 0.012, 0]} material={m.graphite} castShadow receiveShadow />
      {[
        [-0.14, -0.1],
        [0.14, -0.1],
        [-0.14, 0.1],
        [0.14, 0.1],
      ].map(([x, z]) => (
        <ButtonScrew key={`${x}${z}`} position={[x, 0.024, z]} />
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={frame} position={[0, 0.024, s * 0.085]} material={m.blue} castShadow receiveShadow />
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, DRUM_CY, s * 0.098]} rotation={[Math.PI / 2, 0, 0]} material={m.zinc}>
          <cylinderGeometry args={[0.024, 0.024, 0.012, 24]} />
        </mesh>
      ))}
      {/* ratchet pawl (static) */}
      <group position={[0, DRUM_CY, -0.106]}>
        <mesh position={[0.088, 0.07, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.zinc}>
          <cylinderGeometry args={[0.008, 0.008, 0.02, 12]} />
        </mesh>
        <RoundedBox args={[0.064, 0.012, 0.008]} radius={0.003} smoothness={2} position={[0.058, 0.058, 0]} rotation={[0, 0, 0.36]} material={m.oxide} />
      </group>
      {/* rotating drum, cord coils, ratchet wheel and crank */}
      <group ref={drumRef} position={[0, DRUM_CY, 0]}>
        <mesh geometry={drum} material={m.zinc} castShadow />
        {[-0.048, -0.024, 0, 0.024, 0.048].map((z) => (
          <mesh key={z} geometry={coil} position={[0, 0, z]} material={coilMat.material} castShadow />
        ))}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.005]} material={m.zinc}>
          <cylinderGeometry args={[0.012, 0.012, 0.25, 14]} />
        </mesh>
        <mesh geometry={ratchet} position={[0, 0, -0.106]} material={m.oxide} castShadow />
        <group position={[0, 0, 0.114]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={m.oxide}>
            <cylinderGeometry args={[0.022, 0.022, 0.016, 20]} />
          </mesh>
          <RoundedBox args={[0.15, 0.028, 0.012]} radius={0.005} smoothness={3} position={[0.06, 0, 0]} material={m.oxide} castShadow />
          <mesh position={[0.125, 0, 0.012]} rotation={[Math.PI / 2, 0, 0]} material={m.zinc}>
            <cylinderGeometry args={[0.008, 0.008, 0.016, 12]} />
          </mesh>
          <mesh position={[0.125, 0, 0.05]} rotation={[Math.PI / 2, 0, 0]} material={m.rubber} castShadow>
            <capsuleGeometry args={[0.015, 0.04, 6, 16]} />
          </mesh>
        </group>
      </group>
    </group>
  );
};

/** Eye bolt under the crossbeam for the rope dead end. Ring bottom-bar centreline at ANCHOR_P (world y). */
const ANCHOR_P = BB - 0.015 - 0.02 - 0.056;
const BeamAnchor: React.FC<{ x: number }> = ({ x }) => {
  const m = mats();
  return (
    <group position={[x, BB, 0]}>
      <RoundedBox args={[0.12, 0.014, 0.1]} radius={0.004} smoothness={2} position={[0, -0.008, 0]} material={m.zinc} castShadow />
      <mesh position={[0, -0.025, 0]} material={m.zinc}>
        <cylinderGeometry args={[0.01, 0.012, 0.02, 12]} />
      </mesh>
      <mesh position={[0, -0.035 - 0.028, 0]} material={m.zinc} castShadow>
        <torusGeometry args={[0.028, BAR, 12, 32]} />
      </mesh>
    </group>
  );
};

/* ============================================================================
 * Aluminium gantry
 * ========================================================================== */

const Member: React.FC<{ a: V3; b: V3 }> = ({ a, b }) => {
  const { len, quat } = useMemo(() => {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const l = d.length();
    return { len: l, quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a.join(), b.join()]);
  const geo = useGeo(() => new THREE.ExtrudeGeometry(tSlotShape(S), { depth: len, bevelEnabled: false, curveSegments: 2 }), [len]);
  return <mesh geometry={geo} position={a} quaternion={quat} material={mats().alu} castShadow receiveShadow />;
};

const AluGantry: React.FC = () => {
  const m = mats();
  // corner gusset (front view, origin = outer top corner of the left joint)
  const corner = useGeo(
    () =>
      plateGeo(
        [
          [0, 0],
          [0.46, 0],
          [0.46, -S],
          [S, -(S + 0.32)],
          [0, -(S + 0.32)],
        ],
        0.008,
      ),
    [],
  );
  // foot gusset (in its own plane: x along world z, origin = rail bottom)
  const foot = useGeo(
    () =>
      plateGeo(
        [
          [-0.42, 0],
          [0.42, 0],
          [0.42, S],
          [S / 2, S + 0.3],
          [-S / 2, S + 0.3],
          [-0.42, S],
        ],
        0.008,
      ),
    [],
  );
  const cornerScrews: [number, number][] = [
    [S / 2, -S / 2],
    [S / 2, -S - 0.09],
    [S / 2, -S - 0.22],
    [S + 0.1, -S / 2],
    [S + 0.24, -S / 2],
  ];
  const footScrews: [number, number][] = [
    [-0.3, S / 2],
    [0.3, S / 2],
    [0, S + 0.1],
    [0, S + 0.22],
  ];
  return (
    <group>
      {[-1, 1].map((sx) => (
        <group key={sx}>
          <Member a={[sx * UX, RAIL_Y, -RAIL_HALF]} b={[sx * UX, RAIL_Y, RAIL_HALF]} />
          <Member a={[sx * UX, RAIL_Y + S / 2, 0]} b={[sx * UX, BB, 0]} />
          {/* rail end caps */}
          {[-1, 1].map((sz) => (
            <RoundedBox
              key={sz}
              args={[S - 0.004, S - 0.004, 0.008]}
              radius={0.003}
              smoothness={2}
              position={[sx * UX, RAIL_Y, sz * (RAIL_HALF + 0.004)]}
              material={m.plastic}
            />
          ))}
          {/* levelling feet */}
          {[-0.45, 0.45].map((z) => (
            <group key={z} position={[sx * UX, 0, z]}>
              <mesh position={[0, 0.006, 0]} material={m.rubber} receiveShadow>
                <cylinderGeometry args={[0.055, 0.058, 0.012, 28]} />
              </mesh>
              <mesh position={[0, 0.021, 0]} material={m.zinc}>
                <cylinderGeometry args={[0.012, 0.012, 0.018, 12]} />
              </mesh>
              <Hex position={[0, 0.0235, 0]} r={0.024} h={0.01} />
            </group>
          ))}
          {/* foot gussets on both x-faces of the upright */}
          {[-1, 1].map((face) => {
            const outward = face * sx; // +1 = outer face
            const x = sx * UX + face * (S / 2 + 0.005);
            return (
              <group key={face} position={[x, RAIL_Y - S / 2, 0]} rotation={[0, (face * Math.PI) / 2, 0]}>
                <mesh geometry={foot} material={m.alu} castShadow receiveShadow />
                {footScrews.map(([px, py]) => (
                  <ButtonScrew key={`${px}${py}${outward}`} position={[px, py, 0.009]} rotation={[Math.PI / 2, 0, 0]} />
                ))}
              </group>
            );
          })}
          {/* corner gussets front & back */}
          {[-1, 1].map((sz) => (
            <group key={sz} position={[sx * (UX + S / 2), BB + S, sz * (S / 2 + 0.005)]} scale={[-sx, 1, sz]}>
              <mesh geometry={corner} material={m.alu} castShadow receiveShadow />
              {cornerScrews.map(([px, py]) => (
                <ButtonScrew key={`${px}${py}`} position={[px, py, 0.009]} rotation={[Math.PI / 2, 0, 0]} />
              ))}
            </group>
          ))}
          {/* beam end cap */}
          <RoundedBox args={[0.008, S - 0.004, S - 0.004]} radius={0.003} smoothness={2} position={[sx * (UX + S / 2 + 0.004), BEAM_Y, 0]} material={m.plastic} />
        </group>
      ))}
      <Member a={[-UX - S / 2, BEAM_Y, 0]} b={[UX + S / 2, BEAM_Y, 0]} />
    </group>
  );
};

/* ============================================================================
 * Rope kit and kinematics
 * ========================================================================== */

interface RopePiece {
  mesh: THREE.Mesh;
  mat: RopeMat;
}

function useRopeKit(nStrands: number, arcs: { R: number; half: 'top' | 'bottom' }[]) {
  const kit = useMemo(() => {
    const strandGeo = new THREE.CylinderGeometry(ROPE_R, ROPE_R, 1, 12, 1, true);
    const cordGeo = new THREE.CylinderGeometry(CORD_R, CORD_R, 1, 10, 1, true);
    const geos: THREE.BufferGeometry[] = [strandGeo, cordGeo];
    const make = (geo: THREE.BufferGeometry, pitch: number): RopePiece => {
      const mat = new RopeMat(pitch);
      const mesh = new THREE.Mesh(geo, mat.material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return { mesh, mat };
    };
    const strands = Array.from({ length: nStrands }, () => make(strandGeo, ROPE_PITCH));
    const arcPieces = arcs.map((a) => {
      const g = swapUV(new THREE.TorusGeometry(a.R, ROPE_R, 10, 40, Math.PI));
      geos.push(g);
      const p = make(g, ROPE_PITCH);
      if (a.half === 'bottom') p.mesh.rotation.z = Math.PI;
      return p;
    });
    const cord = make(cordGeo, CORD_PITCH);
    return { strands, arcs: arcPieces, cord, geos };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(
    () => () => {
      [...kit.strands, ...kit.arcs, kit.cord].forEach((p) => p.mat.dispose());
      kit.geos.forEach((g) => g.dispose());
    },
    [kit],
  );
  return kit;
}

/** Vertical straight run between yBot and yTop with rope coordinate uBot..uTop. */
function setStrand(p: RopePiece, x: number, yBot: number, yTop: number, uBot: number, uTop: number) {
  const len = Math.max(0.01, yTop - yBot);
  p.mesh.position.set(x, (yBot + yTop) / 2, 0);
  p.mesh.scale.set(1, len, 1);
  p.mat.span(uBot, uTop);
}

/** Sheave angle for no-slip rolling under an arc whose rope coordinate runs u0 (start, v=0) -> u1 (end, CCW). */
const arcAngle = (u0: number, u1: number, R: number) => (-Math.sign(u1 - u0) * u0) / R;

type ClockRef = React.RefObject<number>;

function useCycle(clockRef: ClockRef) {
  const { isPlaying, machineOperation } = useMekano();
  return () => (isPlaying ? 0.5 + 0.5 * Math.sin(clockRef.current * 2.1) : machineOperation);
}

const INSET = 0.008; // strands run slightly into ferrules

/* ---------------------------------------------------- KM = 1 fixed pulley -- */
const TetapRig: React.FC<{ clockRef: ClockRef }> = ({ clockRef }) => {
  const R = 0.3;
  const YU = 2.85;
  const F = LOAD_N;
  const kit = useRopeKit(2, [{ R, half: 'top' }]);
  const wheel = useRef<THREE.Group>(null);
  const load = useRef<THREE.Group>(null);
  const dyno = useRef<THREE.Group>(null);
  const drum = useRef<THREE.Group>(null);
  const cycle = useCycle(clockRef);

  useFrame(() => {
    const t = cycle();
    const travel = 0.9 * t; // load rise = effort travel (KM = 1)
    const loadP = 0.72 + travel;
    const loadEnd = loadP - BAR + EYE_R;
    const L1 = YU - loadEnd;
    setStrand(kit.strands[0], -R, loadEnd - INSET, YU, 0, L1);
    const uL = L1;
    const uR = L1 + Math.PI * R;
    kit.arcs[0].mat.span(uR, uL);
    if (wheel.current) wheel.current.rotation.z = arcAngle(uR, uL, R);
    const dynP = 2.45 - travel;
    const dynEnd = dynP - BAR + EYE_R;
    setStrand(kit.strands[1], R, dynEnd - INSET, YU, uR + (YU - dynEnd), uR);
    load.current?.position.set(-R, loadP, 0);
    dyno.current?.position.set(R, dynP, 0);
    const cordEnd = dynP - dynLen(F) + BAR - EYE_C;
    const cordLen = cordEnd - DRUM_CY;
    setStrand(kit.cord, R, DRUM_CY, cordEnd + INSET, cordLen, 0);
    if (drum.current) drum.current.rotation.z = cordLen / DRUM_R;
  });

  return (
    <group>
      <group position={[0, YU, 0]}>
        <PulleyBlock R={R} wheelRef={wheel} top="mount" mountLen={BB - 0.015 - (YU + R + STRAP_EXT + 0.02)}>
          <primitive object={kit.arcs[0].mesh} />
        </PulleyBlock>
      </group>
      <primitive object={kit.strands[0].mesh} />
      <primitive object={kit.strands[1].mesh} />
      <primitive object={kit.cord.mesh} />
      <group ref={load}>
        <SlottedMassHanger />
        <RopeEye position={[0, -BAR, 0]} dir={1} plane="xy" />
      </group>
      <group ref={dyno}>
        <SpringBalance force={F} />
        <RopeEye position={[0, -BAR, 0]} dir={1} plane="yz" />
        <RopeEye position={[0, -dynLen(F) + BAR, 0]} dir={-1} plane="yz" rho={CORD_R} />
      </group>
      <group position={[R - DRUM_R, 0, 0]}>
        <HandWinch drumRef={drum} />
      </group>
    </group>
  );
};

/* -------------------------------------------------- KM = 2 movable pulley -- */
const BebasRig: React.FC<{ clockRef: ClockRef }> = ({ clockRef }) => {
  const R = 0.28;
  const F = LOAD_N / 2;
  const kit = useRopeKit(2, [{ R, half: 'bottom' }]);
  const wheel = useRef<THREE.Group>(null);
  const block = useRef<THREE.Group>(null);
  const dyno = useRef<THREE.Group>(null);
  const drum = useRef<THREE.Group>(null);
  const cycle = useCycle(clockRef);
  const anchorEnd = ANCHOR_P + BAR - EYE_R;
  const drumY = BB - DRUM_CY;

  useFrame(() => {
    const t = cycle();
    const yL = 1.3 + 0.35 * t; // load rise d
    const dynP = 2.295 + 0.7 * t; // effort travel 2d
    const L1 = anchorEnd - yL;
    setStrand(kit.strands[0], -R, yL, anchorEnd + INSET, L1, 0);
    const uLeft = L1;
    const uRight = L1 + Math.PI * R;
    kit.arcs[0].mat.span(uLeft, uRight);
    if (wheel.current) wheel.current.rotation.z = arcAngle(uLeft, uRight, R);
    const ropeEnd = dynP - dynLen(F) + BAR - EYE_R;
    setStrand(kit.strands[1], R, yL, ropeEnd + INSET, uRight, uRight + (ropeEnd - yL));
    block.current?.position.set(0, yL, 0);
    dyno.current?.position.set(R, dynP, 0);
    const cordEnd = dynP - BAR + EYE_C;
    const cordLen = drumY - cordEnd;
    setStrand(kit.cord, R, cordEnd - INSET, drumY, 0, cordLen);
    if (drum.current) drum.current.rotation.z = cordLen / DRUM_R;
  });

  return (
    <group>
      <BeamAnchor x={-R} />
      <RopeEye position={[-R, ANCHOR_P + BAR, 0]} dir={-1} plane="yz" />
      <group ref={block}>
        <PulleyBlock R={R} wheelRef={wheel} bottom>
          <primitive object={kit.arcs[0].mesh} />
          <group position={[0, -hookBottom(R) + 2 * BAR, 0]}>
            <SlottedMassHanger />
          </group>
        </PulleyBlock>
      </group>
      <primitive object={kit.strands[0].mesh} />
      <primitive object={kit.strands[1].mesh} />
      <primitive object={kit.cord.mesh} />
      <group ref={dyno}>
        <SpringBalance force={F} />
        <RopeEye position={[0, -BAR, 0]} dir={1} plane="yz" rho={CORD_R} />
        <RopeEye position={[0, -dynLen(F) + BAR, 0]} dir={-1} plane="yz" />
      </group>
      <group position={[R + DRUM_R, BB, 0]} rotation={[0, 0, Math.PI]}>
        <HandWinch drumRef={drum} />
      </group>
    </group>
  );
};

/* ------------------------------------------- KM = 3 block and tackle ------ */
const MajemukRig: React.FC<{ clockRef: ClockRef }> = ({ clockRef }) => {
  const RU = 0.15; // twin fixed sheaves at x = +/-0.30
  const XU = 0.3;
  const YU = 2.92;
  const RL = 0.3; // movable sheave at x = XL
  const XL = 0.15;
  const F = LOAD_N / 3;
  const kit = useRopeKit(4, [
    { R: RU, half: 'top' },
    { R: RU, half: 'top' },
    { R: RL, half: 'bottom' },
  ]);
  const wheelA = useRef<THREE.Group>(null);
  const wheelB = useRef<THREE.Group>(null);
  const wheelL = useRef<THREE.Group>(null);
  const block = useRef<THREE.Group>(null);
  const dyno = useRef<THREE.Group>(null);
  const drum = useRef<THREE.Group>(null);
  const cycle = useCycle(clockRef);
  const xEff = -XU - RU; // -0.45

  useFrame(() => {
    const t = cycle();
    const yL = 1.4 + 0.45 * t; // load rise d
    const dynEnd = 2.62 - 1.35 * t; // effort travel 3d
    // dead end on the becket -> up to sheave A (left tangent x = XL)
    const becketEnd = yL + becketTop(RL) - BAR + EYE_R;
    const L1 = YU - becketEnd;
    setStrand(kit.strands[0], XL, becketEnd - INSET, YU, 0, L1);
    // over A (left -> right)
    const a0 = L1 + Math.PI * RU;
    kit.arcs[0].mat.span(a0, L1);
    if (wheelA.current) wheelA.current.rotation.z = arcAngle(a0, L1, RU);
    // down to the movable sheave (right tangent x = XL + RL)
    const a1 = a0 + (YU - yL);
    setStrand(kit.strands[1], XL + RL, yL, YU, a1, a0);
    // under the movable sheave (right -> left)
    const b0 = a1 + Math.PI * RL;
    kit.arcs[2].mat.span(b0, a1);
    if (wheelL.current) wheelL.current.rotation.z = arcAngle(b0, a1, RL);
    // up to sheave B (right tangent x = XL - RL)
    const c0 = b0 + (YU - yL);
    setStrand(kit.strands[2], XL - RL, yL, YU, b0, c0);
    // over B (right -> left)
    const d0 = c0 + Math.PI * RU;
    kit.arcs[1].mat.span(c0, d0);
    if (wheelB.current) wheelB.current.rotation.z = arcAngle(c0, d0, RU);
    // effort strand down to the spring balance
    setStrand(kit.strands[3], xEff, dynEnd - INSET, YU, d0 + (YU - dynEnd), d0);
    block.current?.position.set(XL, yL, 0);
    const dynP = dynEnd + BAR - EYE_R;
    dyno.current?.position.set(xEff, dynP, 0);
    const cordEnd = dynP - dynLen(F) + BAR - EYE_C;
    const cordLen = cordEnd - DRUM_CY;
    setStrand(kit.cord, xEff, DRUM_CY, cordEnd + INSET, cordLen, 0);
    if (drum.current) drum.current.rotation.z = cordLen / DRUM_R;
  });

  return (
    <group>
      <group position={[0, YU, 0]}>
        <TwinBlock
          R={RU}
          half={XU}
          wheelA={wheelA}
          wheelB={wheelB}
          mountLen={BB - 0.015 - (YU + TWIN_TOP(RU))}
          arcA={kit.arcs[0].mesh}
          arcB={kit.arcs[1].mesh}
        />
      </group>
      <group ref={block}>
        <PulleyBlock R={RL} wheelRef={wheelL} top="becket" bottom>
          <primitive object={kit.arcs[2].mesh} />
          <RopeEye position={[0, becketTop(RL) - BAR, 0]} dir={1} plane="yz" />
          <group position={[0, -hookBottom(RL) + 2 * BAR, 0]}>
            <SlottedMassHanger />
          </group>
        </PulleyBlock>
      </group>
      {kit.strands.map((s, i) => (
        <primitive key={i} object={s.mesh} />
      ))}
      <primitive object={kit.cord.mesh} />
      <group ref={dyno}>
        <SpringBalance force={F} />
        <RopeEye position={[0, -BAR, 0]} dir={1} plane="yz" />
        <RopeEye position={[0, -dynLen(F) + BAR, 0]} dir={-1} plane="yz" rho={CORD_R} />
      </group>
      <group position={[xEff - DRUM_R, 0, 0]}>
        <HandWinch drumRef={drum} />
      </group>
    </group>
  );
};

/* ============================================================================
 * Public
 * ========================================================================== */

/** Marker anchor points (station-local) for the scene's PinMarkers. */
export const PULLEY_MARKERS: Record<string, { wheel: V3; rope: V3 }> = {
  katrol_tetap: { wheel: [0, 2.85, 0.2], rope: [-0.3, 2.25, 0.14] },
  katrol_bebas: { wheel: [0, 1.47, 0.2], rope: [-0.28, 2.45, 0.14] },
  katrol_majemuk: { wheel: [0.3, 2.92, 0.2], rope: [-0.15, 2.45, 0.14] },
};

/**
 * Complete lab pulley rig for the 'katrol' station. Drives its own kinematics from the
 * scene's animation clock (same t cycle as every other station).
 */
export const PulleyRig: React.FC<{ variant: string; clockRef: ClockRef }> = ({ variant, clockRef }) => (
  <group>
    <AluGantry />
    {variant === 'katrol_bebas' ? (
      <BebasRig clockRef={clockRef} />
    ) : variant === 'katrol_majemuk' ? (
      <MajemukRig clockRef={clockRef} />
    ) : (
      <TetapRig clockRef={clockRef} />
    )}
  </group>
);
