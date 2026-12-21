import { PIECE, pieceOutline, type Piece } from '../../../math/susun';
import { notify } from '../../../store/uiStore';
import { getSusun } from '../../../store/susunStore';

/* Simpan PNG: the child's Kreasi Bebas drawn on an offscreen canvas as a
 * white grid-paper sheet with a handwritten title (Kalam), the pieces as
 * paper cut-outs and a short list of the pieces used. */

const W = 1600;
const H = 1200;

function piecesList(ps: Piece[]): string {
  const m = new Map<string, number>();
  ps.forEach((p) => m.set(PIECE[p.kind].name, (m.get(PIECE[p.kind].name) ?? 0) + 1));
  return [...m.entries()].map(([n, c]) => `${c} ${n}`).join(', ');
}

export async function buildCreation(): Promise<HTMLCanvasElement> {
  const s = getSusun();
  const ps = s.free;
  const name = s.childName.trim();
  try {
    await document.fonts?.load('700 64px Kalam');
  } catch {
    /* fall back */
  }
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  // paper with a grid
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(59,110,165,0.12)';
  ctx.lineWidth = 2;
  for (let x = 40; x < W; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 40; y < H; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  // title with a highlighter stroke
  const title = name ? `Karya ${name}` : 'Karyaku';
  ctx.font = '700 72px Kalam, "Google Sans", cursive';
  const tw = ctx.measureText(title).width;
  ctx.strokeStyle = 'rgba(134,239,172,0.6)';
  ctx.lineWidth = 34;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(70, 112);
  ctx.quadraticCurveTo(70 + tw / 2, 104, 80 + tw, 114);
  ctx.stroke();
  ctx.fillStyle = '#222120';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 76, 96);
  ctx.font = '600 30px "Google Sans", system-ui, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText(`BentukLab 2D–3D · Studio Susun · ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`, 78, 160);

  // fit the creation into the sheet
  const outlines = ps.map((p) => ({ p, pts: pieceOutline(p) }));
  const area = { x: 80, y: 210, w: W - 160, h: H - 330 };
  if (outlines.length) {
    const xs = outlines.flatMap((o) => o.pts.map((q) => q[0]));
    const ys = outlines.flatMap((o) => o.pts.map((q) => q[1]));
    const bx = Math.min(...xs);
    const by = Math.min(...ys);
    const bw = Math.max(...xs) - bx || 1;
    const bh = Math.max(...ys) - by || 1;
    const k = Math.min(area.w / bw, area.h / bh, 1.8);
    const ox = area.x + (area.w - bw * k) / 2 - bx * k;
    const oy = area.y + (area.h - bh * k) / 2 - by * k;
    const path = (pts: [number, number][]) => {
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(ox + x * k, oy + y * k) : ctx.moveTo(ox + x * k, oy + y * k)));
      ctx.closePath();
    };
    ctx.lineJoin = 'round';
    for (const { p, pts } of outlines) {
      ctx.save();
      ctx.shadowColor = 'rgba(59,42,20,0.25)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetX = 5;
      ctx.shadowOffsetY = 9;
      path(pts);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.restore();
      path(pts);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 14;
      ctx.stroke();
      ctx.fillStyle = PIECE[p.kind].color;
      ctx.fill();
      ctx.strokeStyle = 'rgba(34,33,32,0.55)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  } else {
    ctx.font = '700 48px Kalam, cursive';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('(papan masih kosong)', area.x + 40, area.y + 120);
  }
  ctx.font = '600 32px "Google Sans", system-ui, sans-serif';
  ctx.fillStyle = '#1e293b';
  ctx.fillText(ps.length ? `Keping: ${piecesList(ps)}` : '', 78, H - 70);
  return c;
}

export async function saveCreationPng() {
  const c = await buildCreation();
  const name = getSusun().childName.trim().replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase();
  c.toBlob((b) => {
    if (!b) return;
    const url = URL.createObjectURL(b);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bentuklab-karya${name ? `-${name}` : ''}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    notify('Gambar karya disimpan (PNG).');
  }, 'image/png');
}
