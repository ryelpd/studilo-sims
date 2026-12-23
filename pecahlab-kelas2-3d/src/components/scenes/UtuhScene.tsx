import React, { useEffect, useMemo } from 'react';
import { Ruang, type Bingkai } from '../three/Ruang';
import { KartuPecah, Kertas, Papan } from '../three/kertas';
import { ALAS_Y, PIRING_Y, Piring, Talenan, siapkan } from '../three/makanan';
import { Irisan, Pisau, useRapat, type Iris } from '../three/potongan';
import type { V3 } from '../three/model';
import { BENDA, potong, type BendaId, type Garis, type Potong } from '../../math/pecahan';
import { garis2, kalimat2, ketuk2, memotong2, terbelah2, useUtuh } from '../../store/labStore';

/* Modul 2: the knife halves a whole, then quarters it; one part goes to the plate. */

const BINGKAI: Bingkai = { w: 15.2, h: 10.2, at: [0, 0.5, 0.35], iso: [0, 1.12, 1], samping: { w: 12, at: [0, 0.8, 0] } };
const X = -3.55;
const Z = -0.95;
const PIRING: V3 = [3.95, PIRING_Y, Z];
/** How far the parts move away from the middle of the whole. */
const buka = (b: BendaId, p: Potong, n: number): [number, number] => {
  if (n < 2) return [0, 0];
  const [x, z] = p.pusat;
  const r = Math.hypot(x, z);
  const k = n === 2 ? 0.4 : 'R' in BENDA[b].kaki ? 0.46 : 0.36;
  // rows stay in line with equal gaps, wedges move outwards
  const l = n === 4 && sejajar(p) ? r * 0.27 : k;
  return [(x / r) * l, (z / r) * l];
};
const sejajar = (p: Potong) => p.sisi.every((s) => Math.abs(s.n[0] * p.sisi[0].n[1] - s.n[1] * p.sisi[0].n[0]) < 1e-6);

const Isi: React.FC = () => {
  const s = useUtuh((v) => v);
  const b = s.benda;
  const semua = useMemo(() => garis2(s), [s.benda, s.arah, s.cara, s.bagi]); // eslint-disable-line
  const { garis, rapat } = useRapat(b, useMemo(() => semua.slice(0, s.jadi), [semua, s.jadi]));
  const p = useMemo(() => potong(b, garis), [b, garis]);
  useEffect(() => (s.jadi < semua.length ? siapkan(b, semua.slice(0, s.jadi + 1)) : undefined), [b, semua, s.jadi]);
  const induk = useMemo(() => (garis.length ? potong(b, garis.slice(0, -1)) : []), [b, garis]);
  const tempat = (q: Potong, n: number): V3 => {
    const [x, z] = rapat ? [0, 0] : buka(b, q, n);
    return [X + x, ALAS_Y, Z + z];
  };
  // the next cut goes through parts that have already moved apart
  const iris = (g: Garis): Iris => {
    const n = [Math.cos(g.a), Math.sin(g.a)];
    const kena = p.find((q) => potong(b, [...garis, g]).some((r) => r.id === `${q.id}a`));
    const o = kena ? buka(b, kena, p.length) : [0, 0];
    const d = g.d + o[0] * n[0] + o[1] * n[1];
    return { x: X + n[0] * d, z: Z + n[1] * d, a: g.a };
  };
  const pilih = p.find((q) => q.id === s.pilih);
  const diPiring = (q: Potong): V3 => [PIRING[0] - q.pusat[0], PIRING[1], PIRING[2] - q.pusat[1]];
  return (
    <>
      <Kertas z={-0.7} w={16.6} d={9.6} />
      <Papan z={5.7} w={12.6} judul={kalimat2(s).judul} />
      <group position={[X, 0, Z]}><Talenan w={7} d={6.7} /></group>
      <group position={[PIRING[0], 0, PIRING[2]]}><Piring R={2.95} /></group>
      {p.map((q) => {
        const asal = induk.find((i) => i.id === q.id.slice(0, i.id.length));
        return (
          <React.Fragment key={`${b}${s.arah}${q.id}`}>
            <Irisan b={b} p={q} at={q === pilih && !rapat ? diPiring(q) : tempat(q, p.length)} dari={asal ? tempat(asal, induk.length) : undefined} onKetuk={p.length > 1 && !memotong2(s) && !rapat ? () => ketuk2(q.id) : undefined} />
            {q === pilih && !rapat && <Irisan b={b} p={q} at={tempat(q, p.length)} rupa="hantu" />}
          </React.Fragment>
        );
      })}
      <Pisau tinggi={BENDA[b].tinggi} iris={memotong2(s) ? iris(semua[s.jadi]) : null} siap={null} onTembus={terbelah2} />
      <KartuPecah at={[PIRING[0], 0.04, 3.7]} n={s.bagi === 1 ? 2 : s.bagi} ada={!!pilih && !rapat} nyala="#fff6d8" s={1.05} />
    </>
  );
};
export const UtuhScene: React.FC = () => <Ruang bingkai={BINGKAI}><Isi /></Ruang>;
