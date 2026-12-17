import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { cached, hash01 } from '../pbr/canvas';
import { getBookCoverTexture, getCardTexture, getDayStripTexture, type CardSpec } from '../pbr/printed';
import { getPageEdgeMaps } from '../pbr/surfaces';

/* ------------------------------------------------------------ tent card */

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

/* ------------------------------------------------------------ notebooks */

export const BOOK = { w: 1.05, t: 0.085, d: 1.42 } as const;

function getBookMaterials(color: string): THREE.Material[] {
  return cached(`mat:book:${color}`, () => {
    const pages = getPageEdgeMaps();
    const edge = new THREE.MeshStandardMaterial({ ...pages, roughness: 1, envMapIntensity: 0.5 });
    const cover = new THREE.MeshPhysicalMaterial({
      map: getBookCoverTexture(color),
      roughness: 0.42,
      clearcoat: 0.5,
      clearcoatRoughness: 0.3,
      envMapIntensity: 0.7,
    });
    const plain = new THREE.MeshPhysicalMaterial({ color, roughness: 0.46, clearcoat: 0.4, clearcoatRoughness: 0.3, envMapIntensity: 0.7 });
    // BoxGeometry faces: +x, −x (spine), +y (front cover), −y, +z, −z
    return [edge, plain, cover, plain, edge, edge];
  });
}

function getBookGeometry() {
  return cached('geo:book', () => {
    const g = new THREE.BoxGeometry(BOOK.w, BOOK.t, BOOK.d);
    g.translate(0, BOOK.t / 2, 0);
    return g;
  });
}

/** Pack of identical exercise books, stacked by hand (small offsets and turns). */
export const NotebookStack: React.FC<{
  count: number;
  color: string;
  position: [number, number, number];
  seed?: number;
}> = ({ count, color, position, seed = 1 }) => {
  const mats = getBookMaterials(color);
  const geo = getBookGeometry();
  return (
    <group position={position}>
      {Array.from({ length: count }, (_, k) => (
        <mesh
          key={k}
          geometry={geo}
          material={mats}
          position={[(hash01(k, seed) - 0.5) * 0.06, k * (BOOK.t + 0.003), (hash01(k, seed + 9) - 0.5) * 0.05]}
          rotation-y={(hash01(k, seed + 4) - 0.5) * 0.12}
          castShadow
          receiveShadow
        />
      ))}
    </group>
  );
};

/* ------------------------------------------------------------ day strip */

/** Paper strip numbered "Hari 1 … n", laid flat in front of the savings stacks. */
export const DayStrip: React.FC<{ days: number; spacing: number; position: [number, number, number] }> = ({
  days,
  spacing,
  position,
}) => {
  const tex = getDayStripTexture(days);
  const width = days * spacing;
  const depth = (width / days) * (150 / 128);
  return (
    <mesh position={[position[0], position[1] + 0.004, position[2]]} rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[width, depth]} />
      <meshStandardMaterial map={tex} roughness={0.85} envMapIntensity={0.4} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  );
};
