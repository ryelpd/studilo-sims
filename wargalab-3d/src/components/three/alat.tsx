import React from 'react';
import * as THREE from 'three';
import { G, HALUS } from './model';

/* Shared 3D things: the merged-mesh helper and glowing materials. */

export const Diam: React.FC<{ n: string; b: () => THREE.BufferGeometry[]; m?: THREE.Material; bayang?: boolean } & Omit<React.JSX.IntrinsicElements['mesh'], 'ref' | 'args'>> = ({ n, b, m = HALUS, bayang = true, ...rest }) => <mesh geometry={G(n, b)} material={m} castShadow={bayang} receiveShadow {...rest} />;

const bahanSinar = new Map<string, THREE.MeshBasicMaterial>();
/** Unlit and a little brighter than white paper, so that it glows. */
export function sinar(warna: string, terang = 1.35, o = 1) {
  const k = `${warna}${terang}${o}`;
  let m = bahanSinar.get(k);
  if (!m) bahanSinar.set(k, (m = new THREE.MeshBasicMaterial({ color: new THREE.Color(warna).multiplyScalar(terang), transparent: o < 1, opacity: o, depthWrite: o === 1 })));
  return m;
}
