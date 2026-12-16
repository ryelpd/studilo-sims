import React, { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePbrMaps } from './textures';
import { useUi } from '../../store/uiStore';
import { makeWaterUniforms, patchWaterMaterial } from './materials';
import { foamTexture } from './proceduralTextures';

/* ============================================================================
 * PBR water: physical material with two scrolling sea_water normal layers,
 * sun glints, optional transmission (IOR 1.33) on 'high', vertex-colour depth
 * tint (shallow turquoise → deep blue) and cut-away aquarium faces.
 * ========================================================================== */

export interface WaterMaterialOptions {
  color?: THREE.ColorRepresentation;
  opacity?: number;
  repeat?: [number, number];
  speedX?: number;
  speedY?: number;
  roughness?: number;
  metalness?: number;
  normalScale?: number;
  side?: THREE.Side;
  depthWrite?: boolean;
  /** Use real refraction (transmission) when quality is 'high'. */
  transmission?: boolean;
  /** Geometry carries RGBA depth-tint colours. */
  vertexColors?: boolean;
  glint?: number;
  attenuationColor?: THREE.ColorRepresentation;
  thickness?: number;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  envMapIntensity?: number;
}

export function useWaterMaterial({
  color = '#2b8cc4',
  opacity = 0.84,
  repeat = [3, 2],
  speedX = 0.08,
  speedY = 0.03,
  roughness = 0.06,
  metalness = 0,
  normalScale = 0.6,
  side = THREE.FrontSide,
  depthWrite = false,
  transmission = false,
  vertexColors = false,
  glint = 2.4,
  attenuationColor = '#1f7fae',
  thickness = 0.45,
  emissive = '#000000',
  emissiveIntensity = 0,
  envMapIntensity = 1,
}: WaterMaterialOptions): THREE.MeshStandardMaterial {
  const quality = useUi((s) => s.quality);
  const high = quality === 'high';
  const maps = usePbrMaps('sea_water', repeat);
  const useTransmission = high && transmission;

  const { mat, uniforms } = useMemo(() => {
    const uniforms = makeWaterUniforms();
    const mat: THREE.MeshStandardMaterial = high
      ? new THREE.MeshPhysicalMaterial({ ior: 1.33, specularIntensity: 1 })
      : new THREE.MeshStandardMaterial();
    mat.normalMap = maps.normalMap;
    patchWaterMaterial(mat, uniforms, `${high ? 'p' : 's'}`);
    return { mat, uniforms };
  }, [high, maps.normalMap]);

  useEffect(() => () => mat.dispose(), [mat]);

  // Apply props without recompiling.
  mat.color.set(color);
  mat.roughness = roughness;
  mat.metalness = metalness;
  mat.side = side;
  mat.vertexColors = vertexColors;
  mat.envMapIntensity = envMapIntensity * (high ? 1.1 : 0.95);
  mat.normalScale.setScalar(high ? normalScale : normalScale * 0.75);
  mat.emissive.set(emissive);
  mat.emissiveIntensity = emissiveIntensity;
  if (mat instanceof THREE.MeshPhysicalMaterial) {
    mat.transmission = useTransmission ? 1 : 0;
    mat.thickness = thickness;
    mat.attenuationColor.set(attenuationColor);
    mat.attenuationDistance = 1.4;
  }
  const sig = `${vertexColors}|${useTransmission}`;
  if (mat.userData.sig !== undefined && mat.userData.sig !== sig) mat.needsUpdate = true;
  mat.userData.sig = sig;
  if (useTransmission) {
    mat.transparent = false;
    mat.opacity = 1;
    mat.depthWrite = true;
  } else {
    mat.transparent = true;
    mat.opacity = opacity;
    mat.depthWrite = depthWrite;
  }
  uniforms.uFlow.value.set(speedX * 0.55, speedY * 0.55);
  uniforms.uGlint.value = glint * (high ? 1 : 0.7);
  uniforms.uRipple2.value = high ? 0.85 : 0.5;
  return mat;
}

/** Drop-in animated PBR water material (legacy API kept for all scenes). */
export const AnimatedWaterMaterial: React.FC<WaterMaterialOptions> = (props) => {
  const mat = useWaterMaterial({ side: THREE.DoubleSide, ...props });
  return <primitive object={mat} attach="material" />;
};

/* ---------------------------------------------------------- water bodies */

export interface WaterTint {
  shallow: string;
  deep: string;
  /** depth (world units) at which the deep colour is reached */
  deepAt: number;
  alphaShallow: number;
  alphaDeep: number;
}

export const CLEAR_WATER: WaterTint = {
  shallow: '#4fd0d2',
  deep: '#0b4f8f',
  deepAt: 0.38,
  alphaShallow: 0.68,
  alphaDeep: 0.95,
};

export const MURKY_WATER: WaterTint = {
  shallow: '#8a7448',
  deep: '#4e3a20',
  deepAt: 0.3,
  alphaShallow: 0.88,
  alphaDeep: 0.97,
};

type Cut = 'front' | 'back' | 'left' | 'right';

export interface WaterBodyGeo {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  level: number;
  ground: (x: number, z: number) => number;
  segX?: number;
  segZ?: number;
  cuts?: Cut[];
  tile?: number;
  tint?: WaterTint;
}

const _c = new THREE.Color();
const _c2 = new THREE.Color();

function tintAt(t: WaterTint, depth: number, out: number[]) {
  const k = Math.max(0, Math.min(1, depth / t.deepAt));
  const e = 1 - Math.pow(1 - k, 1.6);
  _c.set(t.shallow).lerp(_c2.set(t.deep), e);
  out.push(_c.r, _c.g, _c.b, t.alphaShallow + (t.alphaDeep - t.alphaShallow) * e);
}

export function buildWaterSurface(o: WaterBodyGeo): THREE.BufferGeometry {
  const segX = o.segX ?? 40;
  const segZ = o.segZ ?? 20;
  const tile = o.tile ?? 1.6;
  const tint = o.tint ?? CLEAR_WATER;
  const pos: number[] = [];
  const col: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= segZ; j++) {
    const z = o.z0 + ((o.z1 - o.z0) * j) / segZ;
    for (let i = 0; i <= segX; i++) {
      const x = o.x0 + ((o.x1 - o.x0) * i) / segX;
      pos.push(x, o.level, z);
      uv.push(x / tile, -z / tile);
      tintAt(tint, o.level - o.ground(x, z), col);
    }
  }
  for (let j = 0; j < segZ; j++) {
    for (let i = 0; i < segX; i++) {
      const a = j * (segX + 1) + i;
      const b = a + 1;
      const c = a + segX + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Vertical aquarium-style cut faces between the ground profile and the level. */
export function buildWaterCuts(o: WaterBodyGeo): THREE.BufferGeometry {
  const tile = o.tile ?? 1.6;
  const tint = o.tint ?? CLEAR_WATER;
  const pos: number[] = [];
  const col: number[] = [];
  const uv: number[] = [];
  const nrm: number[] = [];
  const idx: number[] = [];
  const rows = [0, 0.012, 0.03, 0.12, 0.3, 0.55, 0.8, 1];
  const eps = 0.006;

  const addFace = (cut: Cut) => {
    const alongX = cut === 'front' || cut === 'back';
    const n = alongX ? (o.segX ?? 40) : (o.segZ ?? 20);
    const base = pos.length / 3;
    const nx = cut === 'right' ? 1 : cut === 'left' ? -1 : 0;
    const nz = cut === 'front' ? 1 : cut === 'back' ? -1 : 0;
    for (let i = 0; i <= n; i++) {
      const s = i / n;
      const x = alongX ? o.x0 + (o.x1 - o.x0) * s : cut === 'right' ? o.x1 + eps : o.x0 - eps;
      const z = alongX ? (cut === 'front' ? o.z1 + eps : o.z0 - eps) : o.z0 + (o.z1 - o.z0) * s;
      const gy = Math.min(o.level, o.ground(alongX ? x : x - nx * eps, alongX ? z - nz * eps : z));
      const depth = o.level - gy;
      for (let r = 0; r < rows.length; r++) {
        const y = o.level - depth * rows[r];
        pos.push(x, y, z);
        nrm.push(nx, 0, nz);
        uv.push((alongX ? x * nz : -z * nx) / tile, y / tile);
        if (r === 0) col.push(0.8, 0.96, 1.0, 0.95);
        else if (r === 1) col.push(0.35, 0.78, 0.88, 0.85);
        else tintAt(tint, (o.level - y) * 1.6 + 0.08, col);
      }
    }
    const R = rows.length;
    for (let i = 0; i < n; i++) {
      for (let r = 0; r < R - 1; r++) {
        const a = base + i * R + r;
        const b = a + 1;
        const c = a + R;
        const d = c + 1;
        if (nz > 0 || nx < 0) idx.push(a, b, c, c, b, d);
        else idx.push(a, c, b, c, d, b);
      }
    }
  };
  (o.cuts ?? ['front']).forEach(addFace);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/**
 * A complete water body: refractive depth-tinted surface + aquarium cut faces.
 * Geometry is rebuilt only when `level` / tint changes.
 */
export const WaterBody: React.FC<
  WaterBodyGeo & {
    speed?: [number, number];
    repeat?: [number, number];
    murky?: boolean;
    onClick?: (e: { stopPropagation: () => void }) => void;
  }
> = ({ speed = [0.05, 0.02], repeat = [1, 1], murky = false, onClick, ...geo }) => {
  const tint = geo.tint ?? (murky ? MURKY_WATER : CLEAR_WATER);
  const key = `${geo.x0},${geo.x1},${geo.z0},${geo.z1},${geo.level.toFixed(3)},${tint.shallow},${tint.deep},${(geo.cuts ?? []).join()}`;
  const surface = useMemo(() => buildWaterSurface({ ...geo, tint }), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const cuts = useMemo(() => (geo.cuts && geo.cuts.length ? buildWaterCuts({ ...geo, tint }) : null), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => surface.dispose(), [surface]);
  useEffect(() => () => cuts?.dispose(), [cuts]);

  const surfMat = useWaterMaterial({
    color: '#ffffff',
    vertexColors: true,
    transmission: !murky,
    repeat,
    speedX: speed[0],
    speedY: speed[1],
    roughness: murky ? 0.14 : 0.05,
    normalScale: murky ? 0.5 : 0.65,
    opacity: 1,
    side: THREE.FrontSide,
    attenuationColor: '#2a8fbf',
    thickness: 0.35,
    glint: murky ? 1.6 : 2.6,
    envMapIntensity: 0.75,
  });
  const cutMat = useWaterMaterial({
    color: '#ffffff',
    vertexColors: true,
    repeat,
    speedX: 0.01,
    speedY: 0.035,
    roughness: 0.12,
    normalScale: 0.18,
    opacity: 1,
    side: THREE.FrontSide,
    glint: 0,
  });

  return (
    <group onClick={onClick}>
      <mesh geometry={surface} material={surfMat} receiveShadow renderOrder={1} />
      {cuts && <mesh geometry={cuts} material={cutMat} renderOrder={2} />}
    </group>
  );
};

/* ---------------------------------------------------------------- foam */

/** Ribbon geometry following a polyline in XZ at a fixed height. */
export function buildRibbon(points: [number, number][], y: number, width: number, offset = 0): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let len = 0;
  for (let i = 0; i < points.length; i++) {
    const [x, z] = points[i];
    const [px, pz] = points[Math.max(0, i - 1)];
    const [nx2, nz2] = points[Math.min(points.length - 1, i + 1)];
    let tx = nx2 - px;
    let tz = nz2 - pz;
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl;
    tz /= tl;
    const ox = -tz;
    const oz = tx;
    if (i > 0) len += Math.hypot(x - px, z - pz);
    pos.push(x + ox * (offset - width / 2), y, z + oz * (offset - width / 2));
    pos.push(x + ox * (offset + width / 2), y, z + oz * (offset + width / 2));
    uv.push(len / 1.4, 0, len / 1.4, 1);
    if (i > 0) {
      const a = (i - 1) * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Find where ground(x, z) crosses `level` scanning along x for fixed z. */
export function shoreCrossingX(ground: (x: number, z: number) => number, level: number, z: number, x0: number, x1: number) {
  const steps = 80;
  let prev = ground(x0, z) - level;
  for (let i = 1; i <= steps; i++) {
    const x = x0 + ((x1 - x0) * i) / steps;
    const cur = ground(x, z) - level;
    if (prev < 0 && cur >= 0) {
      let a = x - (x1 - x0) / steps;
      let b = x;
      for (let k = 0; k < 12; k++) {
        const m = (a + b) / 2;
        if (ground(m, z) - level < 0) a = m;
        else b = m;
      }
      return (a + b) / 2;
    }
    prev = cur;
  }
  return null;
}

export const FoamLine: React.FC<{ points: [number, number][]; y: number; width?: number; offset?: number; opacity?: number }> = ({
  points,
  y,
  width = 0.16,
  offset = 0,
  opacity = 0.85,
}) => {
  const key = JSON.stringify(points.map(([a, b]) => [a.toFixed(2), b.toFixed(2)])) + y.toFixed(3);
  const geo = useMemo(() => buildRibbon(points, y, width, offset), [key, width, offset]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => geo.dispose(), [geo]);
  const tex = useMemo(() => {
    const t = foamTexture().clone();
    t.wrapS = THREE.RepeatWrapping;
    t.needsUpdate = true;
    return t;
  }, []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    tex.offset.x = t * 0.035;
    tex.offset.y = Math.sin(t * 0.9) * 0.06;
  });
  return (
    <mesh geometry={geo} renderOrder={3}>
      <meshStandardMaterial
        color="#ffffff"
        alphaMap={tex}
        transparent
        opacity={opacity}
        depthWrite={false}
        roughness={0.55}
        polygonOffset
        polygonOffsetFactor={-2}
      />
    </mesh>
  );
};
