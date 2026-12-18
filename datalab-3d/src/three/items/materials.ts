import { useMemo } from "react";
import * as T from "three";
import { cached, repeatClone } from "../pbr/canvas";
import { usePhoto } from "../pbr/photo";
import { getLeafMaterial } from "../props/Plant";
import { getDotNormal, getRockNormal, getSalakMaps } from "./textures";

const std = (o: T.MeshStandardMaterialParameters) =>
  new T.MeshStandardMaterial({ vertexColors: true, ...o });
const phys = (o: T.MeshPhysicalMaterialParameters) =>
  new T.MeshPhysicalMaterial({ vertexColors: true, ...o });
const v2 = (k: number) => new T.Vector2(k, k);

/**
 * One material per geometry group (slot) of `itemModel(type)`, in slot order. Part colours
 * come from the geometry's vertex colours; photo / procedural maps give the surface.
 */
export function useItemMaterials(type: number): T.Material[] {
  const skin = usePhoto("apple_skin", [3, 2]);
  const paper = usePhoto("construction_paper", [1, 1]);
  return useMemo(
    () =>
      cached(`item-mats:${type}`, (): T.Material[] => {
        const peel = repeatClone(getDotNormal("peel"), 7, 5);
        const pebble = repeatClone(getDotNormal("pebble"), 4, 3);
        const stemMat = () => std({ roughness: 0.85, envMapIntensity: 0.5 });
        switch (type) {
          case 0:
            return [
              phys({
                ...skin,
                color: "#ffffff",
                roughness: 1,
                normalScale: v2(0.7),
                clearcoat: 0.55,
                clearcoatRoughness: 0.22,
                sheen: 0.3,
                sheenColor: new T.Color("#ffb0a0"),
                envMapIntensity: 1,
              }),
              stemMat(),
              getLeafMaterial(2),
            ];
          case 1:
            return [
              phys({
                color: "#ff8b1c",
                roughness: 0.58,
                normalMap: peel,
                normalScale: v2(0.8),
                clearcoat: 0.18,
                clearcoatRoughness: 0.4,
                sheen: 0.4,
                sheenColor: new T.Color("#ffc27a"),
                envMapIntensity: 0.9,
              }),
              stemMat(),
            ];
          case 2:
            return [
              phys({
                roughness: 0.4,
                clearcoat: 0.4,
                clearcoatRoughness: 0.3,
                sheen: 0.3,
                sheenColor: new T.Color("#fff0b0"),
                envMapIntensity: 0.9,
              }),
              stemMat(),
              getLeafMaterial(2),
            ];
          case 3:
            return [
              phys({
                roughness: 0.52,
                sheen: 0.5,
                sheenRoughness: 0.5,
                sheenColor: new T.Color("#fff0a0"),
                clearcoat: 0.1,
                envMapIntensity: 0.8,
              }),
              stemMat(),
            ];
          case 4: {
            const salak = getSalakMaps();
            return [
              phys({
                ...salak,
                roughness: 0.55,
                normalScale: v2(0.9),
                clearcoat: 0.18,
                clearcoatRoughness: 0.35,
                envMapIntensity: 0.9,
              }),
              stemMat(),
            ];
          }
          case 5:
            return [
              phys({ roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08 }),
              std({ roughness: 0.78 }),
              std({ roughness: 0.4, metalness: 0.5 }),
              std({ roughness: 0.28, metalness: 1, envMapIntensity: 1.4 }),
              std({ roughness: 0.85 }),
            ];
          case 6:
            return [
              phys({ roughness: 0.74, sheen: 0.5, sheenColor: new T.Color("#ffffff") }),
              phys({ roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.3 }),
            ];
          case 7:
            return [
              phys({
                color: "#7fdde4",
                roughness: 0.18,
                clearcoat: 0.9,
                clearcoatRoughness: 0.08,
                envMapIntensity: 1.2,
              }),
              std({ roughness: 0.5 }),
            ];
          case 8:
            return [
              std({ roughness: 0.92, normalMap: paper.normalMap, normalScale: v2(0.5) }),
              phys({ roughness: 0.62, sheen: 0.7, sheenColor: new T.Color("#7fe0c4"), envMapIntensity: 0.6 }),
              std({ roughness: 0.9 }),
            ];
          case 9:
            return [
              phys({
                roughness: 0.3,
                clearcoat: 0.9,
                clearcoatRoughness: 0.12,
                envMapIntensity: 1.1,
              }),
              std({ roughness: 0.3, metalness: 1, envMapIntensity: 1.4 }),
              std({ roughness: 0.6 }),
            ];
          case 10:
            return [
              phys({
                roughness: 0.4,
                normalMap: repeatClone(getDotNormal("pebble"), 2, 2),
                normalScale: v2(0.25),
                clearcoat: 0.55,
                clearcoatRoughness: 0.25,
              }),
              phys({ roughness: 0.4, clearcoat: 0.55, clearcoatRoughness: 0.25 }),
            ];
          case 11:
            return [
              phys({
                roughness: 0.66,
                normalMap: pebble,
                normalScale: v2(0.85),
                clearcoat: 0.1,
                clearcoatRoughness: 0.5,
              }),
              std({ roughness: 0.85 }),
            ];
          case 12:
            return [
              phys({
                roughness: 0.5,
                normalMap: repeatClone(getDotNormal("pebble"), 3, 2),
                normalScale: v2(0.3),
                clearcoat: 0.4,
                clearcoatRoughness: 0.3,
              }),
              std({ roughness: 0.5 }),
            ];
          case 13:
            return [
              phys({ roughness: 0.62, sheen: 0.6, sheenColor: new T.Color("#ffffff") }),
              phys({ roughness: 0.4, clearcoat: 0.6 }),
              std({ roughness: 0.92 }),
              std({ roughness: 0.5 }),
            ];
          case 14:
            return [
              phys({ roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.15 }),
              phys({ roughness: 0.36, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
            ];
          default:
            return [
              std({
                roughness: 0.96,
                normalMap: getRockNormal(),
                normalScale: v2(1.4),
                envMapIntensity: 0.5,
              }),
            ];
        }
      }),
    [type, skin, paper],
  );
}
