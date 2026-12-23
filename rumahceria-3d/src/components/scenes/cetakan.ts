import { denahStore } from '../../store/labStore';
import { notify } from '../../store/uiStore';
import { DENAH_D, DENAH_W, STEMPEL, ceritaDenah, type StempelId } from '../../math/rumah';
import { HURUF, tulis, tulisMuat } from '../three/adegan';
import { foto } from '../hud/panels';
import { lukisDenah } from './lukis';

/* The map as a poster (PNG), made and kept on this device. */

const gambar = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = src;
  });
async function unduh(c: HTMLCanvasElement, nama: string) {
  const b = await new Promise<Blob>((res, rej) => c.toBlob((q) => (q ? res(q) : rej(new Error('kosong'))), 'image/png'));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b);
  a.download = nama;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
/** Width of the picture of every sticker in units of the paper. */
const LEBAR = (id: StempelId) => (id === 'bunga' ? 1.0 : id === 'pohon' ? 1.45 : 1.75);
export async function simpanDenah() {
  try {
    await Promise.all([document.fonts?.load('700 40px Kalam'), document.fonts?.load(`700 40px ${HURUF.biasa}`)]).catch(() => undefined);
    const s = denahStore.get();
    const jenis = [...new Set(s.tempel.map((t) => t.id))];
    const im = Object.fromEntries(await Promise.all(jenis.map(async (id) => [id, await gambar(foto(`st-${id}`))]))) as Record<StempelId, HTMLImageElement>;
    const [W, H, P] = [2100, 1560, 162];
    const c = document.createElement('canvas');
    [c.width, c.height] = [W, H];
    const g = c.getContext('2d')!;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    tulis(g, 'Denah Rumahku', 78, 96, 96, 1200, '#222120', 'left');
    tulis(g, 'Nama: __________________', W - 78, 104, 44, 700, '#5b5852', 'right', HURUF.biasa);
    const [x0, y0] = [(W - DENAH_W * P) / 2, 180];
    g.fillStyle = '#fbfaf5';
    g.fillRect(x0, y0, DENAH_W * P, DENAH_D * P);
    lukisDenah(g, s.garis, P, x0, y0);
    // the nearest ones last, like on the table
    const urut = [...s.tempel].sort((a, b) => a.p[1] - b.p[1]);
    for (const t of urut) {
      const [x, y] = [x0 + (t.p[0] + DENAH_W / 2) * P, y0 + (t.p[1] + DENAH_D / 2) * P];
      const w = LEBAR(t.id) * P;
      const h = (w * im[t.id].height) / im[t.id].width;
      g.drawImage(im[t.id], x - w / 2, y + 0.42 * P - h, w, h);
    }
    for (const t of urut) {
      const [x, y] = [x0 + (t.p[0] + DENAH_W / 2) * P, y0 + (t.p[1] + DENAH_D / 2 + 0.52) * P];
      g.font = `700 25px ${HURUF.biasa}`;
      const w = g.measureText(STEMPEL[t.id].nama).width + 26;
      g.beginPath();
      g.roundRect(x - w / 2, y - 19, w, 38, 10);
      g.fillStyle = t.id === 'rumahku' ? '#26477d' : 'rgba(255,255,255,.93)';
      g.fill();
      tulis(g, STEMPEL[t.id].nama, x, y + 2, 25, w, t.id === 'rumahku' ? '#ffffff' : '#222120', 'center', HURUF.biasa);
    }
    g.strokeStyle = '#26477d';
    g.lineWidth = 8;
    g.strokeRect(x0, y0, DENAH_W * P, DENAH_D * P);
    const isi = ceritaDenah(s);
    tulisMuat(g, isi.length ? isi.slice(1).join(' ') : 'Ini rumahku.', W / 2, 1396, W - 190, 260, 62, '#26477d');
    await unduh(c, 'denah-rumahku.png');
    notify('Denah rumahmu sudah tersimpan.');
  } catch {
    notify('Denah belum bisa disimpan. Coba sekali lagi.');
  }
}
