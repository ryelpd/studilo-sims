import React, { useMemo } from 'react';
import * as THREE from 'three';
import { cached } from '../pbr/canvas';
import { DECAL_RENDER_ORDER, getFeltMaterial } from '../pbr/materials';
import { getStitchTexture } from '../pbr/printed';
import { flatExtrude, roundedRectShape } from './geometry';

/** Thickness of the felt: everything on the mat stands on this height. */
export const MAT_H = 0.035;
const MAT_R = 0.62;

function getMatGeometry(width: number, depth: number) {
  return cached(`geo:mat:${width}x${depth}`, () => flatExtrude(roundedRectShape(width, depth, MAT_R), MAT_H, 0.012, 16));
}

/**
 * A soft felt play mat with blanket-stitch edging, laid on the oak table. It gives
 * each lab its own cheerful colour and grounds the toys. Children stand on it.
 */
export const PlayMat: React.FC<{
  width: number;
  depth: number;
  color: string;
  thread?: string;
  position?: [number, number, number];
  children?: React.ReactNode;
}> = ({ width, depth, color, thread = '#fff7e2', position = [0, 0, 0], children }) => {
  const stitch = useMemo(() => {
    const tex = getStitchTexture(width, depth, MAT_R, thread);
    return cached(`mat:stitch:${tex.uuid}`, () => new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.9 }));
  }, [width, depth, thread]);

  return (
    <group position={position}>
      <mesh geometry={getMatGeometry(width, depth)} material={getFeltMaterial(color)} castShadow receiveShadow />
      <mesh position={[0, MAT_H + 0.0015, 0]} rotation-x={-Math.PI / 2} material={stitch} renderOrder={DECAL_RENDER_ORDER}>
        <planeGeometry args={[width, depth]} />
      </mesh>
      <group position={[0, MAT_H, 0]}>{children}</group>
    </group>
  );
};
