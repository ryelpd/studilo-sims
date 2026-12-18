import * as THREE from 'three';

/**
 * Canvas helpers for procedural PBR textures. Every texture built from these is
 * generated once and cached for the lifetime of the page (shared by all meshes),
 * so they are intentionally never disposed.
 */

export type Rand = () => number;

export function mulberry32(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic hash of an integer index (+ salt) into [0, 1). */
export function hash01(i: number, salt = 0): number {
  let h = Math.imul((i + 1) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(salt + 0x632be5ab, 0xc2b2ae35);
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function makeCanvas(w: number, h = w) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  return { canvas, ctx };
}

export function toTexture(
  canvas: HTMLCanvasElement,
  colorSpace: THREE.ColorSpace,
  repeat: [number, number] = [1, 1],
  wrap = true,
) {
  const tex = new THREE.CanvasTexture(canvas);
  if (wrap) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.colorSpace = colorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

const store = new Map<string, unknown>();

export function cached<T>(key: string, make: () => T): T {
  const hit = store.get(key);
  if (hit !== undefined) return hit as T;
  const value = make();
  store.set(key, value);
  return value;
}

/** Cached clone of a shared texture with its own tiling (and optional rotation). */
export function repeatClone(tex: THREE.Texture, rx: number, ry: number, rotation = 0): THREE.Texture {
  return cached(`rep:${tex.uuid}:${rx.toFixed(3)}:${ry.toFixed(3)}:${rotation.toFixed(3)}`, () => {
    const c = tex.clone();
    c.wrapS = c.wrapT = THREE.RepeatWrapping;
    c.repeat.set(rx, ry);
    c.rotation = rotation;
    c.center.set(0.5, 0.5);
    c.needsUpdate = true;
    return c;
  });
}

export function repeatMaps<T extends { [K in keyof T]: THREE.Texture }>(maps: T, rx: number, ry: number, rotation = 0): T {
  const out = {} as Record<string, THREE.Texture>;
  for (const [k, t] of Object.entries(maps) as [string, THREE.Texture][]) out[k] = repeatClone(t, rx, ry, rotation);
  return out as T;
}

export const smooth = (t: number) => t * t * (3 - 2 * t);

export function smoothstep(e0: number, e1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/** Tileable value noise in [0, 1] on a w×h image with a px×py lattice. */
export function valueNoise(w: number, h: number, px: number, py: number, rand: Rand): Float32Array {
  const lat = new Float32Array(px * py);
  for (let i = 0; i < lat.length; i++) lat[i] = rand();
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const gy = (y / h) * py;
    const y0 = Math.floor(gy);
    const ty = smooth(gy - y0);
    const ra = (y0 % py) * px;
    const rb = ((y0 + 1) % py) * px;
    for (let x = 0; x < w; x++) {
      const gx = (x / w) * px;
      const x0 = Math.floor(gx);
      const tx = smooth(gx - x0);
      const xa = x0 % px;
      const xb = (x0 + 1) % px;
      const top = lat[ra + xa] + (lat[ra + xb] - lat[ra + xa]) * tx;
      const bot = lat[rb + xa] + (lat[rb + xb] - lat[rb + xa]) * tx;
      out[y * w + x] = top + (bot - top) * ty;
    }
  }
  return out;
}

/** Fractal (summed octaves) tileable value noise, normalised to [0, 1]. */
export function fbm(w: number, h: number, px: number, py: number, octaves: number, rand: Rand): Float32Array {
  const out = new Float32Array(w * h);
  let amp = 1;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    const n = valueNoise(w, h, px << o, py << o, rand);
    for (let i = 0; i < out.length; i++) out[i] += n[i] * amp;
    total += amp;
    amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

/**
 * Tangent-space normal map (OpenGL convention, green = +V) from a height field
 * via a Sobel filter. `strength` is height units per texel.
 */
export function heightToNormal(height: Float32Array, w: number, h: number, strength: number, wrapY = true) {
  const { canvas, ctx } = makeCanvas(w, h);
  const img = ctx.createImageData(w, h);
  const H = (x: number, y: number) => {
    const xx = (x + w) % w;
    const yy = wrapY ? (y + h) % h : Math.min(h - 1, Math.max(0, y));
    return height[yy * w + xx];
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1) - (H(x - 1, y - 1) + 2 * H(x - 1, y) + H(x - 1, y + 1));
      const dy = H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1) - (H(x - 1, y - 1) + 2 * H(x, y - 1) + H(x + 1, y - 1));
      const nx = -dx * strength;
      const ny = dy * strength;
      const inv = 1 / Math.hypot(nx, ny, 1);
      const i = (y * w + x) * 4;
      img.data[i] = (nx * inv * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny * inv * 0.5 + 0.5) * 255;
      img.data[i + 2] = (inv * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Greyscale height field of whatever is drawn on a canvas (red channel, 0..1). */
export function canvasToHeight(canvas: HTMLCanvasElement): Float32Array {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  const { width: w, height: h } = canvas;
  const data = ctx.getImageData(0, 0, w, h).data;
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = data[i * 4] / 255;
  return out;
}

/** Writes an RGB float buffer (0..255 per channel, packed rgb) into a canvas. */
export function rgbToCanvas(rgb: Float32Array, w: number, h: number) {
  const { canvas, ctx } = makeCanvas(w, h);
  const img = ctx.createImageData(w, h);
  for (let i = 0, j = 0; i < w * h; i++, j += 3) {
    img.data[i * 4] = rgb[j];
    img.data[i * 4 + 1] = rgb[j + 1];
    img.data[i * 4 + 2] = rgb[j + 2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Greyscale float buffer (0..1) into a canvas, e.g. for a roughness map. */
export function greyToCanvas(grey: Float32Array, w: number, h: number) {
  const { canvas, ctx } = makeCanvas(w, h);
  const img = ctx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const v = Math.min(255, Math.max(0, grey[i] * 255));
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** The HUD body font (Nunito), with safe fallbacks while the web font is still loading. */
export const FONT_STACK = 'Nunito, "Segoe UI", system-ui, sans-serif';
/** The hand-lettered notebook face used for titles (Kalam). */
export const HAND_FONT = 'Kalam, "Comic Sans MS", cursive';

const FONT_FACES = ['800 32px Nunito', '600 32px Nunito', '700 32px Kalam'];
let fontsPromise: Promise<unknown> | null = null;

/** Resolves once Nunito and Kalam are really usable on a canvas (they load lazily, on first use). */
export function whenFontsReady(): Promise<unknown> {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve();
  fontsPromise ??= Promise.all(FONT_FACES.map((f) => document.fonts.load(f))).catch(() => undefined);
  return fontsPromise;
}

let renderRequest: (() => void) | null = null;

/** The canvas runs on demand: textures that change outside React (late fonts) ask for a frame through this. */
export function setRenderRequest(fn: (() => void) | null) {
  renderRequest = fn;
}

export function requestRender() {
  renderRequest?.();
}

/**
 * Draws a canvas texture now (with fallback fonts) and again once the web fonts
 * have loaded, so text drawn before Nunito/Kalam arrived gets the right face.
 */
export function redrawWhenFontsReady(tex: THREE.CanvasTexture, draw: () => void) {
  draw();
  tex.needsUpdate = true;
  void whenFontsReady().then(() => {
    draw();
    tex.needsUpdate = true;
    requestRender();
  });
}

/** Soft round blob (radial falloff) used as a fake contact shadow under things. */
export function blobTexture() {
  return cached('tex:blob', () => {
    const { canvas, ctx } = makeCanvas(128);
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(53,26,6,0.5)');
    g.addColorStop(0.46, 'rgba(52,29,9,0.22)');
    g.addColorStop(1, 'rgba(50,32,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return toTexture(canvas, THREE.SRGBColorSpace, [1, 1], false);
  });
}
