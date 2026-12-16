import * as THREE from 'three';

/* ============================================================================
 * Canvas-generated textures (no network): cloud puff, sun glow, sun rays,
 * soft radial fade, shoreline foam, sky backdrop and printed graduations.
 * Each is created lazily once and shared.
 * ========================================================================== */

const cache = new Map<string, THREE.Texture>();

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function once<T extends THREE.Texture>(key: string, make: () => T): T {
  const hit = cache.get(key);
  if (hit) return hit as T;
  const t = make();
  cache.set(key, t);
  return t;
}

/** Deterministic PRNG so generated textures look identical each load. */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

/** Soft cumulus puff: many overlapping radial blobs → fluffy alpha sprite. */
export function cloudPuffTexture() {
  return once('puff', () => {
    const S = 256;
    const [c, g] = canvas(S, S);
    const r = rng(7);
    g.clearRect(0, 0, S, S);
    // cauliflower cumulus: a dense core plus crisp-edged round lobes
    for (let i = 0; i < 34; i++) {
      const a = r() * Math.PI * 2;
      const d = Math.pow(r(), 0.9) * S * 0.2;
      const x = S / 2 + Math.cos(a) * d;
      const y = S / 2 + Math.sin(a) * d * 0.8 - S * 0.02;
      const rad = S * (0.07 + r() * 0.11);
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      const al = 0.55 + r() * 0.35;
      grd.addColorStop(0, `rgba(255,255,255,${al})`);
      grd.addColorStop(0.62, `rgba(255,255,255,${al * 0.8})`);
      grd.addColorStop(0.86, `rgba(255,255,255,${al * 0.25})`);
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.beginPath();
      g.arc(x, y, rad, 0, Math.PI * 2);
      g.fill();
    }
    // overall soft falloff mask
    g.globalCompositeOperation = 'destination-in';
    const m = g.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S * 0.5);
    m.addColorStop(0, 'rgba(0,0,0,1)');
    m.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = m;
    g.fillRect(0, 0, S, S);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

/** Warm radial glow for the sun halo (additive). */
export function sunGlowTexture() {
  return once('sunglow', () => {
    const S = 256;
    const [c, g] = canvas(S, S);
    const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    grd.addColorStop(0, 'rgba(255,246,210,1)');
    grd.addColorStop(0.14, 'rgba(255,214,120,0.9)');
    grd.addColorStop(0.32, 'rgba(255,178,70,0.38)');
    grd.addColorStop(0.62, 'rgba(255,160,60,0.1)');
    grd.addColorStop(1, 'rgba(255,160,60,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

/** Soft star-burst light rays around the sun. */
export function sunRaysTexture() {
  return once('sunrays', () => {
    const S = 512;
    const [c, g] = canvas(S, S);
    const r = rng(19);
    g.translate(S / 2, S / 2);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 + r() * 0.08;
      const len = S * (0.3 + r() * 0.2);
      const wid = 0.03 + r() * 0.05;
      g.save();
      g.rotate(a);
      const grd = g.createLinearGradient(0, 0, len, 0);
      grd.addColorStop(0, 'rgba(255,240,200,0.35)');
      grd.addColorStop(1, 'rgba(255,240,200,0)');
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(len, -len * wid);
      g.lineTo(len, len * wid);
      g.closePath();
      g.fill();
      g.restore();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

/** White centre → transparent edge (alpha map for the studio floor). */
export function radialFadeTexture() {
  return once('radial', () => {
    const S = 256;
    const [c, g] = canvas(S, S);
    const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    grd.addColorStop(0, '#ffffff');
    grd.addColorStop(0.35, '#ffffff');
    grd.addColorStop(0.75, '#5a5a5a');
    grd.addColorStop(1, '#000000');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
    return new THREE.CanvasTexture(c);
  });
}

/** Light sky backdrop: soft blue top → hazy warm paper horizon. */
export function skyBackdropTexture() {
  return once('sky', () => {
    const [c, g] = canvas(16, 512);
    const grd = g.createLinearGradient(0, 0, 0, 512);
    grd.addColorStop(0, '#a9cfe9');
    grd.addColorStop(0.38, '#cfe4f1');
    grd.addColorStop(0.66, '#ecf1f1');
    grd.addColorStop(0.84, '#f3efe6');
    grd.addColorStop(1, '#ede6da');
    g.fillStyle = grd;
    g.fillRect(0, 0, 16, 512);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

/** Foam streak noise (alpha) for shorelines and splash rings. */
export function foamTexture() {
  return once('foam', () => {
    const W = 512;
    const H = 64;
    const [c, g] = canvas(W, H);
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);
    const r = rng(31);
    for (let i = 0; i < 520; i++) {
      const x = r() * W;
      const y = H * (0.25 + r() * 0.5);
      const rad = 1.5 + r() * 6;
      const al = 0.25 + r() * 0.6;
      g.fillStyle = `rgba(255,255,255,${al})`;
      g.beginPath();
      g.ellipse(x, y, rad * 2.2, rad, 0, 0, Math.PI * 2);
      g.fill();
    }
    // fade top & bottom edges
    const fade = g.createLinearGradient(0, 0, 0, H);
    fade.addColorStop(0, 'rgba(0,0,0,1)');
    fade.addColorStop(0.3, 'rgba(0,0,0,0)');
    fade.addColorStop(0.7, 'rgba(0,0,0,0)');
    fade.addColorStop(1, 'rgba(0,0,0,1)');
    g.fillStyle = fade;
    g.fillRect(0, 0, W, H);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  });
}

/** Printed measuring-cylinder graduations (white ticks + labels) on transparent. */
export function graduationTexture(maxMl: number, majorStep: number, minorStep: number) {
  return once(`grad-${maxMl}-${majorStep}-${minorStep}`, () => {
    const W = 256;
    const H = 1024;
    const [c, g] = canvas(W, H);
    g.clearRect(0, 0, W, H);
    const pad = 6;
    const usable = H - pad * 2;
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    g.font = 'bold 34px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    g.textBaseline = 'middle';
    for (let ml = 0; ml <= maxMl + 1e-6; ml += minorStep) {
      const y = H - pad - (ml / maxMl) * usable;
      const major = Math.abs(ml / majorStep - Math.round(ml / majorStep)) < 1e-6;
      g.fillRect(8, y - (major ? 2.5 : 1.2), major ? 92 : 46, major ? 5 : 2.4);
      if (major && ml > 0) g.fillText(`${Math.round(ml)}`, 110, y);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  });
}
