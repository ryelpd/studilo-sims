import * as THREE from 'three';

/**
 * Procedural PBR texture sets, generated once on a canvas and cached for the
 * lifetime of the page. They are shared by every mesh that uses them, so they
 * are intentionally never disposed.
 */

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

/** Tangent-space normal map from a greyscale height field (Sobel), strength in height units per texel. */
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
 * Brushed / bead-blasted metal: fine streaks along U. Use the roughnessMap to
 * modulate a material's roughness (it multiplies `roughness`).
 */
export function getBrushedMetalMaps(repeat: [number, number] = [1, 1]): PbrMaps {
  const key = `brushed:${repeat.join('x')}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const size = 256;
  const rand = mulberry32(1337);
  const height = new Float32Array(size * size);
  // Per-row streak value, plus a little per-texel grain.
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
    const v = 170 + height[i] * 70; // ~0.67..0.94, multiplied by material roughness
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

let scleraCache: THREE.CanvasTexture | null = null;

/**
 * Sclera albedo for an eyeball shell whose UV v runs from the limbus (v = 1, canvas top)
 * to the back of the eye (v = 0): ivory white, a faint pink limbal band, and fine red
 * capillaries that start at the iris edge and fade towards the back. Tiles around u.
 */
export function getScleraMap(): THREE.CanvasTexture {
  if (scleraCache) return scleraCache;
  const W = 1024;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  const rand = mulberry32(4242);

  // Base: ivory at the front, slightly warmer/yellower towards the back.
  const base = ctx.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, '#f6ece6');
  base.addColorStop(0.08, '#fbf7f2');
  base.addColorStop(0.6, '#f5efe6');
  base.addColorStop(1, '#e9dcc8');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  // Soft blotches so the white is not flat.
  for (let i = 0; i < 160; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = 20 + rand() * 60;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const tint = rand() < 0.5 ? '235,214,205' : '240,232,215';
    g.addColorStop(0, `rgba(${tint},0.18)`);
    g.addColorStop(1, `rgba(${tint},0)`);
    for (const dx of [-W, 0, W]) {
      ctx.save();
      ctx.translate(dx, 0);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.restore();
    }
  }

  // Capillaries: wandering, branching red lines from the limbus, thinning and fading.
  const vein = (x: number, y: number, angle: number, width: number, alpha: number, depth: number) => {
    let cx = x;
    let cy = y;
    let a = angle;
    const steps = 8 + Math.floor(rand() * 16);
    for (let s = 0; s < steps; s++) {
      const len = 5 + rand() * 9;
      a += (rand() - 0.5) * 0.7;
      const nx = cx + Math.cos(a) * len;
      const ny = cy + Math.abs(Math.sin(a)) * len * 0.9 + len * 0.35;
      const fade = alpha * (1 - s / steps);
      for (const dx of [-W, 0, W]) {
        ctx.strokeStyle = `rgba(190,60,60,${fade.toFixed(3)})`;
        ctx.lineWidth = Math.max(0.35, width * (1 - s / (steps * 1.3)));
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + dx, cy);
        ctx.lineTo(nx + dx, ny);
        ctx.stroke();
      }
      cx = nx;
      cy = ny;
      if (depth < 2 && rand() < 0.09) vein(cx, cy, a + (rand() < 0.5 ? -0.8 : 0.8), width * 0.6, alpha * 0.8, depth + 1);
      if (cy > H * 0.38) break;
    }
  };
  for (let i = 0; i < 30; i++) {
    vein(rand() * W, rand() * 10, Math.PI / 2 + (rand() - 0.5) * 1.2, 0.6 + rand() * 0.9, 0.12 + rand() * 0.22, 0);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  scleraCache = tex;
  return tex;
}
