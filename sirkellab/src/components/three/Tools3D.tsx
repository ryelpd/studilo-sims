import React, { useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import { getMetricRulerTexture, getSemiProtractorTexture } from './pbr/textures';
import { BrassMaterial, SteelMaterial } from './labMaterials';
import { LabLabel } from './LabLabel';

interface Tools3DProps {
  visible: boolean;
  tableTopY: number;
}

/**
 * Physical 3D Laboratory Measuring Instruments resting on the oak bench:
 * 1) Engraved stainless steel 30 cm ruler
 * 2) Transparent acrylic 180-deg protractor with brass center rivet
 */
export const Tools3D: React.FC<Tools3DProps> = ({ visible, tableTopY }) => {
  const rulerTex = useMemo(() => getMetricRulerTexture(30, 2048, 158, 0.035), []);
  const protractorTex = useMemo(() => getSemiProtractorTexture(), []);

  if (!visible) return null;

  return (
    <group position={[-0.25, tableTopY, 3.25]}>
      {/* Stainless steel metric ruler lying cleanly at front edge of workbench */}
      <group position={[-1.4, 0.032, 0]} rotation={[0, 0.03, 0]}>
        <RoundedBox args={[4.6, 0.04, 0.36]} radius={0.008} castShadow receiveShadow>
          <SteelMaterial color="#e2e8f0" roughness={0.28} />
        </RoundedBox>
        <mesh position={[0, 0.022, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[4.52, 0.35]} />
          <meshStandardMaterial map={rulerTex} roughness={0.36} metalness={0.2} />
        </mesh>
        <LabLabel position={[0, 0.2, 0.3]} text="Penggaris Presisi (0-30 cm)" color="#0f172a" fontSize={0.14} />
      </group>

      {/* Transparent Acrylic 180° Protractor */}
      <group position={[2.4, 0.03, -0.05]} rotation={[0, -0.1, 0]}>
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[2.1, 1.05]} />
          <meshStandardMaterial map={protractorTex} transparent alphaTest={0.08} roughness={0.18} metalness={0.05} />
        </mesh>
        <mesh position={[0, 0.022, 0.45]} castShadow>
          <cylinderGeometry args={[0.04, 0.04, 0.025, 16]} />
          <BrassMaterial />
        </mesh>
        <LabLabel position={[0, 0.2, 0.68]} text="Busur Derajat (0-180 deg)" color="#0369a1" fontSize={0.14} />
      </group>
    </group>
  );
};
