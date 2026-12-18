import { useMemo } from "react";
import * as T from "three";
import { cached } from "../pbr/canvas";
import { getEnamel } from "../pbr/materials";
import { Plate, shade } from "./Plate";

/** Lean-back angle of the plate from vertical (rad). */
export const LEAN = 0.5;

function wedge(width: number, length: number) {
  return cached(`wedge:${width.toFixed(3)}:${length.toFixed(3)}`, () => {
    const s = Math.sin(LEAN) * length;
    const c = Math.cos(LEAN) * length;
    const shape = new T.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(-s, 0);
    shape.lineTo(-s, c);
    shape.closePath();
    const g = new T.ExtrudeGeometry(shape, {
      depth: width,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 1,
    });
    g.translate(0, 0, -width / 2);
    g.rotateY(-Math.PI / 2);
    return g;
  });
}

/**
 * A printed card leaning on a little wedge, readable from the front and from above.
 * `at` is the front-bottom edge of the card on the surface it stands on.
 */
export function Easel({
  at,
  w,
  h,
  label,
  bg,
  ink,
  count,
  hand,
  base,
  thick = 0.05,
}: {
  at: [number, number, number];
  w: number;
  h: number;
  label: string;
  bg?: string;
  ink?: string;
  count?: number;
  hand?: boolean;
  /** colour of the wedge (defaults to a darker shade of the card) */
  base?: string;
  thick?: number;
}) {
  const geo = useMemo(() => wedge(w * 0.94, h), [w, h]);
  const mat = useMemo(
    () => getEnamel(base ?? `#${shade(bg ?? "#ffffff", 0.7).getHexString()}`, { roughness: 0.5, clearcoat: 0.4 }),
    [base, bg],
  );
  const sin = Math.sin(LEAN);
  const cos = Math.cos(LEAN);
  return (
    <group position={at}>
      <mesh geometry={geo} material={mat} castShadow receiveShadow />
      <Plate
        at={[
          0,
          0.5 * h * cos + (thick / 2) * sin,
          -0.5 * h * sin + (thick / 2) * cos,
        ]}
        rx={-LEAN}
        w={w}
        h={h}
        label={label}
        bg={bg}
        ink={ink}
        count={count}
        hand={hand}
        thick={thick}
      />
    </group>
  );
}
