import * as THREE from 'three';
import { FONT_STACK, cached, canvasToHeight, heightToNormal, makeCanvas, mulberry32, redrawWhenFontsReady, toTexture } from './canvas';

/**
 * Printed artwork drawn on canvases: numerals on the tiles, paper name plates,
 * the beaker scale, the ruler, the felt's stitching … Text uses the HUD fonts and
 * is redrawn once web fonts finish loading.
 */

/** Hand-lettered display face used by the HUD titles. */
export const DISPLAY_FONT = `"Kalam", ${FONT_STACK}`;

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

export function paperGrain(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number, amount: number, light = false) {
  const rand = mulberry32(seed);
  const n = Math.round((w * h) / 90);
  for (let k = 0; k < n; k++) {
    const a = rand() * amount;
    ctx.fillStyle = light ? `rgba(255,255,255,${a.toFixed(3)})` : `rgba(60,50,40,${a.toFixed(3)})`;
    ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 1.5, 1 + rand() * 1.5);
  }
}

export function hashString(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, anisotropy = 8) {
  const { canvas, ctx } = makeCanvas(w, h);
  const tex = toTexture(canvas, THREE.SRGBColorSpace, [1, 1], false);
  tex.anisotropy = anisotropy;
  redrawWhenFontsReady(tex, () => {
    ctx.clearRect(0, 0, w, h);
    draw(ctx);
  });
  return tex;
}

/** Sets a bold font no larger than `px` that makes `text` fit `maxW`. */
function fitFont(ctx: CanvasRenderingContext2D, text: string, maxW: number, px: number, family = FONT_STACK, weight = 700) {
  ctx.font = `${weight} ${px}px ${family}`;
  const w = ctx.measureText(text).width;
  if (w > maxW) ctx.font = `${weight} ${Math.floor((px * maxW) / w)}px ${family}`;
}

/* ------------------------------------------------------------ tile numerals */

export interface TileLabelSpec {
  /** numerator, or the whole text when there is no bottom line */
  top: string;
  bottom?: string;
  /** fill of the printed numerals */
  ink: string;
  /** soft outline that keeps the numerals readable on any colour */
  edge: string;
}

export interface TileLabel {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  /** width / height of the decal */
  aspect: number;
}

/**
 * Pad-printed numerals for a tile's top face: a stacked fraction (n over d) or a
 * single number. The same artwork also feeds a normal map, so the print sits in
 * a very slightly raised, moulded relief.
 */
export function getTileLabel(spec: TileLabelSpec): TileLabel {
  const key = `tile-label:${spec.top}|${spec.bottom ?? ''}|${spec.ink}|${spec.edge}`;
  return cached(key, () => {
    const stacked = spec.bottom !== undefined;
    const W = stacked ? 192 : 256;
    const H = stacked ? 384 : 192;
    const { canvas, ctx } = makeCanvas(W, H);
    const { canvas: hc, ctx: hctx } = makeCanvas(W, H);
    const map = toTexture(canvas, THREE.SRGBColorSpace, [1, 1], false);
    const flat = makeCanvas(W, H).canvas;
    const normalMap = toTexture(flat, THREE.NoColorSpace, [1, 1], false);

    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      hctx.fillStyle = '#000';
      hctx.fillRect(0, 0, W, H);
      hctx.filter = 'blur(2px)';
      for (const c of [ctx, hctx]) {
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineJoin = 'round';
        c.lineCap = 'round';
      }
      const put = (text: string, y: number, px: number, maxW: number) => {
        fitFont(ctx, text, maxW, px);
        ctx.lineWidth = 15;
        ctx.strokeStyle = spec.edge;
        ctx.strokeText(text, W / 2, y);
        ctx.fillStyle = spec.ink;
        ctx.fillText(text, W / 2, y);
        hctx.font = ctx.font;
        hctx.fillStyle = '#fff';
        hctx.fillText(text, W / 2, y);
      };
      if (stacked) {
        put(spec.top, H * 0.265, 150, W * 0.84);
        put(spec.bottom as string, H * 0.75, 150, W * 0.84);
        ctx.strokeStyle = spec.edge;
        ctx.lineWidth = 26;
        ctx.beginPath();
        ctx.moveTo(W * 0.15, H * 0.505);
        ctx.lineTo(W * 0.85, H * 0.505);
        ctx.stroke();
        ctx.strokeStyle = spec.ink;
        ctx.lineWidth = 13;
        ctx.stroke();
        hctx.strokeStyle = '#fff';
        hctx.lineWidth = 13;
        hctx.beginPath();
        hctx.moveTo(W * 0.15, H * 0.505);
        hctx.lineTo(W * 0.85, H * 0.505);
        hctx.stroke();
      } else {
        put(spec.top, H * 0.52, 132, W * 0.9);
      }
      hctx.filter = 'none';
      normalMap.image = heightToNormal(canvasToHeight(hc), W, H, 2.6, false);
      normalMap.needsUpdate = true;
      map.needsUpdate = true;
    };
    draw();
    if (typeof document !== 'undefined' && document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(draw);
    return { map, normalMap, aspect: W / H };
  });
}

/* ------------------------------------------------------------ paper name plates */

export interface Plate {
  tex: THREE.CanvasTexture;
  /** width / height */
  aspect: number;
}

const plates = new Map<string, Plate>();
const measure = typeof document !== 'undefined' ? makeCanvas(8, 8).ctx : null;

/**
 * A small paper name plate (coloured band, hand lettering). Plates are cached by
 * text; the cache keeps the most recent 80 so sliders that rewrite a label
 * every tick don't pile up textures.
 */
/** Pixel size of a plate for this text (it grows with the words, one line or two). */
function plateSize(text: string, sub: string | undefined) {
  const H = sub ? 214 : 156;
  let textW = text.length * 30;
  if (measure) {
    measure.font = `700 62px ${DISPLAY_FONT}`;
    textW = measure.measureText(text).width;
    if (sub) {
      measure.font = `600 38px ${FONT_STACK}`;
      textW = Math.max(textW, measure.measureText(sub).width * 1.25);
    }
  }
  const W = Math.min(1200, Math.max(300, Math.ceil((textW + 110) / 8) * 8));
  return { W, H };
}

/** Width ÷ height of the plate for this text, without painting it. */
export function getLabelPlateAspect(text: string, sub?: string) {
  const { W, H } = plateSize(text, sub);
  return W / H;
}

export function getLabelPlate(text: string, sub: string | undefined, accent: string): Plate {
  const key = `${text}|${sub ?? ''}|${accent}`;
  const hit = plates.get(key);
  if (hit) {
    plates.delete(key);
    plates.set(key, hit);
    return hit;
  }
  const { W, H } = plateSize(text, sub);
  const tex = canvasTexture(W, H, (ctx) => {
    const band = H * 0.15;
    ctx.save();
    roundRect(ctx, 3, 3, W - 6, H - 6, 24);
    ctx.clip();
    ctx.fillStyle = '#fffdf7';
    ctx.fillRect(0, 0, W, H);
    paperGrain(ctx, W, H, hashString(key), 0.05);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, W, band);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(0, band - 4, W, 4);
    ctx.restore();
    ctx.strokeStyle = 'rgba(40,30,20,0.12)';
    ctx.lineWidth = 4;
    roundRect(ctx, 3, 3, W - 6, H - 6, 24);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#2b2a28';
    const mid = band + (H - band) / 2;
    fitFont(ctx, text, W - 60, 62, DISPLAY_FONT);
    ctx.fillText(text, W / 2, sub ? mid - 24 : mid + 3);
    if (sub) {
      ctx.fillStyle = '#6a655d';
      fitFont(ctx, sub, W - 60, 38, FONT_STACK, 600);
      ctx.fillText(sub, W / 2, mid + 40);
    }
  });
  const plate = { tex, aspect: W / H };
  plates.set(key, plate);
  if (plates.size > 80) {
    const oldest = plates.keys().next().value as string;
    plates.get(oldest)?.tex.dispose();
    plates.delete(oldest);
  }
  return plate;
}

/* ------------------------------------------------------------ measuring scale */

/**
 * Printed graduations for the measuring cups: `ticks` equal steps, bottom (0) to
 * the full mark. Decimal cups (10 ticks) read 0,1 … 1,0; the others i/n.
 */
export function getCupScaleTexture(ticks: number, ink = '#1d3563', mode: 'fraction' | 'liter' = 'fraction'): THREE.CanvasTexture {
  return cached(`cup-scale:${ticks}:${ink}:${mode}`, () => {
    const W = 256;
    const H = 512;
    return canvasTexture(W, H, (ctx) => {
      ctx.lineCap = 'round';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const label = (i: number) => (mode === 'liter' ? `${i} L` : ticks === 10 ? (i === 10 ? '1,0' : `0,${i}`) : `${i}/${ticks}`);
      const every = ticks > 8 ? 2 : 1;
      for (let i = 1; i <= ticks; i++) {
        const y = H * (0.93 - (i / ticks) * 0.84);
        const major = i === ticks || i % every === 0;
        const x1 = 72;
        const x2 = major ? 158 : 130;
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.moveTo(x1, y);
        ctx.lineTo(x2, y);
        ctx.stroke();
        ctx.strokeStyle = ink;
        ctx.lineWidth = major ? 6 : 4;
        ctx.beginPath();
        ctx.moveTo(x1, y);
        ctx.lineTo(x2, y);
        ctx.stroke();
        if (major) {
          ctx.font = `700 40px ${FONT_STACK}`;
          ctx.lineWidth = 9;
          ctx.strokeStyle = 'rgba(255,255,255,0.85)';
          ctx.strokeText(label(i), x2 + 10, y + 1);
          ctx.fillStyle = ink;
          ctx.fillText(label(i), x2 + 10, y + 1);
        }
      }
    });
  });
}

/* ------------------------------------------------------------ ruler */

/** Printed 0,0 – 3,0 ruler strip: world width `length + 2·pad`, ticks per tenth. */
export function getRulerTexture(length: number, pad: number, depth: number): THREE.CanvasTexture {
  return cached(`ruler:${length}:${pad}:${depth}`, () => {
    const ppu = 480;
    const W = Math.round((length + pad * 2) * ppu);
    const H = Math.round(depth * ppu);
    return canvasTexture(W, H, (ctx) => {
      ctx.fillStyle = '#fff8e8';
      ctx.fillRect(0, 0, W, H);
      paperGrain(ctx, W, H, 11, 0.04);
      const xOf = (t: number) => (pad + (t / 30) * length) * ppu;
      // coloured whole-number bands
      const bands = ['#cfe6ff', '#ffe3c2', '#d4f1d9'];
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = bands[k];
        ctx.fillRect(xOf(k * 10), H * 0.64, xOf(10) - xOf(0), H * 0.3);
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let t = 0; t <= 30; t++) {
        const major = t % 10 === 0;
        const half = t % 5 === 0 && !major;
        const x = xOf(t);
        const len = major ? H * 0.5 : half ? H * 0.34 : H * 0.22;
        ctx.strokeStyle = major ? '#c0392b' : '#2a2a28';
        ctx.lineWidth = major ? 9 : half ? 6 : 4;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.moveTo(x, H * 0.06);
        ctx.lineTo(x, H * 0.06 + len);
        ctx.stroke();
        if (major || half) {
          ctx.fillStyle = major ? '#c0392b' : '#4a463f';
          ctx.font = `700 ${major ? Math.round(H * 0.24) : Math.round(H * 0.17)}px ${FONT_STACK}`;
          const s = t === 30 ? '3,0' : t === 20 ? '2,0' : t === 10 ? '1,0' : t === 0 ? '0,0' : `${Math.floor(t / 10)},${t % 10}`;
          ctx.fillText(s, x, H * (major ? 0.8 : 0.78));
        }
      }
      ctx.strokeStyle = 'rgba(40,30,20,0.18)';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, W - 6, H - 6);
    });
  });
}

/* ------------------------------------------------------------ felt stitching */

/** Dashed blanket-stitch outline for the play mat (transparent, drawn inside the mat's edge). */
export function getStitchTexture(width: number, depth: number, radius: number, color: string): THREE.CanvasTexture {
  return cached(`stitch:${width}:${depth}:${radius}:${color}`, () => {
    const ppu = 130;
    const W = Math.round(width * ppu);
    const H = Math.round(depth * ppu);
    return canvasTexture(W, H, (ctx) => {
      const inset = 5;
      ctx.lineCap = 'round';
      ctx.setLineDash([16, 12]);
      ctx.lineWidth = 6.5;
      ctx.strokeStyle = 'rgba(0,0,0,0.16)';
      roundRect(ctx, inset + 1.5, inset + 2, W - inset * 2, H - inset * 2, radius * ppu);
      ctx.stroke();
      ctx.strokeStyle = color;
      roundRect(ctx, inset, inset, W - inset * 2, H - inset * 2, radius * ppu);
      ctx.stroke();
    });
  });
}

/* ------------------------------------------------------------ emblem stickers */

/** A round emoji sticker (fruit, athlete …) for the number-line pawns. */
export function getEmblemTexture(emoji: string, bg: string): THREE.CanvasTexture {
  return cached(`emblem:${emoji}:${bg}`, () =>
    canvasTexture(192, 192, (ctx) => {
      const g = ctx.createRadialGradient(80, 70, 10, 96, 96, 94);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(1, bg);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(96, 96, 90, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `104px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
      ctx.fillText(emoji, 96, 104);
    }),
  );
}

/* ------------------------------------------------------------ straw */

/** Candy-striped paper straw (diagonal bands of `color` and white). */
export function getStrawTexture(color: string): THREE.CanvasTexture {
  return cached(`straw:${color}`, () => {
    const tex = canvasTexture(64, 256, (ctx) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 64, 256);
      ctx.fillStyle = color;
      for (let k = -4; k < 12; k++) {
        ctx.beginPath();
        ctx.moveTo(0, k * 32);
        ctx.lineTo(64, k * 32 - 28);
        ctx.lineTo(64, k * 32 - 28 + 16);
        ctx.lineTo(0, k * 32 + 16);
        ctx.closePath();
        ctx.fill();
      }
    });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  });
}
