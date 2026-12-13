import React, { useEffect, useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import {
  BrassMaterial,
  CastIronMaterial,
  PaintMaterial,
  RubberMaterial,
  SteelMaterial,
} from './labMaterials';
import { TABLE_TOP_Y } from './SceneViewport';
import { createLcdTexture, getMetricRulerTexture, getProtractorTexture } from './pbr/textures';
import { LabLabel } from './LabLabel';

interface MeasuringTools3DProps {
  visible: boolean;
  angleDeg?: number;
  timerText?: string;
  subLabel?: string;
}

/**
 * Toggleable 3D Metric Ruler, Standing Acrylic Protractor, and Digital Lab Meter
 * resting cleanly on the oak LabTable at TABLE_TOP_Y without z-fighting or table clipping.
 */
export const MeasuringTools3D: React.FC<MeasuringTools3DProps> = ({
  visible,
  angleDeg = 0,
  timerText = '0.00 s',
  subLabel = 'INSTRUMEN LAB',
}) => {
  const rulerTex = useMemo(() => getMetricRulerTexture(20, 'm', 2), []);
  const protractorTex = useMemo(() => getProtractorTexture(), []);
  const lcdTex = useMemo(() => createLcdTexture(timerText, subLabel), [timerText, subLabel]);

  useEffect(() => () => lcdTex.dispose(), [lcdTex]);

  if (!visible) return null;

  return (
    <group position={[0, TABLE_TOP_Y, 2.55]}>
      {/* 1. Brushed Stainless & Enamel Metric Rule lying flat on oak tabletop */}
      <group position={[-0.85, 0.026, 0]}>
        <RoundedBox args={[5.2, 0.048, 0.38]} radius={0.01} smoothness={2} castShadow receiveShadow>
          <SteelMaterial color="#b9c3ce" roughness={0.34} />
        </RoundedBox>
        <mesh position={[0, 0.026, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[5.12, 0.34]} />
          <meshStandardMaterial map={rulerTex} roughness={0.46} metalness={0.02} />
        </mesh>
      </group>

      {/* 2. Upright Acrylic & Brass Lab Protractor (elevated cleanly on brass base) */}
      <group position={[2.55, 0, -0.02]}>
        <RoundedBox args={[1.05, 0.07, 0.24]} radius={0.015} smoothness={2} position={[0, 0.035, 0]} castShadow receiveShadow>
          <BrassMaterial />
        </RoundedBox>
        <group position={[0, 0.07, 0]} rotation={[-0.22, 0, 0]}>
          <mesh position={[0, 0.295, 0]}>
            <planeGeometry args={[1.18, 0.59]} />
            <meshStandardMaterial
              map={protractorTex}
              transparent
              depthWrite={false}
              side={THREE.DoubleSide}
              roughness={0.18}
            />
          </mesh>
          <LabLabel position={[0, 0.72, 0.02]} text={`Busur: ${angleDeg.toFixed(0)} deg`} color="#0369a1" fontSize={0.16} />
        </group>
      </group>

      {/* 3. Sculpted Angled Digital Lab Readout Console */}
      <group position={[4.05, 0, 0]}>
        <RoundedBox args={[1.24, 0.1, 0.42]} radius={0.02} smoothness={2} position={[0, 0.05, 0]} castShadow receiveShadow>
          <CastIronMaterial color="#252f3a" />
        </RoundedBox>
        <group position={[0, 0.28, -0.02]} rotation={[-0.32, 0, 0]}>
          <RoundedBox args={[1.22, 0.52, 0.18]} radius={0.035} smoothness={3} castShadow receiveShadow>
            <CastIronMaterial color="#26313d" />
          </RoundedBox>
          {[-0.6, 0.6].map((x) => (
            <RoundedBox key={x} args={[0.06, 0.46, 0.2]} radius={0.018} smoothness={2} position={[x, 0, 0]} castShadow>
              <RubberMaterial />
            </RoundedBox>
          ))}
          <mesh position={[-0.22, 0.29, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.055, 0.07, 16]} />
            <PaintMaterial color="#16a34a" />
          </mesh>
          <mesh position={[0.22, 0.29, 0]} castShadow>
            <cylinderGeometry args={[0.048, 0.052, 0.065, 16]} />
            <BrassMaterial />
          </mesh>
          <mesh position={[0, 0, 0.094]}>
            <planeGeometry args={[1.02, 0.38]} />
            <meshStandardMaterial map={lcdTex} roughness={0.3} metalness={0.04} />
          </mesh>
        </group>
      </group>
    </group>
  );
};
