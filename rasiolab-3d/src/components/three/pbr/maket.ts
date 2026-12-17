import * as THREE from 'three';
import {
  cached,
  fbm,
  greyToCanvas,
  hash01,
  heightToNormal,
  mulberry32,
  rgbToCanvas,
  smoothstep,
  toTexture,
  valueNoise,
} from './canvas';
import type { SurfaceMaps } from './surfaces';

/**
 * Procedural surfaces for the school-park architectural model (maket): concrete
 * paving slabs, clay roof tiles, clumpy lichen foliage, play sand and resin
 * water ripples. The maket's UVs are in metres at 1 : 100, so every map notes
 * the real-world size that one texture tile covers.
 */

function finish(rgb: Float32Array, height: Float32Array, rough: Float32Array, size: number, strength: number): SurfaceMaps {
  return {
    map: toTexture(rgbToCanvas(rgb, size, size), THREE.SRGBColorSpace),
    normalMap: toTexture(heightToNormal(height, size, size, strength), THREE.NoColorSpace),
    roughnessMap: toTexture(greyToCanvas(rough, size, size), THREE.NoColorSpace),
  };
}

/** 50 cm concrete slabs with recessed joints; one tile = 4 m × 4 m (8 × 8 slabs). */
export function getPavingMaps(): SurfaceMaps {
  return cached('maket:paving', () => {
    const S = 512;
    const N = 8;
    const cell = S / N;
    const rand = mulberry32(5151);
    const grain = valueNoise(S, S, 160, 160, rand);
    const blotch = fbm(S, S, 6, 6, 3, rand);
    const rgb = new Float32Array(S * S * 3);
    const height = new Float32Array(S * S);
    const rough = new Float32Array(S * S);
    const base = [203, 197, 185];
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const i = y * S + x;
        const cx = Math.floor(x / cell);
        const cy = Math.floor(y / cell);
        const fx = x - cx * cell;
        const fy = y - cy * cell;
        const edge = Math.min(fx, cell - 1 - fx, fy, cell - 1 - fy);
        const joint = 1 - smoothstep(0.6, 2.4, edge);
        const tint = 0.9 + hash01(cx + cy * N, 17) * 0.16;
        const k = tint * (0.92 + grain[i] * 0.12) * (0.95 + blotch[i] * 0.1) * (1 - joint * 0.4);
        for (let c = 0; c < 3; c++) rgb[i * 3 + c] = Math.min(255, base[c] * k);
        height[i] = (1 - joint) * 0.7 + grain[i] * 0.06;
        rough[i] = 0.8 + joint * 0.12;
      }
    }
    return finish(rgb, height, rough, S, 2.4);
  });
}

/**
 * Terracotta S-profile clay tiles; one tile = 2 m along the eaves × 2 m up the
 * slope (canvas top = towards the ridge). Each row overlaps the row below it.
 */
export function getRoofTileMaps(): SurfaceMaps {
  return cached('maket:roof', () => {
    const S = 512;
    const rows = 7;
    const cols = 9;
    const rand = mulberry32(2727);
    const grain = valueNoise(S, S, 128, 128, rand);
    const weather = fbm(S, S, 4, 4, 3, rand);
    const rgb = new Float32Array(S * S * 3);
    const height = new Float32Array(S * S);
    const rough = new Float32Array(S * S);
    const base = [178, 88, 50];
    for (let y = 0; y < S; y++) {
      const ty = (y / S) * rows;
      const row = Math.floor(ty);
      const t = ty - row; // 0 = upper edge of the row, 1 = its lower lip
      for (let x = 0; x < S; x++) {
        const i = y * S + x;
        const tx = (x / S) * cols;
        const col = Math.floor(tx);
        const barrel = Math.sin(Math.PI * (tx - col));
        const lip = smoothstep(0.9, 1, t);
        height[i] = 0.42 * barrel + 0.58 * Math.pow(t, 0.8) * (1 - lip) + grain[i] * 0.04;
        const k =
          (0.84 + hash01(col + row * cols, 5) * 0.24) *
          (0.7 + 0.3 * smoothstep(0, 0.3, t)) *
          (0.86 + barrel * 0.14) *
          (0.9 + weather[i] * 0.16) *
          (0.96 + grain[i] * 0.06);
        for (let c = 0; c < 3; c++) rgb[i * 3 + c] = Math.min(255, base[c] * k);
        rough[i] = 0.68 + (1 - barrel) * 0.12;
      }
    }
    return finish(rgb, height, rough, S, 3.2);
  });
}

/**
 * Clumpy lichen / foam foliage: neutral albedo (the canopy's vertex colour
 * supplies the green), dark gaps between leaf clumps; one tile = 2 m.
 */
export function getFoliageMaps(): SurfaceMaps {
  return cached('maket:foliage', () => {
    const S = 256;
    const rand = mulberry32(8080);
    const height = new Float32Array(S * S);
    const tone = new Float32Array(S * S);
    for (let k = 0; k < 1400; k++) {
      const cx = rand() * S;
      const cy = rand() * S;
      const r = 2.2 + rand() * 4.2;
      const t = rand();
      const R = Math.ceil(r);
      const x0 = Math.floor(cx);
      const y0 = Math.floor(cy);
      for (let dy = -R; dy <= R; dy++) {
        for (let dx = -R; dx <= R; dx++) {
          const ex = x0 + dx + 0.5 - cx;
          const ey = y0 + dy + 0.5 - cy;
          const d2 = (ex * ex + ey * ey) / (r * r);
          if (d2 >= 1) continue;
          const i = ((y0 + dy + S) % S) * S + ((x0 + dx + S) % S);
          const h = Math.sqrt(1 - d2) * (0.6 + 0.4 * t);
          if (h > height[i]) {
            height[i] = h;
            tone[i] = t;
          }
        }
      }
    }
    const rgb = new Float32Array(S * S * 3);
    const rough = new Float32Array(S * S);
    for (let i = 0; i < S * S; i++) {
      const h = height[i];
      const k = 255 * (0.3 + 0.7 * smoothstep(0, 0.55, h));
      rgb[i * 3] = k * (0.94 + 0.1 * tone[i]);
      rgb[i * 3 + 1] = k;
      rgb[i * 3 + 2] = k * (0.86 + 0.08 * (1 - tone[i]));
      rough[i] = 0.74 + 0.2 * (1 - h);
    }
    return finish(rgb, height, rough, S, 2.8);
  });
}

/** Fine play sand with faint raking ripples; one tile = 2 m. */
export function getSandMaps(): SurfaceMaps {
  return cached('maket:sand', () => {
    const S = 256;
    const rand = mulberry32(3131);
    const fine = valueNoise(S, S, 128, 128, rand);
    const mid = valueNoise(S, S, 24, 24, rand);
    const tone = fbm(S, S, 4, 4, 3, rand);
    const rgb = new Float32Array(S * S * 3);
    const height = new Float32Array(S * S);
    const rough = new Float32Array(S * S);
    const base = [222, 198, 152];
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const i = y * S + x;
        const ripple = 0.5 + 0.5 * Math.sin(((y + mid[i] * 18) / S) * Math.PI * 2 * 11);
        height[i] = fine[i] * 0.5 + mid[i] * 0.3 + ripple * 0.2;
        const k = (0.9 + fine[i] * 0.12) * (0.94 + tone[i] * 0.1) * (0.97 + ripple * 0.04);
        for (let c = 0; c < 3; c++) rgb[i * 3 + c] = Math.min(255, base[c] * k);
        rough[i] = 0.95;
      }
    }
    return finish(rgb, height, rough, S, 1.4);
  });
}

/** Gentle ripples for the pond's poured-resin water; one tile = 3 m. */
export function getWaterNormalMap(): THREE.Texture {
  return cached('maket:water', () => {
    const S = 256;
    const n = fbm(S, S, 5, 5, 3, mulberry32(6161));
    return toTexture(heightToNormal(n, S, S, 1.6), THREE.NoColorSpace);
  });
}
