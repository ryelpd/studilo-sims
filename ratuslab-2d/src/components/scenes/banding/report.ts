import { PLACE, sortAsc, type PlaceId } from '../../../math/bilangan';
import { checkOrder } from '../../../math/banding';
import { CARD_COLORS, getBanding } from '../../../store/bandingStore';
import { MODULE, getUi } from '../../../store/uiStore';

/* ============================================================================
 * Lembar Eksplorasi (Sub-Lab 4B): an offscreen canvas card with the child's
 * name, a snapshot of the number line and the order rail as they lie on the
 * table, the cards, the order chain and the friendly note. Saved as PNG, or
 * printed to PDF through a print-only page that holds just this card (the
 * browser's "Simpan sebagai PDF"; no libraries), like RibuLab's report.
 * ========================================================================== */

const W = 1600;
const H = 1131;
const INK = '#222120';
const HAND = '"Kalam", "Comic Sans MS", cursive';
const SANS = '"Google Sans", Arial, Helvetica, sans-serif';
const PEN = '#26477d';
/** World rect of the scene that goes on the sheet: the number line and the rail. */
const CROP = { x: 18, y: 214, w: 1364, h: 672 };

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = src;
  });
}

async function toDataUrl(href: string): Promise<string> {
  const res = await fetch(href);
  const blob = await res.blob();
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.readAsDataURL(blob);
  });
}

/** The line + rail as an image: the stage SVG cropped to CROP, images inlined, CSS vars resolved. */
async function sceneSnapshot(): Promise<HTMLImageElement | null> {
  const svg = document.querySelector<SVGSVGElement>('[data-stage] svg');
  const frame = svg?.querySelector('[data-banding-world]');
  if (!svg || !frame) return null;
  const sr = svg.getBoundingClientRect();
  const fr = frame.getBoundingClientRect();
  const k = fr.width / 1400;
  const vx = fr.left - sr.left + CROP.x * k;
  const vy = fr.top - sr.top + CROP.y * k;
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('viewBox', `${vx} ${vy} ${CROP.w * k} ${CROP.h * k}`);
  clone.setAttribute('width', String(CROP.w));
  clone.setAttribute('height', String(CROP.h));
  clone.removeAttribute('class');
  clone.setAttribute('style', `font-family: ${SANS}`);
  // no entry animations inside the picture (an <img> may render their first frame)
  clone.querySelectorAll('style').forEach((el) => el.remove());
  clone.querySelectorAll('[class]').forEach((el) => el.removeAttribute('class'));
  clone.querySelectorAll('[data-noprint]').forEach((el) => el.remove());
  const cache = new Map<string, string>();
  for (const im of Array.from(clone.querySelectorAll('image'))) {
    const href = im.getAttribute('href');
    if (!href || href.startsWith('data:')) continue;
    if (!cache.has(href)) cache.set(href, await toDataUrl(href).catch(() => href));
    im.setAttribute('href', cache.get(href)!);
  }
  const mod = MODULE.banding;
  // web fonts and CSS variables are not available inside an <img>-rendered SVG
  const xml = new XMLSerializer()
    .serializeToString(clone)
    .replace(/var\(--font-hand\)/g, "'Chalkboard SE', 'Comic Sans MS', cursive")
    .replace(/var\(--font-sans\)/g, "'Google Sans', Arial, Helvetica, sans-serif")
    .replace(/var\(--mod-tint\)/g, mod.tint)
    .replace(/var\(--mod\)/g, mod.color);
  return loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml));
}

function washi(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, rot: number, color: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rot * Math.PI) / 180);
  ctx.fillStyle = color;
  ctx.shadowColor = 'rgba(74,52,20,0.25)';
  ctx.shadowBlur = 2;
  ctx.shadowOffsetY = 1;
  ctx.fillRect(-w / 2, -15, w, 30);
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  for (let x = -w / 2; x < w / 2; x += 14) ctx.fillRect(x, -15, 7, 30);
  ctx.restore();
}

function highlighter(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.3;
  ctx.lineWidth = 24;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + w / 2, y - 5, x + w, y + 1);
  ctx.stroke();
  ctx.restore();
}

/** A number with its digits coloured by place; returns the width. */
function placeNumber(ctx: CanvasRenderingContext2D, n: number, x: number, y: number, size: number, colorOn: boolean): number {
  const ds = String(n).split('');
  const order: PlaceId[] = ['ratusan', 'puluhan', 'satuan'];
  const places = order.slice(order.length - ds.length);
  ctx.font = `800 ${size}px ${SANS}`;
  let cx = x;
  ds.forEach((d, i) => {
    ctx.fillStyle = colorOn ? PLACE[places[i]].color : INK;
    ctx.fillText(d, cx, y);
    cx += ctx.measureText(d).width;
  });
  return cx - x;
}

/** Draw the whole sheet. */
export async function buildSheet(): Promise<HTMLCanvasElement> {
  const s = getBanding();
  const colorOn = getUi().colorCode;
  try {
    await Promise.all([document.fonts.load(`700 40px Kalam`), document.fonts.load(`400 24px "Google Sans"`), document.fonts.load(`800 24px "Google Sans"`)]);
  } catch {
    /* fonts are optional */
  }
  const [scene, wood] = await Promise.all([sceneSnapshot(), loadImage(`${import.meta.env.BASE_URL}assets/layers/meja/kayu.webp`)]);

  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#d8d5d0';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.shadowColor = 'rgba(20,20,19,0.25)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(36, 36, W - 72, H - 72);
  ctx.restore();
  washi(ctx, 220, 40, 170, -6, 'rgba(167,139,250,0.72)');
  washi(ctx, W - 220, 40, 170, 5, 'rgba(241,214,120,0.8)');

  // header
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 50px ${HAND}`;
  const title = 'Lembar Eksplorasi: Garis Bilangan & Urutan';
  const tw = ctx.measureText(title).width;
  highlighter(ctx, 86, 116, tw + 12, MODULE.banding.color);
  ctx.fillStyle = INK;
  ctx.fillText(title, 90, 120);
  ctx.font = `500 22px ${SANS}`;
  ctx.fillStyle = '#5b5854';
  ctx.fillText('RatusLab 2D · Modul 4 Banding & Urut · Bilangan sampai 100', 92, 158);
  ctx.textAlign = 'right';
  ctx.font = `700 26px ${SANS}`;
  ctx.fillStyle = INK;
  const name = s.name.trim();
  ctx.fillText('Nama:', W - 420, 104);
  ctx.textAlign = 'left';
  if (name) {
    ctx.font = `700 34px ${HAND}`;
    ctx.fillStyle = PEN;
    ctx.fillText(name, W - 408, 104);
  }
  ctx.fillStyle = '#9b978f';
  ctx.fillRect(W - 408, 112, 318, 2);
  ctx.textAlign = 'right';
  ctx.font = `400 21px ${SANS}`;
  ctx.fillStyle = '#5b5854';
  ctx.fillText(new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), W - 90, 150);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e2e0dd';
  ctx.fillRect(90, 180, W - 180, 2);

  // the table snapshot (number line + rail)
  const rx = 90;
  const rw = W - 180;
  const rh = (rw * CROP.h) / CROP.w;
  const ry = 204;
  ctx.save();
  ctx.shadowColor = 'rgba(20,20,19,0.2)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = '#c9a774';
  ctx.fillRect(rx, ry, rw, rh);
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.rect(rx, ry, rw, rh);
  ctx.clip();
  if (wood) {
    const k = Math.max(rw / wood.width, rh / wood.height);
    ctx.drawImage(wood, rx + (rw - wood.width * k) / 2, ry + (rh - wood.height * k) / 2, wood.width * k, wood.height * k);
  }
  if (scene) ctx.drawImage(scene, rx, ry, rw, rh);
  ctx.restore();
  ctx.strokeStyle = 'rgba(20,20,19,0.15)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(rx, ry, rw, rh);

  // what the child did
  const values = s.slots.map((ci) => (ci === null ? null : s.cards[ci]));
  const res = checkOrder(values, s.dir);
  let y = ry + rh + 52;
  ctx.font = `700 24px ${SANS}`;
  ctx.fillStyle = '#5b5854';
  ctx.fillText('Kartuku:', 96, y);
  let cx = 96 + ctx.measureText('Kartuku:').width + 20;
  s.cards.forEach((v, ci) => {
    ctx.fillStyle = '#f6f4f0';
    ctx.beginPath();
    ctx.roundRect(cx - 12, y - 32, 86, 44, 10);
    ctx.fill();
    ctx.fillStyle = CARD_COLORS[ci % CARD_COLORS.length];
    ctx.fillRect(cx + 14, y + 6, 36, 4);
    const w = placeNumber(ctx, v, cx, y, 30, colorOn);
    cx += Math.max(w, 62) + 34;
  });
  ctx.font = `700 24px ${SANS}`;
  ctx.fillStyle = '#5b5854';
  ctx.fillText(s.dir === 'naik' ? 'Arah: Terkecil → Terbesar' : 'Arah: Terbesar → Terkecil', 880, y);

  y += 62;
  ctx.font = `700 32px ${HAND}`;
  ctx.fillStyle = INK;
  ctx.fillText('Urutanku di rel:', 96, y);
  ctx.font = `700 40px ${HAND}`;
  ctx.fillStyle = PEN;
  ctx.fillText(res.placed.length ? res.chain : '(rel masih kosong)', 360, y + 2);

  y += 58;
  if (s.checked) {
    ctx.font = `700 26px ${HAND}`;
    ctx.fillStyle = '#5b5854';
    ctx.fillText(`Di garis bilangan (kiri ke kanan): ${sortAsc(s.cards).join(' < ')}`, 96, y);
    ctx.font = `700 26px ${HAND}`;
    ctx.fillStyle = MODULE.banding.color;
    ctx.textAlign = 'right';
    ctx.fillText(res.text, W - 96, y);
    ctx.textAlign = 'left';
  }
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
  const who = getBanding()
    .name.trim()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');
  return `Lembar-Eksplorasi-Urutan${who ? `-${who}` : ''}`;
}

export async function saveSheetPng() {
  const c = await buildSheet();
  await new Promise<void>((resolve) =>
    c.toBlob((b) => {
      if (b) saveBlob(b, `${fileBase()}.png`);
      resolve();
    }, 'image/png'),
  );
}

/** Print-friendly page with just the sheet (the browser's "Simpan sebagai PDF"). */
export async function printSheetPdf() {
  const c = await buildSheet();
  const url = c.toDataURL('image/png');
  document.getElementById('banding-print')?.remove();
  const wrap = document.createElement('div');
  wrap.id = 'banding-print';
  const style = document.createElement('style');
  style.textContent = `
    #banding-print { display: none; }
    @media print {
      @page { size: A4 landscape; margin: 8mm; }
      html, body, #root { height: auto !important; overflow: visible !important; background: #fff !important; }
      body > *:not(#banding-print) { display: none !important; }
      #banding-print { display: block !important; }
      #banding-print img { display: block; width: auto; height: auto; max-width: 100%; max-height: 190mm; margin: 0 auto; }
    }`;
  const img = document.createElement('img');
  img.alt = 'Lembar Eksplorasi Garis Bilangan & Urutan';
  wrap.append(style, img);
  document.body.appendChild(wrap);
  await new Promise<void>((resolve) => {
    img.onload = () => resolve();
    img.onerror = () => resolve();
    img.src = url;
  });
  const oldTitle = document.title;
  document.title = fileBase();
  const cleanup = () => {
    document.title = oldTitle;
    wrap.remove();
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.print();
  // some browsers do not fire afterprint; keep the page for a while then tidy up
  setTimeout(() => document.getElementById('banding-print') === wrap && cleanup(), 60_000);
}
