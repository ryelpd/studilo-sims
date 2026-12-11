import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import { CastIronMaterial, Glass, GLASS_RENDER_ORDER, GranularPile, LIQUID_RENDER_ORDER, Puffs, SteelMaterial } from '../labGlassware';
import { getGranularMaps } from '../pbr/textures';
import { useBaro } from '../../../store/baroStore';
import { fmt, xylemTransport } from '../../../physics/fluidEngine';
import {
  AnalogGauge,
  Arrow,
  GaugeSpec,
  V3,
  clamp,
  fbm2,
  heightToNormalCanvas,
  lerp,
  linToSrgb,
  makeCanvas,
  rng,
  setArrowLength,
  shellGeometry,
  taperTube,
  tissueMaps,
  toTex,
  useDisposable,
} from './bioFluidKit';
import { DisplayPlinth } from './bioFluidHeart';

/* ============================================================================
 * Sub-Lab 5B: potted young tree (cutaway pot shows the roots), a sun lamp,
 * a hygrometer and a magnified longitudinal model of xylem vessels.
 * ========================================================================== */

const T = TABLE_TOP_Y;
const POT_X = -4.3;
const POT_Z = 0.25;
const POT_Y0 = 0.08;
const POT_Y1 = 1.25;
const SOIL_TOP = 1.08;
const POT_PSI_C = Math.atan2(0.5, 0.866);
const POT_W = 0.72;
const POT_PSI0 = POT_PSI_C + POT_W;
const POT_PSI1 = POT_PSI_C + Math.PI * 2 - POT_W;
const potOuter = (y: number) => 0.5 + (0.18 * (y - POT_Y0)) / (POT_Y1 - POT_Y0);
const potInner = (y: number) => potOuter(y) - 0.06;

// Magnified model
const VX = [0.5, 0.9, 1.3];
const VY0 = T + 0.58;
const VY1 = T + 4.15;
const VH = VY1 - VY0;
const VR = 0.125;
const TREE_REF_M = 15;
const MOL_PER_VESSEL = 80;
const SOIL_MOL = 60;
const CHAIN_N = 27;
const CHAIN_SP = 0.135;

/* ---------------------------------------------------------------------------
 * Helpers
 * ------------------------------------------------------------------------- */

function gradientColors(geo: THREE.BufferGeometry, c0: string, c1: string, bias = 1) {
  const uv = geo.getAttribute('uv');
  const a = new THREE.Color(c0);
  const b = new THREE.Color(c1);
  const col = new Float32Array(uv.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < uv.count; i++) {
    c.copy(a).lerp(b, Math.pow(uv.getX(i), bias));
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

function leafGeometry(L = 0.42, W = 0.17) {
  const nu = 8;
  const nv = 14;
  const pos: number[] = [];
  const uv: number[] = [];
  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    const hw = (W / 2) * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.8)), 0.85);
    for (let i = 0; i <= nu; i++) {
      const u = (i / nu) * 2 - 1;
      const x = u * hw;
      const fold = Math.abs(x) * 0.32;
      const droop = -0.12 * v * v;
      pos.push(x, v * L, fold + droop + 0.012 * Math.sin(v * 9 + u * 2));
      uv.push(u * 0.5 + 0.5, v);
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i;
      const b = a + nu + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function leafMaps() {
  const W = 128;
  const H = 256;
  const { canvas, ctx } = makeCanvas(W, H);
  const img = ctx.createImageData(W, H);
  const h = new Float32Array(W * H);
  const base = new THREE.Color('#3f7a2e');
  const tip = new THREE.Color('#5b9a3c');
  const vein = new THREE.Color('#a9cf78');
  const c = new THREE.Color();
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const v = 1 - y / H;
      const du = Math.abs(u - 0.5);
      const mid = Math.exp(-((du / 0.018) ** 2));
      // lateral veins: curved lines leaving the midrib towards the tip
      const lat = Math.pow(Math.max(0, Math.sin((v - du * 0.9) * Math.PI * 16)), 40) * smoothDist(du);
      const n = fbm2(u * 12, v * 24, 1e6, 3, 3);
      c.copy(base).lerp(tip, v * 0.7).multiplyScalar(0.88 + 0.22 * n);
      c.lerp(vein, Math.min(1, mid * 0.9 + lat * 0.45));
      const edge = Math.max(0, du - 0.42) * 4;
      c.multiplyScalar(1 - edge * 0.25);
      const i = (y * W + x) * 4;
      img.data[i] = linToSrgb(c.r);
      img.data[i + 1] = linToSrgb(c.g);
      img.data[i + 2] = linToSrgb(c.b);
      img.data[i + 3] = 255;
      h[y * W + x] = mid * 1.2 + lat * 0.6 + n * 0.25;
    }
  }
  ctx.putImageData(img, 0, 0);
  const map = toTex(canvas, true, [1, 1], false);
  const normalMap = toTex(heightToNormalCanvas(h, W, H, 1.8, false), false, [1, 1], false);
  return {
    map,
    normalMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
    },
  };
}
const smoothDist = (du: number) => (du > 0.03 && du < 0.46 ? 1 : 0);

function rootSectionTexture() {
  const S = 256;
  const { canvas, ctx } = makeCanvas(S);
  const c = S / 2;
  ctx.fillStyle = '#eadbb4';
  ctx.fillRect(0, 0, S, S);
  // cortex cells
  const r = rng(17);
  for (let i = 0; i < 260; i++) {
    const a = r() * Math.PI * 2;
    const d = 40 + r() * 82;
    ctx.strokeStyle = 'rgba(160,130,80,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(c + Math.cos(a) * d, c + Math.sin(a) * d, 5 + r() * 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  // endodermis ring + stele
  ctx.strokeStyle = '#9a6a32';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(c, c, 38, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f3e7c8';
  ctx.beginPath();
  ctx.arc(c, c, 35, 0, Math.PI * 2);
  ctx.fill();
  // xylem star (4 arms)
  ctx.fillStyle = '#c0643c';
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    for (let s = 0; s < 4; s++) {
      ctx.beginPath();
      ctx.arc(c + Math.cos(a) * (6 + s * 7), c + Math.sin(a) * (6 + s * 7), 4.5 - s * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return toTex(canvas, true, [1, 1], false);
}

class Helix extends THREE.Curve<THREE.Vector3> {
  r: number;
  h: number;
  turns: number;
  phase: number;
  constructor(r: number, h: number, turns: number, phase = 0) {
    super();
    this.r = r;
    this.h = h;
    this.turns = turns;
    this.phase = phase;
  }
  getPoint(t: number, target = new THREE.Vector3()) {
    const a = t * this.turns * Math.PI * 2 + this.phase;
    return target.set(Math.cos(a) * this.r, t * this.h, Math.sin(a) * this.r);
  }
}

/* ---------------------------------------------------------------------------
 * Potted plant
 * ------------------------------------------------------------------------- */

const PottedPlant: React.FC<{ transpiration: boolean; rate: number }> = ({ transpiration, rate }) => {
  const terracotta = useMemo(() => getGranularMaps('#b8673e', 0.16, [3, 3]), []);
  const soil = useMemo(() => getGranularMaps('#4a3322', 0.55, [3, 3]), []);
  const bark = useDisposable(() => tissueMaps({ base: '#ffffff', seed: 71, streaks: 12, warp: 0.4, contrast: 0.35, mottle: 0.2, normalStrength: 2, repeat: [6, 1] }), []);
  const leaf = useDisposable(() => leafMaps(), []);

  const mats = useMemo(() => {
    const pot = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      sheen: 0.2,
      sheenColor: new THREE.Color('#ffd9c0'),
      map: terracotta.map,
      normalMap: terracotta.normalMap,
      roughness: 0.86,
      side: THREE.DoubleSide,
    });
    const potCut = new THREE.MeshPhysicalMaterial({ color: '#d9cfc8', map: terracotta.map, normalMap: terracotta.normalMap, roughness: 0.95, side: THREE.DoubleSide });
    const soilM = new THREE.MeshStandardMaterial({ color: '#e8ddd2', map: soil.map, normalMap: soil.normalMap, roughness: 0.97, side: THREE.DoubleSide });
    const root = new THREE.MeshPhysicalMaterial({ color: '#d6bf91', roughness: 0.55, sheen: 0.5, sheenColor: new THREE.Color('#fff2d0'), clearcoat: 0.15 });
    const stem = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      map: bark.map,
      normalMap: bark.normalMap,
      roughness: 0.62,
      clearcoat: 0.1,
    });
    const leafM = new THREE.MeshPhysicalMaterial({
      map: leaf.map,
      normalMap: leaf.normalMap,
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughness: 0.42,
      clearcoat: 0.35,
      clearcoatRoughness: 0.35,
      sheen: 0.35,
      sheenColor: new THREE.Color('#c8eaa0'),
      side: THREE.DoubleSide,
    });
    return { pot, potCut, soilM, root, stem, leafM };
  }, [terracotta, soil, bark, leaf]);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);

  const potGeo = useDisposable(
    () =>
      shellGeometry({ y0: POT_Y0, y1: POT_Y1, ny: 10, psi0: POT_PSI0, psi1: POT_PSI1, npsi: 72, nr: 2, rOut: potOuter, rIn: potInner, capTop: true }),
    [],
  );
  const floorGeo = useDisposable(
    () => shellGeometry({ y0: POT_Y0, y1: POT_Y0 + 0.07, ny: 1, psi0: POT_PSI0, psi1: POT_PSI1, npsi: 72, nr: 2, rOut: (y) => potInner(y) + 0.002, capBottom: true, capTop: true }),
    [],
  );
  const soilGeo = useDisposable(
    () =>
      shellGeometry({
        y0: POT_Y0 + 0.07,
        y1: SOIL_TOP,
        ny: 12,
        psi0: POT_PSI0,
        psi1: POT_PSI1,
        npsi: 72,
        nr: 6,
        rOut: (y) => potInner(y) - 0.003,
        capTop: true,
      }),
    [],
  );
  const rimGeo = useDisposable(() => new THREE.TorusGeometry(potOuter(POT_Y1) + 0.01, 0.045, 14, 72, POT_PSI1 - POT_PSI0).rotateX(Math.PI / 2).rotateY(0), []);
  const saucerGeo = useDisposable(() => {
    const pts = [
      [0.001, 0],
      [0.62, 0],
      [0.7, 0.02],
      [0.74, 0.09],
      [0.72, 0.1],
      [0.66, 0.035],
      [0.001, 0.035],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    return new THREE.LatheGeometry(pts, 64);
  }, []);

  /* Roots drawn on both cut faces of the soil */
  const rootGeos = useMemo(() => {
    const r = rng(23);
    const out: THREE.BufferGeometry[] = [];
    const planes = [
      { psi: POT_PSI0, n: new THREE.Vector3(Math.cos(POT_PSI0), 0, -Math.sin(POT_PSI0)).negate() },
      { psi: POT_PSI1, n: new THREE.Vector3(Math.cos(POT_PSI1), 0, -Math.sin(POT_PSI1)) },
    ];
    planes.forEach(({ psi, n }) => {
      const map = (rr: number, y: number): V3 => {
        const p = new THREE.Vector3(rr * Math.sin(psi), y, rr * Math.cos(psi)).addScaledVector(n, 0.008);
        return [p.x, p.y, p.z];
      };
      const tap: V3[] = [map(0.02, SOIL_TOP + 0.01), map(0.04, 0.85), map(0.03, 0.6), map(0.06, 0.35), map(0.05, 0.22)];
      out.push(taperTube(tap, (t) => lerp(0.035, 0.01, t), 32, 8));
      for (let k = 0; k < 6; k++) {
        const ys = lerp(1.0, 0.42, k / 5) + (r() - 0.5) * 0.05;
        const re = Math.min(potInner(ys) - 0.07, 0.22 + r() * 0.22);
        const ye = ys - 0.1 - r() * 0.28;
        const pts: V3[] = [map(0.035, ys), map(re * 0.35, ys - 0.03 - r() * 0.04), map(re * 0.7, lerp(ys, ye, 0.6) + (r() - 0.5) * 0.04), map(re, ye)];
        out.push(taperTube(pts, (t) => lerp(0.017, 0.005, t), 24, 6));
        const ms = 0.45 + r() * 0.2;
        const br: V3[] = [
          map(re * ms, lerp(ys, ye, ms)),
          map(re * ms + 0.05, lerp(ys, ye, ms) - 0.08),
          map(re * ms + 0.02 + r() * 0.06, lerp(ys, ye, ms) - 0.16 - r() * 0.1),
        ];
        out.push(taperTube(br, (t) => lerp(0.009, 0.003, t), 16, 5));
      }
    });
    return out;
  }, []);
  useEffect(() => () => rootGeos.forEach((g) => g.dispose()), [rootGeos]);

  /* Stem, branches and leaves */
  const stemPath: V3[] = [
    [0, 0.9, 0],
    [0.03, 1.6, 0.02],
    [-0.02, 2.3, -0.03],
    [0.025, 3.0, 0.0],
    [0.0, 3.7, 0.03],
    [0.01, 4.35, 0.0],
  ];
  const stemCurve = useMemo(() => new THREE.CatmullRomCurve3(stemPath.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), []); // eslint-disable-line react-hooks/exhaustive-deps
  const stemGeo = useDisposable(() => gradientColors(taperTube(stemCurve, (t) => lerp(0.075, 0.018, Math.pow(t, 0.8)), 64, 14), '#6e5a3c', '#5f8a3a', 1.6), [stemCurve]);

  const { branchGeos, leafMatrices, puffSpots } = useMemo(() => {
    const r = rng(57);
    const geos: THREE.BufferGeometry[] = [];
    const mats4: THREE.Matrix4[] = [];
    const spots: V3[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    const addLeaf = (p: THREE.Vector3, d: THREE.Vector3, scale: number) => {
      const y = d.clone().normalize();
      const z = up.clone().sub(y.clone().multiplyScalar(y.dot(up))).normalize();
      if (z.lengthSq() < 1e-4) z.set(0, 0, 1);
      const x = y.clone().cross(z).normalize();
      const roll = new THREE.Quaternion().setFromAxisAngle(y, (r() - 0.5) * 0.8);
      const m = new THREE.Matrix4().makeBasis(x, y, z);
      const q = new THREE.Quaternion().setFromRotationMatrix(m).premultiply(roll);
      mats4.push(new THREE.Matrix4().compose(p, q, new THREE.Vector3(scale, scale, scale)));
    };
    for (let k = 0; k < 8; k++) {
      const h = 1.75 + k * 0.32;
      const t0 = clamp((h - 0.9) / 3.45, 0, 1);
      const p0 = stemCurve.getPointAt(t0);
      const a = k * 2.4 + 0.5;
      const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const len = 1.05 - k * 0.07 + r() * 0.15;
      const pts = [
        p0.clone(),
        p0.clone().addScaledVector(out, len * 0.35).add(new THREE.Vector3(0, 0.14, 0)),
        p0.clone().addScaledVector(out, len * 0.7).add(new THREE.Vector3(0, 0.28, 0)),
        p0.clone().addScaledVector(out, len).add(new THREE.Vector3(0, 0.34 - 0.06 * r(), 0)),
      ];
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
      geos.push(gradientColors(taperTube(curve, (t) => lerp(0.03, 0.007, t), 24, 8), '#6a5a3a', '#5c8a3a', 0.6));
      for (let i = 0; i < 8; i++) {
        const t = 0.25 + (i / 7) * 0.72;
        const p = curve.getPointAt(t);
        const tg = curve.getTangentAt(t);
        const side = tg.clone().cross(up).normalize().multiplyScalar(i % 2 ? 1 : -1);
        const d = tg.clone().multiplyScalar(0.55).add(side.clone().multiplyScalar(0.8)).add(up.clone().multiplyScalar(0.3));
        addLeaf(p.clone().addScaledVector(side, 0.015), d, 1.2 + r() * 0.45);
      }
      addLeaf(curve.getPointAt(1), curve.getTangentAt(1).add(new THREE.Vector3(0, 0.25, 0)), 1.45);
      if (k % 2 === 0) spots.push(curve.getPointAt(0.8).toArray() as V3);
    }
    const top = stemCurve.getPointAt(1);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      addLeaf(top, new THREE.Vector3(Math.cos(a) * 0.8, 0.7, Math.sin(a) * 0.8), 1.0 + r() * 0.3);
    }
    spots.push(top.toArray() as V3);
    return { branchGeos: geos, leafMatrices: mats4, puffSpots: spots };
  }, [stemCurve]);
  useEffect(() => () => branchGeos.forEach((g) => g.dispose()), [branchGeos]);

  const leafGeo = useDisposable(() => leafGeometry(), []);
  const leafRef = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = leafRef.current;
    if (!m) return;
    const c = new THREE.Color();
    const r = rng(8);
    leafMatrices.forEach((mx, i) => {
      m.setMatrixAt(i, mx);
      c.setRGB(1, 1, 1).offsetHSL((r() - 0.5) * 0.04, 0, (r() - 0.5) * 0.12);
      m.setColorAt(i, c);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [leafMatrices, leafGeo, mats.leafM]);

  return (
    <group position={[POT_X, T, POT_Z]}>
      <mesh geometry={saucerGeo} material={mats.pot} castShadow receiveShadow />
      <mesh geometry={potGeo} material={[mats.pot, mats.potCut, mats.pot]} castShadow receiveShadow />
      <mesh geometry={rimGeo} material={mats.pot} position={[0, POT_Y1, 0]} rotation={[0, POT_PSI1 - Math.PI / 2, 0]} castShadow />
      <mesh geometry={floorGeo} material={[mats.potCut, mats.potCut, mats.potCut]} receiveShadow />
      <mesh geometry={soilGeo} material={[mats.soilM, mats.soilM, mats.soilM]} receiveShadow />
      {rootGeos.map((g, i) => (
        <mesh key={i} geometry={g} material={mats.root} castShadow />
      ))}
      <mesh geometry={stemGeo} material={mats.stem} castShadow receiveShadow />
      {branchGeos.map((g, i) => (
        <mesh key={i} geometry={g} material={mats.stem} castShadow />
      ))}
      <instancedMesh ref={leafRef} args={[leafGeo, mats.leafM, leafMatrices.length]} castShadow receiveShadow />
      {puffSpots.map((p, i) => (
        <group key={i} position={p}>
          <Puffs active={transpiration && rate > 0.02} count={6} height={0.9} spread={0.35} size={0.22 + rate * 0.3} opacity={0.08 + rate * 0.3} color="#eef6ff" />
        </group>
      ))}
      {/* Section marker on the stem (links to the magnified model) */}
      <mesh position={[stemCurve.getPointAt(0.4).x, 2.28, stemCurve.getPointAt(0.4).z]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.095, 0.012, 10, 40]} />
        <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.4} roughness={0.4} />
      </mesh>
    </group>
  );
};

/* ---------------------------------------------------------------------------
 * Sun lamp and hygrometer
 * ------------------------------------------------------------------------- */

const SunLamp: React.FC<{ sunlight: number }> = ({ sunlight }) => {
  const base: V3 = [-6.2, T, -1.7];
  const rodTop = new THREE.Vector3(-6.2, T + 4.75, -1.7);
  const head = useMemo(() => new THREE.Vector3(-5.6, T + 4.95, -1.05), []);
  const target = useMemo(() => new THREE.Vector3(POT_X - 0.1, T + 3.2, POT_Z), []);
  const dir = useMemo(() => target.clone().sub(head).normalize(), [head, target]);
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir), [dir]);
  const dist = head.distanceTo(target);
  const tgtObj = useMemo(() => new THREE.Object3D(), []);
  const shadeGeo = useDisposable(() => {
    const pts = [
      [0.06, 0.26],
      [0.1, 0.23],
      [0.2, 0.13],
      [0.3, -0.01],
      [0.36, -0.15],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    return new THREE.LatheGeometry(pts, 48);
  }, []);
  const beamGeo = useDisposable(() => new THREE.ConeGeometry(1.25, dist, 40, 1, true), [dist]);
  const s = clamp(sunlight, 0, 1);
  const armMid = rodTop.clone().add(head).multiplyScalar(0.5);
  const armQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), head.clone().sub(rodTop).normalize());
  return (
    <group>
      <primitive object={tgtObj} position={target} />
      <mesh position={[base[0], T + 0.04, base[2]]} castShadow receiveShadow>
        <cylinderGeometry args={[0.38, 0.42, 0.08, 40]} />
        <CastIronMaterial color="#23262b" />
      </mesh>
      <mesh position={[base[0], T + 2.42, base[2]]} castShadow>
        <cylinderGeometry args={[0.035, 0.035, 4.7, 16]} />
        <SteelMaterial roughness={0.15} />
      </mesh>
      <mesh position={armMid} quaternion={armQ} castShadow>
        <cylinderGeometry args={[0.028, 0.028, rodTop.distanceTo(head), 14]} />
        <SteelMaterial roughness={0.15} />
      </mesh>
      <mesh position={rodTop}>
        <sphereGeometry args={[0.06, 16, 12]} />
        <SteelMaterial roughness={0.2} />
      </mesh>
      <group position={head} quaternion={q}>
        <mesh geometry={shadeGeo} castShadow>
          <meshPhysicalMaterial color="#1f3b36" roughness={0.35} metalness={0.3} clearcoat={0.9} clearcoatRoughness={0.12} />
        </mesh>
        <mesh geometry={shadeGeo} scale={[0.96, 0.98, 0.96]} position={[0, -0.005, 0]}>
          <meshStandardMaterial color="#eef1f4" metalness={1} roughness={0.22} side={THREE.BackSide} />
        </mesh>
        <mesh position={[0, 0.02, 0]}>
          <sphereGeometry args={[0.12, 24, 16]} />
          <meshStandardMaterial color="#fff6e6" emissive="#ffe0a8" emissiveIntensity={0.15 + s * 6} roughness={0.2} />
        </mesh>
        <spotLight
          position={[0, 0, 0]}
          target={tgtObj}
          intensity={s * 34}
          distance={11}
          angle={0.62}
          penumbra={0.7}
          decay={2}
          color="#ffe4b8"
        />
      </group>
      <mesh position={head.clone().addScaledVector(dir, dist / 2)} quaternion={q} renderOrder={GLASS_RENDER_ORDER + 4}>
        <primitive object={beamGeo} attach="geometry" />
        <meshBasicMaterial color="#ffe6b5" transparent opacity={0.045 * s} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <LabLabel position={[base[0] + 0.1, T + 3.3, base[2] + 0.35]} text={`Lampu: ${fmt(s * 100)} %`} fontSize={0.15} color="#92400e" />
    </group>
  );
};

const HYGRO: GaugeSpec = {
  min: 0,
  max: 100,
  minor: 2,
  major: 10,
  labelStep: 20,
  startDeg: -135,
  sweepDeg: 270,
  unit: '% RH',
  brand: 'HIGROMETER',
  zones: [
    { from: 0, to: 35, color: '#f59e0b' },
    { from: 35, to: 65, color: '#22c55e' },
    { from: 65, to: 100, color: '#3b82f6' },
  ],
};

const Hygrometer: React.FC<{ humidity: number }> = ({ humidity }) => {
  const h = useRef(humidity);
  useEffect(() => {
    h.current = humidity;
  }, [humidity]);
  const pos: V3 = [-2.35, T + 0.72, 1.75];
  return (
    <group>
      <mesh position={[pos[0], T + 0.03, pos[2] - 0.08]} castShadow receiveShadow>
        <cylinderGeometry args={[0.22, 0.25, 0.06, 32]} />
        <CastIronMaterial color="#2a2d31" />
      </mesh>
      <mesh position={[pos[0], T + 0.22, pos[2] - 0.08]} castShadow>
        <cylinderGeometry args={[0.022, 0.022, 0.36, 12]} />
        <SteelMaterial roughness={0.18} />
      </mesh>
      <group position={pos} rotation={[-0.18, 0.42, 0]}>
        <AnalogGauge spec={HYGRO} radius={0.32} getValue={() => h.current * 100} caseColor="#e9e5db" needleColor="#b91c1c" />
      </group>
      <LabLabel position={[pos[0] + 0.15, T + 0.1, pos[2] + 0.55]} text={`Kelembapan udara ${fmt(humidity * 100)} %`} fontSize={0.13} color="#1e3a8a" />
    </group>
  );
};

/* ---------------------------------------------------------------------------
 * Magnified xylem model
 * ------------------------------------------------------------------------- */

interface Mol {
  v: number;
  rho: number;
  th: number;
  f: number;
  j: number;
}

const XylemModel: React.FC<{
  rootPressure: boolean;
  capillary: boolean;
  transpiration: boolean;
  sunlight: number;
  rate: number;
  flow: number;
  totalM: number;
  rootM: number;
  capM: number;
  pullM: number;
  pullMPa: number;
}> = (p) => {
  const live = useRef(p);
  useEffect(() => {
    live.current = p;
  });

  /* Materials */
  const ligninMaps = useDisposable(() => tissueMaps({ base: '#b08a3e', seed: 81, streaks: 8, contrast: 0.25, normalStrength: 1.5 }), []);
  const rootMaps = useDisposable(() => tissueMaps({ base: '#e5d3a6', seed: 82, streaks: 20, warp: 0.4, contrast: 0.18, mottle: 0.2, normalStrength: 1.4, repeat: [4, 1] }), []);
  const rootSec = useDisposable(() => rootSectionTexture(), []);
  const mats = useMemo(() => {
    const lignin = new THREE.MeshPhysicalMaterial({ map: ligninMaps.map, normalMap: ligninMaps.normalMap, roughness: 0.45, clearcoat: 0.35, sheen: 0.3, sheenColor: new THREE.Color('#ffe9b0') });
    const root = new THREE.MeshPhysicalMaterial({
      map: rootMaps.map,
      normalMap: rootMaps.normalMap,
      roughness: 0.48,
      sheen: 0.6,
      sheenColor: new THREE.Color('#fff4d6'),
      clearcoat: 0.25,
      clearcoatRoughness: 0.4,
    });
    const hair = new THREE.MeshPhysicalMaterial({ color: '#f1e6c8', roughness: 0.4, sheen: 0.6, sheenColor: new THREE.Color('#ffffff') });
    const water = new THREE.MeshPhysicalMaterial({
      color: '#6fb6e4',
      transparent: true,
      opacity: 0.32,
      roughness: 0.04,
      ior: 1.33,
      clearcoat: 0.6,
      clearcoatRoughness: 0.05,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mol = new THREE.MeshPhysicalMaterial({ color: '#2f7fe0', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, emissive: '#0b3a80', emissiveIntensity: 0.25 });
    const chain = new THREE.MeshPhysicalMaterial({ color: '#1e5bc6', roughness: 0.15, clearcoat: 1, emissive: '#0b3a80', emissiveIntensity: 0.3 });
    const bond = new THREE.MeshStandardMaterial({ color: '#dbeafe', emissive: '#93c5fd', emissiveIntensity: 0.4, roughness: 0.3 });
    const parenchyma = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.45, sheen: 0.5, sheenColor: new THREE.Color('#f4ffe0'), clearcoat: 0.4, clearcoatRoughness: 0.3 });
    const palisade = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.4, sheen: 0.4, sheenColor: new THREE.Color('#d8ffb0'), clearcoat: 0.3 });
    const epidermis = new THREE.MeshPhysicalMaterial({ color: '#b9db94', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.3, sheenColor: new THREE.Color('#ffffff') });
    const guard = new THREE.MeshPhysicalMaterial({ color: '#5ea548', roughness: 0.35, clearcoat: 0.6 });
    const sheath = new THREE.MeshPhysicalMaterial({ color: '#d6e8b2', roughness: 0.4, clearcoat: 0.5, sheen: 0.4, sheenColor: new THREE.Color('#ffffff') });
    const rootCut = new THREE.MeshPhysicalMaterial({ map: rootSec, roughness: 0.45, clearcoat: 0.4, side: THREE.DoubleSide });
    return { lignin, root, hair, water, mol, chain, bond, parenchyma, palisade, epidermis, guard, sheath, rootCut };
  }, [ligninMaps, rootMaps, rootSec]);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);

  /* Static geometry */
  const rootPath: V3[] = [
    [-0.42, T + 0.53, 0.05],
    [0.3, T + 0.52, 0.02],
    [1.1, T + 0.5, -0.02],
    [1.75, T + 0.47, -0.04],
    [2.05, T + 0.44, -0.05],
  ];
  const rootGeo = useDisposable(() => taperTube(rootPath, (t) => 0.165 * (1 - 0.88 * Math.pow(t, 7)), 64, 24), []);
  const helixGeos = useMemo(
    () => [
      new THREE.TubeGeometry(new Helix(VR - 0.006, VH, VH / 0.1), Math.round((VH / 0.1) * 14), 0.009, 6, false),
      new THREE.TubeGeometry(new Helix(VR - 0.006, VH, VH / 0.17), Math.round((VH / 0.17) * 14), 0.0085, 6, false),
      new THREE.TubeGeometry(new Helix(VR - 0.006, VH, VH / 0.17, Math.PI), Math.round((VH / 0.17) * 14), 0.0085, 6, false),
    ],
    [],
  );
  useEffect(() => () => helixGeos.forEach((g) => g.dispose()), [helixGeos]);
  const annulusRef = useRef<THREE.InstancedMesh>(null);
  const annuliCount = Math.floor(VH / 0.12);
  const glassGeo = useDisposable(() => new THREE.CylinderGeometry(VR, VR, VH, 40, 1, true), []);
  const colGeo = useDisposable(() => new THREE.CylinderGeometry(VR - 0.014, VR - 0.014, 1, 32, 1, false).translate(0, 0.5, 0), []);
  const meniscusGeo = useDisposable(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 12; i++) {
      const r = (i / 12) * (VR - 0.014);
      pts.push(new THREE.Vector2(Math.max(0.001, r), 0.07 * Math.pow(r / (VR - 0.014), 2.4)));
    }
    return new THREE.LatheGeometry(pts, 32);
  }, []);
  const molGeo = useDisposable(() => new THREE.IcosahedronGeometry(1, 2), []);
  const unitCyl = useDisposable(() => new THREE.CylinderGeometry(1, 1, 1, 6).translate(0, 0.5, 0), []);
  const capsuleGeo = useDisposable(() => new THREE.CapsuleGeometry(1, 1.6, 6, 14), []);

  useEffect(() => {
    const m = annulusRef.current;
    if (!m) return;
    const o = new THREE.Object3D();
    for (let i = 0; i < annuliCount; i++) {
      o.position.set(VX[0], VY0 + 0.06 + i * 0.12, 0);
      o.rotation.set(Math.PI / 2, 0, 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  }, [annuliCount, mats]);

  /* Tissue backdrop (parenchyma) and leaf cells */
  const tissue = useMemo(() => {
    const r = rng(33);
    const cells: { p: V3; s: V3; c: THREE.Color }[] = [];
    for (let col = 0; col < 9; col++) {
      for (let row = 0; row < 10; row++) {
        const x = 0.1 + col * 0.2 + (row % 2) * 0.05;
        const y = VY0 + 0.25 + row * 0.34 + (r() - 0.5) * 0.04;
        cells.push({ p: [x, y, -0.3 - r() * 0.04], s: [0.085, 0.1, 0.07], c: new THREE.Color('#cfe2ae').offsetHSL((r() - 0.5) * 0.04, 0, (r() - 0.5) * 0.1) });
      }
    }
    [-0.02, 1.82].forEach((x) => {
      for (let row = 0; row < 10; row++) {
        cells.push({ p: [x, VY0 + 0.25 + row * 0.34, 0], s: [0.09, 0.1, 0.09], c: new THREE.Color('#d7e7b8').offsetHSL(0, 0, (r() - 0.5) * 0.1) });
      }
    });
    const palisade: { p: V3; c: THREE.Color }[] = [];
    for (let i = 0; i < 15; i++) {
      for (let k = 0; k < 5; k++) {
        palisade.push({ p: [-0.2 + i * 0.155 + (r() - 0.5) * 0.02, VY1 + 0.32, -0.38 + k * 0.19 + (r() - 0.5) * 0.02], c: new THREE.Color('#3f8a33').offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.1) });
      }
    }
    const spongy: { p: V3; s: number; c: THREE.Color }[] = [];
    for (let i = 0; i < 44; i++) {
      spongy.push({
        p: [-0.25 + r() * 2.3, VY1 + 0.14 + r() * 0.1, -0.45 + r() * 0.9],
        s: 0.05 + r() * 0.03,
        c: new THREE.Color('#6fae52').offsetHSL((r() - 0.5) * 0.04, 0, (r() - 0.5) * 0.12),
      });
    }
    return { cells, palisade, spongy };
  }, []);
  const parRef = useRef<THREE.InstancedMesh>(null);
  const palRef = useRef<THREE.InstancedMesh>(null);
  const spgRef = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const o = new THREE.Object3D();
    const fill = (m: THREE.InstancedMesh | null, list: { p: V3; c: THREE.Color }[], scale: (i: number) => V3) => {
      if (!m) return;
      list.forEach((c, i) => {
        o.position.set(...c.p);
        o.rotation.set(0, 0, 0);
        o.scale.set(...scale(i));
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
        m.setColorAt(i, c.c);
      });
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
    };
    fill(parRef.current, tissue.cells, (i) => tissue.cells[i].s);
    fill(palRef.current, tissue.palisade, () => [0.062, 0.055, 0.062]);
    fill(spgRef.current, tissue.spongy, (i) => [tissue.spongy[i].s, tissue.spongy[i].s * 0.85, tissue.spongy[i].s]);
  }, [tissue, capsuleGeo, molGeo, mats]);

  /* Root hairs */
  const hairRef = useRef<THREE.InstancedMesh>(null);
  const HAIRS = 90;
  useEffect(() => {
    const m = hairRef.current;
    if (!m) return;
    const r = rng(44);
    const o = new THREE.Object3D();
    const curve = new THREE.CatmullRomCurve3(rootPath.map((q) => new THREE.Vector3(...q)), false, 'centripetal');
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < HAIRS; i++) {
      const t = 0.18 + r() * 0.58;
      const c = curve.getPointAt(t);
      const a = Math.PI * (0.15 + r() * 1.7); // around the root, avoiding straight up
      const d = new THREE.Vector3(0, -Math.sin(a), Math.cos(a));
      const rr = 0.165 * (1 - 0.88 * Math.pow(t, 7));
      o.position.copy(c).addScaledVector(d, rr * 0.92);
      o.quaternion.setFromUnitVectors(up, d.clone().add(new THREE.Vector3((r() - 0.5) * 0.5, -0.2, 0)).normalize());
      o.scale.set(0.005, 0.12 + r() * 0.2, 0.005);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [unitCyl, mats]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Animated parts */
  const molRef = useRef<THREE.InstancedMesh>(null);
  const soilRef = useRef<THREE.InstancedMesh>(null);
  const chainRef = useRef<THREE.InstancedMesh>(null);
  const bondRef = useRef<THREE.InstancedMesh>(null);
  const colRefs = useRef<(THREE.Mesh | null)[]>([]);
  const menRefs = useRef<(THREE.Mesh | null)[]>([]);
  const adhRefs = useRef<(THREE.Group | null)[]>([]);
  const rootArrowRefs = useRef<(THREE.Group | null)[]>([]);
  const pullArrowRefs = useRef<(THREE.Group | null)[]>([]);
  const barRefs = useRef<(THREE.Mesh | null)[]>([]);
  const overflowRef = useRef<THREE.Mesh>(null);

  const mols = useMemo<Mol[]>(() => {
    const r = rng(66);
    return Array.from({ length: MOL_PER_VESSEL * 3 }, (_, i) => ({ v: i % 3, rho: Math.sqrt(r()) * 0.86, th: r() * Math.PI * 2, f: r(), j: r() * 50 }));
  }, []);
  const soilMols = useMemo(() => {
    const r = rng(67);
    return Array.from({ length: SOIL_MOL }, () => {
      const side = r() < 0.5 ? -1 : 1;
      return {
        s: new THREE.Vector3(-0.15 + r() * 1.95, T + 0.36 + r() * 0.2, side * (0.24 + r() * 0.42)),
        t: r(),
        j: r() * 50,
      };
    });
  }, []);
  const anim = useRef({ fill: 0, bars: [0, 0, 0], time: 0 });
  const tmp = useMemo(
    () => ({ o: new THREE.Object3D(), prev: new THREE.Vector3(), cur: new THREE.Vector3(), dv: new THREE.Vector3(), tgt: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) }),
    [],
  );

  useFrame((_, delta) => {
    const d = Math.min(delta, 0.05);
    const a = anim.current;
    a.time += d;
    const L = live.current;
    const fillTarget = clamp(L.totalM / TREE_REF_M, 0, 1);
    a.fill += (fillTarget - a.fill) * Math.min(1, d * 0.9);
    const fillH = a.fill * VH;
    const vy = L.flow > 0 ? 0.08 + L.flow * 1.15 : 0;
    const { o, prev, cur, dv, tgt } = tmp;

    // Water columns + meniscus
    for (let k = 0; k < 3; k++) {
      const c = colRefs.current[k];
      if (c) {
        c.visible = fillH > 0.01;
        c.scale.y = Math.max(0.001, fillH);
      }
      const m = menRefs.current[k];
      if (m) {
        const show = fillH > 0.02 && a.fill < 0.985;
        m.visible = show;
        const curv = L.capillary ? 1 : 0.08;
        m.scale.set(1, curv, 1);
        m.position.set(VX[k], VY0 + fillH - 0.07 * curv, 0);
      }
      const g = adhRefs.current[k];
      if (g) {
        g.visible = L.capillary && fillH > 0.05 && a.fill < 0.985;
        g.position.set(VX[k], VY0 + fillH - 0.2, 0);
      }
      const pa = pullArrowRefs.current[k];
      if (pa) {
        const len = L.transpiration ? 0.2 + 0.3 * clamp(-L.pullMPa / 1.8, 0, 1) * (0.85 + 0.15 * Math.sin(a.time * 4 + k)) : 0;
        setArrowLength(pa, len, 0.022);
      }
    }

    // Molecules in vessels
    const mm = molRef.current;
    if (mm) {
      for (let i = 0; i < mols.length; i++) {
        const q = mols[i];
        const boost = L.capillary && q.rho > 0.62 ? 1.22 : 1;
        if (fillH > 0.02) q.f += (vy * boost * d) / fillH;
        if (q.f >= 1) {
          q.f -= 1;
          q.th = Math.random() * Math.PI * 2;
        }
        const show = fillH > 0.03;
        const jx = Math.sin(a.time * 5 + q.j) * 0.008;
        const rr = q.rho * (VR - 0.045);
        o.position.set(VX[q.v] + Math.cos(q.th) * rr + jx, VY0 + q.f * fillH, Math.sin(q.th) * rr + Math.cos(a.time * 4 + q.j) * 0.008);
        o.scale.setScalar(show ? 0.03 : 0);
        o.updateMatrix();
        mm.setMatrixAt(i, o.matrix);
      }
      mm.instanceMatrix.needsUpdate = true;
    }

    // Cohesion chain (centre vessel)
    const cm = chainRef.current;
    const bm = bondRef.current;
    if (cm && bm) {
      const offset = (a.time * vy) % CHAIN_SP;
      for (let k = 0; k < CHAIN_N; k++) {
        const y = VY0 + offset + k * CHAIN_SP;
        const ok = L.capillary && y < VY0 + fillH - 0.03;
        const zig = ((k + Math.floor((a.time * vy) / CHAIN_SP)) % 2 ? 1 : -1) * 0.028;
        cur.set(VX[1] + zig, y, 0.02);
        o.position.copy(cur);
        o.quaternion.identity();
        o.scale.setScalar(ok ? 0.036 : 0);
        o.updateMatrix();
        cm.setMatrixAt(k, o.matrix);
        if (k > 0) {
          const okb = ok && L.capillary;
          dv.subVectors(cur, prev);
          const len = dv.length();
          o.position.copy(prev);
          o.quaternion.setFromUnitVectors(tmp.up, dv.multiplyScalar(1 / Math.max(1e-5, len)));
          o.scale.set(okb ? 0.008 : 0, len, okb ? 0.008 : 0);
          o.updateMatrix();
          bm.setMatrixAt(k - 1, o.matrix);
        }
        prev.copy(cur);
      }
      cm.instanceMatrix.needsUpdate = true;
      bm.instanceMatrix.needsUpdate = true;
    }

    // Soil water drawn into the root hairs (osmosis)
    const sm = soilRef.current;
    if (sm) {
      for (let i = 0; i < soilMols.length; i++) {
        const q = soilMols[i];
        if (L.rootPressure) {
          q.t += d * 0.32;
          if (q.t > 1) q.t -= 1;
        }
        const e = L.rootPressure ? q.t * q.t * (3 - 2 * q.t) : 0;
        tgt.set(q.s.x, T + 0.5, 0);
        o.position.copy(q.s).lerp(tgt, e * 0.92);
        o.position.x += Math.sin(a.time * 2 + q.j) * 0.01;
        o.position.y += Math.cos(a.time * 2.3 + q.j) * 0.01;
        const inside = o.position.distanceTo(tgt) < 0.15;
        o.scale.setScalar(inside ? 0 : 0.028);
        o.updateMatrix();
        sm.setMatrixAt(i, o.matrix);
      }
      sm.instanceMatrix.needsUpdate = true;
    }

    // Root pressure arrows
    rootArrowRefs.current.forEach((g, i) => {
      const len = L.rootPressure ? 0.17 + 0.05 * Math.sin(a.time * 3 + i) : 0;
      setArrowLength(g, len, 0.02);
    });

    // Contribution bars (scaled to a 15 m tree, stacked)
    const targets = [L.rootM, L.capM, L.pullM];
    let base = 0;
    targets.forEach((mv, k) => {
      a.bars[k] += (mv - a.bars[k]) * Math.min(1, d * 3);
      const hTot = clamp(base + a.bars[k], 0, TREE_REF_M);
      const h0 = clamp(base, 0, TREE_REF_M);
      const bar = barRefs.current[k];
      if (bar) {
        const hh = ((hTot - h0) / TREE_REF_M) * VH;
        bar.visible = hh > 0.004;
        bar.position.y = VY0 + (h0 / TREE_REF_M) * VH;
        bar.scale.y = Math.max(0.001, hh);
      }
      base += a.bars[k];
    });
    if (overflowRef.current) overflowRef.current.visible = base > TREE_REF_M;
  });

  const rootEnd = useMemo(() => {
    const c = new THREE.CatmullRomCurve3(rootPath.map((q) => new THREE.Vector3(...q)), false, 'centripetal');
    return { p: c.getPointAt(0), d: c.getTangentAt(0).negate() };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const rootArrows = useMemo(() => {
    const out: { pos: V3; q: THREE.Quaternion }[] = [];
    [0.05, 0.75, 1.45].forEach((x) => {
      [0.35, -0.35].forEach((zs) => {
        const dir = new THREE.Vector3(0, 0.25, -Math.sign(zs)).normalize();
        const tail = new THREE.Vector3(x, T + 0.5, 0).addScaledVector(dir, -0.4);
        out.push({ pos: tail.toArray() as V3, q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir) });
      });
    });
    return out;
  }, []);

  const stomata: V3[] = [
    [0.02, VY1 + 0.005, 0.22],
    [1.72, VY1 + 0.005, -0.2],
    [1.98, VY1 + 0.005, 0.24],
  ];
  const aperture = p.transpiration ? 0.25 + 0.75 * clamp(p.sunlight, 0, 1) : 0.12;
  const barColors = ['#f97316', '#0d9488', '#16a34a'];
  const rulerX = 2.33;
  const barX = 2.58;
  const baseY = T + 0.22;

  return (
    <group>
      <DisplayPlinth width={3.5} depth={2.0} position={[0.95, T, 0]} />
      <GranularPile
        radius={1.05}
        height={0.3}
        count={420}
        size={0.06}
        seed={19}
        colors={['#5a3d26', '#6b4a2e', '#3e2a1a', '#8a6a48']}
        position={[0.9, T + 0.22, 0]}
      />

      {/* Root with root hairs and a sectioned end */}
      <mesh geometry={rootGeo} material={mats.root} castShadow receiveShadow />
      <group position={rootEnd.p} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), rootEnd.d)}>
        <mesh material={mats.rootCut}>
          <circleGeometry args={[0.165, 40]} />
        </mesh>
      </group>
      <instancedMesh ref={hairRef} args={[unitCyl, mats.hair, HAIRS]} castShadow />

      {/* Parenchyma backdrop */}
      <instancedMesh ref={parRef} args={[capsuleGeo, mats.parenchyma, tissue.cells.length]} receiveShadow castShadow />

      {/* Xylem vessels */}
      {VX.map((x, k) => (
        <group key={k}>
          <mesh geometry={glassGeo} position={[x, VY0 + VH / 2, 0]} renderOrder={GLASS_RENDER_ORDER}>
            <Glass opacity={0.1} tint="#f2f8ea" edge={0.45} />
          </mesh>
          {k > 0 && <mesh geometry={helixGeos[k === 1 ? 0 : 1]} material={mats.lignin} position={[x, VY0, 0]} castShadow />}
          {k === 2 && <mesh geometry={helixGeos[2]} material={mats.lignin} position={[x, VY0, 0]} castShadow />}
          {[0.3, 0.62, 0.9].map((f) => (
            <mesh key={f} position={[x, VY0 + VH * f, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.lignin}>
              <torusGeometry args={[VR - 0.004, 0.016, 8, 40]} />
            </mesh>
          ))}
          <mesh ref={(m) => void (colRefs.current[k] = m)} geometry={colGeo} material={mats.water} position={[x, VY0, 0]} renderOrder={LIQUID_RENDER_ORDER} />
          <mesh ref={(m) => void (menRefs.current[k] = m)} geometry={meniscusGeo} material={mats.water} renderOrder={LIQUID_RENDER_ORDER} />
          <group ref={(g) => void (adhRefs.current[k] = g)} visible={false}>
            {[0.6, 1.6, 2.6].map((a) => (
              <Arrow key={a} color="#0d9488" thickness={0.012} length={0.16} position={[Math.cos(a) * (VR - 0.02), 0, Math.sin(a) * (VR - 0.02)]} />
            ))}
          </group>
          <Arrow ref={(g) => void (pullArrowRefs.current[k] = g)} color="#16a34a" thickness={0.022} position={[x, VY1 - 0.62, 0]} />
        </group>
      ))}
      <instancedMesh ref={annulusRef} args={[undefined, mats.lignin, annuliCount]} castShadow>
        <torusGeometry args={[VR - 0.006, 0.009, 6, 32]} />
      </instancedMesh>
      <instancedMesh ref={molRef} args={[molGeo, mats.mol, mols.length]} frustumCulled={false} />
      <instancedMesh ref={chainRef} args={[molGeo, mats.chain, CHAIN_N]} frustumCulled={false} />
      <instancedMesh ref={bondRef} args={[unitCyl, mats.bond, CHAIN_N - 1]} frustumCulled={false} />
      <instancedMesh ref={soilRef} args={[molGeo, mats.mol, SOIL_MOL]} frustumCulled={false} />
      {rootArrows.map((ra, i) => (
        <Arrow key={i} ref={(g) => void (rootArrowRefs.current[i] = g)} color="#f97316" thickness={0.02} position={ra.pos} quaternion={ra.q} />
      ))}

      {/* Leaf cross-section on top */}
      <RoundedBox args={[2.45, 0.055, 1.1]} radius={0.025} smoothness={3} position={[0.9, VY1 + 0.44, 0]} material={mats.epidermis} castShadow receiveShadow />
      <instancedMesh ref={palRef} args={[capsuleGeo, mats.palisade, tissue.palisade.length]} castShadow receiveShadow />
      <instancedMesh ref={spgRef} args={[molGeo, mats.palisade, tissue.spongy.length]} receiveShadow />
      <RoundedBox args={[1.25, 0.12, 1.0]} radius={0.05} smoothness={3} position={[0.9, VY1 + 0.06, 0]} material={mats.sheath} receiveShadow />
      <RoundedBox args={[0.66, 0.045, 1.1]} radius={0.02} smoothness={3} position={[-0.02, VY1 + 0.025, 0]} material={mats.epidermis} receiveShadow />
      <RoundedBox args={[0.66, 0.045, 1.1]} radius={0.02} smoothness={3} position={[1.82, VY1 + 0.025, 0]} material={mats.epidermis} receiveShadow />
      {stomata.map((s, i) => (
        <group key={i} position={s}>
          {[-1, 1].map((side) => (
            <mesh key={side} material={mats.guard} position={[side * (0.026 + aperture * 0.016), -0.02, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.024, 0.032, 0.02]}>
              <primitive object={capsuleGeo} attach="geometry" />
            </mesh>
          ))}
          <group position={[0, -0.04, 0]} rotation={[0, 0, i % 2 ? 2.5 : -2.5]}>
            <Puffs active={p.transpiration && p.rate > 0.02} count={7} height={0.75} spread={0.16} size={0.14 + p.rate * 0.2} opacity={0.12 + p.rate * 0.38} color="#e6f2ff" />
          </group>
        </group>
      ))}

      {/* Height scale (0–15 m tree) with stacked contributions */}
      <RoundedBox args={[0.1, VY1 + 0.05 - baseY, 0.025]} radius={0.01} smoothness={2} position={[rulerX, (VY1 + 0.05 + baseY) / 2, 0.25]} castShadow>
        <SteelMaterial roughness={0.3} />
      </RoundedBox>
      {Array.from({ length: 16 }).map((_, i) => (
        <mesh key={i} position={[rulerX - (i % 5 === 0 ? 0.0 : 0.02), VY0 + (i / 15) * VH, 0.265]}>
          <boxGeometry args={[i % 5 === 0 ? 0.1 : 0.06, 0.008, 0.004]} />
          <meshStandardMaterial color="#111827" roughness={0.6} />
        </mesh>
      ))}
      {[0, 5, 10, 15].map((m) => (
        <LabLabel key={m} position={[rulerX - 0.22, VY0 + (m / 15) * VH, 0.3]} text={`${m} m`} fontSize={0.1} color="#334155" />
      ))}
      {barColors.map((c, k) => (
        <mesh key={k} ref={(m) => void (barRefs.current[k] = m)} position={[barX, VY0, 0.25]} scale={[0.62, 1, 0.62]} visible={false} castShadow>
          <primitive object={colGeo} attach="geometry" />
          <meshPhysicalMaterial color={c} roughness={0.22} clearcoat={1} clearcoatRoughness={0.06} />
        </mesh>
      ))}
      {/* Clear measuring sleeve around the bars */}
      <mesh position={[barX, (VY1 + baseY) / 2, 0.25]} renderOrder={GLASS_RENDER_ORDER}>
        <cylinderGeometry args={[0.095, 0.095, VY1 - baseY, 32, 1, true]} />
        <Glass opacity={0.08} edge={0.4} />
      </mesh>
      <mesh position={[barX, baseY + 0.03, 0.25]} castShadow>
        <cylinderGeometry args={[0.13, 0.14, 0.06, 28]} />
        <SteelMaterial roughness={0.2} />
      </mesh>
      <mesh position={[barX, (VY0 + baseY) / 2 + 0.03, 0.25]}>
        <cylinderGeometry args={[0.07, 0.07, VY0 - baseY - 0.06, 20]} />
        <meshPhysicalMaterial color="#cbd5e1" roughness={0.3} clearcoat={0.8} />
      </mesh>
      <mesh ref={overflowRef} position={[barX, VY1 + 0.1, 0.25]} visible={false}>
        <coneGeometry args={[0.13, 0.22, 20]} />
        <meshPhysicalMaterial color="#16a34a" roughness={0.25} clearcoat={1} />
      </mesh>
    </group>
  );
};

/* ---------------------------------------------------------------------------
 * Sub-lab composition
 * ------------------------------------------------------------------------- */

export const XylemLab: React.FC = () => {
  const rootPressure = useBaro((s) => s.rootPressure);
  const capillary = useBaro((s) => s.capillary);
  const transpiration = useBaro((s) => s.transpiration);
  const sunlight = useBaro((s) => s.sunlight);
  const humidity = useBaro((s) => s.humidity);
  const x = useMemo(
    () => xylemTransport({ rootPressure, capillary, transpiration, sunlight, humidity }),
    [rootPressure, capillary, transpiration, sunlight, humidity],
  );
  const reaches = x.totalM >= TREE_REF_M;

  const dots = useMemo(() => {
    const a = new THREE.Vector3(POT_X + 0.15, T + 2.28, POT_Z);
    const b = new THREE.Vector3(-0.3, T + 2.28, 0.05);
    return Array.from({ length: 34 }, (_, i) => a.clone().lerp(b, i / 33).toArray() as V3);
  }, []);

  return (
    <group>
      <PottedPlant transpiration={transpiration} rate={x.transpirationRate} />
      <SunLamp sunlight={sunlight} />
      <Hygrometer humidity={humidity} />
      <XylemModel
        rootPressure={rootPressure}
        capillary={capillary}
        transpiration={transpiration}
        sunlight={sunlight}
        rate={x.transpirationRate}
        flow={x.flow}
        totalM={x.totalM}
        rootM={x.rootM}
        capM={x.capM}
        pullM={x.pullM}
        pullMPa={x.pullMPa}
      />

      {/* Callout from the stem section to the magnified model */}
      {dots.map((p, i) => (
        <mesh key={i} position={p}>
          <sphereGeometry args={[0.016, 8, 6]} />
          <meshStandardMaterial color="#d97706" roughness={0.5} />
        </mesh>
      ))}

      {/* Labels */}
      <LabLabel position={[POT_X, T + 5.05, POT_Z]} text="Tanaman muda (pot dipotong)" fontSize={0.17} color="#14532d" />
      <LabLabel position={[POT_X - 0.55, T + 0.32, POT_Z + 1.05]} text="Akar menyerap air tanah" fontSize={0.11} color="#713f12" />
      <LabLabel position={[0.9, T + 5.08, 0]} text="Pembuluh xilem (diperbesar)" fontSize={0.19} color="#0f172a" />
      <LabLabel position={[0.9, T + 4.82, 0]} text={`Laju naik air: ${fmt(x.flow * 100)} %`} fontSize={0.13} color="#1d4ed8" />
      <LabLabel position={[-0.6, VY1 + 0.32, 0.55]} text="Daun" fontSize={0.12} color="#166534" />
      <LabLabel position={[-0.25, T + 0.18, 1.05]} text={rootPressure ? 'Osmosis: air masuk ke rambut akar' : 'Rambut akar'} fontSize={0.11} color="#9a3412" />
      {capillary && <LabLabel position={[0.9, T + 2.3, 0.45]} text="Kohesi: molekul air saling menarik" fontSize={0.1} color="#1e3a8a" />}
      {capillary && <LabLabel position={[0.15, T + 1.6, 0.45]} text="Adhesi: air menempel di dinding" fontSize={0.1} color="#0f766e" />}
      {transpiration && <LabLabel position={[1.9, VY1 - 0.32, 0.62]} text="Stomata: uap air keluar" fontSize={0.1} color="#15803d" />}

      <LabLabel position={[3.6, T + 1.3, 0.25]} text={`Tekanan akar: ${rootPressure ? `${fmt(x.rootM, 1)} m` : 'mati'}`} fontSize={0.15} color="#c2410c" />
      <LabLabel position={[3.6, T + 1.75, 0.25]} text={`Kapilaritas: ${capillary ? `${fmt(x.capM, 2)} m` : 'mati'}`} fontSize={0.15} color="#0f766e" />
      <LabLabel position={[3.6, T + 2.2, 0.25]} text={`Transpirasi: ${transpiration ? `${fmt(x.pullM, 1)} m` : 'mati'}`} fontSize={0.15} color="#15803d" />
      <LabLabel position={[3.6, T + 2.75, 0.25]} text={`Total: ${fmt(x.totalM, 1)} m`} fontSize={0.2} color="#0f172a" />
      <LabLabel
        position={[3.6, T + 3.08, 0.25]}
        text={reaches ? 'Air sampai ke puncak (15 m)' : 'Air belum sampai ke puncak'}
        fontSize={0.12}
        color={reaches ? '#15803d' : '#b91c1c'}
      />
    </group>
  );
};
