import React, { useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as THREE from 'three';
import { InstancedParts, type InstancePart, type InstanceSpec } from './InstancedParts';

export function modelUrl(fileName: string): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.endsWith('/') ? base : `${base}/`}models/${fileName}`;
}

const extendLoader = (loader: { setMeshoptDecoder?: (decoder: unknown) => void }) => {
  loader.setMeshoptDecoder?.(MeshoptDecoder);
};

export const MODEL_FILES = [
  'fruit_apple.glb',
  'fruit_orange.glb',
  'kue_klepon.glb',
  'mini_bicycle.glb',
  'mini_scooter.glb',
] as const;

export function preloadModels() {
  MODEL_FILES.forEach((f) => useGLTF.preload(modelUrl(f), false, false, extendLoader));
}

type V3 = [number, number, number];

/** Tune the Tripo PBR materials for the studio lighting (idempotent). */
function tuneMaterial(m: THREE.Material, envMapIntensity: number) {
  const std = m as THREE.MeshStandardMaterial;
  if ('envMapIntensity' in std) std.envMapIntensity = envMapIntensity;
  if (std.map) std.map.anisotropy = 8;
}

/**
 * A single Tripo Studio .glb, scaled so its largest side is `targetSize`, with
 * its pivot at the bottom centre.
 */
export const TripoSingleModel: React.FC<{
  fileName: string;
  targetSize?: number;
  position?: V3;
  rotation?: V3;
  envMapIntensity?: number;
}> = ({ fileName, targetSize = 1.2, position = [0, 0, 0], rotation = [0, 0, 0], envMapIntensity = 0.9 }) => {
  const gltf = useGLTF(modelUrl(fileName), false, false, extendLoader);

  const { cloned, scale, offset } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((m) => tuneMaterial(m, envMapIntensity));
    });
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const s = targetSize / (Math.max(size.x, size.y, size.z) || 1);
    return {
      cloned: clone,
      scale: s,
      offset: [-center.x * s, -box.min.y * s, -center.z * s] as V3,
    };
  }, [gltf.scene, targetSize, envMapIntensity]);

  return (
    <group position={position} rotation={rotation}>
      <primitive object={cloned} scale={scale} position={offset} />
    </group>
  );
};

/**
 * Many copies of a Tripo Studio .glb as one InstancedMesh. Placements rest on
 * their y (bottom pivot); yaw/scale jitter makes the copies look hand-placed.
 * The model's offset and scale live in the per-instance matrix, so the cached
 * (possibly quantized) glTF geometry is shared untouched.
 */
export const TripoInstancedModel: React.FC<{
  fileName: string;
  items: InstanceSpec[];
  targetSize?: number;
  dim?: boolean;
  envMapIntensity?: number;
}> = ({ fileName, items, targetSize = 0.52, dim = false, envMapIntensity = 0.9 }) => {
  const gltf = useGLTF(modelUrl(fileName), false, false, extendLoader);

  const { parts, unit, material } = useMemo(() => {
    let found: THREE.Mesh | null = null;
    gltf.scene.traverse((obj) => {
      if (!found && (obj as THREE.Mesh).isMesh) found = obj as THREE.Mesh;
    });
    const mesh = found as THREE.Mesh | null;
    const geometry = mesh ? mesh.geometry : new THREE.SphereGeometry(0.5, 16, 12);
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const box = geometry.boundingBox ?? new THREE.Box3(new THREE.Vector3(-0.5, -0.5, -0.5), new THREE.Vector3(0.5, 0.5, 0.5));
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const s = targetSize / (Math.max(size.x, size.y, size.z) || 1);
    const unitM = new THREE.Matrix4()
      .makeScale(s, s, s)
      .multiply(new THREE.Matrix4().makeTranslation(-center.x, -box.min.y, -center.z));

    const src = mesh ? (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) : new THREE.MeshStandardMaterial();
    const mat = src.clone();
    tuneMaterial(mat, envMapIntensity);
    if (dim) {
      mat.transparent = true;
      mat.opacity = 0.32;
      mat.depthWrite = false;
    }
    const p: InstancePart[] = [{ geometry, material: mat }];
    return { parts: p, unit: unitM, material: mat };
  }, [gltf.scene, targetSize, dim, envMapIntensity]);

  useEffect(() => () => material.dispose(), [material]);

  return <InstancedParts parts={parts} items={items} unit={unit} />;
};
