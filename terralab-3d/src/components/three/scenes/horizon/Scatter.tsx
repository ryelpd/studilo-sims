import React, { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';

/* Static instanced scatter: one draw call for many identical props. */

export interface ScatterItem {
  p: [number, number, number];
  r?: [number, number, number];
  s: [number, number, number] | number;
  c?: string;
}

const m = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e = new THREE.Euler();
const sv = new THREE.Vector3();
const pv = new THREE.Vector3();
const col = new THREE.Color();

export const Scatter: React.FC<{
  geometry: THREE.BufferGeometry;
  items: ScatterItem[];
  children: React.ReactNode;
  castShadow?: boolean;
  receiveShadow?: boolean;
}> = ({ geometry, items, children, castShadow = true, receiveShadow = true }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    items.forEach((it, i) => {
      e.set(...(it.r ?? [0, 0, 0]));
      q.setFromEuler(e);
      if (typeof it.s === 'number') sv.setScalar(it.s);
      else sv.set(...it.s);
      m.compose(pv.set(...it.p), q, sv);
      mesh.setMatrixAt(i, m);
      if (it.c) mesh.setColorAt(i, col.set(it.c));
    });
    mesh.count = items.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, Math.max(1, items.length)]} castShadow={castShadow} receiveShadow={receiveShadow}>
      {children}
    </instancedMesh>
  );
};
