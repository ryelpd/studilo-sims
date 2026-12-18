import { useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';

/**
 * Photo-based seamless PBR sets in public/textures (shared with the other Studilo
 * sims, downsized to 512²): <id>_albedo.webp (sRGB), _normal.webp, _rough.webp.
 * Plus the OptikaLab oak (wood-rough.webp) used by the lab table and wooden props.
 */

export const PBR_SET_IDS = ['painted_wood', 'toy_plastic', 'brass', 'aluminum', 'rough_wood'] as const;
export type PbrSetId = (typeof PBR_SET_IDS)[number];

export interface PbrMaps {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

const texUrl = (file: string) => `${import.meta.env.BASE_URL}textures/${file}`;
const setUrls = (id: PbrSetId) => [texUrl(`${id}_albedo.webp`), texUrl(`${id}_normal.webp`), texUrl(`${id}_rough.webp`)];

export const WOOD_URL = texUrl('wood-rough.webp');

function prep(t: THREE.Texture, srgb: boolean, repeat: [number, number], rotation = 0) {
  const c = t.clone();
  c.wrapS = c.wrapT = THREE.RepeatWrapping;
  c.repeat.set(repeat[0], repeat[1]);
  c.rotation = rotation;
  c.center.set(0.5, 0.5);
  c.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  c.anisotropy = 8;
  c.needsUpdate = true;
  return c;
}

const setClones = new Map<string, PbrMaps>();

/** Repeat-specific clones of a PBR set, cached and shared across meshes. */
export function usePbrSet(id: PbrSetId, repeat: [number, number] = [1, 1], rotation = 0): PbrMaps {
  const [a, n, r] = useTexture(setUrls(id)) as THREE.Texture[];
  const [rx, ry] = repeat;
  return useMemo(() => {
    const key = `${id}:${rx.toFixed(3)}x${ry.toFixed(3)}@${rotation.toFixed(3)}`;
    const hit = setClones.get(key);
    if (hit) return hit;
    const maps = {
      map: prep(a, true, [rx, ry], rotation),
      normalMap: prep(n, false, [rx, ry], rotation),
      roughnessMap: prep(r, false, [rx, ry], rotation),
    };
    setClones.set(key, maps);
    return maps;
  }, [a, n, r, id, rx, ry, rotation]);
}

const woodClones = new Map<string, THREE.Texture>();

/** OptikaLab oak albedo with its own tiling (grain runs along U). */
export function useWoodTexture(repeat: [number, number], rotation = 0): THREE.Texture {
  const src = useTexture(WOOD_URL) as THREE.Texture;
  const [rx, ry] = repeat;
  return useMemo(() => {
    const key = `${rx.toFixed(3)}x${ry.toFixed(3)}@${rotation.toFixed(3)}`;
    const hit = woodClones.get(key);
    if (hit) return hit;
    const t = prep(src, true, [rx, ry], rotation);
    woodClones.set(key, t);
    return t;
  }, [src, rx, ry, rotation]);
}

/** Start fetching every texture up front so switching modules never pops. */
export function preloadPbrSets() {
  PBR_SET_IDS.forEach((id) => useTexture.preload(setUrls(id)));
  useTexture.preload(WOOD_URL);
}
