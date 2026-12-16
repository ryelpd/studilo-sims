import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PbrMaterial } from './textures';
import { useUi } from '../../store/uiStore';

/* ============================================================================
 * Shared realistic PBR diorama props: tabletop plinth, trees (lush/wilted/stump),
 * multi-puff clouds, instanced rain, and instanced rising vapor.
 * ========================================================================== */

export const DioramaPlinth: React.FC<{ width: number; depth: number; height?: number }> = ({
  width,
  depth,
  height = 0.24,
}) => (
  <mesh position={[0, height * 0.5, 0]} receiveShadow castShadow>
    <boxGeometry args={[width + 0.36, height, depth + 0.36]} />
    <PbrMaterial tex="rough_wood" repeat={[3, 2]} color="#d8c3a5" roughness={0.85} />
  </mesh>
);

export const TreePbr: React.FC<{
  position: [number, number, number];
  scale?: number;
  stump?: boolean;
  health?: number; // 0..1 (1 = lush green, 0.2 = dry yellow-brown)
}> = ({ position, scale = 1, stump = false, health = 1 }) => {
  const leafColor = useMemo(() => {
    const c = new THREE.Color('#4d8b31');
    const dry = new THREE.Color('#b59445');
    return c.lerp(dry, Math.max(0, Math.min(1, 1 - health)));
  }, [health]);

  if (stump) {
    return (
      <group position={position} scale={scale}>
        <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.1, 0.14, 0.28, 10]} />
          <PbrMaterial tex="root_bark" color="#8c6848" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.282, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.098, 10]} />
          <meshStandardMaterial color="#d9bc94" roughness={0.85} />
        </mesh>
      </group>
    );
  }

  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.075, 0.125, 0.9, 10]} />
        <PbrMaterial tex="root_bark" color="#8c6848" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.05, 0]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.48, 1]} />
        <PbrMaterial tex="leaf" color={leafColor} roughness={0.78} />
      </mesh>
      <mesh position={[0.24, 0.88, 0.14]} castShadow>
        <dodecahedronGeometry args={[0.32, 1]} />
        <PbrMaterial tex="leaf" color={leafColor} roughness={0.8} />
      </mesh>
      <mesh position={[-0.22, 0.9, -0.12]} castShadow>
        <dodecahedronGeometry args={[0.3, 1]} />
        <PbrMaterial tex="leaf" color={leafColor} roughness={0.8} />
      </mesh>
    </group>
  );
};

export const CloudCluster: React.FC<{
  position: [number, number, number];
  scale?: number;
  saturation?: number; // 0 = white fluffy, 1 = dark storm grey
}> = ({ position, scale = 1, saturation = 0.25 }) => {
  const color = useMemo(() => {
    const white = new THREE.Color('#f8fafc');
    const storm = new THREE.Color('#64748b');
    return white.lerp(storm, Math.max(0, Math.min(1, saturation)));
  }, [saturation]);

  const puffs: [number, number, number, number][] = [
    [0, 0.1, 0, 0.62],
    [-0.58, -0.02, 0.08, 0.48],
    [0.56, 0.0, -0.06, 0.5],
    [-0.24, 0.28, -0.12, 0.44],
    [0.26, 0.24, 0.16, 0.42],
  ];

  return (
    <group position={position} scale={scale}>
      {puffs.map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} castShadow>
          <sphereGeometry args={[r, 18, 14]} />
          <meshStandardMaterial color={color} roughness={0.92} metalness={0} />
        </mesh>
      ))}
    </group>
  );
};

export const RainField: React.FC<{
  area: [number, number, number]; // [centerX, topY, centerZ]
  spread: [number, number]; // [widthX, depthZ]
  floorY: number;
  intensity: number; // 0..1
}> = ({ area, spread, floorY, intensity }) => {
  const quality = useUi((s) => s.quality);
  const count = quality === 'high' ? 320 : 140;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: (((i * 73.13) % 100) / 100 - 0.5) * spread[0],
        z: (((i * 41.79) % 100) / 100 - 0.5) * spread[1],
        offset: (i * 0.173) % 1,
        speed: 0.75 + ((i * 29) % 10) * 0.05,
      })),
    [count, spread[0], spread[1]]
  );

  const tRef = useRef(0);
  useFrame((_, dt) => {
    const m = meshRef.current;
    if (!m) return;
    tRef.current += Math.min(0.05, dt);
    const activeCount = Math.round(count * Math.max(0, Math.min(1, intensity)));
    const fallH = Math.max(0.5, area[1] - floorY);

    for (let i = 0; i < count; i++) {
      if (i >= activeCount) {
        dummy.scale.set(0, 0, 0);
      } else {
        const s = seeds[i];
        const frac = (s.offset + tRef.current * s.speed) % 1;
        const y = area[1] - frac * fallH;
        dummy.position.set(area[0] + s.x, y, area[2] + s.z);
        dummy.scale.set(1, 1, 1);
      }
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });

  if (intensity <= 0.02) return null;

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      <cylinderGeometry args={[0.012, 0.018, 0.24, 6]} />
      <meshStandardMaterial color="#60a5fa" transparent opacity={0.72} roughness={0.15} depthWrite={false} />
    </instancedMesh>
  );
};

export const VaporField: React.FC<{
  origin: [number, number, number];
  spread: [number, number];
  riseHeight: number;
  intensity: number; // 0..1
  color?: string;
}> = ({ origin, spread, riseHeight, intensity, color = '#e0f2fe' }) => {
  const quality = useUi((s) => s.quality);
  const count = quality === 'high' ? 42 : 20;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: (((i * 61.3) % 100) / 100 - 0.5) * spread[0],
        z: (((i * 37.9) % 100) / 100 - 0.5) * spread[1],
        offset: (i * 0.231) % 1,
        speed: 0.22 + ((i * 17) % 10) * 0.025,
      })),
    [count, spread[0], spread[1]]
  );

  const tRef = useRef(0);
  useFrame((_, dt) => {
    const m = meshRef.current;
    if (!m) return;
    tRef.current += Math.min(0.05, dt) * (0.6 + intensity * 0.9);
    const activeCount = Math.round(count * Math.max(0, Math.min(1, intensity)));

    for (let i = 0; i < count; i++) {
      if (i >= activeCount) {
        dummy.scale.set(0, 0, 0);
      } else {
        const s = seeds[i];
        const frac = (s.offset + tRef.current * s.speed) % 1;
        const y = origin[1] + frac * riseHeight;
        const sway = Math.sin(tRef.current * 2 + i) * 0.14;
        const sc = Math.sin(frac * Math.PI) * 0.22;
        dummy.position.set(origin[0] + s.x + sway, y, origin[2] + s.z);
        dummy.scale.set(sc, sc * 0.75, sc);
      }
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });

  if (intensity <= 0.05) return null;

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      <sphereGeometry args={[1, 10, 8]} />
      <meshStandardMaterial color={color} transparent opacity={0.42} roughness={0.95} depthWrite={false} />
    </instancedMesh>
  );
};
