import { getUi, notify, MODULE } from '../../store/uiStore';
import { jumlah, kalimat, skala, turus, warnaKat, type IkonId } from '../../math/data';
import * as L from '../../store/labStore';

/* Poster Laporan Data (PNG, 1600×1130): the diagram, its table and what the child reads in it. */

const SANS = '"Google Sans", Arial, sans-serif';
const muat = (id: IkonId) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = `${import.meta.env.BASE_URL}assets/layers/ikon/${id}.webp`;
  });

/** Why the poster cannot be made yet, if so. */
function kurang(): string | null {
  const { activeModule: m, sub } = getUi();
  const { v } = L.getDs();
  if (!jumlah(v)) return 'Datanya masih kosong.';
  if (m === 'tabel' && sub.tabel === 'pilah' && !L.pilah.get().masuk.every(Boolean)) return 'Masukkan dulu semua data ke tabel.';
  if ((m === 'gambar' || m === 'batang') && sub[m] === 'susun' && L.draf.get()[m].some((n, i) => n !== v[i])) return 'Cocokkan dulu diagrammu dengan tabel.';
  return null;
}
export async function posterCanvas(): Promise<HTMLCanvasElement> {
  const { id, d, v, ord } = L.getDs();
  const m = getUi().activeModule;
  const { arah, lihat, catatan } = L.data.get();
  const gambar = m === 'gambar' || (m === 'analisis' && lihat === 'gambar');
  const [ikon] = await Promise.all([Promise.all(d.kat.map((k) => muat(k.ikon))), ...['700 40px Kalam', `700 40px ${SANS}`].map((f) => document.fonts?.load(f).catch(() => undefined))]);
  const c = document.createElement('canvas');
  c.width = 1600;
  c.height = 1130;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 1600, 1130);
  g.textBaseline = 'middle';
  const text = (t: string | number, x: number, y: number, font: string, color = '#222120', align: CanvasTextAlign = 'left', max?: number) => {
    g.font = font;
    g.fillStyle = color;
    g.textAlign = align;
    g.fillText(String(t), x, y, max);
  };
  const garis = (x0: number, y0: number, x1: number, y1: number, warna: string, w: number) => {
    g.strokeStyle = warna;
    g.lineWidth = w;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  };
  const tempel = (i: number, x: number, y: number, s: number) => {
    const im = ikon[i];
    const k = s / Math.max(im.width, im.height);
    g.drawImage(im, x - (im.width * k) / 2, y - (im.height * k) / 2, im.width * k, im.height * k);
  };
  text(d.judul, 80, 92, '700 62px Kalam, cursive', undefined, 'left', 940);
  text('Nama: __________________', 1520, 92, `500 28px ${SANS}`, '#6b6862', 'right');
  g.fillStyle = MODULE[m].tape;
  g.globalAlpha = 0.88;
  g.fillRect(80, 142, 180, 14);
  g.globalAlpha = 1;

  // the diagram
  const n = d.kat.length;
  const maks = skala(v);
  const tegak = arah === 'tegak';
  const [x0, x1, y0, y1] = tegak ? [180, 980, 770, 230] : [290, 980, 790, 230];
  const u = (tegak ? y0 - y1 : x1 - x0) / maks;
  const b = (tegak ? x1 - x0 : y0 - y1) / n;
  const di = (j: number, t: number): [number, number] => (tegak ? [x0 + (j + 0.5) * b, y0 - t * u] : [x0 + t * u, y1 + (j + 0.5) * b]);
  for (let t = 1; t <= maks; t++) tegak ? garis(x0, y0 - t * u, x1, y0 - t * u, '#e3e6ea', 2) : garis(x0 + t * u, y0, x0 + t * u, y1, '#e3e6ea', 2);
  if (gambar) for (let j = 1; j <= n; j++) tegak ? garis(x0 + j * b, y0, x0 + j * b, y1, '#e3e6ea', 2) : garis(x0, y1 + j * b, x1, y1 + j * b, '#e3e6ea', 2);
  ord.forEach((k, j) => {
    const [x, y] = di(j, 0);
    if (gambar) for (let i = 0; i < v[k]; i++) tempel(k, ...di(j, i + 0.5), Math.min(u, b) * 0.86);
    else if (v[k]) {
      const w = Math.min(b * 0.6, 100);
      const kotak: [number, number, number, number] = tegak ? [x - w / 2, y0 - v[k] * u, w, v[k] * u] : [x0, y - w / 2, v[k] * u, w];
      g.fillStyle = warnaKat(d, k);
      g.fillRect(...kotak);
      g.strokeStyle = '#3b3a37';
      g.lineWidth = 3;
      g.strokeRect(...kotak);
    }
    const [ex, ey] = di(j, v[k]);
    text(v[k], tegak ? ex : ex + 24, tegak ? ey - 22 : ey, `700 30px ${SANS}`, '#26477d', 'center');
    if (tegak) text(d.kat[k].label, x, y0 + 32, `700 26px ${SANS}`, '#31302d', 'center', b - 12);
    else text(d.kat[k].label, x0 - 16, y, `700 26px ${SANS}`, '#31302d', 'right', 195);
  });
  garis(x0, y0, x1 + 8, y0, '#45433f', 5);
  garis(x0, y0, x0, y1 - 8, '#45433f', 5);
  if (gambar) {
    const t = `= 1 ${d.satuan}`;
    text(t, 980, 192, `700 26px ${SANS}`, '#5b5854', 'right');
    tempel(ord[0], 980 - g.measureText(t).width - 34, 190, 42);
    if (tegak) text(d.kolom, (x0 + x1) / 2, y0 + 72, `600 24px ${SANS}`, '#6b6862', 'center');
  } else {
    for (let t = 0; t <= maks; t++) tegak ? text(t, x0 - 16, y0 - t * u, `600 24px ${SANS}`, '#5b5854', 'right') : text(t, x0 + t * u, y0 + 26, `600 24px ${SANS}`, '#5b5854', 'center');
    if (tegak) {
      g.save();
      g.translate(98, (y0 + y1) / 2);
      g.rotate(-Math.PI / 2);
      text(d.sumbu, 0, 0, `600 24px ${SANS}`, '#6b6862', 'center');
      g.restore();
    }
    text(tegak ? d.kolom : d.sumbu, (x0 + x1) / 2, y0 + (tegak ? 72 : 62), `600 24px ${SANS}`, '#6b6862', 'center');
  }

  // the table
  const [L0, R0, h] = [1050, 1520, Math.min(92, 500 / n)];
  text(d.kolom, L0, 220, `600 24px ${SANS}`, '#6b6862');
  text('Turus', L0 + 215, 220, `600 24px ${SANS}`, '#6b6862');
  text(d.satuan === 'kg' ? 'Berat (kg)' : 'Banyaknya', R0, 220, `600 24px ${SANS}`, '#6b6862', 'right');
  garis(L0, 246, R0, 246, '#26477d', 4);
  ord.forEach((k, j) => {
    const y = 246 + (j + 0.5) * h;
    text(d.kat[k].label, L0, y, `700 27px ${SANS}`, '#31302d', 'left', 200);
    const s = Math.min(38, h * 0.55);
    for (const [p, q] of turus(v[k]).garis) garis(L0 + 218 + p[0] * s, y + s / 2 - p[1] * s, L0 + 218 + q[0] * s, y + s / 2 - q[1] * s, '#26477d', 3.5);
    text(v[k], R0 - 8, y, `700 36px ${SANS}`, '#26477d', 'right');
    garis(L0, y + h / 2, R0, y + h / 2, '#e2e0dd', 2);
  });
  const yj = 246 + n * h + 44;
  text('Jumlah', L0, yj, `700 27px ${SANS}`, '#31302d');
  text(jumlah(v), R0 - 8, yj, `700 36px ${SANS}`, '#26477d', 'right');

  // what the child reads in it
  const k = kalimat(d, v);
  const isi = catatan[id].trim() || `${k.ekstrem('maks')} ${k.ekstrem('min')}`;
  g.font = '700 34px Kalam, cursive';
  const baris: string[] = [''];
  for (const kata of isi.split(/\s+/)) {
    const coba = `${baris[baris.length - 1]} ${kata}`.trim();
    if (g.measureText(coba).width > 1430 && baris[baris.length - 1]) baris.push(kata);
    else baris[baris.length - 1] = coba;
  }
  baris.slice(0, 4).forEach((t, i) => text(t, 80, 908 + i * 44, '700 34px Kalam, cursive', '#26477d'));
  text(`DataLab · ${MODULE[m].label} · ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`, 80, 1088, `500 24px ${SANS}`, '#78756f');
  return c;
}
export async function simpanLaporan() {
  const k = kurang();
  if (k) return notify(k);
  const c = await posterCanvas();
  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = `poster-${L.getDs().d.judul.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
  a.click();
  notify('Poster Laporan Data tersimpan!');
}
