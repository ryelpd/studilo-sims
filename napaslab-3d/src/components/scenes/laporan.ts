import { notify } from '../../store/uiStore';
import { faktorStore, klinikStore, sehatStore } from '../../store/labStore';
import { GANGGUAN, KEBIASAAN, SEMUA_KEBIASAAN, TEMPAT, kesegaran, namaFaktor, sebutan } from '../../math/napas';
import { HURUF, tulis } from '../three/adegan';
import { fotoTajam } from '../three/Ruang';
import { foto } from '../hud/foto';
import { PARU_AT } from './SehatScene';

/* The lab report (PNG), made and kept on this device. */

async function unduh(c: HTMLCanvasElement, nama: string) {
  const b = await new Promise<Blob>((res, rej) => c.toBlob((q) => (q ? res(q) : rej(new Error('kosong'))), 'image/png'));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b);
  a.download = nama;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const gambar = (src: string) => new Promise<HTMLImageElement | null>((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const [TINTA, BIRU, ABU, HIJAU] = ['#222120', '#26477d', '#5b5852', '#2f7d4f'];
export async function simpanLaporan() {
  try {
    await Promise.all([document.fonts?.load('700 40px Kalam'), document.fonts?.load(`700 40px ${HURUF.biasa}`)]).catch(() => undefined);
    const { aktif } = sehatStore.get();
    const { uji } = faktorStore.get();
    const { selesai } = klinikStore.get();
    const n = kesegaran(aktif);
    const ikon = await Promise.all(SEMUA_KEBIASAAN.map((k) => gambar(foto(`k-${k}`))));
    const paru = fotoTajam([PARU_AT[0], PARU_AT[1] + 2.35, PARU_AT[2]], 6.1, 5.09);
    const [W, H] = [2100, 1980];
    const c = document.createElement('canvas');
    [c.width, c.height] = [W, H];
    const g = c.getContext('2d')!;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    tulis(g, 'Laporan NapasLab', 90, 128, 116, 1300, TINTA, 'left');
    tulis(g, 'Nama: ____________________   Kelas: ______', 94, 236, 46, 1300, ABU, 'left', HURUF.biasa);
    const kotak = (x: number, y: number, w: number, h: number, isi = '#f6f8fb') => { g.fillStyle = isi; g.beginPath(); g.roundRect(x, y, w, h, 26); g.fill(); };
    // the lungs of this moment
    kotak(80, 310, 860, 850);
    if (paru) { g.save(); g.beginPath(); g.roundRect(80, 310, 860, 717, 26); g.clip(); g.drawImage(paru, 80, 310, 860, 717); g.restore(); }
    tulis(g, sebutan(n), 510, 1092, 52, 820, BIRU);
    // freshness
    tulis(g, `Kesegaran paru-paru: ${n}%`, 1000, 350, 56, 1000, TINTA, 'left');
    g.fillStyle = '#dfe6ef';
    g.beginPath(); g.roundRect(1000, 396, 1010, 40, 20); g.fill();
    g.fillStyle = '#2f8fef';
    g.beginPath(); g.roundRect(1000, 396, (1010 * n) / 100, 40, 20); g.fill();
    SEMUA_KEBIASAAN.forEach((k, i) => {
      const on = aktif.includes(k);
      const y = 470 + i * 116;
      kotak(1000, y, 1010, 104, on ? '#eaf6ee' : '#f4f4f3');
      const f = ikon[i];
      if (f) { const s = Math.min(130 / f.width, 92 / f.height); g.globalAlpha = on ? 1 : 0.45; g.drawImage(f, 1078 - (f.width * s) / 2, y + 52 - (f.height * s) / 2, f.width * s, f.height * s); g.globalAlpha = 1; }
      tulis(g, KEBIASAAN[k].nama, 1165, y + 34, 36, 730, on ? TINTA : ABU, 'left', HURUF.biasa);
      tulis(g, on ? KEBIASAAN[k].dampak : 'Belum diaktifkan', 1165, y + 76, 30, 730, on ? HIJAU : '#6f6b64', 'left', HURUF.biasa);
      g.lineWidth = 6;
      g.strokeStyle = on ? HIJAU : '#c4c0b8';
      g.strokeRect(1920, y + 28, 48, 48);
      if (on) { g.lineWidth = 11; g.beginPath(); g.moveTo(1929, y + 52); g.lineTo(1942, y + 66); g.lineTo(1964, y + 26); g.stroke(); }
    });
    // what was tested and found
    const daftar = (x: number, judul: string, baris: Array<[string, string]>, kosong: string) => {
      kotak(x, 1210, 940, 690);
      tulis(g, judul, x + 40, 1272, 60, 860, TINTA, 'left');
      if (!baris.length) tulis(g, kosong, x + 40, 1370, 36, 860, ABU, 'left', HURUF.biasa);
      baris.forEach(([a, b], i) => {
        const y = 1352 + i * 92;
        tulis(g, a, x + 40, y, 36, 600, TINTA, 'left', HURUF.biasa);
        tulis(g, b, x + 900, y, 36, 300, BIRU, 'right', HURUF.biasa);
        g.fillStyle = '#dfe3ea';
        g.fillRect(x + 40, y + 42, 860, 3);
      });
    };
    daftar(80, 'Uji frekuensi napas', uji.map((u) => [namaFaktor(u.faktor), `${u.n} per menit`]), 'Belum ada hasil uji yang dicatat.');
    daftar(1070, 'Gangguan yang kukenali', selesai.map((k) => [GANGGUAN[k].nama, TEMPAT[GANGGUAN[k].tempat]]), 'Belum ada pasien yang diperiksa.');
    g.strokeStyle = BIRU;
    g.lineWidth = 10;
    g.beginPath();
    g.roundRect(24, 24, W - 48, H - 48, 40);
    g.stroke();
    await unduh(c, 'laporan-napaslab.png');
    notify('Laporan NapasLab sudah tersimpan.');
  } catch {
    notify('Laporan belum bisa disimpan. Coba sekali lagi.');
  }
}
