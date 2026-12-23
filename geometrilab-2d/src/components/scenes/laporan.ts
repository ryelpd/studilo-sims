import { getUi, notify, MODULE } from '../../store/uiStore';
import { KELUARGA, URAI, bangun, type Keluarga } from '../../math/bangun';
import { catatan, ciri as hitungCiri, kotak, nama, type Ciri, type Poli } from '../../math/geom';
import { TARGET, kalimatCara } from '../../math/susun';
import * as L from '../../store/labStore';
import { gambarSusun, gambarUrai } from '../hud/panels';
import { potret } from '../three/Ruang';

/* Kartu Laporan Geometri (PNG): a picture of the table with the properties, or the collected ways side by side. */

export interface Laporan {
  judul: string;
  baris: Array<[string, string]>;
  simpulan: string;
  cara?: Array<{ polis: Array<{ p: Poli; warna: string }>; teks: string }>;
}
const barisCiri = (c: Ciri): Array<[string, string]> => {
  const n = (j: string) => c.jenis.filter((x) => x === j).length;
  const sudut = [[n('siku'), 'siku-siku'], [n('lancip'), 'lancip'], [n('tumpul'), 'tumpul'], [n('refleks'), 'lebih dari 180°']].filter(([k]) => k).map(([k, t]) => `${k} ${t}`).join(', ');
  return [['Banyak sisi', `${c.n}`], ['Sisi sejajar', c.pasang ? `${c.pasang} pasang` : 'tidak ada'], ['Sudut', sudut], ['Sumbu simetri', c.simetri.length ? `${c.simetri.length}` : 'tidak ada']];
};
export function isiLaporan(): Laporan | null {
  const { activeModule: m, sub } = getUi();
  if (m === 'galeri') {
    if (sub.galeri === 'galeri') {
      const { id } = L.galeri.get();
      const b = bangun(id);
      const n = L.banyakSisi(id);
      return { judul: b.nama, baris: n ? [['Keluarga', KELUARGA[b.k].nama], ['Banyak sisi', `${n}`], ['Titik sudut', `${n}`], ...(b.foto ? [['Contoh', b.foto.nama] as [string, string]] : [])] : [['Keluarga', KELUARGA.bukan.nama]], simpulan: n ? catatan(b.p) : 'Garisnya melengkung atau terbuka, jadi bukan segi banyak.' };
    }
    const { kartu } = L.pilah.get();
    if (!kartu.some((k) => k.laci)) return null;
    return { judul: 'Papan Pilah Bangun Datar', baris: (Object.keys(KELUARGA) as Keluarga[]).map((k) => [KELUARGA[k].nama, `${kartu.filter((q) => q.laci === k).length} bangun`]), simpulan: 'Bangun datar dikelompokkan menurut banyak sisinya.' };
  }
  if (m === 'ciri') {
    const p = sub.ciri === 'inspektor' ? bangun(L.ciri.get().id).p : L.geo.get().p;
    const c = hitungCiri(p);
    return { judul: nama(p, c), baris: barisCiri(c), simpulan: catatan(p, c) };
  }
  if (m === 'susun') {
    const id = L.targetKini();
    const cara = L.susun.get().koleksi[id] ?? [];
    if (!cara.length) return null;
    return { judul: `Menyusun ${TARGET[id].nama}`, baris: [], cara: cara.map((c) => ({ polis: gambarSusun(c), teks: kalimatCara(c) })), simpulan: cara.length > 1 ? `Satu bangun bisa disusun dengan ${cara.length} cara berbeda.` : `${TARGET[id].nama} tersusun dari ${kalimatCara(cara[0])}.` };
  }
  const id = L.uraiKini();
  const cara = L.urai.get().koleksi[id] ?? [];
  if (!cara.length) return null;
  return { judul: `Mengurai ${URAI[id].nama}`, baris: [], cara: cara.map((c) => ({ polis: gambarUrai(id, c), teks: L.kalimatUrai(id, c) })), simpulan: cara.length > 1 ? `Satu bangun bisa diurai dengan ${cara.length} cara berbeda.` : `1 ${URAI[id].nama} = ${L.kalimatUrai(id, cara[0])}.` };
}

const SANS = '"Google Sans", Arial, sans-serif';
export async function laporanCanvas(d: Laporan): Promise<HTMLCanvasElement> {
  const foto = d.cara ? null : await potret();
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
  const bungkus = (t: string, x: number, y: number, font: string, max: number, jarakBaris: number, color: string, align: CanvasTextAlign = 'left') => {
    g.font = font;
    const baris: string[] = [''];
    for (const kata of t.split(' ')) {
      const coba = `${baris[baris.length - 1]} ${kata}`.trim();
      if (g.measureText(coba).width > max && baris[baris.length - 1]) baris.push(kata);
      else baris[baris.length - 1] = coba;
    }
    baris.forEach((b, i) => text(b, x, y + i * jarakBaris, font, color, align));
  };
  if (d.cara) {
    const W = 1440 / d.cara.length;
    d.cara.forEach((k, i) => {
      const cx = 80 + W * (i + 0.5);
      const b = kotak(k.polis.flatMap((q) => q.p));
      const s = Math.min((W - 70) / b.w, 430 / b.h);
      text(`Cara ${i + 1}`, cx, 214, '700 46px Kalam, cursive', '#26477d', 'center');
      for (const q of k.polis) {
        g.beginPath();
        q.p.forEach(([x, y], j) => g[j ? 'lineTo' : 'moveTo'](cx + (x - (b.x0 + b.x1) / 2) * s, 490 - (y - (b.y0 + b.y1) / 2) * s));
        g.closePath();
        g.fillStyle = q.warna;
        g.fill();
        g.strokeStyle = '#3b3a37';
        g.lineWidth = 4;
        g.lineJoin = 'round';
        g.stroke();
      }
      bungkus(k.teks, cx, 780, `600 30px ${SANS}`, W - 60, 42, '#45433f', 'center');
      if (i) {
        g.strokeStyle = '#e2e0dd';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(80 + W * i, 190);
        g.lineTo(80 + W * i, 880);
        g.stroke();
      }
    });
  } else if (foto) {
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
  }
  bungkus(d.simpulan, 80, 940, '700 38px Kalam, cursive', 1440, 48, '#26477d');
  text(`GeometriLab · ${MODULE[getUi().activeModule].label} · ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`, 80, 1050, `500 26px ${SANS}`, '#78756f');
  return c;
}
export async function simpanLaporan() {
  const d = isiLaporan();
  if (!d) return notify(getUi().activeModule === 'galeri' ? 'Masukkan dulu bangun ke lacinya.' : 'Simpan dulu minimal satu cara.');
  const c = await laporanCanvas(d);
  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = `laporan-${d.judul.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
  a.click();
  notify('Kartu Laporan Geometri tersimpan!');
}
