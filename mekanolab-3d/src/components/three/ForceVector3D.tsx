import React, { useMemo } from 'react';
import * as THREE from 'three';
import { ChromeMaterial } from './labMaterials';
import { LabLabel } from './LabLabel';

interface ForceVector3DProps {
  origin: [number, number, number];
  direction: [number, number, number];
  length: number;
  color: string;
  label?: string;
  radius?: number;
  visible?: boolean;
  labelOffset?: [number, number, number];
  /** If true, the arrowhead tip touches `origin` and the shaft extends backward along `-direction`. */
  tipAtOrigin?: boolean;
}

/**
 * 3D PBR Force / Displacement Arrow with sleek tapered proportions, chrome collar band,
 * normalized orientation quaternion, and unobstructed floating label.
 */
export const ForceVector3D: React.FC<ForceVector3DProps> = ({
  origin,
  direction,
  length,
  color,
  label,
  radius = 0.032,
  visible = true,
  labelOffset = [0, 0.28, 0],
  tipAtOrigin = false,
}) => {
  const { quat, shaftLen, headLen, startPos, labelPos } = useMemo(() => {
    const dir = new THREE.Vector3(...direction);
    if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0);
    dir.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const total = Math.max(0.6, length);
    const hLen = Math.min(0.26, total * 0.36);
    const sLen = Math.max(0.28, total - hLen);

    const start: [number, number, number] = tipAtOrigin
      ? [origin[0] - dir.x * total, origin[1] - dir.y * total, origin[2] - dir.z * total]
      : origin;

    const mid: [number, number, number] = [
      start[0] + dir.x * (total * 0.5) + labelOffset[0],
      start[1] + dir.y * (total * 0.5) + labelOffset[1],
      start[2] + dir.z * (total * 0.5) + labelOffset[2],
    ];
    return { quat: q, shaftLen: sLen, headLen: hLen, startPos: start, labelPos: mid };
  }, [origin, direction, length, labelOffset, tipAtOrigin]);

  if (!visible || length <= 0.02) return null;

  return (
    <group>
      <group position={startPos} quaternion={quat}>
        {/* Rounded tail cap */}
        <mesh position={[0, 0, 0]} castShadow>
          <sphereGeometry args={[radius, 12, 12]} />
          <meshPhysicalMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.2}
            roughness={0.24}
            metalness={0.18}
            clearcoat={0.75}
          />
        </mesh>
        {/* Sleek cylindrical shaft */}
        <mesh position={[0, shaftLen / 2, 0]} castShadow>
          <cylinderGeometry args={[radius, radius, shaftLen, 18]} />
          <meshPhysicalMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.22}
            roughness={0.24}
            metalness={0.18}
            clearcoat={0.75}
            clearcoatRoughness={0.12}
          />
        </mesh>
        {/* Subtle chrome transition ring */}
        <mesh position={[0, shaftLen, 0]}>
          <cylinderGeometry args={[radius * 1.24, radius * 1.24, 0.02, 18]} />
          <ChromeMaterial />
        </mesh>
        {/* Crisp conical arrowhead */}
        <mesh position={[0, shaftLen + headLen / 2, 0]} castShadow>
          <coneGeometry args={[radius * 2.15, headLen, 20]} />
          <meshPhysicalMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.28}
            roughness={0.2}
            metalness={0.22}
            clearcoat={0.8}
            clearcoatRoughness={0.1}
          />
        </mesh>
      </group>
      {label && <LabLabel position={labelPos} text={label} color={color} fontSize={0.19} />}
    </group>
  );
};
