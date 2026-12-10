import React from 'react';
import { Billboard, Text } from '@react-three/drei';

interface LabLabelProps {
  position: [number, number, number];
  text: string;
  color?: string;
  fontSize?: number;
  outlineColor?: string;
}

/**
 * Always camera-facing ASCII-safe 3D label to avoid mirrored text and missing Unicode glyphs.
 */
export const LabLabel: React.FC<LabLabelProps> = ({
  position,
  text,
  color = '#0f172a',
  fontSize = 0.25,
  outlineColor = '#f8fafc',
}) => (
  <Billboard position={position} follow lockX={false} lockY={false} lockZ={false}>
    <Text
      fontSize={fontSize}
      color={color}
      anchorX="center"
      anchorY="middle"
      outlineWidth={0.025}
      outlineColor={outlineColor}
    >
      {text}
    </Text>
  </Billboard>
);
