import { useMemo } from "react";
import * as T from "three";
import { cached, makeCanvas, toTexture } from "../pbr/canvas";
import { usePaperFibres } from "../pbr/materials";

/** Strip of washi tape with torn zig-zag ends. */
function tapeGeometry(w: number, h: number) {
  return cached(`geo:tape:${w}x${h}`, () => {
    const teeth = 6,
      amp = Math.min(0.045, w * 0.04),
      s = new T.Shape();
    const x0 = -w / 2,
      x1 = w / 2,
      y0 = -h / 2,
      y1 = h / 2;
    s.moveTo(x0, y0);
    // bottom edge
    s.lineTo(x1, y0);
    // right zig-zag edge, bottom to top
    for (let i = 0; i < teeth; i++) {
      s.lineTo(x1 - amp, y0 + ((i + 0.5) * h) / teeth);
      s.lineTo(x1, y0 + ((i + 1) * h) / teeth);
    }
    s.lineTo(x0, y1);
    // left zig-zag edge, top to bottom
    for (let i = teeth; i > 0; i--) {
      s.lineTo(x0 + amp, y0 + ((i - 0.5) * h) / teeth);
      s.lineTo(x0, y0 + ((i - 1) * h) / teeth);
    }
    return new T.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false });
  });
}

/** Faint stripes and dots printed on the tape. */
function tapeTexture(color: string) {
  return cached(`tex:tape:${color}`, () => {
    const { canvas, ctx } = makeCanvas(256, 64);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 256, 64);
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = "#ffffff";
    for (let x = -64; x < 320; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, 64);
      ctx.lineTo(x + 8, 64);
      ctx.lineTo(x + 72, 0);
      ctx.lineTo(x + 64, 0);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return toTexture(canvas, T.SRGBColorSpace, [1, 1], false);
  });
}

export function Tape({
  at,
  rz = 0,
  color = "#9fd8c4",
  w = 1.3,
  h = 0.42,
}: {
  at: [number, number, number];
  rz?: number;
  color?: string;
  w?: number;
  h?: number;
}) {
  const fibres = usePaperFibres([2, 1]);
  const material = useMemo(
    () =>
      cached(
        `tape:${color}`,
        () =>
          new T.MeshPhysicalMaterial({
            map: tapeTexture(color),
            transparent: true,
            opacity: 0.9,
            roughness: 0.5,
            clearcoat: 0.45,
            clearcoatRoughness: 0.35,
            normalMap: fibres.normalMap,
            normalScale: new T.Vector2(0.25, 0.25),
            envMapIntensity: 0.7,
          }),
      ),
    [color, fibres],
  );
  return (
    <mesh
      geometry={tapeGeometry(w, h)}
      material={material}
      position={at}
      rotation-z={rz}
      castShadow
      receiveShadow
    />
  );
}
