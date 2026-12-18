import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { cached } from '../pbr/canvas';
import { getCardTexture, type CardSpec } from '../pbr/printed';

const LEAN = 0.27;

function getCardPlane(width: number) {
  return cached(`geo:card:${width}`, () => new THREE.PlaneGeometry(width, width / 2));
}

/** Folded paper tent card standing on the table; text faces +z (and −z on the back). */
export const TentCard: React.FC<{
  spec: CardSpec;
  position: [number, number, number];
  yaw?: number;
  width?: number;
}> = ({ spec, position, yaw = 0, width = 1.25 }) => {
  const tex = getCardTexture(spec);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.84, envMapIntensity: 0.45 }), [tex]);
  useEffect(() => () => mat.dispose(), [mat]);
  const geo = getCardPlane(width);
  const h = width / 2;
  const cy = (h / 2) * Math.cos(LEAN);
  const cz = (h / 2) * Math.sin(LEAN);
  return (
    <group position={position} rotation-y={yaw}>
      <mesh geometry={geo} material={mat} position={[0, cy, cz]} rotation-x={-LEAN} castShadow receiveShadow />
      <mesh geometry={geo} material={mat} position={[0, cy, -cz]} rotation={[LEAN, Math.PI, 0]} castShadow receiveShadow />
    </group>
  );
};
