import * as THREE from 'three';

/* -------------------------------------------------------------------------------------------------
 * Procedural tissue textures (tileable in U) + wet-tissue PBR materials for the 3D torso model.
 * Everything is generated once per page (module-level cache) from seeded noise on a canvas.
 * ----------------------------------------------------------------------------------------------- */

export type TissueKind = 'lung' | 'liver' | 'kidney' | 'muscle' | 'smooth' | 'skin';

interface TissueTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

const SIZE = 512;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Periodic 2D value noise: tiles exactly over [0, period). */
class PeriodicNoise {
  private readonly perm = new Uint8Array(512);
  private readonly vals = new Float32Array(256);

  constructor(seed: number) {
    const rnd = mulberry32(seed);
    const p = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [p[i], p[j]] = [p[j], p[i]];
    }
    for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255];
    for (let i = 0; i < 256; i++) this.vals[i] = rnd();
  }

  private lattice(ix: number, iy: number) {
    return this.vals[this.perm[(this.perm[ix & 255] + iy) & 255]];
  }

  noise(x: number, y: number, px: number, py: number) {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const ix0 = ((x0 % px) + px) % px;
    const iy0 = ((y0 % py) + py) % py;
    const ix1 = (ix0 + 1) % px;
    const iy1 = (iy0 + 1) % py;
    const a = this.lattice(ix0, iy0);
    const b = this.lattice(ix1, iy0);
    const c = this.lattice(ix0, iy1);
    const d = this.lattice(ix1, iy1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  /** fBm over normalised coords u,v in [0,1); base period in cells. */
  fbm(u: number, v: number, periodX: number, periodY: number, octaves: number) {
    let sum = 0;
    let amp = 0.5;
    let norm = 0;
    let px = periodX;
    let py = periodY;
    for (let o = 0; o < octaves; o++) {
      sum += amp * this.noise(u * px, v * py, px, py);
      norm += amp;
      amp *= 0.5;
      px *= 2;
      py *= 2;
    }
    return sum / norm;
  }
}

/** Tileable Worley (cellular) noise, returns F1 and F2 distances in cell units. */
function makeWorley(cells: number, seed: number) {
  const rnd = mulberry32(seed);
  const pts = new Float32Array(cells * cells * 2);
  for (let i = 0; i < cells * cells; i++) {
    pts[i * 2] = 0.12 + rnd() * 0.76;
    pts[i * 2 + 1] = 0.12 + rnd() * 0.76;
  }
  return (u: number, v: number): [number, number] => {
    const x = u * cells;
    const y = v * cells;
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    let f1 = 9;
    let f2 = 9;
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        const gx = cx + ox;
        const gy = cy + oy;
        const wx = ((gx % cells) + cells) % cells;
        const wy = ((gy % cells) + cells) % cells;
        const k = (wy * cells + wx) * 2;
        const dx = gx + pts[k] - x;
        const dy = gy + pts[k + 1] - y;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < f1) {
          f2 = f1;
          f1 = d;
        } else if (d < f2) {
          f2 = d;
        }
      }
    }
    return [f1, f2];
  };
}

/** Draws branching vessel networks (white on black, tileable) and returns the mask as 0..1 floats. */
function veinMask(seed: number, trunks: number, maxWidth: number, branchiness: number): Float32Array {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const rnd = mulberry32(seed);

  const segment = (x0: number, y0: number, x1: number, y1: number, w: number, alpha: number) => {
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    ctx.lineWidth = w;
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        ctx.beginPath();
        ctx.moveTo(x0 + ox * SIZE, y0 + oy * SIZE);
        ctx.lineTo(x1 + ox * SIZE, y1 + oy * SIZE);
        ctx.stroke();
      }
    }
  };

  const grow = (x: number, y: number, angle: number, width: number, steps: number, depth: number) => {
    let a = angle;
    let w = width;
    let px = x;
    let py = y;
    for (let s = 0; s < steps && w > 0.35; s++) {
      a += (rnd() - 0.5) * 0.55;
      const len = 5 + rnd() * 9;
      const nx = px + Math.cos(a) * len;
      const ny = py + Math.sin(a) * len;
      segment(px, py, nx, ny, w, Math.min(1, 0.35 + w * 0.3));
      px = nx;
      py = ny;
      w *= 0.975;
      if (depth < 4 && rnd() < branchiness) {
        grow(px, py, a + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.6), w * 0.68, Math.floor(steps * 0.6), depth + 1);
      }
    }
  };

  for (let t = 0; t < trunks; t++) {
    grow(rnd() * SIZE, rnd() * SIZE, rnd() * Math.PI * 2, maxWidth * (0.55 + rnd() * 0.45), 34 + Math.floor(rnd() * 26), 0);
  }

  // soft blur pass for anti-aliased, slightly sub-surface looking vessels
  const blurred = document.createElement('canvas');
  blurred.width = SIZE;
  blurred.height = SIZE;
  const bctx = blurred.getContext('2d')!;
  bctx.filter = 'blur(0.8px)';
  bctx.drawImage(canvas, 0, 0);
  const data = bctx.getImageData(0, 0, SIZE, SIZE).data;
  const out = new Float32Array(SIZE * SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) out[i] = data[i * 4] / 255;
  return out;
}

interface KindSpec {
  seed: number;
  build: (
    u: number,
    v: number,
    vein: number,
    noise: PeriodicNoise,
  ) => { r: number; g: number; b: number; h: number; rough: number };
  veins: [number, number, number] | null; // trunks, width, branchiness
  worley?: (u: number, v: number) => [number, number];
  normalStrength: number;
}

const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

function specFor(kind: TissueKind): KindSpec {
  switch (kind) {
    case 'lung': {
      const worley = makeWorley(14, 101);
      const fine = makeWorley(42, 202);
      return {
        seed: 11,
        veins: [9, 2.4, 0.16],
        normalStrength: 2.4,
        build: (u, v, vein, n) => {
          const [f1, f2] = worley(u, v);
          const [g1, g2] = fine(u, v);
          const edge = 1 - smooth(0.0, 0.09, f2 - f1);
          const fineEdge = 1 - smooth(0.0, 0.12, g2 - g1);
          const mott = n.fbm(u, v, 6, 6, 5);
          const speck = n.fbm(u + 0.37, v + 0.11, 48, 48, 2) > 0.74 ? 1 : 0;
          let k = 0.86 + mott * 0.2 - edge * 0.2 - fineEdge * 0.06 - speck * 0.22;
          k -= vein * 0.12;
          return {
            r: k * (1 - vein * 0.05),
            g: k * (1 - edge * 0.06 - vein * 0.28),
            b: k * (1 + edge * 0.05 - vein * 0.06),
            h: (1 - Math.min(1, f1 * 1.5)) * 0.55 + (1 - Math.min(1, g1 * 1.4)) * 0.2 + mott * 0.3 - edge * 0.25,
            rough: 0.42 + edge * 0.14 + mott * 0.1,
          };
        },
      };
    }
    case 'liver': {
      const lob = makeWorley(30, 303);
      return {
        seed: 23,
        veins: [6, 2.0, 0.12],
        normalStrength: 1.3,
        build: (u, v, vein, n) => {
          const [f1, f2] = lob(u, v);
          const edge = 1 - smooth(0.0, 0.1, f2 - f1);
          const mott = n.fbm(u, v, 5, 5, 5);
          const k = 0.84 + mott * 0.26 - edge * 0.08 - vein * 0.18;
          return {
            r: k,
            g: k * (1 - vein * 0.18 + edge * 0.02),
            b: k * (1 + vein * 0.2),
            h: mott * 0.6 + (1 - Math.min(1, f1)) * 0.25 + vein * 0.25,
            rough: 0.3 + mott * 0.14 + edge * 0.06,
          };
        },
      };
    }
    case 'kidney':
      return {
        seed: 37,
        veins: [11, 2.6, 0.2],
        normalStrength: 1.6,
        build: (u, v, vein, n) => {
          const mott = n.fbm(u, v, 6, 4, 5);
          const k = 0.85 + mott * 0.22 - vein * 0.26;
          return {
            r: k * (1 + vein * 0.05),
            g: k * (1 - vein * 0.25),
            b: k * (1 + vein * 0.22),
            h: mott * 0.55 + vein * 0.5,
            rough: 0.3 + mott * 0.16 - vein * 0.06,
          };
        },
      };
    case 'muscle':
      return {
        seed: 41,
        veins: [8, 2.2, 0.18],
        normalStrength: 2.0,
        build: (u, v, vein, n) => {
          const fib = n.fbm(u, v, 48, 4, 3);
          const mott = n.fbm(u, v, 5, 5, 4);
          const k = 0.84 + mott * 0.16 + fib * 0.1 - vein * 0.22;
          return {
            r: k,
            g: k * (1 - vein * 0.2),
            b: k * (1 + vein * 0.18),
            h: fib * 0.7 + mott * 0.25 + vein * 0.4,
            rough: 0.34 + fib * 0.12,
          };
        },
      };
    case 'skin':
      return {
        seed: 53,
        veins: null,
        normalStrength: 1.2,
        build: (u, v, _vein, n) => {
          const pores = n.fbm(u, v, 96, 96, 2);
          const mott = n.fbm(u, v, 6, 6, 4);
          const k = 0.92 + mott * 0.1;
          return { r: k, g: k, b: k, h: pores * 0.8 + mott * 0.2, rough: 0.42 + pores * 0.12 };
        },
      };
    case 'smooth':
    default:
      return {
        seed: 67,
        veins: [5, 1.6, 0.12],
        normalStrength: 1.0,
        build: (u, v, vein, n) => {
          const mott = n.fbm(u, v, 8, 4, 4);
          const k = 0.88 + mott * 0.16 - vein * 0.15;
          return { r: k, g: k * (1 - vein * 0.15), b: k * (1 + vein * 0.12), h: mott * 0.5 + vein * 0.4, rough: 0.3 + mott * 0.12 };
        },
      };
  }
}

const textureCache = new Map<TissueKind, TissueTextureSet>();

function toTexture(canvas: HTMLCanvasElement, srgb: boolean) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function getTissueTextures(kind: TissueKind): TissueTextureSet {
  const cached = textureCache.get(kind);
  if (cached) return cached;

  const spec = specFor(kind);
  const noise = new PeriodicNoise(spec.seed);
  const vein = spec.veins ? veinMask(spec.seed * 7 + 3, spec.veins[0], spec.veins[1], spec.veins[2]) : null;

  const N = SIZE * SIZE;
  const height = new Float32Array(N);
  const colorCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  const normalCanvas = document.createElement('canvas');
  for (const c of [colorCanvas, roughCanvas, normalCanvas]) {
    c.width = SIZE;
    c.height = SIZE;
  }
  const cctx = colorCanvas.getContext('2d')!;
  const rctx = roughCanvas.getContext('2d')!;
  const nctx = normalCanvas.getContext('2d')!;
  const cImg = cctx.createImageData(SIZE, SIZE);
  const rImg = rctx.createImageData(SIZE, SIZE);
  const nImg = nctx.createImageData(SIZE, SIZE);

  for (let j = 0; j < SIZE; j++) {
    for (let i = 0; i < SIZE; i++) {
      const idx = j * SIZE + i;
      const s = spec.build(i / SIZE, j / SIZE, vein ? vein[idx] : 0, noise);
      height[idx] = s.h;
      const o = idx * 4;
      cImg.data[o] = Math.max(0, Math.min(255, s.r * 255));
      cImg.data[o + 1] = Math.max(0, Math.min(255, s.g * 255));
      cImg.data[o + 2] = Math.max(0, Math.min(255, s.b * 255));
      cImg.data[o + 3] = 255;
      const rv = Math.max(0, Math.min(255, s.rough * 255));
      rImg.data[o] = rv;
      rImg.data[o + 1] = rv;
      rImg.data[o + 2] = rv;
      rImg.data[o + 3] = 255;
    }
  }

  const k = spec.normalStrength;
  for (let j = 0; j < SIZE; j++) {
    const jm = ((j - 1 + SIZE) % SIZE) * SIZE;
    const jp = ((j + 1) % SIZE) * SIZE;
    const jr = j * SIZE;
    for (let i = 0; i < SIZE; i++) {
      const im = (i - 1 + SIZE) % SIZE;
      const ip = (i + 1) % SIZE;
      const dx = (height[jr + ip] - height[jr + im]) * k;
      const dy = (height[jp + i] - height[jm + i]) * k;
      const len = Math.sqrt(dx * dx + dy * dy + 1);
      const o = (jr + i) * 4;
      nImg.data[o] = ((-dx / len) * 0.5 + 0.5) * 255;
      nImg.data[o + 1] = ((dy / len) * 0.5 + 0.5) * 255;
      nImg.data[o + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      nImg.data[o + 3] = 255;
    }
  }

  cctx.putImageData(cImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);
  nctx.putImageData(nImg, 0, 0);

  const set: TissueTextureSet = {
    map: toTexture(colorCanvas, true),
    normalMap: toTexture(normalCanvas, false),
    roughnessMap: toTexture(roughCanvas, false),
  };
  textureCache.set(kind, set);
  return set;
}

/* -------------------------------------------------------------------------------------------------
 * Materials
 * ----------------------------------------------------------------------------------------------- */

export type TorsoPickId = 'paru_paru' | 'hati' | 'ginjal' | 'ureter' | 'kandung_kemih' | 'uretra' | 'kulit';
export type TorsoTag = 'urine' | 'gas' | 'empedu' | 'keringat';

export interface TissueUniforms {
  uRim: { value: number };
  uRimColor: { value: THREE.Color };
  uXray: { value: number };
  uXrayColor: { value: THREE.Color };
}

export interface TissueUserData {
  pick: TorsoPickId | null;
  tag: TorsoTag;
  baseOpacity: number;
  uniforms: TissueUniforms;
  opacity: number; // damped filter opacity
  highlight: number; // damped highlight
}

export interface TissueOptions {
  kind: TissueKind;
  color: string;
  pick: TorsoPickId | null;
  tag: TorsoTag;
  repeat?: [number, number];
  roughness?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  sheen?: number;
  sheenColor?: string;
  normalScale?: number;
  emissive?: string;
  emissiveIntensity?: number;
  baseOpacity?: number;
  specularIntensity?: number;
}

export const HIGHLIGHT_COLOR = new THREE.Color('#5cc8ff');
export const XRAY_COLOR = new THREE.Color('#7cc8ff');

/**
 * Wet organic tissue: physical material with clearcoat film, sheen, procedural detail maps,
 * plus an injected fresnel rim used for selection highlight and the x-ray ghost look.
 */
export function makeTissueMaterial(opts: TissueOptions): THREE.MeshPhysicalMaterial {
  const tex = getTissueTextures(opts.kind);
  const repeat = opts.repeat ?? [2, 2];
  const clone = (t: THREE.Texture) => {
    const c = t.clone();
    c.repeat.set(repeat[0], repeat[1]);
    c.needsUpdate = true;
    return c;
  };

  const mat = new THREE.MeshPhysicalMaterial({
    color: opts.color,
    map: clone(tex.map),
    normalMap: clone(tex.normalMap),
    normalScale: new THREE.Vector2(opts.normalScale ?? 0.6, opts.normalScale ?? 0.6),
    roughnessMap: clone(tex.roughnessMap),
    roughness: opts.roughness ?? 1,
    metalness: 0,
    clearcoat: opts.clearcoat ?? 0.8,
    clearcoatRoughness: opts.clearcoatRoughness ?? 0.12,
    sheen: opts.sheen ?? 0.35,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(opts.sheenColor ?? '#ffd6d0'),
    specularIntensity: opts.specularIntensity ?? 0.7,
    emissive: new THREE.Color(opts.emissive ?? '#000000'),
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: true,
    opacity: opts.baseOpacity ?? 1,
    depthWrite: true,
  });

  const uniforms: TissueUniforms = {
    uRim: { value: 0 },
    uRimColor: { value: HIGHLIGHT_COLOR.clone() },
    uXray: { value: 0 },
    uXrayColor: { value: XRAY_COLOR.clone() },
  };

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        `uniform float uRim;
uniform vec3 uRimColor;
uniform float uXray;
uniform vec3 uXrayColor;
void main() {`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
float torsoFres = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 2.2);
totalEmissiveRadiance += uRimColor * uRim * (0.05 + 0.5 * torsoFres);
totalEmissiveRadiance += uXrayColor * uXray * (0.04 + 0.32 * torsoFres);`,
      )
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
gl_FragColor.a *= mix(1.0, 0.42 + 0.5 * torsoFres, uXray);`,
      );
  };
  mat.customProgramCacheKey = () => 'torso-tissue-v1';

  const ud: TissueUserData = {
    pick: opts.pick,
    tag: opts.tag,
    baseOpacity: opts.baseOpacity ?? 1,
    uniforms,
    opacity: 1,
    highlight: 0,
  };
  mat.userData = ud as unknown as Record<string, unknown>;
  return mat;
}

export interface ShellUniforms {
  uCoreAlpha: { value: number };
  uRimAlpha: { value: number };
  uFresPow: { value: number };
  uRimColor: { value: THREE.Color };
  uRimMix: { value: number };
  uSpecAlpha: { value: number };
  uHighlight: { value: number };
}

/** Translucent ghost-skin shell: fresnel alpha, sheen and specular glints, x-ray capable. */
export function makeShellMaterial(): { material: THREE.MeshPhysicalMaterial; uniforms: ShellUniforms } {
  const tex = getTissueTextures('skin');
  const normal = tex.normalMap.clone();
  normal.repeat.set(4, 6);
  normal.needsUpdate = true;
  const material = new THREE.MeshPhysicalMaterial({
    color: '#f2c9b1',
    roughness: 0.38,
    metalness: 0,
    normalMap: normal,
    normalScale: new THREE.Vector2(0.25, 0.25),
    clearcoat: 0.35,
    clearcoatRoughness: 0.25,
    sheen: 0.8,
    sheenRoughness: 0.4,
    sheenColor: new THREE.Color('#ffe2d2'),
    specularIntensity: 0.6,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const uniforms: ShellUniforms = {
    uCoreAlpha: { value: 0.1 },
    uRimAlpha: { value: 0.65 },
    uFresPow: { value: 2.2 },
    uRimColor: { value: new THREE.Color('#ffd9c4') },
    uRimMix: { value: 0.25 },
    uSpecAlpha: { value: 0.5 },
    uHighlight: { value: 0 },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        `uniform float uCoreAlpha;
uniform float uRimAlpha;
uniform float uFresPow;
uniform vec3 uRimColor;
uniform float uRimMix;
uniform float uSpecAlpha;
uniform float uHighlight;
void main() {`,
      )
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
float shellFres = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), uFresPow);
gl_FragColor.rgb = mix(gl_FragColor.rgb, uRimColor, clamp(shellFres * uRimMix + uHighlight * 0.25 * shellFres, 0.0, 1.0));
float shellSpec = dot(reflectedLight.directSpecular, vec3(0.2126, 0.7152, 0.0722));
gl_FragColor.a = clamp(mix(uCoreAlpha, uRimAlpha, shellFres) + shellSpec * uSpecAlpha + uHighlight * 0.12 * shellFres, 0.0, 1.0);`,
      );
  };
  material.customProgramCacheKey = () => 'torso-shell-v1';
  return { material, uniforms };
}
