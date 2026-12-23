import { NAMA, baca, kalimat, type Kumpulan } from '../../math/data';
import { diagram, isi, kumpulanSurvei, lab, perJenis, suara, survei } from '../../store/labStore';
import { getUi, notify } from '../../store/uiStore';
import { stikerHref, stikerUkuran } from '../kit/data';

/* Poster Data (PNG): the picture diagram, the tally table and three reading sentences, ready for the classroom wall. */

const load = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = src;
  });
const SANS = '"Google Sans", Arial, sans-serif';
const ACC = '#26477d';
const INK = '#222120';

export function dataPoster(): { m: Kumpulan; counts: number[]; mendatar: boolean } {
  if (getUi().activeModule === 'survei') return { m: kumpulanSurvei(survei.get()), counts: suara(survei.get()), mendatar: false };
  return { m: isi(lab.get().tema), counts: perJenis(lab.get(), 'susun').map((x) => x.length), mendatar: diagram.get().arah === 'mendatar' };
}

export async function posterCanvas({ m, counts, mendatar }: ReturnType<typeof dataPoster>): Promise<HTMLCanvasElement> {
  const c = document.createElement('canvas');
  c.width = 1600;
  c.height = 1130;
  const g = c.getContext('2d')!;
  await Promise.all([document.fonts?.load?.('700 40px Kalam'), document.fonts?.load?.(`700 40px ${SANS}`)].map((p) => p?.catch(() => undefined)));
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.textBaseline = 'middle';
  const text = (t: string, x: number, y: number, font: string, color = INK, align: CanvasTextAlign = 'left') => {
    g.font = font;
    g.fillStyle = color;
    g.textAlign = align;
    g.fillText(t, x, y);
  };
  text(m.judul, 80, 88, '700 66px Kalam, cursive');
  text('Kelas: ______________', 1520, 88, `500 28px ${SANS}`, '#6b6862', 'right');
  const n = m.cats.length;
  const R = Math.max(5, ...counts);
  const pics = await Promise.all(m.cats.map((k) => load(stikerHref(k))));
  const box = { x: 130, y: 170, w: 800, h: 640 };
  const u = mendatar ? Math.min(660 / R, 130) : Math.min(580 / R, 130);
  const pitch = mendatar ? 580 / n : box.w / n;
  for (let k = 0; k < n; k++) {
    for (let i = 0; i < R; i++) {
      const x = mendatar ? box.x + 150 + (i + 0.5) * u : box.x + (k + 0.5) * pitch;
      const y = mendatar ? box.y + (k + 0.5) * pitch : box.y + 590 - (i + 0.5) * u;
      g.strokeStyle = '#dedbd6';
      g.lineWidth = 2;
      g.fillStyle = i < counts[k] ? '#fff' : '#f6f5f3';
      g.beginPath();
      g.roundRect(x - u / 2 + 2, y - u / 2 + 2, u - 4, u - 4, 9);
      g.fill();
      g.stroke();
      if (k === 0) text(String(i + 1), mendatar ? x : box.x - 30, mendatar ? box.y + 606 : y, `600 24px ${SANS}`, '#6b6862', 'center');
      if (i >= counts[k]) continue;
      const s = stikerUkuran(m.cats[k]);
      const f = (u * 0.82) / Math.max(s.w, s.h);
      g.drawImage(pics[k], x - (s.w * f) / 2, y - (s.h * f) / 2, s.w * f, s.h * f);
    }
    if (mendatar) text(NAMA[m.cats[k]], box.x + 134, box.y + (k + 0.5) * pitch, `700 28px ${SANS}`, INK, 'right');
    else text(NAMA[m.cats[k]], box.x + (k + 0.5) * pitch, box.y + 622, `700 28px ${SANS}`, INK, 'center');
  }
  // tally table
  const T = { x: 1000, y: 170, w: 520, h: 118 };
  g.fillStyle = '#e9eff8';
  g.fillRect(T.x, T.y, T.w, 60);
  text('Turus', T.x + 285, T.y + 31, `700 26px ${SANS}`, ACC, 'center');
  text('Banyaknya', T.x + 445, T.y + 31, `700 26px ${SANS}`, ACC, 'center');
  g.lineCap = 'round';
  m.cats.forEach((k, r) => {
    const y = T.y + 60 + (r + 0.5) * T.h;
    text(NAMA[k], T.x + 20, y, `700 28px ${SANS}`);
    for (let i = 0; i < counts[r]; i++) {
      const gx = T.x + 176 + Math.floor(i / 5) * 98;
      const j = i % 5;
      g.strokeStyle = j === 4 ? ACC : '#3b3a38';
      g.lineWidth = 5;
      g.beginPath();
      if (j < 4) {
        g.moveTo(gx + j * 18, y - 27);
        g.lineTo(gx + j * 18, y + 27);
      } else {
        g.moveTo(gx - 9, y + 20);
        g.lineTo(gx + 63, y - 20);
      }
      g.stroke();
    }
    text(String(counts[r]), T.x + 445, y, `700 46px ${SANS}`, ACC, 'center');
    g.strokeStyle = '#dedbd6';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(T.x, y + T.h / 2);
    g.lineTo(T.x + T.w, y + T.h / 2);
    g.stroke();
  });
  (['most', 'least', 'total'] as const).forEach((l, i) => text(kalimat(l, m, counts), 80, 890 + i * 66, `${i ? 500 : 700} 38px ${SANS}`, i ? INK : ACC));
  return c;
}

export async function simpanPoster() {
  const d = dataPoster();
  if (!baca(d.counts).total) return notify('Isi dulu diagramnya, ya!');
  const c = await posterCanvas(d);
  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = 'poster-data.png';
  a.click();
  notify('Postermu tersimpan!');
}
