import { BENDA, SATUAN, hasil, sambut, type BendaId, type SatuanId } from '../../math/ukur';
import { BEDA, isiHasil, selesai, tebak, terukur, ukurS } from '../../store/labStore';
import { getUi, notify } from '../../store/uiStore';
import { bendaHref, satuanHref, ukuranBenda, ukuranSatuan } from '../kit/barang';

/* Kartu Ukurku (PNG): the object, the units laid under it and the child's own result. */

const load = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = src;
  });
const SANS = '"Google Sans", Arial, sans-serif';

interface Isi {
  benda: BendaId;
  rel: Array<{ id: SatuanId; n: number }>;
  lines: string[];
}
/** What there is to save, or null while nothing has been measured yet. */
export function isiKartu(): Isi | null {
  if (getUi().activeModule === 'ukur') {
    const s = ukurS.get();
    return selesai(s) ? { benda: s.benda, rel: [{ id: s.satuan, n: s.xs.length }], lines: [hasil(s.benda, s.satuan)] } : null;
  }
  const s = tebak.get();
  if (!terukur(s)) return null;
  return s.tab === 'tebak'
    ? { benda: s.benda, rel: [{ id: s.satuan, n: s.n }], lines: [`Tebakanku ${s.tebakan}, hasil ukurnya ${isiHasil(s.benda, s.satuan)}. ${sambut(s.tebakan, s.benda, s.satuan)}`, hasil(s.benda, s.satuan)] }
    : { benda: s.benda, rel: [{ id: s.dua[0], n: s.n1 }, { id: s.dua[1], n: s.n2 }], lines: [...s.dua.map((d) => hasil(s.benda, d)), BEDA] };
}

export async function kartuCanvas(isi: Isi): Promise<HTMLCanvasElement> {
  const CW = 1400;
  const X0 = 150;
  const U = 116;
  const o = ukuranBenda(isi.benda, U);
  const rels = isi.rel.map((r) => ({ ...r, h: ukuranSatuan(r.id, U).h }));
  const dasar = 170 + o.h;
  const tinggi = rels.reduce((t, r) => t + r.h + 84, 0);
  const c = document.createElement('canvas');
  c.width = CW;
  c.height = Math.round(dasar + 20 + tinggi + 40 + isi.lines.length * 58 + 40);
  const g = c.getContext('2d')!;
  await document.fonts?.load?.('700 40px Kalam').catch(() => undefined);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, c.width, c.height);
  g.textBaseline = 'middle';
  g.fillStyle = '#222120';
  g.font = '700 48px Kalam, cursive';
  g.fillText('Kartu Ukurku', 76, 72);
  g.textAlign = 'right';
  g.font = `500 26px ${SANS}`;
  g.fillStyle = '#6b6862';
  g.fillText('Nama: ____________________', CW - 76, 72);
  g.drawImage(await load(bendaHref(isi.benda)), X0, dasar - o.h, o.w, o.h);
  let y = dasar + 20;
  g.textAlign = 'center';
  for (const r of rels) {
    const im = await load(satuanHref(r.id));
    const w = SATUAN[r.id].len * U;
    for (let i = 0; i < r.n; i++) {
      g.drawImage(im, X0 + i * w, y, w, r.h);
      g.font = `700 34px ${SANS}`;
      g.fillStyle = '#26477d';
      g.fillText(String(i + 1), X0 + i * w + w / 2, y + r.h + 32);
    }
    y += r.h + 84;
  }
  const garis = (x: number, color: string, w: number, dash: number[]) => {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.lineCap = 'round';
    g.setLineDash(dash);
    g.beginPath();
    g.moveTo(x, dasar - o.h - 16);
    g.lineTo(x, y - 24);
    g.stroke();
  };
  garis(X0, '#16a34a', 7, []);
  garis(X0 + BENDA[isi.benda].len * U, '#26477d', 3.5, [3, 11]);
  g.textAlign = 'left';
  isi.lines.forEach((l, i) => {
    g.font = `${i === 0 ? 700 : 500} 36px ${SANS}`;
    g.fillStyle = i === 0 ? '#26477d' : '#222120';
    g.fillText(l, 76, y + 40 + i * 58);
  });
  return c;
}

export async function simpanKartu() {
  const isi = isiKartu();
  if (!isi) return notify('Ukur dulu sampai selesai, ya!');
  const c = await kartuCanvas(isi);
  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = 'kartu-ukurku.png';
  a.click();
  notify('Kartu ukurmu tersimpan!');
}
