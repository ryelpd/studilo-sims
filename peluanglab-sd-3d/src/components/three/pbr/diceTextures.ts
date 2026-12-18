import * as THREE from 'three';
import type { ThemeStickerItem } from '../../../types/probability';
import { FONT_STACK, cached, canvasToHeight, heightToNormal, makeCanvas, toTexture } from './canvas';
import { DISPLAY_FONT, canvasTexture, drawGlyph, hashString, paperGrain, roundRect } from './printed';

/**
 * Printed skins for the dice and the coin: ivory pip dice with drilled pips
 * (albedo + normal map), sticker dice in the theme colours, and an embossed
 * brass coin with a "gambar" and an "angka" side.
 */

const TAU = Math.PI * 2;
const S = 256;

function shade(hex: string, k: number) {
  return `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;
}

/** Pip positions on a 3×3 grid as [column, row]. */
const PIPS: Record<number, [number, number][]> = {
  1: [[1, 1]],
  2: [
    [0, 0],
    [2, 2],
  ],
  3: [
    [0, 0],
    [1, 1],
    [2, 2],
  ],
  4: [
    [0, 0],
    [2, 0],
    [0, 2],
    [2, 2],
  ],
  5: [
    [0, 0],
    [2, 0],
    [1, 1],
    [0, 2],
    [2, 2],
  ],
  6: [
    [0, 0],
    [2, 0],
    [0, 1],
    [2, 1],
    [0, 2],
    [2, 2],
  ],
};

/** BoxGeometry draws its faces in the order +x −x +y −y +z −z; opposite faces of a die add up to 7. */
export const FACE_VALUES = [3, 4, 1, 6, 2, 5] as const;
export const FACE_NORMALS: Record<number, [number, number, number]> = {
  3: [1, 0, 0],
  4: [-1, 0, 0],
  1: [0, 1, 0],
  6: [0, -1, 0],
  2: [0, 0, 1],
  5: [0, 0, -1],
};

/* ------------------------------------------------------------ pip dice */

/** One ivory face: moulded-resin albedo with painted pips, plus a normal map with the pips drilled in. */
export function getPipFace(value: number, base: string, pip: string) {
  return cached(`die:pip:${value}:${base}:${pip}`, () => {
    const { canvas, ctx } = makeCanvas(S);
    const g = ctx.createRadialGradient(S / 2, S / 2, S * 0.1, S / 2, S / 2, S * 0.78);
    g.addColorStop(0, base);
    g.addColorStop(1, shade(base, 0.92));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);

    const height = makeCanvas(S);
    height.ctx.fillStyle = '#c8c8c8';
    height.ctx.fillRect(0, 0, S, S);

    const pr = S * 0.098;
    for (const [c, r] of PIPS[value]) {
      const x = S * (0.27 + 0.23 * c);
      const y = S * (0.27 + 0.23 * r);
      ctx.fillStyle = pip;
      ctx.beginPath();
      ctx.arc(x, y, pr, 0, TAU);
      ctx.fill();
      const hg = height.ctx.createRadialGradient(x, y, 0, x, y, pr * 1.2);
      hg.addColorStop(0, '#2a2a2a');
      hg.addColorStop(0.65, '#6e6e6e');
      hg.addColorStop(1, '#c8c8c8');
      height.ctx.fillStyle = hg;
      height.ctx.beginPath();
      height.ctx.arc(x, y, pr * 1.2, 0, TAU);
      height.ctx.fill();
    }
    return {
      map: toTexture(canvas, THREE.SRGBColorSpace, [1, 1], false),
      normal: toTexture(heightToNormal(canvasToHeight(height.canvas), S, S, 5, false), THREE.NoColorSpace, [1, 1], false),
    };
  });
}

/** Six glossy resin materials for a pip die, in BoxGeometry face order. */
export function pipDieMaterials(base: string, pip: string): THREE.Material[] {
  return FACE_VALUES.map((value) =>
    cached(`die:pipmat:${value}:${base}:${pip}`, () => {
      const f = getPipFace(value, base, pip);
      return new THREE.MeshPhysicalMaterial({
        map: f.map,
        normalMap: f.normal,
        normalScale: new THREE.Vector2(1, 1),
        roughness: 0.24,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.2,
      });
    }),
  );
}

/* --------------------------------------------------------- sticker dice */

export interface StickerFaceSpec {
  color: string;
  pattern: ThemeStickerItem['pattern'];
  /** decoded sticker artwork */
  image?: CanvasImageSource | null;
  /** 1–6, printed small in the corner like the net in the HUD */
  number: number;
  /** identifies the artwork for caching */
  key: string;
}

export function getStickerFace(f: StickerFaceSpec): THREE.CanvasTexture {
  return cached(`die:sticker:${f.key}:${f.color}:${f.pattern}:${f.number}:${f.image ? 1 : 0}`, () =>
    canvasTexture(S, S, (ctx) => {
      const g = ctx.createRadialGradient(S / 2, S / 2, S * 0.1, S / 2, S / 2, S * 0.8);
      g.addColorStop(0, shade(f.color, 1.12));
      g.addColorStop(1, shade(f.color, 0.86));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, S, S);
      // sticker badge
      ctx.fillStyle = '#fbf8ef';
      ctx.beginPath();
      ctx.arc(S / 2, S / 2, S * 0.34, 0, TAU);
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(0,0,0,0.14)';
      ctx.stroke();
      if (f.image) {
        const k = S * 0.5;
        ctx.drawImage(f.image, S / 2 - k / 2, S / 2 - k / 2, k, k);
      }
      // pattern mark and face number, so faces stay distinguishable without colour
      drawGlyph(ctx, f.pattern, S * 0.82, S * 0.82, S * 0.085, '#ffffff');
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.font = `700 ${S * 0.15}px ${DISPLAY_FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(String(f.number), S * 0.08, S * 0.04);
    }),
  );
}

/** Glossy resin skin for one sticker face (shared by the die and the net cards, so they always match). */
export function stickerFaceMaterial(spec: StickerFaceSpec): THREE.Material {
  const map = getStickerFace(spec);
  return cached(
    `die:stickermat:${map.uuid}`,
    () =>
      new THREE.MeshPhysicalMaterial({
        map,
        roughness: 0.28,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.07,
        envMapIntensity: 1.2,
      }),
  );
}

/** Six glossy resin materials for a sticker die; `faces[v − 1]` is the face showing value v. */
export function stickerDieMaterials(faces: StickerFaceSpec[]): THREE.Material[] {
  return FACE_VALUES.map((value) => stickerFaceMaterial(faces[value - 1]));
}

/* ------------------------------------------------------------- net mat */

export interface NetMatSpec {
  /** sheet size in world units */
  w: number;
  d: number;
  /** centres of the six card slots relative to the sheet centre, as [x, z] */
  slots: [number, number][];
  /** side of a slot */
  size: number;
}

/** Printed worksheet the die net lies on: heading, hint line and dashed outlines of the six slots. */
export function getNetMatTexture(spec: NetMatSpec): THREE.CanvasTexture {
  const PPU = 200;
  const W = Math.round(spec.w * PPU);
  const H = Math.round(spec.d * PPU);
  const key = `netmat:${JSON.stringify(spec)}`;
  return cached(key, () =>
    canvasTexture(W, H, (ctx) => {
      ctx.fillStyle = '#fbfaf5';
      ctx.fillRect(0, 0, W, H);
      paperGrain(ctx, W, H, hashString(key), 0.05);
      ctx.strokeStyle = '#bdb6a6';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 9]);
      const s = spec.size * PPU;
      for (const [x, z] of spec.slots) {
        roundRect(ctx, (x / spec.w + 0.5) * W - s / 2, (z / spec.d + 0.5) * H - s / 2, s, s, 16);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.fillStyle = '#2b2a28';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 58px ${DISPLAY_FONT}`;
      ctx.fillText('JARING-JARING DADU', W / 2, 74, W - 60);
      ctx.fillStyle = '#6b6761';
      ctx.font = `500 30px ${FONT_STACK}`;
      ctx.fillText('Ketuk kotak untuk ganti stiker', W / 2, 124, W - 60);
      ctx.strokeStyle = 'rgba(0,0,0,0.09)';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, W - 4, H - 4);
    }),
  );
}

/* ----------------------------------------------------------------- coin */

const COIN_PX = 512;

/** Embossed brass face of the coin: a picture ("gambar") or the numerals ("angka"). */
export function getCoinFace(side: 'gambar' | 'angka') {
  return cached(`coin:${side}`, () => {
    const N = COIN_PX;
    const c = N / 2;
    const draw = (ctx: CanvasRenderingContext2D, raised: string, field: string) => {
      ctx.fillStyle = field;
      ctx.fillRect(0, 0, N, N);
      // rim ring
      ctx.strokeStyle = raised;
      ctx.lineWidth = N * 0.045;
      ctx.beginPath();
      ctx.arc(c, c, N * 0.455, 0, TAU);
      ctx.stroke();
      ctx.lineWidth = N * 0.012;
      ctx.beginPath();
      ctx.arc(c, c, N * 0.4, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = raised;
      ctx.strokeStyle = raised;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (side === 'gambar') {
        // sun over two mountains
        ctx.beginPath();
        ctx.arc(c, N * 0.4, N * 0.095, 0, TAU);
        ctx.fill();
        ctx.lineWidth = N * 0.016;
        ctx.lineCap = 'round';
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * TAU;
          ctx.beginPath();
          ctx.moveTo(c + Math.cos(a) * N * 0.125, N * 0.4 + Math.sin(a) * N * 0.125);
          ctx.lineTo(c + Math.cos(a) * N * 0.17, N * 0.4 + Math.sin(a) * N * 0.17);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(c - N * 0.32, N * 0.66);
        ctx.lineTo(c - N * 0.12, N * 0.46);
        ctx.lineTo(c + N * 0.02, N * 0.6);
        ctx.lineTo(c + N * 0.14, N * 0.5);
        ctx.lineTo(c + N * 0.32, N * 0.66);
        ctx.closePath();
        ctx.fill();
        ctx.font = `800 ${N * 0.085}px ${FONT_STACK}`;
        ctx.fillText('GAMBAR', c, N * 0.78);
      } else {
        ctx.font = `800 ${N * 0.3}px ${FONT_STACK}`;
        ctx.fillText('500', c, N * 0.44);
        ctx.font = `800 ${N * 0.085}px ${FONT_STACK}`;
        ctx.fillText('ANGKA', c, N * 0.7);
        ctx.font = `700 ${N * 0.1}px ${FONT_STACK}`;
        ctx.fillText('★', c - N * 0.2, N * 0.8);
        ctx.fillText('★', c + N * 0.2, N * 0.8);
      }
    };

    const colour = makeCanvas(N);
    const grad = colour.ctx.createRadialGradient(c, c, N * 0.05, c, c, N * 0.55);
    grad.addColorStop(0, '#f1cb70');
    grad.addColorStop(1, '#c4902c');
    draw(colour.ctx, '#fbe6a2', '#d5a23b');
    // soft metal gradient over the flat colour
    colour.ctx.globalCompositeOperation = 'multiply';
    colour.ctx.fillStyle = grad;
    colour.ctx.fillRect(0, 0, N, N);

    const relief = makeCanvas(N);
    draw(relief.ctx, '#ffffff', '#555555');
    const soft = makeCanvas(N);
    soft.ctx.filter = 'blur(1.6px)';
    soft.ctx.drawImage(relief.canvas, 0, 0);

    return {
      map: toTexture(colour.canvas, THREE.SRGBColorSpace, [1, 1], false),
      normal: toTexture(heightToNormal(canvasToHeight(soft.canvas), N, N, 2.2, false), THREE.NoColorSpace, [1, 1], false),
    };
  });
}

/* ----------------------------------------------------------------- felt */

/** Green baize for the dice tray: speckled colour plus a fibre normal map (tiles). */
export function getFeltMaps() {
  return cached('felt:maps', () => {
    const N = 256;
    const { canvas, ctx } = makeCanvas(N);
    const img = ctx.createImageData(N, N);
    let seed = 91;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const height = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) {
      const n = rnd();
      height[i] = n;
      const k = 0.86 + n * 0.28;
      img.data[i * 4] = 31 * k;
      img.data[i * 4 + 1] = 112 * k;
      img.data[i * 4 + 2] = 78 * k;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return {
      map: toTexture(canvas, THREE.SRGBColorSpace, [1.5, 1.5]),
      normal: toTexture(heightToNormal(height, N, N, 0.9), THREE.NoColorSpace, [1.5, 1.5]),
    };
  });
}
