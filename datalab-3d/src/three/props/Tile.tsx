import type { ReactNode } from "react";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { cached } from "../pbr/canvas";
import { usePaintedWood } from "../pbr/materials";
import { Easel } from "./Easel";

export const TILE = { w: 0.96, h: 0.28, d: 1.05 };

function tileGeometry() {
  return cached(
    "geo:tile",
    () => new RoundedBoxGeometry(TILE.w, TILE.h, TILE.d, 3, 0.06),
  );
}

/** A painted wooden block with a numbered card leaning on its front edge; children stand on top. */
export function Tile({
  at,
  color,
  label,
  cardBg,
  onClick,
  children,
}: {
  at: [number, number, number];
  color: string;
  label: string;
  cardBg: string;
  onClick?: () => void;
  children?: ReactNode;
}) {
  const paint = usePaintedWood(color, [1, 1]);
  return (
    <group
      position={at}
      onClick={(e) => {
        e.stopPropagation();
        if (e.delta < 7) onClick?.();
      }}
    >
      <mesh
        geometry={tileGeometry()}
        material={paint as T.Material}
        position-y={TILE.h / 2}
        castShadow
        receiveShadow
      />
      <Easel
        at={[0, TILE.h, TILE.d / 2 - 0.08]}
        w={0.9}
        h={0.39}
        label={label}
        bg={cardBg}
        ink="#173a40"
        base={color}
      />
      <group position={[0, TILE.h, -0.11]}>{children}</group>
    </group>
  );
}
