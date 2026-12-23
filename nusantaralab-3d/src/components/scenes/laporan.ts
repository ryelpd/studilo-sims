import { laporan } from '../../store/labStore';
import { MODULE, MODULES, notify } from '../../store/uiStore';

/* Kartu Kartu Laporan Nusantara (PRD Modul 4): one drawing for the board and for the PNG file, 1600 × 1130. */

export const [PW, PH] = [1600, 1130];
const SANS = '"Google Sans", Arial, sans-serif';
export const GAMBAR = (id: string) => `${import.meta.env.BASE_URL}assets/layers/${id.replace(':', '/')}.webp`;
const simpanan = new Map<string, Promise<HTMLImageElement>>();
const muat = (src: string) => {
  let p = simpanan.get(src);
  if (!p) {
    p = new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = src;
    });
    simpanan.set(src, p);
  }
  return p;
};
const huruf = () => Promise.all(['700 40px Kalam', `700 40px ${SANS}`, `600 40px ${SANS}`].map((f) => document.fonts?.load(f).catch(() => undefined)));

type G2 = CanvasRenderingContext2D;
const teks = (g: G2, t: string, x: number, y: number, font: string, color = '#222120', align: CanvasTextAlign = 'left', max?: number) => {
  g.font = font;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(t, x, y, max);
};
/** Words inside a box: the letters shrink until everything fits. */
function paragraf(g: G2, t: string, x: number, y: number, w: number, h: number, color: string, mulai = 38, font = 'Kalam, cursive', tengah = false) {
  for (let px = mulai; ; px -= 2) {
    g.font = `700 ${px}px ${font}`;
    const baris: string[] = [''];
    for (const kata of t.split(/\s+/)) {
      const b = `${baris[baris.length - 1]} ${kata}`.trim();
      if (g.measureText(b).width > w && baris[baris.length - 1]) baris.push(kata);
      else baris[baris.length - 1] = b;
    }
    const lh = px * 1.2;
    if (baris.length * lh > h && px > 16) continue;
    baris.forEach((b, i) => teks(g, b, tengah ? x + w / 2 : x, y + lh * (i + 0.5), `700 ${px}px ${font}`, color, tengah ? 'center' : 'left', w));
    return;
  }
}
const kotak = (g: G2, x: number, y: number, w: number, h: number, r: number) => {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
};
export async function gambarLaporan(g: G2, petunjuk = true) {
  const { penulis, simpul, isi } = laporan.get();
  const foto = await Promise.all([Promise.all(MODULES.map((m) => (isi[m.id] ? muat(isi[m.id]!.foto).catch(() => null) : null))), huruf()]).then((x) => x[0]);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, PW, PH);
  teks(g, 'Kartu Laporan Nusantara', 80, 86, '700 62px Kalam, cursive');
  teks(g, `Nama: ${penulis.trim() || '__________________'}`, 1520, 88, `600 28px ${SANS}`, '#6b6862', 'right', 620);
  g.fillStyle = MODULE.ekonomi.tape;
  g.fillRect(80, 132, 180, 12);
  MODULES.forEach((m, i) => {
    const [x, y, w, h] = [80 + (i % 2) * 735, 172 + Math.floor(i / 2) * 366, 705, 342];
    const c = isi[m.id];
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#dedbd5';
    g.lineWidth = 3;
    kotak(g, x, y, w, h, 18);
    g.fill();
    g.stroke();
    g.fillStyle = m.tape;
    kotak(g, x + 26, y + 24, 14, 30, 5);
    g.fill();
    teks(g, m.label, x + 54, y + 41, `700 25px ${SANS}`, '#26477d');
    const im = foto[i];
    if (c && im) {
      g.save();
      kotak(g, x + 26, y + 76, 300, 200, 12);
      g.clip();
      g.drawImage(im, x + 26, y + 76, 300, 200);
      g.restore();
      paragraf(g, c.judul, x + 350, y + 70, 330, 72, '#222120', 32);
      paragraf(g, c.teks, x + 350, y + 148, 330, 178, '#45423d', 25, SANS);
    } else {
      g.setLineDash([12, 10]);
      kotak(g, x + 26, y + 76, 300, 200, 12);
      g.stroke();
      g.setLineDash([]);
      if (petunjuk) paragraf(g, `Buka ${m.label}, lalu tekan Catat.`, x + 350, y + 120, 320, 110, '#a5a19a', 32);
    }
  });
  g.fillStyle = '#eef3fa';
  kotak(g, 80, 912, 1440, 158, 18);
  g.fill();
  teks(g, 'Kesimpulanku', 112, 946, `700 26px ${SANS}`, '#26477d');
  paragraf(g, simpul.trim() || (petunjuk ? 'Tulis kesimpulanmu di buku catatan…' : ''), 112, 964, 1376, 98, simpul.trim() ? '#222120' : '#a5a19a', 40);
}
const unduh = (b: Blob, nama: string) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b);
  a.download = nama;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};
const keBlob = (c: HTMLCanvasElement) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('kosong'))), 'image/png'));
export async function simpanLaporan() {
  try {
    if (!Object.keys(laporan.get().isi).length) return notify('Catat dulu satu kegiatan, ya.');
    const c = document.createElement('canvas');
    c.width = PW;
    c.height = PH;
    await gambarLaporan(c.getContext('2d')!, false);
    unduh(await keBlob(c), 'kartu-laporan-nusantara.png');
    notify('Laporanmu sudah tersimpan.');
  } catch {
    notify('Laporan belum bisa disimpan. Coba sekali lagi.');
  }
}
