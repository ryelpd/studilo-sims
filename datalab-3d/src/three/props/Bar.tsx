import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { palette, type Props } from "../../data";
import type { drawPlot } from "../../plot";
import { reduce } from "../motion";
import { cached, repeatClone } from "../pbr/canvas";
import { getOrangePeelNormal } from "../pbr/materials";
import { SHEET_TOP } from "./Sheet";

export type PlotBar = ReturnType<typeof drawPlot>["bars"][number];

/** Glossy moulded candy-plastic in the bar's palette colour; lit up warmly while highlighted. */
function barMaterial(id: number, glow: boolean) {
  return cached(
    `bar:${id}:${glow}`,
    () =>
      new T.MeshPhysicalMaterial({
        color: palette[id],
        roughness: 0.4,
        metalness: 0,
        clearcoat: 0.85,
        clearcoatRoughness: 0.16,
        normalMap: repeatClone(getOrangePeelNormal(), 2, 3),
        normalScale: new T.Vector2(0.06, 0.06),
        sheen: 0.3,
        sheenColor: new T.Color("#ffffff"),
        sheenRoughness: 0.5,
        emissive: glow ? "#ffb240" : "#000000",
        emissiveIntensity: glow ? 0.34 : 0,
        envMapIntensity: 1,
      }),
  );
}

/** One bar of the chart, growing out of its baseline; hover shows the laser line, a click selects it. */
export function Bar({
  b,
  p,
  hover,
}: {
  b: PlotBar;
  p: Props;
  hover: (id: number) => void;
}) {
  const ref = useRef<T.Group>(null!),
    h = p.horizontal;
  const w = b.w / 120,
    height = b.h / 120,
    depth = 0.46,
    r = Math.min(w / 3, height / 3, 0.07);
  const geo = useMemo(
    () => new RoundedBoxGeometry(Math.max(w, 0.01), Math.max(height, 0.01), depth, 3, Math.max(r, 0.004)),
    [w, height, r],
  );
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame((state, dt) => {
    if (!ref.current) return;
    dt = Math.min(dt, 0.05);
    const k = h ? "x" : "y";
    if (1 - ref.current.scale[k] < 0.0005) {
      ref.current.scale[k] = 1;
      return;
    }
    ref.current.scale[k] = T.MathUtils.damp(
      ref.current.scale[k],
      1,
      reduce ? 999 : 9,
      dt,
    );
    state.invalidate();
  });
  if (b.w === 0 || b.h === 0) return null;
  return (
    <group
      position={[(b.x - 960) / 120, (1080 - b.y - b.h) / 120, SHEET_TOP]}
      onPointerOver={(e) => {
        e.stopPropagation();
        hover(b.id);
      }}
      onPointerOut={() => hover(-1)}
      onClick={(e) => {
        e.stopPropagation();
        if (e.delta < 6) p.select(b.id);
      }}
    >
      <group ref={ref} scale={h ? [0.001, 1, 1] : [1, 0.001, 1]}>
        <mesh
          geometry={geo}
          material={barMaterial(b.id, b.glow)}
          position={[w / 2, height / 2, depth / 2]}
          castShadow
          receiveShadow
        />
      </group>
    </group>
  );
}
