import React, { useEffect, useMemo } from 'react';
import { Billboard, Text } from '@react-three/drei';
import * as THREE from 'three';
import { CM_PER_UNIT } from '../../physics/opticsEngine';
import { ANODIZED_BLACK, PostMount3D } from './OpticalPrimitives';
import { drawScreenPicture, type ScreenFrame, type ScreenPicture } from './screenImage';

/** Screen shapes: full (centred on the axis) for lenses, lower half beside the object for mirrors. */
export const SCREEN_FRAMES: Record<'full' | 'lower', ScreenFrame & { centerYU: number }> = {
  full: { widthCm: 12, heightCm: 17, axisFromBottomCm: 8.5, centerYU: 0 },
  lower: { widthCm: 12, heightCm: 10, axisFromBottomCm: 8.5, centerYU: (10 / 2 - 8.5) / CM_PER_UNIT },
};

interface Props {
  x: number;
  shape: 'full' | 'lower';
  picture: ScreenPicture;
  label?: string;
  highlight?: boolean;
}

/**
 * Frosted projection screen on a post. The image is painted into an emissive map, so a sharp
 * real image glows on the screen (and blooms); it shows from both sides like frosted glass.
 */
export const ImageScreen3D: React.FC<Props> = ({ x, shape, picture, label, highlight = false }) => {
  const frame = SCREEN_FRAMES[shape];
  const wU = frame.widthCm / CM_PER_UNIT;
  const hU = frame.heightCm / CM_PER_UNIT;
  const bottomU = frame.centerYU - hU / 2;

  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 192;
    c.height = Math.round((192 * frame.heightCm) / frame.widthCm);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return { canvas: c, texture: t };
  }, [frame.heightCm, frame.widthCm]);
  useEffect(() => () => texture.dispose(), [texture]);

  useEffect(() => {
    drawScreenPicture(canvas, frame, picture, false);
    texture.needsUpdate = true;
  }, [canvas, texture, frame, picture]);

  return (
    <group position={[x, 0, 0]}>
      <group position={[0, frame.centerYU, 0]}>
        {/* Frame */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.06, hU + 0.12, wU + 0.12]} />
          <meshStandardMaterial {...ANODIZED_BLACK} />
        </mesh>
        {/* Frosted faces, both sides */}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.032, 0, 0]} rotation={[0, (side * Math.PI) / 2, 0]}>
            <planeGeometry args={[wU, hU]} />
            <meshStandardMaterial
              color={highlight ? '#f6f4ee' : '#e7e5df'}
              roughness={0.95}
              emissive="#ffffff"
              emissiveMap={texture}
              emissiveIntensity={1.6}
            />
          </mesh>
        ))}
      </group>
      <PostMount3D topY={bottomU - 0.06} />
      {label && (
        <Billboard position={[0, frame.centerYU + hU / 2 + 0.35, 0]}>
          <Text fontSize={0.24} color="#0f172a" anchorX="center" outlineWidth={0.014} outlineColor="#ffffff">
            {label}
          </Text>
        </Billboard>
      )}
    </group>
  );
};
