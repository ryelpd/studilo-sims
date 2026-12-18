import * as THREE from 'three';
import { cached, canvasToHeight, fbm, heightToNormal, makeCanvas, mulberry32, rgbToCanvas, smoothstep, toTexture, valueNoise } from './canvas';

/** Procedural PBR surfaces: felt, cake crumb, icing with sprinkles, cookies. */

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Short dense wool fibres (tileable normal map). */
export function getFeltNormal(): THREE.Texture {
  return cached('tex:felt-normal', () => {
    const S = 256;
    const rand = mulberry32(2024);
    const coarse = fbm(S, S, 24, 24, 3, rand);
    const fine = valueNoise(S, S, 128, 128, rand);
    const h = new Float32Array(S * S);
    for (let i = 0; i < h.length; i++) h[i] = coarse[i] * 0.45 + fine[i] * 0.55;
    return toTexture(heightToNormal(h, S, S, 2.2), THREE.NoColorSpace);
  });
}

export interface SurfaceMaps {
  map: THREE.Texture;
  normalMap: THREE.Texture;
}

/** Golden sponge crumb with air pockets (world-unit UVs on extruded cake parts). */
export function getSpongeMaps(): SurfaceMaps {
  return cached('maps:sponge', () => {
    const S = 256;
    const rand = mulberry32(77);
    const blotch = fbm(S, S, 4, 4, 3, rand);
    const pores = valueNoise(S, S, 90, 90, rand);
    const grain = valueNoise(S, S, 128, 128, rand);
    const rgb = new Float32Array(S * S * 3);
    const h = new Float32Array(S * S);
    const base = [248, 214, 136];
    const dark = [232, 186, 102];
    for (let i = 0; i < S * S; i++) {
      const pit = smoothstep(0.7, 0.9, pores[i]);
      const t = Math.min(1, blotch[i] * 0.55 + pit * 0.5);
      const k = 0.97 + grain[i] * 0.06;
      rgb[i * 3] = mix(base[0], dark[0], t) * k;
      rgb[i * 3 + 1] = mix(base[1], dark[1], t) * k;
      rgb[i * 3 + 2] = mix(base[2], dark[2], t) * k;
      h[i] = 0.7 - pit * 0.4 + grain[i] * 0.1;
    }
    return {
      map: toTexture(rgbToCanvas(rgb, S, S), THREE.SRGBColorSpace),
      normalMap: toTexture(heightToNormal(h, S, S, 2.2), THREE.NoColorSpace),
    };
  });
}

const SPRINKLES = ['#ff4d6d', '#ffd23f', '#3bceac', '#4cc9f0', '#ffffff', '#b388ff', '#ff9f1c'];

/** Glossy icing with soft marbling and (optionally) rainbow sprinkles. */
export function getIcingMaps(color: string, sprinkles: boolean): SurfaceMaps {
  return cached(`maps:icing:${color}:${sprinkles}`, () => {
    const S = 512;
    const { canvas, ctx } = makeCanvas(S);
    const { canvas: hc, ctx: hctx } = makeCanvas(S);
    const rand = mulberry32(31 + color.length * 7 + (sprinkles ? 5 : 0));
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, S, S);
    hctx.fillStyle = '#808080';
    hctx.fillRect(0, 0, S, S);
    // soft marbling: lighter and darker swirls
    for (let k = 0; k < 26; k++) {
      const x = rand() * S;
      const y = rand() * S;
      const r = 50 + rand() * 90;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const light = rand() > 0.5;
      g.addColorStop(0, light ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.07)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      for (const dx of [-S, 0, S]) {
        for (const dy of [-S, 0, S]) {
          ctx.save();
          ctx.translate(dx, dy);
          ctx.fillStyle = g;
          ctx.fillRect(x - r, y - r, r * 2, r * 2);
          ctx.restore();
        }
      }
    }
    if (sprinkles) {
      ctx.lineCap = 'round';
      hctx.lineCap = 'round';
      for (let k = 0; k < 84; k++) {
        const x = rand() * S;
        const y = rand() * S;
        const a = rand() * Math.PI;
        const len = 11 + rand() * 7;
        const col = SPRINKLES[Math.floor(rand() * SPRINKLES.length)];
        for (const dx of [-S, 0, S]) {
          for (const dy of [-S, 0, S]) {
            const px = x + dx;
            const py = y + dy;
            if (px < -30 || px > S + 30 || py < -30 || py > S + 30) continue;
            const ox = Math.cos(a) * len;
            const oy = Math.sin(a) * len;
            ctx.strokeStyle = 'rgba(0,0,0,0.18)';
            ctx.lineWidth = 9.5;
            ctx.beginPath();
            ctx.moveTo(px - ox + 1.5, py - oy + 2);
            ctx.lineTo(px + ox + 1.5, py + oy + 2);
            ctx.stroke();
            ctx.strokeStyle = col;
            ctx.lineWidth = 8;
            ctx.beginPath();
            ctx.moveTo(px - ox, py - oy);
            ctx.lineTo(px + ox, py + oy);
            ctx.stroke();
            hctx.strokeStyle = '#ffffff';
            hctx.lineWidth = 8;
            hctx.beginPath();
            hctx.moveTo(px - ox, py - oy);
            hctx.lineTo(px + ox, py + oy);
            hctx.stroke();
          }
        }
      }
    }
    return {
      map: toTexture(canvas, THREE.SRGBColorSpace),
      normalMap: toTexture(heightToNormal(canvasToHeight(hc), S, S, sprinkles ? 3.4 : 0.6), THREE.NoColorSpace),
    };
  });
}

/**
 * Round cookie top (planar UVs): radial golden-brown baking gradient, with
 * chocolate chips for the picked ones or a pale vanilla dough for the rest.
 */
export function getCookieMaps(chips: boolean): SurfaceMaps {
  return cached(`maps:cookie:${chips}`, () => {
    const S = 512;
    const rand = mulberry32(chips ? 905 : 311);
    const mottle = fbm(S, S, 9, 9, 3, rand);
    const crumb = valueNoise(S, S, 120, 120, rand);
    const rgb = new Float32Array(S * S * 3);
    const hh = new Float32Array(S * S);
    const inner = chips ? [236, 190, 112] : [247, 226, 186];
    const outer = chips ? [190, 124, 52] : [226, 190, 132];
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const i = y * S + x;
        const r = Math.min(1, Math.hypot(x / S - 0.5, y / S - 0.5) * 2);
        const edge = smoothstep(0.55, 1, r);
        const k = 0.9 + mottle[i] * 0.2 + (crumb[i] - 0.5) * 0.1;
        rgb[i * 3] = mix(inner[0], outer[0], edge) * k;
        rgb[i * 3 + 1] = mix(inner[1], outer[1], edge) * k;
        rgb[i * 3 + 2] = mix(inner[2], outer[2], edge) * k;
        hh[i] = 0.5 + (mottle[i] - 0.5) * 0.5 + (crumb[i] - 0.5) * 0.35;
      }
    }
    const albedo = rgbToCanvas(rgb, S, S);
    const actx = albedo.getContext('2d', { willReadFrequently: true })!;
    const { canvas: hc, ctx: hctx } = makeCanvas(S);
    const hImg = hctx.createImageData(S, S);
    for (let i = 0; i < S * S; i++) {
      const v = Math.max(0, Math.min(255, hh[i] * 255));
      hImg.data[i * 4] = hImg.data[i * 4 + 1] = hImg.data[i * 4 + 2] = v;
      hImg.data[i * 4 + 3] = 255;
    }
    hctx.putImageData(hImg, 0, 0);
    if (chips) {
      const chipRand = mulberry32(4242);
      for (let k = 0; k < 11; k++) {
        const a = chipRand() * Math.PI * 2;
        const d = Math.sqrt(chipRand()) * 0.34;
        const cx = S * (0.5 + Math.cos(a) * d);
        const cy = S * (0.5 + Math.sin(a) * d);
        const size = 22 + chipRand() * 16;
        const pts: [number, number][] = [];
        const n = 6 + Math.floor(chipRand() * 3);
        for (let j = 0; j < n; j++) {
          const t = (j / n) * Math.PI * 2;
          const rr = size * (0.72 + chipRand() * 0.4);
          pts.push([cx + Math.cos(t) * rr, cy + Math.sin(t) * rr * 0.86]);
        }
        const path = () => {
          actx.beginPath();
          pts.forEach(([px, py], j) => (j === 0 ? actx.moveTo(px, py) : actx.lineTo(px, py)));
          actx.closePath();
        };
        path();
        actx.fillStyle = '#3f2314';
        actx.fill();
        actx.lineJoin = 'round';
        actx.lineWidth = 3;
        actx.strokeStyle = '#2c180d';
        actx.stroke();
        actx.beginPath();
        actx.moveTo(pts[0][0], pts[0][1]);
        actx.lineTo(pts[1][0], pts[1][1]);
        actx.lineTo(cx, cy);
        actx.closePath();
        actx.fillStyle = 'rgba(160,100,60,0.5)';
        actx.fill();
        hctx.beginPath();
        pts.forEach(([px, py], j) => (j === 0 ? hctx.moveTo(px, py) : hctx.lineTo(px, py)));
        hctx.closePath();
        hctx.fillStyle = '#ffffff';
        hctx.fill();
      }
    }
    return {
      map: toTexture(albedo, THREE.SRGBColorSpace, [1, 1], false),
      normalMap: toTexture(heightToNormal(canvasToHeight(hc), S, S, chips ? 3.2 : 2.4, false), THREE.NoColorSpace, [1, 1], false),
    };
  });
}
