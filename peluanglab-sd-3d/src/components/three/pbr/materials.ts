import { useMemo } from 'react';
import * as THREE from 'three';
import { cached, fbm, heightToNormal, mulberry32, repeatClone, toTexture } from './canvas';
import { usePbrSet } from './pbrSets';

/** Transparent glass draws after everything opaque so the toys inside show through it. */
export const GLASS_RENDER_ORDER = 3;
export const DECAL_RENDER_ORDER = 4;

export interface GlassOptions {
  tint?: string;
  /** face-on opacity */
  opacity?: number;
  /** extra opacity at grazing angles (Fresnel rim) */
  edge?: number;
  side?: THREE.Side;
}

/**
 * Clear soda-lime glass as a transparent physical material with a Fresnel
 * alpha rim: nearly invisible face-on, bright reflective outline at the edges.
 */
export function getGlassMaterial({ tint = '#eef7ff', opacity = 0.1, edge = 0.5, side = THREE.FrontSide }: GlassOptions = {}) {
  return cached(`glass:${tint}:${opacity}:${edge}:${side}`, () => {
    const m = new THREE.MeshPhysicalMaterial({
      color: tint,
      roughness: 0.03,
      metalness: 0,
      transparent: true,
      opacity,
      depthWrite: false,
      side,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.6,
      ior: 1.5,
      specularIntensity: 1,
    });
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
        float glassFr = clamp(1.0 - abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0);
        float glassEdge = pow(glassFr, 2.6);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.62, 0.74, 0.78), glassEdge * 0.55);
        gl_FragColor.a = clamp(gl_FragColor.a + glassEdge * ${edge.toFixed(3)}, 0.0, 0.9);`,
      );
    };
    m.customProgramCacheKey = () => `peluang-glass-${edge.toFixed(3)}`;
    return m;
  });
}

/** Fine "orange peel" ripple of sprayed enamel / moulded plastic (tileable normal map). */
export function getOrangePeelNormal(): THREE.Texture {
  return cached('tex:orange-peel', () => {
    const S = 256;
    const rand = mulberry32(417);
    const h = fbm(S, S, 16, 16, 4, rand);
    return toTexture(heightToNormal(h, S, S, 5), THREE.NoColorSpace, [1, 1]);
  });
}

export interface EnamelOptions {
  roughness?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  /** tiles of the orange-peel ripple across the UV range */
  peel?: [number, number];
  peelStrength?: number;
  envMapIntensity?: number;
  side?: THREE.Side;
}

/** Glossy lacquered enamel / injection-moulded plastic in a flat colour. */
export function getEnamelMaterial(color: THREE.ColorRepresentation, o: EnamelOptions = {}) {
  const key = `enamel:${new THREE.Color(color).getHexString()}:${JSON.stringify(o)}`;
  return cached(key, () => {
    const peel = o.peel ?? [6, 3];
    return new THREE.MeshPhysicalMaterial({
      color,
      roughness: o.roughness ?? 0.4,
      metalness: 0,
      clearcoat: o.clearcoat ?? 1,
      clearcoatRoughness: o.clearcoatRoughness ?? 0.07,
      normalMap: repeatClone(getOrangePeelNormal(), peel[0], peel[1]),
      normalScale: new THREE.Vector2(o.peelStrength ?? 0.12, o.peelStrength ?? 0.12),
      envMapIntensity: o.envMapIntensity ?? 1.1,
      side: o.side ?? THREE.FrontSide,
    });
  });
}

export interface Metals {
  brass: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  black: THREE.MeshStandardMaterial;
}

/** Brushed brass and aluminium from the photo sets, plus chrome, rubber and black plastic. */
export function useMetals(): Metals {
  const brassMaps = usePbrSet('brass', [2, 2]);
  const steelMaps = usePbrSet('aluminum', [2, 2]);
  return useMemo(
    () =>
      cached('metals', () => ({
        brass: new THREE.MeshStandardMaterial({
          ...brassMaps,
          color: '#ffe3a1',
          metalness: 1,
          roughness: 1,
          normalScale: new THREE.Vector2(0.6, 0.6),
          envMapIntensity: 1.5,
        }),
        steel: new THREE.MeshStandardMaterial({
          ...steelMaps,
          color: '#e6eaee',
          metalness: 1,
          roughness: 1,
          normalScale: new THREE.Vector2(0.5, 0.5),
          envMapIntensity: 1.3,
        }),
        chrome: new THREE.MeshStandardMaterial({ color: '#eef1f4', metalness: 1, roughness: 0.1, envMapIntensity: 1.6 }),
        rubber: new THREE.MeshStandardMaterial({ color: '#1d1c1b', roughness: 0.92, metalness: 0, envMapIntensity: 0.35 }),
        black: new THREE.MeshPhysicalMaterial({ color: '#17171a', roughness: 0.45, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.25 }),
      })),
    [brassMaps, steelMaps],
  );
}

/** Satin-painted wood (photo grain and brush marks from the painted_wood set) in any colour. */
export function usePaintedWood(color: THREE.ColorRepresentation, repeat: [number, number] = [1, 1], rotation = 0) {
  const maps = usePbrSet('painted_wood', repeat, rotation);
  const hex = new THREE.Color(color).getHexString();
  return useMemo(
    () =>
      cached(`painted:${hex}:${repeat[0]}x${repeat[1]}@${rotation}`, () =>
        new THREE.MeshPhysicalMaterial({
          ...maps,
          color,
          roughness: 1,
          metalness: 0,
          clearcoat: 0.45,
          clearcoatRoughness: 0.3,
          normalScale: new THREE.Vector2(0.8, 0.8),
          envMapIntensity: 0.8,
        }),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [maps, hex, repeat[0], repeat[1], rotation],
  );
}
