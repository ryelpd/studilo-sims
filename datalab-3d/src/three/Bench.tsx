import { useEffect, useMemo } from "react";
import * as T from "three";
import { flatExtrude, roundedRectShape } from "./geo";
import { cached, makeCanvas, toTexture } from "./pbr/canvas";
import { useOak } from "./pbr/materials";

const THICK = 0.32;

/** Soft blurred footprint of a rounded slab (the ambient-occlusion look right under it). */
export function contactTexture() {
  return cached("contact-slab", () => {
    const { canvas, ctx } = makeCanvas(512, 256);
    ctx.filter = "blur(26px)";
    ctx.fillStyle = "rgba(48,30,12,0.95)";
    ctx.beginPath();
    ctx.roundRect(64, 64, 384, 128, 28);
    ctx.fill();
    return toTexture(canvas, T.SRGBColorSpace, [1, 1], false);
  });
}

/** What lets a 3D slab sit on the flat notebook page: a blurred contact footprint right under it. */
export function ShadowGround({
  w,
  d,
  y = -THICK - 0.005,
}: {
  w: number;
  d: number;
  y?: number;
}) {
  const tex = contactTexture();
  return (
    <group position-y={y}>
      <mesh rotation-x={-Math.PI / 2} renderOrder={-1} position-y={0.002}>
        <planeGeometry args={[w * 1.12 + 0.9, d * 1.12 + 0.9]} />
        <meshBasicMaterial
          map={tex}
          transparent
          opacity={0.62}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

/** Oak workbench slab: top at y = 0, rounded plan, bevelled edge, photo grain along x. */
export function Bench({
  w,
  d,
  z = 0,
  r = 0.26,
}: {
  w: number;
  d: number;
  z?: number;
  r?: number;
}) {
  const oak = useOak();
  const geo = useMemo(() => {
    const g = flatExtrude(roundedRectShape(w, d, r), THICK, 0.1);
    g.translate(0, -THICK, 0);
    return g;
  }, [w, d, r]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <group position={[0, 0, z]}>
      <mesh geometry={geo} material={oak} castShadow receiveShadow />
      <ShadowGround w={w} d={d} />
    </group>
  );
}
