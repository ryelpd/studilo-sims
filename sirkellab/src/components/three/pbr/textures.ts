import * as THREE from 'three';

const mapCache = new Map<string, { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture }>();
const texCache = new Map<string, THREE.CanvasTexture>();

export function getBrushedMetalMaps(repeat: [number, number] = [1, 1]) {
  const key = `brushed:${repeat.join(',')}`;
  const hit = mapCache.get(key);
  if (hit) return hit;

  const size = 256;
  const col = document.createElement('canvas');
  col.width = size;
  col.height = size;
  const cCtx = col.getContext('2d')!;
  cCtx.fillStyle = '#c8cdd4';
  cCtx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    const v = 188 + Math.sin(y * 0.45) * 14 + (Math.random() - 0.5) * 26;
    cCtx.fillStyle = `rgb(${v},${v},${v})`;
    cCtx.fillRect(0, y, size, 1);
  }

  const nrm = document.createElement('canvas');
  nrm.width = size;
  nrm.height = size;
  const nCtx = nrm.getContext('2d')!;
  nCtx.fillStyle = 'rgb(128,128,255)';
  nCtx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    const dy = 128 + (Math.random() - 0.5) * 32;
    nCtx.fillStyle = `rgb(128,${dy},255)`;
    nCtx.fillRect(0, y, size, 1);
  }

  const map = new THREE.CanvasTexture(col);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat[0], repeat[1]);
  map.colorSpace = THREE.SRGBColorSpace;

  const normalMap = new THREE.CanvasTexture(nrm);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(repeat[0], repeat[1]);

  const out = { map, normalMap };
  mapCache.set(key, out);
  return out;
}

export function getGranularMaps(hexColor: string, grainStrength = 0.25, repeat: [number, number] = [2, 2]) {
  const key = `gran:${hexColor}:${grainStrength}:${repeat.join(',')}`;
  const hit = mapCache.get(key);
  if (hit) return hit;

  const size = 256;
  const col = document.createElement('canvas');
  col.width = size;
  col.height = size;
  const cCtx = col.getContext('2d')!;
  cCtx.fillStyle = hexColor;
  cCtx.fillRect(0, 0, size, size);

  const base = new THREE.Color(hexColor);
  const imgData = cCtx.getImageData(0, 0, size, size);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * 255 * grainStrength;
    d[i] = Math.max(0, Math.min(255, base.r * 255 + n));
    d[i + 1] = Math.max(0, Math.min(255, base.g * 255 + n));
    d[i + 2] = Math.max(0, Math.min(255, base.b * 255 + n));
  }
  cCtx.putImageData(imgData, 0, 0);

  const nrm = document.createElement('canvas');
  nrm.width = size;
  nrm.height = size;
  const nCtx = nrm.getContext('2d')!;
  const nData = nCtx.createImageData(size, size);
  for (let i = 0; i < nData.data.length; i += 4) {
    nData.data[i] = 128 + (Math.random() - 0.5) * 54;
    nData.data[i + 1] = 128 + (Math.random() - 0.5) * 54;
    nData.data[i + 2] = 255;
    nData.data[i + 3] = 255;
  }
  nCtx.putImageData(nData, 0, 0);

  const map = new THREE.CanvasTexture(col);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat[0], repeat[1]);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const normalMap = new THREE.CanvasTexture(nrm);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(repeat[0], repeat[1]);

  const out = { map, normalMap };
  mapCache.set(key, out);
  return out;
}

/** Crisp 1:1 unstretched stainless steel centimeter ruler texture matched to exact 3D plane aspect ratio. */
export function getMetricRulerTexture(
  maxCm = 100,
  canvasW = 2048,
  canvasH = 160,
  padFrac = 0.03,
): THREE.CanvasTexture {
  const key = `ruler:${maxCm}:${canvasW}x${canvasH}:${padFrac}`;
  const hit = texCache.get(key);
  if (hit) return hit;

  const w = canvasW;
  const h = canvasH;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#f8fafc');
  grad.addColorStop(0.55, '#e2e8f0');
  grad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = Math.max(2, Math.round(h * 0.02));
  ctx.strokeRect(2, 2, w - 4, h - 4);

  const padX = Math.round(w * padFrac);
  const spanX = w - padX * 2;
  const stepMajor = maxCm > 60 ? 10 : 5;

  const tickMajor = Math.round(h * 0.34);
  const tickMid = Math.round(h * 0.23);
  const tickMinor = Math.round(h * 0.14);
  const fontPx = Math.round(h * 0.28);
  const labelY = tickMajor + Math.round(h * 0.09);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `700 ${fontPx}px "Google Sans", Arial, sans-serif`;

  for (let cm = 0; cm <= maxCm; cm++) {
    const x = padX + (cm / maxCm) * spanX;
    const isMajor = cm % stepMajor === 0;
    const isMid = !isMajor && cm % 5 === 0;
    const tickH = isMajor ? tickMajor : isMid ? tickMid : tickMinor;

    ctx.strokeStyle = isMajor ? '#0f172a' : '#475569';
    ctx.lineWidth = isMajor ? Math.max(3, Math.round(h * 0.02)) : Math.max(1.5, Math.round(h * 0.01));
    ctx.beginPath();
    ctx.moveTo(x, 3);
    ctx.lineTo(x, 3 + tickH);
    ctx.stroke();

    if (isMajor) {
      ctx.fillStyle = '#0f172a';
      ctx.fillText(`${cm}`, x, labelY);
    }
  }

  // Crisp unit badge in right margin so maxCm never clips
  ctx.textAlign = 'left';
  ctx.fillStyle = '#334155';
  ctx.font = `700 ${Math.round(fontPx * 0.78)}px "Google Sans", Arial, sans-serif`;
  ctx.fillText('cm', padX + spanX + Math.round(padX * 0.24), labelY + Math.round(fontPx * 0.14));

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  texCache.set(key, tex);
  return tex;
}

/** 360-degree laboratory circular protractor dial texture (outer annular degree bezel + clean inner stage). */
export function getFullProtractorTexture(): THREE.CanvasTexture {
  const key = 'protractor360_v2';
  const hit = texCache.get(key);
  if (hit) return hit;

  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const R = size * 0.48;

  // Clean porcelain-white inner drafting face
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, size, size);

  // Subtle brushed silver-slate outer degree bezel band (0.76R .. 1.0R) so inner circle never covers numbers
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.arc(cx, cy, R * 0.76, 0, Math.PI * 2, true);
  ctx.fillStyle = '#e2e8f0';
  ctx.fill();
  ctx.restore();

  // Crisp inner separator rings
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.76, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.6;
  for (const frac of [0.25, 0.5]) {
    ctx.beginPath();
    ctx.arc(cx, cy, R * frac, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Fine crosshair axes
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - R * 0.75, cy);
  ctx.lineTo(cx + R * 0.75, cy);
  ctx.moveTo(cx, cy - R * 0.75);
  ctx.lineTo(cx, cy + R * 0.75);
  ctx.stroke();

  // Degree ticks around 360° on the outer bezel (0° at +X, CCW positive)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 25px "Google Sans", Arial, sans-serif';

  for (let deg = 0; deg < 360; deg += 5) {
    const rad = (-deg * Math.PI) / 180;
    const isMajor = deg % 30 === 0;
    const isMid = deg % 15 === 0;
    const rOut = R * 0.99;
    const rIn = R * (isMajor ? 0.9 : isMid ? 0.93 : 0.96);

    ctx.strokeStyle = isMajor ? '#0f172a' : '#475569';
    ctx.lineWidth = isMajor ? 3 : 1.6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * rIn, cy + Math.sin(rad) * rIn);
    ctx.lineTo(cx + Math.cos(rad) * rOut, cy + Math.sin(rad) * rOut);
    ctx.stroke();

    if (isMajor) {
      const rTxt = R * 0.835;
      ctx.fillStyle = deg % 90 === 0 ? '#0369a1' : '#1e293b';
      ctx.fillText(`${deg}°`, cx + Math.cos(rad) * rTxt, cy + Math.sin(rad) * rTxt);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  texCache.set(key, tex);
  return tex;
}

/** Semi-circular 0-180° acrylic school protractor texture for 3D Measuring Tool. */
export function getSemiProtractorTexture(): THREE.CanvasTexture {
  const key = 'protractor180';
  const hit = texCache.get(key);
  if (hit) return hit;

  const w = 1024;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const cx = w / 2;
  const cy = h - 28;
  const R = w * 0.45;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
  ctx.beginPath();
  ctx.arc(cx, cy, R, Math.PI, 0, false);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.font = 'bold 24px "Google Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let deg = 0; deg <= 180; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % 30 === 0;
    const isMid = deg % 10 === 0;
    const rOut = R - 2;
    const rIn = R - (isMajor ? 36 : isMid ? 24 : 14);
    ctx.strokeStyle = isMajor ? '#0f172a' : '#0369a1';
    ctx.lineWidth = isMajor ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * rIn, cy - Math.sin(rad) * rIn);
    ctx.lineTo(cx + Math.cos(rad) * rOut, cy - Math.sin(rad) * rOut);
    ctx.stroke();

    if (isMajor) {
      ctx.fillStyle = '#0f172a';
      ctx.fillText(`${deg}°`, cx + Math.cos(rad) * (R - 58), cy - Math.sin(rad) * (R - 58));
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  texCache.set(key, tex);
  return tex;
}

/** Clean engineering drafting grid surface texture for 3D geometry boards. */
export function getDraftingBoardTexture(showGrid: boolean): THREE.CanvasTexture {
  const key = `draftboard:${showGrid ? 'grid' : 'plain'}`;
  const hit = texCache.get(key);
  if (hit) return hit;

  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, size, size);

  if (showGrid) {
    const minor = size / 32;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.2;
    for (let i = 0; i <= 32; i++) {
      const p = i * minor;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
    const major = size / 8;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 8; i++) {
      const p = i * major;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
    // Subtle coordinate center cross
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size / 2, size);
    ctx.moveTo(0, size / 2);
    ctx.lineTo(size, size / 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  texCache.set(key, tex);
  return tex;
}

/** Sunlit cobblestone paving texture for Garden Path diorama. */
export function getPavingStoneMaps() {
  const key = 'paving_stones';
  const hit = mapCache.get(key);
  if (hit) return hit;

  const size = 512;
  const col = document.createElement('canvas');
  col.width = size;
  col.height = size;
  const ctx = col.getContext('2d')!;
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 8;
  const bh = size / rows;
  const bw = size / cols;
  const palette = ['#d6cfc2', '#e2d9cb', '#c9c1b4', '#ddd5c7'];
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : bw * 0.5;
    for (let c = -1; c <= cols; c++) {
      ctx.fillStyle = palette[(r * 3 + c + 8) % palette.length];
      ctx.fillRect(c * bw + offset + 3, r * bh + 3, bw - 6, bh - 6);
    }
  }

  const map = new THREE.CanvasTexture(col);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 4);
  map.colorSpace = THREE.SRGBColorSpace;

  const norm = getGranularMaps('#94a3b8', 0.16, [4, 4]).normalMap;
  const out = { map, normalMap: norm };
  mapCache.set(key, out);
  return out;
}

/** Clean bicycle track asphalt with crisp centerline & shoulder stripes. */
export function getRoadAsphaltMaps(): THREE.CanvasTexture {
  const key = 'road_asphalt';
  const hit = texCache.get(key);
  if (hit) return hit;

  const w = 1024;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, w, h);

  // Subtle grain
  for (let i = 0; i < 3500; i++) {
    const shade = 65 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${shade},${shade + 6},${shade + 14})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }

  // White edge lines & dashed center
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 14, w, 8);
  ctx.fillRect(0, h - 22, w, 8);

  ctx.fillStyle = '#facc15';
  for (let x = 20; x < w; x += 96) {
    ctx.fillRect(x, h / 2 - 5, 54, 10);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  texCache.set(key, tex);
  return tex;
}

/** Seamless oven-baked mozzarella, tomato sauce peek-through & golden blistered cheese map. */
export function getPizzaCheeseMaps() {
  const key = 'pizza_cheese_seamless';
  const hit = mapCache.get(key);
  if (hit) return hit;

  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Rich warm tomato sauce base
  ctx.fillStyle = '#c83e26';
  ctx.fillRect(0, 0, size, size);

  // Deterministic pseudo-random helper so texture is stable across reloads
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Organic melted golden-ivory mozzarella blotches (tiled across edges)
  const drawWrappedBlob = (x: number, y: number, r: number, color: string) => {
    ctx.fillStyle = color;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 22 + rand() * 36;
    const palette = ['#f6d57a', '#f9e199', '#f2c85b', '#fae7af'];
    drawWrappedBlob(x, y, r, palette[i % palette.length]);
  }

  // Oven-toasted golden-brown cheese blisters & oregano flecks
  for (let i = 0; i < 110; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 4 + rand() * 11;
    drawWrappedBlob(x, y, r, i % 3 === 0 ? 'rgba(180, 95, 28, 0.52)' : 'rgba(217, 134, 42, 0.45)');
  }
  for (let i = 0; i < 220; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(45, 92, 38, 0.65)' : 'rgba(120, 53, 15, 0.45)';
    ctx.fillRect(x, y, 2.5, 2.5);
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(0.65, 0.65);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const normalMap = getGranularMaps('#94a3b8', 0.22, [2, 2]).normalMap;
  const out = { map, normalMap };
  mapCache.set(key, out);
  return out;
}

/** Oven-baked Neapolitan golden-brown cornicione crust texture with Maillard blistering. */
export function getPizzaCrustMaps() {
  const key = 'pizza_crust_baked';
  const hit = mapCache.get(key);
  if (hit) return hit;

  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#d99142';
  ctx.fillRect(0, 0, size, size);

  let seed = 8821;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 140; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 6 + rand() * 18;
    ctx.fillStyle =
      i % 4 === 0
        ? 'rgba(133, 68, 22, 0.45)'
        : i % 2 === 0
          ? 'rgba(234, 179, 104, 0.45)'
          : 'rgba(180, 102, 36, 0.4)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const normalMap = getGranularMaps('#94a3b8', 0.28, [4, 2]).normalMap;
  const out = { map, normalMap };
  mapCache.set(key, out);
  return out;
}

/** Crisp horology enamel clock dial texture with 60-minute railway track and bold 1-12 numerals. */
export function getClockDialTexture(): THREE.CanvasTexture {
  const key = 'clock_dial_12';
  const hit = texCache.get(key);
  if (hit) return hit;

  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const R = size * 0.47;

  // Warm ivory enamel dial face
  const grad = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.85, '#f8fafc');
  grad.addColorStop(1, '#e2e8f0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Outer railway minute track rings
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.96, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.89, 0, Math.PI * 2);
  ctx.stroke();

  // 60 minute ticks (bold at every 5-minute hour mark)
  for (let m = 0; m < 60; m++) {
    const a = -Math.PI * 0.5 + (m * Math.PI * 2) / 60;
    const isHour = m % 5 === 0;
    const isQuarter = m % 15 === 0;
    const rOut = R * 0.96;
    const rIn = R * (isQuarter ? 0.84 : isHour ? 0.86 : 0.91);

    ctx.strokeStyle = isHour ? '#0f172a' : '#64748b';
    ctx.lineWidth = isQuarter ? 7 : isHour ? 5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
    ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
    ctx.stroke();
  }

  // Bold 1-12 numerals
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let h = 1; h <= 12; h++) {
    const a = -Math.PI * 0.5 + (h * Math.PI * 2) / 12;
    const rNum = R * 0.72;
    const isQuarter = h % 3 === 0;
    ctx.font = `700 ${isQuarter ? 66 : 54}px "Google Sans", Arial, sans-serif`;
    ctx.fillStyle = isQuarter ? '#0f172a' : '#334155';
    ctx.fillText(`${h}`, cx + Math.cos(a) * rNum, cy + Math.sin(a) * rNum);
  }

  // Subtle brand inscription
  ctx.font = '600 24px "Google Sans", Arial, sans-serif';
  ctx.fillStyle = '#64748b';
  ctx.fillText('SIRKELLAB', cx, cy - R * 0.34);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  texCache.set(key, tex);
  return tex;
}
