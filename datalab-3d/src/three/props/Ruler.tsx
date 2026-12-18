import { useEffect, useMemo } from "react";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { cached } from "../pbr/canvas";
import { getGlass, useMetals } from "../pbr/materials";
import { getRulerSet } from "../pbr/printed";
import { Plate } from "./Plate";

export const RULER_BOTTOM = 0.995;
export const RULER_LEN = 4.62;
export const RULER_ZERO = 1.1;
/** world units per centimetre on the scale */
export const CM = 0.21;

function box(w: number, h: number, d: number, r: number) {
  return cached(
    `rbox:${w}:${h}:${d}:${r}`,
    () => new RoundedBoxGeometry(w, h, d, 3, r),
  );
}

const anodized = () =>
  cached(
    "anodized-red",
    () =>
      new T.MeshPhysicalMaterial({
        color: "#d8321f",
        metalness: 0.75,
        roughness: 0.34,
        clearcoat: 0.4,
        clearcoatRoughness: 0.25,
        envMapIntensity: 1.2,
      }),
  );

const hairline = () =>
  cached(
    "hairline",
    () =>
      new T.MeshStandardMaterial({
        color: "#e63a22",
        emissive: "#c01a08",
        emissiveIntensity: 0.6,
        roughness: 0.4,
      }),
  );

/** Varnished beech edge for the wooden ruler. */
const beech = () =>
  cached(
    "beech-edge",
    () =>
      new T.MeshPhysicalMaterial({
        color: "#d9a766",
        roughness: 0.5,
        clearcoat: 0.6,
        clearcoatRoughness: 0.25,
        envMapIntensity: 0.8,
      }),
  );

/**
 * The 21 cm ruler standing in a steel base, with a sliding red cursor (a clear window with a
 * hairline, a pointer rod towards the plant and a flag that reads the value).
 * The ruler's 0 cm sits at the pot's soil line, 1 cm = 0.21 units.
 */
export function Ruler({
  steel,
  cal,
  x = 1.66,
}: {
  steel: boolean;
  cal: number;
  x?: number;
}) {
  const metals = useMetals();
  const set = getRulerSet(steel);
  const face = useMemo(
    () =>
      new T.MeshPhysicalMaterial({
        map: set.map,
        normalMap: set.normalMap,
        normalScale: new T.Vector2(1, 1),
        roughnessMap: set.ormMap,
        metalnessMap: set.ormMap,
        roughness: 1,
        metalness: 1,
        clearcoat: steel ? 0 : 0.55,
        clearcoatRoughness: 0.25,
        envMapIntensity: 1.2,
      }),
    [set, steel],
  );
  useEffect(() => () => face.dispose(), [face]);
  const edge = steel ? metals.steel : beech();
  const materials = [edge, edge, edge, edge, face, edge];
  const y = RULER_ZERO + cal * CM;
  const red = anodized();
  return (
    <group position={[x, 0, 0]}>
      {/* heavy steel foot, neck and a brass collar the ruler stands in */}
      <mesh geometry={box(1.04, 0.16, 1.11, 0.05)} material={metals.steel} position-y={0.08} castShadow receiveShadow />
      <mesh geometry={box(0.3, 0.9, 0.2, 0.04)} material={metals.steel} position-y={0.58} castShadow receiveShadow />
      <mesh geometry={box(0.72, 0.17, 0.26, 0.04)} material={metals.brass} position-y={0.93} castShadow receiveShadow />
      {[-0.23, 0.23].map((sx) => (
        <mesh key={sx} position={[sx, 0.93, 0.135]} rotation-x={Math.PI / 2} material={metals.chrome} castShadow>
          <cylinderGeometry args={[0.036, 0.036, 0.022, 16]} />
        </mesh>
      ))}
      {/* the ruler plate */}
      <mesh
        geometry={box(0.58, RULER_LEN, 0.116, 0.028)}
        material={materials}
        position-y={RULER_BOTTOM + RULER_LEN / 2}
        castShadow
        receiveShadow
      />
      {/* cursor */}
      <group position-y={y}>
        {[-1, 1].map((s) => (
          <mesh key={s} geometry={box(0.11, 0.27, 0.3, 0.03)} material={red} position-x={s * 0.345} castShadow receiveShadow />
        ))}
        <mesh position={[0, 0, 0.1]} material={getGlass({ tint: "#fff0e8", opacity: 0.2, edge: 0.5 })} renderOrder={3}>
          <boxGeometry args={[0.6, 0.2, 0.024]} />
        </mesh>
        <mesh position={[0, 0, 0.114]} material={hairline()}>
          <boxGeometry args={[0.6, 0.012, 0.004]} />
        </mesh>
        {/* pointer rod to the plant */}
        <mesh position={[-1.3, 0, 0.12]} rotation-z={Math.PI / 2} material={red} castShadow>
          <cylinderGeometry args={[0.017, 0.017, 1.8, 14]} />
        </mesh>
        <mesh position={[-2.2, 0, 0.12]} material={red} castShadow>
          <sphereGeometry args={[0.034, 14, 10]} />
        </mesh>
        {/* flag arm and the value card */}
        <mesh geometry={box(0.42, 0.045, 0.05, 0.015)} material={red} position={[0.58, 0, 0.12]} castShadow />
        <Plate
          at={[1.25, 0, 0.13]}
          w={1.3}
          h={0.44}
          label={`${cal} cm`}
          bg="#ffe3a2"
          ink="#4a2b00"
          hand
          thick={0.055}
        />
      </group>
    </group>
  );
}
