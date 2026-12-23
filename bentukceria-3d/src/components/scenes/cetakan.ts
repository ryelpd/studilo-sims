import type * as THREE from 'three';
import { notify } from '../../store/uiStore';
import { bebasStore } from '../../store/labStore';
import { HURUF, tulis } from '../three/adegan';
import { fotoTajam } from '../three/Ruang';

/* The board as a card (PNG), made and kept on this device. */

/** The standing board: size of its paper and its place on the table; `S` = scale of a unit, `CY` = height of its middle. */
export const PAPAN = { w: 11, h: 6.3, z: -0.85 };
export const S = 0.86;
export const CY = PAPAN.h / 2 + 0.32;

/** What stands in front of the board; not in the photo. */
export const diDepan = new Set<THREE.Object3D>();
/** The dancing picture; stands still for the photo. */
export const potret = { diam: false };
const tampak = (ya: boolean) => diDepan.forEach((o) => void (o.visible = ya));

async function unduh(c: HTMLCanvasElement, nama: string) {
  const b = await new Promise<Blob>((res, rej) => c.toBlob((q) => (q ? res(q) : rej(new Error('kosong'))), 'image/png'));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b);
  a.download = nama;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
export async function simpanKarya(judul: string, kalimat: string) {
  try {
    await Promise.all([document.fonts?.load('700 40px Kalam'), document.fonts?.load(`700 40px ${HURUF.biasa}`)]).catch(() => undefined);
    // the mark around the chosen piece does not belong in the picture
    bebasStore.set({ pilih: null });
    await new Promise((r) => setTimeout(r, 160));
    tampak(false);
    potret.diam = true;
    const f = fotoTajam([0, CY, PAPAN.z], PAPAN.w - 0.06, PAPAN.h - 0.02);
    tampak(true);
    potret.diam = false;
    if (!f) throw new Error('kosong');
    const [W, A, T] = [2100, 190, 270];
    const h = Math.round((f.height / f.width) * (W - 160));
    const c = document.createElement('canvas');
    [c.width, c.height] = [W, h + A + T];
    const g = c.getContext('2d')!;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, c.height);
    tulis(g, judul, 90, 116, 104, 1100, '#222120', 'left');
    tulis(g, 'Nama: ____________________', W - 90, 112, 48, 800, '#5b5852', 'right', HURUF.biasa);
    g.drawImage(f, 80, A, W - 160, h);
    g.lineWidth = 6;
    g.strokeStyle = '#c9d3e2';
    g.strokeRect(80, A, W - 160, h);
    g.strokeStyle = '#26477d';
    g.lineWidth = 10;
    g.beginPath();
    g.roundRect(24, 24, W - 48, c.height - 48, 40);
    g.stroke();
    tulis(g, kalimat, W / 2, A + h + (T - 30) / 2, 84, W - 240, '#26477d');
    await unduh(c, `kartu-karyaku-${judul.toLowerCase().replace(/[^a-z]+/g, '-')}.png`);
    notify('Kartu Karyaku sudah tersimpan.');
  } catch {
    tampak(true);
    potret.diam = false;
    notify('Kartu belum bisa disimpan. Coba sekali lagi.');
  }
}
