import { banyakKata, fotosintesis, type Cahaya } from '../../math/energi';
import { foto, TANYA, type Kartu } from '../../store/labStore';
import { MODULE, notify } from '../../store/uiStore';

/* Kartu Presentasi Fotosintesis (PRD Modul 4): the same drawing stands on the board and is saved as PNG (1600 × 1130). */

export const [PW, PH] = [1600, 1130];
const SANS = '"Google Sans", Arial, sans-serif';
export const GAMBAR = (id: string) => `${import.meta.env.BASE_URL}assets/layers/${['anak', 'baterai', 'gelas', 'kincir', 'korek', 'makanan', 'matahari', 'sepeda', 'spiral', 'tanaman', 'tetes', 'turbin'].includes(id) ? 'alat2' : 'alat'}/${id}.webp`;
const muat = (id: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = GAMBAR(id);
  });
let bahan: Promise<HTMLImageElement[]> | null = null;
export const siapPoster = () => (bahan ??= Promise.all(['tanaman', 'matahari', 'tetes', 'gelas'].map(muat)).then(async (im) => {
  await Promise.all(['700 40px Kalam', `700 40px ${SANS}`].map((f) => document.fonts?.load(f).catch(() => undefined)));
  return im;
}));

export function gambarPoster(g: CanvasRenderingContext2D, im: HTMLImageElement[], k: Kartu, catat: Cahaya[], kering: boolean) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, PW, PH);
  g.textBaseline = 'middle';
  const text = (t: string, x: number, y: number, font: string, color = '#222120', align: CanvasTextAlign = 'left', max?: number) => {
    g.font = font;
    g.fillStyle = color;
    g.textAlign = align;
    g.fillText(t, x, y, max);
  };
  const panah = (x0: number, y0: number, x1: number, y1: number, warna: string) => {
    g.strokeStyle = warna;
    g.lineWidth = 8;
    g.lineCap = g.lineJoin = 'round';
    const a = Math.atan2(y1 - y0, x1 - x0);
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.moveTo(x1 - 24 * Math.cos(a - 0.5), y1 - 24 * Math.sin(a - 0.5));
    g.lineTo(x1, y1);
    g.lineTo(x1 - 24 * Math.cos(a + 0.5), y1 - 24 * Math.sin(a + 0.5));
    g.stroke();
  };
  const tempel = (i: number, x: number, y: number, h: number) => g.drawImage(im[i], x - ((im[i].width / im[i].height) * h) / 2, y - h / 2, (im[i].width / im[i].height) * h, h);
  /** Words inside a box: the letters shrink until everything fits. */
  const paragraf = (t: string, x: number, y: number, w: number, h: number, color: string) => {
    for (let px = 38; ; px -= 2) {
      g.font = `700 ${px}px Kalam, cursive`;
      const baris: string[] = [''];
      for (const kata of t.split(/\s+/)) {
        const b = `${baris[baris.length - 1]} ${kata}`.trim();
        if (g.measureText(b).width > w && baris[baris.length - 1]) baris.push(kata);
        else baris[baris.length - 1] = b;
      }
      const lh = px * 1.22;
      if (baris.length * lh > h && px > 20) continue;
      baris.forEach((b, i) => text(b, x, y + lh * (i + 0.5), `700 ${px}px Kalam, cursive`, color, 'left', w));
      return;
    }
  };
  text('Fotosintesis', 80, 90, '700 66px Kalam, cursive');
  text(`Nama: ${k.nama || '__________________'}`, 1520, 92, `600 28px ${SANS}`, '#6b6862', 'right', 700);
  g.fillStyle = MODULE.foto.tape;
  g.globalAlpha = 0.88;
  g.fillRect(80, 140, 180, 14);
  g.globalAlpha = 1;

  // picture: what goes in and what comes out
  tempel(0, 455, 545, 520);
  tempel(1, 165, 275, 160);
  tempel(2, 170, 735, 110);
  panah(250, 320, 335, 380, '#e0b000');
  text('cahaya matahari', 262, 262, `700 26px ${SANS}`, '#8a6a00');
  panah(215, 505, 315, 500, '#7d8791');
  text('karbon', 80, 490, `700 26px ${SANS}`, '#4d5660');
  text('dioksida', 80, 522, `700 26px ${SANS}`, '#4d5660');
  panah(235, 740, 345, 735, '#2f8fe0');
  text('air', 158, 815, `700 26px ${SANS}`, '#1f66ad');
  panah(595, 400, 680, 345, '#1f9e97');
  text('oksigen', 640, 310, `700 26px ${SANS}`, '#12716c');
  text('makanan', 625, 560, `700 26px ${SANS}`, '#955006');
  text('(glukosa)', 625, 592, `700 26px ${SANS}`, '#955006');

  // the child's own words
  TANYA.forEach((q, i) => {
    const y = 190 + i * 215;
    g.fillStyle = '#26477d';
    g.fillRect(850, y, 6, 185);
    text(q.tanya, 880, y + 20, `700 28px ${SANS}`, '#26477d', 'left', 640);
    paragraf(k[q.id].trim() || q.contoh, 880, y + 46, 640, 138, k[q.id].trim() ? '#222120' : '#a5a19a');
  });

  // observations
  text('Hasil percobaanku', 80, 880, '700 38px Kalam, cursive');
  const sel: Array<[string, string, boolean]> = [
    ['Cahaya terang', banyakKata(fotosintesis('terang', true).laju), catat.includes('terang')],
    ['Cahaya redup', banyakKata(fotosintesis('redup', true).laju), catat.includes('redup')],
    ['Tempat gelap', banyakKata(fotosintesis('gelap', true).laju), catat.includes('gelap')],
    ['Tanpa air', banyakKata(0), kering],
  ];
  sel.forEach(([a, b, ada], i) => {
    const x = 80 + i * 367;
    g.strokeStyle = '#d5d9df';
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(x, 918, 339, 142, 16);
    g.stroke();
    text(a, x + 24, 956, `700 26px ${SANS}`, '#31302d');
    text(ada ? b : 'Belum dicoba', x + 24, 1000, `700 30px ${SANS}`, ada ? '#26477d' : '#a5a19a');
    text(ada ? 'gelembung oksigen' : '', x + 24, 1036, `600 21px ${SANS}`, '#6b6862');
    if (ada) tempel(3, x + 290, 985, 92);
  });
}

export async function posterCanvas(): Promise<HTMLCanvasElement> {
  const im = await siapPoster();
  const c = document.createElement('canvas');
  c.width = PW;
  c.height = PH;
  const { kartu, catat, kering } = foto.get();
  gambarPoster(c.getContext('2d')!, im, kartu, catat, kering);
  return c;
}
export async function simpanKartu() {
  const { kartu } = foto.get();
  if (!TANYA.some((q) => kartu[q.id].trim())) return notify('Tulis dulu jawabanmu di kartu.');
  try {
    const c = await posterCanvas();
    const b = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
    if (!b) throw new Error('kosong');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = 'kartu-fotosintesis.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    notify('Kartu Presentasi sudah tersimpan.');
  } catch {
    notify('Kartu belum bisa disimpan. Coba sekali lagi.');
  }
}
