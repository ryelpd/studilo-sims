import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SoilMaterial, type TexId } from '../textures';
import { fbm, mulberry32 } from './noise';

/* ============================================================================
 * Organic PBR props shared by the scenes: rocks, plants with roots, leaf
 * litter, rain. All surfaces use Nano Banana texture sets.
 * ========================================================================== */

/** Lumpy rock / soil clod: displaced icosphere. */
export function rockGeometry(radius: number, seed: number, lumpy = 0.28, detail = 4, squash = 0.75) {
  const g = new THREE.IcosahedronGeometry(radius, detail);
  const p = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const n = fbm(v.x * 1.6 + seed, v.y * 1.6 + v.z * 1.3, seed);
    const r = radius * (1 + n * lumpy);
    p.setXYZ(i, v.x * r, v.y * r * squash, v.z * r);
  }
  g.computeVertexNormals();
  return g;
}

export const Rock: React.FC<{
  position?: [number, number, number];
  rotation?: [number, number, number];
  radius?: number;
  seed?: number;
  tex?: TexId;
  color?: string;
  lumpy?: number;
  squash?: number;
  repeat?: number;
}> = ({ position = [0, 0, 0], rotation = [0, 0, 0], radius = 0.4, seed = 1, tex = 'bedrock_r', color = '#ffffff', lumpy = 0.28, squash = 0.75, repeat = 1 }) => {
  const g = useMemo(() => rockGeometry(radius, seed, lumpy, 4, squash), [radius, seed, lumpy, squash]);
  return (
    <mesh geometry={g} position={position} rotation={rotation} castShadow receiveShadow>
      <SoilMaterial tex={tex} color={color} repeat={[repeat, repeat]} />
    </mesh>
  );
};

/** A single leaf blade shape bent along its length. */
function leafGeometry(len: number, wid: number, bend: number) {
  const seg = 10;
  const g = new THREE.PlaneGeometry(wid, len, 4, seg);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i) + len / 2; // 0 … len
    const t = y / len;
    const taper = Math.sin(Math.PI * Math.min(1, t * 1.05)) * (1 - t * 0.25);
    p.setX(i, x * taper);
    p.setY(i, y);
    p.setZ(i, bend * t * t * len - Math.abs(x) * 0.25);
  }
  g.computeVertexNormals();
  return g;
}

export interface PlantProps {
  position?: [number, number, number];
  /** 0 = wilted/dead, 1 = healthy */
  vigor?: number;
  height?: number;
  /** root depth below the base (world units) */
  rootDepth?: number;
  /** spread of the root system */
  rootSpread?: number;
  /** z where roots are drawn (put on a cut face to expose them) */
  rootZ?: number;
  leaves?: number;
  seed?: number;
  /** leaf colour shift for stress (yellowing) */
  stress?: number;
  /** extra: root nodules (legume / rhizobium) */
  nodules?: boolean;
  sway?: boolean;
  showRoots?: boolean;
}

/** Simple herbaceous plant with a textured root system. */
export const Plant: React.FC<PlantProps> = ({ position = [0, 0, 0], vigor = 1, height = 1.2, rootDepth = 1, rootSpread = 0.7, rootZ = 0, leaves = 7, seed = 2, stress = 0, nodules = false, sway = true, showRoots = true }) => {
  const group = useRef<THREE.Group>(null);
  const h = height * (0.35 + 0.65 * vigor);
  const rnd = useMemo(() => mulberry32(seed), [seed]);
  const leafData = useMemo(() => {
    const r = mulberry32(seed * 7 + 1);
    return Array.from({ length: leaves }, (_, i) => ({
      y: h * (0.25 + 0.7 * (i / Math.max(1, leaves - 1))),
      yaw: i * 2.4 + r() * 0.6,
      len: h * (0.42 - 0.18 * (i / leaves)) * (0.85 + r() * 0.3),
    }));
  }, [leaves, h, seed]);
  const leafGeom = useMemo(() => leafGeometry(1, 0.46, 0.35 + (1 - vigor) * 0.9), [vigor]);
  const roots = useMemo(() => {
    const r = mulberry32(seed * 13 + 5);
    const list: Array<{ curve: THREE.CatmullRomCurve3; r: number }> = [];
    const n = 7;
    for (let i = 0; i < n; i++) {
      const dir = (i / (n - 1) - 0.5) * 2;
      const pts: THREE.Vector3[] = [];
      const depth = rootDepth * (i === Math.floor(n / 2) ? 1 : 0.45 + r() * 0.45);
      for (let k = 0; k <= 6; k++) {
        const t = k / 6;
        pts.push(new THREE.Vector3(dir * rootSpread * Math.pow(t, 0.7) + (r() - 0.5) * 0.08, -depth * t, rootZ + (r() - 0.5) * 0.04));
      }
      list.push({ curve: new THREE.CatmullRomCurve3(pts), r: (i === Math.floor(n / 2) ? 0.035 : 0.02) * (0.6 + vigor * 0.4) });
    }
    return list;
  }, [rootDepth, rootSpread, rootZ, seed, vigor]);
  void rnd;
  useFrame(({ clock }) => {
    if (!sway || !group.current) return;
    group.current.rotation.z = Math.sin(clock.elapsedTime * 1.3 + seed) * 0.025 * vigor;
  });
  const green = new THREE.Color('#ffffff').lerp(new THREE.Color('#d6b04a'), Math.min(1, stress));
  return (
    <group position={position}>
      <group ref={group}>
        <mesh position={[0, h / 2, 0]} castShadow>
          <cylinderGeometry args={[0.025, 0.04, h, 8]} />
          <SoilMaterial tex="leaf" color={green.clone().multiplyScalar(0.8).getStyle()} repeat={[0.3, 2]} />
        </mesh>
        {leafData.map((l, i) => (
          <mesh key={i} geometry={leafGeom} position={[0, l.y, 0]} rotation={new THREE.Euler(-1.05 + (1 - vigor) * 1.1, l.yaw, 0, 'YXZ')} scale={[l.len * 0.9, l.len, l.len]} castShadow>
            <SoilMaterial tex="leaf" color={green.getStyle()} side={THREE.DoubleSide} roughness={0.7} />
          </mesh>
        ))}
      </group>
      {showRoots &&
        roots.map((rt, i) => (
          <mesh key={i} castShadow>
            <tubeGeometry args={[rt.curve, 24, rt.r, 6, false]} />
            <SoilMaterial tex="root_bark" repeat={[1, 4]} color="#f3e6cf" />
          </mesh>
        ))}
      {showRoots &&
        nodules &&
        roots.slice(1, 6).map((rt, i) =>
          [0.35, 0.6].map((t) => {
            const p = rt.curve.getPoint(t);
            return (
              <mesh key={`${i}-${t}`} position={p} castShadow>
                <sphereGeometry args={[0.045, 12, 10]} />
                <meshStandardMaterial color="#e7a7a0" roughness={0.6} />
              </mesh>
            );
          }),
        )}
    </group>
  );
};

/** Animated rain streaks over an area. */
export const Rain: React.FC<{ area: [number, number]; top: number; bottom?: number; intensity?: number; center?: [number, number, number] }> = ({ area, top, bottom = 0, intensity = 1, center = [0, 0, 0] }) => {
  const count = Math.round(260 * intensity);
  const mesh = useRef<THREE.InstancedMesh>(null);
  const drops = useMemo(() => {
    const r = mulberry32(99);
    return Array.from({ length: 600 }, () => ({ x: (r() - 0.5) * area[0], z: (r() - 0.5) * area[1], y: bottom + r() * (top - bottom), v: 7 + r() * 3 }));
  }, [area, top, bottom]);
  const m = useMemo(() => new THREE.Matrix4(), []);
  useFrame((_, dt) => {
    if (!mesh.current) return;
    for (let i = 0; i < count; i++) {
      const d = drops[i];
      d.y -= d.v * dt;
      if (d.y < bottom) d.y = top;
      m.makeTranslation(center[0] + d.x, d.y, center[2] + d.z);
      mesh.current.setMatrixAt(i, m);
    }
    mesh.current.count = count;
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, 600]} frustumCulled={false}>
      <cylinderGeometry args={[0.008, 0.008, 0.28, 4]} />
      <meshStandardMaterial color="#9cc7ee" transparent opacity={0.55} roughness={0.1} />
    </instancedMesh>
  );
};

/** Scattered fallen leaves (instanced) on a surface at height y. */
export const LeafLitter: React.FC<{ area: [number, number]; y: number | ((x: number, z: number) => number); count?: number; seed?: number; center?: [number, number] }> = ({ area, y, count = 60, seed = 5, center = [0, 0] }) => {
  const geom = useMemo(() => leafGeometry(0.22, 0.12, 0.1), []);
  const items = useMemo(() => {
    const r = mulberry32(seed);
    return Array.from({ length: count }, () => {
      const x = center[0] + (r() - 0.5) * area[0];
      const z = center[1] + (r() - 0.5) * area[1];
      return { x, z, yy: (typeof y === 'function' ? y(x, z) : y) + 0.01, rot: r() * Math.PI * 2, tint: ['#d8a24a', '#b9772f', '#8f5a2a', '#c9b25a'][Math.floor(r() * 4)] };
    });
  }, [area, y, count, seed, center]);
  return (
    <group>
      {items.map((it, i) => (
        <mesh key={i} geometry={geom} position={[it.x, it.yy, it.z]} rotation={[-Math.PI / 2 + 0.15, 0, it.rot]} castShadow receiveShadow>
          <SoilMaterial tex="leaf" color={it.tint} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
};
