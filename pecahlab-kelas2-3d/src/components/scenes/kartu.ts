import { jepret } from '../three/Ruang';
import { MODULE, getUi, notify } from '../../store/uiStore';
import { ringkasan } from '../../store/labStore';
import { BACA } from '../../math/pecahan';

/* Kartu Eksplorasi (PRD §4): a photo of the table, the fraction and the sentence of the moment, 1600 × 1000 PNG. */

const [W, H] = [1600, 1000];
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
const pecahan = (g: G2, n: number, x: number, y: number, s: number) => {
  tulis(g, '1', x, y - s * 0.56, s, s * 2, SANS, '#26477d', 'center');
  tulis(g, String(n), x, y + s * 0.62, s, s * 2, SANS, '#26477d', 'center');
  g.beginPath();
  g.roundRect(x - s * 0.44, y - s * 0.045, s * 0.88, s * 0.09, s * 0.045);
  g.fill();
};
const gambar = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = src;
  });
export async function simpanKartu() {
  try {
    const m = getUi().activeModule;
    const { judul, pecah } = ringkasan();
    const foto = await gambar(await jepret([0, 0.9, -0.8], m === 'adil' ? 12.6 : m === 'kumpulan' ? 17.4 : 16));
    await Promise.all([document.fonts?.load('700 40px Kalam'), document.fonts?.load(`700 40px ${SANS}`)]).catch(() => undefined);
    const c = document.createElement('canvas');
    [c.width, c.height] = [W, H];
    const g = c.getContext('2d')!;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    tulis(g, 'Kartu Eksplorasi Pecahan', 70, 82, 58, 900, 'Kalam, cursive', '#222120');
    tulis(g, MODULE[m].label, W - 70, 84, 32, 500, SANS, '#6b6862', 'right');
    g.fillStyle = MODULE[m].tape;
    g.fillRect(70, 126, 190, 12);
    const w = pecah.length ? 1080 : 1460;
    const h = 640;
    const [x, y] = [70, 168];
    g.save();
    g.beginPath();
    g.roundRect(x, y, w, h, 20);
    g.clip();
    const k = Math.max(w / foto.width, h / foto.height);
    g.drawImage(foto, x + (w - foto.width * k) / 2, y + (h - foto.height * k) / 2, foto.width * k, foto.height * k);
    g.restore();
    pecah.forEach((n, i) => {
      const cy = pecah.length === 1 ? 460 : 330 + i * 320;
      const s = pecah.length === 1 ? 190 : 118;
      pecahan(g, n, 1345, cy - s * 0.12, s);
      tulis(g, BACA[n].replace('atau', '/'), 1345, cy + s * 1.32, 30, 350, SANS, '#45423d', 'center');
    });
    g.fillStyle = '#eef3fa';
    g.beginPath();
    g.roundRect(70, 840, 1460, 108, 18);
    g.fill();
    tulis(g, judul, W / 2, 898, 52, 1390, 'Kalam, cursive', '#26477d', 'center');
    const b = await new Promise<Blob>((res, rej) => c.toBlob((q) => (q ? res(q) : rej(new Error('kosong'))), 'image/png'));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = 'kartu-eksplorasi-pecahan.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    notify('Kartumu sudah tersimpan.');
  } catch {
    notify('Kartu belum bisa disimpan. Coba sekali lagi.');
  }
}
