import * as THREE from 'three';
import { FONT_STACK, cached, makeCanvas, mulberry32, redrawWhenFontsReady, toTexture } from './canvas';

/**
 * Printed artwork drawn on canvases: notebook covers, paper tent cards, the
 * beaker's measuring scale, the syrup label, lane paint and the savings strip.
 * Text uses the HUD font and is redrawn once web fonts finish loading.
 */

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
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

function paperGrain(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number, amount: number, light = false) {
  const rand = mulberry32(seed);
  const n = Math.round((w * h) / 90);
  for (let k = 0; k < n; k++) {
    const a = rand() * amount;
    ctx.fillStyle = light ? `rgba(255,255,255,${a.toFixed(3)})` : `rgba(60,50,40,${a.toFixed(3)})`;
    ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 1.5, 1 + rand() * 1.5);
  }
}

function hashString(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const { canvas, ctx } = makeCanvas(w, h);
  const tex = toTexture(canvas, THREE.SRGBColorSpace, [1, 1], false);
  redrawWhenFontsReady(tex, () => {
    ctx.clearRect(0, 0, w, h);
    draw(ctx);
  });
  return tex;
}

/** Laminated exercise-book cover ("buku tulis") in the given colour; top of art = far edge (−z). */
export function getBookCoverTexture(hex: string): THREE.CanvasTexture {
  return cached(`book:${hex}`, () =>
    canvasTexture(512, 680, (ctx) => {
      const W = 512;
      const H = 680;
      ctx.fillStyle = hex;
      ctx.fillRect(0, 0, W, H);
      paperGrain(ctx, W, H, hashString(hex), 0.06, true);
      // cloth binding tape with stitches
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(0, 0, W * 0.085, H);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo(W * 0.11, 10);
      ctx.lineTo(W * 0.11, H - 10);
      ctx.stroke();
      ctx.setLineDash([]);
      // frame
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 5;
      roundRect(ctx, W * 0.16, H * 0.045, W * 0.79, H * 0.91, 18);
      ctx.stroke();
      // title
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 50px ${FONT_STACK}`;
      ctx.fillText('BUKU TULIS', W * 0.555, H * 0.16);
      // name label
      ctx.fillStyle = '#fffdf6';
      roundRect(ctx, W * 0.24, H * 0.27, W * 0.63, H * 0.3, 16);
      ctx.fill();
      ctx.strokeStyle = 'rgba(30,40,60,0.3)';
      ctx.lineWidth = 2;
      ctx.fillStyle = 'rgba(30,40,60,0.55)';
      ctx.font = `500 22px ${FONT_STACK}`;
      ctx.textAlign = 'left';
      ['Nama', 'Kelas', 'Mapel'].forEach((label, k) => {
        const y = H * (0.335 + k * 0.08);
        ctx.fillText(label, W * 0.28, y);
        ctx.beginPath();
        ctx.moveTo(W * 0.42, y + 10);
        ctx.lineTo(W * 0.83, y + 10);
        ctx.stroke();
      });
      // dotted decoration
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      for (let k = 0; k < 9; k++) {
        ctx.beginPath();
        ctx.arc(W * (0.26 + k * 0.075), H * 0.8, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = `700 24px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.fillText('38 LEMBAR', W * 0.555, H * 0.89);
    }),
  );
}

export interface CardSpec {
  /** Header text on the coloured band. */
  title: string;
  /** Large figure in the middle (e.g. "Rp16.000", "2 : 3"). */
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

/**
 * Measuring scale printed on the beaker: one tick per takar, long ticks +
 * numbers every 5. `spanUnits` = how many takar the decal height covers.
 */
export function getBeakerScaleTexture(maxUnits: number, spanUnits: number, aspect: number): THREE.CanvasTexture {
  return cached(`beaker-scale:${maxUnits}:${spanUnits}:${aspect.toFixed(3)}`, () => {
    const H = 1024;
    const W = Math.max(128, Math.round(H * aspect));
    return canvasTexture(W, H, (ctx) => {
      const ink = 'rgba(24,40,70,0.92)';
      ctx.strokeStyle = ink;
      ctx.fillStyle = ink;
      ctx.lineCap = 'round';
      const x0 = W * 0.2;
      for (let k = 1; k <= maxUnits; k++) {
        const y = H * (1 - k / spanUnits);
        const major = k % 5 === 0;
        ctx.lineWidth = major ? 7 : 4.5;
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x0 + W * (major ? 0.36 : 0.2), y);
        ctx.stroke();
        if (major) {
          ctx.font = `700 ${Math.round(W * 0.2)}px ${FONT_STACK}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(k), x0 + W * 0.42, y + 2);
        }
      }
      ctx.font = `700 ${Math.round(W * 0.12)}px ${FONT_STACK}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('takar', x0, H * (1 - (maxUnits + 0.9) / spanUnits));
    });
  });
}

/** Wrap-around syrup bottle label; its front panel is centred at u = 0.5. */
export function getSyrupLabelTexture(): THREE.CanvasTexture {
  return cached('syrup-label', () =>
    canvasTexture(1024, 224, (ctx) => {
      const W = 1024;
      const H = 224;
      ctx.fillStyle = '#fff6e6';
      ctx.fillRect(0, 0, W, H);
      paperGrain(ctx, W, H, 99, 0.05);
      ctx.fillStyle = '#c8102e';
      ctx.fillRect(0, 0, W, H * 0.16);
      ctx.fillRect(0, H * 0.84, W, H * 0.16);
      ctx.fillStyle = '#e8b54a';
      ctx.fillRect(0, H * 0.16, W, 5);
      ctx.fillRect(0, H * 0.84 - 5, W, 5);
      // strawberry
      const sx = W * 0.39;
      const sy = H * 0.52;
      ctx.fillStyle = '#d91e36';
      ctx.beginPath();
      ctx.moveTo(sx, sy + 46);
      ctx.bezierCurveTo(sx - 52, sy + 8, sx - 46, sy - 40, sx, sy - 30);
      ctx.bezierCurveTo(sx + 46, sy - 40, sx + 52, sy + 8, sx, sy + 46);
      ctx.fill();
      ctx.fillStyle = '#ffd86b';
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2;
        const r = 12 + (k % 3) * 9;
        ctx.beginPath();
        ctx.ellipse(sx + Math.cos(a) * r * 0.9, sy + 2 + Math.sin(a) * r * 0.85, 2.6, 4, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#2f8a3a';
      for (const a of [-0.9, -0.3, 0.3, 0.9]) {
        ctx.beginPath();
        ctx.ellipse(sx + Math.sin(a) * 18, sy - 32, 16, 6, a, 0, Math.PI * 2);
        ctx.fill();
      }
      // wordmark
      ctx.fillStyle = '#b30f2a';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `700 70px ${FONT_STACK}`;
      ctx.fillText('SIRUP', W * 0.45, H * 0.43);
      ctx.fillStyle = '#5b2a1e';
      ctx.font = `700 34px ${FONT_STACK}`;
      ctx.fillText('STROBERI', W * 0.452, H * 0.68);
      // fine print on the back
      ctx.fillStyle = 'rgba(80,60,50,0.45)';
      for (let k = 0; k < 4; k++) {
        ctx.fillRect(W * 0.04, H * (0.3 + k * 0.12), W * 0.17, 6);
        ctx.fillRect(W * 0.8, H * (0.3 + k * 0.12), W * 0.16, 6);
      }
    }),
  );
}

export interface LaneSpec {
  name: string;
  lengthU: number;
  widthU: number;
  /** distance from the strip's left end to the start line (units) */
  startU: number;
  /** units per km */
  kmU: number;
  maxKm: number;
}

/** Road paint for one lane: edge lines, chequered start, km ticks + labels, lane name. */
export function getLaneTexture(spec: LaneSpec): THREE.CanvasTexture {
  return cached(`lane:${JSON.stringify(spec)}`, () => {
    const W = 2048;
    const H = Math.round((W * spec.widthU) / spec.lengthU);
    const px = (u: number) => (u / spec.lengthU) * W;
    return canvasTexture(W, H, (ctx) => {
      const paint = 'rgba(246,244,236,0.94)';
      ctx.fillStyle = paint;
      ctx.fillRect(0, H * 0.07, W, H * 0.035);
      ctx.fillRect(0, H * 0.895, W, H * 0.035);
      // chequered start line
      const x0 = px(spec.startU);
      const cw = px(0.075);
      const rows = 8;
      const top = H * 0.105;
      const ch = (H * 0.79) / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < 2; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? paint : 'rgba(30,30,32,0.95)';
          ctx.fillRect(x0 - cw + c * cw, top + r * ch, cw, ch);
        }
      }
      // km ticks along the near edge, labels every 3 km
      ctx.fillStyle = paint;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${Math.round(H * 0.15)}px ${FONT_STACK}`;
      for (let km = 1; km <= spec.maxKm; km++) {
        const x = px(spec.startU + km * spec.kmU);
        const major = km % 3 === 0;
        ctx.fillRect(x - 3, H * (major ? 0.66 : 0.76), 6, H * (major ? 0.235 : 0.135));
        if (major) ctx.fillText(`${km} km`, x, H * 0.56);
      }
      // lane name, painted after the start line
      ctx.font = `700 ${Math.round(H * 0.24)}px ${FONT_STACK}`;
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(246,244,236,0.8)';
      ctx.fillText(spec.name, x0 + px(0.3), H * 0.3);
    });
  });
}

/** Paper strip with one numbered cell per day, laid in front of the coin stacks. */
export function getDayStripTexture(days: number): THREE.CanvasTexture {
  return cached(`days:${days}`, () => {
    const cellW = 128;
    const W = cellW * days;
    const H = 150;
    return canvasTexture(W, H, (ctx) => {
      ctx.fillStyle = '#fbfaf6';
      ctx.fillRect(0, 0, W, H);
      paperGrain(ctx, W, H, 5150 + days, 0.05);
      ctx.strokeStyle = 'rgba(34,33,32,0.18)';
      ctx.lineWidth = 3;
      for (let d = 1; d < days; d++) {
        ctx.beginPath();
        ctx.moveTo(d * cellW, 14);
        ctx.lineTo(d * cellW, H - 14);
        ctx.stroke();
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let d = 0; d < days; d++) {
        const cx = d * cellW + cellW / 2;
        ctx.fillStyle = '#78756f';
        ctx.font = `500 28px ${FONT_STACK}`;
        ctx.fillText('Hari', cx, 40);
        ctx.fillStyle = '#b45309';
        ctx.font = `700 62px ${FONT_STACK}`;
        ctx.fillText(String(d + 1), cx, 98);
      }
    });
  });
}

/**
 * Laminated nameplate on the front edge of the maket base: title, an
 * architect's graphic scale bar of `barM` maket-metres (= 8 cm of model at
 * 1 : 100) labelled in real metres for the chosen scale, and the ratio.
 */
export function getMaketPlateTexture(denom: number, widthM: number, heightM: number, barM: number): THREE.CanvasTexture {
  return cached(`maket-plate:${denom}:${widthM}:${heightM}:${barM}`, () => {
    const W = 2048;
    const H = Math.round((W * heightM) / widthM);
    const ink = '#1f2a37';
    return canvasTexture(W, H, (ctx) => {
      ctx.fillStyle = '#f8f5ec';
      ctx.fillRect(0, 0, W, H);
      paperGrain(ctx, W, H, 707 + denom, 0.04);
      ctx.strokeStyle = 'rgba(31,42,55,0.55)';
      ctx.lineWidth = 3;
      ctx.strokeRect(7, 7, W - 14, H - 14);
      ctx.fillStyle = ink;
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${Math.round(H * 0.4)}px ${FONT_STACK}`;
      ctx.textAlign = 'left';
      ctx.fillText('MAKET TAMAN SEKOLAH', H * 0.45, H * 0.53);
      ctx.textAlign = 'right';
      ctx.fillText(`SKALA 1 : ${denom}`, W - H * 0.45, H * 0.53);

      // graphic scale bar: alternating black / white 2 m segments
      const barW = (barM / widthM) * W;
      const bx = (W - barW) / 2;
      const by = H * 0.36;
      const bh = H * 0.16;
      const seg = 4;
      for (let s = 0; s < seg; s++) {
        ctx.fillStyle = s % 2 === 0 ? ink : '#ffffff';
        ctx.fillRect(bx + (s * barW) / seg, by, barW / seg, bh);
      }
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(bx, by, barW, bh);
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      ctx.font = `600 ${Math.round(H * 0.22)}px ${FONT_STACK}`;
      ctx.fillText(`${barM} cm di maket`, W / 2, H * 0.2);
      const k = denom / 100;
      for (let s = 0; s <= seg; s++) {
        const v = Math.round((barM / seg) * s * k);
        ctx.fillText(s === seg ? `${v} m` : String(v), bx + (s * barW) / seg, by + bh + H * 0.19);
      }
    });
  });
}

/** Green sign board across the school gate. */
export function getGateSignTexture(): THREE.CanvasTexture {
  return cached('maket-gate-sign', () =>
    canvasTexture(1024, 112, (ctx) => {
      ctx.fillStyle = '#2f6b45';
      ctx.fillRect(0, 0, 1024, 112);
      ctx.strokeStyle = '#efe4c4';
      ctx.lineWidth = 6;
      ctx.strokeRect(9, 9, 1006, 94);
      ctx.fillStyle = '#fdf8ea';
      ctx.font = `700 60px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TAMAN SEKOLAH', 512, 60);
    }),
  );
}

/** Sang Merah Putih: red over white. */
export function getFlagTexture(): THREE.CanvasTexture {
  return cached('flag-merah-putih', () =>
    canvasTexture(64, 64, (ctx) => {
      ctx.fillStyle = '#ce1126';
      ctx.fillRect(0, 0, 64, 32);
      ctx.fillStyle = '#f7f6f2';
      ctx.fillRect(0, 32, 64, 32);
    }),
  );
}
