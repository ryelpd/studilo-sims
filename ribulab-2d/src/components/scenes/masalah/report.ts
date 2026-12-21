import { PLACE } from '../../../math/bilangan';
import { digitsWithPlace, parseStory, type FormSeg } from '../../../math/masalah';
import { formKeyOf, getMasalah } from '../../../store/masalahStore';
import { getUi } from '../../../store/uiStore';
import { FORMS, SCENARIO, dataItems, photoHref, storyOf } from './data';

/* ============================================================================
 * Kartu Laporan Masalah Bilangan (PRD Modul 4, langkah 3): an offscreen
 * canvas card — story photo, the story with coloured numbers, a snapshot of
 * the child's model on the table, the important numbers and the child's own
 * conclusion. Saved as PNG, or printed to PDF through a print-only page that
 * holds just this card (no libraries).
 * ========================================================================== */

const W = 1600;
const H = 1130;
const INK = '#222120';
const HAND = '"Kalam", "Comic Sans MS", cursive';
const SANS = '"Google Sans", Arial, Helvetica, sans-serif';
const PEN = '#26477d';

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

/** The table (world 1600 × 1000) as an image: the stage SVG cropped to the world frame, images inlined. */
async function tableSnapshot(): Promise<HTMLImageElement | null> {
  const svg = document.querySelector<SVGSVGElement>('[data-stage] svg');
  const frame = svg?.querySelector('[data-masalah-world]');
  if (!svg || !frame) return null;
  const sr = svg.getBoundingClientRect();
  const fr = frame.getBoundingClientRect();
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('viewBox', `${fr.left - sr.left} ${fr.top - sr.top} ${fr.width} ${fr.height}`);
  clone.setAttribute('width', '1600');
  clone.setAttribute('height', '1000');
  clone.removeAttribute('class');
  clone.setAttribute('style', 'font-family: "Google Sans", Arial, Helvetica, sans-serif');
  const cache = new Map<string, string>();
  for (const im of Array.from(clone.querySelectorAll('image'))) {
    const href = im.getAttribute('href');
    if (!href || href.startsWith('data:')) continue;
    if (!cache.has(href)) cache.set(href, await toDataUrl(href).catch(() => href));
    im.setAttribute('href', cache.get(href)!);
  }
  // web fonts are not available inside an <img>-rendered SVG: use system stacks
  const xml = new XMLSerializer()
    .serializeToString(clone)
    .replace(/var\(--font-hand\)/g, "'Chalkboard SE', 'Comic Sans MS', cursive")
    .replace(/var\(--font-sans\)/g, "'Google Sans', Arial, Helvetica, sans-serif");
  return loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml));
}

/* ------------------------------------------------------------ rich text */

interface Seg {
  t: string;
  font: string;
  color: string;
  underline?: boolean;
}

/** Lay out segments word by word inside maxW; returns the y after the last line. */
function drawRich(ctx: CanvasRenderingContext2D, segs: Seg[], x: number, y: number, maxW: number, lineH: number, maxLines = 99): number {
  // build words (a word may hold several coloured pieces, e.g. "Rp" + "7" "5" "0")
  const words: Seg[][] = [];
  let cur: Seg[] = [];
  for (const s of segs) {
    for (const part of s.t.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        if (cur.length) words.push(cur);
        cur = [];
      } else cur.push({ ...s, t: part });
    }
  }
  if (cur.length) words.push(cur);
  const width = (w: Seg[]) =>
    w.reduce((acc, s) => {
      ctx.font = s.font;
      return acc + ctx.measureText(s.t).width;
    }, 0);
  ctx.font = segs[0]?.font ?? `24px ${SANS}`;
  const space = ctx.measureText(' ').width;
  let cx = x;
  let line = 0;
  ctx.textBaseline = 'alphabetic';
  for (const w of words) {
    const ww = width(w);
    if (cx > x && cx + ww > x + maxW) {
      line++;
      cx = x;
      if (line >= maxLines) return y + line * lineH;
    }
    for (const s of w) {
      ctx.font = s.font;
      ctx.fillStyle = s.color;
      const sw = ctx.measureText(s.t).width;
      ctx.fillText(s.t, cx, y + line * lineH);
      if (s.underline) {
        ctx.fillRect(cx, y + line * lineH + 6, sw, 2);
      }
      cx += sw;
    }
    cx += space;
  }
  return y + (line + 1) * lineH;
}

function storySegs(src: string, colorOn: boolean, size: number): Seg[] {
  const out: Seg[] = [];
  for (const k of parseStory(src)) {
    if (k.t === 'text') out.push({ t: k.s, font: `400 ${size}px ${SANS}`, color: '#31302d' });
    else if (k.t === 'em') out.push({ t: k.s, font: `700 ${size}px ${SANS}`, color: INK });
    else
      digitsWithPlace(k.n).forEach((d, i) => {
        if (k.n >= 1000 && i === 1) out.push({ t: '.', font: `800 ${size}px ${SANS}`, color: colorOn ? PLACE.ribuan.color : INK });
        out.push({ t: d.d, font: `800 ${size}px ${SANS}`, color: colorOn ? PLACE[d.place].color : INK });
      });
  }
  return out;
}

function formSegs(segs: FormSeg[], answers: Record<string, string>): Seg[] {
  return segs.map((s) => {
    if (typeof s === 'string') return { t: s, font: `400 26px ${SANS}`, color: '#31302d' };
    const a = (answers[s.k] ?? '').trim();
    return a ? { t: a, font: `700 31px ${HAND}`, color: PEN, underline: true } : { t: '______', font: `400 26px ${SANS}`, color: '#a3a09a' };
  });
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
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 24;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + w / 2, y - 5, x + w, y + 1);
  ctx.stroke();
  ctx.restore();
}

/** Draw the whole report card. */
export async function buildReport(): Promise<HTMLCanvasElement> {
  const s = getMasalah();
  const colorOn = getUi().colorCode;
  const key = formKeyOf(s);
  const story = storyOf(s);
  const sc = SCENARIO[s.scenario];
  const photoId = s.scenario === 'sendiri' ? s.custom.photo : sc.photo;
  try {
    await Promise.all([document.fonts.load(`700 40px Kalam`), document.fonts.load(`400 24px "Google Sans"`), document.fonts.load(`700 24px "Google Sans"`)]);
  } catch {
    /* fonts are optional */
  }
  const [photo, table, wood] = await Promise.all([loadImage(photoHref(photoId)), tableSnapshot(), loadImage(`${import.meta.env.BASE_URL}assets/layers/meja/kayu.webp`)]);

  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  // desk + paper sheet
  ctx.fillStyle = '#d8d5d0';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.shadowColor = 'rgba(20,20,19,0.25)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(36, 36, W - 72, H - 72);
  ctx.restore();
  washi(ctx, 200, 40, 170, -6, 'rgba(167,139,250,0.72)');
  washi(ctx, W - 200, 40, 170, 5, 'rgba(241,214,120,0.8)');

  // header
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 52px ${HAND}`;
  const title = 'Kartu Laporan Masalah Bilangan';
  const tw = ctx.measureText(title).width;
  highlighter(ctx, 86, 118, tw + 12, '#7c3aed');
  ctx.fillStyle = INK;
  ctx.fillText(title, 90, 122);
  ctx.font = `500 22px ${SANS}`;
  ctx.fillStyle = '#5b5854';
  ctx.fillText(`RibuLab 2D · Modul 4 Masalah Nyata · ${sc.label}`, 92, 162);
  ctx.textAlign = 'right';
  ctx.font = `700 24px ${SANS}`;
  ctx.fillStyle = INK;
  ctx.fillText(`Nama: ${s.name.trim() || '..................'}`, W - 90, 104);
  ctx.font = `400 21px ${SANS}`;
  ctx.fillStyle = '#5b5854';
  ctx.fillText(new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), W - 90, 140);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e2e0dd';
  ctx.fillRect(90, 186, W - 180, 2);

  // left column: photo + story
  const px = 90;
  const pw = 540;
  const ph = (pw * 9) / 16;
  ctx.save();
  ctx.translate(px + pw / 2, 220 + ph / 2);
  ctx.rotate((-1.5 * Math.PI) / 180);
  ctx.shadowColor = 'rgba(20,20,19,0.22)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#fdfdfb';
  ctx.fillRect(-pw / 2 - 12, -ph / 2 - 12, pw + 24, ph + 70);
  ctx.shadowColor = 'transparent';
  if (photo) ctx.drawImage(photo, -pw / 2, -ph / 2, pw, ph);
  ctx.font = `700 28px ${HAND}`;
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.fillText(story.title, 0, ph / 2 + 42);
  ctx.textAlign = 'left';
  ctx.restore();
  washi(ctx, px + pw / 2, 212, 130, 3, 'rgba(96,165,250,0.68)');

  ctx.font = `700 30px ${HAND}`;
  ctx.fillStyle = INK;
  ctx.fillText('Cerita', px, 620);
  drawRich(ctx, storySegs(story.story, colorOn, 23), px, 658, pw, 34, 7);

  // right column: model on the table
  const rx = 680;
  const rw = W - 90 - rx;
  const rh = (rw * 1000) / 1600;
  ctx.font = `700 30px ${HAND}`;
  ctx.fillStyle = INK;
  ctx.fillText('Model di Meja', rx, 222);
  const tools = [s.tools.dienes && 'Blok Dienes', s.tools.tabel && 'Tabel Nilai Tempat', s.tools.garis && 'Garis Bilangan'].filter(Boolean).join(', ');
  ctx.font = `400 19px ${SANS}`;
  ctx.fillStyle = '#5b5854';
  ctx.textAlign = 'right';
  ctx.fillText(`Alat bantu: ${tools || '-'}`, rx + rw, 220);
  ctx.textAlign = 'left';
  const ry = 240;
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
  if (table) ctx.drawImage(table, rx, ry, rw, rh);
  ctx.restore();
  ctx.strokeStyle = 'rgba(20,20,19,0.15)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(rx, ry, rw, rh);

  // important numbers + tools used
  const items = dataItems(s);
  let y = ry + rh + 42;
  ctx.font = `700 22px ${SANS}`;
  ctx.fillStyle = '#5b5854';
  ctx.fillText('Bilangan penting:', rx, y);
  let cx = rx + ctx.measureText('Bilangan penting:').width + 18;
  for (const it of items.slice(0, 6)) {
    const segs: Seg[] = [{ t: `${it.label} `, font: `600 22px ${SANS}`, color: '#45433f' }, ...storySegs(`{${it.value}}`, colorOn, 24)];
    let w = 0;
    for (const sg of segs) {
      ctx.font = sg.font;
      w += ctx.measureText(sg.t).width;
    }
    if (cx + w + 30 > rx + rw) {
      y += 38;
      cx = rx;
    }
    ctx.fillStyle = '#f2f0ec';
    ctx.beginPath();
    ctx.roundRect(cx - 10, y - 27, w + 20, 38, 19);
    ctx.fill();
    for (const sg of segs) {
      ctx.font = sg.font;
      ctx.fillStyle = sg.color;
      ctx.fillText(sg.t, cx, y);
      cx += ctx.measureText(sg.t).width;
    }
    cx += 30;
  }

  // conclusion
  const by = Math.max(872, y + 26);
  ctx.fillStyle = '#f5f3ff';
  ctx.beginPath();
  ctx.roundRect(70, by, W - 140, H - by - 70, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(124,58,237,0.35)';
  ctx.setLineDash([10, 8]);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = `700 32px ${HAND}`;
  ctx.fillStyle = INK;
  ctx.fillText('Kesimpulanku', 96, by + 44);
  const answers = s.answers[key] ?? {};
  const after = drawRich(ctx, formSegs(FORMS[key] ?? [], answers), 96, by + 86, W - 200, 42, 3);
  const note = (s.notes[key] ?? '').trim();
  if (note) drawRich(ctx, [{ t: 'Catatan: ', font: `700 22px ${SANS}`, color: '#5b5854' }, { t: note, font: `400 27px ${HAND}`, color: PEN }], 96, after + 4, W - 200, 34, 1);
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
  const s = getMasalah();
  const who = s.name.trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
  return `Kartu-Laporan-${SCENARIO[s.scenario].short.replace(/\s+/g, '-')}${who ? `-${who}` : ''}`;
}

export async function saveReportPng() {
  const c = await buildReport();
  await new Promise<void>((resolve) =>
    c.toBlob((b) => {
      if (b) saveBlob(b, `${fileBase()}.png`);
      resolve();
    }, 'image/png'),
  );
}

/** Print-friendly page with just the report card (the browser's "Simpan sebagai PDF"). */
export async function printReportPdf() {
  const c = await buildReport();
  const url = c.toDataURL('image/png');
  document.getElementById('masalah-print')?.remove();
  const wrap = document.createElement('div');
  wrap.id = 'masalah-print';
  const style = document.createElement('style');
  style.textContent = `
    #masalah-print { display: none; }
    @media print {
      @page { size: A4 landscape; margin: 8mm; }
      html, body, #root { height: auto !important; overflow: visible !important; background: #fff !important; }
      body > *:not(#masalah-print) { display: none !important; }
      #masalah-print { display: block !important; }
      #masalah-print img { display: block; width: auto; height: auto; max-width: 100%; max-height: 190mm; margin: 0 auto; }
    }`;
  const img = document.createElement('img');
  img.alt = 'Kartu Laporan Masalah Bilangan';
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
  setTimeout(() => document.getElementById('masalah-print') === wrap && cleanup(), 60_000);
}

