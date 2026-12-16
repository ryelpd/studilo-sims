import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { RoundedBox, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import { useAxisDrag } from '../interaction';
import { ScaledFrame, useToFrame } from '../scaledFrame';
import { getGranularMaps } from '../pbr/textures';
import {
  BorosilicateBeaker,
  BrassMaterial,
  BossHead,
  CastIronMaterial,
  Glass,
  GLASS_RENDER_ORDER,
  Hose,
  LIQUID_RENDER_ORDER,
  LiquidMaterial,
  liquidLathe,
  RetortStand,
  Rod,
  SteelMaterial,
  thickLathe,
} from '../labGlassware';
import { getBaro, setBaro, useBaro } from '../../../store/baroStore';
import {
  CAR_MASS_KG,
  FLUIDS,
  fmt,
  fmtPa,
  G,
  hydrostatic,
  jetFromHole,
  manometerDeltaCm,
  pascal,
  TANK,
  uTubeTwoLiquids,
} from '../../../physics/fluidEngine';

/* ============================================================================
 * Modul 2 — Hidrostatis (2A), Bejana berhubungan (2B), Hukum Pascal (2C)
 *
 * Scale: the Torricelli tank, manometer, bejana manifold and hydraulic jack use
 * 1 m = 8 scene units (1 cm = 0.08). The small two-liquid U-tube is drawn at
 * 1 cm = 0.16 units so millimetre differences stay readable; the dam diorama
 * uses 1 scene unit = 10 m.
 * ========================================================================== */

const T = TABLE_TOP_Y;
const S = 8; // scene units per metre
const CM = S / 100; // scene units per centimetre
type V3 = [number, number, number];

function useDispose<O extends { dispose: () => void } | null | undefined>(o: O): O {
  useEffect(
    () => () => {
      o?.dispose();
    },
    [o],
  );
  return o;
}

function rand32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ----------------------------------------------------------------------------
 * Materials
 * ------------------------------------------------------------------------- */

const AluMaterial: React.FC = () => <SteelMaterial color="#c4cad1" roughness={0.34} />;

const ChromeMaterial: React.FC = () => (
  <meshPhysicalMaterial color="#eef2f6" metalness={1} roughness={0.08} clearcoat={0.6} clearcoatRoughness={0.05} />
);

const RubberMaterial: React.FC<{ color?: string }> = ({ color = '#25282c' }) => (
  <meshPhysicalMaterial color={color} roughness={0.8} clearcoat={0.12} clearcoatRoughness={0.6} />
);

const PaintMaterial: React.FC<{ color: string; roughness?: number; metalness?: number }> = ({
  color,
  roughness = 0.36,
  metalness = 0.3,
}) => <meshPhysicalMaterial color={color} metalness={metalness} roughness={roughness} clearcoat={0.85} clearcoatRoughness={0.12} />;

/* ----------------------------------------------------------------------------
 * Canvas textures
 * ------------------------------------------------------------------------- */

/**
 * Printed cm scale for a plane of `planeW` × `planeH` scene units covering minCm..maxCm.
 * `down` puts minCm at the top (depth scales). Caller disposes.
 */
function makeRulerTexture(
  minCm: number,
  maxCm: number,
  planeW: number,
  planeH: number,
  opts: { bg?: string; ink?: string; down?: boolean; labelEvery?: number; abs?: boolean; width?: number; edge?: 'left' | 'right' } = {},
) {
  const W = opts.width ?? 160;
  const H = Math.min(4096, Math.round((W * planeH) / planeW));
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  if (opts.bg) {
    ctx.fillStyle = opts.bg;
    ctx.fillRect(0, 0, W, H);
  } else {
    ctx.clearRect(0, 0, W, H);
  }
  ctx.fillStyle = opts.ink ?? '#1e293b';
  ctx.font = `bold ${Math.round(W * 0.2)}px "Google Sans", system-ui, sans-serif`;
  ctx.textBaseline = 'middle';
  const right = opts.edge === 'right';
  ctx.textAlign = right ? 'right' : 'left';
  const every = opts.labelEvery ?? 10;
  const span = maxCm - minCm;
  for (let v = Math.ceil(minCm); v <= Math.floor(maxCm); v++) {
    const y = opts.down ? ((v - minCm) / span) * H : ((maxCm - v) / span) * H;
    const major = v % 10 === 0;
    const mid = v % 5 === 0;
    const len = major ? W * 0.4 : mid ? W * 0.28 : W * 0.16;
    const th = major ? 3 : 2;
    ctx.fillRect(right ? W - len : 0, y - th / 2, len, th);
    if (v % every === 0) {
      const label = String(opts.abs ? Math.abs(v) : v);
      const ly = Math.min(H - W * 0.12, Math.max(W * 0.12, y));
      ctx.fillText(label, right ? W - len - 6 : len + 6, ly);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

let streakTex: THREE.CanvasTexture | null = null;
/** Bright flow streaks scrolled along water streams. Shared, never disposed. */
function streakTexture() {
  if (streakTex) return streakTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 256, 64);
  const r = rand32(5);
  for (let i = 0; i < 90; i++) {
    const x = r() * 256;
    const y = r() * 64;
    const w = 6 + r() * 40;
    const h = 1 + r() * 4;
    ctx.fillStyle = `rgba(255,255,255,${(0.15 + r() * 0.7).toFixed(2)})`;
    ctx.fillRect(x, y, w, h);
    if (x + w > 256) ctx.fillRect(x - 256, y, w, h);
  }
  streakTex = new THREE.CanvasTexture(c);
  streakTex.wrapS = streakTex.wrapT = THREE.RepeatWrapping;
  streakTex.repeat.set(4, 1);
  streakTex.colorSpace = THREE.SRGBColorSpace;
  return streakTex;
}

function useStreakScroll(rate = 1.6) {
  const tex = useMemo(() => streakTexture(), []);
  useFrame(({ clock }) => {
    tex.offset.x = -((clock.getElapsedTime() * rate) % 1);
  });
  return tex;
}

interface GaugeRange {
  max: number;
  unit: 'kPa' | 'MPa';
  div: number;
}
const GAUGE_RANGES: GaugeRange[] = [
  { max: 1e5, unit: 'kPa', div: 10 },
  { max: 2.5e5, unit: 'kPa', div: 5 },
  { max: 6e5, unit: 'kPa', div: 6 },
  { max: 1e6, unit: 'MPa', div: 10 },
  { max: 2.5e6, unit: 'MPa', div: 5 },
  { max: 6e6, unit: 'MPa', div: 6 },
  { max: 1e7, unit: 'MPa', div: 10 },
  { max: 2.5e7, unit: 'MPa', div: 5 },
  { max: 6e7, unit: 'MPa', div: 6 },
  { max: 1e8, unit: 'MPa', div: 10 },
];
const pickGaugeRange = (pa: number) => GAUGE_RANGES.find((r) => r.max >= pa * 1.08) ?? GAUGE_RANGES[GAUGE_RANGES.length - 1];

function gaugeFaceTexture(r: GaugeRange) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d')!;
  const cx = 256;
  const cy = 256;
  const g = ctx.createRadialGradient(cx, cy - 40, 20, cx, cy, 256);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#dfe4ea');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 256, 0, Math.PI * 2);
  ctx.fill();
  const toCanvas = (deg: number) => ((deg - 90) * Math.PI) / 180;
  // Red over-range band
  ctx.strokeStyle = '#d6332b';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(cx, cy, 200, toCanvas(-135 + 270 * 0.85), toCanvas(135));
  ctx.stroke();
  const minor = r.div * 5;
  ctx.strokeStyle = '#111827';
  for (let i = 0; i <= minor; i++) {
    const a = toCanvas(-135 + (270 * i) / minor);
    const major = i % 5 === 0;
    const r0 = major ? 172 : 190;
    ctx.lineWidth = major ? 6 : 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * 214, cy + Math.sin(a) * 214);
    ctx.stroke();
  }
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 34px "Google Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const scale = r.unit === 'kPa' ? 1e3 : 1e6;
  for (let i = 0; i <= r.div; i++) {
    const a = toCanvas(-135 + (270 * i) / r.div);
    const v = ((r.max / scale) * i) / r.div;
    const txt = String(Number(v.toFixed(2)));
    ctx.fillText(txt, cx + Math.cos(a) * 140, cy + Math.sin(a) * 140);
  }
  ctx.font = 'bold 44px "Google Sans", system-ui, sans-serif';
  ctx.fillText(r.unit, cx, cy + 120);
  ctx.font = '22px "Google Sans", system-ui, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText('MANOMETER HIDROLIK', cx, cy - 92);
  ctx.fillText('KL 1.6', cx, cy + 165);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/* ----------------------------------------------------------------------------
 * Shared pieces
 * ------------------------------------------------------------------------- */

/** Box with the top face removed (liquid bodies seen through a rippling surface). Origin at bottom centre. */
function openTopBox(w: number, h: number, d: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  const idx = Array.from(g.getIndex()!.array);
  idx.splice(12, 6); // +y face
  g.setIndex(idx);
  g.clearGroups();
  g.translate(0, h / 2, 0);
  return g;
}

/** Tube along a curve whose radius is scaled ring-by-ring (`factor` gets the ring centre). */
function streamGeometry(curve: THREE.Curve<THREE.Vector3>, radius: number, segs: number, factor: (p: THREE.Vector3) => number) {
  const radial = 12;
  const g = new THREE.TubeGeometry(curve, segs, radius, radial, false);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const c = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    curve.getPointAt(i / segs, c);
    const f = factor(c);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(f).add(c);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  return g;
}

const pathCurve = (points: V3[]) =>
  new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(...p)),
    false,
    'centripetal',
  );

/** Glass tubing with enough segments for coils and bends. */
const GlassPath: React.FC<{ points: V3[]; radius: number; segments?: number; opacity?: number }> = ({
  points,
  radius,
  segments = 120,
  opacity = 0.1,
}) => {
  const key = JSON.stringify(points);
  const geo = useMemo(
    () => new THREE.TubeGeometry(pathCurve(JSON.parse(key) as V3[]), segments, radius, 18, false),
    [key, radius, segments],
  );
  useDispose(geo);
  return (
    <mesh geometry={geo} renderOrder={GLASS_RENDER_ORDER}>
      <Glass opacity={opacity} />
    </mesh>
  );
};

/** Solid arrow from `origin` along `dir`, `length` long (head included). */
const Arrow: React.FC<{ origin: V3; dir: V3; length: number; color: string; radius?: number }> = ({
  origin,
  dir,
  length,
  color,
  radius = 0.035,
}) => {
  const [dx, dy, dz] = dir;
  const quat = useMemo(
    () => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize()),
    [dx, dy, dz],
  );
  const head = Math.min(length * 0.45, radius * 4.5);
  const shaft = Math.max(0.001, length - head);
  return (
    <group position={origin} quaternion={quat}>
      <mesh position={[0, shaft / 2, 0]} castShadow>
        <cylinderGeometry args={[radius, radius, shaft, 14]} />
        <meshStandardMaterial color={color} roughness={0.35} metalness={0.1} emissive={color} emissiveIntensity={0.2} />
      </mesh>
      <mesh position={[0, shaft + head / 2, 0]} castShadow>
        <coneGeometry args={[radius * 2.5, head, 18]} />
        <meshStandardMaterial color={color} roughness={0.35} metalness={0.1} emissive={color} emissiveIntensity={0.2} />
      </mesh>
    </group>
  );
};

/** Free liquid surface with a gentle procedural ripple. `position` is the centre of the surface. */
const RippleSurface: React.FC<{
  w: number;
  d: number;
  position: V3;
  color: string;
  opacity: number;
  amp: number;
  seg?: [number, number];
}> = ({ w, d, position, color, opacity, amp, seg = [28, 18] }) => {
  const [sx, sz] = seg;
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(w, d, sx, sz);
    g.rotateX(-Math.PI / 2);
    return g;
  }, [w, d, sx, sz]);
  useDispose(geo);
  const base = useMemo(() => Float32Array.from(geo.attributes.position.array as Float32Array), [geo]);
  useFrame(({ clock }) => {
    if (amp <= 0) return;
    const t = clock.getElapsedTime();
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3];
      const z = base[i * 3 + 2];
      p.setY(
        i,
        amp * (Math.sin(x * 5.1 + t * 1.9) * 0.5 + Math.sin(z * 6.3 - t * 1.4 + x * 1.7) * 0.35 + Math.sin((x + z) * 9.7 + t * 3.1) * 0.15),
      );
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
  });
  return (
    <mesh geometry={geo} position={position} renderOrder={LIQUID_RENDER_ORDER + 1} receiveShadow>
      <meshPhysicalMaterial
        color={color}
        transparent
        opacity={Math.min(0.92, opacity + 0.15)}
        roughness={0.04}
        metalness={0}
        clearcoat={1}
        clearcoatRoughness={0.03}
        ior={1.33}
        envMapIntensity={1.25}
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
};

/** Expanding rings on a water surface where a stream lands. */
const LandingRings: React.FC<{ points: V3[] }> = ({ points }) => {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const geo = useMemo(() => {
    const g = new THREE.RingGeometry(0.05, 0.072, 40);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  useDispose(geo);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    refs.current.forEach((m, i) => {
      if (!m) return;
      const life = (t * 1.3 + (i % 2) * 0.5 + Math.floor(i / 2) * 0.17) % 1;
      m.scale.setScalar(1 + life * 5);
      (m.material as THREE.MeshStandardMaterial).opacity = 0.55 * (1 - life);
    });
  });
  return (
    <>
      {points.flatMap((p, k) =>
        [0, 1].map((r) => (
          <mesh
            key={`${k}-${r}`}
            ref={(el) => {
              refs.current[k * 2 + r] = el;
            }}
            geometry={geo}
            position={[p[0], p[1] + 0.006, p[2]]}
            renderOrder={LIQUID_RENDER_ORDER + 2}
          >
            <meshStandardMaterial color="#ffffff" transparent opacity={0} depthWrite={false} roughness={0.2} />
          </mesh>
        )),
      )}
    </>
  );
};

/** Droplets thrown up where streams hit the water (instanced). */
const Splashes: React.FC<{ points: V3[]; color: string; surfaceY: number }> = ({ points, color, surfaceY }) => {
  const N = 16;
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = points.length * N;
  const seeds = useMemo(() => {
    const r = rand32(77);
    return Array.from({ length: count }, (_, i) => ({
      k: Math.floor(i / N),
      a: Math.PI + (r() - 0.5) * 2.8,
      s: 0.3 + r() * 0.9,
      up: 1.0 + r() * 1.3,
      ph: r(),
      sz: 0.6 + r() * 0.7,
    }));
  }, [count]);
  const o = useMemo(() => new THREE.Object3D(), []);
  const tint = useMemo(() => new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.5), [color]);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = clock.getElapsedTime();
    seeds.forEach((d, i) => {
      const p = points[d.k];
      if (!p) return;
      const life = (t * 1.7 + d.ph) % 1;
      const tau = life * 0.42;
      const y = p[1] + d.up * tau - 4.9 * tau * tau;
      o.position.set(p[0] + Math.cos(d.a) * d.s * tau, y, p[2] + Math.sin(d.a) * d.s * tau);
      o.scale.setScalar(y < surfaceY - 0.01 ? 0.0001 : d.sz * (1 - life * 0.5));
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh key={count} ref={ref} args={[undefined, undefined, count]} frustumCulled={false} renderOrder={LIQUID_RENDER_ORDER + 2}>
      <sphereGeometry args={[0.022, 10, 8]} />
      <meshPhysicalMaterial color={tint} transparent opacity={0.8} roughness={0.05} clearcoat={1} envMapIntensity={1.4} />
    </instancedMesh>
  );
};

/** Horizontal dashed line along x. */
const DashedLine: React.FC<{ x0: number; x1: number; y: number; z: number; color?: string; dash?: number }> = ({
  x0,
  x1,
  y,
  z,
  color = '#0f172a',
  dash = 0.12,
}) => {
  const n = Math.max(1, Math.floor(Math.abs(x1 - x0) / (dash * 2)));
  const step = (x1 - x0) / n;
  return (
    <group>
      {Array.from({ length: n }, (_, i) => (
        <mesh key={i} position={[x0 + step * (i + 0.25), y, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.008, 0.008, Math.abs(step) * 0.5, 6]} />
          <meshBasicMaterial color={color} />
        </mesh>
      ))}
    </group>
  );
};

/** Vertical dimension bracket between two heights. */
const DimBracket: React.FC<{ x: number; y0: number; y1: number; z: number; color?: string }> = ({ x, y0, y1, z, color = '#0f172a' }) => {
  if (Math.abs(y1 - y0) < 0.01) return null;
  return (
    <group>
      <mesh position={[x, (y0 + y1) / 2, z]}>
        <cylinderGeometry args={[0.009, 0.009, Math.abs(y1 - y0), 6]} />
        <meshBasicMaterial color={color} />
      </mesh>
      {[y0, y1].map((y) => (
        <mesh key={y} position={[x, y, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.009, 0.009, 0.14, 6]} />
          <meshBasicMaterial color={color} />
        </mesh>
      ))}
    </group>
  );
};

/* ============================================================================
 * 2A — Tekanan hidrostatis: Torricelli tank, probe & U-tube manometer
 * ========================================================================== */

const TK = { x: 0.7, inW: 2.0, inD: 1.6, inH: 3.6, t: 0.06 };
const TK_FLOOR = T + TANK.standHeight * S; // inner floor (top of the glass bottom)
const TK_WATER = TK_FLOOR + TANK.waterHeight * S;
const TK_RIM = TK_FLOOR + TK.inH;
const TK_LEFT = TK.x - TK.inW / 2 - TK.t; // outer face of the drilled wall
const TK_BASE = TK_FLOOR - TK.t; // underside of the glass
const HOLE_Z = [0.45, 0, -0.45] as const;
const HOLE_NAMES = ['A', 'B', 'C'] as const;
const HOLE_R = 0.05;
const NOZZLE_LEN = 0.16;
const JET_X0 = TK_LEFT - NOZZLE_LEN;
const TRAY = { x0: -6.05, x1: -3.15, zH: 1.0, h: 0.3 };
const TRAY_WATER = T + 0.2;
const PROBE = { x: 1.05, z: 0.35, grab: 0.62 };
const MANO = { x: 3.45, z: -0.35, half: 0.28, bendY: T + 0.75, restY: T + 2.55, topY: T + 4.75 };
const TAP = { rodX: 2.35, rodZ: -1.4, y: T + 5.62, spoutX: 0.25, spoutZ: -0.45 };

const GlassTank: React.FC = () => {
  const outerH = TK.inH + TK.t;
  const outerD = TK.inD + 2 * TK.t;
  const outerW = TK.inW + 2 * TK.t;
  const holed = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-outerD / 2, 0);
    s.lineTo(outerD / 2, 0);
    s.lineTo(outerD / 2, outerH);
    s.lineTo(-outerD / 2, outerH);
    s.lineTo(-outerD / 2, 0);
    TANK.holeHeights.forEach((h, i) => {
      const p = new THREE.Path();
      p.absarc(-HOLE_Z[i], TK.t + h * S, HOLE_R, 0, Math.PI * 2, true);
      s.holes.push(p);
    });
    return new THREE.ExtrudeGeometry(s, { depth: TK.t, bevelEnabled: false, curveSegments: 24 });
  }, [outerD, outerH]);
  useDispose(holed);
  const decal = useMemo(() => makeRulerTexture(0, 40, 0.3, 40 * CM, { down: true, ink: '#0f172a', labelEvery: 10, edge: 'right' }), []);
  useDispose(decal);
  const cy = TK_BASE + outerH / 2;
  const frontZ = TK.inD / 2 + TK.t;

  return (
    <group>
      {/* Glass panes */}
      <mesh geometry={holed} position={[TK_LEFT, TK_BASE, 0]} rotation={[0, Math.PI / 2, 0]} renderOrder={GLASS_RENDER_ORDER}>
        <Glass opacity={0.07} />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={s} position={[TK.x, cy, s * (TK.inD / 2 + TK.t / 2)]} renderOrder={GLASS_RENDER_ORDER}>
          <boxGeometry args={[outerW, outerH, TK.t]} />
          <Glass opacity={0.07} />
        </mesh>
      ))}
      <mesh position={[TK.x + TK.inW / 2 + TK.t / 2, cy, 0]} renderOrder={GLASS_RENDER_ORDER}>
        <boxGeometry args={[TK.t, outerH, TK.inD]} />
        <Glass opacity={0.07} />
      </mesh>
      <mesh position={[TK.x, TK_BASE + TK.t / 2, 0]} renderOrder={GLASS_RENDER_ORDER}>
        <boxGeometry args={[TK.inW, TK.t, TK.inD]} />
        <Glass opacity={0.1} />
      </mesh>
      {/* Silicone seams in the inner vertical corners */}
      {[
        [-1, -1],
        [-1, 1],
        [1, -1],
        [1, 1],
      ].map(([sx, sz]) => (
        <mesh key={`${sx}${sz}`} position={[TK.x + sx * (TK.inW / 2 - 0.01), TK_FLOOR + TK.inH / 2, sz * (TK.inD / 2 - 0.01)]}>
          <cylinderGeometry args={[0.014, 0.014, TK.inH, 6]} />
          <meshStandardMaterial color="#1c2126" roughness={0.45} />
        </mesh>
      ))}
      {/* Printed depth scale on the front pane: 0 at the water surface */}
      <mesh position={[TK.x + TK.inW / 2 - 0.22, TK_FLOOR + (40 * CM) / 2, frontZ + 0.004]} renderOrder={GLASS_RENDER_ORDER + 1}>
        <planeGeometry args={[0.3, 40 * CM]} />
        <meshStandardMaterial map={decal} transparent depthWrite={false} roughness={0.5} />
      </mesh>

      {/* Anodised aluminium frame */}
      {[
        [-1, -1],
        [-1, 1],
        [1, -1],
        [1, 1],
      ].map(([sx, sz]) => (
        <RoundedBox
          key={`p${sx}${sz}`}
          args={[0.1, outerH + 0.08, 0.1]}
          radius={0.018}
          smoothness={3}
          position={[TK.x + sx * (outerW / 2 + 0.015), cy + 0.02, sz * (outerD / 2 + 0.015)]}
          castShadow
        >
          <AluMaterial />
        </RoundedBox>
      ))}
      {[1, -1].map((s) => (
        <RoundedBox
          key={`rx${s}`}
          args={[outerW + 0.13, 0.07, 0.08]}
          radius={0.015}
          smoothness={3}
          position={[TK.x, TK_BASE + outerH + 0.035, s * (outerD / 2 + 0.015)]}
          castShadow
        >
          <AluMaterial />
        </RoundedBox>
      ))}
      {[1, -1].map((s) => (
        <RoundedBox
          key={`rz${s}`}
          args={[0.08, 0.07, outerD + 0.13]}
          radius={0.015}
          smoothness={3}
          position={[TK.x + s * (outerW / 2 + 0.015), TK_BASE + outerH + 0.035, 0]}
          castShadow
        >
          <AluMaterial />
        </RoundedBox>
      ))}
      <RoundedBox args={[outerW + 0.22, 0.08, outerD + 0.22]} radius={0.02} smoothness={3} position={[TK.x, TK_BASE - 0.04, 0]} castShadow receiveShadow>
        <AluMaterial />
      </RoundedBox>
    </group>
  );
};

/** Scissor lab jack; `top` is the upper face of the top plate. */
const LabJack: React.FC<{ x: number; z: number; w: number; d: number; top: number }> = ({ x, z, w, d, top }) => {
  const b = T + 0.11;
  const tp = top - 0.11;
  const m = (b + tp) / 2;
  const a = w / 2 - 0.2;
  const sides = [d / 2 - 0.12, -(d / 2 - 0.12)];
  const bars: [number, number, number, number][] = [
    [-a, b, a, m],
    [a, b, -a, m],
    [-a, m, a, tp],
    [a, m, -a, tp],
  ];
  return (
    <group position={[x, 0, z]}>
      <RoundedBox args={[w, 0.08, d]} radius={0.025} smoothness={3} position={[0, T + 0.04, 0]} castShadow receiveShadow>
        <AluMaterial />
      </RoundedBox>
      <RoundedBox args={[w, 0.08, d]} radius={0.025} smoothness={3} position={[0, top - 0.04, 0]} castShadow receiveShadow>
        <AluMaterial />
      </RoundedBox>
      {/* Guide rails */}
      {[T + 0.095, top - 0.095].map((y) =>
        sides.map((sz) => (
          <mesh key={`${y}${sz}`} position={[0, y, sz]} castShadow>
            <boxGeometry args={[w - 0.1, 0.03, 0.06]} />
            <SteelMaterial roughness={0.35} color="#9aa3ad" />
          </mesh>
        )),
      )}
      {sides.map((sz) =>
        bars.map(([x1, y1, x2, y2], i) => (
          <Rod key={`${sz}${i}`} a={[x1, y1, sz + (i % 2 ? 0.035 : -0.035)]} b={[x2, y2, sz + (i % 2 ? 0.035 : -0.035)]} radius={0.028}>
            <SteelMaterial roughness={0.28} />
          </Rod>
        )),
      )}
      {/* Cross pins */}
      {[
        [-a, b],
        [a, b],
        [-a, m],
        [a, m],
        [-a, tp],
        [a, tp],
      ].map(([px, py]) => (
        <Rod key={`${px}${py}`} a={[px, py, -(d / 2 - 0.05)]} b={[px, py, d / 2 - 0.05]} radius={0.022}>
          <SteelMaterial roughness={0.3} color="#aeb6bf" />
        </Rod>
      ))}
      {/* Lead screw and knurled knob */}
      <Rod a={[-a - 0.06, m, 0]} b={[a + 0.42, m, 0]} radius={0.03}>
        <BrassMaterial />
      </Rod>
      <mesh position={[a + 0.48, m, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.13, 0.13, 0.12, 24]} />
        <RubberMaterial color="#1b1d20" />
      </mesh>
    </group>
  );
};

/** Parabolic Torricelli jet: x(t) = x0 - v t, y(t) = y0 - g t^2 / 2 (both scaled by S). */
const WaterJet: React.FC<{ x0: number; y0: number; z: number; speed: number; yEnd: number; color: string }> = ({
  x0,
  y0,
  z,
  speed,
  yEnd,
  color,
}) => {
  const { outer, core } = useMemo(() => {
    const tLand = Math.sqrt((2 * Math.max(0.01, y0 - yEnd)) / (G * S));
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 32; i++) {
      const t = (tLand * i) / 32;
      pts.push(new THREE.Vector3(x0 - speed * t * S, y0 - 0.5 * G * t * t * S, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    // Continuity: the stream thins as it speeds up (r ~ 1/sqrt(v))
    const factor = (p: THREE.Vector3) => {
      const t = (x0 - p.x) / Math.max(1e-3, speed * S);
      return Math.sqrt(speed / Math.hypot(speed, G * t));
    };
    return { outer: streamGeometry(curve, 0.042, 64, factor), core: streamGeometry(curve, 0.02, 64, factor) };
  }, [x0, y0, z, speed, yEnd]);
  useDispose(outer);
  useDispose(core);
  const tex = useStreakScroll(1.8);
  const tint = useMemo(() => new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.55), [color]);
  return (
    <group>
      <mesh geometry={outer} renderOrder={LIQUID_RENDER_ORDER + 1}>
        <meshPhysicalMaterial
          color={tint}
          transparent
          opacity={0.55}
          roughness={0.03}
          clearcoat={1}
          clearcoatRoughness={0.02}
          ior={1.33}
          envMapIntensity={1.6}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={core} renderOrder={LIQUID_RENDER_ORDER + 2}>
        <meshBasicMaterial
          map={tex}
          color={[1.15, 1.3, 1.45]}
          transparent
          opacity={0.5}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
};

const CatchTray: React.FC<{ color: string; opacity: number; active: boolean }> = ({ color, opacity, active }) => {
  const w = TRAY.x1 - TRAY.x0;
  const cx = (TRAY.x0 + TRAY.x1) / 2;
  const d = TRAY.zH * 2;
  const water = useMemo(() => openTopBox(w - 0.08, TRAY_WATER - T - 0.04, d - 0.08), [w, d]);
  useDispose(water);
  return (
    <group>
      <RoundedBox args={[w, 0.04, d]} radius={0.015} smoothness={2} position={[cx, T + 0.02, 0]} receiveShadow castShadow>
        <SteelMaterial roughness={0.3} />
      </RoundedBox>
      {[1, -1].map((s) => (
        <RoundedBox key={`z${s}`} args={[w, TRAY.h, 0.04]} radius={0.015} smoothness={2} position={[cx, T + TRAY.h / 2, s * (TRAY.zH - 0.02)]} castShadow receiveShadow>
          <SteelMaterial roughness={0.3} />
        </RoundedBox>
      ))}
      {[1, -1].map((s) => (
        <RoundedBox key={`x${s}`} args={[0.04, TRAY.h, d]} radius={0.015} smoothness={2} position={[cx + s * (w / 2 - 0.02), T + TRAY.h / 2, 0]} castShadow receiveShadow>
          <SteelMaterial roughness={0.3} />
        </RoundedBox>
      ))}
      <mesh geometry={water} position={[cx, T + 0.04, 0]} renderOrder={LIQUID_RENDER_ORDER}>
        <LiquidMaterial color={color} opacity={opacity * 0.8} />
      </mesh>
      <RippleSurface w={w - 0.08} d={d - 0.08} position={[cx, TRAY_WATER, 0]} color={color} opacity={opacity * 0.8} amp={active ? 0.008 : 0.002} seg={[24, 10]} />
    </group>
  );
};

/** Steel rule lying on the bench; zero at the jet nozzles, increasing toward -x. */
const BenchRuler: React.FC = () => {
  const len = 70 * CM;
  const tex = useMemo(() => makeRulerTexture(0, 70, 0.24, len, { bg: '#e3e7eb', ink: '#111827', labelEvery: 10, width: 120 }), [len]);
  useDispose(tex);
  return (
    <group position={[JET_X0, T, 1.3]}>
      <RoundedBox args={[len + 0.1, 0.014, 0.28]} radius={0.005} smoothness={2} position={[-len / 2, 0.007, 0]} receiveShadow castShadow>
        <SteelMaterial roughness={0.3} />
      </RoundedBox>
      <group rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 0.0155, -len / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[0.24, len]} />
          <meshStandardMaterial map={tex} metalness={0.55} roughness={0.38} />
        </mesh>
      </group>
    </group>
  );
};

const RefillTap: React.FC<{ open: boolean; color: string }> = ({ open, color }) => {
  const handleRef = useRef<THREE.Group>(null);
  const dx = TAP.spoutX - TAP.rodX;
  const dz = TAP.spoutZ - TAP.rodZ;
  const yaw = Math.atan2(-dz, dx);
  const valve: V3 = [TAP.rodX + dx * 0.55, TAP.y, TAP.rodZ + dz * 0.55];
  const spoutTop = TAP.y - 0.3;
  const stream = useMemo(() => {
    const curve = new THREE.LineCurve3(new THREE.Vector3(TAP.spoutX, spoutTop, TAP.spoutZ), new THREE.Vector3(TAP.spoutX, TK_WATER, TAP.spoutZ));
    const v0 = 0.6;
    const factor = (p: THREE.Vector3) => Math.sqrt(v0 / Math.sqrt(v0 * v0 + 2 * G * Math.max(0, (spoutTop - p.y) / S)));
    return { outer: streamGeometry(curve, 0.034, 24, factor), core: streamGeometry(curve, 0.016, 24, factor) };
  }, [spoutTop]);
  useDispose(stream.outer);
  useDispose(stream.core);
  const tex = useStreakScroll(1.8);
  const tint = useMemo(() => new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.55), [color]);
  useFrame((_, dt) => {
    const g = handleRef.current;
    if (!g) return;
    const target = yaw + (open ? 0 : Math.PI / 2);
    g.rotation.y += (target - g.rotation.y) * Math.min(1, dt * 8);
  });
  return (
    <group>
      <RetortStand x={TAP.rodX} z={TAP.rodZ} height={6.0} baseOffsetX={0.35} />
      <BossHead position={[TAP.rodX, TAP.y, TAP.rodZ]} yaw={yaw + Math.PI / 2} />
      <Rod a={[TAP.rodX, TAP.y, TAP.rodZ]} b={[TAP.spoutX, TAP.y, TAP.spoutZ]} radius={0.04}>
        <ChromeMaterial />
      </Rod>
      <mesh position={[TAP.spoutX, TAP.y, TAP.spoutZ]} castShadow>
        <sphereGeometry args={[0.055, 18, 14]} />
        <ChromeMaterial />
      </mesh>
      <Rod a={[TAP.spoutX, TAP.y, TAP.spoutZ]} b={[TAP.spoutX, spoutTop + 0.02, TAP.spoutZ]} radius={0.036}>
        <ChromeMaterial />
      </Rod>
      <mesh position={[TAP.spoutX, spoutTop + 0.03, TAP.spoutZ]} castShadow>
        <cylinderGeometry args={[0.05, 0.05, 0.07, 20]} />
        <SteelMaterial roughness={0.25} />
      </mesh>
      {/* Quarter-turn ball valve */}
      <mesh position={valve} rotation={[0, yaw, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.08, 0.08, 0.22, 6]} />
        <BrassMaterial />
      </mesh>
      <group ref={handleRef} position={[valve[0], valve[1] + 0.1, valve[2]]} rotation={[0, yaw + Math.PI / 2, 0]}>
        <mesh position={[0, 0, 0]} castShadow>
          <cylinderGeometry args={[0.025, 0.025, 0.08, 10]} />
          <SteelMaterial />
        </mesh>
        <RoundedBox args={[0.36, 0.035, 0.07]} radius={0.015} smoothness={2} position={[0.16, 0.04, 0]} castShadow>
          <PaintMaterial color="#c9252b" />
        </RoundedBox>
      </group>
      {/* Supply hose from the mains */}
      <Hose
        points={[
          [TAP.rodX, TAP.y, TAP.rodZ - 0.05],
          [TAP.rodX + 0.05, TAP.y - 0.45, TAP.rodZ - 0.45],
          [TAP.rodX + 0.15, T + 0.9, TAP.rodZ - 1.0],
          [TAP.rodX + 0.25, T + 0.04, TAP.rodZ - 1.5],
        ]}
        radius={0.045}
        color="#3b5d7a"
      />
      {open && (
        <group>
          <mesh geometry={stream.outer} renderOrder={LIQUID_RENDER_ORDER + 1}>
            <meshPhysicalMaterial color={tint} transparent opacity={0.55} roughness={0.03} clearcoat={1} ior={1.33} envMapIntensity={1.6} depthWrite={false} />
          </mesh>
          <mesh geometry={stream.core} renderOrder={LIQUID_RENDER_ORDER + 2}>
            <meshBasicMaterial map={tex} color={[1.1, 1.25, 1.4]} transparent opacity={0.45} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </mesh>
          <LandingRings points={[[TAP.spoutX, TK_WATER, TAP.spoutZ]]} />
        </group>
      )}
    </group>
  );
};

/* Thistle funnel, mouth down (outer [r, y] profile). */
const FUNNEL_OUTER: [number, number][] = [
  [0.25, 0],
  [0.245, 0.06],
  [0.22, 0.18],
  [0.15, 0.3],
  [0.07, 0.38],
  [0.045, 0.45],
  [0.045, 0.88],
];

const PressureProbe: React.FC<{ depthCm: number; showVectors: boolean }> = ({ depthCm, showVectors }) => {
  const y = TK_WATER - depthCm * CM; // membrane height
  const funnel = useMemo(() => thickLathe(FUNNEL_OUTER, 0.022, 40, null, false), []);
  useDispose(funnel);
  const grabDy = useRef(0);
  const onDrag = useCallback((wy: number) => {
    const membrane = wy - grabDy.current;
    const d = THREE.MathUtils.clamp((TK_WATER - membrane) / CM, 0, 40);
    const r = Math.round(d * 2) / 2;
    if (r !== getBaro().probeDepthCm) setBaro({ probeDepthCm: r });
  }, []);
  const drag = useAxisDrag('y', onDrag);
  const toFrame = useToFrame();
  const handlers = {
    ...drag,
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      grabDy.current = toFrame(e.point).y - y;
      drag.onPointerDown(e);
    },
  };
  const bulge = 0.012 + (depthCm / 40) * 0.05;

  const top: V3 = [PROBE.x, y + 0.92, PROBE.z];
  const clipX = TK.x + TK.inW / 2 + TK.t / 2;
  const armX = MANO.x - MANO.half;
  const hosePts: V3[] = [
    top,
    [PROBE.x + 0.04, top[1] + 0.28, PROBE.z],
    [clipX - 0.24, TK_RIM + 0.16, PROBE.z],
    [clipX, TK_RIM + 0.14, PROBE.z - 0.02],
    [clipX + 0.28, TK_RIM + 0.06, PROBE.z - 0.1],
    [armX - 0.1, MANO.topY + 0.55, MANO.z + 0.05],
    [armX, MANO.topY + 0.12, MANO.z],
  ];
  // Arrows sit below the membrane, so keep them clear of the tank floor
  const arrowLen = Math.min(0.18 + (depthCm / 40) * 0.42, y - TK_FLOOR - 0.05);

  return (
    <group>
      <group position={[PROBE.x, y, PROBE.z]}>
        <mesh geometry={funnel} renderOrder={GLASS_RENDER_ORDER}>
          <Glass opacity={0.1} />
        </mesh>
        {/* Latex membrane, pushed inward by the water pressure */}
        <mesh position={[0, 0.012, 0]} scale={[1, bulge / 0.236, 1]} castShadow>
          <sphereGeometry args={[0.236, 32, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshPhysicalMaterial color="#c98c4f" roughness={0.5} clearcoat={0.35} clearcoatRoughness={0.3} transparent opacity={0.92} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.256, 0.02, 10, 40]} />
          <RubberMaterial color="#5b2a1c" />
        </mesh>
        {/* Knurled grip collar — drag handle */}
        <mesh position={[0, PROBE.grab, 0]} castShadow>
          <cylinderGeometry args={[0.075, 0.075, 0.14, 24]} />
          <RubberMaterial color="#1f2328" />
        </mesh>
        <mesh position={[0, 0.9, 0]} castShadow>
          <cylinderGeometry args={[0.062, 0.058, 0.12, 18]} />
          <RubberMaterial color="#b9532c" />
        </mesh>
        <mesh position={[0, 0.4, 0]} {...handlers}>
          <sphereGeometry args={[0.42, 16, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
        {showVectors && depthCm > 0.4 && arrowLen > 0.12 && (
          <group>
            {[-0.5, 0, 0.5].map((a) => (
              <Arrow
                key={a}
                origin={[Math.sin(a) * -(arrowLen + 0.02), -(arrowLen + 0.02) * Math.cos(a), 0]}
                dir={[Math.sin(a), Math.cos(a), 0]}
                length={arrowLen}
                color="#2563eb"
                radius={0.018}
              />
            ))}
          </group>
        )}
      </group>
      <Hose points={hosePts} radius={0.045} color="#b9532c" />
      {/* Spring clip holding the tubing on the rim */}
      <RoundedBox args={[0.16, 0.2, 0.14]} radius={0.02} smoothness={2} position={[clipX, TK_RIM + 0.04, PROBE.z]} castShadow>
        <SteelMaterial roughness={0.3} />
      </RoundedBox>
    </group>
  );
};

const UTubeManometer: React.FC<{ deltaCm: number }> = ({ deltaCm }) => {
  const L = MANO.x - MANO.half;
  const R = MANO.x + MANO.half;
  const glassPts = useMemo<V3[]>(() => {
    const pts: V3[] = [
      [L, MANO.topY, MANO.z],
      [L, MANO.bendY + 0.5, MANO.z],
      [L, MANO.bendY, MANO.z],
    ];
    for (let k = 1; k < 8; k++) {
      const a = (Math.PI * k) / 8;
      pts.push([MANO.x - MANO.half * Math.cos(a), MANO.bendY - MANO.half * Math.sin(a), MANO.z]);
    }
    pts.push([R, MANO.bendY, MANO.z], [R, MANO.bendY + 0.5, MANO.z], [R, MANO.topY, MANO.z]);
    return pts;
  }, [L, R]);
  const unitCyl = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.046, 0.046, 1, 18);
    g.translate(0, 0.5, 0);
    return g;
  }, []);
  useDispose(unitCyl);
  const leftRef = useRef<THREE.Mesh>(null);
  const rightRef = useRef<THREE.Mesh>(null);
  const cur = useRef(deltaCm);
  useFrame((_, dt) => {
    cur.current += (deltaCm - cur.current) * Math.min(1, dt * 4);
    const half = (cur.current * CM) / 2;
    if (leftRef.current) leftRef.current.scale.y = Math.max(0.001, MANO.restY - half - MANO.bendY);
    if (rightRef.current) rightRef.current.scale.y = Math.max(0.001, MANO.restY + half - MANO.bendY);
  });
  const scale = useMemo(() => makeRulerTexture(-25, 25, 0.34, 50 * CM, { bg: '#fbfaf6', ink: '#1f2937', labelEvery: 5, abs: true }), []);
  useDispose(scale);
  const ink = '#c22d2d';
  const half = (deltaCm * CM) / 2;

  return (
    <group>
      <RoundedBox args={[1.3, 0.12, 0.75]} radius={0.03} smoothness={3} position={[MANO.x, T + 0.06, MANO.z - 0.08]} castShadow receiveShadow>
        <CastIronMaterial />
      </RoundedBox>
      <RoundedBox args={[1.0, 4.62, 0.06]} radius={0.02} smoothness={3} position={[MANO.x, T + 0.12 + 2.31, MANO.z - 0.15]} castShadow receiveShadow>
        <meshPhysicalMaterial color="#f3f1ec" roughness={0.55} clearcoat={0.3} />
      </RoundedBox>
      <mesh position={[MANO.x, MANO.restY, MANO.z - 0.115]}>
        <planeGeometry args={[0.34, 50 * CM]} />
        <meshStandardMaterial map={scale} roughness={0.6} />
      </mesh>
      {/* Tube clips */}
      {[MANO.bendY + 0.6, MANO.restY + 0.6, MANO.topY - 0.35].map((cy) =>
        [L, R].map((cx) => (
          <RoundedBox key={`${cy}${cx}`} args={[0.16, 0.06, 0.1]} radius={0.012} smoothness={2} position={[cx, cy, MANO.z - 0.07]} castShadow>
            <SteelMaterial roughness={0.3} />
          </RoundedBox>
        )),
      )}
      <GlassPath points={glassPts} radius={0.066} segments={140} />
      <mesh ref={leftRef} geometry={unitCyl} position={[L, MANO.bendY, MANO.z]} renderOrder={LIQUID_RENDER_ORDER}>
        <LiquidMaterial color={ink} opacity={0.82} roughness={0.08} />
      </mesh>
      <mesh ref={rightRef} geometry={unitCyl} position={[R, MANO.bendY, MANO.z]} renderOrder={LIQUID_RENDER_ORDER}>
        <LiquidMaterial color={ink} opacity={0.82} roughness={0.08} />
      </mesh>
      <mesh position={[MANO.x, MANO.bendY, MANO.z]} rotation={[0, 0, Math.PI]} renderOrder={LIQUID_RENDER_ORDER}>
        <torusGeometry args={[MANO.half, 0.046, 12, 32, Math.PI]} />
        <LiquidMaterial color={ink} opacity={0.82} roughness={0.08} />
      </mesh>
      {/* Open arm cap: dust stopper with vent */}
      <mesh position={[R, MANO.topY + 0.04, MANO.z]} castShadow>
        <cylinderGeometry args={[0.075, 0.065, 0.1, 16]} />
        <RubberMaterial color="#3f4448" />
      </mesh>
      <mesh position={[L, MANO.topY + 0.06, MANO.z]} castShadow>
        <cylinderGeometry args={[0.064, 0.06, 0.16, 16]} />
        <RubberMaterial color="#b9532c" />
      </mesh>
      {deltaCm > 0.3 && (
        <group>
          <DashedLine x0={L - 0.08} x1={R + 0.35} y={MANO.restY - half} z={MANO.z + 0.09} />
          <DashedLine x0={R - 0.08} x1={R + 0.35} y={MANO.restY + half} z={MANO.z + 0.09} />
          <DimBracket x={R + 0.3} y0={MANO.restY - half} y1={MANO.restY + half} z={MANO.z + 0.09} />
        </group>
      )}
    </group>
  );
};

const HydrostaticRig: React.FC = () => {
  const fluidId = useBaro((s) => s.hidroFluid);
  const depthCm = useBaro((s) => s.probeDepthCm);
  const jetsOpen = useBaro((s) => s.jetsOpen);
  const showVectors = useBaro((s) => s.showVectors);
  const fluid = FLUIDS[fluidId];
  const ph = hydrostatic(fluid.density, depthCm / 100);
  const deltaCm = manometerDeltaCm(ph);

  const jets = useMemo(
    () =>
      TANK.holeHeights.map((h, i) => {
        const depth = TANK.waterHeight - h;
        const j = jetFromHole(depth, h + TANK.standHeight);
        const y0 = TK_FLOOR + h * S;
        const tHit = Math.sqrt((2 * (y0 - TRAY_WATER)) / (G * S));
        const land: V3 = [JET_X0 - j.speed * tHit * S, TRAY_WATER, HOLE_Z[i]];
        return { ...j, h, depth, y0, z: HOLE_Z[i], land, name: HOLE_NAMES[i] };
      }),
    [],
  );
  const landings = useMemo(() => jets.map((j) => j.land), [jets]);
  const waterBody = useMemo(() => openTopBox(TK.inW - 0.012, TANK.waterHeight * S, TK.inD - 0.012), []);
  useDispose(waterBody);

  return (
    <group>
      <LabJack x={TK.x} z={0} w={TK.inW + 0.2} d={TK.inD + 0.1} top={TK_BASE - 0.08} />
      <GlassTank />
      <mesh geometry={waterBody} position={[TK.x, TK_FLOOR, 0]} renderOrder={LIQUID_RENDER_ORDER}>
        <LiquidMaterial color={fluid.color} opacity={fluid.opacity} />
      </mesh>
      <RippleSurface
        w={TK.inW - 0.012}
        d={TK.inD - 0.012}
        position={[TK.x, TK_WATER, 0]}
        color={fluid.color}
        opacity={fluid.opacity}
        amp={jetsOpen ? 0.012 : 0.004}
      />

      {/* Brass nozzles with rubber stoppers */}
      {jets.map((j) => (
        <group key={j.name} position={[TK_LEFT, j.y0, j.z]}>
          <mesh position={[-NOZZLE_LEN / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.068, 0.068, NOZZLE_LEN, 24, 1, true]} />
            <meshPhysicalMaterial color="#d6a23e" metalness={1} roughness={0.25} clearcoat={0.25} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[-NOZZLE_LEN / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.046, 0.046, NOZZLE_LEN + 0.01, 20, 1, true]} />
            <meshStandardMaterial color="#5a4114" metalness={0.8} roughness={0.5} side={THREE.BackSide} />
          </mesh>
          <mesh position={[-0.02, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.1, 0.1, 0.04, 6]} />
            <BrassMaterial />
          </mesh>
          <mesh position={[TK.t + 0.02, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.1, 0.1, 0.04, 6]} />
            <BrassMaterial />
          </mesh>
          {!jetsOpen && (
            <mesh position={[-NOZZLE_LEN - 0.03, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.058, 0.044, 0.12, 18]} />
              <RubberMaterial color="#7a2b22" />
            </mesh>
          )}
          <LabLabel position={[-0.5, 0.2, 0]} text={`${j.name}: d = ${fmt(j.depth * 100)} cm`} color="#334155" fontSize={0.13} />
        </group>
      ))}
      {/* Removed stoppers resting on the bench */}
      {jetsOpen &&
        [0, 1, 2].map((i) => (
          <mesh key={i} position={[TK_LEFT - 0.35 - i * 0.2, T + 0.06, 1.05 + (i % 2) * 0.12]} rotation={[Math.PI / 2, 0, 0.3 * i]} castShadow>
            <cylinderGeometry args={[0.058, 0.044, 0.12, 18]} />
            <RubberMaterial color="#7a2b22" />
          </mesh>
        ))}

      {jetsOpen && (
        <group>
          {jets.map((j) => (
            <WaterJet key={j.name} x0={JET_X0} y0={j.y0} z={j.z} speed={j.speed} yEnd={TRAY_WATER} color={fluid.color} />
          ))}
          <Splashes points={landings} color={fluid.color} surfaceY={TRAY_WATER} />
          <LandingRings points={landings} />
          {jets.map((j, i) => (
            <LabLabel
              key={j.name}
              position={[j.land[0], T + 0.75 + i * 0.3, 1.2]}
              text={`x${j.name} = ${fmt(j.range * 100, 1)} cm`}
              color="#0369a1"
              fontSize={0.15}
            />
          ))}
        </group>
      )}
      <CatchTray color={fluid.color} opacity={fluid.opacity} active={jetsOpen} />
      <BenchRuler />
      <RefillTap open={jetsOpen} color={fluid.color} />

      <PressureProbe depthCm={depthCm} showVectors={showVectors} />
      <UTubeManometer deltaCm={deltaCm} />

      <LabLabel
        position={[PROBE.x, TK_WATER - depthCm * CM + 0.15, TK.inD / 2 + 0.55]}
        text={`h = ${fmt(depthCm, 1)} cm   Ph = ${fmtPa(ph)}`}
        color="#1d4ed8"
        fontSize={0.16}
      />
      <LabLabel position={[MANO.x + 0.1, MANO.topY + 0.62, MANO.z]} text={`Selisih manometer: ${fmt(deltaCm, 1)} cm`} color="#b91c1c" fontSize={0.15} />
      <LabLabel
        position={[TK.x, T + 0.32, TK.inD / 2 + 0.75]}
        text={`${fluid.name}, rho = ${fmt(fluid.density)} kg/m3`}
        color="#0f172a"
        fontSize={0.15}
      />
      {!jetsOpen && (
        <LabLabel position={[TK.x, T + 0.62, TK.inD / 2 + 0.75]} text="Geser corong ke atas/bawah untuk mengubah kedalaman" color="#64748b" fontSize={0.12} />
      )}
    </group>
  );
};

/* ----------------------------------------------------------------------------
 * 2A — Dam cross-section diorama (1 scene unit = 10 m)
 * ------------------------------------------------------------------------- */

const DAM = { x0: -6.2, x1: 4.2, zH: 1.9, ground: T + 0.75, heel: -1.6, height: 4.2, water: 3.8, base: 3.4, crest: 0.55 };
const DAM_M_PER_UNIT = 10;
const damFaceX = (yl: number) => DAM.heel + (0.1 * yl) / DAM.height;
const damDownX = (yl: number) => DAM.heel + 0.65 + ((DAM.base - 0.65) * (3.7 - yl)) / 3.7;

const DamDiorama: React.FC = () => {
  const fluidId = useBaro((s) => s.hidroFluid);
  const showVectors = useBaro((s) => s.showVectors);
  const fluid = FLUIDS[fluidId];
  const concrete = useMemo(() => getGranularMaps('#bdb8ad', 0.16, [1, 1]), []);
  const bedrock = useMemo(() => getGranularMaps('#6f747b', 0.55, [6, 1]), []);
  const clay = useMemo(() => getGranularMaps('#8f6d4b', 0.4, [6, 1]), []);
  const silt = useMemo(() => getGranularMaps('#5e4c3b', 0.45, [8, 2]), []);
  const tex = useStreakScroll(0.9);

  const damGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(DAM.base, 0);
    s.lineTo(0.65, 3.7);
    s.lineTo(0.65, DAM.height);
    s.lineTo(0.1, DAM.height);
    s.lineTo(0, 0);
    return new THREE.ExtrudeGeometry(s, { depth: DAM.zH * 2, bevelEnabled: false });
  }, []);
  useDispose(damGeo);
  const resGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(DAM.x0 + 0.06, 0);
    s.lineTo(DAM.heel - 0.005, 0);
    s.lineTo(damFaceX(DAM.water) - 0.005, DAM.water);
    s.lineTo(DAM.x0 + 0.06, DAM.water);
    s.lineTo(DAM.x0 + 0.06, 0);
    return new THREE.ExtrudeGeometry(s, { depth: DAM.zH * 2 - 0.1, bevelEnabled: false });
  }, []);
  useDispose(resGeo);
  const triGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(damFaceX(DAM.water) - 0.03, DAM.water);
    s.lineTo(damFaceX(0) - 0.03, 0);
    s.lineTo(damFaceX(0) - 0.03 - 1.9, 0);
    s.lineTo(damFaceX(DAM.water) - 0.03, DAM.water);
    return new THREE.ShapeGeometry(s);
  }, []);
  useDispose(triGeo);

  const resW = damFaceX(DAM.water) - (DAM.x0 + 0.06);
  const resCx = (damFaceX(DAM.water) + DAM.x0 + 0.06) / 2;
  const tailX0 = DAM.heel + DAM.base + 0.02;
  const tailW = DAM.x1 - 0.05 - tailX0;
  const tailH = 0.22;
  const tailGeo = useMemo(() => openTopBox(tailW, tailH, DAM.zH * 2 - 0.1), [tailW]);
  useDispose(tailGeo);
  const depthsM = [5, 12, 19, 26, 33];
  const fullM = DAM.water * DAM_M_PER_UNIT;
  const arrowZ = DAM.zH - 0.25;
  const crestY = DAM.ground + DAM.height;
  const penStart: V3 = [damDownX(1.3), DAM.ground + 1.3, 0.55];
  const penEnd: V3 = [2.38, DAM.ground + 0.55, 0.55];
  const span = DAM.x1 - DAM.x0;
  const cx = (DAM.x0 + DAM.x1) / 2;

  return (
    <group>
      {/* Plinth and geological strata (cut face toward the viewer) */}
      <RoundedBox args={[span + 0.3, 0.1, DAM.zH * 2 + 0.4]} radius={0.03} smoothness={3} position={[cx, T + 0.05, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial color="#2b2f35" roughness={0.45} clearcoat={0.5} />
      </RoundedBox>
      <mesh position={[cx, T + 0.24, 0]} castShadow receiveShadow>
        <boxGeometry args={[span, 0.28, DAM.zH * 2]} />
        <meshStandardMaterial map={bedrock.map} normalMap={bedrock.normalMap} roughness={0.92} />
      </mesh>
      <mesh position={[cx, T + 0.49, 0]} castShadow receiveShadow>
        <boxGeometry args={[span, 0.22, DAM.zH * 2]} />
        <meshStandardMaterial map={clay.map} normalMap={clay.normalMap} roughness={0.95} />
      </mesh>
      <mesh position={[cx, T + 0.675, 0]} castShadow receiveShadow>
        <boxGeometry args={[span, 0.15, DAM.zH * 2]} />
        <meshStandardMaterial map={silt.map} normalMap={silt.normalMap} roughness={0.97} />
      </mesh>

      {/* Gravity dam */}
      <mesh geometry={damGeo} position={[DAM.heel, DAM.ground, -DAM.zH]} castShadow receiveShadow>
        <meshStandardMaterial map={concrete.map} normalMap={concrete.normalMap} roughnessMap={concrete.roughnessMap} roughness={0.9} />
      </mesh>
      {/* Crest road railings and spillway gate piers */}
      {[DAM.heel + 0.15, DAM.heel + 0.6].map((x) => (
        <group key={x}>
          {Array.from({ length: 11 }, (_, i) => -DAM.zH + 0.05 + i * ((DAM.zH * 2 - 0.1) / 10)).map((z) => (
            <mesh key={z} position={[x, crestY + 0.08, z]} castShadow>
              <cylinderGeometry args={[0.012, 0.012, 0.16, 6]} />
              <SteelMaterial roughness={0.35} />
            </mesh>
          ))}
          <Rod a={[x, crestY + 0.16, -DAM.zH + 0.05]} b={[x, crestY + 0.16, DAM.zH - 0.05]} radius={0.012}>
            <SteelMaterial roughness={0.35} />
          </Rod>
        </group>
      ))}
      {[-1.25, -0.45].map((z) => (
        <RoundedBox key={z} args={[0.55, 0.42, 0.12]} radius={0.02} smoothness={2} position={[DAM.heel + 0.375, crestY + 0.21, z]} castShadow>
          <meshStandardMaterial map={concrete.map} normalMap={concrete.normalMap} roughness={0.9} />
        </RoundedBox>
      ))}
      <mesh position={[DAM.heel + 0.2, crestY + 0.17, -0.85]} castShadow>
        <boxGeometry args={[0.05, 0.3, 0.68]} />
        <PaintMaterial color="#3d5a73" />
      </mesh>

      {/* Intake trash rack, penstock and powerhouse */}
      {Array.from({ length: 7 }, (_, i) => 0.25 + i * 0.1).map((z) => (
        <Rod key={z} a={[damFaceX(0.9) - 0.04, DAM.ground + 0.9, z]} b={[damFaceX(1.6) - 0.04, DAM.ground + 1.6, z]} radius={0.012}>
          <SteelMaterial roughness={0.4} color="#6b7580" />
        </Rod>
      ))}
      <Rod a={penStart} b={penEnd} radius={0.11}>
        <PaintMaterial color="#38506a" />
      </Rod>
      <RoundedBox args={[1.2, 0.9, 1.1]} radius={0.03} smoothness={3} position={[2.95, DAM.ground + 0.45, 0.55]} castShadow receiveShadow>
        <meshStandardMaterial color="#d9d4c7" roughness={0.8} />
      </RoundedBox>
      <RoundedBox args={[1.32, 0.07, 1.22]} radius={0.02} smoothness={2} position={[2.95, DAM.ground + 0.935, 0.55]} castShadow>
        <PaintMaterial color="#5d6b78" roughness={0.6} />
      </RoundedBox>
      {[-0.35, 0, 0.35].map((dx) => (
        <mesh key={dx} position={[2.95 + dx, DAM.ground + 0.62, 1.106]}>
          <boxGeometry args={[0.22, 0.2, 0.01]} />
          <meshPhysicalMaterial color="#1c2733" roughness={0.08} metalness={0.3} clearcoat={1} />
        </mesh>
      ))}

      {/* Reservoir (upstream) behind display glass */}
      <mesh geometry={resGeo} position={[0, DAM.ground, -DAM.zH + 0.05]} renderOrder={LIQUID_RENDER_ORDER}>
        <LiquidMaterial color={fluid.color} opacity={Math.min(0.75, fluid.opacity + 0.15)} />
      </mesh>
      <RippleSurface
        w={resW}
        d={DAM.zH * 2 - 0.1}
        position={[resCx, DAM.ground + DAM.water, 0]}
        color={fluid.color}
        opacity={fluid.opacity}
        amp={0.012}
        seg={[40, 16]}
      />
      {/* Tailwater (downstream) */}
      <mesh geometry={tailGeo} position={[tailX0 + tailW / 2, DAM.ground, 0]} renderOrder={LIQUID_RENDER_ORDER}>
        <LiquidMaterial color={fluid.color} opacity={fluid.opacity} />
      </mesh>
      <RippleSurface w={tailW} d={DAM.zH * 2 - 0.1} position={[tailX0 + tailW / 2, DAM.ground + tailH, 0]} color={fluid.color} opacity={fluid.opacity} amp={0.01} seg={[20, 14]} />
      <mesh position={[3.85, DAM.ground + tailH + 0.008, 0.55]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={LIQUID_RENDER_ORDER + 2}>
        <planeGeometry args={[0.65, 0.5]} />
        <meshStandardMaterial color="#ffffff" alphaMap={tex} transparent opacity={0.75} depthWrite={false} roughness={0.3} />
      </mesh>
      {/* Display glass around the water */}
      {[1, -1].map((s) => (
        <mesh key={`g${s}`} position={[(DAM.x0 + DAM.heel + 0.1) / 2, DAM.ground + (DAM.water + 0.3) / 2 - 0.05, s * (DAM.zH + 0.025)]} renderOrder={GLASS_RENDER_ORDER}>
          <boxGeometry args={[DAM.heel + 0.1 - DAM.x0, DAM.water + 0.4, 0.05]} />
          <Glass opacity={0.06} />
        </mesh>
      ))}
      <mesh position={[DAM.x0 - 0.025, DAM.ground + (DAM.water + 0.3) / 2 - 0.05, 0]} renderOrder={GLASS_RENDER_ORDER}>
        <boxGeometry args={[0.05, DAM.water + 0.4, DAM.zH * 2 + 0.1]} />
        <Glass opacity={0.06} />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={`t${s}`} position={[tailX0 + tailW / 2, DAM.ground + 0.15, s * (DAM.zH + 0.025)]} renderOrder={GLASS_RENDER_ORDER}>
          <boxGeometry args={[tailW + 0.05, 0.4, 0.05]} />
          <Glass opacity={0.06} />
        </mesh>
      ))}
      {[1, -1].map((s) => (
        <RoundedBox
          key={`f${s}`}
          args={[0.08, DAM.water + 0.45, 0.08]}
          radius={0.015}
          smoothness={2}
          position={[DAM.x0 - 0.03, DAM.ground + (DAM.water + 0.45) / 2 - 0.1, s * (DAM.zH + 0.03)]}
          castShadow
        >
          <AluMaterial />
        </RoundedBox>
      ))}
      {[1, -1].map((s) => (
        <RoundedBox
          key={`r${s}`}
          args={[DAM.heel - DAM.x0 + 0.15, 0.06, 0.08]}
          radius={0.015}
          smoothness={2}
          position={[(DAM.x0 + DAM.heel) / 2, DAM.ground + DAM.water + 0.35, s * (DAM.zH + 0.03)]}
          castShadow
        >
          <AluMaterial />
        </RoundedBox>
      ))}

      {/* Hydrostatic pressure on the upstream face: P = rho g h grows linearly with depth */}
      {showVectors && (
        <group>
          <mesh geometry={triGeo} position={[0, DAM.ground, arrowZ - 0.02]} renderOrder={LIQUID_RENDER_ORDER + 2}>
            <meshStandardMaterial color="#ef4444" transparent opacity={0.16} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
          <Rod
            a={[damFaceX(DAM.water) - 0.03, DAM.ground + DAM.water, arrowZ - 0.02]}
            b={[damFaceX(0) - 0.03 - 1.9, DAM.ground, arrowZ - 0.02]}
            radius={0.01}
            castShadow={false}
          >
            <meshBasicMaterial color="#b91c1c" />
          </Rod>
          {depthsM.map((d) => {
            const yl = DAM.water - d / DAM_M_PER_UNIT;
            const tip = damFaceX(yl) - 0.03;
            const len = (1.9 * d) / fullM;
            return <Arrow key={d} origin={[tip - len, DAM.ground + yl, arrowZ]} dir={[1, 0, 0]} length={len} color="#dc2626" radius={0.03} />;
          })}
          {[12, 33].map((d) => {
            const yl = DAM.water - d / DAM_M_PER_UNIT;
            const len = (1.9 * d) / fullM;
            return (
              <LabLabel
                key={d}
                position={[damFaceX(yl) - len - 1.05, DAM.ground + yl, arrowZ + 0.1]}
                text={`h = ${d} m: P = ${fmtPa(hydrostatic(fluid.density, d))}`}
                color="#b91c1c"
                fontSize={0.15}
              />
            );
          })}
        </group>
      )}

      <LabLabel position={[-4.0, DAM.ground + DAM.water + 0.5, 0]} text={`Waduk (hulu): kedalaman ${fmt(fullM)} m`} color="#0369a1" fontSize={0.17} />
      <LabLabel position={[3.1, DAM.ground + 1.45, 0.55]} text="Pipa pesat & rumah turbin (hilir)" color="#334155" fontSize={0.13} />
      <LabLabel position={[0.3, crestY + 0.55, 0]} text="Dasar bendungan lebih tebal: tekanan terbesar di dasar" color="#0f172a" fontSize={0.15} />
    </group>
  );
};

/* ============================================================================
 * 2B — Bejana berhubungan
 * ========================================================================== */

const BJ = { y: T + 0.72, H: 3.7, baseTop: T + 0.22, x0: -4.6, x1: 2.4, mr: 0.14 };

const V_STRAIGHT: [number, number][] = [
  [0.075, 0],
  [0.075, 0.3],
  [0.11, 0.42],
  [0.21, 0.56],
  [0.21, BJ.H - 0.04],
  [0.225, BJ.H],
];
const V_CONE: [number, number][] = [
  [0.075, 0],
  [0.075, 0.3],
  [0.12, 0.45],
  [0.62, BJ.H - 0.05],
  [0.64, BJ.H],
];
const V_BULB: [number, number][] = (() => {
  const pts: [number, number][] = [
    [0.075, 0],
    [0.075, 0.35],
    [0.13, 0.5],
    [0.13, 0.95],
  ];
  const yc = 1.75;
  const R = 0.52;
  const d = Math.asin(0.13 / R);
  for (let k = 0; k <= 18; k++) {
    const th = -Math.PI / 2 + d + ((Math.PI - 2 * d) * k) / 18;
    pts.push([R * Math.cos(th), yc + R * Math.sin(th)]);
  }
  pts.push([0.13, BJ.H - 0.35], [0.2, BJ.H - 0.1], [0.24, BJ.H]);
  return pts;
})();
const V_SLANT: V3[] = (() => {
  const pts: V3[] = [
    [0, 0, 0],
    [0, 0.3, 0],
    [-0.06, 0.55, 0],
  ];
  const tan = Math.tan((27 * Math.PI) / 180);
  for (let k = 1; k <= 6; k++) {
    const y = 0.55 + ((BJ.H - 0.55) * k) / 6;
    pts.push([-0.06 - (y - 0.55) * tan, y, 0]);
  }
  return pts;
})();
const V_SPIRAL: V3[] = (() => {
  const R = 0.3;
  const y0 = 0.5;
  const pitch = 0.6;
  const turns = 3;
  const pts: V3[] = [
    [0, 0, 0],
    [0, 0.25, 0],
  ];
  const n = turns * 24;
  for (let k = 0; k <= n; k++) {
    const th = (Math.PI * 2 * turns * k) / n;
    pts.push([-R + R * Math.cos(th), y0 + (pitch * th) / (Math.PI * 2), R * Math.sin(th)]);
  }
  const yEnd = y0 + pitch * turns;
  pts.push([0, yEnd + 0.3, 0], [0, BJ.H, 0]);
  return pts;
})();

const VESSEL_X = { slant: -4.25, straight: -2.75, spiral: -1.15, bulb: 0.45, cone: 2.0 };

const LatheVessel: React.FC<{ x: number; outer: [number, number][]; level: number; color: string; opacity: number }> = ({
  x,
  outer,
  level,
  color,
  opacity,
}) => {
  const wall = useMemo(() => thickLathe(outer, 0.028, 48, null, false), [outer]);
  useDispose(wall);
  const inner = useMemo(() => outer.map(([r, y]) => [y, Math.max(0.01, r - 0.03)] as [number, number]), [outer]);
  const liq = useMemo(() => liquidLathe(inner, 0, level, 40), [inner, level]);
  useDispose(liq);
  return (
    <group position={[x, BJ.y, 0]}>
      <mesh geometry={liq} renderOrder={LIQUID_RENDER_ORDER}>
        <LiquidMaterial color={color} opacity={opacity} />
      </mesh>
      <mesh geometry={wall} renderOrder={GLASS_RENDER_ORDER}>
        <Glass opacity={0.08} />
      </mesh>
    </group>
  );
};

/** Liquid filling a tube path up to the horizontal plane y = level, with a flat elliptical free surface. */
function liquidInPath(points: V3[], radius: number, level: number) {
  const pts = pathCurve(points).getSpacedPoints(320);
  let k = pts.findIndex((p) => p.y >= level);
  let sub: THREE.Vector3[];
  if (k === -1) {
    sub = pts;
    k = pts.length;
  } else if (k === 0) {
    return null;
  } else {
    const a = pts[k - 1];
    const b = pts[k];
    const f = (level - a.y) / Math.max(1e-6, b.y - a.y);
    sub = [...pts.slice(0, k), a.clone().lerp(b, f)];
  }
  if (sub.length < 2) return null;
  const radial = 14;
  const segs = Math.max(4, sub.length - 1);
  const curve = new THREE.CatmullRomCurve3(sub);
  const tube = new THREE.TubeGeometry(curve, segs, radius, radial, false);
  const pos = tube.attributes.position as THREE.BufferAttribute;
  const tan = curve.getTangentAt(1);
  const end = sub[sub.length - 1];
  const ring: THREE.Vector3[] = [];
  const v = new THREE.Vector3();
  for (let j = 0; j <= radial; j++) {
    const idx = segs * (radial + 1) + j;
    v.fromBufferAttribute(pos, idx);
    if (Math.abs(tan.y) > 0.12) {
      const s = THREE.MathUtils.clamp((end.y - v.y) / tan.y, -radius * 3, radius * 3);
      v.addScaledVector(tan, s);
    }
    pos.setXYZ(idx, v.x, v.y, v.z);
    ring.push(v.clone());
  }
  pos.needsUpdate = true;
  const capPos: number[] = [end.x, end.y, end.z];
  ring.forEach((p) => capPos.push(p.x, p.y, p.z));
  const capIdx: number[] = [];
  for (let j = 0; j < radial; j++) capIdx.push(0, j + 1, j + 2);
  const cap = new THREE.BufferGeometry();
  cap.setAttribute('position', new THREE.Float32BufferAttribute(capPos, 3));
  cap.setIndex(capIdx);
  cap.computeVertexNormals();
  return { tube, cap };
}

const PathVessel: React.FC<{ x: number; points: V3[]; radius: number; level: number; color: string; opacity: number; segments?: number }> = ({
  x,
  points,
  radius,
  level,
  color,
  opacity,
  segments = 200,
}) => {
  const liq = useMemo(() => liquidInPath(points, radius - 0.028, level), [points, radius, level]);
  useEffect(
    () => () => {
      liq?.tube.dispose();
      liq?.cap.dispose();
    },
    [liq],
  );
  const lip = useMemo(() => {
    const a = new THREE.Vector3(...points[points.length - 2]);
    const b = new THREE.Vector3(...points[points.length - 1]);
    const dir = b.clone().sub(a).normalize();
    return { pos: [b.x, b.y, b.z] as V3, quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir) };
  }, [points]);
  return (
    <group position={[x, BJ.y, 0]}>
      {liq && (
        <>
          <mesh geometry={liq.tube} renderOrder={LIQUID_RENDER_ORDER}>
            <LiquidMaterial color={color} opacity={opacity} />
          </mesh>
          <mesh geometry={liq.cap} renderOrder={LIQUID_RENDER_ORDER}>
            <LiquidMaterial color={color} opacity={opacity} />
          </mesh>
        </>
      )}
      <GlassPath points={points} radius={radius} segments={segments} opacity={0.09} />
      <mesh position={lip.pos} quaternion={lip.quat} renderOrder={GLASS_RENDER_ORDER}>
        <torusGeometry args={[radius, 0.018, 8, 28]} />
        <Glass opacity={0.14} />
      </mesh>
    </group>
  );
};

const BejanaSatu: React.FC = () => {
  const fluidId = useBaro((s) => s.hidroFluid);
  const fill = useBaro((s) => s.bejanaFill);
  const fluid = FLUIDS[fluidId];
  const level = 0.35 + THREE.MathUtils.clamp(fill, 0, 1) * (BJ.H - 0.62);
  const levelY = BJ.y + level;
  const heightCm = (levelY - BJ.baseTop) / CM;

  const woodSrc = useTexture(`${import.meta.env.BASE_URL}textures/wood-rough.webp`);
  const wood = useMemo(() => {
    const t = woodSrc.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2.2, 0.45);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  }, [woodSrc]);
  useDispose(wood);

  const len = BJ.x1 - BJ.x0;
  const mcx = (BJ.x0 + BJ.x1) / 2;
  const laserX = 3.35;
  const beamX0 = -6.25;
  const beamLen = laserX - 0.14 - beamX0;
  const labels: [number, string][] = [
    [VESSEL_X.slant, 'Miring'],
    [VESSEL_X.straight, 'Lurus'],
    [VESSEL_X.spiral, 'Spiral'],
    [VESSEL_X.bulb, 'Bola'],
    [VESSEL_X.cone, 'Corong'],
  ];

  return (
    <group>
      {/* Wooden plinth */}
      <RoundedBox args={[8.0, 0.22, 1.7]} radius={0.04} smoothness={3} position={[-1.1, T + 0.11, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial map={wood} color="#9b7653" roughness={0.55} clearcoat={0.55} clearcoatRoughness={0.25} />
      </RoundedBox>
      {/* Saddle supports with rubber pads */}
      {[-3.5, -0.35, 1.25].map((sx) => (
        <group key={sx}>
          <RoundedBox args={[0.3, BJ.y - BJ.mr - BJ.baseTop, 0.36]} radius={0.03} smoothness={2} position={[sx, (BJ.y - BJ.mr + BJ.baseTop) / 2, 0]} castShadow receiveShadow>
            <CastIronMaterial />
          </RoundedBox>
          <mesh position={[sx, BJ.y - BJ.mr - 0.005, 0]} castShadow>
            <boxGeometry args={[0.32, 0.03, 0.3]} />
            <RubberMaterial />
          </mesh>
        </group>
      ))}

      {/* Horizontal connecting manifold */}
      <mesh position={[mcx, BJ.y, 0]} rotation={[0, 0, Math.PI / 2]} renderOrder={LIQUID_RENDER_ORDER}>
        <cylinderGeometry args={[BJ.mr - 0.03, BJ.mr - 0.03, len, 24]} />
        <LiquidMaterial color={fluid.color} opacity={fluid.opacity} />
      </mesh>
      <mesh position={[mcx, BJ.y, 0]} rotation={[0, 0, Math.PI / 2]} renderOrder={GLASS_RENDER_ORDER}>
        <cylinderGeometry args={[BJ.mr, BJ.mr, len, 32, 1, true]} />
        <Glass opacity={0.09} />
      </mesh>
      <mesh position={[BJ.x1, BJ.y, 0]} rotation={[0, 0, -Math.PI / 2]} renderOrder={GLASS_RENDER_ORDER}>
        <sphereGeometry args={[BJ.mr, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <Glass opacity={0.09} />
      </mesh>
      {/* Drain stopcock */}
      <mesh position={[BJ.x0 - 0.12, BJ.y, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.09, 0.11, 0.24, 20]} />
        <BrassMaterial />
      </mesh>
      <mesh position={[BJ.x0 - 0.12, BJ.y + 0.16, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <boxGeometry args={[0.06, 0.32, 0.05]} />
        <PaintMaterial color="#1f2937" />
      </mesh>
      <mesh position={[BJ.x0 - 0.3, BJ.y - 0.06, 0]} rotation={[0, 0, Math.PI / 2 + 0.6]} castShadow>
        <cylinderGeometry args={[0.035, 0.04, 0.2, 14]} />
        <BrassMaterial />
      </mesh>

      {/* The five vessels: one free surface at the same height everywhere */}
      <PathVessel x={VESSEL_X.slant} points={V_SLANT} radius={0.16} level={level} color={fluid.color} opacity={fluid.opacity} segments={120} />
      <LatheVessel x={VESSEL_X.straight} outer={V_STRAIGHT} level={level} color={fluid.color} opacity={fluid.opacity} />
      <PathVessel x={VESSEL_X.spiral} points={V_SPIRAL} radius={0.07} level={level} color={fluid.color} opacity={fluid.opacity} segments={360} />
      <LatheVessel x={VESSEL_X.bulb} outer={V_BULB} level={level} color={fluid.color} opacity={fluid.opacity} />
      <LatheVessel x={VESSEL_X.cone} outer={V_CONE} level={level} color={fluid.color} opacity={fluid.opacity} />

      {/* Line laser on a sliding stand marks the common level */}
      <RoundedBox args={[0.8, 0.08, 0.7]} radius={0.02} smoothness={2} position={[laserX + 0.15, T + 0.04, 0]} castShadow receiveShadow>
        <CastIronMaterial />
      </RoundedBox>
      <Rod a={[laserX + 0.25, T + 0.08, 0]} b={[laserX + 0.25, T + 4.75, 0]} radius={0.035}>
        <SteelMaterial roughness={0.2} />
      </Rod>
      <group position={[laserX, levelY, 0]}>
        <RoundedBox args={[0.28, 0.2, 0.22]} radius={0.03} smoothness={3} castShadow>
          <PaintMaterial color="#e5b80b" roughness={0.45} metalness={0.1} />
        </RoundedBox>
        <mesh position={[-0.145, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.04, 0.04, 0.02, 16]} />
          <meshPhysicalMaterial color="#300606" roughness={0.05} clearcoat={1} />
        </mesh>
        <BossHead position={[0.25, 0, 0]} yaw={Math.PI / 2} />
      </group>
      <mesh position={[beamX0 + beamLen / 2, levelY, 0]} rotation={[0, 0, Math.PI / 2]} renderOrder={GLASS_RENDER_ORDER + 2}>
        <cylinderGeometry args={[0.006, 0.006, beamLen, 6]} />
        <meshBasicMaterial color={[3.2, 0.3, 0.25]} transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh position={[beamX0 + beamLen / 2, levelY, 0]} rotation={[0, 0, Math.PI / 2]} renderOrder={GLASS_RENDER_ORDER + 2}>
        <cylinderGeometry args={[0.022, 0.022, beamLen, 8]} />
        <meshBasicMaterial color={[1.2, 0.08, 0.06]} transparent opacity={0.18} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>

      {labels.map(([x, t]) => (
        <LabLabel key={t} position={[x, T + 0.45, 1.0]} text={t} color="#334155" fontSize={0.15} />
      ))}
      <LabLabel position={[laserX, levelY + 0.38, 0]} text={`h = ${fmt(heightCm, 1)} cm`} color="#b91c1c" fontSize={0.16} />
      <LabLabel position={[-1.1, T + 4.95, 0]} text="Permukaan zat cair sama tinggi di semua bejana" color="#0f172a" fontSize={0.18} />
    </group>
  );
};

/* U-tube with water and oil, drawn at 1 cm = 0.16 units. */
const UB = { x: -0.6, half: 0.6, bendY: T + 0.95, armCm: 27, L0: 13, k: 0.16, r: 0.11 };

const BejanaDua: React.FC = () => {
  const oilCm = useBaro((s) => s.oilColumnCm);
  const ho = THREE.MathUtils.clamp(oilCm, 0, 15);
  const { waterAboveInterfaceCm: hw, levelDifferenceCm: dh } = uTubeTwoLiquids(ho);
  const water = FLUIDS.air;
  const oil = FLUIDS.minyak;
  const L = UB.x - UB.half;
  const R = UB.x + UB.half;
  const yI = UB.bendY + (UB.L0 - hw / 2) * UB.k; // oil/water interface (right arm)
  const yW = UB.bendY + (UB.L0 + hw / 2) * UB.k; // water surface (left arm)
  const yO = yI + ho * UB.k; // oil surface (right arm)
  const top = UB.bendY + UB.armCm * UB.k;
  const lr = UB.r - 0.026;

  const glassPts = useMemo<V3[]>(() => {
    const pts: V3[] = [
      [L, top, 0],
      [L, UB.bendY + 0.8, 0],
      [L, UB.bendY, 0],
    ];
    for (let k = 1; k < 10; k++) {
      const a = (Math.PI * k) / 10;
      pts.push([UB.x - UB.half * Math.cos(a), UB.bendY - UB.half * Math.sin(a), 0]);
    }
    pts.push([R, UB.bendY, 0], [R, UB.bendY + 0.8, 0], [R, top, 0]);
    return pts;
  }, [L, R, top]);
  const scale = useMemo(() => makeRulerTexture(0, UB.armCm, 0.46, UB.armCm * UB.k, { bg: '#fbfaf6', ink: '#1f2937', labelEvery: 5 }), []);
  useDispose(scale);

  const col = (y0: number, y1: number, color: string, opacity: number, x: number, key: string) =>
    y1 - y0 > 0.002 ? (
      <mesh key={key} position={[x, (y0 + y1) / 2, 0]} renderOrder={LIQUID_RENDER_ORDER}>
        <cylinderGeometry args={[lr, lr, y1 - y0, 22]} />
        <LiquidMaterial color={color} opacity={opacity} />
      </mesh>
    ) : null;

  return (
    <group>
      {/* Stand and scale board */}
      <RoundedBox args={[2.5, 0.12, 0.95]} radius={0.03} smoothness={3} position={[UB.x, T + 0.06, -0.1]} castShadow receiveShadow>
        <CastIronMaterial />
      </RoundedBox>
      <RoundedBox args={[2.0, top - T + 0.15, 0.06]} radius={0.02} smoothness={3} position={[UB.x, (top + T) / 2 + 0.1, -0.28]} castShadow receiveShadow>
        <meshPhysicalMaterial color="#f3f1ec" roughness={0.55} clearcoat={0.3} />
      </RoundedBox>
      <mesh position={[UB.x, UB.bendY + (UB.armCm * UB.k) / 2, -0.245]}>
        <planeGeometry args={[0.46, UB.armCm * UB.k]} />
        <meshStandardMaterial map={scale} roughness={0.6} />
      </mesh>
      {[UB.bendY + 0.9, UB.bendY + 3.3].map((cy) =>
        [L, R].map((cx) => (
          <RoundedBox key={`${cy}${cx}`} args={[0.3, 0.07, 0.2]} radius={0.015} smoothness={2} position={[cx, cy, -0.14]} castShadow>
            <SteelMaterial roughness={0.3} />
          </RoundedBox>
        )),
      )}

      {/* Liquids */}
      <mesh position={[UB.x, UB.bendY, 0]} rotation={[0, 0, Math.PI]} renderOrder={LIQUID_RENDER_ORDER}>
        <torusGeometry args={[UB.half, lr, 14, 40, Math.PI]} />
        <LiquidMaterial color={water.color} opacity={water.opacity + 0.15} />
      </mesh>
      {col(UB.bendY, yW, water.color, water.opacity + 0.15, L, 'wl')}
      {col(UB.bendY, yI, water.color, water.opacity + 0.15, R, 'wr')}
      {col(yI, yO, oil.color, 0.8, R, 'oil')}
      {ho > 0.05 && (
        <mesh position={[R, yI, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={LIQUID_RENDER_ORDER + 1}>
          <torusGeometry args={[lr, 0.008, 6, 28]} />
          <meshStandardMaterial color="#7c5a12" roughness={0.4} />
        </mesh>
      )}
      <GlassPath points={glassPts} radius={UB.r} segments={160} opacity={0.09} />

      {/* Reference lines */}
      <DashedLine x0={L - 0.32} x1={R + 0.32} y={yI} z={0.16} color="#1e293b" />
      <LabLabel position={[L - 0.48, yI, 0.12]} text="A" color="#1e293b" fontSize={0.2} />
      <LabLabel position={[R + 0.48, yI, 0.12]} text="B" color="#1e293b" fontSize={0.2} />
      {ho > 0.05 && (
        <group>
          <DashedLine x0={L - 0.15} x1={R + 0.75} y={yW} z={0.16} color="#0369a1" />
          <DashedLine x0={R - 0.15} x1={R + 0.75} y={yO} z={0.16} color="#a16207" />
          <DimBracket x={L - 0.25} y0={yI} y1={yW} z={0.16} color="#0369a1" />
          <DimBracket x={R + 0.28} y0={yI} y1={yO} z={0.16} color="#a16207" />
          <DimBracket x={R + 0.7} y0={yW} y1={yO} z={0.16} color="#b91c1c" />
          <LabLabel position={[L - 1.15, (yI + yW) / 2, 0.12]} text={`air: ${fmt(hw, 1)} cm`} color="#0369a1" fontSize={0.16} />
          <LabLabel position={[R + 1.55, (yI + yO) / 2 - 0.2, 0.12]} text={`minyak: ${fmt(ho, 1)} cm`} color="#a16207" fontSize={0.16} />
          <LabLabel position={[R + 1.55, yO + 0.3, 0.12]} text={`selisih = ${fmt(dh, 1)} cm`} color="#b91c1c" fontSize={0.16} />
        </group>
      )}
      <LabLabel
        position={[UB.x, top + 0.38, 0]}
        text="PA = PB:  rho minyak x h minyak = rho air x h air"
        color="#0f172a"
        fontSize={0.17}
      />

      {/* Oil to pour, waiting on the bench */}
      <BorosilicateBeaker position={[1.9, T, 0.7]} radius={0.42} height={0.9} maxMl={100} fillFraction={0.5} liquidColor={oil.color} liquidOpacity={0.78} />
      <LabLabel position={[1.9, T + 1.2, 0.7]} text={`minyak goreng, rho = ${fmt(oil.density)} kg/m3`} color="#a16207" fontSize={0.13} />
    </group>
  );
};

/* ============================================================================
 * 2C — Hukum Pascal: hydraulic car jack
 * ========================================================================== */

const PJ = { x0: -2.65, x1: 2.75, xs: -1.55, xl: 1.35, top: T + 0.53 };
const PIV = { x: PJ.xs + 0.6, y: T + 2.35 };
const LEVER_L = 2.4;
const HANDLE_R = LEVER_L + 0.2;
const LINK_A = 0.6;
const PHI0 = 0.42;
const PHI_MIN = -0.22;
const ROD_LEN = 1.25;
const SMALL_H = 1.3;
const LARGE_H = 1.5;
const RAM_LEN = 1.5;
const OIL0 = 0.3;
const WIN = 1.3; // cut-away window angle (rad), centred on +z
const OIL_COLOR = '#d08a16';

const pistonRadius = (areaCm2: number, min: number, max: number) =>
  THREE.MathUtils.clamp(Math.sqrt(Math.max(0.01, areaCm2) / Math.PI) * 0.05, min, max);

/** Steel cylinder barrel with a glass window on the +z side; origin at its base. */
const CutawayBarrel: React.FC<{ r: number; wall: number; h: number }> = ({ r, wall, h }) => {
  const ro = r + wall;
  return (
    <group>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[ro, ro, h, 48, 1, true, WIN / 2, Math.PI * 2 - WIN]} />
        <SteelMaterial roughness={0.24} color="#c9d0d7" />
      </mesh>
      <mesh position={[0, h / 2, 0]}>
        <cylinderGeometry args={[r + 0.004, r + 0.004, h, 48, 1, true, WIN / 2, Math.PI * 2 - WIN]} />
        <meshStandardMaterial color="#6d757e" metalness={0.9} roughness={0.35} side={THREE.BackSide} />
      </mesh>
      <mesh position={[0, h / 2, 0]} renderOrder={GLASS_RENDER_ORDER}>
        <cylinderGeometry args={[ro - wall * 0.4, ro - wall * 0.4, h - 0.16, 32, 1, true, -WIN / 2, WIN]} />
        <Glass opacity={0.08} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[Math.sin((s * WIN) / 2) * (r + wall / 2), h / 2, Math.cos((s * WIN) / 2) * (r + wall / 2)]} rotation={[0, (s * WIN) / 2, 0]} castShadow>
          <boxGeometry args={[wall * 1.05, h, wall * 1.05]} />
          <SteelMaterial roughness={0.24} color="#c9d0d7" />
        </mesh>
      ))}
      {[0.06, h - 0.06].map((y) => (
        <mesh key={y} position={[0, y, 0]} castShadow>
          <cylinderGeometry args={[ro + 0.045, ro + 0.045, 0.12, 48]} />
          <SteelMaterial roughness={0.22} />
        </mesh>
      ))}
      {Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2 + Math.PI / 8).map((a) => (
        <mesh key={a} position={[Math.sin(a) * (ro + 0.02), h + 0.005, Math.cos(a) * (ro + 0.02)]} castShadow>
          <cylinderGeometry args={[0.025, 0.025, 0.03, 6]} />
          <SteelMaterial roughness={0.3} color="#8e979f" />
        </mesh>
      ))}
    </group>
  );
};

const MiniCar: React.FC<{ paint?: string }> = ({ paint = '#a8121b' }) => {
  const geos = useMemo(() => {
    const body = new THREE.Shape();
    body.moveTo(-0.95, 0.14);
    body.quadraticCurveTo(-1.02, 0.15, -1.01, 0.24);
    body.lineTo(-1.0, 0.38);
    body.quadraticCurveTo(-0.99, 0.47, -0.88, 0.47);
    body.lineTo(0.45, 0.47);
    body.quadraticCurveTo(0.9, 0.46, 0.98, 0.38);
    body.quadraticCurveTo(1.02, 0.32, 1.01, 0.24);
    body.quadraticCurveTo(1.0, 0.15, 0.94, 0.14);
    body.absarc(0.62, 0.14, 0.29, 0, Math.PI, false);
    body.absarc(-0.62, 0.14, 0.29, 0, Math.PI, false);
    body.lineTo(-0.95, 0.14);
    const bodyGeo = new THREE.ExtrudeGeometry(body, {
      depth: 0.76,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 5,
      curveSegments: 28,
    });
    bodyGeo.translate(0, 0, -0.38);

    const cabin = new THREE.Shape();
    cabin.moveTo(-0.84, 0.45);
    cabin.quadraticCurveTo(-0.8, 0.62, -0.66, 0.72);
    cabin.quadraticCurveTo(-0.3, 0.765, 0.1, 0.74);
    cabin.quadraticCurveTo(0.2, 0.73, 0.5, 0.46);
    cabin.lineTo(-0.84, 0.45);
    const glassGeo = new THREE.ExtrudeGeometry(cabin, {
      depth: 0.66,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 4,
      curveSegments: 20,
    });
    glassGeo.translate(0, 0, -0.33);

    const roof = new THREE.Shape();
    roof.moveTo(-0.7, 0.68);
    roof.quadraticCurveTo(-0.3, 0.79, 0.12, 0.765);
    roof.lineTo(0.17, 0.72);
    roof.quadraticCurveTo(-0.3, 0.745, -0.72, 0.64);
    roof.lineTo(-0.7, 0.68);
    const roofGeo = new THREE.ExtrudeGeometry(roof, { depth: 0.68, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 3 });
    roofGeo.translate(0, 0, -0.34);

    const a = new THREE.Shape();
    a.moveTo(0.52, 0.45);
    a.lineTo(0.13, 0.75);
    a.lineTo(0.04, 0.75);
    a.lineTo(0.42, 0.45);
    a.lineTo(0.52, 0.45);
    const b = new THREE.Shape();
    b.moveTo(-0.22, 0.45);
    b.lineTo(-0.14, 0.45);
    b.lineTo(-0.15, 0.77);
    b.lineTo(-0.23, 0.77);
    b.lineTo(-0.22, 0.45);
    const c = new THREE.Shape();
    c.moveTo(-0.86, 0.45);
    c.lineTo(-0.7, 0.71);
    c.lineTo(-0.55, 0.74);
    c.lineTo(-0.64, 0.45);
    c.lineTo(-0.86, 0.45);
    const pillarGeo = new THREE.ExtrudeGeometry([a, b, c], { depth: 0.045, bevelEnabled: false });

    const tyrePts = [
      [0.13, -0.085],
      [0.165, -0.088],
      [0.186, -0.07],
      [0.196, -0.03],
      [0.196, 0.03],
      [0.186, 0.07],
      [0.165, 0.088],
      [0.13, 0.085],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const tyreGeo = new THREE.LatheGeometry(tyrePts, 40);
    tyreGeo.rotateX(Math.PI / 2);
    return { bodyGeo, glassGeo, roofGeo, pillarGeo, tyreGeo };
  }, []);
  useEffect(
    () => () => {
      Object.values(geos).forEach((g) => g.dispose());
    },
    [geos],
  );
  const paintMat = (
    <meshPhysicalMaterial color={paint} metalness={0.55} roughness={0.32} clearcoat={1} clearcoatRoughness={0.03} envMapIntensity={1.3} />
  );
  const wheels: V3[] = [
    [0.62, 0.196, 0.4],
    [0.62, 0.196, -0.4],
    [-0.62, 0.196, 0.4],
    [-0.62, 0.196, -0.4],
  ];
  return (
    <group>
      <mesh geometry={geos.bodyGeo} castShadow receiveShadow>
        {paintMat}
      </mesh>
      <mesh geometry={geos.roofGeo} castShadow>
        {paintMat}
      </mesh>
      <mesh geometry={geos.pillarGeo} position={[0, 0, 0.335]} castShadow>
        {paintMat}
      </mesh>
      <mesh geometry={geos.pillarGeo} position={[0, 0, -0.38]} castShadow>
        {paintMat}
      </mesh>
      <mesh geometry={geos.glassGeo}>
        <meshPhysicalMaterial color="#121b25" metalness={0.2} roughness={0.04} clearcoat={1} clearcoatRoughness={0.02} transparent opacity={0.86} envMapIntensity={1.7} />
      </mesh>
      {wheels.map(([x, y, z]) => (
        <group key={`${x}${z}`} position={[x, y, z]}>
          <mesh geometry={geos.tyreGeo} castShadow>
            <meshPhysicalMaterial color="#17191b" roughness={0.86} side={THREE.DoubleSide} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.13, 0.13, 0.15, 32]} />
            <ChromeMaterial />
          </mesh>
          {Array.from({ length: 5 }, (_, i) => (i / 5) * Math.PI * 2).map((ang) => (
            <mesh key={ang} position={[Math.cos(ang) * 0.065, Math.sin(ang) * 0.065, Math.sign(z) * 0.078]} rotation={[0, 0, ang]}>
              <boxGeometry args={[0.1, 0.03, 0.012]} />
              <meshStandardMaterial color="#2a2e33" metalness={0.7} roughness={0.35} />
            </mesh>
          ))}
          <mesh position={[0, 0, Math.sign(z) * 0.08]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.035, 0.035, 0.012, 16]} />
            <ChromeMaterial />
          </mesh>
        </group>
      ))}
      {[1, -1].map((s) => (
        <group key={s}>
          <RoundedBox args={[0.05, 0.07, 0.17]} radius={0.015} smoothness={2} position={[1.02, 0.35, s * 0.27]}>
            <meshPhysicalMaterial color="#fff8e6" emissive="#fff1c2" emissiveIntensity={0.35} roughness={0.05} clearcoat={1} />
          </RoundedBox>
          <RoundedBox args={[0.05, 0.07, 0.16]} radius={0.015} smoothness={2} position={[-1.03, 0.37, s * 0.3]}>
            <meshPhysicalMaterial color="#8d0f15" emissive="#ff2a2a" emissiveIntensity={0.25} roughness={0.1} clearcoat={1} />
          </RoundedBox>
          <RoundedBox args={[0.08, 0.05, 0.08]} radius={0.015} smoothness={2} position={[0.36, 0.53, s * 0.47]} castShadow>
            {paintMat}
          </RoundedBox>
        </group>
      ))}
      <RoundedBox args={[0.04, 0.08, 0.44]} radius={0.012} smoothness={2} position={[1.04, 0.24, 0]}>
        <meshStandardMaterial color="#15181b" roughness={0.5} metalness={0.4} />
      </RoundedBox>
      {[1.03, -1.03].map((x) => (
        <RoundedBox key={x} args={[0.06, 0.06, 0.84]} radius={0.02} smoothness={2} position={[x, 0.17, 0]} castShadow>
          <meshStandardMaterial color="#1d2024" roughness={0.6} />
        </RoundedBox>
      ))}
    </group>
  );
};

const forceArrowLen = (n: number) => 0.35 + 0.3 * Math.log10(Math.max(10, n) / 10);

const PascalJack: React.FC = () => {
  const f1 = useBaro((s) => s.pascalF1);
  const a1 = useBaro((s) => s.pascalA1);
  const a2 = useBaro((s) => s.pascalA2);
  const lift = useBaro((s) => s.pascalLiftCm);
  const showVectors = useBaro((s) => s.showVectors);
  const res = useMemo(() => pascal(f1, a1, a2), [f1, a1, a2]);
  const r1 = pistonRadius(a1, 0.055, 0.3);
  const r2 = pistonRadius(a2, 0.2, 0.95);
  const r2o = r2 + 0.07;

  const range = useMemo(() => pickGaugeRange(res.pressurePa), [res.pressurePa]);
  const face = useMemo(() => gaugeFaceTexture(range), [range]);
  useDispose(face);

  const leverRef = useRef<THREE.Group>(null);
  const smallHeadRef = useRef<THREE.Group>(null);
  const smallOilRef = useRef<THREE.Mesh>(null);
  const ramRef = useRef<THREE.Group>(null);
  const largeOilRef = useRef<THREE.Mesh>(null);
  const needleRef = useRef<THREE.Group>(null);

  const phi = useRef(PHI0);
  const phiTarget = useRef(PHI0);
  const dragging = useRef(false);
  const pumpPhase = useRef(0);
  const prevStrokes = useRef(getBaro().pascalStrokes);
  const manualStrokeAnim = useRef(0);
  const pending = useRef(0); // cm of small-piston travel not yet committed to the store
  const grabDy = useRef(0);
  const liftVis = useRef(res.canLift ? lift : 0);
  const needle = useRef(0);
  const resRef = useRef(res);
  useEffect(() => {
    resRef.current = res;
  }, [res]);

  const onDrag = useCallback((wy: number) => {
    const r = resRef.current;
    const minPhi = r.canLift ? PHI_MIN : PHI0 - 0.07; // a too-small force barely moves the handle
    const s = THREE.MathUtils.clamp((wy - grabDy.current - PIV.y) / HANDLE_R, Math.sin(minPhi), Math.sin(PHI0));
    phiTarget.current = Math.asin(s);
  }, []);
  const onEnd = useCallback(() => {
    dragging.current = false;
    phiTarget.current = PHI0;
    const r = resRef.current;
    if (r.canLift && pending.current > 0) {
      const cur = getBaro().pascalLiftCm;
      const next = Math.min(25, cur + pending.current * r.liftPerCmPush);
      if (next !== cur) setBaro({ pascalLiftCm: Math.round(next * 1000) / 1000 });
    }
    pending.current = 0;
  }, []);
  const drag = useAxisDrag('y', onDrag, onEnd);
  const toFrame = useToFrame();
  const handlers = {
    ...drag,
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      grabDy.current = toFrame(e.point).y - (PIV.y + HANDLE_R * Math.sin(phi.current));
      dragging.current = true;
      drag.onPointerDown(e);
    },
  };

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta);
    const st = getBaro();
    const committed = st.pascalLiftCm;
    const autoPumping = st.pascalPumping && !dragging.current;
    const minPhi = res.canLift ? PHI_MIN : PHI0 - 0.07;

    // Trigger a single smooth lever stroke when "Tekan Piston" button increments pascalStrokes
    if (st.pascalStrokes > prevStrokes.current && !autoPumping && !dragging.current) {
      manualStrokeAnim.current = 1;
    }
    prevStrokes.current = st.pascalStrokes;

    if (!dragging.current) {
      if (autoPumping) {
        // Synced smooth oscillating pump cycle (~2.5 strokes/sec)
        pumpPhase.current += dt * Math.PI * 5;
        const stroke01 = 0.5 - 0.5 * Math.cos(pumpPhase.current);
        phiTarget.current = THREE.MathUtils.lerp(PHI0, minPhi, stroke01);
      } else if (manualStrokeAnim.current > 0) {
        manualStrokeAnim.current = Math.max(0, manualStrokeAnim.current - dt * 3.2);
        const stroke01 = Math.sin(manualStrokeAnim.current * Math.PI);
        phiTarget.current = THREE.MathUtils.lerp(PHI0, minPhi, stroke01);
      } else {
        pumpPhase.current = 0;
        phiTarget.current = PHI0;
      }
    }

    const prev = phi.current;
    const trackSpeed = dragging.current || autoPumping || manualStrokeAnim.current > 0 ? 22 : 5;
    phi.current += (phiTarget.current - phi.current) * Math.min(1, dt * trackSpeed);
    const down = (LINK_A * (Math.sin(prev) - Math.sin(phi.current))) / CM; // cm pushed this frame
    if (dragging.current && down > 0 && res.canLift && committed + pending.current * res.liftPerCmPush < 25) {
      pending.current += down;
    }

    if (leverRef.current) leverRef.current.rotation.z = -phi.current;
    const yLink = PIV.y + LINK_A * Math.sin(phi.current);
    const headY = yLink - ROD_LEN;
    if (smallHeadRef.current) smallHeadRef.current.position.y = headY;
    if (smallOilRef.current) smallOilRef.current.scale.y = Math.max(0.01, headY - (PJ.top + 0.02));

    const target = res.canLift ? Math.min(25, committed + pending.current * res.liftPerCmPush) : 0;
    liftVis.current += THREE.MathUtils.clamp(target - liftVis.current, -8 * dt, 3 * dt);
    const oilH = OIL0 + liftVis.current * CM;
    if (ramRef.current) ramRef.current.position.y = PJ.top + 0.02 + oilH;
    if (largeOilRef.current) largeOilRef.current.scale.y = oilH;

    const pumpingJitter = dragging.current || autoPumping ? Math.sin(performance.now() * 0.03) * 0.006 : 0;
    needle.current += (Math.min(1.03, res.pressurePa / range.max) - needle.current) * Math.min(1, dt * 3);
    if (needleRef.current) needleRef.current.rotation.z = THREE.MathUtils.degToRad(135 - 270 * (needle.current + pumpingJitter));
  });

  const unitCyl = useMemo(() => {
    const g = new THREE.CylinderGeometry(1, 1, 1, 40);
    g.translate(0, 0.5, 0);
    return g;
  }, []);
  useDispose(unitCyl);

  const cx = (PJ.x0 + PJ.x1) / 2;
  const w = PJ.x1 - PJ.x0;
  const gauge = { x: -0.3, y: T + 1.75, z: 0.42 };
  const lF1 = forceArrowLen(f1);
  const lF2 = forceArrowLen(res.f2N);
  const lW = forceArrowLen(res.loadN);
  const arrowZ = Math.max(0.85, r2o + 0.25);
  const platTop = RAM_LEN + 0.16 + 0.08;
  const bodyColor = '#24405f';

  return (
    <group>
      {/* Housing: painted steel back block, glass oil reservoir in front */}
      <RoundedBox args={[w, 0.5, 1.0]} radius={0.04} smoothness={3} position={[cx, T + 0.25, -0.35]} castShadow receiveShadow>
        <PaintMaterial color={bodyColor} />
      </RoundedBox>
      <RoundedBox args={[w, 0.05, 0.75]} radius={0.015} smoothness={2} position={[cx, T + 0.025, 0.47]} castShadow receiveShadow>
        <PaintMaterial color={bodyColor} />
      </RoundedBox>
      {[PJ.x0 + 0.05, PJ.x1 - 0.05].map((x) => (
        <RoundedBox key={x} args={[0.1, 0.5, 0.75]} radius={0.02} smoothness={2} position={[x, T + 0.25, 0.47]} castShadow>
          <PaintMaterial color={bodyColor} />
        </RoundedBox>
      ))}
      <mesh position={[cx, T + 0.26, 0.5]} renderOrder={LIQUID_RENDER_ORDER}>
        <boxGeometry args={[w - 0.22, 0.3, 0.62]} />
        <LiquidMaterial color={OIL_COLOR} opacity={0.72} roughness={0.1} />
      </mesh>
      <mesh position={[cx, T + 0.26, 0.5]} renderOrder={GLASS_RENDER_ORDER}>
        <boxGeometry args={[w - 0.2, 0.42, 0.72]} />
        <Glass opacity={0.06} />
      </mesh>
      {/* Transfer pipe with two check valves (visible through the glass) */}
      <Rod a={[PJ.xs, T + 0.3, 0.5]} b={[PJ.xl, T + 0.3, 0.5]} radius={0.045}>
        <SteelMaterial roughness={0.25} />
      </Rod>
      {[PJ.xs + 0.4, PJ.xl - 0.5].map((x) => (
        <mesh key={x} position={[x, T + 0.3, 0.5]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.08, 0.08, 0.16, 6]} />
          <BrassMaterial />
        </mesh>
      ))}
      <RoundedBox args={[w + 0.04, 0.06, 1.74]} radius={0.02} smoothness={3} position={[cx, PJ.top - 0.03, 0]} castShadow receiveShadow>
        <SteelMaterial roughness={0.3} color="#b5bdc6" />
      </RoundedBox>

      {/* Small (pump) cylinder */}
      <group position={[PJ.xs, PJ.top, 0]}>
        <CutawayBarrel r={r1} wall={0.05} h={SMALL_H} />
        <mesh ref={smallOilRef} geometry={unitCyl} position={[0, 0.02, 0]} scale={[r1 - 0.005, 0.6, r1 - 0.005]} renderOrder={LIQUID_RENDER_ORDER}>
          <LiquidMaterial color={OIL_COLOR} opacity={0.82} roughness={0.08} />
        </mesh>
      </group>
      <group ref={smallHeadRef} position={[PJ.xs, PIV.y + LINK_A * Math.sin(PHI0) - ROD_LEN, 0]}>
        <mesh position={[0, 0.07, 0]} castShadow>
          <cylinderGeometry args={[r1 - 0.004, r1 - 0.004, 0.14, 28]} />
          <SteelMaterial roughness={0.3} color="#8f99a3" />
        </mesh>
        <mesh position={[0, 0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[r1 - 0.006, 0.012, 8, 28]} />
          <RubberMaterial />
        </mesh>
        <mesh position={[0, ROD_LEN / 2, 0]} castShadow>
          <cylinderGeometry args={[Math.max(0.025, r1 * 0.55), Math.max(0.025, r1 * 0.55), ROD_LEN, 18]} />
          <ChromeMaterial />
        </mesh>
        <RoundedBox args={[0.1, 0.12, 0.14]} radius={0.02} smoothness={2} position={[0, ROD_LEN, 0]} castShadow>
          <SteelMaterial roughness={0.3} />
        </RoundedBox>
      </group>

      {/* Pivot bracket and pump lever */}
      {[-0.1, 0.1].map((z) => (
        <RoundedBox key={z} args={[0.12, PIV.y - PJ.top + 0.1, 0.05]} radius={0.015} smoothness={2} position={[PIV.x, (PIV.y + PJ.top) / 2 + 0.05, z]} castShadow>
          <PaintMaterial color={bodyColor} />
        </RoundedBox>
      ))}
      <Rod a={[PIV.x, PIV.y, -0.16]} b={[PIV.x, PIV.y, 0.16]} radius={0.03}>
        <SteelMaterial />
      </Rod>
      <group ref={leverRef} position={[PIV.x, PIV.y, 0]} rotation={[0, 0, -PHI0]}>
        <RoundedBox args={[LEVER_L + 0.15, 0.09, 0.07]} radius={0.025} smoothness={3} position={[-LEVER_L / 2 + 0.07, 0, 0]} castShadow>
          <SteelMaterial roughness={0.22} />
        </RoundedBox>
        <RoundedBox args={[0.12, 0.13, 0.15]} radius={0.02} smoothness={2} position={[-LINK_A, -0.02, 0]} castShadow>
          <SteelMaterial roughness={0.3} color="#9aa3ad" />
        </RoundedBox>
        <mesh position={[-HANDLE_R, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <capsuleGeometry args={[0.07, 0.4, 6, 18]} />
          <RubberMaterial color="#c42a1f" />
        </mesh>
        <mesh position={[-HANDLE_R, 0, 0]} {...handlers}>
          <sphereGeometry args={[0.38, 16, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>

      {/* Large (lift) cylinder and ram */}
      <group position={[PJ.xl, PJ.top, 0]}>
        <CutawayBarrel r={r2} wall={0.07} h={LARGE_H} />
        <mesh ref={largeOilRef} geometry={unitCyl} position={[0, 0.02, 0]} scale={[r2 - 0.005, OIL0, r2 - 0.005]} renderOrder={LIQUID_RENDER_ORDER}>
          <LiquidMaterial color={OIL_COLOR} opacity={0.82} roughness={0.08} />
        </mesh>
      </group>
      <group ref={ramRef} position={[PJ.xl, PJ.top + 0.02 + OIL0, 0]}>
        <mesh position={[0, 0.08, 0]} castShadow>
          <cylinderGeometry args={[r2 - 0.004, r2 - 0.004, 0.16, 48]} />
          <SteelMaterial roughness={0.3} color="#8f99a3" />
        </mesh>
        <mesh position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[r2 - 0.006, 0.018, 8, 48]} />
          <RubberMaterial />
        </mesh>
        <mesh position={[0, 0.16 + RAM_LEN / 2, 0]} castShadow>
          <cylinderGeometry args={[r2 * 0.82, r2 * 0.82, RAM_LEN, 48]} />
          <ChromeMaterial />
        </mesh>
        <RoundedBox args={[2.4, 0.08, 1.15]} radius={0.025} smoothness={3} position={[0, RAM_LEN + 0.16 + 0.04, 0]} castShadow receiveShadow>
          <SteelMaterial roughness={0.35} color="#aab2bb" />
        </RoundedBox>
        {[-0.62, 0.62].map((x) =>
          [-0.4, 0.4].map((z) => (
            <mesh key={`${x}${z}`} position={[x, platTop + 0.01, z]} receiveShadow>
              <boxGeometry args={[0.3, 0.02, 0.22]} />
              <RubberMaterial />
            </mesh>
          )),
        )}
        <group position={[0, platTop + 0.02, 0]}>
          <MiniCar />
        </group>
        {showVectors && (
          <group>
            <Arrow origin={[-0.35, 0.16, arrowZ]} dir={[0, 1, 0]} length={lF2} color="#16a34a" radius={0.04} />
            <LabLabel position={[-0.35, 0.16 + lF2 + 0.18, arrowZ]} text={`F2 = ${fmt(res.f2N)} N`} color="#15803d" fontSize={0.15} />
            <Arrow origin={[0.35, platTop + 0.4, arrowZ]} dir={[0, -1, 0]} length={lW} color="#64748b" radius={0.04} />
            <LabLabel position={[0.95, platTop + 0.55, arrowZ]} text={`W = ${fmt(res.loadN)} N`} color="#475569" fontSize={0.15} />
          </group>
        )}
      </group>

      {/* Pressure gauge on a riser from the pressure line */}
      <Rod a={[gauge.x, PJ.top, gauge.z - 0.05]} b={[gauge.x, gauge.y - 0.38, gauge.z - 0.05]} radius={0.035}>
        <BrassMaterial />
      </Rod>
      <group position={[gauge.x, gauge.y, gauge.z]} rotation={[-0.12, 0, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.4, 0.4, 0.14, 48]} />
          <ChromeMaterial />
        </mesh>
        <mesh position={[0, 0, 0.071]}>
          <circleGeometry args={[0.36, 48]} />
          <meshStandardMaterial map={face} roughness={0.5} />
        </mesh>
        <group ref={needleRef} position={[0, 0, 0.078]}>
          <mesh position={[0, 0.12, 0]}>
            <boxGeometry args={[0.018, 0.3, 0.006]} />
            <meshStandardMaterial color="#c81e1e" roughness={0.35} />
          </mesh>
        </group>
        <mesh position={[0, 0, 0.082]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.012, 16]} />
          <meshStandardMaterial color="#111827" metalness={0.5} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.088]} renderOrder={GLASS_RENDER_ORDER}>
          <circleGeometry args={[0.37, 48]} />
          <Glass opacity={0.05} />
        </mesh>
        <mesh position={[0, 0, 0.075]}>
          <torusGeometry args={[0.385, 0.028, 12, 56]} />
          <ChromeMaterial />
        </mesh>
      </group>

      {showVectors && (
        <group>
          <Arrow origin={[PJ.xs, PJ.top + SMALL_H + 0.1 + lF1, r1 + 0.32]} dir={[0, -1, 0]} length={lF1} color="#2563eb" radius={0.035} />
          <LabLabel position={[PJ.xs + 0.1, PJ.top + SMALL_H + 0.3 + lF1, r1 + 0.32]} text={`F1 = ${fmt(f1)} N`} color="#1d4ed8" fontSize={0.15} />
        </group>
      )}
      <LabLabel position={[PJ.xs, PJ.top + 0.25, r1 + 0.62]} text={`A1 = ${fmt(a1)} cm2`} color="#334155" fontSize={0.14} />
      <LabLabel position={[PJ.xl, PJ.top + 0.25, r2o + 0.45]} text={`A2 = ${fmt(a2)} cm2`} color="#334155" fontSize={0.14} />
      <LabLabel position={[gauge.x, gauge.y + 0.6, gauge.z]} text={`P = ${fmtPa(res.pressurePa)}`} color="#0f172a" fontSize={0.16} />
      <LabLabel
        position={[-2.6, T + 4.2, 0]}
        text={
          res.canLift
            ? `Mobil ${fmt(CAR_MASS_KG)} kg terangkat: ${fmt(lift, 1)} cm`
            : `Gaya belum cukup! Perlu F1 >= ${fmt(res.requiredF1N, 1)} N`
        }
        color={res.canLift ? '#047857' : '#dc2626'}
        fontSize={0.17}
      />
      <LabLabel
        position={[-2.6, T + 3.88, 0]}
        text={`Tarik tuas ke bawah: 1 cm piston kecil = ${fmt(res.liftPerCmPush * 10, 2)} mm naik`}
        color="#64748b"
        fontSize={0.12}
      />
    </group>
  );
};

/* ============================================================================
 * Scene root
 * ========================================================================== */

export const HydroScene: React.FC = () => {
  const sub = useBaro((s) => s.hidroSub);
  const dam = useBaro((s) => s.damView);
  const mode = useBaro((s) => s.bejanaMode);
  return (
    <group>
      {sub === 'hidrostatis' && (dam ? <DamDiorama /> : <HydrostaticRig />)}
      {sub === 'bejana' && (mode === 'satu' ? <BejanaSatu /> : <BejanaDua />)}
      {sub === 'pascal' && (
        <ScaledFrame scale={1.45} pivotX={0.3}>
          <PascalJack />
        </ScaledFrame>
      )}
    </group>
  );
};
