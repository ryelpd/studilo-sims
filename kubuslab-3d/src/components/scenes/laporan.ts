import { notify } from '../../store/uiStore';
import { kotaStore, namaGedung, titikGedung } from '../../store/labStore';
import { WARNA, uraiSingkat, jenis, satuKotak, ukuran, volume } from '../../math/kubus';
import { notasi, rute } from '../../math/peta';
import { HURUF, tulis } from '../three/adegan';
import { fotoTajam } from '../three/Ruang';
import { gambarBangun } from '../hud/gambar';

/* The architect's report (PNG), made and kept on this device. */

async function unduh(c: HTMLCanvasElement, nama: string) {
  const b = await new Promise<Blob>((res, rej) => c.toBlob((q) => (q ? res(q) : rej(new Error('kosong'))), 'image/png'));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b);
  a.download = nama;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const gambar = (src: string) => new Promise<HTMLImageElement | null>((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const [TINTA, BIRU, ABU] = ['#222120', '#26477d', '#5b5852'];
export async function simpanLaporan() {
  try {
    await Promise.all([document.fonts?.load('700 40px Kalam'), document.fonts?.load(`700 40px ${HURUF.biasa}`)]).catch(() => undefined);
    const { gedung, kreasi } = kotaStore.get();
    const ps = gedung.map((g) => titikGedung(g, kreasi));
    const ikon = await Promise.all(gedung.map((g, i) => gambar(gambarBangun(ps[i], WARNA[g.warna].hex))));
    const atas = fotoTajam([0, 0, -0.02], 14.4, 11.1, [0, 1, 0.0004]);
    const depan = fotoTajam([0.4, 0.78, 0], 13.2, 1.9);
    const samping = fotoTajam([0, 0.78, -0.35], 13.2, 1.9, [1, 0, 0]);
    const [W, H] = [2100, 1960];
    const c = document.createElement('canvas');
    [c.width, c.height] = [W, H];
    const g = c.getContext('2d')!;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    tulis(g, 'Kartu Laporan Arsitek', 90, 128, 116, 1700, TINTA, 'left');
    tulis(g, 'Nama: ____________________   Kelas: ______', 94, 236, 46, 1300, ABU, 'left', HURUF.biasa);
    const tempel = (f: HTMLCanvasElement | null, x: number, y: number, w: number, h: number, judul: string) => {
      tulis(g, judul, x, y - 34, 46, w, BIRU, 'left');
      g.save(); g.beginPath(); g.roundRect(x, y, w, h, 22); g.clip();
      g.fillStyle = '#f6f8fb'; g.fillRect(x, y, w, h);
      if (f) g.drawImage(f, x, y, w, h);
      g.restore();
    };
    tempel(atas, 80, 370, 1080, 832, 'Tampak atas: peta kotaku');
    tempel(depan, 80, 1300, 1080, 155, 'Tampak depan');
    tempel(samping, 80, 1560, 1080, 155, 'Tampak samping kanan');
    gedung.forEach((b, i) => {
      const y = 370 + i * 360;
      g.fillStyle = '#f6f8fb';
      g.beginPath(); g.roundRect(1210, y, 810, 330, 24); g.fill();
      const f = ikon[i];
      if (f) { const s = Math.min(230 / f.width, 250 / f.height); g.drawImage(f, 1345 - (f.width * s) / 2, y + 165 - (f.height * s) / 2, f.width * s, f.height * s); }
      tulis(g, `${i + 1}. ${namaGedung(b)}`, 1490, y + 52, 46, 500, TINTA, 'left');
      tulis(g, `Petak ${notasi(b.petak)}`, 1490, y + 118, 42, 500, BIRU, 'left', HURUF.biasa);
      tulis(g, `${ps[i].length} kubus satuan`, 1490, y + 176, 36, 500, TINTA, 'left', HURUF.biasa);
      const satu = satuKotak(ps[i]);
      const bagian = satu ? [] : uraiSingkat(ps[i]);
      if (satu) tulis(g, `${jenis(satu)} ${ukuran(satu)}`, 1490, y + 232, 34, 500, ABU, 'left', HURUF.biasa);
      else if (bagian.length > 3) tulis(g, `Gabungan ${bagian.length} kubus dan balok`, 1490, y + 232, 34, 500, ABU, 'left', HURUF.biasa);
      else bagian.forEach((k, n) => tulis(g, `${jenis(k)} ${ukuran(k)} = ${volume(k)}`, 1490, y + 226 + n * 40, 31, 500, ABU, 'left', HURUF.biasa));
    });
    const total = ps.reduce((n, p) => n + p.length, 0);
    g.fillStyle = '#e9eff7';
    g.beginPath(); g.roundRect(1210, 1450, 810, 265, 24); g.fill();
    tulis(g, `Semua: ${total} kubus satuan`, 1250, 1504, 48, 730, TINTA, 'left');
    [[0, 1], [1, 2]].forEach(([a, b], i) => tulis(g, `${a + 1} ke ${b + 1}: ${rute(gedung[a].petak, gedung[b].petak).kalimat}`, 1250, 1584 + i * 64, 34, 730, ABU, 'left', HURUF.biasa));
    tulis(g, 'Yang kutemukan: _____________________________________________________________', 94, 1838, 44, 1910, ABU, 'left', HURUF.biasa);
    g.strokeStyle = BIRU;
    g.lineWidth = 10;
    g.beginPath();
    g.roundRect(24, 24, W - 48, H - 48, 40);
    g.stroke();
    await unduh(c, 'laporan-kubuslab.png');
    notify('Kartu Laporan Arsitek sudah tersimpan.');
  } catch {
    notify('Laporan belum bisa disimpan. Coba sekali lagi.');
  }
}
