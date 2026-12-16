import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { TexId, usePbrMaps } from './textures';
import { makeSoilUniforms, patchSoilMaterial } from './materials';

/* ============================================================================
 * Soil / terrain materials for the cut-away diorama slabs.
 *  - top faces: base texture with optional sand (below a height) and rock
 *    (steep or high) splat blending
 *  - cut faces: strata texture with optional saturated groundwater zone
 * slabGeometry() keeps BoxGeometry groups, so pass
 *   material={slabMaterials(top, side)}  →  [+x, -x, +y, -y, +z, -z]
 * ========================================================================== */

export interface SoilMaterialOptions {
  tex: TexId;
  repeat?: [number, number];
  color?: THREE.ColorRepresentation;
  roughness?: number;
  normalScale?: number;
  envMapIntensity?: number;
  sand?: { y: number; tex?: TexId; color?: THREE.ColorRepresentation; scale?: number };
  rock?: { slope: number; y?: number; tex?: TexId; color?: THREE.ColorRepresentation; scale?: number };
  wetY?: number;
  wetTint?: THREE.ColorRepresentation;
  side?: THREE.Side;
}

export function useSoilMaterial(o: SoilMaterialOptions): THREE.MeshStandardMaterial {
  const base = usePbrMaps(o.tex, o.repeat ?? [1, 1]);
  const sandMaps = usePbrMaps(o.sand?.tex ?? 'sand', [1, 1]);
  const rockMaps = usePbrMaps(o.rock?.tex ?? 'lichen_rock', [1, 1]);
  const hasSand = !!o.sand;
  const hasRock = !!o.rock;
  const hasWet = o.wetY !== undefined;

  const { mat, u } = useMemo(() => {
    const u = makeSoilUniforms();
    const mat = new THREE.MeshStandardMaterial({
      map: base.map,
      normalMap: base.normalMap,
      roughnessMap: base.roughnessMap,
    });
    patchSoilMaterial(mat, u, { sand: hasSand, rock: hasRock, wet: hasWet });
    return { mat, u };
  }, [base, hasSand, hasRock, hasWet]);

  useEffect(() => () => mat.dispose(), [mat]);

  mat.color.set(o.color ?? '#ffffff');
  mat.roughness = o.roughness ?? 1;
  mat.normalScale.setScalar(o.normalScale ?? 1);
  mat.envMapIntensity = o.envMapIntensity ?? 0.8;
  mat.side = o.side ?? THREE.FrontSide;
  if (o.sand) {
    u.uSandY.value = o.sand.y;
    u.uBColor.value.set(o.sand.color ?? '#ffffff');
    u.uBScale.value = o.sand.scale ?? 1;
    u.tBMap.value = sandMaps.map;
    u.tBNrm.value = sandMaps.normalMap;
    u.tBRgh.value = sandMaps.roughnessMap;
  }
  if (o.rock) {
    u.uRockSlope.value = o.rock.slope;
    u.uRockY.value = o.rock.y ?? 100;
    u.uCColor.value.set(o.rock.color ?? '#ffffff');
    u.uCScale.value = o.rock.scale ?? 1;
    u.tCMap.value = rockMaps.map;
    u.tCNrm.value = rockMaps.normalMap;
    u.tCRgh.value = rockMaps.roughnessMap;
  }
  if (o.wetY !== undefined) {
    u.uWetY.value = o.wetY;
    u.uWetTint.value.set(o.wetTint ?? '#2f7fb8');
  }
  return mat;
}

/** BoxGeometry group order: +x, -x, +y(top), -y(bottom), +z, -z. */
export function slabMaterials(top: THREE.Material, side: THREE.Material): THREE.Material[] {
  return [side, side, top, side, side, side];
}

export function useSlabMaterials(top: THREE.Material, side: THREE.Material) {
  return useMemo(() => slabMaterials(top, side), [top, side]);
}
