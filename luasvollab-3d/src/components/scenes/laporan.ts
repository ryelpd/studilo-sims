import { getUi, notify, MODULE } from '../../store/uiStore';
import * as A from '../../math/luas';
import * as V from '../../math/volume';
import * as L from '../../store/labStore';
import { potret } from '../three/Ruang';

/* Laporan Lab (PNG): a picture of the table with the estimate, the measurement and one conclusion. */

export interface Laporan {
  judul: string;
  baris: Array<[string, string]>;
  simpulan: string;
}
export function isiLaporan(): Laporan | null {
  const { activeModule: m, sub } = getUi();
  const k = L.konteks();
  const kira = k ? L.getKira(k.key) : undefined;
  const perkiraan: Array<[string, string]> = k && kira !== undefined ? [['Perkiraanku', `${A.tulis(kira)} ${k.satuan}`]] : [];
  const banding = k?.tuntas && kira !== undefined ? A.banding(kira, k.kini, k.satuan) : '';
  if (m === 'ubin') {
    const s = L.ubin.get();
    const nama = A.PERMUKAAN[s.perm].nama;
    if (sub.ubin === 'ukur') {
      if (!s.isi.length) return null;
      const cat = s.catatan[s.perm] ?? {};
      const lain = A.UBIN_M1.filter((u) => cat[u] !== undefined && u !== s.unit).map((u): [string, string] => [A.UBIN[u].nama, `${cat[u]} ${A.UBIN[u].satuan}`]);
      return { judul: `Luas ${nama}`, baris: [...perkiraan, [A.UBIN[s.unit].nama, `${s.isi.length} ${A.UBIN[s.unit].satuan}`], ...lain], simpulan: banding || (k!.tuntas ? `${nama} tertutup rapat oleh ${s.isi.length} ${A.UBIN[s.unit].nama.toLowerCase()}.` : 'Permukaannya belum tertutup semua.') };
    }
    if (!s.isiDua[0]) return null;
    return { judul: `Dua Satuan di ${nama}`, baris: s.dua.map((u, i): [string, string] => [A.UBIN[u].nama, `${s.isiDua[i]} ${A.UBIN[u].satuan}`]), simpulan: 'Permukaan sama, bilangan berbeda. Karena itu kita perlu satuan baku.' };
  }
  if (m === 'petak') {
    const s = L.petak.get();
    if (sub.petak === 'datar') {
      if (!s.cells.length) return null;
      return { judul: A.namaBangun(s.cells), baris: [['Luas', `${s.cells.length} cm²`], ['Keliling', `${A.keliling(s.cells)} cm`]], simpulan: 'Luas adalah isi di dalam, keliling adalah panjang garis tepinya.' };
    }
    if (sub.petak === 'alam') {
      if (!s.warna.length) return null;
      const h = A.hitungPetak(A.ALAM[s.alam], s.warna);
      return { judul: `Luas ${A.ALAM_NAMA[s.alam]}`, baris: [...perkiraan, ['Petak penuh', `${h.penuh}`], ['Setengah petak', `${h.setengah}`], ['Luas kira-kira', `${A.tulis(h.luas)} cm²`]], simpulan: banding || '2 setengah petak = 1 cm².' };
    }
    if (!s.isiBesar.length) return null;
    const b = A.BESAR[s.besar];
    return { judul: `Luas ${b.nama}`, baris: [...perkiraan, ['Ukuran', `${b.k} m × ${b.b} m`], ['Ubin 1 m²', `${s.isiBesar.length} m²`]], simpulan: banding || 'Tempat yang luas diukur dengan satuan m².' };
  }
  if (m === 'tuang') {
    const s = L.tuang.get();
    if (sub.tuang === 'takar') {
      if (!s.tiba) return null;
      const cat = s.catatan[s.target] ?? {};
      const lain = V.TAKARS.filter((t) => cat[t] !== undefined && t !== s.takar).map((t): [string, string] => [V.TAKAR[t].nama, `${cat[t]} kali`]);
      return { judul: `Volume ${V.TARGET[s.target].nama}`, baris: [...perkiraan, [V.TAKAR[s.takar].nama, `${s.tiba} kali`], ...lain], simpulan: banding || 'Makin kecil takarannya, makin banyak kali menuangnya.' };
    }
    if (!s.kubus) return null;
    const { p, l, t } = s.kotak;
    return { judul: 'Volume Kotak', baris: [...perkiraan, ['Panjang × lebar × tinggi', `${p} × ${l} × ${t}`], ['Kubus satuan', `${s.kubus} kubus`]], simpulan: banding || `Satu lapis berisi ${p * l} kubus.` };
  }
  const s = L.ukur.get();
  if (sub.ukur === 'gelas') {
    if (!s.tiba) return null;
    const t = s.tuangan.slice(0, s.tiba);
    const ml = L.mlDari(t);
    return { judul: 'Volume Air di Gelas Ukur', baris: [...perkiraan, ...V.SUMBERS.filter((x) => t.includes(x)).map((x): [string, string] => [V.SUMBER[x].nama, `${t.filter((q) => q === x).length} × ${A.tulis(V.SUMBER[x].ml)} mL`]), ['Volume air', `${A.tulis(ml)} mL`]], simpulan: ml === V.LITER ? '1.000 mL = 1 L' : banding || `Kurang ${A.tulis(V.LITER - ml)} mL lagi untuk 1 L.` };
  }
  return { judul: 'Air 500 mL di Wadah Berbeda', baris: [...s.pernah.map((b): [string, string] => [V.BENTUK[b].nama, `tinggi ${V.BENTUK[b].cm} cm`]), ['Volume air', '500 mL']], simpulan: 'Tinggi airnya berubah, volumenya tetap.' };
}

const SANS = '"Google Sans", Arial, sans-serif';
export async function laporanCanvas(d: Laporan): Promise<HTMLCanvasElement> {
  const foto = await potret();
  await Promise.all([document.fonts?.load('700 40px Kalam'), document.fonts?.load(`700 40px ${SANS}`)].map((p) => p?.catch(() => undefined)));
  const c = document.createElement('canvas');
  c.width = 1600;
  c.height = 1130;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 1600, 1130);
  g.textBaseline = 'middle';
  const text = (t: string, x: number, y: number, font: string, color = '#222120', align: CanvasTextAlign = 'left', max?: number) => {
    g.font = font;
    g.fillStyle = color;
    g.textAlign = align;
    g.fillText(t, x, y, max);
  };
  const tape = MODULE[getUi().activeModule].tape;
  text(d.judul, 80, 96, '700 62px Kalam, cursive', undefined, 'left', 1000);
  text('Nama: __________________', 1520, 96, `500 28px ${SANS}`, '#6b6862', 'right');
  // the part of the picture that no panel covers, cropped to the frame
  const f = { x: 80, y: 180, w: 900, h: 700 };
  const { showHud, inspectorOpen } = getUi();
  const q = foto.width / window.innerWidth;
  const L0 = { x: 0, y: (showHud ? 136 : 20) * q, w: foto.width - (showHud && inspectorOpen && window.innerWidth > 860 ? 334 : 0) * q, h: foto.height - (showHud ? 220 : 40) * q };
  const s = Math.max(L0.w / f.w, L0.h / f.h);
  const [sw, sh] = [f.w * s, f.h * s];
  const sx = Math.max(0, Math.min(foto.width - sw, L0.x + (L0.w - sw) / 2));
  const sy = Math.max(0, Math.min(foto.height - sh, L0.y + (L0.h - sh) / 2));
  g.fillStyle = '#dad7d2';
  g.fillRect(f.x, f.y, f.w, f.h);
  g.save();
  g.beginPath();
  g.rect(f.x, f.y, f.w, f.h);
  g.clip();
  g.drawImage(foto, sx, sy, sw, sh, f.x, f.y, f.w, f.h);
  g.restore();
  g.strokeStyle = '#e2e0dd';
  g.lineWidth = 2;
  g.strokeRect(f.x, f.y, f.w, f.h);
  g.fillStyle = tape;
  g.globalAlpha = 0.88;
  g.fillRect(f.x + f.w / 2 - 90, f.y - 20, 180, 40);
  g.globalAlpha = 1;
  d.baris.forEach(([a, b], i) => {
    const y = 214 + i * 118;
    text(a, 1040, y, `500 28px ${SANS}`, '#5b5854');
    text(b, 1040, y + 46, `700 42px ${SANS}`, '#26477d', 'left', 480);
    g.strokeStyle = '#e2e0dd';
    g.beginPath();
    g.moveTo(1040, y + 84);
    g.lineTo(1520, y + 84);
    g.stroke();
  });
  text(d.simpulan, 80, 960, '700 42px Kalam, cursive', '#26477d', 'left', 1440);
  text(`LuasVolLab · ${MODULE[getUi().activeModule].label} · ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`, 80, 1050, `500 26px ${SANS}`, '#78756f');
  return c;
}
export async function simpanLaporan() {
  const d = isiLaporan();
  if (!d) return notify('Ukur dulu sesuatu, baru simpan laporannya.');
  const c = await laporanCanvas(d);
  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = `laporan-${d.judul.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
  a.click();
  notify('Laporanmu tersimpan!');
}
