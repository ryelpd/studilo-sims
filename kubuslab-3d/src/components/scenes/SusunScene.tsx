import React from 'react';
import { WARNA, WARNA_BAGIAN, bagianDari, huruf, jenis, rangkum, ukuran, volume, type Kotak, type P3 } from '../../math/kubus';
import * as S from '../../store/labStore';
import { useUi } from '../../store/uiStore';
import { Hidupkan } from '../three/efek';
import { Kertas, Tanda } from '../three/kertas';
import { Bayangan, Kubuskubus, PapanSusun, U, pusat, useLewat } from '../three/kubusHidup';
import { Ruang, type Bingkai } from '../three/Ruang';
import { PerabotMeja } from '../three/perabotMeja';

/* Module 1: build on the board, then pull the solid apart into cubes and boxes. */

export const BINGKAI: Bingkai = { w: 11.4, h: 8.6, at: [0, 1.75, 0], iso: [0.62, 0.62, 1], lurus: { w: 9.4, h: 7.3, at: [0, 2.75, 0] }, denah: { w: 9.4, h: 8.4, at: [0, 0.4, 0] } };
/** How far each part moves away from the middle of the whole. Nothing sinks into the board. */
export function pencar(b: Kotak[]): P3[] {
  if (!b.length) return [];
  const tengah = (k: Kotak) => k.a.map((v, i) => v + k.u[i] / 2);
  const semua = rangkum(b.flatMap((k): P3[] => [k.a, k.a.map((v, i) => v + k.u[i] - 1) as P3]));
  const m = tengah(semua);
  const dasar = Math.min(...b.map((k) => tengah(k)[1]));
  return b.map((k) => { const t = tengah(k); return [(t[0] - m[0]) * 0.8 * U, (t[1] - dasar) * 0.62 * U, (t[2] - m[2]) * 0.8 * U]; });
}
const Isi: React.FC = () => {
  const s = S.susunStore.use((q) => q);
  const xray = useUi((q) => q.xray);
  const [lewat, setLewat] = useLewat();
  const cara = S.caraKini(s).kini;
  const urai = cara ? s.urai : 0;
  const jauh = cara ? pencar(cara.bagian) : [];
  const di = (p: P3) => (cara ? bagianDari(cara.bagian, p) : -1);
  const hapus = s.alat === 'hapus';
  const pasti = (p: P3) => (p.every((v) => v >= 0 && v < 6) ? p : null);
  return (
    <>
      <Kertas w={15.4} d={10.6} titik={0.62} pita="sudut" />
      <PerabotMeja />
      <PapanSusun onKetuk={(p) => { setLewat(null); S.ketukSusun(p, null); }} onLewat={(p) => setLewat(p && !hapus && !urai ? { p, hapus: false } : null)} />
      <Kubuskubus
        ks={s.ks}
        warna={(k) => (urai > 0.04 && di(k.p) >= 0 ? WARNA_BAGIAN[di(k.p) % WARNA_BAGIAN.length] : WARNA[k.w].hex)}
        geser={(k) => { const j = jauh[di(k.p)]; return j && urai ? [j[0] * urai, j[1] * urai, j[2] * urai] : [0, 0, 0]; }}
        xray={xray}
        onKena={(k, n) => { setLewat(null); S.ketukSusun([k.p[0] + n[0], k.p[1] + n[1], k.p[2] + n[2]], k.id); }}
        onLewat={(k, n) => { if (!k || urai) return setLewat(null); const p = hapus ? k.p : pasti([k.p[0] + n[0], k.p[1] + n[1], k.p[2] + n[2]]); setLewat(p && { p, hapus }); }}
      />
      <Bayangan p={lewat?.p ?? null} warna={lewat?.hapus ? '#d8432f' : WARNA[s.warna].hex} isi={!lewat?.hapus} />
      {urai > 0.3 && cara!.bagian.map((k, i) => {
        const q = pusat([k.a[0] + (k.u[0] - 1) / 2, k.a[1] + k.u[1] - 0.5, k.a[2] + (k.u[2] - 1) / 2]);
        return <Tanda key={`${s.cara}${i}`} at={[q.x + jauh[i][0] * urai, q.y + jauh[i][1] * urai + 0.42, q.z + jauh[i][2] * urai]} kecil={cara!.bagian.length > 4}>{cara!.bagian.length > 4 ? huruf(i) : `${jenis(k)} ${huruf(i)}: ${ukuran(k)} = ${volume(k)}`}</Tanda>;
      })}
      <Hidupkan />
    </>
  );
};
export const SusunScene: React.FC = () => <Ruang bingkai={BINGKAI}><Isi /></Ruang>;
