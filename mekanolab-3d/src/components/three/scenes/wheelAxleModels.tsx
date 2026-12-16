import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox, Text, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { getBrushedMetalMaps, getGranularMaps } from '../pbr/textures';
import { BrassMaterial } from '../labMaterials';

/* ============================================================================
 * Modul 4 Roda Berporos — realistic PBR wheel-and-axle specimens:
 *   1. Bicycle drivetrain on a display stand (36T chainring + crank + pedal,
 *      20T rear cog, analytical 54-link roller chain meshed with both sprockets)
 *   2. Car steering wheel on its column
 *   3. Lever door handle on a door section, latch bolt into a strike box
 *   4. Screwdriver driving a wood screw into a block
 * All models rest on y = 0 (the turntable deck) of the station group.
 * ========================================================================== */

type V3 = [number, number, number];
type GroupRef = React.RefObject<THREE.Group | null>;

const v2 = (s: number) => new THREE.Vector2(s, s);
const smooth01 = (x: number) => {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
const angDist = (a: number, b: number) => {
  const d = (((a - b) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2);
  return Math.abs(d - Math.PI);
};

/** Memoised disposable three.js object (geometry / material) created once per mount. */
function useOnce<T extends { dispose: () => void }>(factory: () => T): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const obj = useMemo(factory, []);
  useEffect(() => () => obj.dispose(), [obj]);
  return obj;
}

/** Satin / brushed metal, tuned like the scissors blades (never a pure mirror). */
function satinMetal(color: string, roughness = 0.28, normalScale = 0.08, env = 1.8, repeat: [number, number] = [2, 1]) {
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.9,
    roughness,
    normalMap: getBrushedMetalMaps(repeat).normalMap,
    normalScale: v2(normalScale),
    clearcoat: 0.3,
    clearcoatRoughness: 0.12,
    envMapIntensity: env,
  });
}

function anodised(color: string, roughness = 0.34) {
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.55,
    roughness,
    clearcoat: 0.5,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.4,
  });
}

function softTouch(color: string, roughness = 0.55, grain = 0.18, repeat: [number, number] = [6, 6]) {
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0,
    roughness,
    normalMap: getGranularMaps('#808080', 0.1, repeat).normalMap,
    normalScale: v2(grain),
    sheen: 0.5,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color('#8a8f99'),
    clearcoat: 0.1,
    clearcoatRoughness: 0.5,
  });
}

function powderCoat(color = '#2d3238') {
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.25,
    roughness: 0.58,
    normalMap: getGranularMaps('#808080', 0.12, [8, 8]).normalMap,
    normalScale: v2(0.2),
    clearcoat: 0.25,
    clearcoatRoughness: 0.4,
  });
}

/** Tangent-space normal map baked from a procedural height field (cached). */
const normalCache = new Map<string, THREE.CanvasTexture>();
function proceduralNormal(key: string, size: number, h: (u: number, v: number) => number, strength: number, repeat: [number, number]) {
  const k = `${key}:${repeat.join('x')}`;
  const hit = normalCache.get(k);
  if (hit) return hit;
  const H = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) H[y * size + x] = h(x / size, y / size);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const l = H[y * size + ((x - 1 + size) % size)];
      const r = H[y * size + ((x + 1) % size)];
      const d = H[((y - 1 + size) % size) * size + x];
      const u = H[((y + 1) % size) * size + x];
      let nx = (l - r) * strength;
      let ny = (d - u) * strength;
      let nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      nz /= len;
      const i = (y * size + x) * 4;
      img.data[i] = Math.round((nx * 0.5 + 0.5) * 255);
      img.data[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      img.data[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 4;
  normalCache.set(k, t);
  return t;
}

/** Revolve an (x, r) profile around the X axis. Profile must run with x decreasing (outward normals). */
function revolveX(prof: [number, number][], seg: number, mod?: (theta: number) => number): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const acc = [0];
  for (let i = 1; i < prof.length; i++) acc.push(acc[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
  const L = acc[acc.length - 1] || 1;
  for (let i = 0; i < prof.length; i++) {
    for (let j = 0; j <= seg; j++) {
      const th = (j / seg) * Math.PI * 2;
      const r = prof[i][1] * (mod ? mod(th) : 1);
      pos.push(prof[i][0], r * Math.cos(th), r * Math.sin(th));
      uv.push(j / seg, acc[i] / L);
    }
  }
  for (let i = 0; i < prof.length - 1; i++) {
    for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j;
      const b = (i + 1) * (seg + 1) + j;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // weld the seam normals so the surface shades smoothly across theta = 0
  const n = g.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < prof.length; i++) {
    const a = i * (seg + 1);
    const b = a + seg;
    const v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
}

/** Lathe around Y from an (r, y) profile (counter-clockwise), then re-oriented. */
function lathe(points: [number, number][], seg: number, axis: 'y' | 'z' | 'x' = 'y') {
  const g = new THREE.LatheGeometry(
    points.map(([r, y]) => new THREE.Vector2(r, y)),
    seg,
  );
  if (axis === 'z') g.rotateX(Math.PI / 2);
  if (axis === 'x') g.rotateZ(-Math.PI / 2);
  return g;
}

function roundedRectPath<T extends THREE.Path>(path: T, cx: number, cy: number, w: number, h: number, r: number) {
  const x0 = cx - w / 2;
  const y0 = cy - h / 2;
  path.moveTo(x0 + r, y0);
  path.lineTo(x0 + w - r, y0);
  path.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
  path.lineTo(x0 + w, y0 + h - r);
  path.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h);
  path.lineTo(x0 + r, y0 + h);
  path.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r);
  path.lineTo(x0, y0 + r);
  path.quadraticCurveTo(x0, y0, x0 + r, y0);
  return path;
}

function extrude(shape: THREE.Shape, depth: number, bevel: number, bevelSize = bevel, bevelSegments = 3, curveSegments = 16) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize,
    bevelSegments,
    curveSegments,
  });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** Mesh spanning two points (cylinder / cone). */
const Segment: React.FC<{ a: V3; b: V3; r: number; r2?: number; material: THREE.Material; seg?: number }> = ({ a, b, r, r2, material, seg = 24 }) => {
  const { mid, len, quat } = useMemo(() => {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const d = vb.clone().sub(va);
    const l = Math.max(1e-4, d.length());
    return {
      mid: va.clone().add(vb).multiplyScalar(0.5),
      len: l,
      quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a.join(), b.join()]);
  return (
    <mesh position={mid} quaternion={quat} material={material} castShadow receiveShadow>
      {/* radiusTop at b, radiusBottom at a */}
      <cylinderGeometry args={[r2 ?? r, r, len, seg]} />
    </mesh>
  );
};

/** Saw-cut tube end: bare-metal wall ring + dark bore (for cutaway frame tubes). */
const TubeCut: React.FC<{ at: V3; dir: V3; r: number; wall: number; metal: THREE.Material; bore: THREE.Material }> = ({ at, dir, r, wall, metal, bore }) => {
  const { q, p1, p2 } = useMemo(() => {
    const d = new THREE.Vector3(...dir).normalize();
    const p = new THREE.Vector3(...at);
    return {
      q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d),
      p1: p.clone().addScaledVector(d, 0.002),
      p2: p.clone().addScaledVector(d, 0.003),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at.join(), dir.join()]);
  return (
    <group>
      <mesh position={p1} quaternion={q} material={metal}>
        <ringGeometry args={[r - wall, r, 32]} />
      </mesh>
      <mesh position={p2} quaternion={q} material={bore}>
        <circleGeometry args={[r - wall, 32]} />
      </mesh>
    </group>
  );
};

/* ============================================================================
 * 1. BICYCLE DRIVETRAIN
 * ========================================================================== */

const BIG_T = 36;
const SMALL_T = 20; // ratio 36:20 = 18:10 (as in the scene kinematics)
const CHAIN_C1_X = -0.85;
/** Chainring pitch radius (matches the scene's CHAIN_R1 used in useFrame). */
export const CHAIN_R1 = 0.895;
const CHAIN_R2 = CHAIN_R1 * (SMALL_T / BIG_T);
const CHAIN_LINKS = 54;
/** Arc-length chain pitch = tooth pitch on both pitch circles. */
const CHAIN_PITCH = (Math.PI * 2 * CHAIN_R1) / BIG_T;

function loopLength(D: number) {
  const phi = Math.asin((CHAIN_R1 - CHAIN_R2) / D);
  return 2 * Math.sqrt(D * D - (CHAIN_R1 - CHAIN_R2) ** 2) + CHAIN_R2 * (Math.PI - 2 * phi) + CHAIN_R1 * (Math.PI + 2 * phi);
}

/** Centre distance chosen so the closed loop is exactly CHAIN_LINKS pitches long (rollers always land in tooth gaps). */
const CHAIN_D = (() => {
  const target = CHAIN_LINKS * CHAIN_PITCH;
  let lo = 1.2;
  let hi = 3;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (loopLength(mid) < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
})();
const CHAIN_C2_X = CHAIN_C1_X + CHAIN_D;

function createChainLoopSampler() {
  const D = CHAIN_C2_X - CHAIN_C1_X;
  const phi = Math.asin((CHAIN_R1 - CHAIN_R2) / D);
  const thetaTop = Math.PI / 2 - phi;
  const thetaBot = -Math.PI / 2 + phi;

  const p1Top = { x: CHAIN_C1_X + CHAIN_R1 * Math.cos(thetaTop), y: CHAIN_R1 * Math.sin(thetaTop) };
  const p2Top = { x: CHAIN_C2_X + CHAIN_R2 * Math.cos(thetaTop), y: CHAIN_R2 * Math.sin(thetaTop) };
  const p2Bot = { x: CHAIN_C2_X + CHAIN_R2 * Math.cos(thetaBot), y: CHAIN_R2 * Math.sin(thetaBot) };
  const p1Bot = { x: CHAIN_C1_X + CHAIN_R1 * Math.cos(thetaBot), y: CHAIN_R1 * Math.sin(thetaBot) };

  const lenTan = Math.hypot(p2Top.x - p1Top.x, p2Top.y - p1Top.y);
  const sweep2 = thetaTop - thetaBot;
  const sweep1 = Math.PI * 2 - sweep2;
  const lenArc2 = CHAIN_R2 * sweep2;
  const lenArc1 = CHAIN_R1 * sweep1;
  const totalLen = lenTan * 2 + lenArc2 + lenArc1;

  const sample = (dist: number) => {
    const s = ((dist % totalLen) + totalLen) % totalLen;
    if (s < lenTan) {
      const u = s / lenTan;
      return { x: p1Top.x + (p2Top.x - p1Top.x) * u, y: p1Top.y + (p2Top.y - p1Top.y) * u };
    }
    if (s < lenTan + lenArc2) {
      const a = thetaTop - (s - lenTan) / CHAIN_R2;
      return { x: CHAIN_C2_X + CHAIN_R2 * Math.cos(a), y: CHAIN_R2 * Math.sin(a) };
    }
    if (s < lenTan * 2 + lenArc2) {
      const u = (s - lenTan - lenArc2) / lenTan;
      return { x: p2Bot.x + (p1Bot.x - p2Bot.x) * u, y: p2Bot.y + (p1Bot.y - p2Bot.y) * u };
    }
    const a = thetaBot - (s - lenTan * 2 - lenArc2) / CHAIN_R1;
    return { x: CHAIN_C1_X + CHAIN_R1 * Math.cos(a), y: CHAIN_R1 * Math.sin(a) };
  };

  return { totalLen, sample, thetaTop, lenTan };
}

const CHAIN_LOOP = createChainLoopSampler();
/** Tooth-gap phase of each sprocket at rotation 0 / chain offset 0 (rollers sit exactly in the gaps). */
const BIG_GAP_PHASE = CHAIN_LOOP.thetaTop;
const SMALL_GAP_PHASE = CHAIN_LOOP.thetaTop + CHAIN_LOOP.lenTan / CHAIN_R2;

const ROLLER_R = 0.045;
const SEAT_R = 0.053;

/** Roller-chain sprocket outline: semicircular roller seats + rounded tooth flanks. */
function sprocketShape(R: number, teeth: number, phase: number, seatR = SEAT_R, tipH = 0.05): THREE.Shape {
  const s = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  const edgeR = Math.hypot(R, seatR);
  const edgeA = Math.atan2(seatR, R);
  const tipR = R + tipH;
  let first = true;
  const add = (x: number, y: number) => {
    if (first) {
      s.moveTo(x, y);
      first = false;
    } else s.lineTo(x, y);
  };
  for (let k = 0; k < teeth; k++) {
    const c = phase + k * step;
    const cx = Math.cos(c) * R;
    const cy = Math.sin(c) * R;
    for (let i = 0; i <= 12; i++) {
      const b = c - Math.PI / 2 - (i / 12) * Math.PI;
      add(cx + Math.cos(b) * seatR, cy + Math.sin(b) * seatR);
    }
    const half = step / 2 - edgeA;
    for (let i = 1; i <= 6; i++) {
      const u = i / 6;
      const a = c + edgeA + half * u;
      const r = edgeR + (tipR - edgeR) * (1 - (1 - u) * (1 - u));
      add(Math.cos(a) * r, Math.sin(a) * r);
    }
    for (let i = 1; i < 6; i++) {
      const u = i / 6;
      const a = c + step / 2 + half * u;
      const r = tipR - (tipR - edgeR) * u * u;
      add(Math.cos(a) * r, Math.sin(a) * r);
    }
  }
  s.closePath();
  return s;
}

/** Spider arms sit between crank directions (crank points +Y at rotation 0). */
const ARM_A = Array.from({ length: 5 }, (_, k) => Math.PI / 2 + Math.PI / 5 + (k * Math.PI * 2) / 5);
const BCD_R = 0.62;

function chainringShape() {
  const s = sprocketShape(CHAIN_R1, BIG_T, BIG_GAP_PHASE);
  const hole = new THREE.Path();
  const n = 220;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    let bump = 0;
    for (const arm of ARM_A) bump = Math.max(bump, smooth01((0.27 - angDist(a, arm)) / 0.13));
    const r = 0.735 - (0.735 - 0.545) * bump;
    if (i === 0) hole.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else hole.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  hole.closePath();
  s.holes.push(hole);
  return s;
}

function spiderShape() {
  const s = new THREE.Shape();
  const n = 260;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    let best = 0;
    for (const arm of ARM_A) best = Math.max(best, Math.exp(-((angDist(a, arm) / 0.17) ** 4)));
    const r = 0.17 + (0.685 - 0.17) * best;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return s;
}

function cogShape() {
  const s = sprocketShape(CHAIN_R2, SMALL_T, SMALL_GAP_PHASE);
  // splined freehub bore
  const bore = new THREE.Path();
  const n = 160;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const spline = Math.cos(a * 8) > 0.55 ? 0.02 : 0;
    const r = 0.163 + spline;
    if (i === 0) bore.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else bore.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  bore.closePath();
  s.holes.push(bore);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.3;
    const h = new THREE.Path();
    h.absarc(Math.cos(a) * 0.305, Math.sin(a) * 0.305, 0.052, 0, Math.PI * 2, true);
    s.holes.push(h);
  }
  return s;
}

const CRANK_L = 0.98;
const CRANK_Z = 0.125;
function crankShape() {
  const rb = 0.115;
  const rt = 0.078;
  const s = new THREE.Shape();
  s.moveTo(rb, 0);
  s.quadraticCurveTo(0.085, CRANK_L * 0.5, rt, CRANK_L);
  s.absarc(0, CRANK_L, rt, 0, Math.PI, false);
  s.quadraticCurveTo(-0.085, CRANK_L * 0.5, -rb, 0);
  s.absarc(0, 0, rb, Math.PI, Math.PI * 2, false);
  return s;
}

function pedalShape() {
  const hx = 0.23;
  const hz = 0.18;
  const c = 0.035;
  const bow = 0.022;
  const s = new THREE.Shape();
  s.moveTo(-hx + c, -hz);
  s.quadraticCurveTo(0, -hz + bow, hx - c, -hz);
  s.quadraticCurveTo(hx, -hz, hx, -hz + c);
  s.quadraticCurveTo(hx - bow, 0, hx, hz - c);
  s.quadraticCurveTo(hx, hz, hx - c, hz);
  s.quadraticCurveTo(0, hz - bow, -hx + c, hz);
  s.quadraticCurveTo(-hx, hz, -hx, hz - c);
  s.quadraticCurveTo(-hx + bow, 0, -hx, -hz + c);
  s.quadraticCurveTo(-hx, -hz, -hx + c, -hz);
  for (const sx of [-1, 1]) s.holes.push(roundedRectPath(new THREE.Path(), sx * 0.137, 0, 0.1, 0.25, 0.035));
  return s;
}

function dropoutShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.38, -0.07);
  s.lineTo(0, -0.11);
  s.absarc(0, 0, 0.11, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(-0.16, 0.16);
  s.quadraticCurveTo(-0.3, 0.11, -0.38, 0.05);
  s.closePath();
  return s;
}

/** Dogbone link plate spanning one pitch, centred on the origin, along +X. */
function linkPlateGeometry(re: number, waist: number) {
  const h = CHAIN_PITCH / 2;
  const cy = 2 * waist - re;
  const s = new THREE.Shape();
  s.moveTo(-h, re);
  s.quadraticCurveTo(0, cy, h, re);
  s.absarc(h, 0, re, Math.PI / 2, -Math.PI / 2, true);
  s.quadraticCurveTo(0, -cy, -h, -re);
  s.absarc(-h, 0, re, -Math.PI / 2, -Math.PI * 1.5, true);
  return extrude(s, 0.008, 0.002, 0.002, 1, 10);
}

const OUTER_Z = 0.047;
const INNER_Z = 0.033;

/** 54-link roller chain (dark inner links, nickel outer links) driven along the analytical loop. */
const RollerChain: React.FC<{ chainDistRef: { current: number } }> = ({ chainDistRef }) => {
  const outerRef = useRef<THREE.InstancedMesh>(null);
  const innerRef = useRef<THREE.InstancedMesh>(null);
  const rollerRef = useRef<THREE.InstancedMesh>(null);
  const pinRef = useRef<THREE.InstancedMesh>(null);
  const lastOffset = useRef(Number.NaN);

  const outerGeo = useOnce(() => linkPlateGeometry(0.05, 0.036));
  const innerGeo = useOnce(() => linkPlateGeometry(0.047, 0.034));
  const rollerGeo = useOnce(() => new THREE.CylinderGeometry(ROLLER_R, ROLLER_R, 0.052, 18).rotateX(Math.PI / 2));
  const pinGeo = useOnce(() => new THREE.CapsuleGeometry(0.019, 0.09, 4, 10).rotateX(Math.PI / 2));
  const outerMat = useOnce(() => satinMetal('#c9ced5', 0.3, 0.05, 1.7, [1, 1]));
  const innerMat = useOnce(() => anodised('#3a3f47', 0.36));
  const rollerMat = useOnce(() => satinMetal('#8f969f', 0.34, 0.04, 1.5));
  const pinMat = useOnce(() => satinMetal('#e2e6ea', 0.2, 0.03, 1.8));

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const layout = useMemo(
    () => (offset: number) => {
      const outer = outerRef.current;
      const inner = innerRef.current;
      const rollers = rollerRef.current;
      const pins = pinRef.current;
      if (!outer || !inner || !rollers || !pins) return;
      if (offset === lastOffset.current) return;
      lastOffset.current = offset;
      const pitch = CHAIN_LOOP.totalLen / CHAIN_LINKS;
      for (let i = 0; i < CHAIN_LINKS; i++) {
        const p0 = CHAIN_LOOP.sample(offset + i * pitch);
        const p1 = CHAIN_LOOP.sample(offset + (i + 1) * pitch);
        dummy.position.set(p0.x, p0.y, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        rollers.setMatrixAt(i, dummy.matrix);
        pins.setMatrixAt(i, dummy.matrix);

        const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
        const isOuter = i % 2 === 0;
        const target = isOuter ? outer : inner;
        const z = isOuter ? OUTER_Z : INNER_Z;
        const slot = Math.floor(i / 2) * 2;
        dummy.position.set((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, z);
        dummy.rotation.set(0, 0, ang);
        dummy.updateMatrix();
        target.setMatrixAt(slot, dummy.matrix);
        dummy.position.z = -z;
        dummy.updateMatrix();
        target.setMatrixAt(slot + 1, dummy.matrix);
      }
      outer.instanceMatrix.needsUpdate = true;
      inner.instanceMatrix.needsUpdate = true;
      rollers.instanceMatrix.needsUpdate = true;
      pins.instanceMatrix.needsUpdate = true;
    },
    [dummy],
  );

  useLayoutEffect(() => layout(chainDistRef.current), [layout, chainDistRef]);
  useFrame(() => layout(chainDistRef.current));

  return (
    <group>
      <instancedMesh ref={outerRef} args={[outerGeo, outerMat, CHAIN_LINKS]} castShadow receiveShadow frustumCulled={false} />
      <instancedMesh ref={innerRef} args={[innerGeo, innerMat, CHAIN_LINKS]} castShadow receiveShadow frustumCulled={false} />
      <instancedMesh ref={rollerRef} args={[rollerGeo, rollerMat, CHAIN_LINKS]} castShadow frustumCulled={false} />
      <instancedMesh ref={pinRef} args={[pinGeo, pinMat, CHAIN_LINKS]} castShadow frustumCulled={false} />
    </group>
  );
};

const DRIVE_H = 1.35;
const FRAME_Z = -0.3;
const SEAT_DIR: [number, number] = [0.29, 0.957];
const DOWN_DIR: [number, number] = [-0.62, 0.785];

export const BicycleDrivetrain: React.FC<{
  bigGearRef: GroupRef;
  smallGearRef: GroupRef;
  pedalRef: GroupRef;
  chainDistRef: { current: number };
}> = ({ bigGearRef, smallGearRef, pedalRef, chainDistRef }) => {
  /* geometry */
  const ringGeo = useOnce(() => extrude(chainringShape(), 0.026, 0.004, 0.004, 2, 6));
  const spiderGeo = useOnce(() => extrude(spiderShape(), 0.028, 0.004, 0.004, 2).translate(0, 0, 0.044));
  const crankGeo = useOnce(() => extrude(crankShape(), 0.06, 0.022, 0.022, 5, 24).translate(0, 0, CRANK_Z));
  const cogGeo = useOnce(() => extrude(cogShape(), 0.026, 0.004, 0.004, 2, 6));
  const pedalGeo = useOnce(() => extrude(pedalShape(), 0.04, 0.012, 0.012, 3, 16).rotateX(Math.PI / 2));
  const dropoutGeo = useOnce(() => extrude(dropoutShape(), 0.03, 0.008, 0.008, 2));
  const flangeGeo = useOnce(() => {
    const s = new THREE.Shape();
    s.absarc(0, 0, 0.28, 0, Math.PI * 2, false);
    const inner = new THREE.Path();
    inner.absarc(0, 0, 0.09, 0, Math.PI * 2, true);
    s.holes.push(inner);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const h = new THREE.Path();
      h.absarc(Math.cos(a) * 0.235, Math.sin(a) * 0.235, 0.017, 0, Math.PI * 2, true);
      s.holes.push(h);
    }
    return extrude(s, 0.014, 0.004, 0.004, 2, 32);
  });
  const hubGeo = useOnce(() =>
    lathe(
      [
        [0, -0.29],
        [0.08, -0.29],
        [0.1, -0.272],
        [0.1, -0.15],
        [0.13, -0.122],
        [0.155, -0.1],
        [0.155, -0.02],
        [0, -0.02],
      ],
      40,
      'z',
    ),
  );
  const lockringGeo = useOnce(() =>
    lathe(
      [
        [0.1, 0.017],
        [0.2, 0.017],
        [0.2, 0.037],
        [0.19, 0.046],
        [0.1, 0.046],
        [0.1, 0.017],
      ],
      48,
      'z',
    ),
  );

  /* materials */
  const paint = useOnce(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#9e1b22',
        metalness: 0.45,
        roughness: 0.34,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.3,
      }),
  );
  const ringMat = useOnce(() => anodised('#2a2e35', 0.32));
  const alu = useOnce(() => satinMetal('#d3d8de', 0.3, 0.08, 1.8, [1, 3]));
  const polishedAlu = useOnce(() => satinMetal('#e1e5ea', 0.2, 0.03, 1.8));
  const cogSteel = useOnce(() => satinMetal('#c4c9cf', 0.3, 0.06, 1.7));
  const boltSteel = useOnce(() => satinMetal('#e3e6ea', 0.22, 0.04, 1.8));
  const blackAnod = useOnce(() => anodised('#1b1d22', 0.4));
  const socket = useOnce(() => new THREE.MeshStandardMaterial({ color: '#0d0f12', roughness: 0.6, metalness: 0.3 }));
  const stand = useOnce(() => powderCoat('#2b3036'));
  const post = useOnce(() => satinMetal('#e6e9ec', 0.18, 0.03, 1.8));
  const cutMetal = useOnce(() => satinMetal('#b9bec5', 0.36, 0.05, 1.4));

  const C1 = CHAIN_C1_X;
  const C2 = CHAIN_C2_X;
  const FZ = FRAME_Z;
  const seatTop: V3 = [C1 + SEAT_DIR[0] * 1.25, SEAT_DIR[1] * 1.25, FZ];
  const downEnd: V3 = [C1 + DOWN_DIR[0] * 1.05, DOWN_DIR[1] * 1.05, FZ];
  const stayTop: V3 = [C1 + (1.1 / SEAT_DIR[1]) * SEAT_DIR[0], 1.1, FZ];

  const pedalPins = useMemo(() => {
    const pts: [number, number][] = [];
    for (const sx of [-1, 1]) for (const z of [-0.12, 0, 0.12]) pts.push([sx * 0.2, z]);
    for (const sz of [-1, 1]) for (const x of [-0.07, 0.07]) pts.push([x, sz * 0.155]);
    return pts;
  }, []);

  return (
    <group position={[0, DRIVE_H, 0]}>
      {/* ---------- display stand ---------- */}
      <RoundedBox args={[3.5, 0.08, 1.0]} radius={0.025} smoothness={3} position={[0.1, -DRIVE_H + 0.04, -0.25]} material={stand} castShadow receiveShadow />
      {[
        { x: C1, top: -0.19 },
        { x: C2 - 0.15, top: -0.15 },
      ].map(({ x, top }) => (
        <group key={x}>
          <mesh position={[x, -DRIVE_H + 0.09, FZ]} material={post} castShadow>
            <cylinderGeometry args={[0.1, 0.12, 0.02, 32]} />
          </mesh>
          <Segment a={[x, -DRIVE_H + 0.08, FZ]} b={[x, top, FZ]} r={0.038} material={post} />
        </group>
      ))}
      <RoundedBox args={[0.22, 0.06, 0.34]} radius={0.012} position={[C1, -0.148, FZ]} material={stand} castShadow />
      <RoundedBox args={[0.14, 0.06, 0.12]} radius={0.012} position={[C2 - 0.15, -0.13, FZ]} material={stand} castShadow />

      {/* ---------- frame section (drive-side half, painted, saw-cut tubes) ---------- */}
      <group>
        <mesh position={[C1, 0, FZ]} rotation={[Math.PI / 2, 0, 0]} material={paint} castShadow receiveShadow>
          <cylinderGeometry args={[0.12, 0.12, 0.42, 32]} />
        </mesh>
        {[-0.09, -0.51].map((z) => (
          <mesh key={z} position={[C1, 0, z]} rotation={[Math.PI / 2, 0, 0]} material={blackAnod} castShadow>
            <cylinderGeometry args={[0.132, 0.132, 0.03, 32]} />
          </mesh>
        ))}
        <Segment a={[C1, 0, FZ]} b={seatTop} r={0.085} material={paint} seg={28} />
        <TubeCut at={seatTop} dir={[SEAT_DIR[0], SEAT_DIR[1], 0]} r={0.085} wall={0.012} metal={cutMetal} bore={socket} />
        <Segment a={[C1, 0, FZ]} b={downEnd} r={0.1} material={paint} seg={28} />
        <TubeCut at={downEnd} dir={[DOWN_DIR[0], DOWN_DIR[1], 0]} r={0.1} wall={0.012} metal={cutMetal} bore={socket} />
        <Segment a={[C1 + 0.05, -0.02, FZ]} b={[C2 - 0.28, -0.03, FZ]} r={0.05} r2={0.042} material={paint} />
        <Segment a={[C2 - 0.1, 0.07, FZ]} b={stayTop} r={0.036} r2={0.042} material={paint} />
        <mesh geometry={dropoutGeo} position={[C2, 0, FZ]} material={paint} castShadow receiveShadow />
        {/* static rear axle with lock nuts */}
        <mesh position={[C2, 0, -0.1475]} rotation={[Math.PI / 2, 0, 0]} material={boltSteel}>
          <cylinderGeometry args={[0.045, 0.045, 0.465, 16]} />
        </mesh>
        {[0.065, -0.345].map((z) => (
          <mesh key={z} position={[C2, 0, z]} rotation={[Math.PI / 2, 0, 0]} material={boltSteel} castShadow>
            <cylinderGeometry args={[0.07, 0.07, 0.03, 6]} />
          </mesh>
        ))}
      </group>

      {/* ---------- crankset: chainring + spider + crank + pedal (rotates) ---------- */}
      <group ref={bigGearRef} position={[C1, 0, 0]}>
        <mesh geometry={ringGeo} material={ringMat} castShadow receiveShadow />
        <Text position={[Math.cos(-2.0) * 0.79, Math.sin(-2.0) * 0.79, 0.0185]} rotation={[0, 0, -2.0 + Math.PI / 2]} fontSize={0.042} letterSpacing={0.12} color="#b9bec6" anchorX="center" anchorY="middle">
          36T
        </Text>
        <Text position={[Math.cos(2.75) * 0.79, Math.sin(2.75) * 0.79, 0.0185]} rotation={[0, 0, 2.75 - Math.PI / 2]} fontSize={0.036} letterSpacing={0.1} color="#b9bec6" anchorX="center" anchorY="middle">
          7075-T6 130BCD
        </Text>
        <mesh geometry={spiderGeo} material={alu} castShadow receiveShadow />
        <mesh position={[0, 0, 0.065]} rotation={[Math.PI / 2, 0, 0]} material={alu} castShadow>
          <cylinderGeometry args={[0.15, 0.17, 0.07, 40]} />
        </mesh>
        {ARM_A.map((a) => (
          <group key={a} position={[Math.cos(a) * BCD_R, Math.sin(a) * BCD_R, 0]}>
            <mesh position={[0, 0, 0.073]} rotation={[Math.PI / 2, 0, 0]} material={boltSteel} castShadow>
              <cylinderGeometry args={[0.042, 0.044, 0.022, 24]} />
            </mesh>
            <mesh position={[0, 0, 0.0845]} rotation={[Math.PI / 2, 0, 0]} material={socket}>
              <cylinderGeometry args={[0.018, 0.018, 0.004, 6]} />
            </mesh>
            <mesh position={[0, 0, -0.027]} rotation={[Math.PI / 2, 0, 0]} material={boltSteel}>
              <cylinderGeometry args={[0.038, 0.038, 0.02, 24]} />
            </mesh>
          </group>
        ))}
        <mesh geometry={crankGeo} material={alu} castShadow receiveShadow />
        <mesh position={[0, 0, 0.181]} rotation={[Math.PI / 2, 0, 0]} material={blackAnod} castShadow>
          <cylinderGeometry args={[0.07, 0.072, 0.016, 32]} />
        </mesh>
        <mesh position={[0, 0, 0.19]} rotation={[Math.PI / 2, 0, 0]} material={socket}>
          <cylinderGeometry args={[0.028, 0.028, 0.004, 6]} />
        </mesh>
        {/* BB spindle through the shell */}
        <mesh position={[0, 0, -0.215]} rotation={[Math.PI / 2, 0, 0]} material={boltSteel}>
          <cylinderGeometry args={[0.055, 0.055, 0.69, 24]} />
        </mesh>
        <mesh position={[0, 0, -0.565]} rotation={[Math.PI / 2, 0, 0]} material={blackAnod}>
          <cylinderGeometry args={[0.065, 0.065, 0.02, 24]} />
        </mesh>

        {/* self-levelling platform pedal */}
        <group ref={pedalRef} position={[0, CRANK_L, 0]}>
          <mesh position={[0, 0, 0.395]} rotation={[Math.PI / 2, 0, 0]} material={boltSteel}>
            <cylinderGeometry args={[0.028, 0.028, 0.45, 16]} />
          </mesh>
          <mesh position={[0, 0, 0.201]} rotation={[Math.PI / 2, 0, 0]} material={boltSteel} castShadow>
            <cylinderGeometry args={[0.048, 0.048, 0.048, 6]} />
          </mesh>
          <mesh position={[0, 0, 0.4175]} rotation={[Math.PI / 2, 0, 0]} material={blackAnod} castShadow>
            <cylinderGeometry args={[0.05, 0.05, 0.365, 24]} />
          </mesh>
          <mesh position={[0, 0, 0.603]} rotation={[Math.PI / 2, 0, 0]} material={boltSteel}>
            <cylinderGeometry args={[0.042, 0.042, 0.01, 24]} />
          </mesh>
          <mesh geometry={pedalGeo} position={[0, 0, 0.42]} material={blackAnod} castShadow receiveShadow />
          {pedalPins.map(([x, z]) =>
            [1, -1].map((sy) => (
              <mesh key={`${x}:${z}:${sy}`} position={[x, sy * 0.042, 0.42 + z]} material={boltSteel}>
                <cylinderGeometry args={[0.011, 0.011, 0.03, 6]} />
              </mesh>
            )),
          )}
        </group>
      </group>

      {/* ---------- rear cog + lockring + hub (rotates) ---------- */}
      <group ref={smallGearRef} position={[C2, 0, 0]}>
        <mesh geometry={cogGeo} material={cogSteel} castShadow receiveShadow />
        <mesh geometry={lockringGeo} material={blackAnod} castShadow />
        {Array.from({ length: 12 }, (_, k) => {
          const a = (k / 12) * Math.PI * 2;
          return (
            <mesh key={k} position={[Math.cos(a) * 0.106, Math.sin(a) * 0.106, 0.031]} rotation={[0, 0, a]} material={socket}>
              <boxGeometry args={[0.022, 0.022, 0.032]} />
            </mesh>
          );
        })}
        <mesh geometry={hubGeo} material={polishedAlu} castShadow receiveShadow />
        <mesh geometry={flangeGeo} position={[0, 0, -0.135]} material={polishedAlu} castShadow receiveShadow />
      </group>

      <RollerChain chainDistRef={chainDistRef} />
    </group>
  );
};

/* ============================================================================
 * 2. STEERING WHEEL
 * ========================================================================== */

const WHEEL_Y = 1.45;
const WHEEL_TILT = -0.4;
const RIM_R = 1.0;
const RIM_A = 0.082; // radial half-thickness
const RIM_B = 0.1; // axial half-thickness
const SEAM_V = Math.PI - 0.55;

function rimPoint(phi: number, v: number, lift = 0) {
  const nr = Math.cos(v) / RIM_A;
  const na = Math.sin(v) / RIM_B;
  const nl = Math.hypot(nr, na);
  const r = RIM_R + RIM_A * Math.cos(v) + (lift * nr) / nl;
  const ax = RIM_B * Math.sin(v) + (lift * na) / nl;
  return new THREE.Vector3(r * Math.sin(phi), -r * Math.cos(phi), ax);
}

const RimStitching: React.FC = () => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const NS = 150;
  const geo = useOnce(() => new THREE.CylinderGeometry(1, 1, 1, 6));
  const mat = useOnce(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#b3121f',
        roughness: 0.7,
        sheen: 0.6,
        sheenRoughness: 0.5,
        sheenColor: new THREE.Color('#ff6b6b'),
      }),
  );
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const up = new THREE.Vector3(0, 1, 0);
    const dphi = (Math.PI * 2) / NS;
    let n = 0;
    for (let k = 0; k < NS; k++) {
      const phi = k * dphi;
      for (const side of [-1, 1]) {
        const a = rimPoint(phi, SEAM_V + side * 0.07, 0.003);
        const b = rimPoint(phi + dphi * 0.45, SEAM_V + side * 0.3, 0.003);
        const d = b.clone().sub(a);
        o.position.copy(a).add(b).multiplyScalar(0.5);
        o.quaternion.setFromUnitVectors(up, d.clone().normalize());
        o.scale.set(0.0055, d.length(), 0.0055);
        o.updateMatrix();
        m.setMatrixAt(n++, o.matrix);
      }
    }
    m.instanceMatrix.needsUpdate = true;
  }, []);
  return <instancedMesh ref={ref} args={[geo, mat, NS * 2]} />;
};

function spokeShape() {
  const s = new THREE.Shape();
  s.moveTo(0.18, -0.17);
  s.quadraticCurveTo(0.55, -0.075, 0.98, -0.11);
  s.lineTo(0.98, 0.11);
  s.quadraticCurveTo(0.55, 0.075, 0.18, 0.17);
  s.closePath();
  return s;
}

function trimShape() {
  const s = new THREE.Shape();
  s.moveTo(0.62, -0.03);
  s.lineTo(0.9, -0.022);
  s.quadraticCurveTo(0.92, 0, 0.9, 0.022);
  s.lineTo(0.62, 0.03);
  s.quadraticCurveTo(0.6, 0, 0.62, -0.03);
  return s;
}

function padShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.2, -0.27);
  s.lineTo(0.2, -0.27);
  s.quadraticCurveTo(0.27, -0.27, 0.29, -0.2);
  s.lineTo(0.34, 0.14);
  s.quadraticCurveTo(0.35, 0.24, 0.25, 0.25);
  s.lineTo(-0.25, 0.25);
  s.quadraticCurveTo(-0.35, 0.24, -0.34, 0.14);
  s.lineTo(-0.29, -0.2);
  s.quadraticCurveTo(-0.27, -0.27, -0.2, -0.27);
  return s;
}

export const SteeringWheelAssembly: React.FC<{ steeringRef: GroupRef }> = ({ steeringRef }) => {
  const rimGeo = useOnce(() => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 40; i++) {
      const v = (i / 40) * Math.PI * 2;
      pts.push([RIM_R + RIM_A * Math.cos(v), RIM_B * Math.sin(v)]);
    }
    return lathe(pts, 180, 'z');
  });
  const seamGeo = useOnce(() => {
    const c = rimPoint(0, SEAM_V);
    const r0 = -c.y; // radial distance at phi = 0
    const pts: [number, number][] = [];
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      pts.push([r0 + 0.0045 * Math.cos(a), c.z + 0.0045 * Math.sin(a)]);
    }
    return lathe(pts, 180, 'z');
  });
  const spokeGeo = useOnce(() => extrude(spokeShape(), 0.05, 0.025, 0.022, 4, 20));
  const trimGeo = useOnce(() => extrude(trimShape(), 0.008, 0.004, 0.004, 2, 12));
  const padGeo = useOnce(() => extrude(padShape(), 0.06, 0.05, 0.05, 6, 20));
  const rearCoverGeo = useOnce(() =>
    lathe(
      [
        [0, -0.36],
        [0.16, -0.36],
        [0.2, -0.32],
        [0.3, -0.18],
        [0.3, -0.12],
        [0, -0.12],
      ],
      48,
      'z',
    ),
  );
  const shroudGeo = useOnce(() =>
    lathe(
      [
        [0, -1.26],
        [0.15, -1.26],
        [0.17, -1.24],
        [0.19, -0.5],
        [0.2, -0.43],
        [0.19, -0.385],
        [0.06, -0.375],
        [0, -0.375],
      ],
      48,
      'z',
    ),
  );

  const leather = useOnce(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#1c1c1f',
        roughness: 0.5,
        normalMap: getGranularMaps('#808080', 0.1, [72, 4]).normalMap,
        normalScale: v2(0.4),
        sheen: 0.6,
        sheenRoughness: 0.45,
        sheenColor: new THREE.Color('#6b6b72'),
        clearcoat: 0.15,
        clearcoatRoughness: 0.45,
      }),
  );
  const seamMat = useOnce(() => new THREE.MeshStandardMaterial({ color: '#08080a', roughness: 0.8 }));
  const plastic = useOnce(() => softTouch('#1b1c20', 0.55, 0.15));
  const shroudMat = useOnce(() => softTouch('#202227', 0.68, 0.3, [10, 10]));
  const trimMat = useOnce(() => satinMetal('#d6dae0', 0.28, 0.06, 1.8, [3, 1]));
  const chrome = useOnce(() => satinMetal('#eef1f4', 0.14, 0.02, 1.9));
  const steel = useOnce(() => satinMetal('#c9ced4', 0.3, 0.08, 1.6, [1, 4]));
  const enamel = useOnce(() => new THREE.MeshPhysicalMaterial({ color: '#1d3f8f', roughness: 0.2, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.04 }));
  const button = useOnce(() => softTouch('#2a2c31', 0.45, 0.1));
  const stand = useOnce(() => powderCoat('#2b3036'));
  const post = useOnce(() => satinMetal('#e6e9ec', 0.18, 0.03, 1.8));

  const sT = Math.sin(WHEEL_TILT);
  const cT = Math.cos(WHEEL_TILT);
  const collarY = 0.95 * sT; // local (0,0,-0.95) after tilt
  const collarZ = -0.95 * cT;

  const spokes = [0, Math.PI, -Math.PI / 2];

  return (
    <group position={[0, WHEEL_Y, 0]}>
      {/* ---------- stand ---------- */}
      <RoundedBox args={[1.1, 0.08, 0.8]} radius={0.025} smoothness={3} position={[0, -WHEEL_Y + 0.04, collarZ]} material={stand} castShadow receiveShadow />
      <mesh position={[0, -WHEEL_Y + 0.09, collarZ]} material={post} castShadow>
        <cylinderGeometry args={[0.11, 0.13, 0.02, 32]} />
      </mesh>
      <Segment a={[0, -WHEEL_Y + 0.08, collarZ]} b={[0, collarY - 0.27, collarZ]} r={0.05} material={post} />
      <RoundedBox args={[0.24, 0.12, 0.3]} radius={0.02} position={[0, collarY - 0.24, collarZ]} material={stand} castShadow />

      <group rotation={[WHEEL_TILT, 0, 0]}>
        {/* ---------- static column shroud, stalks, mounting collar ---------- */}
        <mesh geometry={shroudGeo} scale={[1.15, 1, 1]} material={shroudMat} castShadow receiveShadow />
        <mesh position={[0, 0, -0.95]} rotation={[Math.PI / 2, 0, 0]} scale={[1.15, 1, 1]} material={steel} castShadow>
          <cylinderGeometry args={[0.212, 0.212, 0.12, 40]} />
        </mesh>
        {[-1, 1].map((sx) => (
          <group key={sx}>
            <Segment a={[sx * 0.2, 0.03, -0.47]} b={[sx * 0.62, 0.1, -0.36]} r={0.034} r2={0.026} material={plastic} seg={16} />
            <mesh position={[sx * 0.66, 0.108, -0.35]} rotation={[0, 0, sx * -1.4]} material={plastic} castShadow>
              <cylinderGeometry args={[0.03, 0.03, 0.09, 16]} />
            </mesh>
            <mesh position={[sx * 0.63, 0.102, -0.358]} rotation={[0, 0, sx * -1.4]} material={trimMat}>
              <cylinderGeometry args={[0.0305, 0.0305, 0.012, 16]} />
            </mesh>
          </group>
        ))}

        {/* ---------- rotating wheel + steering shaft ---------- */}
        <group ref={steeringRef}>
          <mesh geometry={rimGeo} material={leather} castShadow receiveShadow />
          <mesh geometry={seamGeo} material={seamMat} />
          <RimStitching />

          {spokes.map((ang) => (
            <group key={ang} rotation={[0, 0, ang]}>
              <group position={[0, 0, -0.15]} rotation={[0, -0.154, 0]}>
                <mesh geometry={spokeGeo} material={plastic} castShadow receiveShadow />
                <mesh geometry={trimGeo} position={[0, 0, 0.058]} material={trimMat} castShadow />
                {ang !== -Math.PI / 2 &&
                  [0.36, 0.5].map((bx, i) => (
                    <group key={bx} position={[bx, 0, 0.062]}>
                      <RoundedBox args={[0.1, 0.12, 0.03]} radius={0.01} smoothness={3} material={button} castShadow />
                      <Text position={[0, 0, 0.0165]} rotation={[0, 0, -ang]} fontSize={ang === 0 ? 0.06 : 0.032} color="#e8e8ea" anchorX="center" anchorY="middle">
                        {ang === 0 ? (i === 0 ? '-' : '+') : i === 0 ? 'SET' : 'RES'}
                      </Text>
                    </group>
                  ))}
              </group>
            </group>
          ))}

          {/* airbag pad with emblem */}
          <mesh geometry={padGeo} position={[0, 0, -0.05]} material={plastic} castShadow receiveShadow />
          <group position={[0, 0.03, 0.031]}>
            <mesh scale={[1, 0.72, 1]} material={chrome}>
              <torusGeometry args={[0.078, 0.011, 12, 48]} />
            </mesh>
            <mesh scale={[1, 0.72, 1]} position={[0, 0, 0.001]} material={enamel}>
              <circleGeometry args={[0.07, 40]} />
            </mesh>
            <Text position={[0, 0, 0.004]} fontSize={0.075} fontWeight={700} color="#e6e9ee" anchorX="center" anchorY="middle">
              M
            </Text>
          </group>
          <Text position={[0, -0.18, 0.032]} fontSize={0.026} letterSpacing={0.14} color="#4a4d53" anchorX="center" anchorY="middle">
            SRS AIRBAG
          </Text>
          <mesh geometry={rearCoverGeo} material={plastic} castShadow />

          {/* steering shaft + universal-joint yoke emerging behind the shroud */}
          <mesh position={[0, 0, -0.88]} rotation={[Math.PI / 2, 0, 0]} material={steel} castShadow>
            <cylinderGeometry args={[0.05, 0.05, 1.08, 20]} />
          </mesh>
          <group position={[0, 0, -1.47]}>
            <mesh position={[0, 0, 0.04]} rotation={[Math.PI / 2, 0, 0]} material={steel} castShadow>
              <cylinderGeometry args={[0.075, 0.07, 0.05, 24]} />
            </mesh>
            {[-1, 1].map((sy) => (
              <RoundedBox key={sy} args={[0.08, 0.025, 0.14]} radius={0.01} position={[0, sy * 0.07, -0.05]} material={steel} castShadow />
            ))}
            <mesh position={[0, 0, -0.08]} material={chrome}>
              <cylinderGeometry args={[0.02, 0.02, 0.17, 12]} />
            </mesh>
            <mesh position={[0, 0, -0.08]} rotation={[0, 0, Math.PI / 2]} material={chrome}>
              <cylinderGeometry args={[0.02, 0.02, 0.17, 12]} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
};

/* ============================================================================
 * 3. LEVER DOOR HANDLE ON A DOOR SECTION
 * ========================================================================== */

/** Lever swing (rad) at t = 1 and latch-bolt retraction at t = 1 (used by the scene's useFrame). */
export const LEVER_SWING = 0.62;
export const LATCH_TRAVEL = 0.165;

const DOOR_EDGE = 0.9;
const DOOR_X0 = -1.4;
const DOOR_Y0 = 0.08;
const DOOR_Y1 = 2.3;
const DOOR_HT = 0.15; // half thickness
const STILE_X = 0.2;
const RAIL_Y0 = 0.86;
const RAIL_Y1 = 1.54;
const HANDLE_X = DOOR_EDGE - 0.55;
const HANDLE_Y = 1.2;
const JAMB_X0 = DOOR_EDGE + 0.035;
const JAMB_X1 = 1.3;

const VarnishedWood: React.FC<{
  repeat?: [number, number];
  vertical?: boolean;
  color?: string;
  clearcoat?: number;
  roughness?: number;
}> = ({ repeat = [1, 1], vertical = false, color = '#d9b58c', clearcoat = 0.55, roughness = 0.55 }) => {
  const src = useTexture(`${import.meta.env.BASE_URL}textures/wood-rough.webp`);
  const tex = useMemo(() => {
    const t = src.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    if (vertical) {
      t.center.set(0.5, 0.5);
      t.rotation = Math.PI / 2;
    }
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, repeat[0], repeat[1], vertical]);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <meshPhysicalMaterial
      map={tex}
      color={color}
      roughness={roughness}
      metalness={0}
      clearcoat={clearcoat}
      clearcoatRoughness={0.28}
      envMapIntensity={0.85}
    />
  );
};

/** Lever outline in (x, z) — neck at the origin, bar returning toward -X (hinge side). */
function leverShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.07, 0);
  s.lineTo(0.07, 0);
  s.lineTo(0.07, 0.2);
  s.quadraticCurveTo(0.07, 0.3, -0.03, 0.3);
  s.lineTo(-0.9, 0.312);
  s.quadraticCurveTo(-1.0, 0.315, -1.0, 0.258);
  s.quadraticCurveTo(-1.0, 0.205, -0.92, 0.205);
  s.lineTo(-0.11, 0.2);
  s.quadraticCurveTo(-0.07, 0.2, -0.07, 0.16);
  s.closePath();
  return s;
}

function plateWithHole(w: number, h: number, r: number, hw: number, hh: number) {
  const s = roundedRectPath(new THREE.Shape(), 0, 0, w, h, r);
  s.holes.push(roundedRectPath(new THREE.Path(), 0, 0, hw, hh, 0.012));
  return s;
}

function latchShape() {
  // (x, z): bevelled latch tongue; tip at x = 0.182, bevel faces -Z (closing side)
  const s = new THREE.Shape();
  s.moveTo(-0.32, -0.05);
  s.lineTo(0.075, -0.05);
  s.lineTo(0.182, 0.028);
  s.quadraticCurveTo(0.186, 0.05, 0.165, 0.05);
  s.lineTo(-0.32, 0.05);
  s.closePath();
  return s;
}

const LeverHandle: React.FC<{ leverGeo: THREE.BufferGeometry; metal: THREE.Material; socket: THREE.Material }> = ({ leverGeo, metal, socket }) => (
  <group>
    <mesh position={[0, 0, 0.105]} rotation={[Math.PI / 2, 0, 0]} material={metal} castShadow>
      <cylinderGeometry args={[0.072, 0.08, 0.23, 32]} />
    </mesh>
    <mesh geometry={leverGeo} material={metal} castShadow receiveShadow />
    {/* grub screw under the neck */}
    <mesh position={[0, -0.079, 0.11]} material={socket}>
      <cylinderGeometry args={[0.016, 0.016, 0.006, 6]} />
    </mesh>
  </group>
);

const CsScrew: React.FC<{ position: V3; rotation?: V3; r?: number; metal: THREE.Material; slot: THREE.Material }> = ({ position, rotation = [0, 0, 0], r = 0.022, metal, slot }) => (
  <group position={position} rotation={rotation}>
    <mesh rotation={[Math.PI / 2, 0, 0]} material={metal}>
      <cylinderGeometry args={[r, r, 0.004, 20]} />
    </mesh>
    <mesh position={[0, 0, 0.0021]} rotation={[0, 0, 0.7]} material={slot}>
      <boxGeometry args={[r * 1.6, r * 0.28, 0.001]} />
    </mesh>
    <mesh position={[0, 0, 0.0021]} rotation={[0, 0, 0.7 + Math.PI / 2]} material={slot}>
      <boxGeometry args={[r * 1.6, r * 0.28, 0.001]} />
    </mesh>
  </group>
);

export const LeverDoorSection: React.FC<{
  doorHandleRef: GroupRef;
  doorLatchRef: React.RefObject<THREE.Mesh | null>;
}> = ({ doorHandleRef, doorLatchRef }) => {
  const leverGeo = useOnce(() => extrude(leverShape(), 0.07, 0.03, 0.03, 5, 24).rotateX(Math.PI / 2));
  const roseGeo = useOnce(() =>
    lathe(
      [
        [0, -0.004],
        [0.255, -0.004],
        [0.255, 0.012],
        [0.235, 0.038],
        [0.19, 0.052],
        [0.0, 0.058],
      ],
      64,
      'z',
    ),
  );
  const faceplateGeo = useOnce(() => extrude(plateWithHole(0.2, 0.62, 0.03, 0.13, 0.19), 0.008, 0.002, 0.002, 1).rotateY(Math.PI / 2));
  const strikeGeo = useOnce(() => extrude(plateWithHole(0.22, 0.6, 0.03, 0.135, 0.2), 0.008, 0.002, 0.002, 1).rotateY(Math.PI / 2));
  const latchGeo = useOnce(() => extrude(latchShape(), 0.158, 0.006, 0.006, 2).rotateX(Math.PI / 2));

  const steel = useOnce(() => satinMetal('#dfe3e7', 0.28, 0.08, 1.8, [3, 1]));
  const boxSteel = useOnce(() => satinMetal('#a9aeb4', 0.36, 0.05, 1.5));
  const socket = useOnce(() => new THREE.MeshStandardMaterial({ color: '#15171a', roughness: 0.6, metalness: 0.3 }));
  const stand = useOnce(() => powderCoat('#2b3036'));

  const panelW = STILE_X - DOOR_X0;
  const panelCx = (STILE_X + DOOR_X0) / 2;
  const moulding = (key: string, pos: V3, size: V3) => (
    <RoundedBox key={key} args={size} radius={0.014} smoothness={3} position={pos} castShadow receiveShadow>
      <VarnishedWood repeat={[1.5, 0.1]} vertical={size[1] > size[0]} />
    </RoundedBox>
  );
  const mw = 0.045; // moulding width
  const mz = 0.07 + 0.025;
  const jambCx = (JAMB_X0 + JAMB_X1) / 2;
  const jambW = JAMB_X1 - JAMB_X0;
  const notch0 = HANDLE_Y - 0.2;
  const notch1 = HANDLE_Y + 0.2;

  return (
    <group>
      {/* ---------- display plinth + brackets ---------- */}
      <RoundedBox args={[2.95, 0.08, 0.85]} radius={0.025} smoothness={3} position={[-0.05, 0.04, 0]} material={stand} castShadow receiveShadow />
      {[
        { x: 0.55, z: DOOR_HT },
        { x: -1.15, z: 0.07 },
        { x: jambCx, z: 0.2 },
      ].map(({ x, z }) =>
        [1, -1].map((sz) => (
          <group key={`${x}:${sz}`} position={[x, 0, sz * z]}>
            <mesh position={[0, 0.17, sz * 0.006]} material={steel} castShadow>
              <boxGeometry args={[0.16, 0.18, 0.012]} />
            </mesh>
            <mesh position={[0, 0.086, sz * 0.075]} material={steel} castShadow>
              <boxGeometry args={[0.16, 0.012, 0.15]} />
            </mesh>
            <CsScrew position={[0, 0.2, sz * 0.0125]} rotation={[0, sz > 0 ? 0 : Math.PI, 0]} r={0.016} metal={steel} slot={socket} />
          </group>
        )),
      )}

      {/* ---------- door section: lock stile, lock rail, recessed panels, mouldings ---------- */}
      <mesh position={[(STILE_X + DOOR_EDGE) / 2, (DOOR_Y0 + DOOR_Y1) / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[DOOR_EDGE - STILE_X, DOOR_Y1 - DOOR_Y0, DOOR_HT * 2]} />
        <VarnishedWood repeat={[1.6, 0.35]} vertical />
      </mesh>
      <mesh position={[panelCx, (RAIL_Y0 + RAIL_Y1) / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[panelW, RAIL_Y1 - RAIL_Y0, DOOR_HT * 2]} />
        <VarnishedWood repeat={[0.9, 0.4]} />
      </mesh>
      <mesh position={[panelCx, (RAIL_Y1 + DOOR_Y1) / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[panelW, DOOR_Y1 - RAIL_Y1, 0.14]} />
        <VarnishedWood repeat={[0.6, 0.9]} vertical color="#d4ae84" />
      </mesh>
      <mesh position={[panelCx, (DOOR_Y0 + RAIL_Y0) / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[panelW, RAIL_Y0 - DOOR_Y0, 0.14]} />
        <VarnishedWood repeat={[0.6, 0.9]} vertical color="#d4ae84" />
      </mesh>
      {[1, -1].map((sz) => (
        <group key={sz}>
          {moulding(`ub${sz}`, [(DOOR_X0 + STILE_X - mw) / 2, RAIL_Y1 + mw / 2, sz * mz], [panelW - mw, mw, 0.05])}
          {moulding(`ur${sz}`, [STILE_X - mw / 2, (RAIL_Y1 + DOOR_Y1) / 2, sz * mz], [mw, DOOR_Y1 - RAIL_Y1, 0.05])}
          {moulding(`lt${sz}`, [(DOOR_X0 + STILE_X - mw) / 2, RAIL_Y0 - mw / 2, sz * mz], [panelW - mw, mw, 0.05])}
          {moulding(`lr${sz}`, [STILE_X - mw / 2, (DOOR_Y0 + RAIL_Y0) / 2, sz * mz], [mw, RAIL_Y0 - DOOR_Y0, 0.05])}
        </group>
      ))}

      {/* ---------- latch faceplate on the door edge ---------- */}
      <mesh geometry={faceplateGeo} position={[DOOR_EDGE + 0.004, HANDLE_Y, 0]} material={steel} castShadow />
      {[-0.24, 0.24].map((dy) => (
        <CsScrew key={dy} position={[DOOR_EDGE + 0.0105, HANDLE_Y + dy, 0]} rotation={[0, Math.PI / 2, 0]} metal={steel} slot={socket} />
      ))}
      {/* latch bolt: local x = 0 at the door edge; scene moves it along -X */}
      <group position={[DOOR_EDGE, HANDLE_Y, 0]}>
        <mesh ref={doorLatchRef} geometry={latchGeo} castShadow>
          <BrassMaterial roughness={0.2} />
        </mesh>
      </group>

      {/* ---------- roses + rotating lever pair on the spindle ---------- */}
      <mesh geometry={roseGeo} position={[HANDLE_X, HANDLE_Y, DOOR_HT]} material={steel} castShadow receiveShadow />
      <mesh geometry={roseGeo} position={[HANDLE_X, HANDLE_Y, -DOOR_HT]} rotation={[0, Math.PI, 0]} material={steel} castShadow />
      <group ref={doorHandleRef} position={[HANDLE_X, HANDLE_Y, DOOR_HT + 0.05]}>
        <LeverHandle leverGeo={leverGeo} metal={steel} socket={socket} />
        <group position={[0, 0, -(DOOR_HT * 2 + 0.1)]} scale={[1, 1, -1]}>
          <LeverHandle leverGeo={leverGeo} metal={steel} socket={socket} />
        </group>
      </group>

      {/* ---------- jamb (cut away around the strike) + strike plate + strike box ---------- */}
      <mesh position={[jambCx, (notch1 + DOOR_Y1) / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[jambW, DOOR_Y1 - notch1, 0.4]} />
        <VarnishedWood repeat={[0.35, 0.5]} vertical />
      </mesh>
      <mesh position={[jambCx, (DOOR_Y0 + notch0) / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[jambW, notch0 - DOOR_Y0, 0.4]} />
        <VarnishedWood repeat={[0.35, 0.5]} vertical />
      </mesh>
      <mesh position={[jambCx, HANDLE_Y, -0.1425]} castShadow receiveShadow>
        <boxGeometry args={[jambW, notch1 - notch0, 0.115]} />
        <VarnishedWood repeat={[0.35, 0.2]} vertical />
      </mesh>
      <mesh geometry={strikeGeo} position={[JAMB_X0 - 0.004, HANDLE_Y, 0]} material={steel} castShadow />
      {[-0.24, 0.24].map((dy) => (
        <CsScrew key={dy} position={[JAMB_X0 - 0.0105, HANDLE_Y + dy, 0]} rotation={[0, -Math.PI / 2, 0]} metal={steel} slot={socket} />
      ))}
      <group position={[(JAMB_X0 + 1.13) / 2, HANDLE_Y, 0]}>
        {[-1, 1].map((sy) => (
          <mesh key={sy} position={[0, sy * 0.1, 0]} material={boxSteel} receiveShadow>
            <boxGeometry args={[1.13 - JAMB_X0, 0.008, 0.14]} />
          </mesh>
        ))}
        <mesh position={[0, 0, -0.07]} material={boxSteel} receiveShadow>
          <boxGeometry args={[1.13 - JAMB_X0, 0.2, 0.008]} />
        </mesh>
        <mesh position={[(1.13 - JAMB_X0) / 2, 0, 0]} material={boxSteel}>
          <boxGeometry args={[0.008, 0.2, 0.14]} />
        </mesh>
      </group>
    </group>
  );
};

/* ============================================================================
 * 4. SCREWDRIVER DRIVING A WOOD SCREW
 * ========================================================================== */

/** Screw advance per turn and turns at t = 1 (used by the scene's useFrame). */
export const SCREW_PITCH = 0.09;
export const SCREW_TURNS = 3.5;

const SD_AXIS_Y = 0.6;
const SD_X0 = 0.55; // screw-head face at t = 0
const BLOCK_X = SD_X0 + SCREW_PITCH * SCREW_TURNS + 0.006;

const SHANK_R = 0.042;
function shankRadius(x: number) {
  if (x <= 0.52) return SHANK_R;
  return Math.max(0.004, SHANK_R - ((x - 0.52) / 0.125) * 0.03);
}

/** Right-hand helical thread with a triangular profile, swept along +X. */
function threadGeometry(x0: number, x1: number, pitch: number, rMaj: number, halfW: number) {
  const turns = (x1 - x0) / pitch;
  const seg = Math.ceil(turns * 44);
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const f = i / seg;
    const phi = f * turns * Math.PI * 2;
    const xc = x0 + f * (x1 - x0);
    const k = shankRadius(xc) / SHANK_R;
    const fade = Math.min(1, phi / (Math.PI * 0.9));
    const rr = SHANK_R * k * 0.97;
    const rm = (SHANK_R + (rMaj - SHANK_R) * fade) * k;
    const prof: [number, number][] = [
      [xc - halfW * Math.max(0.35, k), rr],
      [xc, rm],
      [xc + halfW * Math.max(0.35, k), rr],
    ];
    for (const [x, r] of prof) pos.push(x, r * Math.cos(phi), r * Math.sin(phi));
  }
  for (let i = 0; i < seg; i++) {
    for (let p = 0; p < 2; p++) {
      const a = i * 3 + p;
      const b = (i + 1) * 3 + p;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Handle profile (x, r) in the screwdriver frame, nose -> butt (x decreasing). */
const HANDLE_PTS: [number, number][] = [
  [-1.3, 0.092],
  [-1.335, 0.15],
  [-1.4, 0.2],
  [-1.5, 0.232],
  [-1.62, 0.24],
  [-1.8, 0.224],
  [-2.0, 0.232],
  [-2.2, 0.252],
  [-2.32, 0.248],
  [-2.38, 0.226],
  [-2.405, 0.19],
  [-2.412, 0.14],
];

function sampleHandle(n: number): [number, number][] {
  const curve = new THREE.SplineCurve(HANDLE_PTS.map(([x, r]) => new THREE.Vector2(x, r)));
  return curve.getSpacedPoints(n).map((p) => [p.x, p.y] as [number, number]);
}

function handleRadiusAt(samples: [number, number][], x: number) {
  for (let i = 1; i < samples.length; i++) {
    const [xa, ra] = samples[i - 1];
    const [xb, rb] = samples[i];
    if ((x <= xa && x >= xb) || (x >= xa && x <= xb)) {
      const u = (x - xa) / (xb - xa || 1);
      return ra + (rb - ra) * u;
    }
  }
  return samples[samples.length - 1][1];
}

const flute = (th: number) => 1 - 0.075 * Math.pow(0.5 + 0.5 * Math.cos(th * 6), 10);

export const ScrewdriverRig: React.FC<{ screwdriverRef: GroupRef }> = ({ screwdriverRef }) => {
  const handleSamples = useMemo(() => sampleHandle(90), []);
  const coreGeo = useOnce(() => {
    const prof: [number, number][] = [[-1.295, 0], ...handleSamples, [-2.414, 0.1], [-2.414, 0]];
    return revolveX(prof, 72, flute);
  });
  const gripGeo = useOnce(() => {
    const xa = -1.47;
    const xb = -2.27;
    const prof: [number, number][] = [];
    const n = 70;
    for (let i = 0; i <= n; i++) {
      const x = xa + (xb - xa) * (i / n);
      const ramp = smooth01(Math.min(i, n - i) / 5);
      prof.push([x, handleRadiusAt(handleSamples, x) + 0.016 * ramp - 0.005]);
    }
    return revolveX(prof, 72, flute);
  });
  const screwGeo = useOnce(() =>
    lathe(
      [
        [0, 0],
        [0.125, 0],
        [0.125, 0.014],
        [0.047, 0.1],
        [SHANK_R, 0.11],
        [SHANK_R, 0.52],
        [0.012, 0.645],
        [0, 0.66],
      ],
      40,
      'x',
    ),
  );
  const threadGeo = useOnce(() => threadGeometry(0.135, 0.64, SCREW_PITCH, 0.07, 0.03));
  const bladeGeo = useOnce(() => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.058);
    s.lineTo(0.09, -0.024);
    s.lineTo(0.15, -0.005);
    s.lineTo(0.15, 0.005);
    s.lineTo(0.09, 0.024);
    s.lineTo(0, 0.058);
    s.closePath();
    return extrude(s, 0.02, 0.003, 0.003, 1);
  });

  const gripNormal = useMemo(
    () =>
      proceduralNormal(
        'gripdots',
        128,
        (u, v) => {
          const d1 = Math.hypot(u - 0.25, v - 0.25);
          const d2 = Math.hypot(u - 0.75, v - 0.75);
          const d3 = Math.min(Math.hypot(u - 0.75, v + 0.25), Math.hypot(u + 0.25, v - 0.25), Math.hypot(u - 1.25, v - 0.75), Math.hypot(u - 0.75, v - 1.25));
          const d = Math.min(d1, d2, d3);
          return smooth01((0.2 - d) / 0.08);
        },
        3.5,
        [18, 10],
      ),
    [],
  );

  const redCore = useOnce(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#c2161d',
        roughness: 0.3,
        clearcoat: 0.7,
        clearcoatRoughness: 0.12,
        sheen: 0.2,
        sheenColor: new THREE.Color('#ff8080'),
      }),
  );
  const blackGrip = useOnce(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#1d1f22',
        roughness: 0.78,
        normalMap: gripNormal,
        normalScale: v2(0.9),
        sheen: 0.45,
        sheenRoughness: 0.6,
        sheenColor: new THREE.Color('#9aa0a8'),
      }),
  );
  const crv = useOnce(() => satinMetal('#e6e9ed', 0.2, 0.04, 1.8, [1, 6]));
  const blackTip = useOnce(
    () => new THREE.MeshPhysicalMaterial({ color: '#2a2c30', metalness: 0.7, roughness: 0.36, clearcoat: 0.2, envMapIntensity: 1.3 }),
  );
  const zinc = useOnce(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#cfae63',
        metalness: 0.85,
        roughness: 0.3,
        clearcoat: 0.3,
        clearcoatRoughness: 0.15,
        envMapIntensity: 1.6,
        side: THREE.DoubleSide,
      }),
  );
  const recess = useOnce(() => new THREE.MeshStandardMaterial({ color: '#2b2416', roughness: 0.7, metalness: 0.4 }));
  const countersink = useOnce(() => new THREE.MeshStandardMaterial({ color: '#7a5634', roughness: 0.92 }));
  const nylon = useOnce(() => new THREE.MeshPhysicalMaterial({ color: '#ebe7df', roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.3 }));
  const steel = useOnce(() => satinMetal('#cfd4d9', 0.3, 0.08, 1.6));
  const stand = useOnce(() => powderCoat('#2b3036'));
  const socket = useOnce(() => new THREE.MeshStandardMaterial({ color: '#15171a', roughness: 0.6, metalness: 0.3 }));

  const BLOCK_W = 0.88;
  const BLOCK_H = 1.02;
  const BLOCK_D = 0.84;
  const cradleX = 0.12;

  return (
    <group>
      {/* ---------- plinth, wood block, angle brackets ---------- */}
      <RoundedBox args={[2.4, 0.08, 1.0]} radius={0.025} smoothness={3} position={[0.75, 0.04, 0]} material={stand} castShadow receiveShadow />
      <mesh position={[BLOCK_X + BLOCK_W / 2, 0.08 + BLOCK_H / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[BLOCK_W, BLOCK_H, BLOCK_D]} />
        <VarnishedWood repeat={[0.8, 0.8]} color="#e8cfa6" clearcoat={0} roughness={0.72} />
      </mesh>
      <mesh position={[BLOCK_X - 0.0015, SD_AXIS_Y, 0]} rotation={[0, -Math.PI / 2, 0]} material={countersink}>
        <ringGeometry args={[0.045, 0.13, 40]} />
      </mesh>
      {/* a screw already driven flush */}
      <group position={[BLOCK_X - 0.002, SD_AXIS_Y + 0.3, 0.24]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={zinc}>
          <cylinderGeometry args={[0.1, 0.1, 0.004, 32]} />
        </mesh>
        <mesh position={[0, 0, 0.0022]} material={recess}>
          <boxGeometry args={[0.12, 0.028, 0.001]} />
        </mesh>
        <mesh position={[0, 0, 0.0022]} material={recess}>
          <boxGeometry args={[0.028, 0.12, 0.001]} />
        </mesh>
      </group>
      {[1, -1].map((sz) => (
        <group key={sz} position={[BLOCK_X + BLOCK_W / 2, 0, sz * BLOCK_D / 2]}>
          <mesh position={[0, 0.17, sz * 0.006]} material={steel} castShadow>
            <boxGeometry args={[0.32, 0.18, 0.012]} />
          </mesh>
          <mesh position={[0, 0.086, sz * 0.075]} material={steel} castShadow>
            <boxGeometry args={[0.32, 0.012, 0.15]} />
          </mesh>
          {[-0.09, 0.09].map((dx) => (
            <CsScrew key={dx} position={[dx, 0.2, sz * 0.0125]} rotation={[0, sz > 0 ? 0 : Math.PI, 0]} r={0.016} metal={steel} slot={socket} />
          ))}
        </group>
      ))}

      {/* ---------- roller V-cradle supporting the shaft ---------- */}
      <mesh position={[cradleX, 0.09, 0]} material={steel} castShadow>
        <cylinderGeometry args={[0.1, 0.12, 0.02, 32]} />
      </mesh>
      <Segment a={[cradleX, 0.08, 0]} b={[cradleX, SD_AXIS_Y - 0.2, 0]} r={0.035} material={steel} />
      <RoundedBox args={[0.13, 0.06, 0.3]} radius={0.012} position={[cradleX, SD_AXIS_Y - 0.19, 0]} material={stand} castShadow />
      {[-1, 1].map((sx) => (
        <mesh key={sx} position={[cradleX + sx * 0.058, SD_AXIS_Y - 0.12, 0]} material={steel} castShadow>
          <boxGeometry args={[0.012, 0.11, 0.26]} />
        </mesh>
      ))}
      {[-1, 1].map((sz) => (
        <mesh key={sz} position={[cradleX, SD_AXIS_Y - 0.078, sz * 0.078]} rotation={[0, 0, Math.PI / 2]} material={nylon} castShadow>
          <cylinderGeometry args={[0.05, 0.05, 0.1, 24]} />
        </mesh>
      ))}

      {/* ---------- screwdriver + screw (rotate about X and advance along +X) ---------- */}
      <group position={[SD_X0, SD_AXIS_Y, 0]}>
        <group ref={screwdriverRef}>
          {/* bi-material fluted handle */}
          <mesh geometry={coreGeo} material={redCore} castShadow receiveShadow />
          <mesh geometry={gripGeo} material={blackGrip} castShadow receiveShadow />
          <mesh position={[-2.417, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={socket}>
            <cylinderGeometry args={[0.085, 0.085, 0.006, 32]} />
          </mesh>
          <Text position={[-2.421, 0, 0]} rotation={[0, -Math.PI / 2, 0]} fontSize={0.06} fontWeight={700} color="#e8e8e8" anchorX="center" anchorY="middle">
            PH2
          </Text>
          {/* hex bolster + chrome-vanadium shaft + blackened Phillips tip */}
          <mesh position={[-1.255, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={crv} castShadow>
            <cylinderGeometry args={[0.095, 0.095, 0.09, 6]} />
          </mesh>
          <mesh position={[-0.685, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={crv} castShadow>
            <cylinderGeometry args={[0.06, 0.06, 1.05, 24]} />
          </mesh>
          <Text position={[-0.75, 0.0615, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.034} letterSpacing={0.08} color="#4b5259" anchorX="center" anchorY="middle">
            CR-V  PH2 x 100
          </Text>
          <mesh position={[-0.11, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={blackTip} castShadow>
            <cylinderGeometry args={[0.06, 0.06, 0.1, 24]} />
          </mesh>
          <mesh position={[0.005, 0, 0]} rotation={[0, 0, -Math.PI / 2]} material={blackTip}>
            <cylinderGeometry args={[0.012, 0.045, 0.13, 16]} />
          </mesh>
          <mesh geometry={bladeGeo} position={[-0.06, 0, 0]} material={blackTip} castShadow />
          <mesh geometry={bladeGeo} position={[-0.06, 0, 0]} rotation={[Math.PI / 2, 0, 0]} material={blackTip} castShadow />

          {/* countersunk Phillips wood screw, head face at x = 0 */}
          <mesh geometry={screwGeo} material={zinc} castShadow receiveShadow />
          <mesh geometry={threadGeo} material={zinc} castShadow />
          <mesh position={[-0.001, 0, 0]} material={recess}>
            <boxGeometry args={[0.004, 0.15, 0.034]} />
          </mesh>
          <mesh position={[-0.001, 0, 0]} material={recess}>
            <boxGeometry args={[0.004, 0.034, 0.15]} />
          </mesh>
        </group>
      </group>
    </group>
  );
};

/* ============================================================================
 * Pin-marker anchor points for the scene (station frame, deck at y = 0)
 * ========================================================================== */

export const WA_PINS = {
  gir: {
    big: [CHAIN_C1_X, DRIVE_H + 1.08, 0.25] as V3,
    small: [CHAIN_C2_X, DRIVE_H + 0.68, 0.25] as V3,
  },
  setir: {
    rim: [RIM_R + 0.12, WHEEL_Y + 0.12, 0.05] as V3,
    shaft: [0.16, WHEEL_Y + 1.34 * Math.sin(WHEEL_TILT), -1.34 * Math.cos(WHEEL_TILT)] as V3,
  },
  pintu: {
    lever: [HANDLE_X - 0.55, HANDLE_Y + 0.22, 0.45] as V3,
    spindle: [HANDLE_X, HANDLE_Y + 0.32, 0.32] as V3,
  },
  obeng: {
    handle: [SD_X0 - 1.86, SD_AXIS_Y + 0.45, 0] as V3,
    shaft: [SD_X0 - 0.6, SD_AXIS_Y + 0.22, 0] as V3,
  },
};
