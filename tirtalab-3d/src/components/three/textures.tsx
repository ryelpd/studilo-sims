import { useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';

/* ============================================================================
 * Seamless PBR WebP texture sets: public/textures/<id>_albedo.webp (sRGB),
 * _normal.webp, and _rough.webp. Plus single-map earth_map_albedo.webp.
 * ========================================================================== */

export const TEX_IDS = [
  'aluminum',
  'asphalt',
  'bedrock_r',
  'brick_wall',
  'clay',
  'concrete',
  'floor_vinyl',
  'frosted_glass',
  'grass_top',
  'horizon_a',
  'horizon_b',
  'horizon_c',
  'leaf',
  'lichen_rock',
  'painted_wood',
  'root_bark',
  'rough_wood',
  'sand',
  'sea_water',
  'terracotta',
  'trafo_roof_tile',
  'wall_plaster',
] as const;

export type TexId = (typeof TEX_IDS)[number];

export interface PbrMaps {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

const urls = (id: TexId) => [
  `${import.meta.env.BASE_URL}textures/${id}_albedo.webp`,
  `${import.meta.env.BASE_URL}textures/${id}_normal.webp`,
  `${import.meta.env.BASE_URL}textures/${id}_rough.webp`,
];

export const EARTH_MAP_URL = `${import.meta.env.BASE_URL}textures/earth_map_albedo.webp`;

const clones = new Map<string, PbrMaps>();

export function usePbrMaps(id: TexId, repeat: [number, number] = [1, 1]): PbrMaps {
  const [a, n, r] = useTexture(urls(id)) as THREE.Texture[];
  return useMemo(() => {
    const key = `${id}:${repeat[0].toFixed(2)}x${repeat[1].toFixed(2)}`;
    const hit = clones.get(key);
    if (hit) return hit;
    const prep = (t: THREE.Texture, srgb: boolean) => {
      const c = t.clone();
      c.wrapS = c.wrapT = THREE.RepeatWrapping;
      c.repeat.set(repeat[0], repeat[1]);
      c.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      c.anisotropy = 8;
      c.needsUpdate = true;
      return c;
    };
    const maps = { map: prep(a, true), normalMap: prep(n, false), roughnessMap: prep(r, false) };
    clones.set(key, maps);
    return maps;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a, n, r, id, repeat[0], repeat[1]]);
}

export function preloadPbrTextures() {
  TEX_IDS.forEach((id) => useTexture.preload(urls(id)));
  useTexture.preload(EARTH_MAP_URL);
}

export const TILE = 1.6;

export interface PbrMaterialProps {
  tex: TexId;
  repeat?: [number, number];
  color?: THREE.ColorRepresentation;
  roughness?: number;
  metalness?: number;
  normalScale?: number;
  envMapIntensity?: number;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  depthWrite?: boolean;
  vertexColors?: boolean;
  flatShading?: boolean;
}

export function PbrMaterial({
  tex,
  repeat = [1, 1],
  color = '#ffffff',
  roughness = 1,
  metalness = 0,
  normalScale = 1,
  envMapIntensity = 0.75,
  emissive = '#000000',
  emissiveIntensity = 0,
  transparent = false,
  opacity = 1,
  side,
  depthWrite = true,
  vertexColors = false,
  flatShading = false,
}: PbrMaterialProps) {
  const maps = usePbrMaps(tex, repeat);
  const ns = useMemo(() => new THREE.Vector2(normalScale, normalScale), [normalScale]);
  return (
    <meshStandardMaterial
      {...maps}
      normalScale={ns}
      color={color}
      roughness={roughness}
      metalness={metalness}
      envMapIntensity={envMapIntensity}
      emissive={emissive}
      emissiveIntensity={emissiveIntensity}
      transparent={transparent}
      opacity={opacity}
      side={side}
      depthWrite={depthWrite}
      vertexColors={vertexColors}
      flatShading={flatShading}
    />
  );
}
