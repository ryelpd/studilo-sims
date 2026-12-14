import React, { useMemo, useRef } from 'react';
import { useFrame, type ThreeElements } from '@react-three/fiber';
import * as THREE from 'three';
import { PbrMaterial } from '../../textures';
import { useUi } from '../../../../store/uiStore';

/* ============================================================================
 * Small incandescent lamp on a bakelite holder whose brightness is driven per
 * frame (`source` → 0..1) without React re-renders: the point light stays
 * mounted (no shader recompiles when it flickers), only intensities change.
 * Origin = bottom centre.
 * ========================================================================== */

export const Lamp: React.FC<{ source: () => number; scale?: number; onSelect?: () => void } & Omit<ThreeElements['group'], 'scale'>> = ({ source, scale = 1, onSelect, ...rest }) => {
  const high = useUi((s) => s.quality) === 'high';
  const light = useRef<THREE.PointLight>(null);
  const glass = useRef<THREE.MeshPhysicalMaterial>(null);
  const fil = useRef<THREE.MeshBasicMaterial>(null);
  const halo = useRef<THREE.MeshBasicMaterial>(null);
  const hot = useMemo(() => new THREE.Color('#ffd27a'), []);
  const cold = useMemo(() => new THREE.Color('#4b4540'), []);
  useFrame(() => {
    const g = Math.max(0, Math.min(1, source()));
    if (light.current) light.current.intensity = g * 2.2;
    if (glass.current) glass.current.emissiveIntensity = g * 1.6;
    if (fil.current) fil.current.color.copy(cold).lerp(hot, Math.min(1, g * 3)).multiplyScalar(1 + g * 7);
    if (halo.current) halo.current.opacity = g * 0.22;
  });
  const lathe = useMemo(() => {
    const pts = [
      [0.0, 0.0],
      [0.05, 0.0],
      [0.055, 0.02],
      [0.06, 0.06],
      [0.1, 0.13],
      [0.115, 0.2],
      [0.1, 0.27],
      [0.06, 0.31],
      [0.0, 0.32],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(pts, 40);
  }, []);
  return (
    <group {...rest} scale={scale}>
      <group
        onClick={(e) => {
          e.stopPropagation();
          onSelect?.();
        }}
      >
        <mesh position={[0, 0.02, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.16, 0.18, 0.04, 36]} />
          <PbrMaterial tex="wood_base" roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.1, 0]} castShadow>
          <cylinderGeometry args={[0.085, 0.1, 0.12, 32]} />
          <PbrMaterial tex="bakelite" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.19, 0]} castShadow>
          <cylinderGeometry args={[0.055, 0.06, 0.07, 28]} />
          <PbrMaterial tex="brass" metalness={1} roughness={0.28} />
        </mesh>
        <mesh geometry={lathe} position={[0, 0.2, 0]}>
          <meshPhysicalMaterial
            ref={glass}
            color="#fffaf0"
            roughness={0.04}
            transmission={high ? 0.92 : 0}
            thickness={0.02}
            transparent
            opacity={high ? 1 : 0.45}
            emissive="#ffc861"
            emissiveIntensity={0}
            depthWrite={false}
          />
        </mesh>
        {/* filament */}
        <mesh position={[0, 0.38, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.03, 0.005, 6, 18, Math.PI * 1.2]} />
          <meshBasicMaterial ref={fil} color="#4b4540" toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.38, 0]}>
          <sphereGeometry args={[0.15, 20, 14]} />
          <meshBasicMaterial ref={halo} color="#ffcf7a" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </mesh>
        <pointLight ref={light} position={[0, 0.38, 0]} intensity={0} distance={2.6} decay={2} color="#ffcf7a" />
      </group>
    </group>
  );
};
