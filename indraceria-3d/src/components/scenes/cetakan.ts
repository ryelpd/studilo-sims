import { kartuStore } from '../../store/labStore';
import { notify } from '../../store/uiStore';
import { INDRA, SEMUA_INDRA, SUBJEK, ceritaKartu, cocok, stiker } from '../../math/indra';
import { HURUF, tulis, tulisMuat } from '../three/adegan';
import { foto } from '../hud/foto';

/* The card as a picture (PNG), made and kept on this device. */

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
const muatkan = (g: CanvasRenderingContext2D, im: HTMLImageElement, x: number, y: number, w: number, h: number) => { const k = Math.min(w / im.width, h / im.height); g.drawImage(im, x - (im.width * k) / 2, y - (im.height * k) / 2, im.width * k, im.height * k); };
export async function simpanKartu() {
  try {
    await Promise.all([document.fonts?.load('700 40px Kalam'), document.fonts?.load(`700 40px ${HURUF.biasa}`)]).catch(() => undefined);
    const s = kartuStore.get();
    const [utama, ...ikon] = await Promise.all([gambar(foto(`sb-${s.subjek}`)), ...SEMUA_INDRA.map((i) => gambar(foto(`in-${i}`)))]);
    const [W, H] = [2100, 1500];
    const c = document.createElement('canvas');
    [c.width, c.height] = [W, H];
    const g = c.getContext('2d')!;
    const kotak = (x: number, y: number, w: number, h: number, r: number, isi: string, a = 1) => { g.globalAlpha = a; g.fillStyle = isi; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); g.globalAlpha = 1; };
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = '#26477d';
    g.lineWidth = 10;
    g.beginPath();
    g.roundRect(34, 34, W - 68, H - 68, 44);
    g.stroke();
    tulis(g, 'Kartu Pengamatan Pancaindraku', 92, 138, 100, 1250, '#222120', 'left');
    tulis(g, 'Nama: _______________', W - 92, 146, 44, 560, '#5b5852', 'right', HURUF.biasa);
    kotak(86, 236, 610, 860, 36, '#e6eef8');
    muatkan(g, utama, 391, 610, 540, 600);
    tulis(g, SUBJEK[s.subjek].nama, 391, 1010, 76, 550, '#26477d');
    const st = stiker(s.subjek).filter((x) => s.tempel.includes(x.id));
    SEMUA_INDRA.forEach((i, n) => {
      const y = 236 + n * 174;
      const ya = cocok(SUBJEK[s.subjek].amat[i]);
      kotak(724, y, W - 724 - 86, 160, 26, INDRA[i].warna, ya ? 0.13 : 0.05);
      g.globalAlpha = ya ? 1 : 0.4;
      muatkan(g, ikon[n], 812, y + 80, 128, 128);
      g.globalAlpha = 1;
      tulis(g, INDRA[i].tanya, 906, y + 38, 38, 900, ya ? '#31302d' : '#8b8880', 'left', HURUF.biasa);
      const milik = st.filter((x) => x.indra === i);
      if (!milik.length) return tulis(g, ya ? '. . . . . . . . . . . . . . . .' : 'tidak dipakai di sini', 906, y + 106, 46, 900, '#a5a299', 'left');
      milik.forEach((x, k) => {
        const px = 906 + k * 540;
        kotak(px, y + 66, 516, 78, 14, '#ffffff');
        kotak(px, y + 66, 18, 78, 6, INDRA[i].warna);
        tulis(g, x.kata, px + 267, y + 113, 56, 470, '#26251f');
      });
    });
    const cerita = ceritaKartu(s.subjek, s.tempel);
    tulisMuat(g, cerita.length ? cerita.join(' ') : `Aku mengamati ${SUBJEK[s.subjek].sebut}.`, W / 2, 1284, W - 260, 270, 62, '#26477d');
    await unduh(c, `kartu-pengamatan-${s.subjek}.png`);
    notify('Kartu pengamatanmu sudah tersimpan.');
  } catch {
    notify('Kartu belum bisa disimpan. Coba sekali lagi.');
  }
}
