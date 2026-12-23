import { COBA, GAYA, SITUASI, SITUASI_ID, type SituasiId } from '../../math/gaya';
import { laporan, pilah, type Catatan } from '../../store/labStore';
import { MODULE, notify } from '../../store/uiStore';

/* The report (PRD Modul 4). One drawing is used three times: on the board, in the
   presentation and in the files that are saved (PNG and PDF), 1600 × 1130. */

export const [PW, PH] = [1600, 1130];
const SANS = '"Google Sans", Arial, sans-serif';
export const GAMBAR = (id: string) => `${import.meta.env.BASE_URL}assets/layers/${id.replace(':', '/')}.webp`;
const simpanan = new Map<string, Promise<HTMLImageElement>>();
const muat = (src: string) => {
  let p = simpanan.get(src);
  if (!p) {
    p = new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = src;
    });
    simpanan.set(src, p);
  }
  return p;
};
const huruf = () => Promise.all(['700 40px Kalam', `700 40px ${SANS}`, `600 40px ${SANS}`].map((f) => document.fonts?.load(f).catch(() => undefined)));

type G2 = CanvasRenderingContext2D;
const teks = (g: G2, t: string, x: number, y: number, font: string, color = '#222120', align: CanvasTextAlign = 'left', max?: number) => {
  g.font = font;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(t, x, y, max);
};
/** Words inside a box: the letters shrink until everything fits. */
function paragraf(g: G2, t: string, x: number, y: number, w: number, h: number, color: string, mulai = 38, font = 'Kalam, cursive', tengah = false) {
  for (let px = mulai; ; px -= 2) {
    g.font = `700 ${px}px ${font}`;
    const baris: string[] = [''];
    for (const kata of t.split(/\s+/)) {
      const b = `${baris[baris.length - 1]} ${kata}`.trim();
      if (g.measureText(b).width > w && baris[baris.length - 1]) baris.push(kata);
      else baris[baris.length - 1] = b;
    }
    const lh = px * 1.2;
    if (baris.length * lh > h && px > 16) continue;
    baris.forEach((b, i) => teks(g, b, tengah ? x + w / 2 : x, y + lh * (i + 0.5), `700 ${px}px ${font}`, color, tengah ? 'center' : 'left', w));
    return;
  }
}
const kertas = (g: G2, judul: string, nama: string) => {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, PW, PH);
  teks(g, judul, 80, 90, '700 62px Kalam, cursive');
  teks(g, `Nama: ${nama || '__________________'}`, 1520, 92, `600 28px ${SANS}`, '#6b6862', 'right', 620);
  g.fillStyle = MODULE.laporan.tape;
  g.globalAlpha = 0.88;
  g.fillRect(80, 138, 180, 14);
  g.globalAlpha = 1;
};
export async function gambarCatatan(g: G2, c: Catatan, nama: string, petunjuk = true) {
  const [a, b] = await Promise.all([muat(c.foto.awal), muat(c.foto.akhir), huruf()]);
  kertas(g, c.nama.trim() || COBA[c.coba].nama, nama);
  teks(g, 'Gaya yang bekerja', 80, 200, `700 26px ${SANS}`, '#26477d');
  let x = 330;
  for (const j of c.gaya) {
    g.font = `700 28px ${SANS}`;
    const w = g.measureText(GAYA[j].nama).width + 78;
    g.strokeStyle = GAYA[j].warna;
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(x, 172, w, 56, 28);
    g.stroke();
    g.fillStyle = GAYA[j].warna;
    g.beginPath();
    g.arc(x + 32, 200, 11, 0, 7);
    g.fill();
    teks(g, GAYA[j].nama, x + 54, 202, `700 28px ${SANS}`, GAYA[j].tinta);
    x += w + 18;
  }
  if (!c.gaya.length && petunjuk) teks(g, 'Pilih gayanya di buku catatan…', 330, 202, '700 32px Kalam, cursive', '#a5a19a');
  // before → after
  const [fw, fh] = [660, 440];
  ([[a, 80, 'Keadaan awal', c.awal], [b, 860, 'Keadaan akhir', c.akhir]] as const).forEach(([im, px, judul, t]) => {
    g.save();
    g.beginPath();
    g.roundRect(px, 262, fw, fh, 18);
    g.clip();
    g.drawImage(im, px, 262, fw, fh);
    g.restore();
    g.strokeStyle = '#d5d2cc';
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(px, 262, fw, fh, 18);
    g.stroke();
    teks(g, judul, px, 740, `700 26px ${SANS}`, '#26477d');
    paragraf(g, t.trim() || (petunjuk ? 'Tulis yang kamu lihat…' : ''), px, 760, fw, 96, t.trim() ? '#222120' : '#a5a19a');
  });
  g.strokeStyle = '#26477d';
  g.lineWidth = 12;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(766, 482);
  g.lineTo(834, 482);
  g.moveTo(808, 456);
  g.lineTo(834, 482);
  g.lineTo(808, 508);
  g.stroke();
  g.fillStyle = '#eef3fa';
  g.beginPath();
  g.roundRect(80, 890, 1440, 170, 18);
  g.fill();
  teks(g, 'Kesimpulan', 112, 926, `700 26px ${SANS}`, '#26477d');
  paragraf(g, c.simpul.trim() || (petunjuk ? 'Tulis kesimpulanmu di buku catatan…' : ''), 112, 946, 1376, 100, c.simpul.trim() ? '#222120' : '#a5a19a', 42);
}
export async function gambarKosong(g: G2) {
  const [im] = await Promise.all([muat(GAMBAR('benda:bola')), huruf()]);
  kertas(g, 'Laporan Percobaan Gaya', '');
  g.globalAlpha = 0.9;
  g.drawImage(im, 700, 320, 200, 200);
  g.globalAlpha = 1;
  teks(g, 'Belum ada percobaan yang dicatat', 800, 620, '700 56px Kalam, cursive', '#222120', 'center');
  teks(g, 'Buka Pengaruh Gaya, lakukan satu percobaan, lalu tekan Catat ke Laporan.', 800, 695, `600 32px ${SANS}`, '#6b6862', 'center');
}
/** The sorted cards as one page. */
export async function gambarPilah(g: G2, nama: string) {
  const { letak, solusi } = pilah.get();
  const id = SITUASI_ID.filter((i) => letak[i]);
  const im = Object.fromEntries((await Promise.all(id.map(async (i) => [i, await muat(GAMBAR(`situasi:${i}`))] as const)))) as Record<SituasiId, HTMLImageElement>;
  await huruf();
  kertas(g, 'Manfaat dan Kerugian Gaya', nama);
  (['manfaat', 'rugi'] as const).forEach((sisi, k) => {
    const x0 = 80 + k * 740;
    teks(g, sisi === 'manfaat' ? 'Manfaat' : 'Kerugian', x0, 205, `700 34px ${SANS}`, sisi === 'manfaat' ? '#15743a' : '#a85a06');
    id.filter((i) => letak[i] === sisi).forEach((i, n) => {
      const y = 245 + n * 138;
      g.strokeStyle = '#dedbd5';
      g.lineWidth = 3;
      g.beginPath();
      g.roundRect(x0, y, 700, 124, 14);
      g.stroke();
      const s = Math.min(100 / im[i].height, 118 / im[i].width);
      g.drawImage(im[i], x0 + 72 - (im[i].width * s) / 2, y + 62 - (im[i].height * s) / 2, im[i].width * s, im[i].height * s);
      const ada = solusi.includes(i);
      paragraf(g, SITUASI[i].teks, x0 + 146, y + (ada ? 12 : 30), 530, ada ? 44 : 64, '#222120', 28, SANS);
      if (ada) paragraf(g, `Solusi: ${SITUASI[i].solusi}`, x0 + 146, y + 62, 530, 54, '#15743a', 27);
    });
  });
}

const lembar = () => {
  const c = document.createElement('canvas');
  c.width = PW;
  c.height = PH;
  return c;
};
/** Every finished page, without the writing hints: the experiments first, then the sorted cards. */
export async function semuaLembar(): Promise<Array<{ judul: string; ucap: string; c: HTMLCanvasElement }>> {
  const { isi, penulis } = laporan.get();
  const out = [];
  for (const k of isi) {
    const c = lembar();
    await gambarCatatan(c.getContext('2d')!, k, penulis, false);
    out.push({ judul: k.nama, ucap: `${k.nama}. Keadaan awal: ${k.awal} Keadaan akhir: ${k.akhir} Gaya yang bekerja: ${k.gaya.map((j) => GAYA[j].nama).join(' dan ')}. ${k.simpul ? `Kesimpulan: ${k.simpul}` : ''}`, c });
  }
  if (Object.keys(pilah.get().letak).length) {
    const c = lembar();
    await gambarPilah(c.getContext('2d')!, penulis);
    out.push({ judul: 'Manfaat dan Kerugian Gaya', ucap: `Gaya bermanfaat, misalnya: ${SITUASI_ID.filter((i) => pilah.get().letak[i] === 'manfaat').slice(0, 2).map((i) => SITUASI[i].teks).join(', ')}.`, c });
  }
  return out;
}
const unduh = (b: Blob, nama: string) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b);
  a.download = nama;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};
/** The smallest PDF that works: one JPEG per A4 landscape page. */
export function buatPdf(hal: Uint8Array[]): Blob {
  const enc = new TextEncoder();
  const isi: BlobPart[] = [];
  const pos: number[] = [];
  let n = 0;
  const tulis = (d: string | Uint8Array) => {
    const b = typeof d === 'string' ? enc.encode(d) : d;
    isi.push(b as BlobPart);
    n += b.length;
  };
  const obj = (no: number, kepala: string, data?: Uint8Array) => {
    pos[no] = n;
    tulis(`${no} 0 obj\n${kepala}\n`);
    if (data) {
      tulis('stream\n');
      tulis(data);
      tulis('\nendstream\n');
    }
    tulis('endobj\n');
  };
  const [W, H] = [842, 595];
  const h = (W * PH) / PW;
  tulis('%PDF-1.4\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Count ${hal.length} /Kids [${hal.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
  hal.forEach((d, i) => {
    const k = 3 + i * 3;
    const s = enc.encode(`q ${W} 0 0 ${h.toFixed(2)} 0 ${((H - h) / 2).toFixed(2)} cm /Im Do Q`);
    obj(k, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im ${k + 2} 0 R >> >> /Contents ${k + 1} 0 R >>`);
    obj(k + 1, `<< /Length ${s.length} >>`, s);
    obj(k + 2, `<< /Type /XObject /Subtype /Image /Width ${PW} /Height ${PH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${d.length} >>`, d);
  });
  const x = n;
  const banyak = 3 + hal.length * 3;
  tulis(`xref\n0 ${banyak}\n0000000000 65535 f \n${Array.from({ length: banyak - 1 }, (_, i) => `${String(pos[i + 1]).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${banyak} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`);
  return new Blob(isi, { type: 'application/pdf' });
}
const keBlob = (c: HTMLCanvasElement, tipe: string) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('kosong'))), tipe, 0.92));
export async function simpanLaporan(jenis: 'png' | 'pdf') {
  try {
    const l = await semuaLembar();
    if (!l.length) return notify('Catat dulu satu percobaan, ya.');
    if (jenis === 'pdf') unduh(buatPdf(await Promise.all(l.map(async (p) => new Uint8Array(await (await keBlob(p.c, 'image/jpeg')).arrayBuffer())))), 'laporan-gaya.pdf');
    else {
      // all pages under each other in one picture
      const c = document.createElement('canvas');
      c.width = PW;
      c.height = PH * l.length;
      const g = c.getContext('2d')!;
      l.forEach((p, i) => g.drawImage(p.c, 0, i * PH));
      unduh(await keBlob(c, 'image/png'), 'laporan-gaya.png');
    }
    notify('Laporanmu sudah tersimpan.');
  } catch {
    notify('Laporan belum bisa disimpan. Coba sekali lagi.');
  }
}
