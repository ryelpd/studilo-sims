import { useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';

/* ============================================================================
 * Nano Banana 3 generated PBR texture sets (scripts/generate_textures.py):
 * public/textures/<id>_albedo.webp (sRGB), _normal.webp, _rough.webp — all
 * seamless. `useSoilMaps(id, repeat)` returns repeat-adjusted clones.
 * ========================================================================== */

export const TEX_IDS = [
  'litter_top',
  'grass_top',
  'horizon_o',
  'horizon_a',
  'horizon_b',
  'horizon_c',
  'bedrock_r',
  'andosol',
  'alluvial',
  'terra_rossa',
  'limestone',
  'peat',
  'sand',
  'silt',
  'clay',
  'compost',
  'mulch',
  'hardpan',
  'lichen_rock',
  'bench_wood',
  'earthworm',
  'root_bark',
  'leaf',
  'dolomite',
] as const;
export type TexId = (typeof TEX_IDS)[number];

export interface SoilMaps {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

const urls = (id: TexId) => [`${import.meta.env.BASE_URL}textures/${id}_albedo.webp`, `${import.meta.env.BASE_URL}textures/${id}_normal.webp`, `${import.meta.env.BASE_URL}textures/${id}_rough.webp`];

const clones = new Map<string, SoilMaps>();

/** Repeat-specific texture clones are cached and shared across meshes. */
export function useSoilMaps(id: TexId, repeat: [number, number] = [1, 1]): SoilMaps {
  const [a, n, r] = useTexture(urls(id)) as THREE.Texture[];
  return useMemo(() => {
    const key = `${id}:${repeat[0].toFixed(3)}x${repeat[1].toFixed(3)}`;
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

/** Preload every set (call once at app start so scene switches are instant). */
export function preloadSoilTextures() {
  TEX_IDS.forEach((id) => useTexture.preload(urls(id)));
}

/** World-space texel density: one texture tile covers this many world units. */
export const TILE = 1.6;

export interface SoilMaterialProps {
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
  attach?: string;
}

/** meshStandardMaterial wired to a generated texture set. */
export function SoilMaterial({ tex, repeat = [1, 1], color = '#ffffff', roughness = 1, metalness = 0, normalScale = 1, envMapIntensity = 0.7, emissive = '#000000', emissiveIntensity = 0, transparent, opacity = 1, side, attach }: SoilMaterialProps) {
  const maps = useSoilMaps(tex, repeat);
  const ns = useMemo(() => new THREE.Vector2(normalScale, normalScale), [normalScale]);
  return (
    <meshStandardMaterial
      attach={attach}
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
    />
  );
}
