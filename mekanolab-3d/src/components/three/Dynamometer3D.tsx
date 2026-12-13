import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import {
  BrassMaterial,
  ChromeMaterial,
  Glass,
  GLASS_RENDER_ORDER,
  PaintMaterial,
  SteelMaterial,
} from './labMaterials';
import { getDynamometerScaleTexture } from './pbr/textures';
import { LabLabel } from './LabLabel';

interface Dynamometer3DProps {
  position: [number, number, number];
  rotation?: [number, number, number];
  forceN: number;
  maxForceN?: number;
  label?: string;
}

/**
 * 3D PBR Spring Dynamometer (Neraca Pegas) featuring Fresnel borosilicate glass barrel,
 * brass hanging rings & end fittings, coiled chrome helix spring, enamel Newton scale plate,
 * and live red force pointer sliding proportionally with applied force.
 */
export const Dynamometer3D: React.FC<Dynamometer3DProps> = ({
  position,
  rotation = [0, 0, 0],
  forceN,
  maxForceN = 140,
  label,
}) => {
  const scaleTex = useMemo(() => getDynamometerScaleTexture(maxForceN), [maxForceN]);
  const stretch01 = Math.max(0.05, Math.min(1, forceN / Math.max(1, maxForceN)));

  const springGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const coils = 8;
    const segs = 76;
    const len = 0.4 + stretch01 * 0.44;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const ang = t * coils * Math.PI * 2;
      const r = 0.046;
      pts.push(new THREE.Vector3(Math.cos(ang) * r, 0.36 - t * len, Math.sin(ang) * r));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    return new THREE.TubeGeometry(curve, 64, 0.011, 8, false);
  }, [stretch01]);

  useEffect(() => () => springGeo.dispose(), [springGeo]);

  const pointerY = 0.34 - (0.36 + stretch01 * 0.44);

  return (
    <group position={position} rotation={rotation}>
      {/* Top brass hanging ring & zero-adjust knurled screw */}
      <mesh position={[0, 0.68, 0]} castShadow>
        <torusGeometry args={[0.072, 0.017, 12, 24]} />
        <BrassMaterial />
      </mesh>
      <mesh position={[0, 0.59, 0]} castShadow>
        <cylinderGeometry args={[0.042, 0.042, 0.06, 16]} />
        <BrassMaterial />
      </mesh>

      {/* Top painted endcap & chrome ferrule */}
      <mesh position={[0, 0.51, 0]} castShadow>
        <cylinderGeometry args={[0.106, 0.106, 0.11, 28]} />
        <PaintMaterial color="#0284c7" roughness={0.32} metalness={0.25} />
      </mesh>
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.109, 0.109, 0.024, 28]} />
        <ChromeMaterial />
      </mesh>

      {/* Bottom chrome collar */}
      <mesh position={[0, -0.5, 0]} castShadow>
        <cylinderGeometry args={[0.108, 0.095, 0.07, 28]} />
        <SteelMaterial roughness={0.26} />
      </mesh>

      {/* Internal calibrated enamel scale plate */}
      <mesh position={[0, -0.02, -0.024]}>
        <boxGeometry args={[0.125, 0.88, 0.014]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.5} />
      </mesh>
      <mesh position={[0, -0.02, -0.015]}>
        <planeGeometry args={[0.122, 0.86]} />
        <meshStandardMaterial map={scaleTex} roughness={0.45} metalness={0.05} />
      </mesh>

      {/* Dynamic coiled chrome spring */}
      <mesh geometry={springGeo} castShadow>
        <ChromeMaterial />
      </mesh>

      {/* Red enamel force pointer indicator */}
      <mesh position={[0, pointerY, 0.032]} castShadow>
        <boxGeometry args={[0.168, 0.03, 0.032]} />
        <PaintMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.28} roughness={0.25} />
      </mesh>

      {/* Fresnel clear borosilicate scale barrel */}
      <mesh position={[0, -0.02, 0]} renderOrder={GLASS_RENDER_ORDER}>
        <cylinderGeometry args={[0.102, 0.102, 0.94, 32, 1, true]} />
        <Glass opacity={0.1} tint="#eef8fd" edge={0.58} />
      </mesh>

      {/* Bottom pull rod & brass hook */}
      <mesh position={[0, pointerY - 0.16, 0]} castShadow>
        <cylinderGeometry args={[0.017, 0.017, 0.32, 12]} />
        <ChromeMaterial />
      </mesh>
      <mesh position={[0, pointerY - 0.34, 0]} castShadow>
        <torusGeometry args={[0.055, 0.015, 10, 20, Math.PI * 1.45]} />
        <BrassMaterial />
      </mesh>

      <LabLabel
        position={[0.48, pointerY, 0.06]}
        text={label ?? `${forceN.toFixed(1)} N`}
        color="#0369a1"
        fontSize={0.18}
      />
    </group>
  );
};
