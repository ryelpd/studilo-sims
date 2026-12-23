import { notify } from '../../store/uiStore';
import { kartuStore, wargaStore } from '../../store/labStore';
import type * as THREE from 'three';
import { AKU, BARIS, LINGKUNGAN, SEMUA_BARIS, SEMUA_LINGKUNGAN, slotDi, teksSlot, type LingkunganId, type SlotId } from '../../math/warga';
import { HURUF, tulis, tulisMuat } from '../three/adegan';
import { fotoTajam } from '../three/Ruang';
import { foto } from '../hud/foto';
import { DI_FOTO, kelompok, slotAt } from './KartuScene';

/* The citizen's card (PNG), made and kept on this device: six photos of the stands with the child's words. */

async function unduh(c: HTMLCanvasElement, nama: string) {
  const b = await new Promise<Blob>((res, rej) => c.toBlob((q) => (q ? res(q) : rej(new Error('kosong'))), 'image/png'));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b);
  a.download = nama;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const gambar = (src: string) => new Promise<HTMLImageElement | null>((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const WARNA: Record<LingkunganId, string> = { rumah: '#c9663f', sekolah: '#33795f', masyarakat: '#4f8738' };
/** One stand by itself, in front of the panel of its setting. */
function fotoDudukan(s: SlotId, w: number, h: number) {
  const [x, y, z] = slotAt(s);
  const g = kelompok.get(s) as THREE.Group;
  const lain = [...[...kelompok.values()].filter((o) => o !== g), ...['label', 'cincin'].flatMap((n) => g.getObjectByName(n) ?? [])];
  try {
    lain.forEach((o) => void (o.visible = false));
    g.position.set(x, DI_FOTO[1], DI_FOTO[2]);
    return fotoTajam([x, DI_FOTO[1] + 1.12, DI_FOTO[2]], w, h);
  } finally {
    lain.forEach((o) => void (o.visible = true));
    g.position.set(x, y, z);
  }
}
export async function simpanKartu() {
  try {
    await Promise.all([document.fonts?.load('700 40px Kalam'), document.fonts?.load(`700 40px ${HURUF.biasa}`)]).catch(() => undefined);
    const { isi, nama } = kartuStore.get();
    const { aku } = wargaStore.get();
    const [W, A, L, F, T] = [2100, 330, 620, 430, 190];
    const H = A + 100 + 2 * (F + T + 40) + 60;
    const c = document.createElement('canvas');
    [c.width, c.height] = [W, H];
    const g = c.getContext('2d')!;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    const wajah = await gambar(foto(aku));
    if (wajah) { const k = Math.min(230 / wajah.height, 240 / wajah.width); g.drawImage(wajah, 90, 64, wajah.width * k, wajah.height * k); }
    tulis(g, 'Kartu Warga Cilik', 350, 128, 112, 1100, '#222120', 'left');
    tulis(g, nama.trim() ? `Nama: ${nama.trim()}` : 'Nama: ____________________', 354, 226, 54, 1100, '#26477d', 'left', nama.trim() ? HURUF.tangan : HURUF.biasa);
    tulis(g, 'Aku anggota keluarga, warga sekolah,', W - 90, 122, 40, 700, '#5b5852', 'right', HURUF.biasa);
    tulis(g, 'dan warga masyarakat yang bertanggung jawab.', W - 90, 176, 40, 800, '#5b5852', 'right', HURUF.biasa);
    SEMUA_LINGKUNGAN.forEach((l, i) => {
      const x = 70 + i * (L + 50);
      g.fillStyle = WARNA[l];
      g.beginPath();
      g.roundRect(x, A, L, 80, 20);
      g.fill();
      tulis(g, `${LINGKUNGAN[l].nama}: ${LINGKUNGAN[l].peran}`, x + L / 2, A + 44, 50, L - 40, '#ffffff');
      SEMUA_BARIS.forEach((b, j) => {
        const s = slotDi(l, b);
        const y = A + 100 + j * (F + T + 40);
        const f = teksSlot(isi[s]) ? fotoDudukan(s, 3.9, (3.9 * F) / L) : null;
        g.save();
        g.beginPath();
        g.roundRect(x, y, L, F, 20);
        g.clip();
        g.fillStyle = '#f1f5f9';
        g.fillRect(x, y, L, F);
        if (f) g.drawImage(f, x, y, L, F);
        g.restore();
        g.lineWidth = 5;
        g.strokeStyle = '#c9d3e2';
        g.stroke();
        tulis(g, BARIS[b].nama, x + L / 2, y + F + 36, 34, L - 20, '#64748b', 'center', HURUF.biasa);
        tulisMuat(g, teksSlot(isi[s]) || '………………………', x + L / 2, y + F + 122, L - 30, 124, 56, '#26477d');
      });
    });
    g.strokeStyle = '#26477d';
    g.lineWidth = 10;
    g.beginPath();
    g.roundRect(24, 24, W - 48, H - 48, 40);
    g.stroke();
    await unduh(c, `kartu-warga-cilik-${AKU[aku].toLowerCase()}.png`);
    notify('Kartu Warga Cilik sudah tersimpan.');
  } catch {
    notify('Kartu belum bisa disimpan. Coba sekali lagi.');
  }
}
