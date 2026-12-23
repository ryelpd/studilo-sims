import { notify } from '../../store/uiStore';
import { klinikStore, sehatStore } from '../../store/labStore';
import { ALAT, GANGGUAN, KEBIASAAN, SEMUA_KEBIASAAN, kesehatan } from '../../math/darah';
import { HURUF, tulis } from '../three/adegan';
import { fotoTajam } from '../three/Ruang';
import { foto } from '../hud/foto';
import { ARTERI_AT } from './SehatScene';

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
    const { selesai } = klinikStore.get();
    const n = kesehatan(aktif);
    const ikon = await Promise.all(SEMUA_KEBIASAAN.map((k) => gambar(foto(`k-${k}`))));
    const nadi = fotoTajam([ARTERI_AT[0], ARTERI_AT[1], ARTERI_AT[2] + 0.6], 6.3, 4.2);
    const [W, H] = [2100, 1780];
    const c = document.createElement('canvas');
    [c.width, c.height] = [W, H];
    const g = c.getContext('2d')!;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    tulis(g, 'Laporan Kesehatan Jantung', 90, 128, 116, 1700, TINTA, 'left');
    tulis(g, 'Nama: ____________________   Kelas: ______', 94, 236, 46, 1300, ABU, 'left', HURUF.biasa);
    const kotak = (x: number, y: number, w: number, h: number, isi = '#f6f8fb') => { g.fillStyle = isi; g.beginPath(); g.roundRect(x, y, w, h, 26); g.fill(); };
    // the artery of this moment
    kotak(80, 310, 860, 700);
    if (nadi) { g.save(); g.beginPath(); g.roundRect(80, 310, 860, 575, 26); g.clip(); g.drawImage(nadi, 80, 310, 860, 575); g.restore(); }
    tulis(g, 'Isi pembuluh nadiku', 510, 948, 52, 820, BIRU);
    // heart health
    tulis(g, `Kesehatan jantung: ${n}%`, 1000, 350, 56, 1000, TINTA, 'left');
    g.fillStyle = '#dfe6ef';
    g.beginPath(); g.roundRect(1000, 396, 1010, 40, 20); g.fill();
    g.fillStyle = '#ef4444';
    g.beginPath(); g.roundRect(1000, 396, (1010 * n) / 100, 40, 20); g.fill();
    let y = 476;
    for (const sehat of [true, false]) {
      tulis(g, sehat ? 'Kebiasaan yang menjaga jantung' : 'Kebiasaan yang membebani jantung', 1000, y + 26, 40, 1000, TINTA, 'left');
      y += 62;
      for (const k of SEMUA_KEBIASAAN.filter((q) => KEBIASAAN[q].sehat === sehat)) {
        const on = aktif.includes(k);
        const tinta = sehat ? HIJAU : '#a34a12';
        kotak(1000, y, 1010, 126, on ? (sehat ? '#eaf6ee' : '#fdf0e6') : '#f4f4f3');
        const f = ikon[SEMUA_KEBIASAAN.indexOf(k)];
        if (f) { const s = Math.min(130 / f.width, 108 / f.height); g.globalAlpha = on ? 1 : 0.45; g.drawImage(f, 1078 - (f.width * s) / 2, y + 63 - (f.height * s) / 2, f.width * s, f.height * s); g.globalAlpha = 1; }
        tulis(g, KEBIASAAN[k].nama, 1165, y + 42, 37, 730, on ? TINTA : ABU, 'left', HURUF.biasa);
        tulis(g, on ? KEBIASAAN[k].dampak : 'Tidak dipilih', 1165, y + 88, 30, 730, on ? tinta : '#6f6b64', 'left', HURUF.biasa);
        g.lineWidth = 6;
        g.strokeStyle = on ? tinta : '#c4c0b8';
        g.strokeRect(1920, y + 39, 48, 48);
        if (on) { g.lineWidth = 11; g.beginPath(); g.moveTo(1929, y + 63); g.lineTo(1942, y + 77); g.lineTo(1964, y + 37); g.stroke(); }
        y += 138;
      }
      y += 22;
    }
    // the patients whose card was matched
    kotak(80, 1050, 860, 640);
    tulis(g, 'Gangguan yang kukenali', 120, 1112, 56, 780, TINTA, 'left');
    if (!selesai.length) tulis(g, 'Belum ada pasien yang diperiksa.', 120, 1205, 36, 780, ABU, 'left', HURUF.biasa);
    selesai.forEach((k, i) => {
      const q = 1192 + i * 96;
      tulis(g, GANGGUAN[k].nama, 120, q, 38, 380, TINTA, 'left', HURUF.biasa);
      tulis(g, ALAT[GANGGUAN[k].alat].pendek, 900, q, 34, 380, BIRU, 'right', HURUF.biasa);
      g.fillStyle = '#dfe3ea';
      g.fillRect(120, q + 44, 780, 3);
    });
    g.strokeStyle = BIRU;
    g.lineWidth = 10;
    g.beginPath();
    g.roundRect(24, 24, W - 48, H - 48, 40);
    g.stroke();
    await unduh(c, 'laporan-darahlab.png');
    notify('Laporan Kesehatan Jantung sudah tersimpan.');
  } catch {
    notify('Laporan belum bisa disimpan. Coba sekali lagi.');
  }
}
