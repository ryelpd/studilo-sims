import React from 'react';
import { Billboard, Text } from '@react-three/drei';
import * as THREE from 'three';

interface LabLabelProps {
  position: [number, number, number];
  text: string;
  color?: string;
  fontSize?: number;
  outlineColor?: string;
}

/**
 * Always camera-facing ASCII-safe 3D label rendered cleanly in front of meshes.
 * Uses Troika's onSync hook so depthTest/depthWrite are disabled on the real
 * derived SDF shader material while keeping crisp white outlines intact.
 */
export const LabLabel: React.FC<LabLabelProps> = ({
  position,
  text,
  color = '#0f172a',
  fontSize = 0.2,
  outlineColor = '#ffffff',
}) => (
  <Billboard position={position} follow lockX={false} lockY={false} lockZ={false}>
    <Text
      fontSize={fontSize}
      color={color}
      anchorX="center"
      anchorY="middle"
      outlineWidth={0.028}
      outlineColor={outlineColor}
      fontWeight={700}
      renderOrder={999}
      onSync={(mesh) => {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m: THREE.Material | undefined) => {
          if (!m) return;
          m.depthTest = false;
          m.depthWrite = false;
          m.transparent = true;
        });
      }}
    >
      {text}
    </Text>
  </Billboard>
);
