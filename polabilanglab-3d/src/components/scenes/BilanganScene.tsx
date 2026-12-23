import React, { useMemo } from 'react';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, ketukan } from '../three/kertas';
import { Hidupkan, Kilau } from '../three/efek';
import { Benda, useBawa, type Tempat } from '../three/bawa';
import { bilanganStore, kalimatBilangan, ketukUbin, pakaiBilangan, polaBilangan, sukuBilangan, taruhUbin } from '../../store/labStore';
import { janggal, lompatan, ubinLepas } from '../../math/pola';
import * as sfx from '../../math/sfx';
import { type V3 } from '../three/model';
import { Bola, Busur, Rel, Seratus, TidakDifoto, Ubin, jenisBusur } from './peraga';

/* Module 2: numbers stand on a rail, arcs show the jumps, loose tiles wait in front, the chart from 1 to 100 behind. */

const BINGKAI: Bingkai = { w: 14.6, h: 8.6, at: [0, 1.55, 0.9], iso: [0, 5.4, 13] };
const DENGAN_PAPAN: Bingkai = { w: 14.6, h: 11.1, at: [0, 3.35, 0.4], iso: [0, 4.4, 13] };
const [UH, RH, DZ, SK] = [1.46, 0.34, 2.8, 0.8];

const Isi: React.FC = () => {
  const s = bilanganStore.use((v) => v);
  const p = polaBilangan(s);
  const isi = sukuBilangan(s);
  const d = lompatan(isi);
  const beda = janggal(isi, p.langkah);
  const pitch = Math.min(2.05, 14 / s.n);
  const x = (i: number) => (i - (s.n - 1) / 2) * pitch;
  const pusat = (i: number): V3 => [x(i), RH + UH / 2, 0];
  const lepas = useMemo(() => ubinLepas(p, s.n), [p, s.n]);
  const kosong = Object.keys(s.isi).map(Number).sort((a, b) => a - b);
  // where every loose tile stands: in the first gap with its number, or in front
  const di = (v: number) => kosong.find((i) => s.isi[i] === v);
  const tempat: Tempat[] = kosong.map((i) => ({ id: String(i), p: [x(i), RH + UH / 2, 0.32] }));
  const b = useBawa(tempat, [0, 1, 0.4], (id) => pakaiBilangan(+id), (id, ke) => taruhUbin(+id, ke === null ? null : +ke), 92, undefined, 0.4);
  const n = isi.indexOf(null) < 0 ? isi.length : isi.indexOf(null);
  return (
    <>
      <Hidupkan />
      <TidakDifoto><Seratus tampil={s.papan} at={[0, 0, -3.7]} h={1.75} suku={isi} langkah={p.langkah} anak={kosong} onKetuk={pakaiBilangan} /></TidakDifoto>
      <Rel w={14.4} h={RH} at={[0, 0, 0]} />
      {isi.map((v, i) => {
        const anak = i in s.isi;
        if (anak && v !== null && lepas.includes(v) && di(v) === i) return null;
        return (
          <group key={i} position={[x(i), RH - 0.04, 0]} {...ketukan(() => ketukUbin(i))}>
            <Ubin teks={v === null ? '?' : String(v)} rupa={!anak ? 'kayu' : v === null ? 'kosong' : 'biru'} pilih={s.pilih === i || b.dekat === String(i)} />
          </group>
        );
      })}
      {lepas.map((v, k) => {
        const i = di(v);
        return (
          <TidakDifoto key={`${p.mulai}${p.langkah}${v}`} aktif={i === undefined}><Benda id={String(v)} b={b} ke={i === undefined ? [(k - (lepas.length - 1) / 2) * 1.5, 0.3 + (UH * SK) / 2, DZ] : pusat(i)} s={i === undefined ? SK : 1} tinggi={0} kotak={[i === undefined ? 1.45 : 1.5, 1.62, 0.5]}>
            <group position={[0, -UH / 2, 0]}><Ubin teks={String(v)} rupa="biru" pilih={i !== undefined && s.pilih === i} /></group>
          </Benda></TidakDifoto>
        );
      })}
      {d.map((v, i) => <Busur key={`${i}-${s.n}`} x0={x(i) + 0.14} x1={x(i + 1) - 0.14} y={RH + UH + 0.12} z={0} h={0.95} d={v} jenis={jenisBusur(v, p.langkah)} tampil={s.lensa || i === beda || i === beda - 1} />)}
      <Bola no={s.main} titik={Array.from({ length: n }, (_, i): V3 => [x(i), RH + UH, 0.42])} h={1.55} tiba={(i) => sfx.lompat(i, p.langkah > 0)} />
      <Kilau at={[x(s.n - 1), RH + UH, 0.5]} no={s.no} r={1.7} s={0.16} />
      <TidakDifoto>
        <Rel w={9.4} h={0.3} d={0.8} at={[0, 0, DZ]} />
        <Papan z={5.3} w={12.4} {...kalimatBilangan(s)} />
      </TidakDifoto>
      <Kertas x={0} z={2.0} w={13.6} d={4.4} />
    </>
  );
};
export const BilanganScene: React.FC = () => {
  const papan = bilanganStore.use((v) => v.papan);
  return <Ruang bingkai={papan ? DENGAN_PAPAN : BINGKAI}><Isi /></Ruang>;
};
