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

function makeCanvas(w: number, h = w) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  return { canvas, ctx };
}

function toTexture(
  canvas: HTMLCanvasElement,
  colorSpace: THREE.ColorSpace,
  repeat: [number, number] = [1, 1],
  wrap = true,
) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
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

export function getGranularMaps(baseHex: string, grainContrast = 0.28, repeat: [number, number] = [2, 2]): PbrMaps {
  const key = `gran:${baseHex}:${grainContrast}:${repeat.join('x')}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const size = 256;
  const rand = mulberry32(baseHex.charCodeAt(1) * 977 + 31);
  const c = new THREE.Color(baseHex);
  const baseR = Math.round(c.r * 255);
  const baseG = Math.round(c.g * 255);
  const baseB = Math.round(c.b * 255);

  const height = new Float32Array(size * size);
  const albedo = makeCanvas(size);
  const aImg = albedo.ctx.createImageData(size, size);
  const rough = makeCanvas(size);
  const rImg = rough.ctx.createImageData(size, size);

  for (let i = 0; i < size * size; i++) {
    const n = rand();
    height[i] = n;
    const shade = 1 - grainContrast * 0.5 + n * grainContrast;
    aImg.data[i * 4] = Math.min(255, Math.max(0, Math.round(baseR * shade)));
    aImg.data[i * 4 + 1] = Math.min(255, Math.max(0, Math.round(baseG * shade)));
    aImg.data[i * 4 + 2] = Math.min(255, Math.max(0, Math.round(baseB * shade)));
    aImg.data[i * 4 + 3] = 255;

    const rv = Math.round(185 + (1 - n) * 65);
    rImg.data[i * 4] = rImg.data[i * 4 + 1] = rImg.data[i * 4 + 2] = rv;
    rImg.data[i * 4 + 3] = 255;
  }

  albedo.ctx.putImageData(aImg, 0, 0);
  rough.ctx.putImageData(rImg, 0, 0);

  const maps: PbrMaps = {
    map: toTexture(albedo.canvas, THREE.SRGBColorSpace, repeat),
    roughnessMap: toTexture(rough.canvas, THREE.NoColorSpace, repeat),
    normalMap: toTexture(heightToNormal(height, size, 1.1), THREE.NoColorSpace, repeat),
  };
  cache.set(key, maps);
  return maps;
}

export function getFilterPaperMaps(): PbrMaps {
  const key = 'filter-paper';
  const hit = cache.get(key);
  if (hit) return hit;

  const size = 256;
  const rand = mulberry32(4242);
  const height = new Float32Array(size * size);
  const albedo = makeCanvas(size);
  const aImg = albedo.ctx.createImageData(size, size);
  const rough = makeCanvas(size);
  const rImg = rough.ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const fiber = 0.5 + 0.25 * Math.sin(x * 0.45 + y * 0.2) + (rand() - 0.5) * 0.45;
      height[idx] = Math.max(0, Math.min(1, fiber));
      const v = Math.round(234 + height[idx] * 18);
      aImg.data[idx * 4] = v;
      aImg.data[idx * 4 + 1] = v - 2;
      aImg.data[idx * 4 + 2] = v - 6;
      aImg.data[idx * 4 + 3] = 255;
      rImg.data[idx * 4] = rImg.data[idx * 4 + 1] = rImg.data[idx * 4 + 2] = 235;
      rImg.data[idx * 4 + 3] = 255;
    }
  }
  albedo.ctx.putImageData(aImg, 0, 0);
  rough.ctx.putImageData(rImg, 0, 0);

  const maps: PbrMaps = {
    map: toTexture(albedo.canvas, THREE.SRGBColorSpace, [2, 2]),
    roughnessMap: toTexture(rough.canvas, THREE.NoColorSpace, [2, 2]),
    normalMap: toTexture(heightToNormal(height, size, 0.85), THREE.NoColorSpace, [2, 2]),
  };
  cache.set(key, maps);
  return maps;
}

const scaleCache = new Map<number, THREE.CanvasTexture>();

export function getBeakerScaleTexture(maxMl = 500): THREE.CanvasTexture {
  const hit = scaleCache.get(maxMl);
  if (hit) return hit;

  const { canvas, ctx } = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);

  // Place graduation markings on the front face (around u = 0.5)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.font = 'bold 22px "Google Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  const cx = 235;
  const steps = 10;
  for (let i = 1; i <= steps; i++) {
    const y = 450 - (i / steps) * 350;
    const major = i % 2 === 0;
    ctx.lineWidth = major ? 3.5 : 2;
    ctx.beginPath();
    ctx.moveTo(cx, y);
    ctx.lineTo(cx + (major ? 42 : 24), y);
    ctx.stroke();

    if (major) {
      const ml = Math.round((i / steps) * maxMl);
      ctx.fillText(`${ml}`, cx + 48, y);
    }
  }

  ctx.font = 'bold 18px "Google Sans", system-ui, sans-serif';
  ctx.fillText('mL', cx + 48, 72);
  ctx.fillText('PYREX', cx - 55, 72);

  const tex = toTexture(canvas, THREE.SRGBColorSpace, [1, 1], false);
  scaleCache.set(maxMl, tex);
  return tex;
}

export function createLcdTexture(text: string, subText = ''): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 128);
  ctx.fillStyle = '#9bb88c';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 120);

  ctx.fillStyle = '#182414';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 46px "Google Sans", system-ui, sans-serif';
  ctx.fillText(text, 128, subText ? 52 : 64);

  if (subText) {
    ctx.font = 'bold 20px "Google Sans", system-ui, sans-serif';
    ctx.fillText(subText, 128, 98);
  }
  return toTexture(canvas, THREE.SRGBColorSpace, [1, 1], false);
}
