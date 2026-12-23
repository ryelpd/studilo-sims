import type * as THREE from 'three';
import { getUi, notify } from '../../store/uiStore';
import { bilanganStore, gambarStore, kreasiStore, langkahKreasi, misteriStore, pasMisteri, polaBilangan, polaGambar, sukuBilangan, sukuGambar, sukuKreasi } from '../../store/labStore';
import { besar, kalimatAturan, lengkap, tulisMisteri } from '../../math/pola';
import { HURUF, tulis } from '../three/adegan';
import { fotoTajam } from '../three/Ruang';

/* The pattern as a card (PNG), made and kept on this device: a photo of the 3D things and the numbers under it. */

/** What stands in front of the pattern; not in the photo. */
export const diDepan = new Set<THREE.Object3D>();
const tampak = (ya: boolean) => diDepan.forEach((o) => void (o.visible = ya));

async function unduh(c: HTMLCanvasElement, nama: string) {
  const b = await new Promise<Blob>((res, rej) => c.toBlob((q) => (q ? res(q) : rej(new Error('kosong'))), 'image/png'));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b);
  a.download = nama;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
interface Kartu { judul: string; /** centre, width and height of the photo in the scene */ foto: [[number, number, number], number, number]; /** boxes with numbers under the photo; null = the reader fills it in */ kotak?: Array<number | null>; kalimat: string }
function kartuKini(): Kartu {
  const m = getUi().activeModule;
  if (m === 'gambar') {
    const s = gambarStore.get();
    const l = polaGambar(s).langkah;
    const isi = sukuGambar(s);
    return { judul: `Pola Gambar ${s.arah === 'besar' ? 'Membesar' : 'Mengecil'}`, foto: [[0, 3.2, -1.3], 14.2, 6.6], kotak: isi, kalimat: lengkap(isi, l) ? kalimatAturan(l) : 'Lanjutkan polanya!' };
  }
  if (m === 'bilangan') {
    const s = bilanganStore.get();
    const l = polaBilangan(s).langkah;
    return { judul: `Pola Bilangan ${s.arah === 'besar' ? 'Membesar' : 'Mengecil'}`, foto: [[0, 1.68, 0], 14.4, 3.4], kalimat: lengkap(sukuBilangan(s), l) ? kalimatAturan(l) : 'Lanjutkan polanya!' };
  }
  if (m === 'misteri') {
    const s = misteriStore.get();
    return { judul: 'Kotak Misteri', foto: [[0, 2.0, -1.2], 13.2, 3.9], kalimat: tulisMisteri(s.soal, pasMisteri(s) ? s.nilai : null).replace('□', '____') };
  }
  const s = kreasiStore.get();
  return { judul: 'Kartu Polaku', foto: s.papan ? [[0, 4.6, -2.6], 9, 6.4] : [[0, 3.6, -1.7], 14.2, 5.4], kotak: sukuKreasi(s).map((v, i) => (s.tutup.includes(i) ? null : v)), kalimat: s.tutup.length ? 'Berapa isi kotak yang kosong? Apa aturannya?' : kalimatAturan(langkahKreasi(s)) };
}
export async function simpanKartu() {
  try {
    await Promise.all([document.fonts?.load('700 40px Kalam'), document.fonts?.load(`700 40px ${HURUF.biasa}`)]).catch(() => undefined);
    const k = kartuKini();
    tampak(false);
    const f = fotoTajam(...k.foto);
    tampak(true);
    if (!f) throw new Error('kosong');
    const [W, A] = [2100, 190];
    const lebar = Math.min(W - 160, (f.width / f.height) * 1250);
    const h = Math.round((f.height / f.width) * lebar);
    const K = k.kotak ? 230 : 0;
    const c = document.createElement('canvas');
    [c.width, c.height] = [W, A + h + K + 230];
    const g = c.getContext('2d')!;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, c.height);
    tulis(g, k.judul, 90, 116, 104, 1100, '#222120', 'left');
    tulis(g, 'Nama: ____________________', W - 90, 112, 48, 800, '#5b5852', 'right', HURUF.biasa);
    g.drawImage(f, (W - lebar) / 2, A, lebar, h);
    g.lineWidth = 6;
    g.strokeStyle = '#c9d3e2';
    g.strokeRect((W - lebar) / 2, A, lebar, h);
    k.kotak?.forEach((v, i, { length }) => {
      const [b, p] = [250, 380];
      const x = W / 2 + (i - (length - 1) / 2) * p;
      g.setLineDash(v === null ? [22, 14] : []);
      g.strokeStyle = v === null ? '#8b93a3' : '#26477d';
      g.lineWidth = 8;
      g.beginPath();
      g.roundRect(x - b / 2, A + h + 44, b, 164, 24);
      g.stroke();
      g.setLineDash([]);
      if (v !== null) tulis(g, String(v), x, A + h + 140, 120, b - 30, '#26477d');
      if (i < length - 1) { g.fillStyle = '#8b93a3'; g.beginPath(); g.moveTo(x + b / 2 + 40, A + h + 104); g.lineTo(x + b / 2 + 90, A + h + 126); g.lineTo(x + b / 2 + 40, A + h + 148); g.fill(); }
    });
    g.strokeStyle = '#26477d';
    g.lineWidth = 10;
    g.beginPath();
    g.roundRect(24, 24, W - 48, c.height - 48, 40);
    g.stroke();
    tulis(g, besar(k.kalimat), W / 2, c.height - 126, k.kotak ? 84 : 110, W - 240, '#26477d');
    await unduh(c, `${k.judul.toLowerCase().replace(/[^a-z]+/g, '-')}.png`);
    notify('Kartu Pola sudah tersimpan.');
  } catch {
    tampak(true);
    notify('Kartu belum bisa disimpan. Coba sekali lagi.');
  }
}
