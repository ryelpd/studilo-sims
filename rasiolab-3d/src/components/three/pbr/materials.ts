import * as THREE from 'three';
import { cached } from './canvas';

/** Transparent glass draws after liquids (renderOrder 2) so drinks show through it. */
export const LIQUID_RENDER_ORDER = 2;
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
 * Liquids inside use real transmission, so they render first and stay visible.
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
    m.customProgramCacheKey = () => `rasio-glass-${edge.toFixed(3)}`;
    return m;
  });
}

export interface LiquidOptions {
  color: THREE.ColorRepresentation;
  /** true → physically transmissive (refracts what is behind) */
  transmissive: boolean;
  /** 0 = fully clear (water), 1 = cloudy (syrup drink) */
  turbidity?: number;
  ior?: number;
}

/** Drink / water material. Colour can be animated afterwards via `syncLiquidColor`. */
export function makeLiquidMaterial({ color, transmissive, turbidity = 0.3, ior = 1.34 }: LiquidOptions) {
  const m = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.06,
    metalness: 0,
    ior,
    clearcoat: transmissive ? 0 : 1,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.1,
    specularIntensity: 1,
  });
  if (transmissive) {
    m.transmission = 1 - turbidity;
    m.thickness = 1.2;
    m.attenuationDistance = 0.9;
  }
  syncLiquidColor(m, color);
  return m;
}

const tmp = new THREE.Color();

export function syncLiquidColor(m: THREE.MeshPhysicalMaterial, color: THREE.ColorRepresentation) {
  m.color.set(color);
  if (m.transmission > 0) {
    // the drink tints itself more the deeper you look into it
    tmp.set(color).multiplyScalar(0.9);
    m.attenuationColor.copy(tmp);
  }
}
