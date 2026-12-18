import * as THREE from 'three';
import type { ThemeStickerItem } from '../../../types/probability';
import { FONT_STACK, cached, makeCanvas, mulberry32, redrawWhenFontsReady, toTexture } from './canvas';

/**
 * Printed artwork drawn on canvases: the machine's legend band, tent cards,
 * lane paint, number plates … Text uses the HUD fonts and is redrawn once web
 * fonts finish loading.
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

/* ------------------------------------------------------------ glyphs */

type Pattern = ThemeStickerItem['pattern'];

/** The six colour-blind-safe pattern marks of the theme packs, centred on (cx, cy) with "radius" s. */
export function glyphPath(ctx: CanvasRenderingContext2D, pattern: Pattern, cx: number, cy: number, s: number) {
  ctx.beginPath();
  switch (pattern) {
    case 'star': {
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        const r = k % 2 === 0 ? s : s * 0.45;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      break;
    }
    case 'heart': {
      ctx.moveTo(cx, cy + s * 0.9);
      ctx.bezierCurveTo(cx - s * 1.25, cy + s * 0.05, cx - s * 0.95, cy - s * 0.95, cx, cy - s * 0.3);
      ctx.bezierCurveTo(cx + s * 0.95, cy - s * 0.95, cx + s * 1.25, cy + s * 0.05, cx, cy + s * 0.9);
      ctx.closePath();
      break;
    }
    case 'bolt': {
      const pts: [number, number][] = [
        [0.2, -1],
        [-0.6, 0.12],
        [-0.08, 0.12],
        [-0.3, 1],
        [0.62, -0.25],
        [0.06, -0.25],
      ];
      pts.forEach(([x, y], k) => (k === 0 ? ctx.moveTo(cx + x * s, cy + y * s) : ctx.lineTo(cx + x * s, cy + y * s)));
      ctx.closePath();
      break;
    }
    case 'diamond': {
      ctx.moveTo(cx, cy - s);
      ctx.lineTo(cx + s * 0.78, cy);
      ctx.lineTo(cx, cy + s);
      ctx.lineTo(cx - s * 0.78, cy);
      ctx.closePath();
      break;
    }
    case 'triangle': {
      ctx.moveTo(cx, cy - s);
      ctx.lineTo(cx + s * 0.95, cy + s * 0.72);
      ctx.lineTo(cx - s * 0.95, cy + s * 0.72);
      ctx.closePath();
      break;
    }
    default:
      ctx.arc(cx, cy, s * 0.82, 0, Math.PI * 2);
  }
}

export function drawGlyph(ctx: CanvasRenderingContext2D, pattern: Pattern, cx: number, cy: number, s: number, fill: string) {
  glyphPath(ctx, pattern, cx, cy, s);
  ctx.fillStyle = fill;
  ctx.fill();
}

/* ------------------------------------------------------------ machine legend */

export interface LegendItem {
  label: string;
  color: string;
  pattern: Pattern;
}

/** Printed band around the gacha housing: big title plus one colour + mark per outcome. */
export function getMachineDecalTexture(items: LegendItem[], title: string, accent: string): THREE.CanvasTexture {
  const key = `decal:${title}:${accent}:${items.map((i) => `${i.color}${i.pattern}`).join('|')}`;
  return cached(key, () =>
    canvasTexture(1600, 256, (ctx) => {
      const W = 1600;
      const H = 256;
      ctx.fillStyle = '#fbf6ea';
      ctx.fillRect(0, 0, W, H);
      paperGrain(ctx, W, H, hashString(key), 0.04);
      ctx.fillStyle = accent;
      ctx.fillRect(0, 0, W, 14);
      ctx.fillRect(0, H - 14, W, 14);
      // title
      ctx.fillStyle = accent;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 150px ${DISPLAY_FONT}`;
      ctx.fillText(title, 470, 138, 860);
      // divider
      ctx.strokeStyle = 'rgba(0,0,0,0.2)';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo(930, 36);
      ctx.lineTo(930, H - 36);
      ctx.stroke();
      ctx.setLineDash([]);
      // legend: one coloured, marked ball per outcome
      const x0 = 960;
      const step = (W - x0 - 20) / Math.max(1, items.length);
      items.forEach((it, k) => {
        const cx = x0 + step * (k + 0.5);
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.arc(cx, H / 2, 60, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 7;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, H / 2, 64, 0, Math.PI * 2);
        ctx.stroke();
        drawGlyph(ctx, it.pattern, cx, H / 2, 32, '#ffffff');
      });
    }),
  );
}

/** Faint diagonal reflections painted on a clear pane (drawn additively over whatever is behind it). */
export function getSheenTexture(): THREE.CanvasTexture {
  return cached('tex:sheen', () =>
    canvasTexture(512, 512, (ctx) => {
      const S = 512;
      ctx.translate(S / 2, S / 2);
      ctx.rotate(-0.62);
      const band = (centre: number, width: number, alpha: number) => {
        const g = ctx.createLinearGradient(centre - width / 2, 0, centre + width / 2, 0);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.5, `rgba(255,255,255,${alpha})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(centre - width / 2, -S, width, S * 2);
      };
      band(-150, 150, 0.2);
      band(-20, 46, 0.14);
      band(150, 90, 0.1);
    }, 4),
  );
}

/* ------------------------------------------------------------ gachapon front panel */

export interface GachaPanelSpec {
  accent: string;
  /** size of the printed plane in world units */
  w: number;
  h: number;
  /** knob and outlet centres relative to the plane centre (world units, y up) */
  knob: [number, number];
  outlet: [number, number];
}

/** Print on the lower front of the gachapon cabinet: turn arrows round the knob plus PUTAR / AMBIL labels. */
export function getGachaPanelTexture(spec: GachaPanelSpec): THREE.CanvasTexture {
  const key = `gacha-panel:${JSON.stringify(spec)}`;
  const PX = 1024;
  const ppu = PX / spec.w;
  const H = Math.round(spec.h * ppu);
  return cached(key, () =>
    canvasTexture(PX, H, (ctx) => {
      const X = (x: number) => PX / 2 + x * ppu;
      const Y = (y: number) => H / 2 - y * ppu;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = spec.accent;
      ctx.fillStyle = spec.accent;

      // two clockwise arrows round the knob
      const kx = X(spec.knob[0]);
      const ky = Y(spec.knob[1]);
      const r = 0.74 * ppu;
      ctx.lineWidth = 0.042 * ppu;
      const arrow = (a0: number, a1: number) => {
        ctx.beginPath();
        ctx.arc(kx, ky, r, a0, a1, false);
        ctx.stroke();
        const hx = kx + Math.cos(a1) * r;
        const hy = ky + Math.sin(a1) * r;
        const len = 0.12 * ppu;
        const half = 0.09 * ppu;
        ctx.beginPath();
        ctx.moveTo(hx - Math.sin(a1) * len, hy + Math.cos(a1) * len);
        ctx.lineTo(hx + Math.cos(a1) * half, hy + Math.sin(a1) * half);
        ctx.lineTo(hx - Math.cos(a1) * half, hy - Math.sin(a1) * half);
        ctx.closePath();
        ctx.fill();
      };
      arrow(-Math.PI * 0.42, Math.PI * 0.08);
      arrow(Math.PI * 0.58, Math.PI * 1.08);

      // labels
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${Math.round(0.17 * ppu)}px ${DISPLAY_FONT}`;
      ctx.fillText('PUTAR', kx, Y(spec.knob[1] + 0.93));
      const ox = X(spec.outlet[0]);
      ctx.fillText('AMBIL', ox, Y(spec.outlet[1] + 0.93));
      // arrow from AMBIL down to the outlet
      ctx.lineWidth = 0.036 * ppu;
      ctx.beginPath();
      ctx.moveTo(ox, Y(spec.outlet[1] + 0.77));
      ctx.lineTo(ox, Y(spec.outlet[1] + 0.58));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ox, Y(spec.outlet[1] + 0.49));
      ctx.lineTo(ox - 0.08 * ppu, Y(spec.outlet[1] + 0.6));
      ctx.lineTo(ox + 0.08 * ppu, Y(spec.outlet[1] + 0.6));
      ctx.closePath();
      ctx.fill();
    }),
  );
}

/* ------------------------------------------------------------ tent card */

export interface CardSpec {
  /** Header text on the coloured band. */
  title: string;
  /** Large figure in the middle (e.g. "2 / 4"). */
  big: string;
  /** Small line under the figure. */
  sub?: string;
  accent?: string;
}

/** Folded paper tent card face (2:1). */
export function getCardTexture(spec: CardSpec): THREE.CanvasTexture {
  const key = `card:${JSON.stringify(spec)}`;
  return cached(key, () =>
    canvasTexture(512, 256, (ctx) => {
      const W = 512;
      const H = 256;
      const accent = spec.accent ?? '#2e5797';
      ctx.fillStyle = '#fbfaf6';
      ctx.fillRect(0, 0, W, H);
      paperGrain(ctx, W, H, hashString(key), 0.05);
      ctx.fillStyle = accent;
      ctx.fillRect(0, 0, W, 62);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 34px ${FONT_STACK}`;
      ctx.fillText(spec.title, W / 2, 33, W - 30);
      ctx.fillStyle = '#222120';
      ctx.font = `700 ${spec.sub ? 76 : 88}px ${FONT_STACK}`;
      ctx.fillText(spec.big, W / 2, spec.sub ? 132 : 156, W - 34);
      if (spec.sub) {
        ctx.fillStyle = '#5b5854';
        ctx.font = `500 32px ${FONT_STACK}`;
        ctx.fillText(spec.sub, W / 2, 208, W - 34);
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.08)';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, W - 4, H - 4);
    }),
  );
}
