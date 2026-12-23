import { SCENE } from '../../math/cerita';
import { cerita, hasilOf, storyOf } from '../../store/labStore';
import { PAD_RATIO, pad } from '../../store/padStore';
import { notify } from '../../store/uiStore';
import { bendaHref, bendaSize } from '../kit/benda';
import { assetHref, wadahHref } from './CeritaScene';
import { PIC, TATA, gambar, jendela, tokohOf } from './tata';

/* Kartu Cerita Hitungku (PNG): the picture as the child acted it out, the story and their own result. */

const load = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = src;
  });

const TENS = '#16a34a';
const ONES = '#ea580c';
const ACC = '#26477d';
const SANS = '"Google Sans", Arial, sans-serif';

export async function kartuCanvas(): Promise<HTMLCanvasElement> {
  const s = cerita.get();
  const st = storyOf(s);
  const T = TATA[s.scene];
  const CW = 1400;
  const CH = 1000;
  const c = document.createElement('canvas');
  c.width = CW;
  c.height = CH;
  const g = c.getContext('2d')!;
  await document.fonts?.load?.('700 40px Kalam').catch(() => undefined);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, CW, CH);
  g.textBaseline = 'middle';
  g.fillStyle = '#222120';
  g.font = '700 46px Kalam, cursive';
  g.fillText('Kartu Cerita Hitungku', PIC.x, 60);
  g.textAlign = 'right';
  g.font = `500 26px ${SANS}`;
  g.fillStyle = '#6b6862';
  g.fillText('Nama: ____________________', PIC.x + PIC.w, 60);
  g.textAlign = 'left';

  g.save();
  g.translate(PIC.x, 110);
  g.beginPath();
  g.roundRect(0, 0, PIC.w, PIC.h, 12);
  g.clip();
  const bg = await load(assetHref(`${SCENE[s.scene].bg}/base`));
  const bh = (PIC.w * bg.height) / bg.width;
  g.drawImage(bg, 0, PIC.h - bh, PIC.w, bh);
  const wadah = await load(wadahHref(s.scene));
  for (const p of T.props) g.drawImage(wadah, p.x, p.y, p.w, p.h);
  const list = tokohOf(s);
  const kids = st.actor === 'anak';
  if (kids)
    for (const cell of T.cells) {
      const j = jendela(cell);
      g.fillStyle = '#d3e6ef';
      g.beginPath();
      g.roundRect(j.x, j.y, j.w, j.h, 12);
      g.fill();
    }
  for (const t of [...list].sort((a, b) => Number(!a.inside) - Number(!b.inside))) {
    const id = gambar(st.actor, t.id);
    const im = await load(bendaHref(id));
    const { w, h } = bendaSize(id, t.s);
    g.save();
    if (kids && t.inside) {
      const j = jendela(T.cells[t.id]);
      g.beginPath();
      g.roundRect(j.x, j.y, j.w, j.h, 12);
      g.clip();
    }
    g.drawImage(im, t.x - w / 2, t.y - h / 2, w, h);
    g.restore();
  }
  g.restore();

  st.lines.forEach((l, i) => {
    g.font = `${i === 1 ? 700 : 500} 34px ${SANS}`;
    g.fillStyle = i === 1 ? ACC : '#222120';
    g.fillText(l, PIC.x, 740 + i * 62);
  });
  const y = 810;
  g.font = `700 100px ${SANS}`;
  let x = 800;
  const num = (n: number) => {
    const t = String(n);
    t.split('').forEach((d, i) => {
      g.fillStyle = t.length > 1 && i === 0 ? TENS : ONES;
      g.fillText(d, x, y);
      x += g.measureText(d).width;
    });
  };
  const op = (t: string) => {
    g.fillStyle = ACC;
    x += 24;
    g.fillText(t, x, y);
    x += g.measureText(t).width + 24;
  };
  num(st.a);
  op(s.sign === '-' ? '−' : '+');
  num(s.moved);
  op('=');
  const strokes = pad.get().cerita;
  if (s.answer !== null || !strokes.length) num(s.answer ?? hasilOf(s));
  else {
    const w = 190;
    const h = w * PAD_RATIO;
    g.strokeStyle = ACC;
    g.lineWidth = 7;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const k of strokes) {
      g.beginPath();
      k.forEach(([px, py], i) => (i ? g.lineTo(x + px * w, y - h / 2 + py * h) : g.moveTo(x + px * w, y - h / 2 + py * h)));
      if (k.length === 1) g.lineTo(x + k[0][0] * w + 0.1, y - h / 2 + k[0][1] * h);
      g.stroke();
    }
  }
  return c;
}

export async function simpanKartu() {
  const c = await kartuCanvas();
  const url = c.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = 'kartu-cerita-hitungku.png';
  a.click();
  notify('Kartu ceritamu tersimpan!');
}
