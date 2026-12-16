import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { BrassMaterial, Glass, GLASS_RENDER_ORDER } from '../labGlassware';
import { getBrushedMetalMaps } from '../pbr/textures';

/* ============================================================================
 * Shared helpers for the air-pressure scenes (Boyle + atmosphere):
 * canvas textures, bent printed strips, precision dial gauges, kinetic gas.
 * ========================================================================== */

export type V3 = [number, number, number];

export const FONT = '"Google Sans", system-ui, sans-serif';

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

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const smooth = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);

/** Indonesian-formatted number that never uses a Unicode minus. */
export function fmtSigned(v: number, digits = 0) {
  const s = Math.abs(v).toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return v < 0 ? `-${s}` : s;
}

export function canvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  opts: { srgb?: boolean; wrap?: boolean } = {},
) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (ctx) draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = opts.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = opts.wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

export function useCanvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  deps: React.DependencyList,
  opts?: { srgb?: boolean; wrap?: boolean },
) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const tex = useMemo(() => canvasTexture(w, h, draw, opts), deps);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** useMemo for GPU resources: disposes the previous value when deps change and on unmount. */
export function useDisposable<T extends { dispose: () => void }>(factory: () => T, deps: React.DependencyList): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const v = useMemo(factory, deps);
  useEffect(() => () => v.dispose(), [v]);
  return v;
}

/** Height field → tangent-space normal map canvas (tileable). */
export function heightToNormalCanvas(height: Float32Array, w: number, h: number, strength: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const at = (x: number, y: number) => height[((y + h) % h) * w + ((x + w) % w)];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      img.data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((dy / len) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/**
 * A plane bent onto a cylinder surface (for printed scales on round vessels), facing +z.
 * axis 'y': cylinder axis vertical; geometry spans `arc` around and `length` along y.
 * axis 'x': cylinder axis horizontal; geometry spans `length` along x and `arc` around.
 * UVs stay those of the flat plane, so a canvas drawn upright reads correctly from the front.
 */
export function bentPlane(arc: number, length: number, radius: number, axis: 'x' | 'y', segs = 32) {
  const g = axis === 'y' ? new THREE.PlaneGeometry(arc, length, segs, 1) : new THREE.PlaneGeometry(length, arc, 1, segs);
  const p = g.attributes.position as THREE.BufferAttribute;
  const n = g.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    if (axis === 'y') {
      const phi = x / radius;
      p.setXYZ(i, radius * Math.sin(phi), y, radius * Math.cos(phi));
      n.setXYZ(i, Math.sin(phi), 0, Math.cos(phi));
    } else {
      const phi = y / radius;
      p.setXYZ(i, x, radius * Math.sin(phi), radius * Math.cos(phi));
      n.setXYZ(i, 0, Math.sin(phi), Math.cos(phi));
    }
  }
  p.needsUpdate = true;
  n.needsUpdate = true;
  return g;
}

/* ---------------------------------------------------------------------------
 * Materials
 * ------------------------------------------------------------------------- */

export const ChromeMaterial: React.FC<{ roughness?: number; color?: string }> = ({ roughness = 0.1, color = '#eef1f4' }) => (
  <meshPhysicalMaterial color={color} metalness={1} roughness={roughness} clearcoat={0.6} clearcoatRoughness={0.05} />
);

export const RubberMaterial: React.FC<{ color?: string; roughness?: number }> = ({ color = '#1d1f22', roughness = 0.62 }) => (
  <meshPhysicalMaterial color={color} roughness={roughness} metalness={0} clearcoat={0.12} clearcoatRoughness={0.6} />
);

export const PaintedMetal: React.FC<{ color: string; roughness?: number; side?: THREE.Side }> = ({
  color,
  roughness = 0.34,
  side = THREE.FrontSide,
}) => (
  <meshPhysicalMaterial color={color} metalness={0.25} roughness={roughness} clearcoat={1} clearcoatRoughness={0.12} side={side} />
);

export const BrushedSteel: React.FC<{ color?: string; roughness?: number; side?: THREE.Side; repeat?: [number, number] }> = ({
  color = '#d3d8de',
  roughness = 0.26,
  side = THREE.FrontSide,
  repeat = [1, 2],
}) => {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const maps = useMemo(() => getBrushedMetalMaps(repeat), [repeat[0], repeat[1]]);
  return (
    <meshPhysicalMaterial
      color={color}
      metalness={1}
      roughness={roughness}
      roughnessMap={maps.roughnessMap}
      normalMap={maps.normalMap}
      normalScale={new THREE.Vector2(0.3, 0.3)}
      clearcoat={0.2}
      clearcoatRoughness={0.25}
      side={side}
    />
  );
};

/** Varnished wood using the project's wood texture (suspends while loading). */
export const WoodMaterial: React.FC<{ repeat?: [number, number]; color?: string; rotate?: boolean }> = ({
  repeat = [1, 1],
  color = '#ffffff',
  rotate = false,
}) => {
  const src = useTexture(`${import.meta.env.BASE_URL}textures/wood-rough.webp`);
  const tex = useMemo(() => {
    const t = src.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    if (rotate) {
      t.center.set(0.5, 0.5);
      t.rotation = Math.PI / 2;
    }
    t.needsUpdate = true;
    return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, repeat[0], repeat[1], rotate]);
  useEffect(() => () => tex.dispose(), [tex]);
  return <meshPhysicalMaterial map={tex} color={color} roughness={0.48} clearcoat={0.55} clearcoatRoughness={0.25} />;
};

/**
 * Fresnel glass/bubble film like the kit's glass, but with the Fresnel term clamped to [0, 1]
 * (a head-on sphere normal can make 1 - |n.v| slightly negative and pow() return NaN, which bloom
 * then smears across the whole frame).
 */
const safeGlassCache = new Map<string, THREE.MeshPhysicalMaterial>();
export function getSafeGlassMaterial(opacity = 0.08, tint = '#f3f8fb', edge = 0.55, edgeTint = '0.52, 0.66, 0.66') {
  const key = `${opacity}:${tint}:${edge}:${edgeTint}`;
  const hit = safeGlassCache.get(key);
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
      float sgFr = clamp(1.0 - abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0);
      float sgEdge = pow(sgFr, 2.4);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(${edgeTint}), sgEdge * 0.75);
      gl_FragColor.a = clamp(gl_FragColor.a + sgEdge * ${edge.toFixed(3)}, 0.0, 0.9);`,
    );
  };
  m.customProgramCacheKey = () => `air-safe-glass-${edge.toFixed(3)}-${edgeTint}`;
  safeGlassCache.set(key, m);
  return m;
}

export const SafeGlass: React.FC<{ opacity?: number; tint?: string; edge?: number }> = ({ opacity, tint, edge }) => (
  <primitive object={getSafeGlassMaterial(opacity, tint, edge)} attach="material" />
);

/* ---------------------------------------------------------------------------
 * Arrow
 * ------------------------------------------------------------------------- */

export const Arrow3D: React.FC<{ from: V3; dir: V3; length: number; color: string; radius?: number }> = ({
  from,
  dir,
  length,
  color,
  radius = 0.05,
}) => {
  const quat = useMemo(() => {
    const d = new THREE.Vector3(...dir).normalize();
    return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
  }, [dir]);
  const head = Math.min(length * 0.45, radius * 5);
  const shaft = Math.max(0.001, length - head);
  if (length < 0.02) return null;
  return (
    <group position={from} quaternion={quat}>
      <mesh position={[0, shaft / 2, 0]} castShadow>
        <cylinderGeometry args={[radius, radius, shaft, 16]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.3} roughness={0.35} metalness={0.1} />
      </mesh>
      <mesh position={[0, shaft + head / 2, 0]} castShadow>
        <coneGeometry args={[radius * 2.4, head, 20]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.3} roughness={0.35} metalness={0.1} />
      </mesh>
    </group>
  );
};

/* ---------------------------------------------------------------------------
 * Precision dial gauge (Bourdon / aneroid)
 * ------------------------------------------------------------------------- */

export interface DialSpec {
  min: number;
  max: number;
  major: number;
  minor: number;
  unit: string;
  title?: string;
  subtitle?: string;
  redFrom?: number;
  face?: 'white' | 'cream';
  /** Second, inner scale printed in another unit: inner value = value × factor. */
  inner?: { factor: number; major: number; minor: number; unit: string };
}

export function dialAngle(spec: DialSpec, v: number) {
  const t = clamp((v - spec.min) / (spec.max - spec.min), -0.03, 1.03);
  return ((-135 + 270 * t) * Math.PI) / 180;
}

const isMultiple = (v: number, step: number) => Math.abs(v / step - Math.round(v / step)) < 1e-6;

function drawDial(ctx: CanvasRenderingContext2D, S: number, spec: DialSpec) {
  const c = S / 2;
  const R = S / 2;
  const P = (r: number, a: number): [number, number] => [c + r * Math.sin(a), c - r * Math.cos(a)];
  const cream = spec.face === 'cream';
  const g = ctx.createRadialGradient(c, c * 0.8, S * 0.05, c, c, R);
  g.addColorStop(0, cream ? '#fbf5e4' : '#ffffff');
  g.addColorStop(1, cream ? '#e6d8b8' : '#e4e8ec');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const ink = cream ? '#2a1d10' : '#14181d';
  ctx.strokeStyle = ink;
  ctx.lineWidth = S * 0.006;
  ctx.beginPath();
  ctx.arc(c, c, R * 0.95, 0, Math.PI * 2);
  ctx.stroke();

  if (spec.redFrom !== undefined) {
    ctx.strokeStyle = '#c62828';
    ctx.lineWidth = S * 0.028;
    ctx.beginPath();
    ctx.arc(c, c, R * 0.875, dialAngle(spec, spec.redFrom) - Math.PI / 2, dialAngle(spec, spec.max) - Math.PI / 2);
    ctx.stroke();
  }

  // Outer scale
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const n = Math.round((spec.max - spec.min) / spec.minor);
  for (let k = 0; k <= n; k++) {
    const v = spec.min + k * spec.minor;
    const a = dialAngle(spec, v);
    const major = isMultiple(v - spec.min, spec.major) || isMultiple(v, spec.major);
    const half = !major && isMultiple(v, spec.major / 2);
    const r0 = major ? R * 0.76 : half ? R * 0.8 : R * 0.84;
    ctx.lineWidth = major ? S * 0.008 : S * 0.0035;
    const [x0, y0] = P(r0, a);
    const [x1, y1] = P(R * 0.9, a);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    if (major) {
      ctx.font = `600 ${Math.round(S * 0.062)}px ${FONT}`;
      const [tx, ty] = P(R * 0.64, a);
      ctx.fillText(String(Math.round(v)), tx, ty);
    }
  }

  // Inner (secondary) scale
  if (spec.inner) {
    const { factor, major, minor, unit } = spec.inner;
    ctx.strokeStyle = '#8a1c1c';
    ctx.fillStyle = '#8a1c1c';
    const lo = Math.ceil((spec.min * factor) / minor) * minor;
    for (let u = lo; u <= spec.max * factor + 1e-6; u += minor) {
      const a = dialAngle(spec, u / factor);
      const mj = isMultiple(u, major);
      ctx.lineWidth = mj ? S * 0.005 : S * 0.0028;
      const [x0, y0] = P(R * 0.47, a);
      const [x1, y1] = P(mj ? R * 0.54 : R * 0.51, a);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      if (mj) {
        ctx.font = `500 ${Math.round(S * 0.036)}px ${FONT}`;
        const [tx, ty] = P(R * 0.4, a);
        ctx.fillText(String(Math.round(u)), tx, ty);
      }
    }
    ctx.font = `600 ${Math.round(S * 0.034)}px ${FONT}`;
    ctx.fillText(unit, c, c + R * 0.52);
  }

  ctx.fillStyle = ink;
  if (spec.title) {
    ctx.font = `700 ${Math.round(S * 0.05)}px ${FONT}`;
    ctx.fillText(spec.title, c, c - R * 0.3);
  }
  ctx.font = `700 ${Math.round(S * 0.072)}px ${FONT}`;
  ctx.fillText(spec.unit, c, c + R * (spec.inner ? 0.25 : 0.3));
  if (spec.subtitle) {
    ctx.font = `500 ${Math.round(S * 0.032)}px ${FONT}`;
    ctx.fillText(spec.subtitle, c, c + R * (spec.inner ? 0.68 : 0.46));
  }
}

export const DialGauge: React.FC<{
  position?: V3;
  rotation?: V3;
  radius?: number;
  spec: DialSpec;
  value?: number;
  valueRef?: React.MutableRefObject<number>;
  bezel?: 'chrome' | 'brass';
  /** Length of the bottom connection pipe below the hex fitting (0 = none). */
  stem?: number;
}> = ({ position = [0, 0, 0], rotation = [0, 0, 0], radius = 0.5, spec, value, valueRef, bezel = 'chrome', stem = 0 }) => {
  const R = radius;
  const specKey = JSON.stringify(spec);
  const face = useCanvasTexture(1024, 1024, (ctx, w) => drawDial(ctx, w, spec), [specKey]);
  const caseGeo = useDisposable(() => {
    const prof: [number, number][] = [
      [0.001, -0.17 * R],
      [R * 0.9, -0.17 * R],
      [R + 0.03, -0.14 * R],
      [R + 0.045, -0.05 * R],
      [R + 0.05, 0],
      [R + 0.07, 0.01],
      [R + 0.076, 0.05],
      [R + 0.058, 0.078],
      [R + 0.012, 0.072],
      [R - 0.004, 0.002],
    ];
    const g = new THREE.LatheGeometry(
      prof.map(([r, y]) => new THREE.Vector2(r, y)),
      64,
    );
    g.rotateX(Math.PI / 2);
    return g;
  }, [R]);
  const needleGeo = useDisposable(() => {
    const s = new THREE.Shape();
    const w = R * 0.026;
    s.moveTo(-w, -R * 0.2);
    s.lineTo(w, -R * 0.2);
    s.lineTo(w * 0.3, R * 0.84);
    s.lineTo(-w * 0.3, R * 0.84);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: R * 0.012, bevelEnabled: false });
  }, [R]);
  const needle = useRef<THREE.Group>(null);
  const cur = useRef(valueRef ? valueRef.current : value ?? spec.min);

  useFrame((_, dt) => {
    const target = valueRef ? valueRef.current : value ?? spec.min;
    cur.current += (target - cur.current) * smooth(Math.min(dt, 0.05), 7);
    if (needle.current) needle.current.rotation.z = -dialAngle(spec, cur.current);
  });

  const bezelMat = bezel === 'brass' ? <BrassMaterial /> : <ChromeMaterial roughness={0.12} />;

  return (
    <group position={position} rotation={rotation}>
      <mesh geometry={caseGeo} castShadow receiveShadow>
        {bezelMat}
      </mesh>
      <mesh position={[0, 0, 0.002]} receiveShadow>
        <circleGeometry args={[R + 0.002, 72]} />
        <meshStandardMaterial map={face} roughness={0.42} metalness={0} />
      </mesh>
      <group ref={needle} position={[0, 0, 0.018]}>
        <mesh geometry={needleGeo} castShadow>
          <meshStandardMaterial color="#141414" roughness={0.38} metalness={0.4} />
        </mesh>
      </group>
      <mesh position={[0, 0, 0.034]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[R * 0.065, R * 0.075, 0.03, 24]} />
        <ChromeMaterial />
      </mesh>
      <mesh position={[0, 0, 0.062]} renderOrder={GLASS_RENDER_ORDER}>
        <circleGeometry args={[R + 0.014, 72]} />
        <Glass opacity={0.05} edge={0.2} />
      </mesh>
      {stem > 0 && (
        <group position={[0, -(R + 0.07), -0.08 * R]}>
          <mesh position={[0, -0.05, 0]} castShadow>
            <cylinderGeometry args={[0.07, 0.07, 0.1, 6]} />
            <BrassMaterial />
          </mesh>
          <mesh position={[0, -0.1 - stem / 2, 0]} castShadow>
            <cylinderGeometry args={[0.032, 0.032, stem, 14]} />
            <BrassMaterial />
          </mesh>
        </group>
      )}
    </group>
  );
};

/* ---------------------------------------------------------------------------
 * Kinetic gas in a cylinder (local axis +y, floor at y = 0, top at heightRef)
 * ------------------------------------------------------------------------- */

const N2_COLOR = new THREE.Color('#4a82d6');
const O2_COLOR = new THREE.Color('#e0564a');
const FLASH_COLOR = new THREE.Color(2.4, 1.9, 0.9);
const SPARK_COLOR = new THREE.Color(1.8, 1.25, 0.45);
const SPARKS = 48;

export const GasMolecules: React.FC<{
  count: number;
  radius: number;
  heightRef: React.MutableRefObject<number>;
  speed?: number;
  molR?: number;
  /** Receives an exponentially smoothed rate of hits on the moving top (hits per second). */
  rateRef?: React.MutableRefObject<number>;
  seed?: number;
}> = ({ count, radius, heightRef, speed = 1.5, molR = 0.04, rateRef, seed = 7 }) => {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const sparkMesh = useRef<THREE.InstancedMesh>(null);
  const geo = useDisposable(() => new THREE.SphereGeometry(1, 14, 10), []);
  const sparkGeo = useDisposable(() => new THREE.SphereGeometry(1, 10, 8), []);
  const mat = useDisposable(
    () => new THREE.MeshPhysicalMaterial({ roughness: 0.25, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.12 }),
    [],
  );
  const sparkMat = useDisposable(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );

  const sim = useMemo(() => {
    const r = rng(seed);
    const pos = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    const flash = new Float32Array(count);
    const base: THREE.Color[] = [];
    const h0 = Math.max(molR * 3, heightRef.current);
    for (let i = 0; i < count; i++) {
      const rr = (radius - molR) * Math.sqrt(r()) * 0.95;
      const th = r() * Math.PI * 2;
      pos[i * 3] = Math.cos(th) * rr;
      pos[i * 3 + 1] = molR + r() * (h0 - 2 * molR);
      pos[i * 3 + 2] = Math.sin(th) * rr;
      const u = r() * 2 - 1;
      const ph = r() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      vel[i * 3] = s * Math.cos(ph) * speed;
      vel[i * 3 + 1] = u * speed;
      vel[i * 3 + 2] = s * Math.sin(ph) * speed;
      base.push(r() < 0.79 ? N2_COLOR : O2_COLOR);
    }
    return {
      pos,
      vel,
      flash,
      base,
      sparkPos: new Float32Array(SPARKS * 3),
      sparkAge: new Float32Array(SPARKS).fill(1),
      sparkNext: 0,
      rnd: r,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, radius, speed, molR, seed]);

  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const col = useMemo(() => new THREE.Color(), []);

  useLayoutEffect(() => {
    const im = mesh.current;
    const sm = sparkMesh.current;
    if (im) {
      for (let i = 0; i < count; i++) {
        m4.makeScale(molR, molR, molR).setPosition(sim.pos[i * 3], sim.pos[i * 3 + 1], sim.pos[i * 3 + 2]);
        im.setMatrixAt(i, m4);
        im.setColorAt(i, sim.base[i]);
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
    if (sm) {
      m4.makeScale(0, 0, 0);
      col.setRGB(0, 0, 0);
      for (let i = 0; i < SPARKS; i++) {
        sm.setMatrixAt(i, m4);
        sm.setColorAt(i, col);
      }
      sm.instanceMatrix.needsUpdate = true;
      if (sm.instanceColor) sm.instanceColor.needsUpdate = true;
    }
  }, [sim, count, molR, m4, col]);

  useFrame((_, delta) => {
    const im = mesh.current;
    const sm = sparkMesh.current;
    if (!im) return;
    const dt = Math.min(delta, 1 / 30);
    const h = Math.max(molR * 2.5, heightRef.current);
    const lim = radius - molR;
    const { pos, vel, flash, sparkPos, sparkAge } = sim;
    let topHits = 0;
    const spawn = (x: number, y: number, z: number) => {
      if (sim.rnd() > 0.55) return;
      const k = sim.sparkNext;
      sim.sparkNext = (k + 1) % SPARKS;
      sparkPos[k * 3] = x;
      sparkPos[k * 3 + 1] = y;
      sparkPos[k * 3 + 2] = z;
      sparkAge[k] = 0;
    };
    const steps = 2;
    const sdt = dt / steps;
    for (let s = 0; s < steps; s++) {
      for (let i = 0; i < count; i++) {
        const o = i * 3;
        let x = pos[o] + vel[o] * sdt;
        let y = pos[o + 1] + vel[o + 1] * sdt;
        let z = pos[o + 2] + vel[o + 2] * sdt;
        const rr = x * x + z * z;
        if (rr > lim * lim) {
          const r = Math.sqrt(rr);
          const nx = x / r;
          const nz = z / r;
          const vn = vel[o] * nx + vel[o + 2] * nz;
          if (vn > 0) {
            vel[o] -= 2 * vn * nx;
            vel[o + 2] -= 2 * vn * nz;
            flash[i] = 1;
            spawn(nx * radius, y, nz * radius);
          }
          x = nx * lim;
          z = nz * lim;
        }
        if (y < molR) {
          y = molR;
          if (vel[o + 1] < 0) {
            vel[o + 1] = -vel[o + 1];
            flash[i] = 1;
            spawn(x, 0, z);
          }
        }
        if (y > h - molR) {
          y = h - molR;
          if (vel[o + 1] > 0) {
            vel[o + 1] = -vel[o + 1];
            flash[i] = 1;
            topHits++;
            spawn(x, h, z);
          }
        }
        pos[o] = x;
        pos[o + 1] = y;
        pos[o + 2] = z;
      }
    }
    for (let i = 0; i < count; i++) {
      flash[i] = Math.max(0, flash[i] - dt * 5);
      m4.makeScale(molR, molR, molR).setPosition(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
      im.setMatrixAt(i, m4);
      col.copy(sim.base[i]).lerp(FLASH_COLOR, flash[i] * flash[i]);
      im.setColorAt(i, col);
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;

    if (sm) {
      for (let k = 0; k < SPARKS; k++) {
        if (sparkAge[k] < 1) {
          sparkAge[k] = Math.min(1, sparkAge[k] + dt * 4.5);
          const a = sparkAge[k];
          const sc = molR * (0.5 + a * 2);
          m4.makeScale(sc, sc, sc).setPosition(sparkPos[k * 3], sparkPos[k * 3 + 1], sparkPos[k * 3 + 2]);
          col.copy(SPARK_COLOR).multiplyScalar((1 - a) * (1 - a));
        } else {
          m4.makeScale(0, 0, 0);
          col.setRGB(0, 0, 0);
        }
        sm.setMatrixAt(k, m4);
        sm.setColorAt(k, col);
      }
      sm.instanceMatrix.needsUpdate = true;
      if (sm.instanceColor) sm.instanceColor.needsUpdate = true;
    }

    if (rateRef) rateRef.current += (topHits / Math.max(dt, 1e-3) - rateRef.current) * smooth(dt, 0.6);
  });

  return (
    <group>
      <instancedMesh ref={mesh} args={[geo, mat, count]} frustumCulled={false} />
      <instancedMesh ref={sparkMesh} args={[sparkGeo, sparkMat, SPARKS]} frustumCulled={false} renderOrder={GLASS_RENDER_ORDER + 1} />
    </group>
  );
};

/* ---------------------------------------------------------------------------
 * Particles bouncing inside a sphere (density comparisons)
 * ------------------------------------------------------------------------- */

export const SphereParticles: React.FC<{
  max: number;
  active: number;
  radius: number;
  speed: number;
  color: string;
  molR?: number;
  seed?: number;
}> = ({ max, active, radius, speed, color, molR = 0.035, seed = 3 }) => {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geo = useDisposable(() => new THREE.SphereGeometry(1, 12, 9), []);
  const mat = useDisposable(
    () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.15 }),
    [color],
  );
  const sim = useMemo(() => {
    const r = rng(seed);
    const pos = new Float32Array(max * 3);
    const dir = new Float32Array(max * 3);
    for (let i = 0; i < max; i++) {
      let x = 0;
      let y = 0;
      let z = 0;
      do {
        x = r() * 2 - 1;
        y = r() * 2 - 1;
        z = r() * 2 - 1;
      } while (x * x + y * y + z * z > 1);
      pos.set([x * radius * 0.9, y * radius * 0.9, z * radius * 0.9], i * 3);
      const u = r() * 2 - 1;
      const ph = r() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      dir.set([s * Math.cos(ph), u, s * Math.sin(ph)], i * 3);
    }
    return { pos, dir };
  }, [max, radius, seed]);
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const speedRef = useRef(speed);
  speedRef.current = speed;

  useFrame((_, delta) => {
    const im = mesh.current;
    if (!im) return;
    const dt = Math.min(delta, 1 / 30);
    const lim = radius - molR;
    const { pos, dir } = sim;
    const v = speedRef.current;
    for (let i = 0; i < max; i++) {
      const o = i * 3;
      let x = pos[o] + dir[o] * v * dt;
      let y = pos[o + 1] + dir[o + 1] * v * dt;
      let z = pos[o + 2] + dir[o + 2] * v * dt;
      const d2 = x * x + y * y + z * z;
      if (d2 > lim * lim) {
        const d = Math.sqrt(d2);
        const nx = x / d;
        const ny = y / d;
        const nz = z / d;
        const dn = dir[o] * nx + dir[o + 1] * ny + dir[o + 2] * nz;
        if (dn > 0) {
          dir[o] -= 2 * dn * nx;
          dir[o + 1] -= 2 * dn * ny;
          dir[o + 2] -= 2 * dn * nz;
        }
        x = nx * lim;
        y = ny * lim;
        z = nz * lim;
      }
      pos[o] = x;
      pos[o + 1] = y;
      pos[o + 2] = z;
      m4.makeScale(molR, molR, molR).setPosition(x, y, z);
      im.setMatrixAt(i, m4);
    }
    im.count = Math.min(max, Math.max(0, Math.round(active)));
    im.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={mesh} args={[geo, mat, max]} frustumCulled={false} />;
};

/* ---------------------------------------------------------------------------
 * Small backlit LCD that shows a live rate (updated twice a second)
 * ------------------------------------------------------------------------- */

export const RateLcd: React.FC<{
  position: V3;
  rotation?: V3;
  rateRef: React.MutableRefObject<number>;
  caption: string;
}> = ({ position, rotation = [0, 0, 0], rateRef, caption }) => {
  const canvas = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 160;
    return c;
  }, []);
  const tex = useDisposable(() => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, [canvas]);
  const timer = useRef(1);
  const draw = (value: number) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#a9c79a';
    ctx.fillRect(0, 0, 512, 160);
    const g = ctx.createLinearGradient(0, 0, 0, 160);
    g.addColorStop(0, 'rgba(255,255,255,0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 160);
    ctx.fillStyle = '#1a2614';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.font = `700 84px ${FONT}`;
    ctx.fillText(String(Math.round(value)), 470, 70);
    ctx.textAlign = 'left';
    ctx.font = `600 26px ${FONT}`;
    ctx.fillText(caption, 26, 136);
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText('TUMBUKAN/s', 26, 32);
    tex.needsUpdate = true;
  };
  useFrame((_, dt) => {
    timer.current += dt;
    if (timer.current > 0.5) {
      timer.current = 0;
      draw(rateRef.current);
    }
  });
  return (
    <group position={position} rotation={rotation}>
      <RoundedBox args={[1.15, 0.46, 0.14]} radius={0.04} smoothness={3} castShadow receiveShadow>
        <meshPhysicalMaterial color="#2b2f35" roughness={0.45} clearcoat={0.5} clearcoatRoughness={0.3} />
      </RoundedBox>
      <mesh position={[0, 0.01, 0.072]}>
        <planeGeometry args={[1.0, 0.31]} />
        <meshStandardMaterial map={tex} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.22} roughness={0.25} />
      </mesh>
    </group>
  );
};
