import { KEGIATAN, SEMUA_WAKTU, WAKTU, type Waktu } from '../../math/langit';
import { harikuStore } from '../../store/labStore';
import { notify } from '../../store/uiStore';

/* Poster Hariku: four windows of the day with the chosen activities, 1600 × 1130 PNG. */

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
const LANGIT: Record<Waktu, [string, string]> = { pagi: ['#9fd6f5', '#ffe6b0'], siang: ['#6cbcf0', '#dcf2ff'], sore: ['#8f88c0', '#ffbd84'], malam: ['#17235a', '#44569c'] };
function langit(g: G2, w: Waktu, x: number, y: number, l: number, t: number) {
  const c = g.createLinearGradient(0, y, 0, y + t);
  c.addColorStop(0, LANGIT[w][0]);
  c.addColorStop(1, LANGIT[w][1]);
  g.fillStyle = c;
  g.fillRect(x, y, l, t);
  const [px, py] = { pagi: [0.14, 0.42], siang: [0.86, 0.18], sore: [0.87, 0.42], malam: [0.86, 0.2] }[w];
  const [cx, cy] = [x + l * px, y + t * py];
  if (w === 'malam') {
    g.fillStyle = '#fff0b8';
    // a crescent: the outer edge of one circle, back along the edge of another
    g.beginPath();
    g.arc(cx, cy, 44, -1.902, 1.902);
    g.arc(cx - 20, cy, 42, 1.435, -1.435, true);
    g.closePath();
    g.fill();
    g.fillStyle = '#fff0b8';
    for (const [a, b, r] of [[0.08, 0.16, 8], [0.2, 0.36, 5], [0.3, 0.12, 6], [0.62, 0.12, 6], [0.93, 0.5, 6], [0.06, 0.52, 5]]) {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const q = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const s = i % 2 ? r * 0.8 : r * 1.9;
        g.lineTo(x + l * a + Math.cos(q) * s, y + t * b + Math.sin(q) * s);
      }
      g.fill();
    }
  } else {
    g.strokeStyle = g.fillStyle = w === 'sore' ? '#ff8a3a' : '#ffc933';
    g.lineWidth = 8;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(cx, cy, 36, 0, 7);
    g.fill();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * 50, cy + Math.sin(a) * 50);
      g.lineTo(cx + Math.cos(a) * 64, cy + Math.sin(a) * 64);
      g.stroke();
    }
  }
}
export async function simpanPoster() {
  try {
    const { pilih } = harikuStore.get();
    const foto = await Promise.all(SEMUA_WAKTU.map((w) => gambar(`${import.meta.env.BASE_URL}assets/kegiatan/${pilih[w]}.webp`)));
    await Promise.all([document.fonts?.load('700 40px Kalam'), document.fonts?.load(`700 40px ${SANS}`)]).catch(() => undefined);
    const c = document.createElement('canvas');
    [c.width, c.height] = [W, H];
    const g = c.getContext('2d')!;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    tulis(g, 'Hariku', 70, 82, 74, 700, 'Kalam, cursive', '#222120');
    tulis(g, 'Nama: ______________________', W - 70, 88, 32, 640, SANS, '#6b6862', 'right');
    const [l, t] = [715, 460];
    SEMUA_WAKTU.forEach((w, i) => {
      const k = pilih[w]!;
      const x = 70 + (i % 2) * (l + 30);
      const y = 150 + Math.floor(i / 2) * (t + 24);
      g.save();
      g.beginPath();
      g.roundRect(x, y, l, t, 22);
      g.clip();
      langit(g, w, x, y, l, t);
      const f = foto[i];
      const s = 372 / f.height;
      g.drawImage(f, x + (l - f.width * s) / 2, y + 6, f.width * s, f.height * s);
      g.fillStyle = 'rgba(255,255,255,0.94)';
      g.fillRect(x, y + t - 82, l, 82);
      g.fillStyle = WAKTU[w].warna;
      g.beginPath();
      g.roundRect(x + 18, y + 18, 136, 58, 14);
      g.fill();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 5;
      g.stroke();
      g.restore();
      tulis(g, WAKTU[w].nama, x + 86, y + 49, 34, 120, SANS, '#222120', 'center');
      tulis(g, KEGIATAN[k].kalimat[w]!, x + l / 2, y + t - 38, 30, l - 44, 'Kalam, cursive', '#26477d', 'center');
    });
    const b = await new Promise<Blob>((res, rej) => c.toBlob((q) => (q ? res(q) : rej(new Error('kosong'))), 'image/png'));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = 'poster-hariku.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    notify('Postermu sudah tersimpan.');
  } catch {
    notify('Poster belum bisa disimpan. Coba sekali lagi.');
  }
}
