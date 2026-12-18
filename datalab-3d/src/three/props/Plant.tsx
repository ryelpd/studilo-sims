import { useEffect, useMemo } from "react";
import * as T from "three";
import { cached } from "../pbr/canvas";
import { getLeafMaps, buildPlant, type LeafKind } from "../pbr/plantGen";

/** Waxy, veined leaf: sheen and a faint clear coat, plus a green "light through the blade" fill. */
export function getLeafMaterial(kind: LeafKind) {
  return cached(`leaf-mat:${kind}`, () => {
    const maps = getLeafMaps(kind);
    return new T.MeshPhysicalMaterial({
      ...maps,
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 1,
      metalness: 0,
      normalScale: new T.Vector2(0.9, 0.9),
      sheen: 0.5,
      sheenRoughness: 0.5,
      sheenColor: new T.Color("#c3ec86"),
      clearcoat: 0.1,
      clearcoatRoughness: 0.5,
      emissive: new T.Color("#2f6a1a"),
      emissiveMap: maps.map,
      emissiveIntensity: 0.1,
      envMapIntensity: 0.9,
    });
  });
}

export function getStemMaterial() {
  return cached("stem-mat", () =>
    new T.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.55,
      metalness: 0,
      sheen: 0.4,
      sheenColor: new T.Color("#b9e07a"),
      sheenRoughness: 0.5,
      clearcoat: 0.12,
      clearcoatRoughness: 0.5,
      envMapIntensity: 0.8,
    }),
  );
}

export interface PlantProps {
  kind: LeafKind;
  height: number;
  leaves: number;
  leafLength: number;
  r0: number;
  r1: number;
  seed: number;
  shadows?: boolean;
}

/** A seedling standing at the origin; the geometry is rebuilt only when its parameters change. */
export function Plant({
  kind,
  height,
  leaves,
  leafLength,
  r0,
  r1,
  seed,
  shadows = true,
}: PlantProps) {
  const parts = useMemo(
    () => buildPlant({ kind, height, leaves, leafLength, r0, r1, seed }),
    [kind, height, leaves, leafLength, r0, r1, seed],
  );
  useEffect(
    () => () => {
      parts.stem.dispose();
      parts.leaves.dispose();
    },
    [parts],
  );
  return (
    <group>
      <mesh
        geometry={parts.stem}
        material={getStemMaterial()}
        castShadow={shadows}
        receiveShadow
      />
      <mesh
        geometry={parts.leaves}
        material={getLeafMaterial(kind)}
        castShadow={shadows}
        receiveShadow
      />
    </group>
  );
}
