import { artMap, getManifest } from '../../canvas/art';
import { stickerAspect, stickerHref, type StickerId } from '../../kit/sticker';
import { SCENE_INFO, sentenceOf, signGlyph, wrapWords } from '../../../math/cerita';
import { sayText } from '../../../math/speech';
import { currentStory, getCerita } from '../../../store/ceritaStore';
import { MODULE, notify } from '../../../store/uiStore';
import { ink } from './CeritaPad';
import { BOX_POS, PIC_H, PIC_W, posesOf } from './layout';

/* ============================================================================
 * "Kartu Cerita Matematikaku": an offscreen canvas card with the scene as the
 * child acted it out (background + stickers), the story, the colour-coded
 * sentence, what the child wrote (finger pad strokes) or the number card
 * they chose, and their name and the date. Saved as PNG (like RatusLab's
 * Lembar Eksplorasi).
 * ========================================================================== */

const W = 1600;
const H = 1000;
const INK = '#222120';
const PEN = '#26477d';
const HAND = '"Kalam", "Comic Sans MS", cursive';
const SANS = '"Google Sans", Arial, Helvetica, sans-serif';
const PLUS = '#16a34a';
const MINUS = '#e11d48';

const images = new Map<string, Promise<HTMLImageElement | null>>();
function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (!images.has(src))
    images.set(
      src,
      new Promise((resolve) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = () => resolve(null);
        im.src = src;
      }),
    );
  return images.get(src)!;
}

function washi(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, rot: number, color: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rot * Math.PI) / 180);
  ctx.fillStyle = color;
  ctx.shadowColor = 'rgba(74,52,20,0.25)';
  ctx.shadowBlur = 2;
  ctx.shadowOffsetY = 1;
  ctx.fillRect(-w / 2, -16, w, 32);
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  for (let x = -w / 2; x < w / 2; x += 14) ctx.fillRect(x, -16, 7, 32);
  ctx.restore();
}

function highlighter(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, color: string, lw = 26) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.32;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + w / 2, y - 5, x + w, y + 1);
  ctx.stroke();
  ctx.restore();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function drawSticker(ctx: CanvasRenderingContext2D, id: StickerId, cx: number, cy: number, size: number, flip: boolean, alpha = 1) {
  const im = await loadImage(stickerHref(id));
  if (!im) return;
  const asp = stickerAspect(id);
  const w = asp > 1 ? size / asp : size;
  const h = asp > 1 ? size : size * asp;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(im, -w / 2, -h / 2, w, h);
  ctx.restore();
}

/** The scene as acted out, drawn into (x, y, w) keeping 16:9. */
async function drawScene(ctx: CanvasRenderingContext2D, x: number, y: number, w: number) {
  const s = getCerita();
  const story = currentStory(s);
  const h = (w * PIC_H) / PIC_W;
  const k = w / PIC_W;
  const m = getManifest(SCENE_INFO[s.scene].layer);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = '#e8f1e4';
  ctx.fillRect(x, y, w, h);
  if (m) {
    const bg = await loadImage(artMap(m, 0, 0, PIC_W).href(m.base));
    if (bg) ctx.drawImage(bg, x, y, w, h);
  }
  ctx.translate(x, y);
  ctx.scale(k, k);
  if (s.scene === 'bekal' && s.sign === '+') {
    await drawSticker(ctx, 'anak_4', 1222, 395, 300, false);
    await drawSticker(ctx, 'kotak_bekal', BOX_POS.cx, BOX_POS.cy, BOX_POS.size, false);
  }
  const poses = posesOf(story, s.sign, s.moved).sort((p, q) => p.cy + p.size / 2 - (q.cy + q.size / 2));
  for (const p of poses) {
    if (p.ring) {
      ctx.save();
      ctx.globalAlpha = p.opacity;
      ctx.strokeStyle = p.ring;
      ctx.fillStyle = p.ring;
      ctx.lineWidth = 5;
      ctx.beginPath();
      if (s.scene === 'taman') {
        ctx.ellipse(p.cx, p.cy + p.size / 2 - 6, p.size * 0.3, p.size * 0.07, 0, 0, Math.PI * 2);
        ctx.globalAlpha *= 0.42;
        ctx.fill();
      } else {
        ctx.arc(p.cx, p.cy, p.size * 0.42, 0, Math.PI * 2);
        ctx.globalAlpha *= 0.16;
        ctx.fill();
        ctx.globalAlpha = 0.75 * p.opacity;
        ctx.stroke();
      }
      ctx.restore();
    }
    await drawSticker(ctx, p.sticker, p.cx, p.cy, p.size, p.flip, p.opacity);
    if (p.gone && s.scene === 'bekal') {
      ctx.save();
      ctx.strokeStyle = story.colorB;
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 9]);
      ctx.beginPath();
      ctx.arc(p.cx, p.cy, 64, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
  return h;
}

export async function buildStoryCard(): Promise<HTMLCanvasElement> {
  const s = getCerita();
  const story = currentStory(s);
  const sen = sentenceOf(story, s.sign, s.moved);
  const mod = MODULE.cerita;
  try {
    await Promise.all([document.fonts?.load(`700 40px Kalam`), document.fonts?.load(`700 40px "Google Sans"`)]);
  } catch {
    /* fonts are optional */
  }
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // paper
  ctx.fillStyle = '#fffdf8';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(70,110,160,0.16)';
  for (let y = 30; y < H; y += 32) for (let x = 30; x < W; x += 32) ctx.fillRect(x, y, 2, 2);
  ctx.strokeStyle = mod.color;
  ctx.lineWidth = 6;
  roundRect(ctx, 22, 22, W - 44, H - 44, 26);
  ctx.stroke();
  washi(ctx, 70, 44, 160, -40, mod.tape);
  washi(ctx, W - 70, 44, 160, 40, 'rgba(96, 165, 250, 0.6)');

  // title
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 64px ${HAND}`;
  const title = 'Kartu Cerita Matematikaku';
  const tw = ctx.measureText(title).width;
  highlighter(ctx, 76, 100, tw + 16, '#fbbf24', 34);
  ctx.fillStyle = INK;
  ctx.fillText(title, 84, 106);
  ctx.font = `600 28px ${SANS}`;
  ctx.fillStyle = '#78716c';
  ctx.textAlign = 'right';
  ctx.fillText(SCENE_INFO[s.scene].title, W - 100, 104);
  ctx.textAlign = 'left';

  // picture (a print with a white border)
  const px = 80;
  const py = 184;
  const pw = 860;
  const ph = (pw * PIC_H) / PIC_W;
  ctx.save();
  ctx.shadowColor = 'rgba(20,20,19,0.22)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#fff';
  ctx.fillRect(px - 14, py - 14, pw + 28, ph + 28);
  ctx.restore();
  await drawScene(ctx, px, py, pw);
  washi(ctx, px + 4, py - 4, 130, -36, 'rgba(241, 214, 120, 0.8)');
  washi(ctx, px + pw - 4, py - 4, 130, 36, 'rgba(251, 146, 60, 0.72)');

  // story
  const sx = 1000;
  let y = 214;
  ctx.font = `700 40px ${HAND}`;
  ctx.fillStyle = INK;
  ctx.fillText('Ceritaku:', sx, y);
  y += 56;
  story.lines.forEach((line, li) => {
    for (const part of wrapWords(line, 26)) {
      ctx.font = `${li === 2 ? 700 : 600} 34px ${SANS}`;
      ctx.fillStyle = li === 1 ? story.colorB : INK;
      ctx.fillText(part, sx, y);
      y += 46;
    }
    y += 8;
  });

  // sentence (colour-coded): a · sign · b · = · r
  const toks: Array<[string, string]> = s.sign
    ? [
        [String(sen.a), story.colorA],
        [signGlyph(sen.sign), sen.sign === '+' ? PLUS : MINUS],
        [String(sen.b), story.colorB],
        ['=', INK],
        [String(sen.r), INK],
      ]
    : [[`${sen.a}  ?  …  =  ?`, '#a8a29e']];
  ctx.font = `800 132px ${SANS}`;
  const gap = 40;
  const widths = toks.map(([t]) => ctx.measureText(t).width);
  let tx = px + pw / 2 - (widths.reduce((a, b) => a + b, 0) + gap * (toks.length - 1)) / 2;
  const ty = py + ph + 186;
  toks.forEach(([t, col], i) => {
    ctx.fillStyle = col;
    ctx.fillText(t, tx, ty);
    tx += widths[i] + gap;
  });

  // what the child wrote / chose
  const bx = 1000;
  const by = 560;
  const bw = 520;
  const bh = 270;
  ctx.font = `700 36px ${HAND}`;
  ctx.fillStyle = INK;
  ctx.fillText('Hasilku:', bx, by - 16);
  ctx.save();
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#d6d3d1';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 9]);
  roundRect(ctx, bx, by, bw, bh, 18);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  const strokes = s.wrote ? ink.strokes.filter((st) => st.length) : [];
  if (strokes.length) {
    ctx.save();
    ctx.strokeStyle = PEN;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const st of strokes) {
      ctx.beginPath();
      st.forEach(([u, v], i) => (i ? ctx.lineTo(bx + u * bw, by + v * bh) : ctx.moveTo(bx + u * bw, by + v * bh)));
      if (st.length === 1) ctx.lineTo(bx + st[0][0] * bw + 0.1, by + st[0][1] * bh);
      ctx.stroke();
    }
    ctx.restore();
  } else if (s.result !== null) {
    ctx.font = `800 200px ${SANS}`;
    ctx.fillStyle = PEN;
    ctx.textAlign = 'center';
    ctx.fillText(String(s.result), bx + bw / 2, by + bh / 2 + 72);
    ctx.textAlign = 'left';
  }

  // name & date
  const date = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  ctx.font = `700 36px ${HAND}`;
  ctx.fillStyle = INK;
  ctx.fillText('Nama:', bx, 900);
  ctx.fillStyle = PEN;
  ctx.fillText(s.name.trim() || '. . . . . . . . . .', bx + 112, 900);
  ctx.font = `700 28px ${HAND}`;
  ctx.fillStyle = '#57534e';
  ctx.fillText(`Tanggal: ${date}`, bx, 948);
  return c;
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function fileBase(): string {
  const who = getCerita()
    .name.trim()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');
  return `Kartu-Cerita-Matematikaku${who ? `-${who}` : ''}`;
}

let busy = false;
export async function saveStoryCard() {
  if (busy) return;
  busy = true;
  try {
    const c = await buildStoryCard();
    await new Promise<void>((resolve) =>
      c.toBlob((b) => {
        if (b) saveBlob(b, `${fileBase()}.png`);
        resolve();
      }, 'image/png'),
    );
    notify('Kartu ceritamu disimpan!');
    sayText('Kartu ceritamu sudah disimpan.');
  } finally {
    busy = false;
  }
}
