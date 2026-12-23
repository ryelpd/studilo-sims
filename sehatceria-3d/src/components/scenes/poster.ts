import { KEBIASAAN, WAKTU, urutan } from '../../math/sehat';
import { janjiStore } from '../../store/labStore';
import { notify } from '../../store/uiStore';
import { foto } from '../hud/panels';

/* Poster Disiplin Sehatku: the chosen habits with a week of boxes to tick at home, 1600 × 1130 PNG. */

const [W, H] = [1600, 1130];
const SANS = '"Google Sans", Arial, sans-serif';
type G2 = CanvasRenderingContext2D;
const tulis = (g: G2, t: string, x: number, y: number, px: number, max: number, font: string, color: string, rata: CanvasTextAlign = 'left') => {
  g.font = `700 ${px}px ${font}`;
  const k = Math.min(1, max / g.measureText(t).width);
  g.font = `700 ${px * k}px ${font}`;
  g.fillStyle = color;
  g.textAlign = rata;
  g.textBaseline = 'middle';
  g.fillText(t, x, y);
};
const gambar = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = src;
  });
const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
export async function simpanPoster() {
  try {
    const hari = urutan(janjiStore.get().di);
    const f = await Promise.all(hari.map(({ k }) => gambar(foto(k))));
    await Promise.all([document.fonts?.load('700 40px Kalam'), document.fonts?.load(`700 40px ${SANS}`)]).catch(() => undefined);
    const c = document.createElement('canvas');
    [c.width, c.height] = [W, H];
    const g = c.getContext('2d')!;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    tulis(g, 'Disiplin Sehatku', 70, 80, 70, 760, 'Kalam, cursive', '#222120');
    tulis(g, 'Nama: ______________________', W - 70, 86, 32, 600, SANS, '#6b6862', 'right');
    const [x0, y0, kol, lebar] = [70, 206, 880, W - 140];
    const t = Math.min(132, (H - y0 - 86) / hari.length);
    HARI.forEach((h, i) => tulis(g, h, kol + 45 + i * 92, y0 - 34, 30, 84, SANS, '#26477d', 'center'));
    hari.forEach(({ k, w }, i) => {
      const y = y0 + i * t;
      g.fillStyle = `${WAKTU[w].warna}${i % 2 ? '3a' : '52'}`;
      g.beginPath();
      g.roundRect(x0, y + 4, lebar, t - 8, 16);
      g.fill();
      g.fillStyle = WAKTU[w].warna;
      g.beginPath();
      g.roundRect(x0, y + 4, 118, t - 8, 16);
      g.fill();
      tulis(g, WAKTU[w].nama, x0 + 59, y + t / 2, 30, 104, SANS, '#222120', 'center');
      const im = f[i];
      const s = Math.min((t - 10) / im.height, 150 / im.width);
      g.drawImage(im, x0 + 205 - (im.width * s) / 2, y + t / 2 - (im.height * s) / 2, im.width * s, im.height * s);
      tulis(g, KEBIASAAN[k].nama, x0 + 296, y + t / 2, 38, 490, SANS, '#222120');
      const q = Math.min(58, t - 26);
      HARI.forEach((_, d) => {
        g.fillStyle = '#ffffff';
        g.strokeStyle = '#8a8f98';
        g.lineWidth = 3.5;
        g.beginPath();
        g.roundRect(kol + 45 + d * 92 - q / 2, y + t / 2 - q / 2, q, q, 11);
        g.fill();
        g.stroke();
      });
    });
    tulis(g, 'Beri tanda centang setiap kali kamu melakukannya. Kamu hebat!', W / 2, H - 42, 34, W - 200, 'Kalam, cursive', '#26477d', 'center');
    const b = await new Promise<Blob>((res, rej) => c.toBlob((q) => (q ? res(q) : rej(new Error('kosong'))), 'image/png'));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = 'poster-disiplin-sehatku.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    notify('Postermu sudah tersimpan.');
  } catch {
    notify('Poster belum bisa disimpan. Coba sekali lagi.');
  }
}
