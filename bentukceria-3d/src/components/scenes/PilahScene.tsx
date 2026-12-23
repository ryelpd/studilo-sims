import React, { useMemo } from 'react';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, ketukan } from '../three/kertas';
import { Diam } from '../three/alat';
import { Hidupkan, Kilau } from '../three/efek';
import { Benda, useBawa, type Tempat } from '../three/bawa';
import { KepingB, geoKeping } from '../three/keping';
import { Cetak, Miring, Sentuh, tulis } from '../three/adegan';
import { cincin, gradasi, kotak, part, silinder, type Geo, type V3 } from '../three/model';
import { kalimatPilah, ketukKeranjang, letakkan, pilahStore, pilihKeping } from '../../store/labStore';
import { ACAK_MEJA, ATURAN, PILAHAN, WARNA, dasar, namaKeranjang, ukuranKeping, type WarnaId } from '../../math/bentuk';
import { Lereng, Zona, bersandar, rad } from './panggung';

/* Module 2: twelve pieces on a slanted board, three woven baskets behind it, one rule at a time. */

const BINGKAI: Bingkai = { w: 13.5, h: 10.6, at: [0, 2.35, 0.9], iso: [0, 5.4, 13] };
const S = 0.86;
const [KW, KH, KD, KZ, KY] = [3.9, 1.0, 1.7, -1.75, 1.95];
const [PW, PD, PZ, PY, MIR] = [11.6, 3.7, 1.75, 1.2, rad(34)];
const anyam = (): Geo => {
  const dinding = (w: number, h: number, d: number, p: V3) => part(kotak(w, h, d, 0.03), '#cf9c58', { p });
  // woven walls out of short flat strips
  const bilah = (n: number, w: number, p: (i: number, j: number) => V3, ry: number): Geo => Array.from({ length: n * 4 }, (_, k) => { const [i, j] = [k % n, Math.floor(k / n)]; return part(kotak(w / n + 0.02, 0.2, 0.07, 0.03), (i + j) % 2 ? '#dcab68' : '#bd8644', { p: p(i, j), r: [(i + j) % 2 ? 0.1 : -0.1, ry, 0] }); });
  return [
    dinding(KW - 0.1, 0.08, KD - 0.1, [0, 0.06, 0]), dinding(KW - 0.12, KH - 0.1, 0.06, [0, KH / 2, KD / 2 - 0.08]), dinding(KW - 0.12, KH + 0.5, 0.06, [0, KH / 2 + 0.25, -KD / 2 + 0.08]), ...[-1, 1].map((s) => dinding(0.06, KH - 0.1, KD - 0.12, [s * (KW / 2 - 0.08), KH / 2, 0])),
    ...bilah(13, KW, (i, j) => [-KW / 2 + (KW / 13) * (i + 0.5), 0.14 + j * 0.23, KD / 2], 0), ...[-1, 1].flatMap((s) => bilah(6, KD, (i, j) => [s * (KW / 2), 0.14 + j * 0.23, -KD / 2 + (KD / 6) * (i + 0.5)], Math.PI / 2)),
    part(kotak(KW + 0.14, 0.14, 0.17, 0.06), '#a87435', { p: [0, KH, KD / 2] }), part(kotak(KW + 0.14, 0.14, 0.17, 0.06), '#a87435', { p: [0, KH + 0.5, -KD / 2 + 0.05] }), ...[-1, 1].map((s) => part(kotak(0.17, 0.14, KD, 0.06), '#a87435', { p: [s * (KW / 2), KH, 0] })),
    ...[-1, 1].map((s) => part(cincin(0.3, 0.06, 24, Math.PI), '#a87435', { p: [s * (KW / 2 + 0.03), KH, 0], r: [0, Math.PI / 2, 0] })),
  ];
};
const bangku = (): Geo => [part(kotak(13.0, 0.16, 2.1, 0.06), '#e3b97c', { p: [0, KY - 0.08, KZ] }), ...[-6.1, -2.05, 2.05, 6.1].map((x) => part(kotak(0.26, KY - 0.14, 1.8, 0.05), (v) => gradasi('#a8713c', '#c08a4c', v.y + 0.5), { p: [x, (KY - 0.14) / 2, KZ] }))];
const kx = (i: number) => (i - 1) * 4.2;
/** Cushion of two steps on which the pieces stand. */
const bantal = (): Geo => [part(kotak(KW - 0.26, TINGGI[1], 0.75, 0.08), '#f3e6cf', { p: [0, TINGGI[1] / 2, 0.36] }), part(kotak(KW - 0.26, TINGGI[0], 0.7, 0.08), '#eadabd', { p: [0, TINGGI[0] / 2, -0.4] })];
const TINGGI = [1.18, 0.74];
/** Resting places in a basket for a piece of height `h`: the ones behind stand a step higher. */
const saku = (i: number, n: number, h: number): V3 => [kx(i) + [-1.2, 0.42, -0.42, 1.2][n], KY + TINGGI[n < 2 ? 0 : 1] + h / 2, KZ + (n < 2 ? -0.42 : 0.22) + (n % 2) * 0.17];
const slot = (id: string): V3 => { const n = ACAK_MEJA.indexOf(PILAHAN.findIndex((p) => p.id === id)); const v = n < 6 ? 0.87 : -0.87; return bersandar([(n % 6) * 1.86 - 4.65, v], [0, PY, PZ], MIR, 0.12 + (n % 2) * 0.012); };
function ikon(g: CanvasRenderingContext2D, k: string, x: number, y: number, r: number) {
  g.lineJoin = 'round';
  g.beginPath();
  if (k === 'segitiga') { g.moveTo(x - r, y + r * 0.8); g.lineTo(x + r, y + r * 0.8); g.lineTo(x, y - r * 0.9); }
  else if (k === 'segiempat') g.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
  else if (k in WARNA) { for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2; const q = r * (0.86 + 0.14 * Math.sin(a * 5 + 1) * Math.cos(a * 2)); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } }
  else { const q = r * (k === 'kecil' ? 0.36 : k === 'sedang' ? 0.66 : 1); if (k !== 'lingkaran') { g.save(); g.strokeStyle = '#b9c3d1'; g.lineWidth = r * 0.07; g.setLineDash([r * 0.16, r * 0.13]); g.strokeRect(x - r, y - r, 2 * r, 2 * r); g.restore(); g.rect(x - r, y + r - 2 * q, 2 * q, 2 * q); } else g.arc(x, y, r * 0.92, 0, 7); }
  g.closePath();
  g.fillStyle = k in WARNA ? WARNA[k as WarnaId].hex : '#26477d';
  g.fill();
}
const Isi: React.FC = () => {
  const s = pilahStore.use((v) => v);
  const ks = ATURAN[s.aturan].keranjang;
  const tempat = useMemo<Tempat[]>(() => ks.map((k, i) => ({ id: k, p: [kx(i), KY + 0.9, KZ + 0.5] })), [ks]);
  const b = useBawa(tempat, [0, 1.6, 0.6], pilihKeping, letakkan, 150);
  const urut = Object.keys(s.isi);
  const akhir = s.akhir ? ks.indexOf(s.isi[s.akhir]) : 1;
  return (
    <>
      <Hidupkan />
      <Diam n="b2-bangku" b={bangku} />
      {ks.map((k, i) => (
        <group key={i} position={[kx(i), KY, KZ]}>
          <Diam n="b2-keranjang" b={anyam} /><Diam n="b2-bantal" b={bantal} />
          <Diam n="b2-papan" b={() => [part(kotak(2.9, 0.94, 0.07, 0.03), '#ffffff'), ...[-1.32, 1.32].map((x) => part(silinder(0.035, 0.035, 0.03, 12), '#c9a14d', { p: [x, 0.36, 0.04], r: [Math.PI / 2, 0, 0] }))]} position={[0, 0.5, KD / 2 + 0.1]} />
          <Cetak w={2.84} h={0.88} p={260} position={[0, 0.5, KD / 2 + 0.139]} deps={[k, b.dekat === k]} gambar={(g, W, H) => { g.fillStyle = b.dekat === k ? '#ffe9a8' : '#ffffff'; g.fillRect(0, 0, W, H); ikon(g, k, H * 0.56, H * 0.5, H * 0.34); tulis(g, namaKeranjang(k), H * 1.05, H * 0.55, H * 0.56, W - H * 1.2, '#26477d', 'left'); }} />
          <Sentuh w={KW} h={2.7} d={0.1} position={[0, 1.35, KD / 2 + 0.16]} {...ketukan(() => ketukKeranjang(k))} />
        </group>
      ))}
      <Lereng w={PW} d={PD} z={PZ} y={PY} miring={MIR} />
      {PILAHAN.map((p) => s.isi[p.id] ? null : <Zona key={p.id} id={p.id} b={b} at={slot(p.id)} w={1.8} d={1.7} miring={MIR} />)}
      {PILAHAN.map((p) => {
        const k = s.isi[p.id];
        const { w, h } = ukuranKeping(p);
        const q = dasar(p.b, w * S, h * S);
        const n = urut.filter((u) => s.isi[u] === k).indexOf(p.id);
        const ke = k ? saku(ks.indexOf(k), n, h * S) : slot(p.id);
        return (
          <Benda key={p.id} id={p.id} b={b} ke={ke} pilih={s.pilih === p.id} kaku={!!k} tinggi={0} sasaran={{ g: geoKeping(dasar(p.b, Math.max(1, w * S), Math.max(1, h * S)), p.warna), s: 1.22, r: -rad(p.r + s.putar), x: MIR - Math.PI / 2 }}>
            <Miring x={k ? -0.12 : MIR - Math.PI / 2}><Miring z={k ? 0 : -rad(p.r + s.putar)}><KepingB p={q} warna={p.warna} /></Miring></Miring>
          </Benda>
        );
      })}
      <Kilau at={[kx(Math.max(0, akhir)), KY + 1.7, KZ + 0.9]} no={s.no} r={1.5} s={0.14} />
      <Kertas x={0} z={1.9} w={12.6} d={4.5} />
      <Papan z={5.55} w={11.6} {...kalimatPilah(s)} />
    </>
  );
};
export const PilahScene: React.FC = () => <Ruang bingkai={BINGKAI}><Isi /></Ruang>;
