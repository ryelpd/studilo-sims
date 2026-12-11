import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard, RoundedBox, Text } from '@react-three/drei';
import * as THREE from 'three';
import { getBrushedMetalMaps, getGranularMaps } from './pbr/textures';
import { TABLE_TOP_Y } from './SceneViewport';
import { LabLabel } from './LabLabel';

type V3 = [number, number, number];

/* ============================================================================
 * Materials
 * ========================================================================== */

const glassCache = new Map<string, THREE.MeshPhysicalMaterial>();

/**
 * Clear lab glass: a thin transparent film whose alpha and tint rise at grazing angles (Fresnel), so
 * edges read as glass on a light background without a transmission pass. Rendered after liquids.
 */
export function getGlassMaterial(opacity = 0.08, tint = '#f3f8fb', edge = 0.55): THREE.MeshPhysicalMaterial {
  const key = `${opacity}:${tint}:${edge}`;
  const hit = glassCache.get(key);
  if (hit) return hit;
  const m = new THREE.MeshPhysicalMaterial({
    color: tint,
    roughness: 0.03,
    metalness: 0,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.6,
    ior: 1.5,
  });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `#include <opaque_fragment>
      float glassFr = clamp(1.0 - abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0);
      float glassEdge = pow(glassFr, 2.4);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.52, 0.66, 0.66), glassEdge * 0.75);
      gl_FragColor.a = clamp(gl_FragColor.a + glassEdge * ${edge.toFixed(3)}, 0.0, 0.9);`,
    );
  };
  m.customProgramCacheKey = () => `lab-glass-${edge.toFixed(3)}`;
  glassCache.set(key, m);
  return m;
}

export const Glass: React.FC<{ opacity?: number; tint?: string; edge?: number }> = ({ opacity, tint, edge }) => (
  <primitive object={getGlassMaterial(opacity, tint, edge)} attach="material" />
);

export const GLASS_RENDER_ORDER = 3;
export const LIQUID_RENDER_ORDER = 1;

/** Kept for older call sites: a plain glass material description. */
export const BOROSILICATE_GLASS_PROPS = {
  color: '#f3f8fb',
  transparent: true,
  opacity: 0.12,
  roughness: 0.03,
  ior: 1.5,
  clearcoat: 1,
  clearcoatRoughness: 0.02,
  depthWrite: false,
  side: THREE.DoubleSide,
} as const;

export const SteelMaterial: React.FC<{ roughness?: number; color?: string }> = ({
  roughness = 0.22,
  color = '#d8dde3',
}) => {
  const maps = useMemo(() => getBrushedMetalMaps([1, 2]), []);
  return (
    <meshPhysicalMaterial
      color={color}
      metalness={1}
      roughness={roughness}
      normalMap={maps.normalMap}
      normalScale={new THREE.Vector2(0.25, 0.25)}
      clearcoat={0.28}
      clearcoatRoughness={0.2}
    />
  );
};

export const BrassMaterial: React.FC = () => {
  const maps = useMemo(() => getBrushedMetalMaps([1, 1]), []);
  return (
    <meshPhysicalMaterial color="#d6a23e" metalness={1} roughness={0.24} normalMap={maps.normalMap} clearcoat={0.25} />
  );
};

/** Hammertone-painted cast iron, used for stand bases and burner feet. */
export const CastIronMaterial: React.FC<{ color?: string }> = ({ color = '#2c3a48' }) => {
  const maps = useMemo(() => getGranularMaps('#808080', 0.18, [3, 3]), []);
  return (
    <meshPhysicalMaterial
      color={color}
      metalness={0.35}
      roughness={0.5}
      normalMap={maps.normalMap}
      normalScale={new THREE.Vector2(0.35, 0.35)}
      clearcoat={0.4}
      clearcoatRoughness={0.35}
    />
  );
};

export const LiquidMaterial: React.FC<{ color: string; opacity?: number; roughness?: number }> = ({
  color,
  opacity = 0.55,
  roughness = 0.03,
}) => (
  <meshPhysicalMaterial
    color={color}
    transparent
    opacity={opacity}
    roughness={roughness}
    metalness={0}
    ior={1.33}
    clearcoat={0.6}
    clearcoatRoughness={0.05}
    envMapIntensity={0.75}
  />
);

/* ============================================================================
 * Geometry helpers
 * ========================================================================== */

/** A cylinder spanning two points. */
export const Rod: React.FC<{ a: V3; b: V3; radius: number; children: React.ReactNode; castShadow?: boolean; radialSegments?: number }> = ({
  a,
  b,
  radius,
  children,
  castShadow = true,
  radialSegments = 14,
}) => {
  const { mid, len, quat } = useMemo(() => {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const d = vb.clone().sub(va);
    return {
      mid: va.clone().add(vb).multiplyScalar(0.5),
      len: d.length(),
      quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a[0], a[1], a[2], b[0], b[1], b[2]]);
  return (
    <mesh position={mid} quaternion={quat} castShadow={castShadow}>
      <cylinderGeometry args={[radius, radius, len, radialSegments]} />
      {children}
    </mesh>
  );
};

/** Inner radius of a vessel at height y, from a [y, r] profile sorted by y. */
export function radiusAt(profile: [number, number][], y: number) {
  if (y <= profile[0][0]) return profile[0][1];
  for (let i = 1; i < profile.length; i++) {
    const [y1, r1] = profile[i];
    if (y <= y1) {
      const [y0, r0] = profile[i - 1];
      return r0 + ((r1 - r0) * (y - y0)) / Math.max(1e-6, y1 - y0);
    }
  }
  return profile[profile.length - 1][1];
}

/**
 * Closed wall-thickness lathe built from an outer profile (bottom centre → rim), so the glass shows a
 * real rim and a thick base. Optionally pulls a pouring spout out of the rim at `spoutPhi`.
 */
export function thickLathe(
  outer: [number, number][],
  thickness: number,
  segments = 56,
  spoutPhi: number | null = null,
  closeBottom = true,
) {
  const pts: THREE.Vector2[] = outer.map(([r, y]) => new THREE.Vector2(r, y));
  const inner: THREE.Vector2[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const t = next.clone().sub(prev).normalize();
    const n = new THREE.Vector2(-t.y, t.x); // interior side
    inner.push(new THREE.Vector2(Math.max(0, p.x + n.x * thickness), p.y + n.y * thickness));
  }
  const top = pts[pts.length - 1];
  const innerTop = inner[inner.length - 1];
  const rim: THREE.Vector2[] = [];
  const c = top.clone().add(innerTop).multiplyScalar(0.5);
  const rr = top.distanceTo(innerTop) / 2;
  const a0 = Math.atan2(top.y - c.y, top.x - c.x);
  for (let k = 1; k < 6; k++) {
    const a = a0 + (k / 6) * Math.PI;
    rim.push(new THREE.Vector2(c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr));
  }
  if (closeBottom) inner[0].x = 0;
  const profile = [...pts, ...rim, ...inner.reverse()];
  const g = new THREE.LatheGeometry(profile, segments);
  if (spoutPhi !== null) {
    const p = g.attributes.position as THREE.BufferAttribute;
    const topY = top.y;
    const len = Math.min(0.35, topY * 0.18);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      if (y < topY - len) continue;
      let d = Math.atan2(x, z) - spoutPhi;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      const w = Math.exp(-((d / 0.32) ** 2));
      const s = ((y - (topY - len)) / len) ** 2;
      const r = Math.hypot(x, z) || 1;
      const push = Math.min(0.11, len * 0.9) * w * s;
      p.setXYZ(i, x + (x / r) * push, y + 0.035 * w * s, z + (z / r) * push);
    }
    g.computeVertexNormals();
  }
  return g;
}

/** Liquid body following a vessel's inner profile, with a meniscus that climbs the wall. */
export function liquidLathe(profile: [number, number][], bottom: number, level: number, segments = 48) {
  const pts: THREE.Vector2[] = [new THREE.Vector2(0, bottom)];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const y = bottom + ((level - bottom) * i) / steps;
    pts.push(new THREE.Vector2(Math.max(0.001, radiusAt(profile, y) - 0.004), y));
  }
  const rTop = Math.max(0.001, radiusAt(profile, level) - 0.004);
  const m = Math.min(0.035, rTop * 0.08);
  pts.push(new THREE.Vector2(rTop, level + m));
  pts.push(new THREE.Vector2(rTop * 0.94, level + m * 0.25));
  pts.push(new THREE.Vector2(rTop * 0.8, level + 0.002));
  pts.push(new THREE.Vector2(0, level));
  return new THREE.LatheGeometry(pts, segments);
}

/* ============================================================================
 * Canvas textures
 * ========================================================================== */

const gradCache = new Map<string, THREE.CanvasTexture>();

function graduationTexture(maxMl: number) {
  const key = `grad:${maxMl}`;
  const hit = gradCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 512);
  ctx.shadowColor = 'rgba(30,40,50,0.55)';
  ctx.shadowBlur = 3;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px "Google Sans", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  const steps = maxMl >= 500 ? 10 : 5;
  const minor = 2;
  for (let i = 1; i <= steps * minor; i++) {
    const y = 488 - (i / (steps * minor)) * 400;
    const major = i % minor === 0;
    ctx.fillRect(40, y - (major ? 2.5 : 1.5), major ? 70 : 42, major ? 5 : 3);
    if (major) ctx.fillText(`${Math.round(((i / minor) / steps) * maxMl)}`, 122, y);
  }
  ctx.font = 'bold 26px "Google Sans", system-ui, sans-serif';
  ctx.fillText(`${maxMl} mL`, 40, 46);
  ctx.font = '22px "Google Sans", system-ui, sans-serif';
  ctx.fillText('BORO 3.3', 40, 20);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  gradCache.set(key, t);
  return t;
}

let gauzeTex: THREE.CanvasTexture | null = null;
function gauzeAlpha() {
  if (gauzeTex) return gauzeTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 256; i += 8) {
    ctx.fillRect(i, 0, 2, 256);
    ctx.fillRect(0, i, 256, 2);
  }
  ctx.fillRect(0, 0, 256, 6);
  ctx.fillRect(0, 250, 256, 6);
  ctx.fillRect(0, 0, 6, 256);
  ctx.fillRect(250, 0, 6, 256);
  gauzeTex = new THREE.CanvasTexture(c);
  gauzeTex.anisotropy = 8;
  return gauzeTex;
}

let lensBgTex: THREE.CanvasTexture | null = null;
function lensBackdrop() {
  if (lensBgTex) return lensBgTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 110, 10, 128, 128, 128);
  g.addColorStop(0, '#24364d');
  g.addColorStop(0.7, '#101b2b');
  g.addColorStop(1, '#060a12');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(120,170,220,0.12)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  lensBgTex = new THREE.CanvasTexture(c);
  lensBgTex.colorSpace = THREE.SRGBColorSpace;
  return lensBgTex;
}

/* ============================================================================
 * Granular piles (instanced grains on top of a solid mound)
 * ========================================================================== */

export type GrainShape = 'grain' | 'cube' | 'lump' | 'pellet' | 'filing';

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface GrainSlot {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  s: number;
  colorIdx: number;
}

/** Surface of a mound: flat-ish top with rounded shoulders, `height` at the centre. */
export const moundHeight = (r: number, radius: number, height: number) => {
  const u = Math.min(1, r / radius);
  return height * (0.35 + 0.65 * (1 - u * u * u));
};

export function pileLayout(count: number, radius: number, height: number, seed: number, mix: number[] = [1]): GrainSlot[] {
  const rand = mulberry(seed);
  const total = mix.reduce((a, b) => a + b, 0);
  const out: GrainSlot[] = [];
  for (let i = 0; i < count; i++) {
    const r = radius * Math.sqrt(rand()) * 0.97;
    const a = rand() * Math.PI * 2;
    let pick = rand() * total;
    let colorIdx = 0;
    while (colorIdx < mix.length - 1 && pick > mix[colorIdx]) {
      pick -= mix[colorIdx];
      colorIdx++;
    }
    out.push({
      x: Math.cos(a) * r,
      z: Math.sin(a) * r,
      y: moundHeight(r, radius, height) - rand() * 0.035,
      rx: rand() * Math.PI,
      ry: rand() * Math.PI,
      rz: rand() * Math.PI,
      s: 0.7 + rand() * 0.6,
      colorIdx,
    });
  }
  return out;
}

function grainGeometry(shape: GrainShape, size: number) {
  switch (shape) {
    case 'cube':
      return new THREE.BoxGeometry(size, size, size);
    case 'lump':
      return new THREE.DodecahedronGeometry(size * 0.6, 0);
    case 'pellet':
      return new THREE.CapsuleGeometry(size * 0.35, size * 0.5, 3, 8);
    case 'filing':
      return new THREE.BoxGeometry(size * 1.8, size * 0.3, size * 0.35);
    default:
      return new THREE.IcosahedronGeometry(size * 0.55, 0);
  }
}

export const GranularPile: React.FC<{
  radius: number;
  height: number;
  count?: number;
  seed?: number;
  shape?: GrainShape;
  size?: number;
  colors: string[];
  mix?: number[];
  baseColor?: string;
  metalness?: number;
  roughness?: number;
  position?: V3;
  hideColor?: number; // colour index to leave out (e.g. filings handled elsewhere)
}> = ({
  radius,
  height,
  count = 420,
  seed = 7,
  shape = 'grain',
  size = 0.045,
  colors,
  mix,
  baseColor,
  metalness = 0,
  roughness = 0.75,
  position = [0, 0, 0],
  hideColor,
}) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => grainGeometry(shape, size), [shape, size]);
  useEffect(() => () => geo.dispose(), [geo]);
  const colorKey = colors.join('|');
  const mixKey = mix?.join('|') ?? '';
  const slots = useMemo(
    () => pileLayout(count, radius, height, seed, mix ?? colors.map(() => 1)).filter((s) => s.colorIdx !== hideColor),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [count, radius, height, seed, mixKey, colorKey, hideColor],
  );
  const base = baseColor ?? colors[0];
  const baseMaps = useMemo(() => getGranularMaps(base, 0.4, [3, 3]), [base]);
  const mound = useMemo(() => {
    const pts: THREE.Vector2[] = [new THREE.Vector2(0, 0)];
    pts.push(new THREE.Vector2(radius, 0));
    for (let i = 12; i >= 0; i--) {
      const r = (radius * i) / 12;
      pts.push(new THREE.Vector2(Math.max(0.0001, r), moundHeight(r, radius, height) - 0.03));
    }
    return new THREE.LatheGeometry(pts, 40);
  }, [radius, height]);
  useEffect(() => () => mound.dispose(), [mound]);

  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const col = new THREE.Color();
    slots.forEach((s, i) => {
      o.position.set(s.x, s.y, s.z);
      o.rotation.set(s.rx, s.ry, s.rz);
      o.scale.setScalar(s.s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      col.set(colors[s.colorIdx] ?? colors[0]);
      col.offsetHSL(0, 0, (s.s - 1) * 0.08);
      m.setColorAt(i, col);
    });
    m.count = slots.length;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slots, colorKey]);

  return (
    <group position={position}>
      <mesh geometry={mound} receiveShadow castShadow>
        <meshStandardMaterial map={baseMaps.map} normalMap={baseMaps.normalMap} roughness={Math.max(roughness, 0.6)} metalness={metalness * 0.6} />
      </mesh>
      <instancedMesh ref={ref} args={[geo, undefined, Math.max(1, count)]} castShadow receiveShadow>
        <meshStandardMaterial roughness={roughness} metalness={metalness} />
      </instancedMesh>
    </group>
  );
};

/**
 * Iron filings that leap onto a magnet. `attract.current` (local space of this component) gives the
 * magnet's lower tip and an on/off; filings ease toward a beard around that tip and drop back when off.
 */
export interface MagnetPull {
  on: boolean;
  x: number;
  y: number;
  z: number;
  /** 'tip' clusters around a vertical bar's end, 'face' spreads along a horizontal bar's underside. */
  mode?: 'tip' | 'face';
  span?: number;
}

export const MagneticFilings: React.FC<{
  radius: number;
  height: number;
  count?: number;
  seed?: number;
  pull: React.MutableRefObject<MagnetPull>;
  color?: string;
  size?: number;
}> = ({ radius, height, count = 160, seed = 11, pull, color = '#3d434b', size = 0.05 }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => grainGeometry('filing', size), [size]);
  useEffect(() => () => geo.dispose(), [geo]);
  const home = useMemo(() => pileLayout(count, radius, height + 0.02, seed), [count, radius, height, seed]);
  const rand = useMemo(() => mulberry(seed * 3 + 1), [seed]);
  const cling = useMemo(
    () =>
      home.map(() => {
        const a = rand() * Math.PI * 2;
        return { a, r: 0.02 + rand() * 0.16, dy: -rand() * 0.18, u: rand() - 0.5, delay: rand() * 0.45 };
      }),
    [home, rand],
  );
  const amt = useRef(new Float32Array(count));
  const o = useMemo(() => new THREE.Object3D(), []);

  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const c = new THREE.Color(color);
    for (let i = 0; i < count; i++) {
      m.setColorAt(i, c.clone().offsetHSL(0, 0, (rand() - 0.5) * 0.12));
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [color, count, rand]);

  useFrame((_, delta) => {
    const m = ref.current;
    if (!m) return;
    const p = pull.current;
    const dt = Math.min(0.05, delta);
    for (let i = 0; i < home.length; i++) {
      const h = home[i];
      const c = cling[i];
      const target = p.on ? 1 : 0;
      const rate = p.on ? 2.4 / (1 + c.delay * 2) : 3.2;
      amt.current[i] += THREE.MathUtils.clamp(target - amt.current[i], -rate * dt, rate * dt);
      const k = amt.current[i];
      const e = k * k * (3 - 2 * k);
      let tx: number;
      let ty: number;
      let tz: number;
      if (p.mode === 'face') {
        tx = p.x + c.u * (p.span ?? 1);
        ty = p.y + c.dy * 0.5;
        tz = p.z + Math.sin(c.a) * c.r;
      } else {
        tx = p.x + Math.cos(c.a) * c.r;
        ty = p.y + c.dy;
        tz = p.z + Math.sin(c.a) * c.r;
      }
      // An arc so filings fly up rather than slide
      const lift = Math.sin(e * Math.PI) * 0.15;
      o.position.set(h.x + (tx - h.x) * e, h.y + (ty - h.y) * e + lift, h.z + (tz - h.z) * e);
      o.rotation.set(h.rx * (1 - e), h.ry, h.rz * (1 - e) + e * (Math.PI / 2));
      o.scale.setScalar(h.s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[geo, undefined, count]} castShadow frustumCulled={false}>
      <meshStandardMaterial metalness={0.85} roughness={0.42} />
    </instancedMesh>
  );
};

/* ============================================================================
 * Vessels
 * ========================================================================== */

export interface LiquidSpec {
  level: number; // 0..1 of vessel height
  color: string;
  opacity?: number;
  roughness?: number;
}

interface BeakerProps {
  position?: V3;
  radius?: number;
  height?: number;
  maxMl?: number;
  /** Legacy props, mapped onto `liquid` */
  fillFraction?: number;
  liquidColor?: string;
  liquidOpacity?: number;
  liquidRoughness?: number;
  sedimentLevel?: number;
  sedimentColor?: string;
  oilLayerFraction?: number;
  oilColor?: string;
  spout?: boolean;
  graduations?: boolean;
  children?: React.ReactNode;
}

const GLASS_T = 0.035;

/**
 * Low-form borosilicate beaker: thick lathe wall with a rolled rim and spout, printed enamel
 * graduations, a liquid with a meniscus, and optional sediment and floating oil layers.
 * Local origin is the bottom centre resting on the surface.
 */
export const BorosilicateBeaker: React.FC<BeakerProps> = ({
  position = [0, 0, 0],
  radius = 0.85,
  height = 2.0,
  maxMl = 500,
  fillFraction = 0,
  liquidColor = '#d6eefc',
  liquidOpacity = 0.45,
  liquidRoughness = 0.03,
  sedimentLevel = 0,
  sedimentColor = '#c8a974',
  oilLayerFraction = 0,
  oilColor = '#e8b923',
  spout = true,
  graduations = true,
  children,
}) => {
  const outer = useMemo<[number, number][]>(
    () => [
      [0, 0],
      [radius - 0.06, 0],
      [radius - 0.012, 0.012],
      [radius, 0.06],
      [radius, height - 0.03],
      [radius + 0.012, height],
    ],
    [radius, height],
  );
  const inner = useMemo<[number, number][]>(
    () => [
      [GLASS_T, radius - GLASS_T - 0.05],
      [GLASS_T + 0.05, radius - GLASS_T],
      [height, radius - GLASS_T],
    ],
    [radius, height],
  );
  const wall = useMemo(() => thickLathe(outer, GLASS_T, 64, spout ? -2.35 : null), [outer, spout]);
  useEffect(() => () => wall.dispose(), [wall]);

  const fill = Math.max(0, Math.min(0.9, fillFraction));
  const bottom = GLASS_T + 0.002;
  const sedH = Math.min(fill * height * 0.45, sedimentLevel * 0.32);
  const oilH = Math.min(fill * height * 0.42, oilLayerFraction * height);
  const level = bottom + fill * height;
  const waterTop = level - oilH;
  const liquidGeo = useMemo(
    () => (fill > 0.02 ? liquidLathe(inner, bottom, Math.max(bottom + 0.02, oilH > 0.02 ? waterTop : level)) : null),
    [fill, inner, bottom, oilH, waterTop, level],
  );
  const oilGeo = useMemo(
    () => (oilH > 0.02 ? liquidLathe(inner, waterTop, level) : null),
    [oilH, inner, waterTop, level],
  );
  useEffect(() => () => liquidGeo?.dispose(), [liquidGeo]);
  useEffect(() => () => oilGeo?.dispose(), [oilGeo]);
  const sedMaps = useMemo(() => getGranularMaps(sedimentColor, 0.35, [3, 3]), [sedimentColor]);
  const grad = useMemo(() => graduationTexture(maxMl), [maxMl]);
  const innerR = radius - GLASS_T;

  return (
    <group position={position}>
      {sedH > 0.012 && (
        <mesh position={[0, bottom, 0]} receiveShadow>
          <latheGeometry
            args={[
              [
                new THREE.Vector2(0, 0),
                new THREE.Vector2(innerR - 0.005, 0),
                new THREE.Vector2(innerR - 0.005, sedH * 0.75),
                new THREE.Vector2(innerR * 0.6, sedH * 0.95),
                new THREE.Vector2(0, sedH),
              ],
              40,
            ]}
          />
          <meshStandardMaterial map={sedMaps.map} normalMap={sedMaps.normalMap} roughness={0.95} />
        </mesh>
      )}

      {children}

      {liquidGeo && (
        <mesh geometry={liquidGeo} renderOrder={LIQUID_RENDER_ORDER}>
          <LiquidMaterial color={liquidColor} opacity={liquidOpacity} roughness={liquidRoughness} />
        </mesh>
      )}
      {oilGeo && (
        <mesh geometry={oilGeo} renderOrder={LIQUID_RENDER_ORDER + 1}>
          <LiquidMaterial color={oilColor} opacity={0.7} />
        </mesh>
      )}

      {graduations && (
        <mesh position={[0, height * 0.5, 0]} rotation={[0, Math.PI * 0.1, 0]} renderOrder={GLASS_RENDER_ORDER + 1}>
          <cylinderGeometry args={[radius + 0.004, radius + 0.004, height, 48, 1, true, -0.55, 0.62]} />
          <meshStandardMaterial map={grad} transparent depthWrite={false} roughness={0.55} />
        </mesh>
      )}

      <mesh geometry={wall} renderOrder={GLASS_RENDER_ORDER}>
        <Glass />
      </mesh>
    </group>
  );
};

/** Inner profile of the standard Erlenmeyer used below (scale 1). */
const ERLEN_OUTER: [number, number][] = [
  [0, 0],
  [0.7, 0],
  [0.79, 0.06],
  [0.8, 0.14],
  [0.27, 1.32],
  [0.235, 1.45],
  [0.235, 1.86],
  [0.27, 1.92],
];
const ERLEN_INNER: [number, number][] = [
  [0.03, 0.72],
  [0.14, 0.765],
  [1.32, 0.24],
  [1.45, 0.205],
  [1.92, 0.205],
];

export const ErlenmeyerFlask: React.FC<{
  position?: V3;
  scale?: number;
  fillFraction?: number;
  liquidColor?: string;
  liquidOpacity?: number;
  children?: React.ReactNode;
}> = ({ position = [0, 0, 0], scale = 1, fillFraction = 0.4, liquidColor = '#d6eefc', liquidOpacity = 0.45, children }) => {
  const wall = useMemo(() => thickLathe(ERLEN_OUTER, 0.03, 56), []);
  useEffect(() => () => wall.dispose(), [wall]);
  const level = 0.034 + Math.max(0, Math.min(0.7, fillFraction)) * 1.25;
  const liq = useMemo(() => (fillFraction > 0.015 ? liquidLathe(ERLEN_INNER, 0.034, level) : null), [fillFraction, level]);
  useEffect(() => () => liq?.dispose(), [liq]);
  const grad = useMemo(() => graduationTexture(250), []);
  return (
    <group position={position} scale={scale}>
      {children}
      {liq && (
        <mesh geometry={liq} renderOrder={LIQUID_RENDER_ORDER}>
          <LiquidMaterial color={liquidColor} opacity={liquidOpacity} />
        </mesh>
      )}
      <mesh position={[0, 0.6, 0]} rotation={[0, Math.PI * 0.1, 0]} renderOrder={GLASS_RENDER_ORDER + 1}>
        <cylinderGeometry args={[0.442, 0.756, 0.7, 40, 1, true, -0.45, 0.5]} />
        <meshStandardMaterial map={grad} transparent depthWrite={false} roughness={0.55} />
      </mesh>
      <mesh geometry={wall} renderOrder={GLASS_RENDER_ORDER}>
        <Glass />
      </mesh>
    </group>
  );
};

/** Round-bottom (or distilling) flask. Origin at the sphere's centre. */
export const RoundBottomFlask: React.FC<{
  position?: V3;
  radius?: number;
  neckLen?: number;
  fillColor?: string;
  fillFraction?: number;
  sideArm?: boolean;
  stopper?: boolean;
}> = ({ position = [0, 0, 0], radius = 0.75, neckLen = 0.85, fillColor = '#d6eefc', fillFraction = 0.55, sideArm = false, stopper = true }) => {
  const neckR = 0.17;
  const outer = useMemo<[number, number][]>(() => {
    const pts: [number, number][] = [[0, -radius]];
    const a0 = Math.asin(neckR / radius);
    for (let i = 1; i <= 18; i++) {
      const a = -Math.PI / 2 + ((Math.PI - a0) * i) / 18;
      pts.push([Math.cos(a) * radius, Math.sin(a) * radius]);
    }
    pts.push([neckR, radius + neckLen - 0.06]);
    pts.push([neckR + 0.03, radius + neckLen]);
    return pts;
  }, [radius, neckLen]);
  const inner = useMemo<[number, number][]>(() => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 24; i++) {
      const y = -radius + 0.03 + ((2 * radius - 0.1) * i) / 24;
      pts.push([y, Math.sqrt(Math.max(0.0001, (radius - 0.03) ** 2 - y * y))]);
    }
    return pts;
  }, [radius]);
  const wall = useMemo(() => thickLathe(outer, 0.03, 56), [outer]);
  useEffect(() => () => wall.dispose(), [wall]);
  const level = -radius + 0.03 + Math.max(0.05, Math.min(0.8, fillFraction)) * radius * 1.6;
  const liq = useMemo(() => liquidLathe(inner, -radius + 0.031, level), [inner, radius, level]);
  useEffect(() => () => liq.dispose(), [liq]);
  const armBase: V3 = [0, radius + neckLen * 0.55, 0];

  return (
    <group position={position}>
      <mesh geometry={liq} renderOrder={LIQUID_RENDER_ORDER}>
        <LiquidMaterial color={fillColor} opacity={0.55} />
      </mesh>
      <mesh geometry={wall} renderOrder={GLASS_RENDER_ORDER}>
        <Glass />
      </mesh>
      {sideArm && (
        <GlassTube points={[armBase, [0.5, armBase[1] - 0.22, 0], [0.95, armBase[1] - 0.46, 0]]} radius={0.055} />
      )}
      {stopper && (
        <mesh position={[0, radius + neckLen + 0.06, 0]} castShadow>
          <cylinderGeometry args={[neckR + 0.04, neckR - 0.01, 0.2, 24]} />
          <meshStandardMaterial color="#2b2f33" roughness={0.85} />
        </mesh>
      )}
    </group>
  );
};

/** Glass tubing along a polyline (smoothed). */
export const GlassTube: React.FC<{ points: V3[]; radius?: number; opacity?: number }> = ({ points, radius = 0.05, opacity }) => {
  const geo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal', 0.2);
    return new THREE.TubeGeometry(curve, 48, radius, 14, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(points), radius]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} renderOrder={GLASS_RENDER_ORDER}>
      <Glass opacity={opacity ?? 0.1} />
    </mesh>
  );
};

/** Flexible tubing (rubber / silicone) along a curve. */
export const Hose: React.FC<{ points: V3[]; radius?: number; color?: string; opacity?: number }> = ({
  points,
  radius = 0.045,
  color = '#c2562e',
  opacity = 1,
}) => {
  const geo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return new THREE.TubeGeometry(curve, 64, radius, 12, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(points), radius]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} castShadow>
      <meshPhysicalMaterial color={color} roughness={0.42} clearcoat={0.35} transparent={opacity < 1} opacity={opacity} />
    </mesh>
  );
};

/** Porcelain evaporating dish with a spout; origin at its foot. */
export const EvaporatingDish: React.FC<{ position?: V3; radius?: number; children?: React.ReactNode }> = ({
  position = [0, 0, 0],
  radius = 0.8,
  children,
}) => {
  const geo = useMemo(() => {
    const outer: [number, number][] = [[0, 0]];
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * (Math.PI / 2) * 0.92;
      outer.push([Math.sin(a) * radius, (1 - Math.cos(a)) * radius * 0.5]);
    }
    return thickLathe(outer, 0.04, 56, 1.2);
  }, [radius]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <group position={position}>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshPhysicalMaterial color="#fbfaf6" roughness={0.12} clearcoat={1} clearcoatRoughness={0.06} side={THREE.DoubleSide} />
      </mesh>
      {children}
    </group>
  );
};

/* ============================================================================
 * Heating & support apparatus
 * ========================================================================== */

const FLAME_PROFILE = [
  [0, 0],
  [0.05, 0.03],
  [0.075, 0.12],
  [0.07, 0.28],
  [0.045, 0.46],
  [0.015, 0.6],
  [0, 0.64],
].map(([r, y]) => new THREE.Vector2(r, y));

export const BunsenBurner: React.FC<{
  position: V3;
  lit?: boolean;
  scale?: number;
  hoseTo?: V3;
}> = ({ position, lit = false, scale = 1, hoseTo = [-0.6, 0.06, -1.6] }) => {
  const outerRef = useRef<THREE.Mesh>(null);
  const innerRef = useRef<THREE.Mesh>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const flameGeo = useMemo(() => new THREE.LatheGeometry(FLAME_PROFILE, 24), []);
  useEffect(() => () => flameGeo.dispose(), [flameGeo]);
  const baseGeo = useMemo(
    () =>
      new THREE.LatheGeometry(
        [
          [0, 0],
          [0.38, 0],
          [0.4, 0.03],
          [0.36, 0.08],
          [0.18, 0.13],
          [0.09, 0.17],
          [0, 0.17],
        ].map(([r, y]) => new THREE.Vector2(r, y)),
        40,
      ),
    [],
  );
  useEffect(() => () => baseGeo.dispose(), [baseGeo]);

  useFrame(({ clock }) => {
    if (!lit) return;
    const t = clock.getElapsedTime();
    const f = 1 + Math.sin(t * 23) * 0.05 + Math.sin(t * 37 + 1) * 0.04;
    outerRef.current?.scale.set(1 + Math.sin(t * 17) * 0.04, f, 1 + Math.cos(t * 19) * 0.04);
    innerRef.current?.scale.set(1, 1 + Math.sin(t * 31) * 0.03, 1);
    if (lightRef.current) lightRef.current.intensity = 1.2 + Math.sin(t * 29) * 0.15;
  });

  return (
    <group position={position} scale={scale}>
      <mesh geometry={baseGeo} castShadow receiveShadow>
        <CastIronMaterial color="#263039" />
      </mesh>
      {/* Gas inlet with hose barb */}
      <mesh position={[0, 0.2, -0.12]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.03, 0.035, 0.26, 12]} />
        <BrassMaterial />
      </mesh>
      <Hose
        points={[
          [0, 0.2, -0.24],
          [0, 0.2, -0.45],
          [hoseTo[0] * 0.4, 0.08, hoseTo[2] * 0.55],
          hoseTo,
        ]}
        radius={0.04}
        color="#b9532c"
      />
      {/* Air collar with intake holes */}
      <mesh position={[0, 0.27, 0]} castShadow>
        <cylinderGeometry args={[0.095, 0.095, 0.14, 24]} />
        <BrassMaterial />
      </mesh>
      {[0, Math.PI].map((a) => (
        <mesh key={a} position={[Math.sin(a) * 0.096, 0.27, Math.cos(a) * 0.096]} rotation={[0, a, 0]}>
          <boxGeometry args={[0.05, 0.06, 0.01]} />
          <meshStandardMaterial color="#111" roughness={0.9} />
        </mesh>
      ))}
      <mesh position={[0, 0.6, 0]} castShadow>
        <cylinderGeometry args={[0.065, 0.075, 0.56, 24]} />
        <SteelMaterial roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.885, 0]}>
        <torusGeometry args={[0.058, 0.012, 8, 20]} />
        <SteelMaterial roughness={0.3} />
      </mesh>
      {lit && (
        <group position={[0, 0.89, 0]}>
          <mesh ref={innerRef} geometry={flameGeo} scale={[0.75, 0.42, 0.75]} renderOrder={6}>
            <meshBasicMaterial color={[0.35, 1.1, 3.2]} transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </mesh>
          <mesh ref={outerRef} geometry={flameGeo} scale={[1.25, 1, 1.25]} renderOrder={6}>
            <meshBasicMaterial color={[0.28, 0.42, 1.5]} transparent opacity={0.32} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </mesh>
          <pointLight ref={lightRef} position={[0, 0.3, 0]} color="#7aa7ff" intensity={1.2} distance={2.5} decay={2} />
        </group>
      )}
    </group>
  );
};

/** Steel tripod with ceramic-centre wire gauze; `height` is the top of the gauze. */
export const TripodGauze: React.FC<{ position: V3; height?: number }> = ({ position, height = 1.35 }) => {
  const alpha = useMemo(() => gauzeAlpha(), []);
  const top = height - 0.03;
  return (
    <group position={position}>
      <mesh position={[0, top, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.6, 0.028, 10, 40]} />
        <SteelMaterial roughness={0.45} color="#5b6570" />
      </mesh>
      {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang) => (
        <Rod
          key={ang}
          a={[Math.cos(ang + 0.5) * 0.6, top, Math.sin(ang + 0.5) * 0.6]}
          b={[Math.cos(ang + 0.5) * 0.78, 0, Math.sin(ang + 0.5) * 0.78]}
          radius={0.026}
        >
          <SteelMaterial roughness={0.45} color="#5b6570" />
        </Rod>
      ))}
      <mesh position={[0, height, 0]} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <planeGeometry args={[1.45, 1.45]} />
        <meshStandardMaterial color="#9aa1a8" metalness={0.8} roughness={0.45} alphaMap={alpha} alphaTest={0.5} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, height + 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.42, 36]} />
        <meshStandardMaterial color="#e9e4da" roughness={0.97} />
      </mesh>
    </group>
  );
};

/** Retort stand (base + rod). `x, z` is the rod; the base extends toward +x by `baseOffsetX`. */
export const RetortStand: React.FC<{ x: number; z: number; height: number; baseOffsetX?: number; baseZ?: number }> = ({
  x,
  z,
  height,
  baseOffsetX = 0.35,
  baseZ = 0,
}) => (
  <group>
    <RoundedBox
      args={[1.4, 0.1, 0.95]}
      radius={0.03}
      smoothness={3}
      position={[x + baseOffsetX, TABLE_TOP_Y + 0.05, z + baseZ]}
      castShadow
      receiveShadow
    >
      <CastIronMaterial />
    </RoundedBox>
    <mesh position={[x, TABLE_TOP_Y + 0.13, z]} castShadow>
      <cylinderGeometry args={[0.1, 0.1, 0.06, 6]} />
      <SteelMaterial roughness={0.35} />
    </mesh>
    <mesh position={[x, TABLE_TOP_Y + height / 2, z]} castShadow>
      <cylinderGeometry args={[0.045, 0.045, height, 18]} />
      <SteelMaterial roughness={0.2} />
    </mesh>
  </group>
);

/** Boss head on a vertical rod with a thumbscrew; rotate via `yaw` to face the clamp arm. */
export const BossHead: React.FC<{ position: V3; yaw?: number }> = ({ position, yaw = 0 }) => (
  <group position={position} rotation={[0, yaw, 0]}>
    <RoundedBox args={[0.2, 0.2, 0.2]} radius={0.025} smoothness={3} castShadow>
      <meshStandardMaterial color="#9aa3ad" metalness={0.85} roughness={0.4} />
    </RoundedBox>
    <mesh position={[0, 0, -0.17]} rotation={[Math.PI / 2, 0, 0]} castShadow>
      <cylinderGeometry args={[0.02, 0.02, 0.15, 10]} />
      <SteelMaterial />
    </mesh>
    <mesh position={[0, 0, -0.26]} rotation={[Math.PI / 2, 0, 0]} castShadow>
      <cylinderGeometry args={[0.06, 0.06, 0.05, 12]} />
      <meshStandardMaterial color="#17191c" roughness={0.6} />
    </mesh>
  </group>
);

/** Ring clamp: boss on the rod and an arm to a ring centred at (cx, y, cz). */
export const RingClamp: React.FC<{ rod: [number, number]; y: number; centre: [number, number]; radius: number }> = ({
  rod,
  y,
  centre,
  radius,
}) => {
  const dx = centre[0] - rod[0];
  const dz = centre[1] - rod[1];
  const d = Math.hypot(dx, dz);
  const ux = dx / d;
  const uz = dz / d;
  const yaw = Math.atan2(dx, dz) + Math.PI / 2;
  return (
    <group>
      <BossHead position={[rod[0], y, rod[1]]} yaw={yaw} />
      <Rod a={[rod[0], y, rod[1]]} b={[centre[0] - ux * radius, y, centre[1] - uz * radius]} radius={0.028}>
        <SteelMaterial />
      </Rod>
      <mesh position={[centre[0], y, centre[1]]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[radius, 0.028, 10, 40]} />
        <SteelMaterial />
      </mesh>
    </group>
  );
};

/** Three-finger utility clamp gripping a neck of radius `grip` at (cx, y, cz). */
export const NeckClamp: React.FC<{ rod: [number, number]; y: number; centre: [number, number]; grip: number }> = ({
  rod,
  y,
  centre,
  grip,
}) => {
  const dx = centre[0] - rod[0];
  const dz = centre[1] - rod[1];
  const d = Math.hypot(dx, dz);
  const ux = dx / d;
  const uz = dz / d;
  const yaw = Math.atan2(dx, dz) + Math.PI / 2;
  const jawYaw = Math.atan2(dx, dz);
  return (
    <group>
      <BossHead position={[rod[0], y, rod[1]]} yaw={yaw} />
      <Rod a={[rod[0], y, rod[1]]} b={[centre[0] - ux * (grip + 0.05), y, centre[1] - uz * (grip + 0.05)]} radius={0.03}>
        <SteelMaterial />
      </Rod>
      <group position={[centre[0], y, centre[1]]} rotation={[0, jawYaw, 0]}>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * (grip + 0.035), 0, 0]} castShadow>
            <boxGeometry args={[0.05, 0.14, grip * 1.6]} />
            <meshStandardMaterial color="#c9a46a" roughness={0.9} />
          </mesh>
        ))}
        <mesh position={[0, 0, -grip - 0.04]} castShadow>
          <boxGeometry args={[grip * 2 + 0.16, 0.06, 0.05]} />
          <SteelMaterial />
        </mesh>
      </group>
    </group>
  );
};

/* ============================================================================
 * Magnets, instruments, micro view
 * ========================================================================== */

/** Painted alnico bar magnet. Horizontal by default (U at -x). Use `rotation` to stand it up. */
export const AlnicoBarMagnet: React.FC<{
  position: V3;
  rotation?: V3;
  length?: number;
  width?: number;
}> = ({ position, rotation = [0, 0, 0], length = 1.8, width = 0.3 }) => {
  const h = width * 0.8;
  return (
    <group position={position} rotation={rotation}>
      <RoundedBox args={[length / 2, h, width]} radius={0.03} smoothness={4} position={[-length / 4, 0, 0]} castShadow>
        <meshPhysicalMaterial color="#c8231b" roughness={0.3} metalness={0.15} clearcoat={0.8} clearcoatRoughness={0.15} />
      </RoundedBox>
      <RoundedBox args={[length / 2, h, width]} radius={0.03} smoothness={4} position={[length / 4, 0, 0]} castShadow>
        <meshPhysicalMaterial color="#e9ecef" roughness={0.3} metalness={0.15} clearcoat={0.8} clearcoatRoughness={0.15} />
      </RoundedBox>
      <mesh position={[-length / 2 - 0.003, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[width * 0.86, h * 0.86]} />
        <SteelMaterial roughness={0.35} />
      </mesh>
      {[1, -1].map((side) => (
        <group key={side}>
          <Text
            position={[-length / 4, 0, side * (width / 2 + 0.002)]}
            rotation={[0, side > 0 ? 0 : Math.PI, 0]}
            fontSize={h * 0.62}
            color="#ffffff"
            anchorX="center"
            anchorY="middle"
          >
            U
          </Text>
          <Text
            position={[length / 4, 0, side * (width / 2 + 0.002)]}
            rotation={[0, side > 0 ? 0 : Math.PI, 0]}
            fontSize={h * 0.62}
            color="#1f2937"
            anchorX="center"
            anchorY="middle"
          >
            S
          </Text>
        </group>
      ))}
    </group>
  );
};

/** Glass stem thermometer with a red spirit column; origin at the bulb. */
export const Thermometer: React.FC<{ position: V3; length?: number; reading?: number; rotation?: V3 }> = ({
  position,
  length = 1.6,
  reading = 0.2,
  rotation = [0, 0, 0],
}) => (
  <group position={position} rotation={rotation}>
    <mesh position={[0, length / 2, 0]} renderOrder={GLASS_RENDER_ORDER}>
      <cylinderGeometry args={[0.035, 0.035, length, 14]} />
      <Glass opacity={0.12} />
    </mesh>
    <mesh>
      <sphereGeometry args={[0.05, 16, 12]} />
      <meshPhysicalMaterial color="#d61f1f" roughness={0.15} clearcoat={1} />
    </mesh>
    <mesh position={[0, (length * Math.max(0.05, reading)) / 2, 0]}>
      <cylinderGeometry args={[0.011, 0.011, length * Math.max(0.05, reading), 8]} />
      <meshStandardMaterial color="#d61f1f" roughness={0.3} />
    </mesh>
    <mesh position={[0, length + 0.03, 0]}>
      <sphereGeometry args={[0.036, 12, 8]} />
      <Glass opacity={0.15} />
    </mesh>
  </group>
);

/**
 * "Particle lens": a hand magnifier whose dark backdrop shows the particle model of the sample.
 * Children are drawn inside the lens.
 */
export const MicroLensBubble: React.FC<{
  position: V3;
  radius?: number;
  title?: string;
  children: React.ReactNode;
}> = ({ position, radius = 0.95, title, children }) => {
  const bg = useMemo(() => lensBackdrop(), []);
  return (
    <Billboard position={position} follow lockX={false} lockY={false} lockZ={false}>
      <mesh position={[0, 0, -0.1]}>
        <circleGeometry args={[radius * 0.97, 48]} />
        <meshBasicMaterial map={bg} toneMapped />
      </mesh>
      <mesh position={[0, 0, -0.11]} rotation={[0, Math.PI, 0]}>
        <circleGeometry args={[radius * 1.02, 48]} />
        <meshStandardMaterial color="#1f2328" roughness={0.6} />
      </mesh>
      <mesh castShadow>
        <torusGeometry args={[radius, 0.075, 18, 64]} />
        <meshPhysicalMaterial color="#1e2227" metalness={0.4} roughness={0.35} clearcoat={0.8} />
      </mesh>
      <mesh position={[0, 0, 0.02]}>
        <torusGeometry args={[radius - 0.045, 0.018, 10, 64]} />
        <SteelMaterial roughness={0.15} />
      </mesh>
      {/* Handle */}
      <group rotation={[0, 0, -0.62]}>
        <mesh position={[0, -radius - 0.12, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.05, 0.2, 16]} />
          <SteelMaterial roughness={0.2} />
        </mesh>
        <mesh position={[0, -radius - 0.55, 0]} castShadow>
          <capsuleGeometry args={[0.075, 0.62, 6, 16]} />
          <meshPhysicalMaterial color="#2a1d14" roughness={0.45} clearcoat={0.6} />
        </mesh>
      </group>
      {/* Particles seated cleanly inside lens cavity so nothing ever pokes through */}
      <group position={[0, 0, 0.04]} scale={[1, 1, 0.42]}>
        {children}
      </group>
      {/* Front lens glass: a faint reflective dome */}
      <mesh position={[0, 0, 0.12]} scale={[1, 1, 0.14]} renderOrder={GLASS_RENDER_ORDER + 2}>
        <sphereGeometry args={[radius - 0.03, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshPhysicalMaterial color="#ffffff" transparent opacity={0.07} roughness={0.02} clearcoat={1} depthWrite={false} envMapIntensity={2} />
      </mesh>
      {title && <LabLabel position={[0, radius + 0.26, 0]} text={title} color="#0369a1" fontSize={0.2} />}
    </Billboard>
  );
};

/* Soft round sprite used for steam / smoke puffs */
let puffTex: THREE.CanvasTexture | null = null;
export function puffTexture() {
  if (puffTex) return puffTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  puffTex = new THREE.CanvasTexture(c);
  return puffTex;
}

/** Rising steam/smoke puffs from (0,0,0) upward, drawn as camera-facing sprites. */
export const Puffs: React.FC<{ active: boolean; count?: number; height?: number; spread?: number; color?: string; opacity?: number; size?: number }> = ({
  active,
  count = 10,
  height = 1.4,
  spread = 0.25,
  color = '#ffffff',
  opacity = 0.35,
  size = 0.4,
}) => {
  const refs = useRef<THREE.Sprite[]>([]);
  const tex = useMemo(() => puffTexture(), []);
  const fade = useRef(0);
  useFrame(({ clock }, delta) => {
    fade.current = THREE.MathUtils.clamp(fade.current + (active ? 1 : -1) * delta * 1.5, 0, 1);
    const t = clock.getElapsedTime();
    refs.current.forEach((s, i) => {
      if (!s) return;
      const p = (t * 0.35 + i / count) % 1;
      s.visible = fade.current > 0.01;
      s.position.set(Math.sin(t * 0.9 + i * 2.1) * spread * p, p * height, Math.cos(t * 0.7 + i * 1.3) * spread * p);
      s.scale.setScalar(size * (0.4 + p * 1.2));
      (s.material as THREE.SpriteMaterial).opacity = opacity * fade.current * Math.sin(p * Math.PI);
    });
  });
  return (
    <group>
      {Array.from({ length: count }).map((_, i) => (
        <sprite
          key={i}
          ref={(el) => {
            if (el) refs.current[i] = el;
          }}
          renderOrder={GLASS_RENDER_ORDER + 3}
        >
          <spriteMaterial map={tex} color={color} transparent depthWrite={false} opacity={0} />
        </sprite>
      ))}
    </group>
  );
};
