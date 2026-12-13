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
const singleTexCache = new Map<string, THREE.Texture>();

/** Brushed metal roughness & anisotropic normal maps matching sibling labs (no muddy albedo map). */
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

/** Granular cast-iron hammertone, soil, asphalt, or masonry PBR maps. */
export function getGranularMaps(baseHex: string, grainContrast = 0.28, repeat: [number, number] = [2, 2]): PbrMaps {
  const key = `gran:${baseHex}:${grainContrast}:${repeat.join('x')}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const size = 256;
  const rand = mulberry32((baseHex.charCodeAt(1) || 71) * 977 + 31);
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

export function getOakWoodMaps(repeat: [number, number] = [2, 1]): PbrMaps {
  const key = `oak:${repeat.join('x')}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const size = 256;
  const rand = mulberry32(4242);
  const height = new Float32Array(size * size);
  const albedo = makeCanvas(size);
  const rough = makeCanvas(size);
  const aImg = albedo.ctx.createImageData(size, size);
  const rImg = rough.ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const wave = Math.sin(y * 0.11) * 0.5 + 0.5;
    const plankEdge = y % 64 < 2 ? 0.35 : 1;
    for (let x = 0; x < size; x++) {
      const grain = Math.sin(y * 0.42 + Math.sin(x * 0.04) * 3.2) * 0.5 + 0.5;
      const fine = rand() * 0.14;
      const v = (grain * 0.65 + wave * 0.25 + fine) * plankEdge;
      height[y * size + x] = v;
      const i = (y * size + x) * 4;
      aImg.data[i] = Math.min(255, Math.round(145 + v * 58));
      aImg.data[i + 1] = Math.min(255, Math.round(102 + v * 46));
      aImg.data[i + 2] = Math.min(255, Math.round(62 + v * 30));
      aImg.data[i + 3] = 255;

      const rv = Math.round(150 + (1 - v) * 80);
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rv;
      rImg.data[i + 3] = 255;
    }
  }
  albedo.ctx.putImageData(aImg, 0, 0);
  rough.ctx.putImageData(rImg, 0, 0);

  const maps: PbrMaps = {
    map: toTexture(albedo.canvas, THREE.SRGBColorSpace, repeat),
    roughnessMap: toTexture(rough.canvas, THREE.NoColorSpace, repeat),
    normalMap: toTexture(heightToNormal(height, size, 0.55), THREE.NoColorSpace, repeat),
  };
  cache.set(key, maps);
  return maps;
}

export function getBrushedSteelMaps(repeat: [number, number] = [1, 1]): PbrMaps {
  const key = `steel:${repeat.join('x')}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const size = 256;
  const rand = mulberry32(1337);
  const height = new Float32Array(size * size);
  const albedo = makeCanvas(size);
  const rough = makeCanvas(size);
  const aImg = albedo.ctx.createImageData(size, size);
  const rImg = rough.ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    let streak = rand();
    for (let x = 0; x < size; x++) {
      if (rand() < 0.04) streak = streak * 0.65 + rand() * 0.35;
      const val = streak * 0.7 + rand() * 0.3;
      height[y * size + x] = val;
      const i = (y * size + x) * 4;
      const c = Math.round(196 + val * 32);
      aImg.data[i] = c;
      aImg.data[i + 1] = Math.min(255, c + 4);
      aImg.data[i + 2] = Math.min(255, c + 10);
      aImg.data[i + 3] = 255;
      const rv = Math.round(65 + val * 75);
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rv;
      rImg.data[i + 3] = 255;
    }
  }
  albedo.ctx.putImageData(aImg, 0, 0);
  rough.ctx.putImageData(rImg, 0, 0);

  const maps: PbrMaps = {
    map: toTexture(albedo.canvas, THREE.SRGBColorSpace, repeat),
    roughnessMap: toTexture(rough.canvas, THREE.NoColorSpace, repeat),
    normalMap: toTexture(heightToNormal(height, size, 0.35), THREE.NoColorSpace, repeat),
  };
  cache.set(key, maps);
  return maps;
}

export function getMachinedBrassMaps(repeat: [number, number] = [1, 1]): PbrMaps {
  const key = `brass:${repeat.join('x')}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const size = 256;
  const rand = mulberry32(8801);
  const height = new Float32Array(size * size);
  const albedo = makeCanvas(size);
  const rough = makeCanvas(size);
  const aImg = albedo.ctx.createImageData(size, size);
  const rImg = rough.ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const latheRing = Math.sin(y * 0.9) * 0.25 + 0.5;
    for (let x = 0; x < size; x++) {
      const val = latheRing * 0.7 + rand() * 0.3;
      height[y * size + x] = val;
      const i = (y * size + x) * 4;
      aImg.data[i] = Math.min(255, Math.round(202 + val * 35));
      aImg.data[i + 1] = Math.min(255, Math.round(162 + val * 32));
      aImg.data[i + 2] = Math.min(255, Math.round(58 + val * 24));
      aImg.data[i + 3] = 255;
      const rv = Math.round(52 + val * 64);
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rv;
      rImg.data[i + 3] = 255;
    }
  }
  albedo.ctx.putImageData(aImg, 0, 0);
  rough.ctx.putImageData(rImg, 0, 0);

  const maps: PbrMaps = {
    map: toTexture(albedo.canvas, THREE.SRGBColorSpace, repeat),
    roughnessMap: toTexture(rough.canvas, THREE.NoColorSpace, repeat),
    normalMap: toTexture(heightToNormal(height, size, 0.3), THREE.NoColorSpace, repeat),
  };
  cache.set(key, maps);
  return maps;
}

export function getConcreteTrackMaps(repeat: [number, number] = [3, 1]): PbrMaps {
  const key = `concrete:${repeat.join('x')}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const size = 256;
  const rand = mulberry32(31415);
  const height = new Float32Array(size * size);
  const albedo = makeCanvas(size);
  const rough = makeCanvas(size);
  const aImg = albedo.ctx.createImageData(size, size);
  const rImg = rough.ctx.createImageData(size, size);

  for (let i = 0; i < size * size; i++) {
    const grit = rand() * 0.75 + rand() * 0.25;
    height[i] = grit;
    const base = Math.round(192 + grit * 34);
    const k = i * 4;
    aImg.data[k] = base;
    aImg.data[k + 1] = base + 3;
    aImg.data[k + 2] = base + 7;
    aImg.data[k + 3] = 255;
    const rv = Math.round(185 + grit * 60);
    rImg.data[k] = rImg.data[k + 1] = rImg.data[k + 2] = rv;
    rImg.data[k + 3] = 255;
  }
  albedo.ctx.putImageData(aImg, 0, 0);
  rough.ctx.putImageData(rImg, 0, 0);

  const maps: PbrMaps = {
    map: toTexture(albedo.canvas, THREE.SRGBColorSpace, repeat),
    roughnessMap: toTexture(rough.canvas, THREE.NoColorSpace, repeat),
    normalMap: toTexture(heightToNormal(height, size, 0.45), THREE.NoColorSpace, repeat),
  };
  cache.set(key, maps);
  return maps;
}

export function getLeafTissueMaps(): PbrMaps {
  const key = 'leaf_tissue';
  const hit = cache.get(key);
  if (hit) return hit;

  const size = 256;
  const rand = mulberry32(7711);
  const height = new Float32Array(size * size);
  const albedo = makeCanvas(size);
  const rough = makeCanvas(size);
  const aImg = albedo.ctx.createImageData(size, size);
  const rImg = rough.ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const midrib = Math.abs(y - size / 2) < 5 ? 0.85 : 0;
    for (let x = 0; x < size; x++) {
      const vein = Math.sin((x + y * 1.4) * 0.16) > 0.92 ? 0.5 : 0;
      const cell = rand() * 0.25 + (Math.sin(x * 0.3) * Math.cos(y * 0.3) * 0.15 + 0.5);
      const val = Math.min(1, cell * 0.75 + Math.max(midrib, vein) * 0.25);
      height[y * size + x] = val;
      const i = (y * size + x) * 4;
      aImg.data[i] = Math.round(42 + val * 45);
      aImg.data[i + 1] = Math.round(135 + val * 62);
      aImg.data[i + 2] = Math.round(58 + val * 30);
      aImg.data[i + 3] = 255;
      const rv = Math.round(95 + (1 - val) * 70);
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rv;
      rImg.data[i + 3] = 255;
    }
  }
  albedo.ctx.putImageData(aImg, 0, 0);
  rough.ctx.putImageData(rImg, 0, 0);

  const maps: PbrMaps = {
    map: toTexture(albedo.canvas, THREE.SRGBColorSpace, [1, 1], false),
    roughnessMap: toTexture(rough.canvas, THREE.NoColorSpace, [1, 1], false),
    normalMap: toTexture(heightToNormal(height, size, 0.5), THREE.NoColorSpace, [1, 1], false),
  };
  cache.set(key, maps);
  return maps;
}

export function getMetricRulerTexture(maxLabel = 20, unit = 'm', step = 2): THREE.Texture {
  const key = `ruler:${maxLabel}:${unit}:${step}`;
  const hit = singleTexCache.get(key);
  if (hit) return hit;

  const W = 2048;
  const H = 96;
  const { canvas, ctx } = makeCanvas(W, H);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, W, 10);
  ctx.fillRect(0, H - 10, W, 10);

  const pad = 64;
  const span = W - pad * 2;
  ctx.strokeStyle = '#0f172a';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 28px "Google Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  const ticks = maxLabel / (step / 2);
  for (let i = 0; i <= ticks; i++) {
    const val = (i / ticks) * maxLabel;
    const x = pad + (i / ticks) * span;
    const isMajor = i % 2 === 0;
    ctx.lineWidth = isMajor ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(x, 10);
    ctx.lineTo(x, isMajor ? 44 : 28);
    ctx.stroke();
    if (isMajor) {
      const label = val === maxLabel ? `${val}${unit}` : `${val}`;
      ctx.fillText(label, x, 48);
    }
  }

  const tex = toTexture(canvas, THREE.SRGBColorSpace, [1, 1], false);
  singleTexCache.set(key, tex);
  return tex;
}

/** Retro sage-green digital LCD display plaque matching sibling labs (caller disposes if dynamic). */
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
  ctx.font = 'bold 42px "Google Sans", system-ui, sans-serif';
  ctx.fillText(text, 128, subText ? 52 : 64);

  if (subText) {
    ctx.font = 'bold 20px "Google Sans", system-ui, sans-serif';
    ctx.fillText(subText, 128, 98);
  }
  return toTexture(canvas, THREE.SRGBColorSpace, [1, 1], false) as THREE.CanvasTexture;
}

/** White-enamel internal Newton scale plate for the spring dynamometer. */
export function getDynamometerScaleTexture(maxForceN = 140): THREE.Texture {
  const key = `dyno-scale:${maxForceN}`;
  const hit = singleTexCache.get(key);
  if (hit) return hit;

  const { canvas, ctx } = makeCanvas(160, 512);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 160, 512);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 156, 508);

  // Center guide groove
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(76, 36, 8, 444);

  ctx.strokeStyle = '#0f172a';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 20px "Google Sans", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';

  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const y = 44 + (i / steps) * 424;
    const major = i % 2 === 0;
    ctx.lineWidth = major ? 3.5 : 2;
    ctx.beginPath();
    ctx.moveTo(22, y);
    ctx.lineTo(major ? 64 : 44, y);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(138, y);
    ctx.lineTo(major ? 104 : 118, y);
    ctx.stroke();

    if (major) {
      const val = Math.round((i / steps) * maxForceN);
      ctx.fillText(`${val}`, 136, y);
    }
  }
  ctx.textAlign = 'center';
  ctx.font = 'bold 18px "Google Sans", system-ui, sans-serif';
  ctx.fillStyle = '#0369a1';
  ctx.fillText('NEWTON', 80, 20);

  const tex = toTexture(canvas, THREE.SRGBColorSpace, [1, 1], false);
  singleTexCache.set(key, tex);
  return tex;
}

/** Translucent 0..180 degree protractor scale arc texture. */
export function getProtractorTexture(): THREE.Texture {
  const key = 'protractor-arc';
  const hit = singleTexCache.get(key);
  if (hit) return hit;

  const { canvas, ctx } = makeCanvas(512, 256);
  ctx.clearRect(0, 0, 512, 256);

  const cx = 256;
  const cy = 248;
  const rOut = 232;
  const rIn = 84;

  // Semicircle glass tint + crisp bevel ring
  ctx.beginPath();
  ctx.arc(cx, cy, rOut, Math.PI, 0, false);
  ctx.arc(cx, cy, rIn, 0, Math.PI, true);
  ctx.closePath();
  ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(2, 132, 199, 0.85)';
  ctx.stroke();

  // Radial degree ticks
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 16px "Google Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let deg = 0; deg <= 180; deg += 5) {
    const rad = Math.PI - (deg * Math.PI) / 180;
    const major = deg % 30 === 0;
    const mid = deg % 10 === 0;
    const len = major ? 28 : mid ? 18 : 10;
    ctx.strokeStyle = major ? '#0f172a' : 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = major ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * rOut, cy - Math.sin(rad) * rOut);
    ctx.lineTo(cx + Math.cos(rad) * (rOut - len), cy - Math.sin(rad) * (rOut - len));
    ctx.stroke();

    if (major && deg > 0 && deg < 180) {
      const tx = cx + Math.cos(rad) * (rOut - 46);
      const ty = cy - Math.sin(rad) * (rOut - 46);
      ctx.fillText(`${deg}`, tx, ty);
    }
  }

  const tex = toTexture(canvas, THREE.SRGBColorSpace, [1, 1], false);
  singleTexCache.set(key, tex);
  return tex;
}

/** High-detail monocrystalline silicon photovoltaic module texture with octagonal cells, silver fingers & busbars. */
export function getSolarPanelTexture(): THREE.Texture {
  const key = 'solar-panel-mono';
  const hit = singleTexCache.get(key);
  if (hit) return hit;

  const { canvas, ctx } = makeCanvas(512, 384);
  // Crisp white EVA backsheet showing through diamond gaps between octagonal wafers
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 512, 384);

  const cols = 6;
  const rows = 4;
  const pad = 12;
  const gap = 5;
  const cellW = (512 - pad * 2 - gap * (cols - 1)) / cols;
  const cellH = (384 - pad * 2 - gap * (rows - 1)) / rows;
  const cut = 8;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = pad + c * (cellW + gap);
      const y = pad + r * (cellH + gap);

      // Octagonal monocrystalline dark navy-indigo silicon wafer
      const grad = ctx.createLinearGradient(x, y, x + cellW, y + cellH);
      grad.addColorStop(0, '#0f214d');
      grad.addColorStop(0.5, '#172e6b');
      grad.addColorStop(1, '#0c1a3d');
      ctx.fillStyle = grad;

      ctx.beginPath();
      ctx.moveTo(x + cut, y);
      ctx.lineTo(x + cellW - cut, y);
      ctx.lineTo(x + cellW, y + cut);
      ctx.lineTo(x + cellW, y + cellH - cut);
      ctx.lineTo(x + cellW - cut, y + cellH);
      ctx.lineTo(x + cut, y + cellH);
      ctx.lineTo(x, y + cellH - cut);
      ctx.lineTo(x, y + cut);
      ctx.closePath();
      ctx.fill();

      // Fine horizontal collector fingers
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.24)';
      ctx.lineWidth = 1;
      for (let fy = y + 8; fy < y + cellH - 4; fy += 8) {
        ctx.beginPath();
        ctx.moveTo(x + 3, fy);
        ctx.lineTo(x + cellW - 3, fy);
        ctx.stroke();
      }

      // Twin vertical silver busbars per cell
      ctx.fillStyle = 'rgba(226, 232, 240, 0.82)';
      ctx.fillRect(x + cellW * 0.28, y + 1, 2.2, cellH - 2);
      ctx.fillRect(x + cellW * 0.72, y + 1, 2.2, cellH - 2);
    }
  }

  const tex = toTexture(canvas, THREE.SRGBColorSpace, [1, 1], false);
  singleTexCache.set(key, tex);
  return tex;
}

/**
 * Symmetric center-zero laboratory lever beam scale (left: 60..0 cm for lb, right: 0..80 cm for lk)
 * mapped precisely to a beam spanning [-2.4, +2.8] around the fulcrum at x = 0 (scale: 2.8 units per 100 cm).
 */
export function getLeverBeamTexture(): THREE.Texture {
  const key = 'lever-beam-center-zero';
  const hit = singleTexCache.get(key);
  if (hit) return hit;

  const W = 4096;
  const H = 84;
  const { canvas, ctx } = makeCanvas(W, H);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, W, 8);
  ctx.fillRect(0, H - 8, W, 8);

  // Beam world span is [-2.56, +3.06] (5.62 units), fulcrum x = 0 -> exact 1:1 aspect ratio (4096/84 ≈ 5.62/0.115)
  const xMin = -2.56;
  const xMax = 3.06;
  const span = xMax - xMin;
  const cmToX = (cm: number) => ((cm / 100) * 2.8 - xMin) / span * W;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  for (let cm = -80; cm <= 100; cm += 5) {
    const px = cmToX(cm);
    if (px < 48 || px > W - 48) continue;
    const isZero = cm === 0;
    const isMajor = cm % 10 === 0;
    ctx.strokeStyle = isZero ? '#dc2626' : '#0f172a';
    ctx.lineWidth = isZero ? 5 : isMajor ? 3.5 : 2;
    ctx.beginPath();
    ctx.moveTo(px, 8);
    ctx.lineTo(px, isZero ? 42 : isMajor ? 32 : 22);
    ctx.stroke();

    if (isMajor) {
      ctx.fillStyle = isZero ? '#dc2626' : '#0f172a';
      ctx.font = isZero
        ? 'bold 30px "Google Sans", system-ui, sans-serif'
        : 'bold 26px "Google Sans", system-ui, sans-serif';
      ctx.fillText(isZero ? '0' : `${Math.abs(cm)}`, px, 38);
    }
  }

  const tex = toTexture(canvas, THREE.SRGBColorSpace, [1, 1], false);
  singleTexCache.set(key, tex);
  return tex;
}
