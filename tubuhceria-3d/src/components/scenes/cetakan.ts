import type * as THREE from 'three';
import { notify } from '../../store/uiStore';
import { posterKini } from '../../store/labStore';
import { HURUF, tulis } from '../three/adegan';
import { fotoTajam } from '../three/Ruang';

/* The poster as a picture (PNG), made and kept on this device. */

/** The standing poster: size of its paper and its place on the table. */
export const PAPAN = { w: 11, h: 6.3, z: -0.85 };
/** The tray with the cards that are left; not in the photo. */
export const nampan: { isi: THREE.Object3D | null } = { isi: null };

async function unduh(c: HTMLCanvasElement, nama: string) {
  const b = await new Promise<Blob>((res, rej) => c.toBlob((q) => (q ? res(q) : rej(new Error('kosong'))), 'image/png'));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b);
  a.download = nama;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
export async function simpanPoster() {
  try {
    await Promise.all([document.fonts?.load('700 40px Kalam'), document.fonts?.load(`700 40px ${HURUF.biasa}`)]).catch(() => undefined);
    if (nampan.isi) nampan.isi.visible = false;
    const f = fotoTajam([0, PAPAN.h / 2 + 0.32, PAPAN.z], PAPAN.w - 0.06, PAPAN.h - 0.02);
    if (nampan.isi) nampan.isi.visible = true;
    if (!f) throw new Error('kosong');
    const [W, T] = [2100, 170];
    const h = Math.round((f.height / f.width) * (W - 80));
    const c = document.createElement('canvas');
    [c.width, c.height] = [W, h + 80 + T];
    const g = c.getContext('2d')!;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, c.height);
    g.drawImage(f, 40, 40, W - 80, h);
    g.strokeStyle = '#26477d';
    g.lineWidth = 10;
    g.beginPath();
    g.roundRect(24, 24, W - 48, c.height - 48, 40);
    g.stroke();
    tulis(g, 'Nama: ____________________', 90, h + 40 + T / 2, 50, 900, '#5b5852', 'left', HURUF.biasa);
    tulis(g, 'Aku sayang tubuhku!', W - 90, h + 40 + T / 2, 84, 960, '#26477d', 'right');
    await unduh(c, `poster-${posterKini() === 'wajah' ? 'wajahku' : 'tubuhku'}.png`);
    notify('Postermu sudah tersimpan.');
  } catch {
    if (nampan.isi) nampan.isi.visible = true;
    notify('Poster belum bisa disimpan. Coba sekali lagi.');
  }
}
