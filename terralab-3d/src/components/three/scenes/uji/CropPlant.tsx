import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SoilMaterial } from '../../textures';
import { mulberry32 } from '../../soil/noise';
import { useDisposable } from './parts';

/* ============================================================================
 * Young crop plant (maize/bean-like seedling) for the plant-support pots and
 * the long-term plots. Leaves spiral around the stem (yaw, then tilt — Euler
 * 'YXZ'), droop and curl as the plant wilts, and yellow with stress.
 * ========================================================================== */

function bladeGeometry(len: number, wid: number, bend: number, curl: number) {
  const g = new THREE.PlaneGeometry(wid, len, 4, 12);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i) + len / 2;
    const t = y / len;
    const taper = Math.sin(Math.PI * Math.min(1, t * 1.02 + 0.04)) * (1 - t * 0.35);
    const xx = x * taper;
    p.setX(i, xx);
    p.setY(i, y);
    // arch along the length + fold (curl) across the midrib when wilting
    p.setZ(i, bend * t * t * len + Math.abs(xx) * (0.2 + curl * 1.4));
  }
  g.computeVertexNormals();
  return g;
}

export const CropPlant: React.FC<{
  position?: [number, number, number];
  height: number;
  /** 1 healthy … 0 wilted */
  vigor: number;
  /** 0 green … 1 yellow/brown */
  stress?: number;
  leaves?: number;
  seed?: number;
}> = ({ position = [0, 0, 0], height, vigor, stress = 0, leaves = 8, seed = 3 }) => {
  const wilt = 1 - vigor;
  const h = height;
  const group = useRef<THREE.Group>(null);
  const blade = useDisposable(() => bladeGeometry(1, 0.2, 0.35 + wilt * 1.1, wilt), [wilt]);
  const data = useMemo(() => {
    const r = mulberry32(seed);
    return Array.from({ length: leaves }, (_, i) => {
      const t = i / Math.max(1, leaves - 1);
      return { y: h * (0.12 + 0.8 * t), yaw: i * 2.39996 + r() * 0.3, len: h * (0.62 - 0.32 * t) * (0.9 + r() * 0.2), tilt: 0.55 + 0.35 * (1 - t) };
    });
  }, [h, leaves, seed]);
  const leafCol = useMemo(() => {
    const c = new THREE.Color('#ffffff').lerp(new THREE.Color('#ffb52e'), Math.min(1, stress * 1.5));
    if (stress > 0.55) c.lerp(new THREE.Color('#b07a3e'), Math.min(1, (stress - 0.55) * 1.6));
    return c.getStyle();
  }, [stress]);
  useFrame(({ clock }) => {
    if (group.current) group.current.rotation.z = Math.sin(clock.elapsedTime * 1.2 + seed) * 0.02 * vigor + wilt * 0.12;
  });
  return (
    <group position={position}>
      <group ref={group}>
        <mesh position={[0, (h * 0.92) / 2, 0]} castShadow>
          <cylinderGeometry args={[0.012 + 0.006 * vigor, 0.02 + 0.012 * vigor, h * 0.92, 8]} />
          <SoilMaterial tex="leaf" color={new THREE.Color(leafCol).multiplyScalar(0.75).getStyle()} repeat={[0.3, 2]} roughness={0.7} />
        </mesh>
        {data.map((l, i) => (
          <mesh key={i} geometry={blade} position={[0, l.y, 0]} rotation={new THREE.Euler(l.tilt + wilt * (2.0 - 0.5 * (i / leaves)), l.yaw, 0, 'YXZ')} scale={[l.len, l.len, l.len]} castShadow>
            <SoilMaterial tex="leaf" color={leafCol} side={THREE.DoubleSide} roughness={0.65} />
          </mesh>
        ))}
      </group>
    </group>
  );
};
