import { useEffect, useMemo } from "react";
import * as T from "three";
import { lathe } from "../geo";
import { cached } from "../pbr/canvas";
import {
  DECAL_RENDER_ORDER,
  GLASS_RENDER_ORDER,
  LIQUID_RENDER_ORDER,
  getGlass,
  getWater,
} from "../pbr/materials";
import { CYL_ARC_W, CYL_UNITS_H, getCylinderScale } from "../pbr/printed";

/** Height of the 0 mL line above the table; 1 mL = 0.07 units. */
export const CYL_ZERO = 0.12;
export const ML = 0.07;
export const CYL_R = 1.26;

function resample(profile: [number, number][], spacing: number) {
  const out: [number, number][] = [profile[0]];
  for (let i = 1; i < profile.length; i++) {
    const [r0, y0] = profile[i - 1];
    const [r1, y1] = profile[i];
    const n = Math.max(1, Math.ceil(Math.hypot(r1 - r0, y1 - y0) / spacing));
    for (let k = 1; k <= n; k++)
      out.push([r0 + ((r1 - r0) * k) / n, y0 + ((y1 - y0) * k) / n]);
  }
  return out;
}

/** Glass tube with a flared foot, a thick pouring lip and a flat inner bottom at the 0 mL line. */
function tubeGeometry() {
  return cached("geo:cyl-glass", () =>
    lathe(
      resample(
        [
          [0, 0],
          [1.5, 0],
          [1.7, 0.04],
          [1.74, 0.1],
          [1.58, 0.2],
          [1.36, 0.44],
          [1.26, 0.62],
          [1.26, 4.86],
          [1.33, 4.9],
          [1.35, 4.95],
          [1.3, 5.0],
          [1.2, 5.0],
          [1.2, CYL_ZERO],
          [0, CYL_ZERO],
        ],
        0.12,
      ),
      72,
    ),
  );
}

/** Water column with a concave meniscus: lowest at the middle (the reading), climbing the glass wall. */
function waterGeometry(ml: number) {
  const top = CYL_ZERO + ml * ML;
  const R = 1.195;
  return lathe(
    [
      [0, CYL_ZERO],
      [R, CYL_ZERO],
      [R, top + 0.075],
      [R - 0.035, top + 0.04],
      [R - 0.12, top + 0.016],
      [R - 0.3, top + 0.005],
      [R - 0.7, top],
      [0, top],
    ],
    72,
  );
}

/** A graduated measuring cylinder with printed scale, filled to `ml`. */
export function Cylinder({ ml }: { ml: number }) {
  const water = useMemo(() => waterGeometry(ml), [ml]);
  useEffect(() => () => water.dispose(), [water]);
  const scaleTex = getCylinderScale();
  const arc = CYL_ARC_W / (CYL_R + 0.012);
  return (
    <group>
      <mesh
        geometry={water}
        material={getWater("#26a3d6", 0.78)}
        renderOrder={LIQUID_RENDER_ORDER}
        receiveShadow
      />
      <mesh
        geometry={tubeGeometry()}
        material={getGlass({ tint: "#e8f6ff", opacity: 0.12, edge: 0.55, side: T.DoubleSide })}
        renderOrder={GLASS_RENDER_ORDER}
        castShadow
      />
      <mesh
        position-y={CYL_UNITS_H / 2}
        renderOrder={DECAL_RENDER_ORDER}
      >
        <cylinderGeometry
          args={[CYL_R + 0.012, CYL_R + 0.012, CYL_UNITS_H, 48, 1, true, -arc / 2, arc]}
        />
        <meshStandardMaterial
          map={scaleTex}
          transparent
          alphaTest={0.02}
          depthWrite={false}
          roughness={0.45}
          metalness={0}
          envMapIntensity={0.6}
        />
      </mesh>
    </group>
  );
}

function beakerGlass() {
  return cached("geo:beaker", () =>
    lathe(
      resample(
        [
          [0, 0],
          [0.3, 0],
          [0.34, 0.035],
          [0.34, 1.16],
          [0.36, 1.2],
          [0.33, 1.23],
          [0.3, 1.22],
          [0.3, 0.06],
          [0, 0.06],
        ],
        0.06,
      ),
      40,
    ),
  );
}

/** A little beaker for the day tiles; `level` is the water depth in units above its floor. */
export function Beaker({ level }: { level: number }) {
  const water = useMemo(
    () =>
      lathe(
        [
          [0, 0.06],
          [0.298, 0.06],
          [0.298, 0.06 + level + 0.03],
          [0.26, 0.06 + level + 0.012],
          [0, 0.06 + level],
        ],
        32,
      ),
    [level],
  );
  useEffect(() => () => water.dispose(), [water]);
  return (
    <group>
      <mesh geometry={water} material={getWater("#26a3d6", 0.8)} renderOrder={LIQUID_RENDER_ORDER} />
      <mesh
        geometry={beakerGlass()}
        material={getGlass({ tint: "#e8f6ff", opacity: 0.14, edge: 0.55, side: T.DoubleSide })}
        renderOrder={GLASS_RENDER_ORDER}
        castShadow
      />
    </group>
  );
}
