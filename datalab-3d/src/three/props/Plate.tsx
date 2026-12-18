import { useEffect, useMemo } from "react";
import * as T from "three";
import { roundedRectShape } from "../geo";
import { usePaperFibres } from "../pbr/materials";
import { createPlateFace } from "../pbr/printed";

/** A thick printed card (rounded, bevelled) lying in the XY plane, text facing +z. */
export function plateGeometry(w: number, h: number, thick = 0.05, radius?: number) {
  const r = radius ?? Math.min(0.09, h * 0.3, w * 0.3);
  const bevel = Math.min(0.012, thick * 0.3);
  const depth = thick - bevel * 2;
  const g = new T.ExtrudeGeometry(roundedRectShape(w, h, r), {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 2,
    curveSegments: 8,
  });
  g.translate(0, 0, -depth / 2);
  return g;
}

export const shade = (hex: string, k: number) =>
  new T.Color(hex).multiplyScalar(k);

export interface PlateProps {
  at: [number, number, number];
  rx?: number;
  ry?: number;
  rz?: number;
  w: number;
  h: number;
  label: string;
  bg?: string;
  ink?: string;
  count?: number;
  hand?: boolean;
  thick?: number;
}

/** Printed label card: real thickness, paper fibres, casts and receives shadows. */
export function Plate({
  at,
  rx = 0,
  ry = 0,
  rz = 0,
  w,
  h,
  label,
  bg = "#fffdf4",
  ink = "#173a40",
  count,
  hand,
  thick = 0.05,
}: PlateProps) {
  const fibres = usePaperFibres([1, 1]);
  const face = useMemo(
    () => createPlateFace({ w, h, bg, ink, hand }),
    [w, h, bg, ink, hand],
  );
  useEffect(() => {
    face.tex.repeat.set(1 / w, 1 / h);
    face.tex.offset.set(0.5, 0.5);
  }, [face, w, h]);
  useEffect(() => {
    face.set(label, count);
  }, [face, label, count]);
  useEffect(() => () => face.tex.dispose(), [face]);
  const geo = useMemo(() => plateGeometry(w, h, thick), [w, h, thick]);
  useEffect(() => () => geo.dispose(), [geo]);
  const materials = useMemo(
    () => [
      // matte print: little specular so the studio lights never wash the ink out
      new T.MeshPhysicalMaterial({
        map: face.tex,
        normalMap: fibres.normalMap,
        normalScale: new T.Vector2(0.35, 0.35),
        roughnessMap: fibres.roughnessMap,
        roughness: 1.2,
        specularIntensity: 0.22,
        envMapIntensity: 0.6,
      }),
      new T.MeshPhysicalMaterial({
        color: shade(bg, 0.84),
        roughness: 0.9,
        specularIntensity: 0.3,
        envMapIntensity: 0.5,
      }),
    ],
    [face, fibres, bg],
  );
  useEffect(() => () => materials.forEach((m) => m.dispose()), [materials]);
  return (
    <group position={at} rotation={[rx, ry, rz]}>
      <mesh geometry={geo} material={materials} castShadow receiveShadow />
    </group>
  );
}
