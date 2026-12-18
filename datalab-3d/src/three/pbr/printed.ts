import * as T from "three";
import {
  FONT_STACK,
  HAND_FONT,
  cached,
  canvasToHeight,
  fbm,
  heightToNormal,
  makeCanvas,
  mulberry32,
  redrawWhenFontsReady,
  requestRender,
  toTexture,
  valueNoise,
  whenFontsReady,
} from "./canvas";
import { tally } from "../../plot";

/**
 * Printed artwork drawn on canvases: label cards, the ruler face (with matching
 * normal and metal/roughness maps), the scale's seven-segment display and the
 * graduated cylinder's scale.
 */

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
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

export function hashString(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function paperGrain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  amount: number,
) {
  const rand = mulberry32(seed);
  const n = Math.round((w * h) / 110);
  for (let k = 0; k < n; k++) {
    ctx.fillStyle = `rgba(70,55,40,${(rand() * amount).toFixed(3)})`;
    ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 1.6, 1 + rand() * 1.6);
  }
}

/** Sets a bold font no larger than `px` that makes `text` fit `maxW`. */
function fitFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxW: number,
  px: number,
  family: string,
  weight: number | string,
) {
  ctx.font = `${weight} ${px}px ${family}`;
  const w = ctx.measureText(text).width;
  if (w > maxW) ctx.font = `${weight} ${Math.floor((px * maxW) / w)}px ${family}`;
}

/* ------------------------------------------------------------------ plates */

export interface PlateSpec {
  /** plate size in world units, used for the canvas aspect only */
  w: number;
  h: number;
  bg: string;
  ink: string;
  /** Kalam (the notebook hand) instead of Nunito */
  hand?: boolean;
}

/** Canvas width of a printed card: 640 px, more for long banners so the text stays crisp. */
const plateWidth = (w: number) => Math.min(1280, Math.max(640, Math.round(w * 256)));

export interface PlateFace {
  tex: T.CanvasTexture;
  /** repaint the card with another label (and tally) */
  set: (label: string, count?: number) => void;
}

/**
 * Printed card face: paper tint, fine grain, a thin keyline, a centred label and an
 * optional tally. One canvas is reused whenever the label changes (a dragged ruler
 * flag changes it dozens of times a second).
 */
export function createPlateFace(spec: PlateSpec): PlateFace {
  const W = plateWidth(spec.w);
  const H = Math.max(48, Math.round((W * spec.h) / spec.w));
  const { canvas, ctx } = makeCanvas(W, H);
  const tex = toTexture(canvas, T.SRGBColorSpace, [1, 1], false);
  tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping;
  const seed = hashString(spec.bg + spec.w.toFixed(2));
  const paint = (label: string, count?: number) => {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = spec.bg;
    ctx.fillRect(0, 0, W, H);
    const sheen = ctx.createLinearGradient(0, 0, 0, H);
    sheen.addColorStop(0, "rgba(255,255,255,0.28)");
    sheen.addColorStop(0.5, "rgba(255,255,255,0)");
    sheen.addColorStop(1, "rgba(60,40,10,0.08)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, W, H);
    paperGrain(ctx, W, H, seed, 0.06);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(70,50,20,0.16)";
    roundRect(ctx, 11, 11, W - 22, H - 22, Math.min(26, H * 0.22));
    ctx.stroke();
    ctx.fillStyle = spec.ink;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const family = spec.hand ? HAND_FONT : FONT_STACK;
    const weight = spec.hand ? 700 : 800;
    const hasTally = count !== undefined;
    const size = Math.min(hasTally ? H * 0.4 : H * 0.6, 120);
    fitFont(ctx, label, W * 0.9, size, family, weight);
    // Kalam sits a little low in its box
    ctx.fillText(label, W / 2, hasTally ? H * 0.31 : H * 0.52 + (spec.hand ? 2 : 0));
    if (hasTally) {
      const d = Math.min(17 * (W / 600), (W * 0.78) / Math.max(1, count));
      tally(ctx, count, W / 2 - (count * d) / 2, H * 0.76, W * 0.78, H * 0.36);
    }
  };
  return {
    tex,
    set(label, count) {
      redrawWhenFontsReady(tex, () => paint(label, count));
    },
  };
}

/* ------------------------------------------------------------------ ruler */

export const RULER_PX_PER_MM = 12;
export const RULER_H = 220 * RULER_PX_PER_MM;
export const RULER_W = Math.round((RULER_H * 0.58) / 4.62);
/** Canvas row of the 0 cm tick (the face is 21 cm of scale plus margins). */
export const RULER_ZERO_Y = RULER_H - 5 * RULER_PX_PER_MM;

export interface RulerSet {
  map: T.Texture;
  normalMap: T.Texture;
  /** packed: G = roughness, B = metalness */
  ormMap: T.Texture;
}

/** The 21 cm ruler face: engraved or printed graduations plus its normal and packed roughness/metal maps. */
export function getRulerSet(steel: boolean): RulerSet {
  return cached(`ruler:${steel}`, () => {
    const W = RULER_W;
    const H = RULER_H;
    const rand = mulberry32(steel ? 11 : 12);
    const { canvas, ctx } = makeCanvas(W, H);
    const { canvas: oc, ctx: octx } = makeCanvas(W, H);
    const { canvas: hc, ctx: hctx } = makeCanvas(W, H);
    const { canvas: nc, ctx: nctx } = makeCanvas(W, H);
    const ink = steel ? "#10181d" : "#2a190c";

    // ---- body: brushed steel or varnished beech, streaks running along the ruler
    const streak = fbm(W, H, 3, 150, 3, rand);
    const fineStreak = valueNoise(W, H, 6, 520, rand);
    const body = ctx.createImageData(W, H);
    const rough = octx.createImageData(W, H);
    const height = hctx.createImageData(W, H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const n = streak[i] * 0.7 + fineStreak[i] * 0.3;
        let hv: number;
        if (steel) {
          const k = 0.91 + n * 0.12;
          body.data[i * 4] = 214 * k;
          body.data[i * 4 + 1] = 222 * k;
          body.data[i * 4 + 2] = 230 * k;
          rough.data[i * 4 + 1] = (0.3 + n * 0.22) * 255;
          rough.data[i * 4 + 2] = 255;
          hv = 0.72 + (n - 0.5) * 0.06;
        } else {
          const ring = 0.5 + 0.5 * Math.sin(n * 26 + streak[i] * 8);
          const k = 0.86 + ring * 0.2 + (n - 0.5) * 0.1;
          body.data[i * 4] = 232 * k;
          body.data[i * 4 + 1] = 196 * k;
          body.data[i * 4 + 2] = 146 * k;
          rough.data[i * 4 + 1] = (0.5 + n * 0.18) * 255;
          rough.data[i * 4 + 2] = 0;
          hv = 0.7 + (ring - 0.5) * 0.08;
        }
        body.data[i * 4 + 3] = 255;
        rough.data[i * 4] = 255;
        rough.data[i * 4 + 3] = 255;
        const b = Math.min(255, Math.max(0, hv * 255));
        height.data[i * 4] = height.data[i * 4 + 1] = height.data[i * 4 + 2] = b;
        height.data[i * 4 + 3] = 255;
      }
    }

    /** Ink on the albedo, engraved (lower) in the height map, matt in the roughness map. */
    const paint = () => {
      ctx.putImageData(body, 0, 0);
      octx.putImageData(rough, 0, 0);
      hctx.putImageData(height, 0, 0);
      const mark = (y: number, len: number, thick: number) => {
        ctx.fillStyle = ink;
        ctx.fillRect(0, y - thick / 2, len, thick);
        octx.fillStyle = "rgb(255,190,0)";
        octx.fillRect(0, y - thick / 2, len, thick);
        hctx.fillStyle = "#3a3a3a";
        hctx.fillRect(0, y - thick / 2, len, thick);
      };
      for (let j = 0; j <= 210; j++) {
        mark(
          RULER_ZERO_Y - j * RULER_PX_PER_MM,
          j % 10 === 0 ? W * 0.47 : j % 5 === 0 ? W * 0.34 : W * 0.18,
          j % 10 === 0 ? 9 : 3.6,
        );
      }
      const label = (text: string, x: number, y: number, px: number) => {
        for (const [c, fill] of [
          [ctx, ink],
          [octx, "rgb(255,190,0)"],
          [hctx, "#3a3a3a"],
        ] as const) {
          c.font = `800 ${px}px ${FONT_STACK}`;
          c.textAlign = "center";
          c.textBaseline = "middle";
          c.fillStyle = fill;
          c.fillText(text, x, y);
        }
      };
      for (let c = 0; c <= 21; c++)
        label(String(c), W * 0.74, RULER_ZERO_Y - c * 10 * RULER_PX_PER_MM, Math.round(W * 0.235));
      label("cm", W * 0.74, RULER_ZERO_Y - 216.5 * RULER_PX_PER_MM, Math.round(W * 0.2));
      nctx.drawImage(heightToNormal(canvasToHeight(hc), W, H, 1.7, false), 0, 0);
    };
    paint();

    const set: RulerSet = {
      map: toTexture(canvas, T.SRGBColorSpace, [1, 1], false),
      normalMap: toTexture(nc, T.NoColorSpace, [1, 1], false),
      ormMap: toTexture(oc, T.NoColorSpace, [1, 1], false),
    };
    // the numerals are drawn again once Nunito is really available
    void whenFontsReady().then(() => {
      paint();
      set.map.needsUpdate = true;
      set.normalMap.needsUpdate = true;
      set.ormMap.needsUpdate = true;
      requestRender();
    });
    return set;
  });
}

/* ------------------------------------------------------------ seven-segment */

const SEGMENTS: Record<string, string> = {
  "0": "abcdef",
  "1": "bc",
  "2": "abdeg",
  "3": "abcdg",
  "4": "bcfg",
  "5": "acdfg",
  "6": "acdefg",
  "7": "abc",
  "8": "abcdefg",
  "9": "abcdfg",
};

function segmentDigit(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  lit: string,
  on: string,
  off: string,
) {
  const t = w * 0.17;
  const hor = (cy: number) => {
    ctx.beginPath();
    ctx.moveTo(x + t * 0.55, cy);
    ctx.lineTo(x + t * 1.05, cy - t / 2);
    ctx.lineTo(x + w - t * 1.05, cy - t / 2);
    ctx.lineTo(x + w - t * 0.55, cy);
    ctx.lineTo(x + w - t * 1.05, cy + t / 2);
    ctx.lineTo(x + t * 1.05, cy + t / 2);
    ctx.closePath();
  };
  const ver = (cx: number, y0: number, y1: number) => {
    ctx.beginPath();
    ctx.moveTo(cx, y0 + t * 0.55);
    ctx.lineTo(cx + t / 2, y0 + t * 1.05);
    ctx.lineTo(cx + t / 2, y1 - t * 1.05);
    ctx.lineTo(cx, y1 - t * 0.55);
    ctx.lineTo(cx - t / 2, y1 - t * 1.05);
    ctx.lineTo(cx - t / 2, y0 + t * 1.05);
    ctx.closePath();
  };
  const mid = y + h / 2;
  const parts: Record<string, () => void> = {
    a: () => hor(y + t / 2),
    b: () => ver(x + w - t / 2, y, mid),
    c: () => ver(x + w - t / 2, mid, y + h),
    d: () => hor(y + h - t / 2),
    e: () => ver(x + t / 2, mid, y + h),
    f: () => ver(x + t / 2, y, mid),
    g: () => hor(mid),
  };
  for (const k of "abcdefg") {
    parts[k]();
    ctx.fillStyle = lit.includes(k) ? on : off;
    if (lit.includes(k)) {
      ctx.shadowColor = on;
      ctx.shadowBlur = 16;
    }
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

/** The balance's LCD: unlit "888" ghost segments with the reading lit over them. */
export function getLcdTexture(value: number, unit: string) {
  return cached(`lcd:${value}:${unit}`, () => {
    const W = 512;
    const H = 192;
    const { canvas, ctx } = makeCanvas(W, H);
    const { canvas: ec, ctx: ectx } = makeCanvas(W, H);
    const draw = (c: CanvasRenderingContext2D, bg: string, on: string, off: string) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);
      const text = String(Math.round(value)).padStart(3, " ");
      const dw = 92;
      const dh = 132;
      const gap = 22;
      const x0 = 40;
      for (let i = 0; i < 3; i++) {
        segmentDigit(c, x0 + i * (dw + gap), 30, dw, dh, SEGMENTS[text[i]] ?? "", on, off);
      }
      c.fillStyle = on;
      c.font = `800 62px ${FONT_STACK}`;
      c.textAlign = "left";
      c.textBaseline = "alphabetic";
      c.shadowColor = on;
      c.shadowBlur = 12;
      c.fillText(unit, x0 + 3 * (dw + gap) + 8, 150);
      c.shadowBlur = 0;
    };
    draw(ctx, "#0b1c14", "#9dffb4", "#12301f");
    draw(ectx, "#000000", "#9dffb4", "#000000");
    return {
      map: toTexture(canvas, T.SRGBColorSpace, [1, 1], false),
      emissive: toTexture(ec, T.SRGBColorSpace, [1, 1], false),
    };
  });
}

/* ------------------------------------------------------ cylinder graduations */

export const CYL_UNITS_H = 4.9;
export const CYL_PX_PER_UNIT = 320;
export const CYL_ARC_W = 512 / CYL_PX_PER_UNIT;

/** Graduated-cylinder scale decal: 1 mL ticks, longer every 5 mL, numerals every 10 mL. 0.07 units per mL. */
export function getCylinderScale() {
  return cached("cyl-scale", () => {
    const W = 512;
    const H = Math.round(CYL_UNITS_H * CYL_PX_PER_UNIT);
    const { canvas, ctx } = makeCanvas(W, H);
    const ink = "#0f2d3a";
    const tex = toTexture(canvas, T.SRGBColorSpace, [1, 1], false);
    tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping;
    redrawWhenFontsReady(tex, () => {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = ink;
      for (let mL = 0; mL <= 68; mL++) {
        const y = (CYL_UNITS_H - (0.12 + mL * 0.07)) * CYL_PX_PER_UNIT;
        const len = mL % 10 === 0 ? 200 : mL % 5 === 0 ? 130 : 66;
        ctx.fillRect(36, y - (mL % 10 === 0 ? 3 : 1.6), len, mL % 10 === 0 ? 6 : 3.2);
        if (mL % 10 === 0 && mL > 0) {
          ctx.font = `800 52px ${FONT_STACK}`;
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(String(mL), 260, y);
        }
      }
      ctx.font = `800 40px ${FONT_STACK}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("mL", 260, (CYL_UNITS_H - (0.12 + 66 * 0.07)) * CYL_PX_PER_UNIT);
    });
    return tex;
  });
}
