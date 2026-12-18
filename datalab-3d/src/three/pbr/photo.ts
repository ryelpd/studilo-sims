import { useMemo } from "react";
import { useTexture } from "@react-three/drei";
import * as T from "three";

/**
 * Photo-based seamless PBR sets shipped in public/ (512² webp, flat folder so the
 * offline service worker can list them): <id>_albedo (sRGB), <id>_normal, <id>_rough.
 */
export const PHOTO_IDS = [
  "bench_wood",
  "terracotta",
  "potting_soil",
  "aluminum",
  "brass",
  "painted_wood",
  "rough_wood",
  "apple_skin",
  "cardboard",
  "construction_paper",
] as const;
export type PhotoId = (typeof PHOTO_IDS)[number];

export interface PhotoMaps {
  map: T.Texture;
  normalMap: T.Texture;
  roughnessMap: T.Texture;
}

const urls = (id: PhotoId) =>
  (["albedo", "normal", "rough"] as const).map((k) => `./${id}_${k}.webp`);

function prep(
  t: T.Texture,
  srgb: boolean,
  repeat: [number, number],
  rotation: number,
) {
  const c = t.clone();
  c.wrapS = c.wrapT = T.RepeatWrapping;
  c.repeat.set(repeat[0], repeat[1]);
  c.rotation = rotation;
  c.center.set(0.5, 0.5);
  c.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  c.anisotropy = 8;
  c.needsUpdate = true;
  return c;
}

const clones = new Map<string, PhotoMaps>();

/** Repeat-specific clones of a photo PBR set, cached and shared across meshes. */
export function usePhoto(
  id: PhotoId,
  repeat: [number, number] = [1, 1],
  rotation = 0,
): PhotoMaps {
  const [a, n, r] = useTexture(urls(id)) as T.Texture[];
  const [rx, ry] = repeat;
  return useMemo(() => {
    const key = `${id}:${rx.toFixed(3)}x${ry.toFixed(3)}@${rotation.toFixed(3)}`;
    const hit = clones.get(key);
    if (hit) return hit;
    const maps = {
      map: prep(a, true, [rx, ry], rotation),
      normalMap: prep(n, false, [rx, ry], rotation),
      roughnessMap: prep(r, false, [rx, ry], rotation),
    };
    clones.set(key, maps);
    return maps;
  }, [a, n, r, id, rx, ry, rotation]);
}

/** Start fetching every texture up front so switching modules never pops. */
export function preloadPhotos() {
  PHOTO_IDS.forEach((id) => useTexture.preload(urls(id)));
}
