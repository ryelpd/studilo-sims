import React, { useMemo } from 'react';
import * as THREE from 'three';
import { cached, hash01, repeatClone } from '../pbr/canvas';
import { getCoinMaps, type CoinDenom } from '../pbr/surfaces';
import { InstancedParts, type InstancePart, type InstanceSpec } from '../InstancedParts';

/** Coin sizes in scene units: Rp1.000 brass, Rp500 smaller aluminium. */
export const COIN: Record<CoinDenom, { r: number; t: number }> = {
  '1000': { r: 0.3, t: 0.05 },
  '500': { r: 0.25, t: 0.044 },
};

function getCoinGeometry(denom: CoinDenom) {
  return cached(`geo:coin:${denom}`, () => {
    const { r, t } = COIN[denom];
    const g = new THREE.CylinderGeometry(r, r, t, 56, 1);
    g.translate(0, t / 2, 0);
    return g;
  });
}

/** [reeded edge, face, face] — CylinderGeometry groups are side, top, bottom. */
function getCoinMaterials(denom: CoinDenom): THREE.Material[] {
  return cached(`mat:coin:${denom}`, () => {
    const maps = getCoinMaps(denom);
    const gold = denom === '1000';
    const face = new THREE.MeshStandardMaterial({
      ...maps.face,
      metalness: 1,
      roughness: 1,
      normalScale: new THREE.Vector2(0.9, 0.9),
      envMapIntensity: 1.15,
    });
    const edge = new THREE.MeshStandardMaterial({
      color: gold ? '#d8ab55' : '#c3c8ce',
      metalness: 1,
      roughness: 1,
      normalMap: repeatClone(maps.edge.normalMap, 2, 1),
      roughnessMap: repeatClone(maps.edge.roughnessMap, 2, 1),
      envMapIntensity: 1.15,
    });
    return [edge, face, face];
  });
}

export const CoinPile: React.FC<{ denom: CoinDenom; items: InstanceSpec[] }> = ({ denom, items }) => {
  const parts = useMemo<InstancePart[]>(
    () => [{ geometry: getCoinGeometry(denom), material: getCoinMaterials(denom) }],
    [denom],
  );
  return <InstancedParts parts={parts} items={items} />;
};

/** A hand-stacked column of coins at (x, z) resting on y (slight wobble, random turn). */
export function stackCoins(denom: CoinDenom, x: number, z: number, count: number, y = 0, seed = 0): InstanceSpec[] {
  const { t } = COIN[denom];
  return Array.from({ length: count }, (_, k) => ({
    x: x + (hash01(k, seed * 7 + 1) - 0.5) * 0.026,
    y: y + k * t,
    z: z + (hash01(k, seed * 7 + 2) - 0.5) * 0.026,
    yaw: hash01(k, seed * 7 + 3) * Math.PI * 2,
  }));
}
