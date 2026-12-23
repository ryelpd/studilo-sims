import { ceritaStore, kartuStore } from '../../store/labStore';
import { notify, setPandang } from '../../store/uiStore';
import { BAGIAN, BINGKAI, SEMUA_BAGIAN, kalimatPanel, kosong, type Panel } from '../../math/keluarga';
import { fotoTajam } from '../three/Ruang';
import { HURUF, tulis, tulisMuat } from '../three/adegan';
import { DASAR, LEBAR, PANEL_X, TINGGI, Z } from './CeritaScene';
import { foto } from '../hud/panels';

/* The identity card and the comic as PNG files, made and kept on this device. */

const gambar = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = src;
  });
const kanvas = async (W: number, H: number) => {
  await Promise.all([document.fonts?.load('700 40px Kalam'), document.fonts?.load(`700 40px ${HURUF.biasa}`)]).catch(() => undefined);
  const c = document.createElement('canvas');
  [c.width, c.height] = [W, H];
  return c.getContext('2d')!;
};
async function unduh(c: HTMLCanvasElement, nama: string) {
  const b = await new Promise<Blob>((res, rej) => c.toBlob((q) => (q ? res(q) : rej(new Error('kosong'))), 'image/png'));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b);
  a.download = nama;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const kotak = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, isi: string, tepi?: string, t = 6) => {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fillStyle = isi;
  g.fill();
  if (!tepi) return;
  g.strokeStyle = tepi;
  g.lineWidth = t;
  g.stroke();
};
const pas = (g: CanvasRenderingContext2D, im: HTMLImageElement, x: number, y: number, w: number, h: number) => {
  const s = Math.min(w / im.width, h / im.height);
  g.drawImage(im, x - (im.width * s) / 2, y - (im.height * s) / 2, im.width * s, im.height * s);
};
export async function simpanKartu() {
  try {
    const s = kartuStore.get();
    const w = BINGKAI[s.bingkai];
    const [anak, ...stiker] = await Promise.all([foto(`kt-${s.avatar}`), ...s.stiker.filter((x) => x !== null).map((x) => foto(`st-${x}`))].map(gambar));
    const [W, H] = [1600, 1000];
    const g = await kanvas(W, H);
    g.fillStyle = w.warna;
    g.fillRect(0, 0, W, H);
    kotak(g, 36, 36, W - 72, H - 72, 44, '#ffffff');
    g.save();
    g.beginPath();
    g.roundRect(36, 36, W - 72, H - 72, 44);
    g.clip();
    g.fillStyle = w.warna;
    g.fillRect(36, 36, W - 72, 138);
    g.restore();
    tulis(g, 'KARTU PENGENALKU', W / 2, 112, 78, W - 200, '#ffffff', 'center', HURUF.biasa);
    kotak(g, 90, 226, 430, 684, 30, w.muda, w.warna, 9);
    pas(g, anak, 305, 572, 400, 636);
    SEMUA_BAGIAN.forEach((b, i) => {
      const y = 262 + i * 170;
      tulis(g, BAGIAN[b].nama, 580, y, 34, 640, w.tua, 'left', HURUF.biasa);
      tulis(g, b === 'umur' ? `${s.umur} tahun` : s[b].trim(), 580, y + 62, 68, 700, '#222120', 'left');
      g.fillStyle = `${w.warna}99`;
      g.fillRect(580, y + 108, 700, 4);
    });
    [0, 1, 2].forEach((i) => {
      const y = 340 + i * 228;
      g.beginPath();
      g.arc(1424, y, 98, 0, 7);
      g.fillStyle = w.muda;
      g.fill();
      if (stiker[i]) pas(g, stiker[i], 1424, y, 154, 154);
    });
    await unduh(g.canvas, 'kartu-pengenalku.png');
    const suka = s.stiker.filter((x) => x !== null).length;
    notify(kosong(s).length ? 'Kartu tersimpan. Bagian yang kosong bisa kamu tulis tangan.' : suka ? 'Kartu pengenalmu sudah tersimpan.' : 'Kartu tersimpan. Kamu juga bisa menambah stiker.');
  } catch {
    notify('Kartu belum bisa disimpan. Coba sekali lagi.');
  }
}
export async function simpanCerita() {
  try {
    const s = ceritaStore.get();
    const nama = kartuStore.get().panggilan.trim();
    // the pictures are taken from the front
    setPandang('depan');
    await new Promise((r) => setTimeout(r, 900));
    const [W, H] = [2100, 1190];
    const g = await kanvas(W, H);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    tulis(g, 'Ceritaku tentang Keluarga', 70, 92, 88, 1300, '#222120', 'left');
    tulis(g, nama ? `oleh ${nama}` : 'Nama: __________________', W - 70, 98, 44, 560, '#5b5852', 'right', HURUF.biasa);
    const [lebar, tinggi] = [630, 580];
    ([1, 2, 3] as Panel[]).forEach((p, i) => {
      const x = 70 + i * (lebar + 35);
      kotak(g, x, 170, lebar, 800, 26, '#ffffff', '#2b3a5a', 8);
      const f = fotoTajam([PANEL_X[p], DASAR + TINGGI / 2 - 0.16, Z - 0.7], LEBAR - 0.34, ((LEBAR - 0.34) * tinggi) / lebar);
      g.save();
      g.beginPath();
      g.roundRect(x + 14, 184, lebar - 28, tinggi, 16);
      g.clip();
      if (f) g.drawImage(f, x + 14, 184, lebar - 28, tinggi);
      g.restore();
      g.beginPath();
      g.arc(x + 62, 232, 34, 0, 7);
      g.fillStyle = '#ffffff';
      g.fill();
      tulis(g, String(p), x + 62, 235, 44, 60, '#26477d', 'center', HURUF.biasa);
      tulisMuat(g, kalimatPanel(p, s), x + lebar / 2, 868, lebar - 70, 180, 58, '#26477d');
    });
    const own = s.kalimat.trim();
    if (own) tulisMuat(g, `“${own}”`, W / 2, 1072, W - 200, 150, 76, '#222120');
    else tulis(g, 'Aku sayang keluargaku', W / 2, 1072, 70, W - 200, '#222120');
    await unduh(g.canvas, 'ceritaku-tentang-keluarga.png');
    notify('Ceritamu sudah tersimpan.');
  } catch {
    notify('Cerita belum bisa disimpan. Coba sekali lagi.');
  }
}
