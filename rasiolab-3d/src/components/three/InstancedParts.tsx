import React, { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';

/** Placement of one instance; y is the resting height of its bottom. */
export interface InstanceSpec {
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  tiltX?: number;
  tiltZ?: number;
}

const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

export function specMatrix(spec: InstanceSpec, out: THREE.Matrix4) {
  _e.set(spec.tiltX ?? 0, spec.yaw ?? 0, spec.tiltZ ?? 0, 'YXZ');
  _q.setFromEuler(_e);
  _p.set(spec.x, spec.y, spec.z);
  const s = spec.scale ?? 1;
  _s.set(s, s, s);
  return out.compose(_p, _q, _s);
}

export interface InstancePart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
  castShadow?: boolean;
  receiveShadow?: boolean;
  renderOrder?: number;
}

const _m = new THREE.Matrix4();
const _base = new THREE.Matrix4();

/**
 * One InstancedMesh per part, all sharing the same placements (pot + soil +
 * plant, ball, coin …). Capacity grows in steps of 16 so changing counts rarely
 * rebuilds the mesh. `unit` is applied before each placement (model scale).
 */
export const InstancedParts: React.FC<{
  parts: InstancePart[];
  items: InstanceSpec[];
  unit?: THREE.Matrix4;
}> = ({ parts, items, unit }) => {
  if (items.length === 0) return null;
  const capacity = Math.ceil(items.length / 16) * 16;
  return (
    <>
      {parts.map((part, k) => (
        <InstancedPart key={k} part={part} items={items} capacity={capacity} unit={unit} />
      ))}
    </>
  );
};

const InstancedPart: React.FC<{
  part: InstancePart;
  items: InstanceSpec[];
  capacity: number;
  unit?: THREE.Matrix4;
}> = ({ part, items, capacity, unit }) => {
  const ref = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const n = Math.min(capacity, items.length);
    for (let i = 0; i < n; i++) {
      specMatrix(items[i], _base);
      if (unit) _m.multiplyMatrices(_base, unit);
      else _m.copy(_base);
      mesh.setMatrixAt(i, _m);
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items, capacity, unit, part.geometry, part.material]);

  return (
    <instancedMesh
      ref={ref}
      args={[part.geometry, part.material, capacity]}
      castShadow={part.castShadow ?? true}
      receiveShadow={part.receiveShadow ?? true}
      renderOrder={part.renderOrder ?? 0}
    />
  );
};
