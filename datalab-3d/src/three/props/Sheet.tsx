import { useEffect, useMemo } from "react";
import * as T from "three";
import { usePaperFibres } from "../pbr/materials";
import { plateGeometry } from "./Plate";

export const SHEET = { w: 16, h: 9, thick: 0.03 };
/** z of the printed surface: bars and tokens stand on it. */
export const SHEET_TOP = 0.02;

/**
 * The printed chart paper: a thin sheet with real thickness, the chart canvas as its
 * print, paper fibres in the normal map. The print is also a little emissive so the
 * white stays paper-white under any light while bars still throw shadows on it.
 */
export function Sheet({ canvas }: { canvas: HTMLCanvasElement }) {
  const fibres = usePaperFibres([1, 1]);
  const tex = useMemo(() => {
    const t = new T.CanvasTexture(canvas);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    t.repeat.set(1 / SHEET.w, 1 / SHEET.h);
    t.offset.set(0.5, 0.5);
    return t;
  }, [canvas]);
  useEffect(() => () => tex.dispose(), [tex]);
  const geo = useMemo(() => plateGeometry(SHEET.w, SHEET.h, SHEET.thick, 0.12), []);
  useEffect(() => () => geo.dispose(), [geo]);
  const materials = useMemo(
    () => [
      new T.MeshPhysicalMaterial({
        map: tex,
        color: "#f6f6f6",
        emissive: "#ffffff",
        emissiveMap: tex,
        emissiveIntensity: 0.55,
        normalMap: fibres.normalMap,
        normalScale: new T.Vector2(0.3, 0.3),
        roughness: 1.2,
        roughnessMap: fibres.roughnessMap,
        specularIntensity: 0.2,
        envMapIntensity: 0.4,
      }),
      new T.MeshStandardMaterial({ color: "#e8e3d3", roughness: 0.9 }),
    ],
    [tex, fibres],
  );
  useEffect(() => () => materials.forEach((m) => m.dispose()), [materials]);
  return (
    <mesh
      geometry={geo}
      material={materials}
      position={[0, 4.5, SHEET_TOP - SHEET.thick / 2]}
      castShadow
      receiveShadow
    />
  );
}
