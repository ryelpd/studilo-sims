import React, { useMemo } from 'react';
import * as THREE from 'three';

/* ============================================================================
 * Unlit vector arrow with a thin dark rim (PRD §2: emissive overlays readable
 * over glossy PBR metal and on classroom projectors). `dashed` draws the
 * shaft as segments (secondary convention, e.g. electron flow).
 * ========================================================================== */

export interface Arrow3DProps {
  from: [number, number, number];
  /** direction (any length) */
  dir: [number, number, number];
  length: number;
  color: string;
  radius?: number;
  dashed?: boolean;
  opacity?: number;
  /** draw on top of geometry */
  overlay?: boolean;
}

const UP = new THREE.Vector3(0, 1, 0);

export const Arrow3D: React.FC<Arrow3DProps> = ({ from, dir, length, color, radius = 0.025, dashed, opacity = 1, overlay = true }) => {
  const { quat, head, shaft } = useMemo(() => {
    const d = new THREE.Vector3(...dir);
    if (d.lengthSq() < 1e-9) d.set(0, 1, 0);
    d.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(UP, d);
    const headLen = Math.min(length * 0.4, radius * 7);
    return { quat: q, head: headLen, shaft: Math.max(0.0001, length - headLen) };
  }, [dir, length, radius]);
  if (length <= 0.001) return null;
  const mat = (c: string, s = 1) => <meshBasicMaterial color={c} transparent={opacity < 1 || overlay} opacity={opacity * s} depthTest={!overlay} toneMapped={false} />;
  const segs = dashed ? Math.max(2, Math.round(shaft / (radius * 6))) : 1;
  return (
    <group position={from} quaternion={quat} renderOrder={overlay ? 10 : 0}>
      {Array.from({ length: segs }, (_, i) => {
        const len = dashed ? (shaft / segs) * 0.6 : shaft;
        const y = dashed ? (shaft / segs) * (i + 0.3) : shaft / 2;
        return (
          <group key={i} position={[0, y, 0]}>
            <mesh renderOrder={overlay ? 10 : 0}>
              <cylinderGeometry args={[radius * 1.45, radius * 1.45, len, 10]} />
              {mat('#0b1220', 0.85)}
            </mesh>
            <mesh renderOrder={overlay ? 11 : 0}>
              <cylinderGeometry args={[radius, radius, len + 0.002, 10]} />
              {mat(color)}
            </mesh>
          </group>
        );
      })}
      <group position={[0, shaft + head / 2, 0]}>
        <mesh renderOrder={overlay ? 10 : 0} scale={1.18}>
          <coneGeometry args={[radius * 2.6, head, 16]} />
          {mat('#0b1220', 0.85)}
        </mesh>
        <mesh renderOrder={overlay ? 11 : 0}>
          <coneGeometry args={[radius * 2.6, head, 16]} />
          {mat(color)}
        </mesh>
      </group>
    </group>
  );
};
