import React, { useEffect, useRef } from 'react';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, Tanda } from '../three/kertas';
import { Teks } from '../three/dasar';
import { Barang, NAMPAN_Y, Nampan, PIRING_R, Satuan, TANGGA_DX, TANGGA_H, Tangga } from '../three/barang';
import { Neraca, Timbang, dasarPiring, type Sisi } from '../three/neraca';
import { Benda, useBawa, type Bawa } from '../three/bawa';
import type { V3 } from '../three/model';
import { BARANG, SATUAN, SET, URUT, banding, jumlah, persediaan, type BarangId, type SatuanId } from '../../math/berat';
import { diPiring, kalimatTimbang, kalimatUkuran, kalimatUrut, ketukSatuan, ketukTimbang, ketukUrut, pindahSatuan, pindahTimbang, pindahUrut, tenangTimbang, tenangUkur, tenangUrut, useTimbang, useUkur, useUrut } from '../../store/labStore';

/* Modul 1 and 2: the balance, with toys and fruit or with wooden cubes, marbles and coins. */

const NZ = -1.7;
export const DEPAN = 2.75;
const bingkai: Bingkai = { w: 15.6, h: 9.9, at: [0, 2.3, 0], iso: [0, 0.5, 1], samping: { w: 12.4, at: [0, 2.6, 0] } };
const bingkaiUrut: Bingkai = { ...bingkai, w: 16 };

/** Things on one pan stand side by side around its middle. */
function diAtas(s: Sisi, isi: BarangId[]): V3[] {
  const [x, y, z] = dasarPiring(s, NZ);
  if (isi.length < 2) return [[x, y, z]];
  const [a, b] = isi.map((k) => BARANG[k].r);
  return [[x - b, y, z], [x + a, y, z]];
}
const Isian: React.FC<{ id: BarangId; ke: V3; sisi: Sisi | null; n: React.RefObject<Timbang>; b: Bawa; i: number }> = ({ id, ke, sisi, n, b, i }) => {
  const di = useRef<Sisi | null>(null);
  return (
    <Benda
      id={id}
      ke={ke}
      b={b}
      jari={Math.max(0.72, BARANG[id].r)}
      tinggi={0.7}
      ikut={() => (sisi ? n.current.geser[sisi] : null)}
      onPergi={() => {
        if (di.current) n.current.ambil(di.current, id);
        di.current = null;
      }}
      onTiba={() => {
        di.current = sisi;
        if (sisi) n.current.taruh(sisi, id, BARANG[id].w, i);
      }}
    >
      <Barang id={id} />
    </Benda>
  );
};
const useNeraca = () => useRef<Timbang>(null as unknown as Timbang);
const baru = (n: React.RefObject<Timbang>) => {
  n.current ??= new Timbang();
  return n;
};
const PIRING = (['kiri', 'kanan'] as Sisi[]).map((s) => ({ id: s, p: dasarPiring(s, NZ) }));

const IsiTimbang: React.FC = () => {
  const s = useTimbang((v) => v);
  const n = baru(useNeraca());
  const isi = SET[s.set].isi;
  const b = useBawa(PIRING, [0, 1.4, 0.8], (id) => ketukTimbang(id as BarangId), (id, ke) => pindahTimbang(id as BarangId, ke), 150);
  const letak = (id: BarangId, i: number): { ke: V3; sisi: Sisi | null } => {
    for (const p of ['kiri', 'kanan'] as Sisi[]) if (s[p].includes(id)) return { ke: diAtas(p, s[p])[s[p].indexOf(id)], sisi: p };
    return { ke: [(i - 2.5) * 2.08, NAMPAN_Y, DEPAN], sisi: null };
  };
  return (
    <>
      <Kertas z={-0.5} w={15.6} d={10.4} />
      <Papan z={5.85} w={12.4} judul={kalimatTimbang(s).judul} />
      <Neraca n={n} z={NZ} seimbang={s.tenang && banding(s.kiri, s.kanan) === 'sama'} tunggu={!s.tenang} onDiam={() => { if (n.current.beban.kiri.size === s.kiri.length && n.current.beban.kanan.size === s.kanan.length) tenangTimbang(); }} />
      <group position={[0, 0, DEPAN]}><Nampan w={12.8} d={2.2} /></group>
      {isi.map((id, i) => <Isian key={id} id={id} i={i} {...letak(id, i)} n={n} b={b} />)}
    </>
  );
};
export const TimbangScene: React.FC = () => <Ruang bingkai={bingkai}><IsiTimbang key={useTimbang((s) => s.set)} /></Ruang>;

/* --- three things on the steps ----------------------------------------------- */
export const [TANGGA_X, HOME_X] = [3.35, -3.75];
export const anakTangga = (i: number): V3 => [TANGGA_X + (i - 1) * TANGGA_DX, TANGGA_H[i] + 0.03, DEPAN];
export const Undakan: React.FC<{ awal: string; akhir: string; benar: boolean }> = ({ awal, akhir, benar }) => (
  <>
    <group position={[TANGGA_X, 0, DEPAN]}><Tangga /></group>
    {[awal, '', akhir].map((t, i) => t && <group key={t} position={[TANGGA_X + (i - 1) * TANGGA_DX, TANGGA_H[i] / 2 + 0.04, DEPAN + 1.06]} rotation={[Math.PI / 2, 0, 0]}><Teks at={[0, 0]} s={0.4} maxW={1.95} warna={benar ? '#0f5c30' : '#3a2412'}>{t}</Teks></group>)}
  </>
);
const IsiUrut: React.FC = () => {
  const s = useUrut((v) => v);
  const n = baru(useNeraca());
  const isi = URUT[s.set].isi;
  const k = kalimatUrut(s);
  const b = useBawa([...PIRING, ...[0, 1, 2].map((i) => ({ id: `t${i}`, p: anakTangga(i) }))], [0, 1.4, 0.8], ketukUrut, pindahUrut, 110);
  const [ki, ka] = [diPiring(s.letak, 'kiri'), diPiring(s.letak, 'kanan')];
  return (
    <>
      <Kertas z={-0.5} w={15.6} d={10.4} />
      <Papan z={5.85} w={12.4} judul={k.judul} />
      <Neraca n={n} z={NZ} seimbang={s.tenang && ki.length > 0 && ka.length > 0 && BARANG[ki[0]].w === BARANG[ka[0]].w} tunggu={!s.tenang} onDiam={() => { if (n.current.beban.kiri.size === ki.length && n.current.beban.kanan.size === ka.length) tenangUrut(); }} />
      <group position={[HOME_X, 0, DEPAN]}><Nampan w={6.3} d={2.2} /></group>
      <Undakan awal="teringan" akhir="terberat" benar={k.benar === true} />
      {isi.map((id, i) => {
        const di = s.letak[id];
        const sisi = di === 'kiri' || di === 'kanan' ? di : null;
        return <Isian key={id} id={id} i={i} sisi={sisi} ke={sisi ? dasarPiring(sisi, NZ) : di ? anakTangga(+di[1]) : [HOME_X + (i - 1) * 2, NAMPAN_Y, DEPAN]} n={n} b={b} />;
      })}
    </>
  );
};
export const UrutScene: React.FC = () => <Ruang bingkai={bingkaiUrut}><IsiUrut key={useUrut((s) => s.set)} /></Ruang>;

/* --- measuring --------------------------------------------------------------------- */
const cincinTitik = (n: number, r: number, a0 = 0): Array<[number, number]> => Array.from({ length: n }, (_, i) => [Math.cos(a0 + (i / n) * Math.PI * 2) * r, Math.sin(a0 + (i / n) * Math.PI * 2) * r]);
const LETAK: Record<SatuanId, V3[]> = {
  kubus: [...[-0.62, 0, 0.62].flatMap((x) => [0.31, -0.31].map((z): V3 => [x, 0, z])), [-0.31, 0.57, 0], [0.31, 0.57, 0]],
  kelereng: [[0, 0, 0], ...cincinTitik(6, 0.54, 0.2).map(([x, z]): V3 => [x, 0, z]), ...cincinTitik(12, 1.06).map(([x, z]): V3 => [x, 0, z])],
  koin: [[0, 0, 0], [-0.9, 0, 0], [0.9, 0, 0], [0, 0, 0.86], [0, 0, -0.86]],
};
const SatuanBenda: React.FC<{ i: number; id: SatuanId; ke: V3; naik: boolean; n: React.RefObject<Timbang>; b: Bawa }> = ({ i, id, ke, naik, n, b }) => {
  useEffect(() => () => n.current.ambil('kanan', String(i)), []); // eslint-disable-line
  return (
  <Benda id={String(i)} ke={ke} b={b} jari={0.47} tinggi={0.24} ikut={() => (naik ? n.current.geser.kanan : null)} onPergi={() => n.current.ambil('kanan', String(i))} onTiba={() => naik && n.current.taruh('kanan', String(i), SATUAN[id].w, i)}>
    <Satuan id={id} i={i} />
  </Benda>
  );
};
/** The thing that is measured: it drops onto the left pan when it has been chosen. */
const Diukur: React.FC<{ id: BarangId; dari?: V3; n: React.RefObject<Timbang>; b: Bawa }> = ({ id, dari, n, b }) => {
  useEffect(() => () => n.current.ambil('kiri', id), []); // eslint-disable-line
  return (
    <Benda id="benda" kaku ke={dasarPiring('kiri', NZ)} dari={dari} b={b} ikut={() => n.current.geser.kiri} onTiba={() => n.current.taruh('kiri', id, BARANG[id].w)}>
      <Barang id={id} />
    </Benda>
  );
};
const IsiUkur: React.FC = () => {
  const s = useUkur((v) => v);
  const n = baru(useNeraca());
  const k = kalimatUkuran(s);
  const ada = persediaan(s.benda, s.satuan);
  const kol = Math.min(7, ada);
  const bar = Math.ceil(ada / 7);
  const b = useBawa([PIRING[1]], [0, 1.4, 0.8], (id) => ketukSatuan(+id), (id, ke) => pindahSatuan(+id, ke), 170);
  const jatuh = useRef(false);
  const dari: V3 | undefined = jatuh.current ? [PIRING[0].p[0], 5.6, 2.6] : undefined;
  useEffect(() => void (jatuh.current = true), []);
  const [px, py, pz] = PIRING[1].p;
  return (
    <>
      <Kertas z={-0.5} w={15.6} d={10.4} />
      <Papan z={5.85} w={12.4} judul={k.judul} />
      <Neraca n={n} z={NZ} seimbang={k.pas} tunggu={!s.tenang} onDiam={() => { if (n.current.berat('kiri') === jumlah([s.benda]) && n.current.beban.kanan.size === s.di.length) tenangUkur(); }} />
      <Diukur key={s.benda} id={s.benda} dari={dari} n={n} b={b} />
      <group position={[0, 0, DEPAN]}><Nampan w={kol * 0.98 + 0.5} d={bar * 0.98 + 0.44} /></group>
      {Array.from({ length: ada }, (_, i) => {
        const j = s.di.indexOf(i);
        const p = LETAK[s.satuan][Math.max(0, j)];
        return <SatuanBenda key={`${s.satuan}-${i}`} i={i} id={s.satuan} naik={j >= 0} ke={j >= 0 ? [px + p[0], py + p[1], pz + p[2]] : [((i % 7) - (kol - 1) / 2) * 0.98, NAMPAN_Y, DEPAN + (Math.floor(i / 7) - (bar - 1) / 2) * 0.98]} n={n} b={b} />;
      })}
      {s.di.length > 0 && <Angka isi={String(s.di.length)} kuat={k.pas} />}
    </>
  );
};
/** Number of units, floating beside the right pan. */
const Angka: React.FC<{ isi: string; kuat: boolean }> = ({ isi, kuat }) => <Tanda at={[PIRING[1].p[0], 0.55, NZ + PIRING_R]} kuat warna={kuat ? '#1d7a43' : undefined}>{isi}</Tanda>;
export const UkurScene: React.FC = () => <Ruang bingkai={bingkai}><IsiUkur /></Ruang>;
