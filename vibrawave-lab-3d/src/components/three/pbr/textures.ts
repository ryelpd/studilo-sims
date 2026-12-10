import * as THREE from 'three';

type Rand = () => number;

function mulberry32(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(size: number) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  return { canvas, ctx };
}

function toTexture(canvas: HTMLCanvasElement, colorSpace: THREE.ColorSpace, repeat: [number, number]) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(...repeat);
  tex.colorSpace = colorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function heightToNormal(height: Float32Array, size: number, strength: number) {
  const { canvas, ctx } = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const h = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx =
        h(x + 1, y - 1) + 2 * h(x + 1, y) + h(x + 1, y + 1) - (h(x - 1, y - 1) + 2 * h(x - 1, y) + h(x - 1, y + 1));
      const dy =
        h(x - 1, y + 1) + 2 * h(x, y + 1) + h(x + 1, y + 1) - (h(x - 1, y - 1) + 2 * h(x, y - 1) + h(x + 1, y - 1));
      const nx = -dx * strength;
      const ny = dy * strength;
      const nz = 1;
      const len = Math.hypot(nx, ny, nz);
      const i = (y * size + x) * 4;
      img.data[i] = ((nx / len) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((ny / len) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((nz / len) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export interface PbrMaps {
  map?: THREE.Texture;
  roughnessMap: THREE.Texture;
  normalMap: THREE.Texture;
}

const cache = new Map<string, PbrMaps>();

/**
 * Brushed metal PBR maps for retort rods, tuning forks, clamps, and vacuum plates.
 */
export function getBrushedMetalMaps(repeat: [number, number] = [1, 1]): PbrMaps {
  const key = `brushed:${repeat.join('x')}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const size = 256;
  const rand = mulberry32(1337);
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    let streak = rand();
    for (let x = 0; x < size; x++) {
      if (rand() < 0.04) streak = streak * 0.6 + rand() * 0.4;
      height[y * size + x] = streak * 0.7 + rand() * 0.3;
    }
  }

  const rough = makeCanvas(size);
  const rImg = rough.ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = 170 + height[i] * 70;
    rImg.data[i * 4] = rImg.data[i * 4 + 1] = rImg.data[i * 4 + 2] = v;
    rImg.data[i * 4 + 3] = 255;
  }
  rough.ctx.putImageData(rImg, 0, 0);

  const maps: PbrMaps = {
    roughnessMap: toTexture(rough.canvas, THREE.NoColorSpace, repeat),
    normalMap: toTexture(heightToNormal(height, size, 0.35), THREE.NoColorSpace, repeat),
  };
  cache.set(key, maps);
  return maps;
}

/**
 * Pyramidal / egg-crate acoustic foam maps for Studio Akustik (Busa Akustik).
 */
export function getAcousticFoamMaps(repeat: [number, number] = [4, 3]): PbrMaps {
  const key = `foam:${repeat.join('x')}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const size = 256;
  const rand = mulberry32(9001);
  const height = new Float32Array(size * size);
  const cells = 8;
  const cellPx = size / cells;

  const albedo = makeCanvas(size);
  const aImg = albedo.ctx.createImageData(size, size);
  const rough = makeCanvas(size);
  const rImg = rough.ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const fx = Math.abs(((x % cellPx) / cellPx) * 2 - 1);
      const fy = Math.abs(((y % cellPx) / cellPx) * 2 - 1);
      const pyr = 1 - Math.max(fx, fy);
      const grain = (rand() - 0.5) * 0.08;
      const h = Math.max(0, Math.min(1, pyr + grain));
      const idx = y * size + x;
      height[idx] = h;

      const shade = Math.round(32 + h * 34);
      aImg.data[idx * 4] = shade;
      aImg.data[idx * 4 + 1] = shade + 3;
      aImg.data[idx * 4 + 2] = shade + 8;
      aImg.data[idx * 4 + 3] = 255;

      const rv = Math.round(220 + (1 - h) * 35);
      rImg.data[idx * 4] = rImg.data[idx * 4 + 1] = rImg.data[idx * 4 + 2] = rv;
      rImg.data[idx * 4 + 3] = 255;
    }
  }
  albedo.ctx.putImageData(aImg, 0, 0);
  rough.ctx.putImageData(rImg, 0, 0);

  const maps: PbrMaps = {
    map: toTexture(albedo.canvas, THREE.SRGBColorSpace, repeat),
    roughnessMap: toTexture(rough.canvas, THREE.NoColorSpace, repeat),
    normalMap: toTexture(heightToNormal(height, size, 1.8), THREE.NoColorSpace, repeat),
  };
  cache.set(key, maps);
  return maps;
}

/**
 * Textured concrete / cliff surface maps for Echo cliff & Concrete acoustic studio.
 */
export function getConcreteMaps(repeat: [number, number] = [2, 2]): PbrMaps {
  const key = `concrete:${repeat.join('x')}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const size = 256;
  const rand = mulberry32(7711);
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const coarse = Math.sin(x * 0.09) * Math.cos(y * 0.09) * 0.25 + 0.5;
      height[y * size + x] = coarse * 0.65 + rand() * 0.35;
    }
  }

  const rough = makeCanvas(size);
  const rImg = rough.ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = Math.round(180 + height[i] * 65);
    rImg.data[i * 4] = rImg.data[i * 4 + 1] = rImg.data[i * 4 + 2] = v;
    rImg.data[i * 4 + 3] = 255;
  }
  rough.ctx.putImageData(rImg, 0, 0);

  const maps: PbrMaps = {
    roughnessMap: toTexture(rough.canvas, THREE.NoColorSpace, repeat),
    normalMap: toTexture(heightToNormal(height, size, 0.7), THREE.NoColorSpace, repeat),
  };
  cache.set(key, maps);
  return maps;
}

/**
 * Water ripple normal map for ocean surface & air column liquid.
 */
export function getWaterRippleMaps(repeat: [number, number] = [3, 3]): PbrMaps {
  const key = `water:${repeat.join('x')}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const size = 256;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      height[y * size + x] =
        0.5 + 0.25 * Math.sin(u * 3 + Math.cos(v * 2)) + 0.25 * Math.cos(v * 4 - Math.sin(u * 2));
    }
  }

  const rough = makeCanvas(size);
  rough.ctx.fillStyle = '#202020';
  rough.ctx.fillRect(0, 0, size, size);

  const maps: PbrMaps = {
    roughnessMap: toTexture(rough.canvas, THREE.NoColorSpace, repeat),
    normalMap: toTexture(heightToNormal(height, size, 0.45), THREE.NoColorSpace, repeat),
  };
  cache.set(key, maps);
  return maps;
}

/**
 * Braided polyester rope (the kind used for wave demonstrations): two sets of strands
 * crossing at ±45° give the diamond braid, with a contrasting tracer strand. U runs along
 * the rope, V around it; tile U along the length.
 */
export function getBraidedRopeMaps(repeat: [number, number] = [40, 1]): PbrMaps & { map: THREE.Texture } {
  const key = `rope:${repeat.join('x')}`;
  const hit = cache.get(key);
  if (hit?.map) return hit as PbrMaps & { map: THREE.Texture };

  const size = 128;
  const rand = mulberry32(77);
  const height = new Float32Array(size * size);
  const albedo = makeCanvas(size);
  const img = albedo.ctx.createImageData(size, size);
  const strands = 4; // strands per tile in each direction
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const a = (u + v) * strands;
      const b = (u - v) * strands;
      const fa = a - Math.floor(a);
      const fb = b - Math.floor(b);
      // Over-under weave: which strand is on top alternates every crossing.
      const aTop = (Math.floor(a) + Math.floor(b)) % 2 === 0;
      const ha = Math.sin(fa * Math.PI);
      const hb = Math.sin(fb * Math.PI);
      const h = (aTop ? ha * 1.0 + hb * 0.55 : hb * 1.0 + ha * 0.55) / 1.55 + (rand() - 0.5) * 0.08;
      height[y * size + x] = h;
      const tracer = !aTop && Math.floor(b) % strands === 0;
      const shade = 0.55 + 0.45 * h;
      const i = (y * size + x) * 4;
      const base = tracer ? [235, 236, 232] : [31, 104, 150];
      img.data[i] = base[0] * shade;
      img.data[i + 1] = base[1] * shade;
      img.data[i + 2] = base[2] * shade;
      img.data[i + 3] = 255;
    }
  }
  albedo.ctx.putImageData(img, 0, 0);

  const rough = makeCanvas(size);
  const rImg = rough.ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = 200 + (1 - height[i]) * 55;
    rImg.data[i * 4] = rImg.data[i * 4 + 1] = rImg.data[i * 4 + 2] = v;
    rImg.data[i * 4 + 3] = 255;
  }
  rough.ctx.putImageData(rImg, 0, 0);

  const maps = {
    map: toTexture(albedo.canvas, THREE.SRGBColorSpace, repeat),
    roughnessMap: toTexture(rough.canvas, THREE.NoColorSpace, repeat),
    normalMap: toTexture(heightToNormal(height, size, 2.2), THREE.NoColorSpace, repeat),
  };
  cache.set(key, maps);
  return maps;
}
