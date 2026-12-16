import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { RoundedBox, Text, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { getBrushedMetalMaps, getGranularMaps } from '../pbr/textures';
import { RubberMaterial } from '../labMaterials';

/* ============================================================================
 * Modul 3 Bidang Miring — realistic PBR models for the inclined-plane station:
 *   papan_truk   : aluminium loading ramp onto a light truck, slatted crate sliding up
 *   jalan_gunung : mountain diorama with a spiral asphalt road and a small car
 *   kapak_baji   : forged splitting axe driving into a log on a chopping block
 *   sekrup       : stainless lead screw turned by a crank, brass nut climbing it
 * All models stand on y = 0 (turntable deck) inside |x|,|z| < ~2.6.
 * Kinematics: the scene's useFrame calls poseSplitter / poseScrew / poseMountainCar
 * and moves the crate along the ramp (crateRef.position.x in -1.05 … 0.9).
 * ========================================================================== */

type V3 = [number, number, number];
const TAU = Math.PI * 2;
const smooth = THREE.MathUtils.smoothstep;

/* ------------------------------------------------------------------ */
/* Procedural noise & canvas textures                                  */
/* ------------------------------------------------------------------ */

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

function hash2(ix: number, iy: number, seed: number) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 982451653)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Periodic value noise (period px, py lattice cells) so canvas textures tile seamlessly. */
function pnoise(x: number, y: number, px: number, py: number, seed: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const w = (i: number, p: number) => ((i % p) + p) % p;
  const x0 = w(ix, px);
  const x1 = w(ix + 1, px);
  const y0 = w(iy, py);
  const y1 = w(iy + 1, py);
  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function pfbm(x: number, y: number, px: number, py: number, seed: number, oct = 4) {
  let s = 0;
  let amp = 0.5;
  let norm = 0;
  let f = 1;
  for (let i = 0; i < oct; i++) {
    s += amp * pnoise(x * f, y * f, px * f, py * f, seed + i * 31);
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return s / norm;
}

const NO_PERIOD = 1 << 20;
const fbm = (x: number, y: number, seed: number, oct = 4) => pfbm(x, y, NO_PERIOD, NO_PERIOD, seed, oct);

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  return { canvas, ctx };
}

function toTex(canvas: HTMLCanvasElement, srgb: boolean, wrap = true) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

function normalCanvas(h: Float32Array, w: number, hh: number, strength: number, wrap: boolean) {
  const { canvas, ctx } = makeCanvas(w, hh);
  const img = ctx.createImageData(w, hh);
  const at = (x: number, y: number) => {
    if (wrap) {
      x = (x + w) % w;
      y = (y + hh) % hh;
    } else {
      x = Math.min(w - 1, Math.max(0, x));
      y = Math.min(hh - 1, Math.max(0, y));
    }
    return h[y * w + x];
  };
  for (let y = 0; y < hh; y++) {
    for (let x = 0; x < w; x++) {
      const nx = -(at(x + 1, y) - at(x - 1, y)) * strength;
      const ny = (at(x, y + 1) - at(x, y - 1)) * strength;
      const len = Math.hypot(nx, ny, 1);
      const i = (y * w + x) * 4;
      img.data[i] = (nx / len * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny / len * 0.5 + 0.5) * 255;
      img.data[i + 2] = (1 / len * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

interface Maps {
  map: THREE.Texture;
  normal: THREE.Texture;
}

const texCache = new Map<string, unknown>();
function cached<T>(key: string, make: () => T): T {
  if (!texCache.has(key)) texCache.set(key, make());
  return texCache.get(key) as T;
}

/** Albedo + height painted per pixel; out = [r, g, b (0..255), height (0..1)]. */
function proceduralMaps(
  w: number,
  h: number,
  strength: number,
  wrap: boolean,
  fn: (x: number, y: number, out: number[]) => void,
): Maps {
  const { canvas, ctx } = makeCanvas(w, h);
  const img = ctx.createImageData(w, h);
  const height = new Float32Array(w * h);
  const out = [0, 0, 0, 0];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      fn(x, y, out);
      const i = y * w + x;
      img.data[i * 4] = out[0];
      img.data[i * 4 + 1] = out[1];
      img.data[i * 4 + 2] = out[2];
      img.data[i * 4 + 3] = 255;
      height[i] = out[3];
    }
  }
  ctx.putImageData(img, 0, 0);
  return { map: toTex(canvas, true, wrap), normal: toTex(normalCanvas(height, w, h, strength, wrap), false, wrap) };
}

/** Diamond (lozenge) aluminium tread plate, alternating ±45° bosses. */
function treadPlateNormal() {
  return cached('incline:tread', () => {
    const S = 256;
    const C = 32;
    const rand = mulberry32(77);
    const h = new Float32Array(S * S);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const d = (Math.floor(x / C) + Math.floor(y / C)) % 2 === 0 ? 1 : -1;
        const lx = (x % C) - C / 2 + 0.5;
        const ly = (y % C) - C / 2 + 0.5;
        const a = (lx + d * ly) * Math.SQRT1_2;
        const b = (ly - d * lx) * Math.SQRT1_2;
        const e = (a / 12) ** 2 + (b / 3.4) ** 2;
        h[y * S + x] = (e < 1 ? Math.min(1, Math.sqrt(1 - e) * 1.6) : 0) + rand() * 0.03;
      }
    }
    return toTex(normalCanvas(h, S, S, 2.2, true), false);
  });
}

function stripeTexture(a: string, b: string) {
  return cached(`incline:stripe:${a}:${b}`, () => {
    const { canvas, ctx } = makeCanvas(256, 32);
    ctx.fillStyle = a;
    ctx.fillRect(0, 0, 256, 32);
    ctx.fillStyle = b;
    for (let x = -32; x < 288; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 32);
      ctx.lineTo(x + 16, 32);
      ctx.lineTo(x + 32, 0);
      ctx.lineTo(x + 16, 0);
      ctx.closePath();
      ctx.fill();
    }
    return toTex(canvas, true);
  });
}

/** Asphalt with aggregate, polished wheel tracks, worn white edge lines and a dashed centre line. */
function asphaltMaps() {
  return cached('incline:asphalt', () => {
    const W = 512;
    const H = 128;
    const rand = mulberry32(9);
    return proceduralMaps(W, H, 1.6, true, (x, y, o) => {
      const u = x / W;
      const v = y / H;
      const grit = rand();
      const blot = pfbm(u * 8, v * 2, 8, 2, 5, 3);
      let g = 50 + blot * 26 + (grit > 0.93 ? 40 * rand() : grit * 10);
      g -= (Math.exp(-(((v - 0.3) / 0.06) ** 2)) + Math.exp(-(((v - 0.7) / 0.06) ** 2))) * 7;
      let r = g;
      let gg = g;
      let b = g + 3;
      let hgt = grit * 0.5 + blot * 0.3;
      const wear = pfbm(u * 32, v * 8, 32, 8, 11, 3);
      const edge = (v > 0.055 && v < 0.095) || (v > 0.905 && v < 0.945);
      const dash = v > 0.482 && v < 0.518 && u % 0.5 < 0.28;
      if ((edge || dash) && wear > 0.3) {
        const k = 0.8 + 0.2 * wear;
        r = 232 * k;
        gg = 230 * k;
        b = 218 * k;
        hgt += 0.25;
      }
      o[0] = r;
      o[1] = gg;
      o[2] = b;
      o[3] = hgt;
    });
  });
}

/** Rubble-masonry retaining wall: staggered stones with recessed mortar. */
function stoneWallMaps() {
  return cached('incline:stone', () => {
    const W = 256;
    const H = 128;
    const ROWS = 8;
    const RH = H / ROWS;
    const rand = mulberry32(21);
    const rows = Array.from({ length: ROWS }, () => {
      const breaks = [0];
      let x = 0;
      while (x < W) {
        x += 18 + rand() * 26;
        breaks.push(Math.min(W, x));
      }
      if (breaks.length > 2 && W - breaks[breaks.length - 2] < 12) breaks.splice(breaks.length - 2, 1);
      breaks[breaks.length - 1] = W;
      return { breaks, tones: breaks.map(() => rand()), shift: Math.floor(rand() * W) };
    });
    return proceduralMaps(W, H, 2.4, true, (x, y, o) => {
      const ri = Math.floor(y / RH);
      const row = rows[ri];
      const xs = (x + row.shift + 0.5) % W;
      let k = 0;
      while (row.breaks[k + 1] <= xs) k++;
      const dx = Math.min(xs - row.breaks[k], row.breaks[k + 1] - xs);
      const dy = Math.min(y + 0.5 - ri * RH, (ri + 1) * RH - y - 0.5);
      const bev = Math.min(1, Math.min(dx, dy) / 3.5);
      const n = pfbm(x / 16, y / 16, 16, 8, 3, 3);
      const tone = row.tones[k];
      if (bev < 0.3) {
        const m = 78 + n * 20;
        o[0] = m;
        o[1] = m - 3;
        o[2] = m - 8;
        o[3] = bev * 0.5;
      } else {
        const l = 0.72 + tone * 0.34 + (n - 0.5) * 0.22;
        const warm = tone > 0.55 ? 1 : 0;
        o[0] = (138 + warm * 6) * l;
        o[1] = (134 - warm * 6) * l;
        o[2] = (126 - warm * 18) * l;
        o[3] = 0.5 + bev * 0.3 + n * 0.25;
      }
    });
  });
}

/** Deeply furrowed bark with lichen patches (tiles around a log). */
function barkMaps() {
  return cached('incline:bark', () =>
    proceduralMaps(256, 256, 3.2, true, (x, y, o) => {
      const u = x / 256;
      const v = y / 256;
      const n = pfbm(u * 10, v * 3, 10, 3, 3, 4);
      const ridge = 1 - Math.abs(2 * n - 1);
      const plates = pfbm(u * 6, v * 12, 6, 12, 8, 3);
      const h = Math.pow(ridge, 1.5) * 0.8 + plates * 0.2;
      const lichen = pfbm(u * 5, v * 5, 5, 5, 13, 3);
      let r = 44 + h * 70;
      let g = 32 + h * 60;
      let b = 24 + h * 52;
      if (lichen > 0.66 && ridge > 0.4) {
        const k = Math.min(1, (lichen - 0.66) * 6);
        r += (132 - r) * k;
        g += (140 - g) * k;
        b += (112 - b) * k;
      }
      o[0] = r;
      o[1] = g;
      o[2] = b;
      o[3] = h;
    }),
  );
}

/** Sawn end grain: growth rings, heartwood/sapwood, bark rim, drying checks and a pith. */
function endGrainMaps() {
  return cached('incline:endgrain', () => {
    const S = 512;
    const rand = mulberry32(5);
    const checks = Array.from({ length: 5 }, () => ({ a: rand() * TAU - Math.PI, len: 0.45 + rand() * 0.4, w: 1.2 + rand() * 2 }));
    return proceduralMaps(S, S, 2.0, false, (x, y, o) => {
      const dx = (x + 0.5 - S / 2) / (S / 2);
      const dy = (y + 0.5 - S / 2) / (S / 2);
      const r = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      const px = dx + 0.05;
      const py = dy - 0.03;
      const rp = Math.hypot(px, py);
      const wob = (fbm(Math.cos(ang) * 2 + 10, Math.sin(ang) * 2 + 10, 4, 3) - 0.5) * 0.08;
      const rr = rp * (1 + wob);
      const ph = (rr * 17 + fbm(x * 0.02, y * 0.02, 6, 2) * 0.2) % 1;
      const late = smooth(ph, 0.62, 0.86) * (1 - smooth(ph, 0.93, 1));
      const fine = fbm(x * 0.09, y * 0.09, 7, 3);
      let cr = 224 - late * 58;
      let cg = 192 - late * 66;
      let cb = 142 - late * 64;
      if (rr < 0.55) {
        cr *= 0.93;
        cg *= 0.85;
        cb *= 0.78;
      }
      const shade = 0.9 + fine * 0.14;
      cr *= shade;
      cg *= shade;
      cb *= shade;
      let h = late * 0.35 + fine * 0.3;
      if (rp < 0.025) {
        cr = 112;
        cg = 74;
        cb = 42;
      }
      for (const c of checks) {
        let d = ang - c.a;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        const distPx = Math.abs(d) * r * (S / 2);
        if (r > 0.06 && r < c.len && distPx < c.w * (1 - r / c.len) + 0.4) {
          cr = 58;
          cg = 38;
          cb = 24;
          h = 0;
        }
      }
      if (r > 0.9) {
        const n = fbm(ang * 6 + 3, r * 20, 9, 3);
        if (r > 0.935) {
          cr = 52 + n * 40;
          cg = 38 + n * 32;
          cb = 28 + n * 24;
          h = 0.35 + n * 0.6;
        } else {
          cr = 128;
          cg = 88;
          cb = 54;
          h = 0.3;
        }
      }
      o[0] = cr;
      o[1] = cg;
      o[2] = cb;
      o[3] = h;
    });
  });
}

/** Freshly split face: torn longitudinal fibres, darker heartwood band. */
function splitFaceMaps() {
  return cached('incline:split', () =>
    proceduralMaps(128, 256, 2.6, false, (x, y, o) => {
      const u = x / 128;
      const v = y / 256;
      const fib = fbm(u * 40, v * 2.5, 4, 3);
      const tear = fbm(u * 6, v * 1.2, 9, 3);
      const heart = 1 - smooth(Math.abs(u - 0.5), 0.18, 0.34);
      const shade = 0.8 + fib * 0.32;
      let r = (228 - heart * 30) * shade;
      let g = (198 - heart * 46) * shade;
      let b = (152 - heart * 50) * shade;
      if (u < 0.02 || u > 0.98) {
        r = 110;
        g = 76;
        b = 48;
      }
      o[0] = r;
      o[1] = g;
      o[2] = b;
      o[3] = fib * 0.7 + tear * 0.3;
    }),
  );
}

/** Truck tyre: circumferential grooves + zig-zag lateral sipes on the tread band only. */
function tyreTreadNormal() {
  return cached('incline:tyre', () => {
    const W = 512;
    const H = 64;
    const h = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      const v = y / H;
      for (let x = 0; x < W; x++) {
        let val = 0.6;
        if (v > 0.36 && v < 0.64) {
          const half = v < 0.5 ? 0 : 0.5;
          const ph = (x / W * 56 + half + Math.abs(v - 0.5) * 2) % 1;
          val = ph < 0.2 || Math.abs(v - 0.45) < 0.014 || Math.abs(v - 0.55) < 0.014 ? 0 : 1;
        }
        h[y * W + x] = val;
      }
    }
    return toTex(normalCanvas(h, W, H, 1.6, true), false);
  });
}

/** Yellow diamond warning sign with a winding-road arrow. */
function windingSignTexture() {
  return cached('incline:sign', () => {
    const { canvas, ctx } = makeCanvas(128, 128);
    ctx.fillStyle = '#111111';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#f5c400';
    ctx.fillRect(7, 7, 114, 114);
    ctx.save();
    ctx.translate(64, 64);
    ctx.rotate(-Math.PI / 4);
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, 36);
    ctx.bezierCurveTo(-30, 18, 24, 6, 2, -12);
    ctx.bezierCurveTo(-12, -22, -4, -28, 4, -30);
    ctx.stroke();
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.moveTo(14, -36);
    ctx.lineTo(-6, -40);
    ctx.lineTo(6, -20);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return toTex(canvas, true, false);
  });
}

/* ------------------------------------------------------------------ */
/* Shared material helpers                                             */
/* ------------------------------------------------------------------ */

const WOOD_URL = `${import.meta.env.BASE_URL}textures/wood-rough.webp`;

/** Wood material from the shared photo texture; `along: 'v'` turns the grain 90° (lathe handles, posts). */
function useWood({
  color = '#ffffff',
  roughness = 0.7,
  along = 'u',
  repeat = [1, 1],
  clearcoat = 0,
}: {
  color?: string;
  roughness?: number;
  along?: 'u' | 'v';
  repeat?: [number, number];
  clearcoat?: number;
}) {
  const src = useTexture(WOOD_URL) as THREE.Texture;
  const mat = useMemo(() => {
    const t = src.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    if (along === 'v') {
      t.center.set(0.5, 0.5);
      t.rotation = Math.PI / 2;
    }
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return new THREE.MeshPhysicalMaterial({
      map: t,
      color,
      roughness,
      metalness: 0,
      clearcoat,
      clearcoatRoughness: 0.45,
      envMapIntensity: 0.75,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, color, roughness, along, repeat[0], repeat[1], clearcoat]);
  useEffect(
    () => () => {
      mat.map?.dispose();
      mat.dispose();
    },
    [mat],
  );
  return mat;
}

/** Owns a record of materials/geometries created once and disposed on unmount. */
function useOwned<T extends Record<string, { dispose: () => void }>>(make: () => T): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const v = useMemo(make, []);
  useEffect(() => () => Object.values(v).forEach((m) => m.dispose()), [v]);
  return v;
}

const stainless = (repeat: [number, number] = [3, 1]) =>
  new THREE.MeshPhysicalMaterial({
    color: '#dfe3e8',
    metalness: 0.9,
    roughness: 0.28,
    normalMap: getBrushedMetalMaps(repeat).normalMap,
    normalScale: new THREE.Vector2(0.06, 0.06),
    clearcoat: 0.2,
    clearcoatRoughness: 0.15,
    envMapIntensity: 1.8,
  });

/* ==================================================================== */
/* 1. PAPAN TRUK — loading ramp onto a light truck                       */
/* ==================================================================== */

export const RAMP = (() => {
  const bedY = 0.95;
  const rearX = 0.1;
  const toeX = -2.3;
  const run = rearX - toeX;
  return {
    bedY,
    rearX,
    toeX,
    angle: Math.atan2(bedY, run),
    len: Math.hypot(bedY, run),
    cx: (rearX + toeX) / 2,
    cy: bedY / 2,
  };
})();

const TYRE_R = 0.29;
const AXLE_Y = 0.29;

function tyreGeometry(W: number) {
  const R = TYRE_R;
  const rb = 0.19;
  const hw = W / 2;
  const pts: [number, number][] = [
    [rb, -hw + 0.012],
    [rb + 0.02, -hw],
    [R - 0.05, -hw - 0.006],
    [R - 0.02, -hw + 0.004],
    [R - 0.006, -hw + 0.018],
    [R, -hw + 0.034],
    [R, -hw * 0.5],
    [R, 0],
    [R, hw * 0.5],
    [R, hw - 0.034],
    [R - 0.006, hw - 0.018],
    [R - 0.02, hw - 0.004],
    [R - 0.05, hw + 0.006],
    [rb + 0.02, hw],
    [rb, hw - 0.012],
  ];
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 64);
  g.rotateX(Math.PI / 2);
  return g;
}

function rimDishGeometry(W: number) {
  const hw = W / 2;
  const pts: [number, number][] = [
    [0.2, hw - 0.006],
    [0.188, hw - 0.016],
    [0.16, hw - 0.03],
    [0.11, hw - 0.045],
    [0.075, hw - 0.045],
    [0.07, hw - 0.03],
    [0.04, hw - 0.026],
    [0.0, hw - 0.026],
  ];
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 48);
  g.rotateX(Math.PI / 2);
  return g;
}

function cabShape() {
  const s = new THREE.Shape();
  s.moveTo(1.62, 0.4);
  s.lineTo(1.648, 0.4);
  s.absarc(1.98, AXLE_Y, 0.35, Math.PI - 0.3196, 0.3196, true);
  s.lineTo(2.4, 0.4);
  s.lineTo(2.43, 0.98);
  s.lineTo(2.31, 1.6);
  s.quadraticCurveTo(2.29, 1.7, 2.2, 1.7);
  s.lineTo(1.7, 1.7);
  s.quadraticCurveTo(1.62, 1.7, 1.62, 1.62);
  s.closePath();
  return s;
}

function rampRailShape(L: number) {
  const s = new THREE.Shape();
  s.moveTo(-L / 2, 0.0);
  s.lineTo(-L / 2 + 0.32, -0.1);
  s.lineTo(L / 2 - 0.26, -0.1);
  s.lineTo(L / 2, -0.012);
  s.lineTo(L / 2, 0.026);
  s.lineTo(-L / 2 + 0.02, 0.026);
  s.closePath();
  return s;
}

type TruckMats = ReturnType<typeof makeTruckMaterials>;
function makeTruckMaterials() {
  return {
    cabPaint: new THREE.MeshPhysicalMaterial({ color: '#eef1f4', metalness: 0.15, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.07 }),
    bodyPaint: new THREE.MeshPhysicalMaterial({ color: '#1f4fbf', metalness: 0.2, roughness: 0.38, clearcoat: 0.9, clearcoatRoughness: 0.12 }),
    chassis: new THREE.MeshPhysicalMaterial({ color: '#1c1f23', metalness: 0.4, roughness: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.5 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#16202b', metalness: 0.1, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6, side: THREE.DoubleSide }),
    trim: new THREE.MeshStandardMaterial({ color: '#141619', roughness: 0.7, side: THREE.DoubleSide }),
    chrome: new THREE.MeshPhysicalMaterial({ color: '#e6eaee', metalness: 1, roughness: 0.16, clearcoat: 0.5, envMapIntensity: 1.4 }),
    rim: new THREE.MeshPhysicalMaterial({ color: '#d5d9de', metalness: 0.6, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2, side: THREE.DoubleSide }),
    rimInner: new THREE.MeshStandardMaterial({ color: '#2a2d31', metalness: 0.5, roughness: 0.6, side: THREE.DoubleSide }),
    tyre: new THREE.MeshPhysicalMaterial({
      color: '#1d1f22',
      roughness: 0.86,
      metalness: 0,
      normalMap: tyreTreadNormal(),
      normalScale: new THREE.Vector2(1.2, 1.2),
      sheen: 0.2,
      sheenColor: new THREE.Color('#ffffff'),
      side: THREE.DoubleSide,
    }),
    alu: new THREE.MeshPhysicalMaterial({ color: '#c5cbd2', metalness: 0.85, roughness: 0.34, envMapIntensity: 1.5, side: THREE.DoubleSide }),
    headlamp: new THREE.MeshPhysicalMaterial({ color: '#fffbe8', emissive: '#fff3cf', emissiveIntensity: 0.55, roughness: 0.05, clearcoat: 1 }),
    amber: new THREE.MeshPhysicalMaterial({ color: '#ffb020', emissive: '#ff8a00', emissiveIntensity: 0.35, roughness: 0.1, clearcoat: 1 }),
    red: new THREE.MeshPhysicalMaterial({ color: '#c81e1e', emissive: '#b91c1c', emissiveIntensity: 0.4, roughness: 0.1, clearcoat: 1 }),
    plate: new THREE.MeshStandardMaterial({ color: '#0d0f12', roughness: 0.4, metalness: 0.3 }),
  };
}

const TruckWheel: React.FC<{
  position: V3;
  outward: 1 | -1;
  tyre: THREE.BufferGeometry;
  dish: THREE.BufferGeometry;
  width: number;
  mats: TruckMats;
  hub?: boolean;
}> = ({ position, outward, tyre, dish, width, mats, hub = true }) => (
  <group position={position} rotation={[0, outward === 1 ? 0 : Math.PI, 0]}>
    <mesh geometry={tyre} material={mats.tyre} castShadow receiveShadow />
    <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.rimInner}>
      <cylinderGeometry args={[0.19, 0.19, width - 0.02, 40, 1, true]} />
    </mesh>
    {hub && (
      <>
        <mesh geometry={dish} material={mats.rim} castShadow />
        {/* hand holes in the dish */}
        {Array.from({ length: 5 }, (_, i) => {
          const a = (i / 5) * TAU + 0.3;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.135, Math.sin(a) * 0.135, width / 2 - 0.037]} rotation={[Math.PI / 2, 0, 0]} material={mats.rimInner}>
              <cylinderGeometry args={[0.019, 0.019, 0.02, 14]} />
            </mesh>
          );
        })}
        {/* wheel nuts on a 6-stud pattern */}
        {Array.from({ length: 6 }, (_, i) => {
          const a = (i / 6) * TAU;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.056, Math.sin(a) * 0.056, width / 2 - 0.022]} rotation={[Math.PI / 2, 0, 0]} material={mats.chrome}>
              <cylinderGeometry args={[0.011, 0.011, 0.016, 6]} />
            </mesh>
          );
        })}
        <mesh position={[0, 0, width / 2 - 0.026]} scale={[1, 1, 0.5]} material={mats.chrome}>
          <sphereGeometry args={[0.03, 20, 10, 0, TAU, 0, Math.PI / 2]} />
        </mesh>
      </>
    )}
  </group>
);

const SlattedCrate: React.FC = () => {
  const pine = useWood({ color: '#f3d7a6', roughness: 0.8 });
  const pineV = useWood({ color: '#e6c48f', roughness: 0.82, along: 'v' });
  const S = 0.5;
  const H = 0.44;
  const slatY = [-0.15, 0, 0.15];
  return (
    <group>
      {/* cardboard carton inside, seen through the slat gaps */}
      <mesh position={[0, -0.01, 0]}>
        <boxGeometry args={[S - 0.06, H - 0.05, S - 0.06]} />
        <meshStandardMaterial color="#a77b4b" roughness={0.92} />
      </mesh>
      {slatY.map((y) => (
        <React.Fragment key={y}>
          {[-1, 1].map((sd) => (
            <mesh key={`z${sd}`} position={[0, y, sd * (S / 2 - 0.01)]} material={pine} castShadow receiveShadow>
              <boxGeometry args={[S, 0.115, 0.02]} />
            </mesh>
          ))}
          {[-1, 1].map((sd) => (
            <mesh key={`x${sd}`} position={[sd * (S / 2 - 0.01), y, 0]} rotation={[0, Math.PI / 2, 0]} material={pine} castShadow receiveShadow>
              <boxGeometry args={[S - 0.04, 0.115, 0.02]} />
            </mesh>
          ))}
        </React.Fragment>
      ))}
      {/* corner battens */}
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <React.Fragment key={`${sx}${sz}`}>
            <mesh position={[sx * (S / 2 - 0.03), 0, sz * (S / 2 + 0.011)]} material={pineV} castShadow>
              <boxGeometry args={[0.06, H, 0.022]} />
            </mesh>
            <mesh position={[sx * (S / 2 + 0.011), 0, sz * (S / 2 - 0.03)]} material={pineV} castShadow>
              <boxGeometry args={[0.022, H, 0.06]} />
            </mesh>
          </React.Fragment>
        )),
      )}
      {/* lid planks */}
      {[-0.18, -0.06, 0.06, 0.18].map((z) => (
        <mesh key={z} position={[0, H / 2 - 0.005, z]} material={pine} castShadow receiveShadow>
          <boxGeometry args={[S + 0.044, 0.02, 0.112]} />
        </mesh>
      ))}
      {/* bottom board + skids */}
      <mesh position={[0, -H / 2 + 0.01, 0]} material={pine}>
        <boxGeometry args={[S - 0.04, 0.02, S - 0.04]} />
      </mesh>
      {[-0.17, 0.17].map((z) => (
        <mesh key={z} position={[0, -H / 2 - 0.02, z]} material={pine} castShadow receiveShadow>
          <boxGeometry args={[S, 0.04, 0.07]} />
        </mesh>
      ))}
      {/* stencilled markings */}
      <Text position={[0, 0, S / 2 + 0.003]} fontSize={0.042} letterSpacing={0.06} color="#8b1e1e" anchorX="center" anchorY="middle">
        MUDAH PECAH
      </Text>
      <Text position={[0, 0.15, S / 2 + 0.003]} fontSize={0.05} color="#2b2118" anchorX="center" anchorY="middle">
        50 kg
      </Text>
      {/* steel strapping band */}
      <mesh position={[0, 0.075, 0]}>
        <boxGeometry args={[S + 0.05, 0.016, S + 0.05]} />
        <meshPhysicalMaterial color="#6b7280" metalness={0.8} roughness={0.42} />
      </mesh>
    </group>
  );
};

export const LoadingRampTruck: React.FC<{ crateRef: React.RefObject<THREE.Group | null> }> = ({ crateRef }) => {
  const mats = useOwned(makeTruckMaterials);
  const plank = useWood({ color: '#b48d66', roughness: 0.82, repeat: [1.2, 0.3] });
  const L = RAMP.len;
  const geo = useOwned(() => {
    const cab = new THREE.ExtrudeGeometry(cabShape(), {
      depth: 1.12,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 4,
      curveSegments: 32,
    });
    cab.translate(0, 0, -0.56);
    const rail = new THREE.ExtrudeGeometry(rampRailShape(L), {
      depth: 0.03,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    rail.translate(0, 0, -0.015);
    const winShape = new THREE.Shape([
      new THREE.Vector2(1.73, 1.07),
      new THREE.Vector2(2.335, 1.07),
      new THREE.Vector2(2.243, 1.58),
      new THREE.Vector2(1.73, 1.58),
    ]);
    const sideWin = new THREE.ShapeGeometry(winShape);
    const gasketShape = new THREE.Shape([
      new THREE.Vector2(1.715, 1.055),
      new THREE.Vector2(2.355, 1.055),
      new THREE.Vector2(2.258, 1.595),
      new THREE.Vector2(1.715, 1.595),
    ]);
    const sideGasket = new THREE.ShapeGeometry(gasketShape);
    return {
      cab,
      rail,
      sideWin,
      sideGasket,
      tyreF: tyreGeometry(0.18),
      tyreR: tyreGeometry(0.16),
      dishF: rimDishGeometry(0.18),
      dishR: rimDishGeometry(0.16),
    };
  });
  const tread = useMemo(() => {
    const t = treadPlateNormal().clone();
    t.repeat.set((L - 0.04) / 0.45, 0.77 / 0.45);
    t.needsUpdate = true;
    return t;
  }, [L]);
  useEffect(() => () => tread.dispose(), [tread]);
  const hazard = useMemo(() => stripeTexture('#f2c200', '#141414'), []);

  const B = RAMP.bedY;
  const RX = RAMP.rearX;
  // windshield frame: slope from (2.43, 0.98) to (2.31, 1.6), outward normal (0.982, 0.19)
  const wsAngle = Math.atan2(0.19, 0.982);
  const wsPos: V3 = [2.364 + 0.035 * 0.982, 1.321 + 0.035 * 0.19, 0];

  return (
    <group>
      {/* ---------------- Truck ---------------- */}
      <group>
        {/* Cab-over cab: extruded side profile with rounded bevels */}
        <mesh geometry={geo.cab} material={mats.cabPaint} castShadow receiveShadow />
        {/* windshield, gasket, wipers */}
        <group position={wsPos} rotation={[0, 0, wsAngle]}>
          <mesh position={[-0.002, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={mats.trim}>
            <planeGeometry args={[1.04, 0.48]} />
          </mesh>
          <mesh rotation={[0, Math.PI / 2, 0]} material={mats.glass}>
            <planeGeometry args={[1.0, 0.44]} />
          </mesh>
          {[-0.22, 0.2].map((z) => (
            <mesh key={z} position={[0.008, -0.17, z]} rotation={[0.3, 0, 0]} material={mats.trim}>
              <boxGeometry args={[0.008, 0.012, 0.34]} />
            </mesh>
          ))}
        </group>
        {/* side windows, door seams, handles, stripe, mirrors */}
        {[-1, 1].map((sd) => (
          <group key={sd}>
            <mesh geometry={geo.sideGasket} position={[0, 0, sd * 0.603]} material={mats.trim} />
            <mesh geometry={geo.sideWin} position={[0, 0, sd * 0.606]} material={mats.glass} />
            <mesh position={[1.7, 1.08, sd * 0.602]} material={mats.trim}>
              <boxGeometry args={[0.007, 1.12, 0.004]} />
            </mesh>
            <mesh position={[1.8, 0.99, sd * 0.606]} material={mats.chrome}>
              <boxGeometry args={[0.1, 0.022, 0.012]} />
            </mesh>
            <mesh position={[2.02, 0.86, sd * 0.603]} material={mats.bodyPaint}>
              <boxGeometry args={[0.78, 0.05, 0.004]} />
            </mesh>
            <mesh position={[2.02, 0.81, sd * 0.603]} material={mats.bodyPaint}>
              <boxGeometry args={[0.78, 0.014, 0.004]} />
            </mesh>
            <mesh position={[2.385, 1.27, sd * 0.69]} rotation={[Math.PI / 2, 0, 0]} material={mats.trim}>
              <cylinderGeometry args={[0.009, 0.009, 0.18, 8]} />
            </mesh>
            <RoundedBox args={[0.05, 0.2, 0.11]} radius={0.012} position={[2.4, 1.2, sd * 0.79]} material={mats.trim} castShadow />
            <mesh position={[2.373, 1.2, sd * 0.79]} rotation={[0, -Math.PI / 2, 0]} material={mats.chrome}>
              <planeGeometry args={[0.09, 0.17]} />
            </mesh>
          </group>
        ))}
        {/* rear cab window */}
        <mesh position={[1.588, 1.38, 0]} rotation={[0, -Math.PI / 2, 0]} material={mats.trim}>
          <planeGeometry args={[0.74, 0.28]} />
        </mesh>
        <mesh position={[1.585, 1.38, 0]} rotation={[0, -Math.PI / 2, 0]} material={mats.glass}>
          <planeGeometry args={[0.7, 0.24]} />
        </mesh>
        {/* roof marker lamps */}
        {[-0.22, 0, 0.22].map((z) => (
          <mesh key={z} position={[2.16, 1.738, z]} material={mats.amber}>
            <boxGeometry args={[0.04, 0.02, 0.07]} />
          </mesh>
        ))}
        {/* grille, headlamps, indicators, bumper, number plate */}
        <mesh position={[2.452, 0.72, 0]} material={mats.trim}>
          <boxGeometry args={[0.012, 0.21, 0.62]} />
        </mesh>
        {[0.66, 0.72, 0.78].map((y) => (
          <mesh key={y} position={[2.462, y, 0]} material={mats.chrome}>
            <boxGeometry args={[0.012, 0.022, 0.6]} />
          </mesh>
        ))}
        {[-1, 1].map((sd) => (
          <group key={sd}>
            <RoundedBox args={[0.02, 0.13, 0.2]} radius={0.008} position={[2.455, 0.72, sd * 0.43]} material={mats.chrome} />
            <mesh position={[2.467, 0.72, sd * 0.43]} material={mats.headlamp}>
              <boxGeometry args={[0.008, 0.1, 0.17]} />
            </mesh>
            <mesh position={[2.46, 0.6, sd * 0.43]} material={mats.amber}>
              <boxGeometry args={[0.012, 0.04, 0.18]} />
            </mesh>
          </group>
        ))}
        <RoundedBox args={[0.12, 0.13, 1.2]} radius={0.025} position={[2.47, 0.44, 0]} material={mats.chassis} castShadow />
        <mesh position={[2.534, 0.44, 0]} material={mats.plate}>
          <boxGeometry args={[0.008, 0.07, 0.32]} />
        </mesh>
        <Text position={[2.541, 0.44, 0]} rotation={[0, Math.PI / 2, 0]} fontSize={0.042} letterSpacing={0.05} color="#f1f5f9" anchorX="center" anchorY="middle">
          B 1234 SML
        </Text>

        {/* Chassis ladder frame, sub-frame, axles, springs */}
        {[-0.28, 0.28].map((z) => (
          <React.Fragment key={z}>
            <mesh position={[1.24, 0.6, z]} material={mats.chassis} castShadow>
              <boxGeometry args={[2.28, 0.14, 0.07]} />
            </mesh>
            <mesh position={[0.83, 0.755, z]} material={mats.chassis} castShadow>
              <boxGeometry args={[1.46, 0.17, 0.08]} />
            </mesh>
            {[0.66, 1.98].map((x) => (
              <group key={x} position={[x, 0.47, z]}>
                {[0, 1, 2].map((k) => (
                  <mesh key={k} position={[0, -k * 0.022, 0]} material={mats.chassis}>
                    <boxGeometry args={[0.62 - k * 0.14, 0.018, 0.06]} />
                  </mesh>
                ))}
              </group>
            ))}
          </React.Fragment>
        ))}
        {[0.66, 1.98].map((x) => (
          <mesh key={x} position={[x, AXLE_Y, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.chassis}>
            <cylinderGeometry args={[0.035, 0.035, x < 1 ? 1.3 : 1.0, 12]} />
          </mesh>
        ))}
        <mesh position={[0.66, AXLE_Y, 0]} material={mats.chassis} castShadow>
          <sphereGeometry args={[0.11, 20, 14]} />
        </mesh>
        {/* fuel tank with straps, battery box */}
        <mesh position={[1.28, 0.5, -0.47]} rotation={[0, 0, Math.PI / 2]} material={mats.alu} castShadow>
          <cylinderGeometry args={[0.1, 0.1, 0.44, 28]} />
        </mesh>
        {[1.16, 1.4].map((x) => (
          <mesh key={x} position={[x, 0.5, -0.47]} rotation={[0, 0, Math.PI / 2]} material={mats.chassis}>
            <cylinderGeometry args={[0.104, 0.104, 0.02, 28]} />
          </mesh>
        ))}
        <RoundedBox args={[0.3, 0.18, 0.16]} radius={0.015} position={[1.28, 0.5, 0.47]} material={mats.chassis} castShadow />

        {/* Wheels: single front, dual rear */}
        {[-1, 1].map((sd) => (
          <React.Fragment key={sd}>
            <TruckWheel position={[1.98, AXLE_Y, sd * 0.52]} outward={sd as 1 | -1} tyre={geo.tyreF} dish={geo.dishF} width={0.18} mats={mats} />
            <TruckWheel position={[0.66, AXLE_Y, sd * 0.6]} outward={sd as 1 | -1} tyre={geo.tyreR} dish={geo.dishR} width={0.16} mats={mats} />
            <TruckWheel position={[0.66, AXLE_Y, sd * 0.43]} outward={sd as 1 | -1} tyre={geo.tyreR} dish={geo.dishR} width={0.16} mats={mats} hub={false} />
            {/* mud flap behind the rear duals */}
            <mesh position={[0.32, 0.36, sd * 0.51]} material={mats.trim} castShadow>
              <boxGeometry args={[0.012, 0.42, 0.34]} />
            </mesh>
          </React.Fragment>
        ))}

        {/* Cargo bed: plank floor on steel cross sills */}
        {[0.16, 0.5, 0.85, 1.2, 1.5].map((x) => (
          <mesh key={x} position={[x, B - 0.08, 0]} material={mats.chassis}>
            <boxGeometry args={[0.06, 0.06, 1.24]} />
          </mesh>
        ))}
        {Array.from({ length: 6 }, (_, i) => {
          const pw = 1.24 / 6;
          return (
            <mesh key={i} position={[(RX + 1.56) / 2, B - 0.025, -0.62 + pw * (i + 0.5)]} material={plank} castShadow receiveShadow>
              <boxGeometry args={[1.46, 0.05, pw - 0.006]} />
            </mesh>
          );
        })}
        {/* drop sides with pressed ribs, top rail, stake posts */}
        {[-1, 1].map((sd) => (
          <group key={sd}>
            <mesh position={[(RX + 1.56) / 2, B + 0.1, sd * 0.635]} material={mats.bodyPaint} castShadow receiveShadow>
              <boxGeometry args={[1.46, 0.34, 0.03]} />
            </mesh>
            {[0.0, 0.1, 0.2].map((y) => (
              <mesh key={y} position={[(RX + 1.56) / 2, B + y, sd * 0.656]} material={mats.bodyPaint}>
                <boxGeometry args={[1.38, 0.022, 0.012]} />
              </mesh>
            ))}
            <mesh position={[(RX + 1.56) / 2, B + 0.28, sd * 0.635]} rotation={[0, 0, Math.PI / 2]} material={mats.bodyPaint}>
              <cylinderGeometry args={[0.021, 0.021, 1.46, 12]} />
            </mesh>
            {[0.13, 0.84, 1.54].map((x) => (
              <mesh key={x} position={[x, B + 0.1, sd * 0.652]} material={mats.chassis}>
                <boxGeometry args={[0.05, 0.36, 0.012]} />
              </mesh>
            ))}
          </group>
        ))}
        {/* headboard with mesh guard over the cab */}
        <mesh position={[1.56, B + 0.1, 0]} material={mats.bodyPaint} castShadow>
          <boxGeometry args={[0.03, 0.34, 1.3]} />
        </mesh>
        {[-0.62, 0.62].map((z) => (
          <mesh key={z} position={[1.56, (B + 0.27 + 1.52) / 2, z]} material={mats.chassis}>
            <boxGeometry args={[0.04, 1.52 - B - 0.27, 0.04]} />
          </mesh>
        ))}
        <mesh position={[1.56, 1.52, 0]} material={mats.chassis}>
          <boxGeometry args={[0.04, 0.04, 1.28]} />
        </mesh>
        {Array.from({ length: 9 }, (_, i) => (
          <mesh key={i} position={[1.56, (B + 0.27 + 1.52) / 2, -0.48 + i * 0.12]} material={mats.chassis}>
            <boxGeometry args={[0.012, 1.52 - B - 0.27, 0.012]} />
          </mesh>
        ))}
        <mesh position={[1.56, (B + 0.27 + 1.52) / 2, 0]} material={mats.chassis}>
          <boxGeometry args={[0.012, 0.012, 1.24]} />
        </mesh>
        {/* tailgate dropped open, hanging on its hinges */}
        <group>
          <mesh position={[RX - 0.025, B - 0.07 - 0.165, 0]} material={mats.bodyPaint} castShadow receiveShadow>
            <boxGeometry args={[0.03, 0.32, 1.24]} />
          </mesh>
          {[-0.09, 0.0, 0.09].map((dy) => (
            <mesh key={dy} position={[RX - 0.046, B - 0.235 + dy, 0]} material={mats.bodyPaint}>
              <boxGeometry args={[0.012, 0.022, 1.16]} />
            </mesh>
          ))}
          {[-0.45, 0, 0.45].map((z) => (
            <mesh key={z} position={[RX - 0.012, B - 0.07, z]} rotation={[Math.PI / 2, 0, 0]} material={mats.chrome}>
              <cylinderGeometry args={[0.014, 0.014, 0.1, 10]} />
            </mesh>
          ))}
        </group>
        {/* rear under-run bar and tail lamps */}
        <mesh position={[0.13, 0.42, 0]} material={mats.chassis} castShadow>
          <boxGeometry args={[0.06, 0.08, 1.12]} />
        </mesh>
        {[-0.3, 0.3].map((z) => (
          <mesh key={z} position={[0.16, 0.52, z]} material={mats.chassis}>
            <boxGeometry args={[0.05, 0.16, 0.05]} />
          </mesh>
        ))}
        {[-1, 1].map((sd) => (
          <group key={sd}>
            <RoundedBox args={[0.03, 0.07, 0.14]} radius={0.008} position={[0.09, 0.5, sd * 0.5]} material={mats.red} />
            <RoundedBox args={[0.03, 0.07, 0.06]} radius={0.008} position={[0.09, 0.5, sd * 0.38]} material={mats.amber} />
          </group>
        ))}
      </group>

      {/* ---------------- Aluminium loading ramp ---------------- */}
      <group position={[RAMP.cx, RAMP.cy + 0.004, 0]} rotation={[0, 0, RAMP.angle]}>
        {[-1, 1].map((sd) => (
          <mesh key={sd} geometry={geo.rail} position={[0, 0, sd * 0.404]} material={mats.alu} castShadow receiveShadow />
        ))}
        {/* diamond tread plate deck */}
        <mesh position={[0.02, -0.006, 0]} castShadow receiveShadow>
          <boxGeometry args={[L - 0.04, 0.012, 0.77]} />
          <meshPhysicalMaterial
            color="#cfd4da"
            metalness={0.85}
            roughness={0.36}
            normalMap={tread}
            normalScale={new THREE.Vector2(0.9, 0.9)}
            envMapIntensity={1.5}
          />
        </mesh>
        {/* cross members below the deck */}
        {[-0.85, -0.28, 0.28, 0.85].map((x) => (
          <mesh key={x} position={[x, -0.03, 0]} material={mats.alu}>
            <boxGeometry args={[0.04, 0.035, 0.77]} />
          </mesh>
        ))}
        {/* hazard stripe at the toe */}
        <mesh position={[-L / 2 + 0.1, 0.0045, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
          <planeGeometry args={[0.77, 0.08]} />
          <meshStandardMaterial map={hazard} roughness={0.55} />
        </mesh>
        <Text position={[-0.3, -0.04, 0.404 + 0.022]} fontSize={0.04} letterSpacing={0.08} color="#4b5563" anchorX="center" anchorY="middle">
          MAX 400 kg
        </Text>
        {/* sliding crate (x driven by the scene: -1.05 → 0.9) */}
        <group ref={crateRef}>
          <group position={[0, 0.262, 0]}>
            <SlattedCrate />
          </group>
        </group>
      </group>
      {/* top hook plate resting on the bed + hinge barrel */}
      <mesh position={[RX + 0.08, B + 0.008, 0]} material={mats.alu} castShadow>
        <boxGeometry args={[0.16, 0.012, 0.76]} />
      </mesh>
      <mesh position={[RX, B + 0.014, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.alu}>
        <cylinderGeometry args={[0.016, 0.016, 0.76, 14]} />
      </mesh>
      {/* toe plate on the deck */}
      <mesh position={[RAMP.toeX - 0.03, 0.004, 0]} material={mats.alu} receiveShadow>
        <boxGeometry args={[0.1, 0.008, 0.82]} />
      </mesh>
    </group>
  );
};

/* ==================================================================== */
/* 2. JALAN GUNUNG — mountain diorama with a spiral road                */
/* ==================================================================== */

export const MOUNTAIN = { turns: 2, R0: 2.02, R1: 0.56, y0: 0.03, y1: 1.9, w: 0.13, theta0: Math.PI / 2 };
const MK = (MOUNTAIN.y1 - MOUNTAIN.y0) / (MOUNTAIN.R0 - MOUNTAIN.R1);
const LANE = 0.06;

function roadAt(u: number, target: THREE.Vector3) {
  const { turns, R0, R1, y0, y1, theta0 } = MOUNTAIN;
  const a = theta0 + u * turns * TAU;
  const R = R0 + (R1 - R0) * u;
  return target.set(Math.cos(a) * R, y0 + (y1 - y0) * u, Math.sin(a) * R);
}
const roadY = (u: number) => MOUNTAIN.y0 + (MOUNTAIN.y1 - MOUNTAIN.y0) * u;

class SpiralRoadCurve extends THREE.Curve<THREE.Vector3> {
  constructor() {
    super();
  }
  getPoint(u: number, target = new THREE.Vector3()) {
    return roadAt(u, target);
  }
}
/** Road centre line (y = asphalt surface). */
export const MOUNTAIN_ROAD = new SpiralRoadCurve();

const _carP = new THREE.Vector3();
const _carT = new THREE.Vector3();
const _carL = new THREE.Vector3();
const _carM = new THREE.Matrix4();
const _origin = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
/** Places the car on the left lane (Indonesia drives on the left), nose along the road tangent. */
export function poseMountainCar(car: THREE.Object3D, t: number) {
  const u = THREE.MathUtils.clamp(t, 0.004, 0.992);
  MOUNTAIN_ROAD.getPointAt(u, _carP);
  MOUNTAIN_ROAD.getTangentAt(u, _carT);
  _carL.set(_carT.z, 0, -_carT.x).normalize().multiplyScalar(LANE);
  car.position.copy(_carP).add(_carL);
  _carM.lookAt(_carT, _origin, _up);
  car.quaternion.setFromRotationMatrix(_carM);
}

/** Road pass nearest (radially) to the polar point; u = -1 when none. */
function nearestRoad(r: number, phi: number) {
  const { turns, R0, R1, theta0 } = MOUNTAIN;
  let rel = (phi - theta0) % TAU;
  if (rel < 0) rel += TAU;
  let bd = Infinity;
  let bu = -1;
  for (let k = 0; k <= turns; k++) {
    const u = (rel + k * TAU) / (turns * TAU);
    if (u > 1) break;
    const d = r - (R0 + (R1 - R0) * u);
    if (Math.abs(d) < Math.abs(bd)) {
      bd = d;
      bu = u;
    }
  }
  return { d: bd, u: bu };
}

function terrainHeight(x: number, z: number) {
  const { w, y0, R0 } = MOUNTAIN;
  const r = Math.hypot(x, z);
  const cone = y0 + (R0 - w - Math.sqrt(r * r + 0.012)) * MK;
  const { d, u } = nearestRoad(r, Math.atan2(z, x));
  const nearRoad = u >= 0 ? smooth(Math.abs(d), w, w + 0.14) : 1;
  const n = fbm(x * 1.6 + 7, z * 1.6 + 3, 41, 5) - 0.5;
  const crag = (1 - Math.abs(2 * fbm(x * 3.2, z * 3.2, 17, 3) - 1)) * smooth(cone, 1.4, 2.2);
  let h = cone + (n * 0.18 + crag * 0.08) * nearRoad;
  const foot = 0.012 + fbm(x * 2.5, z * 2.5, 9, 3) * 0.05 * (1 - smooth(r, 1.95, 2.2));
  h = Math.max(h, foot);
  if (u >= 0 && d > -w - 0.03 && d < w + 0.03) h = Math.min(h, roadY(u) - 0.025);
  return Math.max(0.004, h);
}

function buildTerrain() {
  const RINGS = 96;
  const SEG = 220;
  const RMAX = 2.22;
  const pos: number[] = [0, terrainHeight(0, 0), 0];
  for (let i = 1; i <= RINGS; i++) {
    const r = RMAX * (i / RINGS);
    for (let j = 0; j < SEG; j++) {
      const a = (j / SEG) * TAU;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      pos.push(x, i === RINGS ? 0.012 : terrainHeight(x, z), z);
    }
  }
  const idx: number[] = [];
  const v = (i: number, j: number) => 1 + (i - 1) * SEG + (((j % SEG) + SEG) % SEG);
  for (let j = 0; j < SEG; j++) idx.push(0, v(1, j + 1), v(1, j));
  for (let i = 1; i < RINGS; i++) {
    for (let j = 0; j < SEG; j++) {
      const a = v(i, j);
      const b = v(i, j + 1);
      const c = v(i + 1, j);
      const d = v(i + 1, j + 1);
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const nrm = g.getAttribute('normal');
  const count = pos.length / 3;
  const col = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const grassA = new THREE.Color('#46672a');
  const grassB = new THREE.Color('#738f3c');
  const dirt = new THREE.Color('#7b6548');
  const rock = new THREE.Color('#827d75');
  const rockDark = new THREE.Color('#58544f');
  const snow = new THREE.Color('#f3f6fa');
  const c = new THREE.Color();
  const tmp = new THREE.Color();
  for (let k = 0; k < count; k++) {
    const x = pos[k * 3];
    const y = pos[k * 3 + 1];
    const z = pos[k * 3 + 2];
    const ny = nrm.getY(k);
    const n1 = fbm(x * 3, z * 3, 61, 3);
    const n2 = fbm(x * 7 + 4, z * 7, 62, 3);
    c.copy(grassA).lerp(grassB, n1);
    const rk = tmp.copy(rockDark).lerp(rock, n2);
    const steep = 1 - smooth(ny, 0.42, 0.62);
    const high = smooth(y + (n2 - 0.5) * 0.3, 1.35, 1.8);
    c.lerp(rk, Math.min(1, steep * 0.85 + high * 0.8));
    const r = Math.hypot(x, z);
    const { d, u } = nearestRoad(r, Math.atan2(z, x));
    if (u >= 0 && d < -MOUNTAIN.w && d > -MOUNTAIN.w - 0.16) c.lerp(dirt, 0.65 * (1 - smooth(-d, MOUNTAIN.w + 0.06, MOUNTAIN.w + 0.16)));
    const sn = smooth(y + (n1 - 0.5) * 0.28, 1.92, 2.06) * smooth(ny, 0.3, 0.6);
    c.lerp(snow, sn);
    col[k * 3] = c.r;
    col[k * 3 + 1] = c.g;
    col[k * 3 + 2] = c.b;
    uv[k * 2] = x * 1.5;
    uv[k * 2 + 1] = z * 1.5;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** Sweeps a radial cross-section (dr outward, dy up) along the spiral road. */
function sweepRoad(samples: number, profile: (u: number) => [number, number][], uTile: number, vTile: number, u0 = 0, u1 = 1) {
  const p = new THREE.Vector3();
  const prev = new THREE.Vector3();
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  let s = 0;
  let cols = 0;
  for (let i = 0; i <= samples; i++) {
    const u = u0 + ((u1 - u0) * i) / samples;
    roadAt(u, p);
    if (i > 0) s += p.distanceTo(prev);
    prev.copy(p);
    const a = MOUNTAIN.theta0 + u * MOUNTAIN.turns * TAU;
    const nx = Math.cos(a);
    const nz = Math.sin(a);
    const prof = profile(u);
    cols = prof.length;
    let acc = 0;
    prof.forEach(([dr, dy], k) => {
      if (k > 0) acc += Math.hypot(dr - prof[k - 1][0], dy - prof[k - 1][1]);
      pos.push(p.x + nx * dr, p.y + dy, p.z + nz * dr);
      uvs.push(s / uTile, acc / vTile);
    });
  }
  for (let i = 0; i < samples; i++) {
    for (let k = 0; k < cols - 1; k++) {
      const a = i * cols + k;
      const b = (i + 1) * cols + k;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function pineGeometry() {
  const pts: [number, number][] = [
    [0.0, 0.035],
    [0.085, 0.03],
    [0.045, 0.11],
    [0.07, 0.1],
    [0.03, 0.19],
    [0.052, 0.18],
    [0.0, 0.32],
  ];
  return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 10);
}

const MountainCar: React.FC<{ carRef: React.RefObject<THREE.Group | null> }> = ({ carRef }) => {
  const geo = useOwned(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.1, 0.016);
    s.lineTo(-0.0903, 0.016);
    s.absarc(-0.065, 0.022, 0.026, Math.PI + 0.2329, -0.2329, true);
    s.lineTo(0.0397, 0.016);
    s.absarc(0.065, 0.022, 0.026, Math.PI + 0.2329, -0.2329, true);
    s.lineTo(0.1, 0.016);
    s.lineTo(0.104, 0.03);
    s.quadraticCurveTo(0.105, 0.046, 0.094, 0.048);
    s.lineTo(0.04, 0.056);
    s.lineTo(0.008, 0.083);
    s.quadraticCurveTo(0.0, 0.086, -0.01, 0.086);
    s.lineTo(-0.07, 0.084);
    s.quadraticCurveTo(-0.08, 0.083, -0.086, 0.074);
    s.lineTo(-0.1, 0.05);
    s.quadraticCurveTo(-0.104, 0.045, -0.103, 0.03);
    s.closePath();
    const body = new THREE.ExtrudeGeometry(s, {
      depth: 0.084,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 3,
      curveSegments: 16,
    });
    body.translate(0, 0, -0.042);
    body.rotateY(-Math.PI / 2);
    const win = new THREE.ShapeGeometry(
      new THREE.Shape([
        new THREE.Vector2(-0.078, 0.058),
        new THREE.Vector2(0.036, 0.058),
        new THREE.Vector2(0.006, 0.08),
        new THREE.Vector2(-0.068, 0.08),
      ]),
    );
    win.rotateY(-Math.PI / 2);
    return { body, win };
  });
  const mats = useOwned(() => ({
    paint: new THREE.MeshPhysicalMaterial({ color: '#b3121c', metalness: 0.45, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#0f1720', metalness: 0.2, roughness: 0.05, clearcoat: 1, side: THREE.DoubleSide, envMapIntensity: 1.6 }),
    trim: new THREE.MeshStandardMaterial({ color: '#1a1c1f', roughness: 0.6 }),
    tyre: new THREE.MeshStandardMaterial({ color: '#1b1c1e', roughness: 0.85 }),
    alloy: new THREE.MeshPhysicalMaterial({ color: '#d7dbe0', metalness: 0.9, roughness: 0.25 }),
    head: new THREE.MeshStandardMaterial({ color: '#fffaf0', emissive: '#fff4d6', emissiveIntensity: 1.6 }),
    tail: new THREE.MeshStandardMaterial({ color: '#ff3b3b', emissive: '#e11d48', emissiveIntensity: 0.9 }),
  }));
  return (
    <group ref={carRef}>
      <mesh geometry={geo.body} material={mats.paint} castShadow />
      {[-1, 1].map((sd) => (
        <mesh key={sd} geometry={geo.win} position={[sd * 0.0515, 0, 0]} material={mats.glass} />
      ))}
      <mesh position={[0, 0.0752, 0.0288]} rotation={[-0.869, 0, 0]} material={mats.glass}>
        <planeGeometry args={[0.076, 0.036]} />
      </mesh>
      <mesh position={[0, 0.0658, -0.0995]} rotation={[-2.613, 0, 0]} material={mats.glass}>
        <planeGeometry args={[0.07, 0.022]} />
      </mesh>
      {[-0.065, 0.065].map((z) =>
        [-1, 1].map((sd) => (
          <group key={`${z}${sd}`} position={[sd * 0.041, 0.022, z]} rotation={[0, 0, Math.PI / 2]}>
            <mesh material={mats.tyre} castShadow>
              <cylinderGeometry args={[0.022, 0.022, 0.017, 18]} />
            </mesh>
            <mesh position={[sd * 0.0005, 0, 0]} material={mats.alloy}>
              <cylinderGeometry args={[0.013, 0.013, 0.0185, 12]} />
            </mesh>
          </group>
        )),
      )}
      {[-1, 1].map((sd) => (
        <React.Fragment key={sd}>
          <mesh position={[sd * 0.031, 0.04, 0.1045]} material={mats.head}>
            <boxGeometry args={[0.022, 0.009, 0.004]} />
          </mesh>
          <mesh position={[sd * 0.033, 0.046, -0.1055]} material={mats.tail}>
            <boxGeometry args={[0.018, 0.009, 0.004]} />
          </mesh>
          <mesh position={[sd * 0.056, 0.062, 0.03]} material={mats.trim}>
            <boxGeometry args={[0.012, 0.009, 0.012]} />
          </mesh>
        </React.Fragment>
      ))}
      <mesh position={[0, 0.028, 0.1065]} material={mats.trim}>
        <boxGeometry args={[0.05, 0.012, 0.004]} />
      </mesh>
      <mesh position={[0, 0.021, 0.106]} material={mats.trim}>
        <boxGeometry args={[0.104, 0.012, 0.008]} />
      </mesh>
      <mesh position={[0, 0.021, -0.106]} material={mats.trim}>
        <boxGeometry args={[0.104, 0.012, 0.008]} />
      </mesh>
    </group>
  );
};

export const MountainSwitchback: React.FC<{ carRef: React.RefObject<THREE.Group | null> }> = ({ carRef }) => {
  const { w } = MOUNTAIN;
  const geo = useOwned(() => ({
    terrain: buildTerrain(),
    road: sweepRoad(900, () => [
      [-w, 0],
      [w, 0],
    ], 0.5, 2 * w),
    curb: sweepRoad(900, () => [
      [-w - 0.022, -0.04],
      [-w - 0.022, 0.016],
      [-w, 0.016],
      [-w, -0.004],
    ], 0.4, 0.1),
    cap: sweepRoad(900, () => [
      [w - 0.014, -0.002],
      [w - 0.014, 0.016],
      [w + 0.008, 0.016],
      [w + 0.008, -0.004],
    ], 0.4, 0.1),
    wall: sweepRoad(900, (u) => {
      const Y = roadY(u);
      const bottom = Math.max(0, Y - 2 * w * MK - 0.12);
      return [
        [w + 0.004, 0],
        [w + 0.004, -(Y - bottom)],
      ];
    }, 0.32, 0.16),
    rail: sweepRoad(900, () => [
      [w - 0.006, 0.03],
      [w - 0.0095, 0.036],
      [w - 0.0095, 0.044],
      [w - 0.006, 0.05],
    ], 0.4, 0.1, 0.02, 0.99),
    pine: pineGeometry(),
  }));
  const mats = useOwned(() => {
    const granular = getGranularMaps('#808080', 0.3, [1, 1]);
    const asphalt = asphaltMaps();
    const stone = stoneWallMaps();
    return {
      terrain: new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.94,
        normalMap: granular.normalMap,
        normalScale: new THREE.Vector2(0.55, 0.55),
      }),
      road: new THREE.MeshStandardMaterial({
        map: asphalt.map,
        normalMap: asphalt.normal,
        normalScale: new THREE.Vector2(0.5, 0.5),
        roughness: 0.86,
        side: THREE.DoubleSide,
      }),
      concrete: new THREE.MeshStandardMaterial({ color: '#b9b6ae', roughness: 0.85, side: THREE.DoubleSide }),
      wall: new THREE.MeshStandardMaterial({ map: stone.map, normalMap: stone.normal, roughness: 0.9, side: THREE.DoubleSide }),
      galv: new THREE.MeshPhysicalMaterial({ color: '#cfd5db', metalness: 0.8, roughness: 0.34, side: THREE.DoubleSide, envMapIntensity: 1.4 }),
      post: new THREE.MeshStandardMaterial({ color: '#8f969d', metalness: 0.7, roughness: 0.4 }),
      foliage: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, side: THREE.DoubleSide }),
      bark: new THREE.MeshStandardMaterial({ color: '#4a3526', roughness: 0.95 }),
      rock: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, flatShading: true }),
      sign: new THREE.MeshStandardMaterial({ map: windingSignTexture(), roughness: 0.45 }),
      signBack: new THREE.MeshStandardMaterial({ color: '#8d949b', metalness: 0.7, roughness: 0.45, side: THREE.DoubleSide }),
      barrier: new THREE.MeshStandardMaterial({ map: stripeTexture('#f4f4f4', '#d11d1d'), roughness: 0.5 }),
    };
  });

  /* Instanced guard-rail posts, trees and boulders (matrices before the first frame). */
  const postsRef = useRef<THREE.InstancedMesh>(null);
  const trunksRef = useRef<THREE.InstancedMesh>(null);
  const crownsRef = useRef<THREE.InstancedMesh>(null);
  const rocksRef = useRef<THREE.InstancedMesh>(null);
  const layout = useMemo(() => {
    const posts: V3[] = [];
    const len = MOUNTAIN_ROAD.getLength();
    const n = Math.floor((len * 0.97) / 0.11);
    const p = new THREE.Vector3();
    for (let i = 0; i <= n; i++) {
      const u = MOUNTAIN_ROAD.getUtoTmapping(0.02 + (0.97 * i) / n, 0);
      roadAt(u, p);
      const a = MOUNTAIN.theta0 + u * MOUNTAIN.turns * TAU;
      posts.push([p.x + Math.cos(a) * (w - 0.002), p.y + 0.032, p.z + Math.sin(a) * (w - 0.002)]);
    }
    const rand = mulberry32(2024);
    const trees: { x: number; y: number; z: number; s: number; hue: number }[] = [];
    for (let tries = 0; tries < 2000 && trees.length < 70; tries++) {
      const r = 0.35 + Math.sqrt(rand()) * 1.82;
      const a = rand() * TAU;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const h = terrainHeight(x, z);
      if (h > 1.5) continue;
      const nr = nearestRoad(r, a);
      if (nr.u >= -0.02 && nr.d > -w - 0.09 && nr.d < w + 0.07) continue;
      if (r > 1.95 && Math.abs(a - MOUNTAIN.theta0) < 0.35) continue;
      trees.push({ x, y: h - 0.012, z, s: (0.7 + rand() * 0.55) * (1 - h * 0.2), hue: rand() });
    }
    const rocks: { x: number; y: number; z: number; s: number; ry: number; tone: number }[] = [];
    for (let tries = 0; tries < 1500 && rocks.length < 22; tries++) {
      const r = 0.2 + rand() * 1.95;
      const a = rand() * TAU;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const nr = nearestRoad(r, a);
      if (nr.u >= -0.02 && nr.d > -w - 0.07 && nr.d < w + 0.06) continue;
      rocks.push({ x, y: terrainHeight(x, z) - 0.01, z, s: 0.5 + rand() * 0.9, ry: rand() * TAU, tone: rand() });
    }
    return { posts, trees, rocks };
  }, [w]);

  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    const col = new THREE.Color();
    const posts = postsRef.current;
    if (posts) {
      layout.posts.forEach((p, i) => {
        o.position.set(...p);
        o.rotation.set(0, 0, 0);
        o.scale.set(1, 1, 1);
        o.updateMatrix();
        posts.setMatrixAt(i, o.matrix);
      });
      posts.instanceMatrix.needsUpdate = true;
      posts.computeBoundingSphere();
    }
    const trunks = trunksRef.current;
    const crowns = crownsRef.current;
    if (trunks && crowns) {
      layout.trees.forEach((t, i) => {
        o.position.set(t.x, t.y, t.z);
        o.rotation.set(0, t.hue * TAU, 0);
        o.scale.setScalar(t.s);
        o.updateMatrix();
        crowns.setMatrixAt(i, o.matrix);
        crowns.setColorAt(i, col.set('#2b4a2a').lerp(new THREE.Color('#40663a'), t.hue));
        o.position.set(t.x, t.y + 0.025 * t.s, t.z);
        o.updateMatrix();
        trunks.setMatrixAt(i, o.matrix);
      });
      crowns.instanceMatrix.needsUpdate = true;
      trunks.instanceMatrix.needsUpdate = true;
      if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
      crowns.computeBoundingSphere();
      trunks.computeBoundingSphere();
    }
    const rocks = rocksRef.current;
    if (rocks) {
      layout.rocks.forEach((k, i) => {
        o.position.set(k.x, k.y, k.z);
        o.rotation.set(k.ry * 0.3, k.ry, k.tone);
        o.scale.set(k.s, k.s * 0.62, k.s * 0.85);
        o.updateMatrix();
        rocks.setMatrixAt(i, o.matrix);
        rocks.setColorAt(i, col.set('#6f6b66').lerp(new THREE.Color('#9a958d'), k.tone));
      });
      rocks.instanceMatrix.needsUpdate = true;
      if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
      rocks.computeBoundingSphere();
    }
  }, [layout]);

  const peakY = useMemo(() => terrainHeight(0, 0), []);
  const end = useMemo(() => roadAt(1, new THREE.Vector3()), []);
  const endA = MOUNTAIN.theta0 + MOUNTAIN.turns * TAU;
  const signA = MOUNTAIN.theta0 - 0.16;
  const signR = MOUNTAIN.R0 + w + 0.1;

  return (
    <group>
      <mesh geometry={geo.terrain} material={mats.terrain} castShadow receiveShadow />
      {/* diorama edge */}
      <mesh position={[0, 0.006, 0]} material={mats.concrete}>
        <cylinderGeometry args={[2.22, 2.22, 0.012, 160, 1, true]} />
      </mesh>
      <mesh geometry={geo.road} material={mats.road} receiveShadow />
      <mesh geometry={geo.curb} material={mats.concrete} castShadow receiveShadow />
      <mesh geometry={geo.cap} material={mats.concrete} castShadow receiveShadow />
      <mesh geometry={geo.wall} material={mats.wall} castShadow receiveShadow />
      <mesh geometry={geo.rail} material={mats.galv} castShadow />
      <instancedMesh ref={postsRef} args={[undefined, undefined, layout.posts.length]} material={mats.post} castShadow>
        <boxGeometry args={[0.007, 0.036, 0.007]} />
      </instancedMesh>
      <instancedMesh ref={crownsRef} args={[geo.pine, undefined, layout.trees.length]} material={mats.foliage} castShadow receiveShadow />
      <instancedMesh ref={trunksRef} args={[undefined, undefined, layout.trees.length]} material={mats.bark} castShadow>
        <cylinderGeometry args={[0.007, 0.01, 0.06, 6]} />
      </instancedMesh>
      <instancedMesh ref={rocksRef} args={[undefined, undefined, layout.rocks.length]} material={mats.rock} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.05, 0]} />
      </instancedMesh>

      {/* winding-road warning sign at the foot of the climb */}
      <group position={[Math.cos(signA) * signR, 0, Math.sin(signA) * signR]} rotation={[0, 0.25, 0]}>
        <mesh position={[0, 0.13, 0]} material={mats.post} castShadow>
          <cylinderGeometry args={[0.006, 0.006, 0.26, 8]} />
        </mesh>
        <mesh position={[0, 0.23, 0.007]} rotation={[0, 0, Math.PI / 4]} material={mats.sign}>
          <planeGeometry args={[0.1, 0.1]} />
        </mesh>
        <mesh position={[0, 0.23, 0.004]} rotation={[0, Math.PI, Math.PI / 4]} material={mats.signBack}>
          <planeGeometry args={[0.1, 0.1]} />
        </mesh>
      </group>
      {/* road-end barrier at the summit car park */}
      <group position={[end.x, end.y, end.z]} rotation={[0, -endA, 0]}>
        {[-1, 1].map((sd) => (
          <mesh key={sd} position={[sd * (w - 0.02), 0.025, 0]} material={mats.post}>
            <boxGeometry args={[0.008, 0.05, 0.008]} />
          </mesh>
        ))}
        <mesh position={[0, 0.045, 0.006]} material={mats.barrier}>
          <boxGeometry args={[2 * w - 0.02, 0.022, 0.006]} />
        </mesh>
      </group>
      {/* summit cairn and Merah Putih flag */}
      <group position={[0, peakY - 0.02, 0]}>
        <mesh position={[0, 0.17, 0]} material={mats.post} castShadow>
          <cylinderGeometry args={[0.006, 0.007, 0.34, 8]} />
        </mesh>
        <mesh position={[0.065, 0.305, 0]}>
          <planeGeometry args={[0.13, 0.04]} />
          <meshStandardMaterial color="#d61f26" roughness={0.75} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0.065, 0.265, 0]}>
          <planeGeometry args={[0.13, 0.04]} />
          <meshStandardMaterial color="#f7f7f5" roughness={0.75} side={THREE.DoubleSide} />
        </mesh>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position={[Math.cos(i * 1.3) * 0.04, 0.012 + (i % 2) * 0.02, Math.sin(i * 1.3) * 0.04]} rotation={[i, i * 2, 0]} material={mats.post} castShadow>
            <dodecahedronGeometry args={[0.025, 0]} />
          </mesh>
        ))}
      </group>

      <MountainCar carRef={carRef} />
    </group>
  );
};

/* ==================================================================== */
/* 3. KAPAK BAJI — splitting axe and log on a chopping block            */
/* ==================================================================== */

export const SPLIT = { stumpR: 0.6, stumpH: 0.3, logR: 0.4, logH: 0.82, headH: 0.56, eyeV: 0.445, stroke: 0.56 };

/** Half-thickness of the axe head (x) at height v above the edge: convex cheeks into the eye. */
function headHalfT(v: number) {
  if (v <= 0) return 0.003;
  if (v >= 0.36) return 0.104;
  const s = v / 0.36;
  return 0.003 + 0.101 * (1 - Math.pow(1 - s, 1.7));
}

/**
 * Axe edge comes down from just above the log; the halves pivot on their outer bottom edges
 * so that the crack mouth matches the wedge thickness at the log top (contact, no overlap).
 */
export function poseSplitter(t: number, axe: THREE.Object3D | null, left: THREE.Object3D | null, right: THREE.Object3D | null) {
  const { stumpH, logH, logR, stroke } = SPLIT;
  const top = stumpH + 0.002 + logH;
  const edgeY = top + 0.03 - t * stroke;
  if (axe) axe.position.y = edgeY;
  const hw = headHalfT(Math.max(0, top - edgeY));
  const a = Math.asin(Math.min(0.9, (hw + 0.004) / logH)) * (top - edgeY > 0 ? 1 : 0) + 0.12 * smooth(t, 0.75, 1);
  const halves: [THREE.Object3D | null, number][] = [
    [left, -1],
    [right, 1],
  ];
  for (const [o, sd] of halves) {
    if (!o) continue;
    o.rotation.z = -sd * a;
    o.position.x = sd * (0.004 + logR * (1 - Math.cos(a)));
    o.position.y = stumpH + 0.002 + logR * Math.sin(a);
  }
}

function buildAxeHead() {
  const { headH } = SPLIT;
  const ROWS = 44;
  const LOOP = 48;
  const GRIND = 0.16;
  const hz = (v: number) => 0.138 + 0.08 * Math.pow(1 - smooth(v, 0, 0.3), 1.4);
  const pos: number[] = [];
  const rowsV: number[] = [];
  const pushRow = (v: number, scale: number) => {
    const tx = headHalfT(v) * scale;
    const hzv = hz(v) * scale;
    for (let j = 0; j < LOOP; j++) {
      const ph = (j / LOOP) * TAU;
      const c = Math.cos(ph);
      const s = Math.sin(ph);
      const px = tx * Math.sign(c) * Math.pow(Math.abs(c), 0.35);
      const pz = hzv * Math.sign(s) * Math.pow(Math.abs(s), 0.35);
      const smile = 0.045 * (pz / 0.218) ** 2 * (1 - smooth(v, 0, 0.2));
      pos.push(px, v + smile, pz);
    }
    rowsV.push(v);
  };
  for (let i = 0; i < ROWS; i++) {
    const f = i / (ROWS - 1);
    pushRow(headH * (f * f * 0.45 + f * 0.55), 1);
  }
  pushRow(headH + 0.012, 0.9);
  const nRows = rowsV.length;
  const bottom = pos.length / 3;
  pos.push(0, -0.0015, 0);
  const topC = pos.length / 3;
  pos.push(0, headH + 0.013, 0);
  const ground: number[] = [];
  const forged: number[] = [];
  for (let i = 0; i < nRows - 1; i++) {
    const list = rowsV[i] < GRIND ? ground : forged;
    for (let j = 0; j < LOOP; j++) {
      const a = i * LOOP + j;
      const b = i * LOOP + ((j + 1) % LOOP);
      const c = (i + 1) * LOOP + j;
      const d = (i + 1) * LOOP + ((j + 1) % LOOP);
      list.push(a, c, b, b, c, d);
    }
  }
  for (let j = 0; j < LOOP; j++) {
    ground.push(bottom, j, (j + 1) % LOOP);
    const r = (nRows - 1) * LOOP;
    forged.push(topC, r + ((j + 1) % LOOP), r + j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const uv: number[] = [];
  for (let k = 0; k < pos.length / 3; k++) uv.push(pos[k * 3 + 2] * 2, pos[k * 3 + 1] * 2);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex([...ground, ...forged]);
  g.addGroup(0, ground.length, 0);
  g.addGroup(ground.length, forged.length, 1);
  g.computeVertexNormals();
  return g;
}

function buildAxeHandle() {
  const pts: [number, number][] = [
    [0, 0],
    [0.052, 0],
    [0.056, 0.006],
    [0.056, 0.3],
    [0.058, 0.36],
    [0.05, 0.6],
    [0.044, 0.95],
    [0.047, 1.3],
    [0.05, 1.62],
    [0.06, 1.74],
    [0.063, 1.8],
    [0.058, 1.86],
    [0.04, 1.885],
    [0, 1.89],
  ];
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 28);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, 0.17);
  g.scale(0.62, 1, 1);
  return g;
}

const LogHalf: React.FC<{
  side: -1 | 1;
  groupRef: React.RefObject<THREE.Group | null>;
  bark: THREE.Material;
  end: THREE.Material;
  split: THREE.Material;
}> = ({ side, groupRef, bark, end, split }) => {
  const { logR: R, logH: H, stumpH } = SPLIT;
  const geo = useOwned(() => {
    const barkG = new THREE.CylinderGeometry(R + 0.008, R + 0.016, H, 48, 1, true, side < 0 ? Math.PI : 0, Math.PI);
    const capStart = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    const top = new THREE.CircleGeometry(R + 0.008, 48, capStart, Math.PI);
    top.rotateX(-Math.PI / 2);
    const bot = new THREE.CircleGeometry(R + 0.016, 48, capStart, Math.PI);
    bot.rotateX(Math.PI / 2);
    return { barkG, top, bot };
  });
  return (
    <group ref={groupRef} position={[side * 0.004, stumpH + 0.002, 0]}>
      <mesh geometry={geo.barkG} position={[0, H / 2, 0]} material={bark} castShadow receiveShadow />
      <mesh geometry={geo.top} position={[0, H, 0]} material={end} receiveShadow />
      <mesh geometry={geo.bot} material={end} />
      <mesh position={[0, H / 2, 0]} rotation={[0, side < 0 ? Math.PI / 2 : -Math.PI / 2, 0]} material={split} receiveShadow>
        <planeGeometry args={[2 * R + 0.02, H]} />
      </mesh>
    </group>
  );
};

export const SplittingAxe: React.FC<{
  axeRef: React.RefObject<THREE.Group | null>;
  logLeftRef: React.RefObject<THREE.Group | null>;
  logRightRef: React.RefObject<THREE.Group | null>;
  /** Rendered inside the moving axe group (origin = cutting edge). */
  axeChildren?: React.ReactNode;
}> = ({ axeRef, logLeftRef, logRightRef, axeChildren }) => {
  const { stumpR, stumpH, logH, eyeV } = SPLIT;
  const geo = useOwned(() => ({
    head: buildAxeHead(),
    handle: buildAxeHandle(),
    stumpBark: new THREE.CylinderGeometry(stumpR + 0.01, stumpR + 0.03, stumpH, 56, 1, true),
    stumpTop: new THREE.CircleGeometry(stumpR + 0.01, 56).rotateX(-Math.PI / 2),
  }));
  const mats = useOwned(() => {
    const bark = barkMaps();
    const endg = endGrainMaps();
    const split = splitFaceMaps();
    return {
      bark: new THREE.MeshStandardMaterial({ map: bark.map, normalMap: bark.normal, normalScale: new THREE.Vector2(1.1, 1.1), roughness: 0.95 }),
      end: new THREE.MeshStandardMaterial({ map: endg.map, normalMap: endg.normal, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.82 }),
      split: new THREE.MeshStandardMaterial({ map: split.map, normalMap: split.normal, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.78, side: THREE.DoubleSide }),
      ground: new THREE.MeshPhysicalMaterial({
        color: '#d4d9df',
        metalness: 0.92,
        roughness: 0.22,
        normalMap: getBrushedMetalMaps([1, 3]).normalMap,
        normalScale: new THREE.Vector2(0.08, 0.08),
        clearcoat: 0.2,
        envMapIntensity: 1.9,
      }),
      forged: new THREE.MeshPhysicalMaterial({
        color: '#34383e',
        metalness: 0.75,
        roughness: 0.44,
        normalMap: getGranularMaps('#808080', 0.2, [2, 2]).normalMap,
        normalScale: new THREE.Vector2(0.22, 0.22),
        clearcoat: 0.35,
        clearcoatRoughness: 0.4,
      }),
      scar: new THREE.MeshStandardMaterial({ color: '#4a3220', roughness: 0.9 }),
    };
  });
  const hickory = useWood({ color: '#f0c893', roughness: 0.5, along: 'v', repeat: [1, 2], clearcoat: 0.55 });
  const chips = useMemo(() => {
    const rand = mulberry32(314);
    return Array.from({ length: 11 }, () => {
      const a = rand() * TAU;
      const r = stumpR + 0.15 + rand() * 0.45;
      return {
        p: [Math.cos(a) * r, 0.008, Math.sin(a) * r] as V3,
        rot: [(rand() - 0.5) * 0.3, rand() * TAU, (rand() - 0.5) * 0.3] as V3,
        s: [0.08 + rand() * 0.1, 0.012, 0.025 + rand() * 0.03] as V3,
      };
    });
  }, [stumpR]);

  return (
    <group>
      {/* Chopping block (stump) with axe scars */}
      <mesh geometry={geo.stumpBark} position={[0, stumpH / 2, 0]} material={mats.bark} castShadow receiveShadow />
      <mesh geometry={geo.stumpTop} position={[0, stumpH, 0]} material={mats.end} receiveShadow />
      {[
        [0.45, 0.2, 0.6],
        [-0.35, -0.38, -0.4],
        [0.1, -0.5, 1.9],
      ].map(([x, z, ry], i) => (
        <mesh key={i} position={[x, stumpH, z]} rotation={[0, ry, 0]} material={mats.scar}>
          <boxGeometry args={[0.12, 0.01, 0.01]} />
        </mesh>
      ))}
      {chips.map((c, i) => (
        <mesh key={i} position={c.p} rotation={c.rot} material={mats.split} castShadow>
          <boxGeometry args={c.s} />
        </mesh>
      ))}

      {/* Log split into two halves (pivot set by poseSplitter) */}
      <LogHalf side={-1} groupRef={logLeftRef} bark={mats.bark} end={mats.end} split={mats.split} />
      <LogHalf side={1} groupRef={logRightRef} bark={mats.bark} end={mats.end} split={mats.split} />

      {/* Splitting axe: forged head (ground bit), hickory handle along -Z; origin = cutting edge */}
      <group ref={axeRef} position={[0, stumpH + logH + 0.032, 0]}>
        <mesh geometry={geo.head} castShadow receiveShadow>
          <primitive object={mats.ground} attach="material-0" />
          <primitive object={mats.forged} attach="material-1" />
        </mesh>
        <Text position={[headHalfT(0.47) + 0.003, 0.47, 0]} rotation={[0, Math.PI / 2, 0]} fontSize={0.032} letterSpacing={0.08} color="#a3abb4" anchorX="center" anchorY="middle">
          BAJI 2,5 kg
        </Text>
        <mesh geometry={geo.handle} position={[0, eyeV, 0]} material={hickory} castShadow receiveShadow />
        {/* wooden kerf wedge + round steel wedge in the handle top */}
        <mesh position={[0, eyeV, 0.1725]} material={mats.scar}>
          <boxGeometry args={[0.006, 0.09, 0.004]} />
        </mesh>
        <mesh position={[0, eyeV + 0.018, 0.1735]} rotation={[Math.PI / 2, 0, 0]} material={mats.ground}>
          <cylinderGeometry args={[0.011, 0.011, 0.006, 16]} />
        </mesh>
        {axeChildren}
      </group>
    </group>
  );
};

/* ==================================================================== */
/* 4. SEKRUP — lead screw turned by a crank, brass nut climbing         */
/* ==================================================================== */

export const SCREW_PITCH = 0.15;
export const NUT_TRAVEL = 0.6;
const SCREW_Y = 1.12;
const R_MAJ = 0.21;
const R_MIN = 0.13;

/** Right-hand thread: turning the screw clockwise (from above) raises the nut by one pitch per turn. */
export function poseScrew(t: number, screw: THREE.Object3D | null, nut: THREE.Object3D | null) {
  const travel = (t - 0.5) * NUT_TRAVEL;
  if (nut) nut.position.y = travel;
  if (screw) screw.rotation.y = -((travel + NUT_TRAVEL / 2) / SCREW_PITCH) * TAU;
}

function threadDepth(s: number) {
  if (s <= 0.128 || s >= 0.872) return 0;
  if (s < 0.438) return (s - 0.128) / 0.31;
  if (s <= 0.562) return 1;
  return (0.872 - s) / 0.31;
}

/** Helical thread surface: one strip per pitch wound over all turns (seamless). */
function buildThread() {
  const P = SCREW_PITCH;
  const yS = 0.3;
  const T = 8.9;
  const PROFILE = [0, 0.128, 0.2, 0.28, 0.36, 0.438, 0.5, 0.562, 0.64, 0.72, 0.8, 0.872, 1];
  const cols = Math.ceil(T * 56) + 1;
  const pos: number[] = [];
  const uv: number[] = [];
  for (const s of PROFILE) {
    for (let j = 0; j < cols; j++) {
      const th = (j / (cols - 1)) * T * TAU;
      const y = yS + s * P + (P * th) / TAU;
      const f = smooth(y, 0.33, 0.48) * (1 - smooth(y, 1.62, 1.76));
      const r = R_MIN + (R_MAJ - R_MIN) * threadDepth(s) * f;
      pos.push(r * Math.sin(th), y - SCREW_Y, r * Math.cos(th));
      uv.push(th / TAU, y * 4);
    }
  }
  const idx: number[] = [];
  for (let k = 0; k < PROFILE.length - 1; k++) {
    for (let j = 0; j < cols - 1; j++) {
      const a = k * cols + j;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function hexPrism(circR: number, depth: number, holeR = 0, bevel = 0.012) {
  const s = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    if (i === 0) s.moveTo(Math.cos(a) * circR, Math.sin(a) * circR);
    else s.lineTo(Math.cos(a) * circR, Math.sin(a) * circR);
  }
  s.closePath();
  if (holeR > 0) {
    const h = new THREE.Path();
    h.absarc(0, 0, holeR, 0, TAU, true);
    s.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(s, {
    depth: depth - 2 * bevel,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 48,
  });
  g.translate(0, 0, -(depth - 2 * bevel) / 2);
  g.rotateX(-Math.PI / 2);
  return g;
}

function annulus(outer: number, inner: number, height: number) {
  const s = new THREE.Shape();
  s.absarc(0, 0, outer, 0, TAU, false);
  const h = new THREE.Path();
  h.absarc(0, 0, inner, 0, TAU, true);
  s.holes.push(h);
  const g = new THREE.ExtrudeGeometry(s, { depth: height - 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 40 });
  g.translate(0, 0, -(height - 0.008) / 2);
  g.rotateX(-Math.PI / 2);
  return g;
}

export const LeadScrew: React.FC<{
  screwRef: React.RefObject<THREE.Group | null>;
  nutRef: React.RefObject<THREE.Mesh | null>;
}> = ({ screwRef, nutRef }) => {
  const geo = useOwned(() => ({
    thread: buildThread(),
    head: hexPrism(0.34, 0.15),
    nut: hexPrism(0.37, 0.26, 0.222),
    bush: annulus(0.065, 0.031, 0.14),
    flange: new THREE.LatheGeometry(
      (
        [
          [0.14, 0],
          [0.29, 0],
          [0.3, 0.006],
          [0.3, 0.035],
          [0.29, 0.042],
          [0.24, 0.05],
          [0.24, 0.17],
          [0.23, 0.18],
          [0.14, 0.18],
          [0.14, 0.1],
        ] as [number, number][]
      ).map(([r, y]) => new THREE.Vector2(r, y)),
      64,
    ),
    washer: new THREE.LatheGeometry(
      (
        [
          [0.2, 0],
          [0.325, 0],
          [0.33, 0.005],
          [0.33, 0.02],
          [0.325, 0.025],
          [0.2, 0.025],
        ] as [number, number][]
      ).map(([r, y]) => new THREE.Vector2(r, y)),
      64,
    ),
    knob: new THREE.LatheGeometry(
      (
        [
          [0, 0],
          [0.045, 0],
          [0.05, 0.03],
          [0.042, 0.08],
          [0.046, 0.15],
          [0.05, 0.19],
          [0.038, 0.215],
          [0, 0.22],
        ] as [number, number][]
      ).map(([r, y]) => new THREE.Vector2(r, y)),
      28,
    ),
  }));
  const mats = useOwned(() => ({
    steel: stainless([4, 1]),
    brass: new THREE.MeshPhysicalMaterial({
      color: '#caa046',
      metalness: 0.95,
      roughness: 0.3,
      normalMap: getBrushedMetalMaps([2, 1]).normalMap,
      normalScale: new THREE.Vector2(0.06, 0.06),
      clearcoat: 0.25,
      clearcoatRoughness: 0.2,
      envMapIntensity: 1.7,
    }),
    chrome: new THREE.MeshPhysicalMaterial({ color: '#e8ecf0', metalness: 1, roughness: 0.14, envMapIntensity: 1.5 }),
    black: new THREE.MeshPhysicalMaterial({ color: '#23272c', metalness: 0.5, roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.3 }),
  }));
  const oak = useWood({ color: '#c99260', roughness: 0.5, repeat: [1.2, 0.8], clearcoat: 0.6 });
  const beech = useWood({ color: '#e9c590', roughness: 0.45, along: 'v', clearcoat: 0.5 });
  const BX = 0.18;
  const ROD_X = 0.55;
  const blockTop = 0.172;

  return (
    <group>
      {/* Varnished oak base on rubber feet + brass plaque */}
      <RoundedBox args={[1.3, 0.16, 0.9]} radius={0.03} smoothness={4} position={[BX, 0.012 + 0.08, 0]} material={oak} castShadow receiveShadow />
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[BX + sx * 0.55, 0.006, sz * 0.36]}>
            <cylinderGeometry args={[0.05, 0.05, 0.012, 20]} />
            <RubberMaterial color="#111317" />
          </mesh>
        )),
      )}
      <RoundedBox args={[0.56, 0.075, 0.008]} radius={0.003} position={[BX, 0.092, 0.454]} material={mats.brass} />
      <Text position={[BX, 0.092, 0.4605]} fontSize={0.03} letterSpacing={0.1} color="#3b2a10" anchorX="center" anchorY="middle">
        ULIR  P = 15 mm
      </Text>

      {/* Brass bearing flange (bolt turns in it) with 4 cap screws */}
      <mesh geometry={geo.flange} position={[0, blockTop, 0]} material={mats.brass} castShadow receiveShadow />
      {Array.from({ length: 4 }, (_, i) => {
        const a = (i / 4) * TAU + Math.PI / 4;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.27, blockTop + 0.041, Math.sin(a) * 0.27]} material={mats.steel}>
            <cylinderGeometry args={[0.018, 0.018, 0.012, 16]} />
          </mesh>
        );
      })}

      {/* Guide rod that stops the nut from turning */}
      <mesh position={[ROD_X, (blockTop + 1.74) / 2, 0]} material={mats.chrome} castShadow>
        <cylinderGeometry args={[0.025, 0.025, 1.74 - blockTop, 20]} />
      </mesh>
      <mesh position={[ROD_X, blockTop + 0.025, 0]} material={mats.brass}>
        <cylinderGeometry args={[0.06, 0.066, 0.05, 28]} />
      </mesh>
      <mesh position={[ROD_X, 1.755, 0]} material={mats.chrome}>
        <sphereGeometry args={[0.04, 20, 14]} />
      </mesh>

      <group position={[0, SCREW_Y, 0]}>
        {/* Rotating screw: thread, core, shank, washer, hex head, crank */}
        <group ref={screwRef}>
          <mesh geometry={geo.thread} material={mats.steel} castShadow receiveShadow />
          <mesh position={[0, 1.04 - SCREW_Y, 0]} material={mats.steel}>
            <cylinderGeometry args={[R_MIN - 0.002, R_MIN - 0.002, 1.52, 40]} />
          </mesh>
          <mesh position={[0, 1.77 - SCREW_Y, 0]} material={mats.steel} castShadow>
            <cylinderGeometry args={[0.2, 0.2, 0.14, 48]} />
          </mesh>
          <mesh geometry={geo.washer} position={[0, 1.84 - SCREW_Y, 0]} material={mats.steel} castShadow />
          <mesh geometry={geo.head} position={[0, 1.865 + 0.075 - SCREW_Y, 0]} material={mats.steel} castShadow />
          <Text position={[0.0, 2.0205 - SCREW_Y, 0.2]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.05} color="#7b8490" anchorX="center" anchorY="middle">
            A2-70
          </Text>
          {/* crank: hub, arm, beech knob with brass ferrule */}
          <mesh position={[0, 2.048 - SCREW_Y, 0]} material={mats.black} castShadow>
            <cylinderGeometry args={[0.11, 0.12, 0.07, 32]} />
          </mesh>
          <RoundedBox args={[0.58, 0.045, 0.09]} radius={0.018} position={[0.27, 2.07 - SCREW_Y, 0]} material={mats.black} castShadow />
          <mesh position={[0.52, 2.105 - SCREW_Y, 0]} material={mats.brass}>
            <cylinderGeometry args={[0.03, 0.034, 0.025, 20]} />
          </mesh>
          <mesh geometry={geo.knob} position={[0.52, 2.115 - SCREW_Y, 0]} material={beech} castShadow />
        </group>

        {/* Brass hex nut (the scene moves it in y); ear + bushing ride the guide rod */}
        <mesh ref={nutRef} geometry={geo.nut} material={mats.brass} castShadow receiveShadow>
          <RoundedBox args={[0.24, 0.1, 0.08]} radius={0.015} position={[0.42, 0, 0]} material={mats.brass} castShadow />
          <mesh geometry={geo.bush} position={[ROD_X, 0, 0]} material={mats.brass} castShadow />
        </mesh>
      </group>
    </group>
  );
};
