import * as T from "three";
import {
  cached,
  canvasToHeight,
  fbm,
  heightToNormal,
  makeCanvas,
  mulberry32,
  toTexture,
  valueNoise,
} from "../pbr/canvas";

/** Tileable field of round pits (orange peel pores) or raised pebbles (leather ball), as a normal map. */
export function getDotNormal(kind: "peel" | "pebble"): T.Texture {
  return cached(`dots:${kind}`, () => {
    const S = 256;
    const { canvas, ctx } = makeCanvas(S);
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, S, S);
    const rand = mulberry32(kind === "peel" ? 91 : 92);
    const stamp = (x: number, y: number, r: number, light: boolean) => {
      for (const dx of [-S, 0, S])
        for (const dy of [-S, 0, S]) {
          const px = x + dx;
          const py = y + dy;
          if (px < -r || px > S + r || py < -r || py > S + r) continue;
          const g = ctx.createRadialGradient(px, py, 0, px, py, r);
          g.addColorStop(0, light ? "rgba(255,255,255,0.95)" : "rgba(0,0,0,0.9)");
          g.addColorStop(0.7, light ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.3)");
          g.addColorStop(1, "rgba(128,128,128,0)");
          ctx.fillStyle = g;
          ctx.fillRect(px - r, py - r, r * 2, r * 2);
        }
    };
    if (kind === "peel") {
      for (let i = 0; i < 900; i++) stamp(rand() * S, rand() * S, 2.2 + rand() * 2.4, false);
    } else {
      const d = 16;
      for (let j = 0; j < S / d; j++)
        for (let i = 0; i < S / d; i++)
          stamp(i * d + (j % 2) * (d / 2) + d / 2, j * d + d / 2, d * 0.5, true);
    }
    const h = canvasToHeight(canvas);
    return toTexture(heightToNormal(h, S, S, kind === "peel" ? 2.2 : 3.2), T.NoColorSpace);
  });
}

/** Rough, chipped stone (tileable). */
export function getRockNormal(): T.Texture {
  return cached("rock-normal", () => {
    const S = 256;
    const rand = mulberry32(55);
    const big = fbm(S, S, 6, 6, 4, rand);
    const fine = valueNoise(S, S, 64, 64, rand);
    const h = new Float32Array(S * S);
    for (let i = 0; i < h.length; i++) h[i] = big[i] * 0.7 + fine[i] * 0.3;
    return toTexture(heightToNormal(h, S, S, 4), T.NoColorSpace);
  });
}

export interface SalakMaps {
  map: T.Texture;
  normalMap: T.Texture;
}

/** Snake-fruit skin: overlapping scales, pale at the rim and dark in the pocket, with a raised centre. */
export function getSalakMaps(): SalakMaps {
  return cached("salak", () => {
    const S = 512;
    const { canvas, ctx } = makeCanvas(S);
    const { canvas: hc, ctx: hctx } = makeCanvas(S);
    ctx.fillStyle = "#402218";
    ctx.fillRect(0, 0, S, S);
    hctx.fillStyle = "#202020";
    hctx.fillRect(0, 0, S, S);
    for (let i = -1; i <= 24; i++) {
      for (let j = -1; j <= 16; j++) {
        const x = j * 32 + (i % 2) * 16;
        const y = (i * S) / 24;
        const grad = ctx.createLinearGradient(x, y - 12, x, y + 13);
        grad.addColorStop(0, "#fee0ab");
        grad.addColorStop(0.6, "#b88b68");
        grad.addColorStop(1, "#55291b");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(x, y, 16, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        const hg = hctx.createRadialGradient(x, y - 3, 1, x, y, 16);
        hg.addColorStop(0, "#d8d8d8");
        hg.addColorStop(0.7, "#8a8a8a");
        hg.addColorStop(1, "#303030");
        hctx.fillStyle = hg;
        hctx.beginPath();
        hctx.ellipse(x, y, 16, 15, 0, 0, Math.PI * 2);
        hctx.fill();
      }
    }
    return {
      map: toTexture(canvas, T.SRGBColorSpace),
      normalMap: toTexture(heightToNormal(canvasToHeight(hc), S, S, 3), T.NoColorSpace),
    };
  });
}
