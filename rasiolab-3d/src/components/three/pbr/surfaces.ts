import * as THREE from 'three';
import {
  FONT_STACK,
  cached,
  canvasToHeight,
  fbm,
  greyToCanvas,
  hash01,
  heightToNormal,
  makeCanvas,
  mulberry32,
  rgbToCanvas,
  smoothstep,
  toTexture,
  valueNoise,
} from './canvas';

/**
 * Procedural PBR surface maps (albedo + normal + roughness) for the props.
 * Sphere maps are equirectangular in three.js SphereGeometry UV space
 * (canvas top = north pole, u = azimuth), so seams wrap without tearing.
 */

export interface SurfaceMaps {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

function finish(rgb: Float32Array, height: Float32Array, rough: Float32Array, w: number, h: number, strength: number, wrapY = true): SurfaceMaps {
  return {
    map: toTexture(rgbToCanvas(rgb, w, h), THREE.SRGBColorSpace),
    normalMap: toTexture(heightToNormal(height, w, h, strength, wrapY), THREE.NoColorSpace),
    roughnessMap: toTexture(greyToCanvas(rough, w, h), THREE.NoColorSpace),
  };
}

/** Direction on the unit sphere for an equirect texel, matching SphereGeometry. */
function sphereDir(u: number, v: number, out: [number, number, number]) {
  const phi = u * Math.PI * 2;
  const theta = v * Math.PI;
  const st = Math.sin(theta);
  out[0] = -Math.cos(phi) * st;
  out[1] = Math.cos(theta);
  out[2] = Math.sin(phi) * st;
}

/** Pebbled orange rubber with recessed black channels (two great circles + two "C" curves). */
export function getBasketballMaps(): SurfaceMaps {
  return cached('basketball', () => {
    const W = 1024;
    const H = 512;
    const rand = mulberry32(911);
    const pebble = valueNoise(W, H, 256, 128, rand);
    const tone = fbm(W, H, 8, 4, 3, rand);
    const height = new Float32Array(W * H);
    const rgb = new Float32Array(W * H * 3);
    const rough = new Float32Array(W * H);
    const cosA = Math.cos(THREE.MathUtils.degToRad(54));
    const sinA = Math.sin(THREE.MathUtils.degToRad(54));
    const half = 0.017;
    const d3: [number, number, number] = [0, 0, 0];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        sphereDir((x + 0.5) / W, (y + 0.5) / H, d3);
        const dy = d3[1];
        const dz = d3[2];
        const d = Math.min(Math.abs(dz), Math.abs(dy), Math.abs(Math.abs(dz) - cosA) / sinA);
        const i = y * W + x;
        const seam = 1 - smoothstep(half * 0.55, half, d);
        const shoulder = 1 - smoothstep(half, half * 2.6, d);
        const peb = smoothstep(0.45, 0.8, pebble[i]) * (1 - shoulder);
        height[i] = 0.55 + peb * 0.32 - shoulder * 0.22 - seam * 0.3;
        const t = 0.9 + tone[i] * 0.18 + peb * 0.05 - shoulder * 0.06;
        const r = 198 * t;
        const g = 88 * t;
        const b = 36 * t;
        rgb[i * 3] = r + (30 - r) * seam;
        rgb[i * 3 + 1] = g + (27 - g) * seam;
        rgb[i * 3 + 2] = b + (26 - b) * seam;
        rough[i] = 0.8 - peb * 0.08 - seam * 0.14;
      }
    }
    return finish(rgb, height, rough, W, H, 1.5, false);
  });
}

/** 18-panel volleyball: three strips per cube face, puffy panels, thin stitched seams. */
export function getVolleyballMaps(): SurfaceMaps {
  return cached('volleyball', () => {
    const W = 1024;
    const H = 512;
    const rand = mulberry32(707);
    const grain = valueNoise(W, H, 220, 110, rand);
    const height = new Float32Array(W * H);
    const rgb = new Float32Array(W * H * 3);
    const rough = new Float32Array(W * H);
    const BLUE = [26, 72, 162];
    const YELLOW = [244, 194, 48];
    const WHITE = [242, 239, 230];
    const palette = [
      [BLUE, YELLOW, BLUE],
      [WHITE, BLUE, WHITE],
      [YELLOW, WHITE, YELLOW],
    ];
    const half = 0.011;
    const d3: [number, number, number] = [0, 0, 0];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        sphereDir((x + 0.5) / W, (y + 0.5) / H, d3);
        const ax = Math.abs(d3[0]);
        const ay = Math.abs(d3[1]);
        const az = Math.abs(d3[2]);
        let face: number;
        let m: number;
        let second: number;
        let s: number;
        if (ax >= ay && ax >= az) {
          face = 0;
          m = ax;
          second = Math.max(ay, az);
          s = d3[1] / ax;
        } else if (ay >= az) {
          face = 1;
          m = ay;
          second = Math.max(ax, az);
          s = d3[2] / ay;
        } else {
          face = 2;
          m = az;
          second = Math.max(ax, ay);
          s = d3[0] / az;
        }
        const strip = s < -1 / 3 ? 0 : s > 1 / 3 ? 2 : 1;
        const dStrip = Math.min(Math.abs(s + 1 / 3), Math.abs(s - 1 / 3)) * m * 0.9;
        const dFace = (m - second) * 0.7071;
        const d = Math.min(dStrip, dFace);
        const i = y * W + x;
        const seam = 1 - smoothstep(half * 0.45, half, d);
        const pillow = smoothstep(0, 0.17, d);
        height[i] = 0.25 + Math.sqrt(pillow) * 0.6 + grain[i] * 0.03 - seam * 0.12;
        const c = palette[face][strip];
        const shade = 0.93 + grain[i] * 0.06 - (1 - pillow) * 0.07;
        rgb[i * 3] = c[0] * shade + (58 - c[0] * shade) * seam;
        rgb[i * 3 + 1] = c[1] * shade + (62 - c[1] * shade) * seam;
        rgb[i * 3 + 2] = c[2] * shade + (72 - c[2] * shade) * seam;
        rough[i] = 0.5 + grain[i] * 0.08 + seam * 0.2;
      }
    }
    return finish(rgb, height, rough, W, H, 1.3, false);
  });
}

/**
 * Woven strands, tileable. 'rattan' = chunky plain weave (baskets),
 * 'bamboo' = fine 2/2 twill of thin bamboo strips (tampah).
 */
export function getWeaveMaps(kind: 'rattan' | 'bamboo'): SurfaceMaps {
  return cached(`weave:${kind}`, () => {
    const S = 512;
    const rattan = kind === 'rattan';
    const strands = rattan ? 8 : 16;
    const cell = S / strands;
    const rand = mulberry32(rattan ? 321 : 654);
    const fibreH = valueNoise(S, S, 128, 4, rand);
    const fibreV = valueNoise(S, S, 4, 128, rand);
    const tone = fbm(S, S, 4, 4, 3, rand);
    const base = rattan ? [204, 160, 102] : [221, 190, 128];
    const gap = rattan ? [66, 44, 26] : [96, 70, 40];
    const height = new Float32Array(S * S);
    const rgb = new Float32Array(S * S * 3);
    const rough = new Float32Array(S * S);
    for (let y = 0; y < S; y++) {
      const j = Math.floor(y / cell);
      const fy = (y % cell) / cell;
      for (let x = 0; x < S; x++) {
        const i = Math.floor(x / cell);
        const fx = (x % cell) / cell;
        const horizontalOnTop = rattan ? (i + j) % 2 === 0 : (i + j) % 4 < 2;
        const across = horizontalOnTop ? fy : fx;
        const along = horizontalOnTop ? fx : fy;
        const strand = horizontalOnTop ? j : i;
        const edge = smoothstep(0, 0.13, across) * smoothstep(1, 0.87, across);
        const profile = Math.sin(Math.PI * across);
        const lift = 0.78 + 0.22 * Math.sin(Math.PI * along);
        const idx = y * S + x;
        const fibre = horizontalOnTop ? fibreV[idx] : fibreH[idx];
        height[idx] = edge * (0.35 + 0.55 * profile * lift) + fibre * 0.04;
        const tint = (0.84 + hash01(strand, horizontalOnTop ? 11 : 23) * 0.22) * (0.92 + tone[idx] * 0.14);
        const shade = (0.74 + 0.26 * profile * lift) * (0.9 + fibre * 0.16);
        for (let c = 0; c < 3; c++) {
          const col = base[c] * tint * shade;
          rgb[idx * 3 + c] = gap[c] + (col - gap[c]) * edge;
        }
        rough[idx] = (rattan ? 0.66 : 0.5) - profile * 0.12 + (1 - edge) * 0.25;
      }
    }
    return finish(rgb, height, rough, S, S, rattan ? 2.4 : 1.6);
  });
}

export type CoinDenom = '1000' | '500';

export interface CoinMaps {
  face: SurfaceMaps;
  edge: { normalMap: THREE.Texture; roughnessMap: THREE.Texture };
}

/** Struck coin face (raised rim, bead ring, denomination) + reeded edge. */
export function getCoinMaps(denom: CoinDenom): CoinMaps {
  return cached(`coin:${denom}`, () => {
    const S = 256;
    const c = S / 2;
    const { canvas: hc, ctx } = makeCanvas(S);
    ctx.fillStyle = 'rgb(118,118,118)';
    ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = 'rgb(236,236,236)';
    ctx.lineWidth = S * 0.07;
    ctx.beginPath();
    ctx.arc(c, c, S * 0.462, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgb(198,198,198)';
    for (let k = 0; k < 54; k++) {
      const a = (k / 54) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(c + Math.cos(a) * S * 0.39, c + Math.sin(a) * S * 0.39, S * 0.011, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgb(226,226,226)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round(S * (denom === '1000' ? 0.24 : 0.28))}px ${FONT_STACK}`;
    ctx.fillText(denom, c, c - S * 0.03);
    ctx.font = `700 ${Math.round(S * 0.07)}px ${FONT_STACK}`;
    ctx.fillText('RUPIAH', c, c + S * 0.165);
    // small sprig above the number
    ctx.strokeStyle = 'rgb(214,214,214)';
    ctx.lineWidth = S * 0.012;
    ctx.beginPath();
    ctx.moveTo(c, c - S * 0.2);
    ctx.lineTo(c, c - S * 0.29);
    ctx.stroke();
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(c + sgn * S * 0.03, c - S * 0.26, S * 0.03, S * 0.013, sgn * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }

    const { canvas: bc, ctx: bctx } = makeCanvas(S);
    bctx.filter = 'blur(1.3px)';
    bctx.drawImage(hc, 0, 0);
    const height = canvasToHeight(bc);
    const rand = mulberry32(denom === '1000' ? 55 : 77);
    const tone = valueNoise(S, S, 24, 24, rand);
    const gold = denom === '1000';
    const base = gold ? [222, 178, 96] : [205, 208, 212];
    const rgb = new Float32Array(S * S * 3);
    const rough = new Float32Array(S * S);
    for (let i = 0; i < S * S; i++) {
      const relief = height[i] - 0.46;
      const t = 0.84 + relief * 0.45 + tone[i] * 0.08;
      rgb[i * 3] = Math.min(255, base[0] * t);
      rgb[i * 3 + 1] = Math.min(255, base[1] * t);
      rgb[i * 3 + 2] = Math.min(255, base[2] * t);
      rough[i] = 0.46 - relief * 0.5 + tone[i] * 0.06;
    }
    const face = finish(rgb, height, rough, S, S, 2.4, false);

    // Reeded edge: 64 ridges per tile, wrapped around the side.
    const EW = 256;
    const EH = 8;
    const eh = new Float32Array(EW * EH);
    const er = new Float32Array(EW * EH);
    for (let y = 0; y < EH; y++) {
      for (let x = 0; x < EW; x++) {
        const v = 0.5 + 0.5 * Math.cos(((x + 0.5) / EW) * Math.PI * 2 * 64);
        eh[y * EW + x] = v;
        er[y * EW + x] = 0.36 + (1 - v) * 0.18;
      }
    }
    const edge = {
      normalMap: toTexture(heightToNormal(eh, EW, EH, 1.6), THREE.NoColorSpace),
      roughnessMap: toTexture(greyToCanvas(er, EW, EH), THREE.NoColorSpace),
    };
    edge.normalMap.wrapT = edge.roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
    return { face, edge };
  });
}

/** Agglomerated cork granules (coasters). */
export function getCorkMaps(): SurfaceMaps {
  return cached('cork', () => {
    const S = 256;
    const rand = mulberry32(4242);
    const fine = valueNoise(S, S, 96, 96, rand);
    const mid = valueNoise(S, S, 36, 36, rand);
    const tone = fbm(S, S, 4, 4, 3, rand);
    const height = new Float32Array(S * S);
    const rgb = new Float32Array(S * S * 3);
    const rough = new Float32Array(S * S);
    const dark = [112, 74, 44];
    const light = [206, 160, 108];
    for (let i = 0; i < S * S; i++) {
      const h = fine[i] * 0.55 + mid[i] * 0.45;
      const pit = 1 - smoothstep(0.12, 0.24, fine[i]);
      height[i] = h - pit * 0.35;
      const k = smoothstep(0.2, 0.8, h) * (0.85 + tone[i] * 0.25) * (1 - pit * 0.6);
      for (let c = 0; c < 3; c++) rgb[i * 3 + c] = dark[c] + (light[c] - dark[c]) * Math.min(1, k);
      rough[i] = 0.92;
    }
    return finish(rgb, height, rough, S, S, 1.8);
  });
}

/** Glossy banana leaf: pale midrib along U, fine parallel lateral veins. */
export function getBananaLeafMaps(): SurfaceMaps {
  return cached('banana-leaf', () => {
    const S = 512;
    const rand = mulberry32(1212);
    const tone = fbm(S, S, 3, 6, 4, rand);
    const streak = valueNoise(S, S, 140, 3, rand);
    const height = new Float32Array(S * S);
    const rgb = new Float32Array(S * S * 3);
    const rough = new Float32Array(S * S);
    for (let y = 0; y < S; y++) {
      const v = (y + 0.5) / S;
      const fromMid = Math.abs(v - 0.5);
      for (let x = 0; x < S; x++) {
        const i = y * S + x;
        const phase = ((x + fromMid * S * 0.45) / S) * Math.PI * 2 * 96;
        const vein = smoothstep(0.86, 0.99, 0.5 + 0.5 * Math.cos(phase));
        const mid = 1 - smoothstep(0.012, 0.034, fromMid);
        const t = 0.82 + tone[i] * 0.3 + (streak[i] - 0.5) * 0.08;
        const r = 52 * t + vein * 10;
        const g = 112 * t + vein * 14;
        const b = 38 * t + vein * 6;
        rgb[i * 3] = r + (176 - r) * mid;
        rgb[i * 3 + 1] = g + (196 - g) * mid;
        rgb[i * 3 + 2] = b + (112 - b) * mid;
        height[i] = 0.5 + vein * 0.1 + mid * 0.38;
        rough[i] = 0.36 + tone[i] * 0.12 + mid * 0.1;
      }
    }
    return finish(rgb, height, rough, S, S, 1.2);
  });
}

/** Stacked paper sheets for the page edges of a notebook (lines run along U). */
export function getPageEdgeMaps(): SurfaceMaps {
  return cached('page-edge', () => {
    const W = 128;
    const H = 64;
    const height = new Float32Array(W * H);
    const rgb = new Float32Array(W * H * 3);
    const rough = new Float32Array(W * H);
    const sheet = 3.2;
    for (let y = 0; y < H; y++) {
      const s = Math.floor(y / sheet);
      const f = (y % sheet) / sheet;
      const shade = 0.93 + hash01(s, 5) * 0.07;
      const crease = 1 - smoothstep(0, 0.3, f);
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const t = shade - crease * 0.1;
        rgb[i * 3] = 244 * t;
        rgb[i * 3 + 1] = 237 * t;
        rgb[i * 3 + 2] = 221 * t;
        height[i] = 1 - crease * 0.5;
        rough[i] = 0.9;
      }
    }
    return finish(rgb, height, rough, W, H, 0.6);
  });
}
