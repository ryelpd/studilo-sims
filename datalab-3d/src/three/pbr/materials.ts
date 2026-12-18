import { useMemo } from "react";
import * as T from "three";
import {
  cached,
  fbm,
  heightToNormal,
  mulberry32,
  repeatClone,
  toTexture,
} from "./canvas";
import { usePhoto } from "./photo";

/** Liquids draw first, glass over them, printed decals on top of the glass. */
export const LIQUID_RENDER_ORDER = 2;
export const GLASS_RENDER_ORDER = 3;
export const DECAL_RENDER_ORDER = 4;

/** Fine "orange peel" ripple of moulded plastic (tileable normal map). */
export function getOrangePeelNormal(): T.Texture {
  return cached("tex:orange-peel", () => {
    const S = 256;
    const h = fbm(S, S, 28, 28, 3, mulberry32(417));
    return toTexture(heightToNormal(h, S, S, 2.6), T.NoColorSpace, [1, 1]);
  });
}

export interface EnamelOptions {
  roughness?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  /** tiles of the ripple across the UV range */
  peel?: [number, number];
  peelStrength?: number;
  envMapIntensity?: number;
  side?: T.Side;
}

/** Glossy injection-moulded toy plastic / lacquer in a flat colour. */
export function getEnamel(color: T.ColorRepresentation, o: EnamelOptions = {}) {
  const key = `enamel:${new T.Color(color).getHexString()}:${JSON.stringify(o)}`;
  return cached(key, () => {
    const peel = o.peel ?? [3, 3];
    return new T.MeshPhysicalMaterial({
      color,
      roughness: o.roughness ?? 0.3,
      metalness: 0,
      clearcoat: o.clearcoat ?? 1,
      clearcoatRoughness: o.clearcoatRoughness ?? 0.08,
      normalMap: repeatClone(getOrangePeelNormal(), peel[0], peel[1]),
      normalScale: new T.Vector2(
        o.peelStrength ?? 0.05,
        o.peelStrength ?? 0.05,
      ),
      envMapIntensity: o.envMapIntensity ?? 1.1,
      side: o.side ?? T.FrontSide,
    });
  });
}

export interface GlassOptions {
  tint?: string;
  /** face-on opacity */
  opacity?: number;
  /** extra opacity at grazing angles (Fresnel rim) */
  edge?: number;
  side?: T.Side;
}

/**
 * Clear moulded plastic / glass as a transparent physical material with a Fresnel
 * alpha rim: nearly invisible face-on, bright reflective outline at the edges.
 */
export function getGlass({
  tint = "#eef7ff",
  opacity = 0.1,
  edge = 0.5,
  side = T.FrontSide,
}: GlassOptions = {}) {
  return cached(`glass:${tint}:${opacity}:${edge}:${side}`, () => {
    const m = new T.MeshPhysicalMaterial({
      color: tint,
      roughness: 0.03,
      metalness: 0,
      transparent: true,
      opacity,
      depthWrite: false,
      side,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.7,
      ior: 1.5,
      specularIntensity: 1,
    });
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `#include <opaque_fragment>
        float glassFr = clamp(1.0 - abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0);
        float glassEdge = pow(glassFr, 2.6);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.62, 0.74, 0.78), glassEdge * 0.55);
        gl_FragColor.a = clamp(gl_FragColor.a + glassEdge * ${edge.toFixed(3)}, 0.0, 0.9);`,
      );
    };
    m.customProgramCacheKey = () => `data-glass-${edge.toFixed(3)}`;
    return m;
  });
}

/** Tinted water: glossy, slightly see-through, with a clear coat for the wet shine. */
export function getWater(color = "#2aa8d8", opacity = 0.74) {
  return cached(`water:${color}:${opacity}`, () => {
    return new T.MeshPhysicalMaterial({
      color,
      roughness: 0.04,
      metalness: 0,
      transparent: true,
      opacity,
      depthWrite: false,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      ior: 1.33,
      envMapIntensity: 1.5,
      specularIntensity: 1,
    });
  });
}

export interface Metals {
  brass: T.MeshStandardMaterial;
  steel: T.MeshStandardMaterial;
  chrome: T.MeshStandardMaterial;
  rubber: T.MeshStandardMaterial;
  black: T.MeshPhysicalMaterial;
}

/** Brushed brass and aluminium from the photo sets, plus chrome, rubber and black plastic. */
export function useMetals(): Metals {
  const brassMaps = usePhoto("brass", [2, 2]);
  const steelMaps = usePhoto("aluminum", [2, 2]);
  return useMemo(
    () =>
      cached("metals", () => ({
        brass: new T.MeshStandardMaterial({
          ...brassMaps,
          color: "#ffe3a1",
          metalness: 1,
          roughness: 1,
          normalScale: new T.Vector2(0.6, 0.6),
          envMapIntensity: 1.5,
        }),
        steel: new T.MeshStandardMaterial({
          ...steelMaps,
          color: "#e6eaee",
          metalness: 1,
          roughness: 1,
          normalScale: new T.Vector2(0.5, 0.5),
          envMapIntensity: 1.3,
        }),
        chrome: new T.MeshStandardMaterial({
          color: "#eef1f4",
          metalness: 1,
          roughness: 0.1,
          envMapIntensity: 1.6,
        }),
        rubber: new T.MeshStandardMaterial({
          color: "#1d1c1b",
          roughness: 0.92,
          metalness: 0,
          envMapIntensity: 0.35,
        }),
        black: new T.MeshPhysicalMaterial({
          color: "#17171a",
          roughness: 0.45,
          metalness: 0,
          clearcoat: 0.6,
          clearcoatRoughness: 0.25,
        }),
      })),
    [brassMaps, steelMaps],
  );
}

/** Satin-painted wood (photo grain and brush marks from the painted_wood set) in any colour. */
export function usePaintedWood(
  color: T.ColorRepresentation,
  repeat: [number, number] = [1, 1],
  rotation = 0,
) {
  const maps = usePhoto("painted_wood", repeat, rotation);
  const hex = new T.Color(color).getHexString();
  return useMemo(
    () =>
      cached(
        `painted:${hex}:${repeat[0]}x${repeat[1]}@${rotation}`,
        () =>
          new T.MeshPhysicalMaterial({
            ...maps,
            color,
            roughness: 1,
            metalness: 0,
            clearcoat: 0.55,
            clearcoatRoughness: 0.28,
            normalScale: new T.Vector2(0.8, 0.8),
            envMapIntensity: 0.85,
          }),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [maps, hex, repeat[0], repeat[1], rotation],
  );
}

/**
 * Oiled oak: the DataLab bench's photo grain, with a soft satin finish. The UVs of
 * the bench slab are in world units, so `tile` is how many world units one
 * texture image spans (grain runs along x). `tint` multiplies the albedo.
 */
export function useOak(tile: [number, number] = [5.6, 3.1], tint = "#cdb899") {
  const maps = usePhoto("bench_wood", [1 / tile[0], 1 / tile[1]]);
  return useMemo(
    () =>
      cached(
        `oak:${tile[0]}x${tile[1]}:${tint}`,
        () =>
          new T.MeshPhysicalMaterial({
            ...maps,
            color: tint,
            roughness: 1.1,
            metalness: 0,
            normalScale: new T.Vector2(0.8, 0.8),
            clearcoat: 0.1,
            clearcoatRoughness: 0.6,
            specularIntensity: 0.6,
            envMapIntensity: 0.6,
          }),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [maps, tile[0], tile[1], tint],
  );
}

/** Unglazed terracotta (photo clay, pores and throwing marks), tinted per pot. */
export function useTerracotta(tint: string, repeat: [number, number] = [4, 1]) {
  const maps = usePhoto("terracotta", repeat);
  return useMemo(
    () =>
      cached(
        `terracotta:${tint}:${repeat[0]}x${repeat[1]}`,
        () =>
          new T.MeshPhysicalMaterial({
            ...maps,
            color: tint,
            roughness: 1,
            metalness: 0,
            normalScale: new T.Vector2(1.1, 1.1),
            sheen: 0.25,
            sheenRoughness: 0.8,
            sheenColor: new T.Color("#ffd9bd"),
            envMapIntensity: 0.55,
          }),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [maps, tint, repeat[0], repeat[1]],
  );
}

/** Damp potting soil (photo crumbs, bark bits and perlite specks). */
export function useSoil(repeat: [number, number] = [2, 2]) {
  const maps = usePhoto("potting_soil", repeat);
  return useMemo(
    () =>
      cached(
        `soil:${repeat[0]}x${repeat[1]}`,
        () =>
          new T.MeshStandardMaterial({
            ...maps,
            color: "#e3d3c4",
            roughness: 1,
            metalness: 0,
            normalScale: new T.Vector2(1.5, 1.5),
            envMapIntensity: 0.25,
          }),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [maps, repeat[0], repeat[1]],
  );
}

/** Cardboard backing of the chart board. */
export function useCardboard(repeat: [number, number] = [3, 2]) {
  const maps = usePhoto("cardboard", repeat);
  return useMemo(
    () =>
      cached(
        `cardboard:${repeat[0]}x${repeat[1]}`,
        () =>
          new T.MeshStandardMaterial({
            ...maps,
            color: "#e9d8b8",
            roughness: 1,
            metalness: 0,
            normalScale: new T.Vector2(0.9, 0.9),
            envMapIntensity: 0.3,
          }),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [maps, repeat[0], repeat[1]],
  );
}

/** Paper fibres (normal + roughness) shared by every printed sheet and label. */
export function usePaperFibres(repeat: [number, number] = [1, 1]) {
  const maps = usePhoto("construction_paper", repeat);
  return maps;
}
