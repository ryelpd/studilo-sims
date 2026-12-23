import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, Pita, Tanda } from '../three/kertas';
import { Diam } from '../three/alat';
import { Hidupkan, Kilau } from '../three/efek';
import { Benda, useBawa, type Tempat } from '../three/bawa';
import { Cetak, HURUF, tulis, useJam, useLuncur } from '../three/adegan';
import { Organ } from '../three/indra5';
import { Subjek } from '../three/mini';
import { kotak, part, putar, type Geo, type V3 } from '../three/model';
import { kalimatKartu, kartuStore, tempelkan } from '../../store/labStore';
import { INDRA, SEMUA_INDRA, SUBJEK, cocok, stiker, type IndraId, type Stiker } from '../../math/indra';

/* Module 4: a large card on the table. The thing stands on it, and paper stickers go behind the sense that noticed them. */

const BINGKAI: Bingkai = { w: 14.3, h: 9.6, at: [0, 0.3, 0.6], iso: [0, 13.2, 6.0] };
const PENTAS: Bingkai = { w: 11.2, h: 8.8, at: [-2.05, 0.3, 0.6], iso: [0, 13.2, 6.0] };
const [KX, KZ, KW, KD] = [-2.05, -0.95, 9.9, 8.0];
const BARIS = 1.28;
const zBaris = (i: number) => KZ - KD / 2 + 1.42 + (i + 0.5) * BARIS;
const X_IKON = KX - KW / 2 + 3.85;
const X_SLOT = X_IKON + 1.78;
const SW = 2.55;
const [BX, BW] = [5.05, 3.0];
const slot = (st: Stiker, tempel: string[], semua: Stiker[]): V3 => {
  const n = semua.filter((x) => x.indra === st.indra && tempel.includes(x.id)).findIndex((x) => x.id === st.id);
  return [X_SLOT + 0.03 + Math.max(0, n) * (SW + 0.12), 0.13, zBaris(SEMUA_INDRA.indexOf(st.indra)) + 0.24];
};
const alasBulat = (): Geo => [part(putar([[0, 0], [1.42, 0], [1.46, 0.03], [1.42, 0.08], [0, 0.09]], 72), (v) => (v.y > 0.02 && v.y < 0.065 ? '#e0b04c' : '#eef3fa'))];
const kertasStiker = (): Geo => [part(kotak(SW, 0.09, 0.64, 0.04), '#ffffff')];

const StikerK: React.FC<{ st: Stiker }> = ({ st }) => (
  <group>
    <Diam n="k4-stiker" b={kertasStiker} />
    <Cetak w={SW - 0.08} h={0.58} p={220} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]} deps={[st.id]} gambar={(g, W, H) => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, W, H);
      g.fillStyle = INDRA[st.indra].warna;
      g.fillRect(0, 0, H * 0.24, H);
      tulis(g, st.kata, H * 0.24 + (W - H * 0.24) / 2, H * 0.55, H * 0.62, W - H * 0.62, '#26251f');
    }} />
  </group>
);
const Kartu: React.FC = () => {
  const { subjek, tempel } = kartuStore.use((s) => s);
  const pakai = SEMUA_INDRA.map((i) => cocok(SUBJEK[subjek].amat[i]));
  const isi = stiker(subjek).filter((x) => tempel.includes(x.id)).map((x) => x.indra);
  return (
    <group position={[KX, 0, KZ]}>
      <mesh position={[0, 0.03, 0]} castShadow receiveShadow><boxGeometry args={[KW, 0.06, KD]} /><meshStandardMaterial color="#f1efe9" roughness={0.95} /></mesh>
      <Cetak w={KW} h={KD} p={200} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.064, 0]} deps={[subjek, isi.join()]} gambar={(g, W, H, P) => {
        g.fillStyle = '#ffffff';
        g.fillRect(0, 0, W, H);
        g.strokeStyle = '#26477d';
        g.lineWidth = 0.055 * P;
        g.beginPath();
        g.roundRect(0.18 * P, 0.18 * P, W - 0.36 * P, H - 0.36 * P, 0.24 * P);
        g.stroke();
        tulis(g, 'Kartu Pengamatan Pancaindraku', W / 2, 0.82 * P, 0.72 * P, W - 1.4 * P, '#222120');
        g.fillStyle = '#e6eef8';
        g.beginPath();
        g.roundRect(0.46 * P, 1.42 * P, 2.86 * P, 6.08 * P, 0.2 * P);
        g.fill();
        tulis(g, SUBJEK[subjek].nama, 1.89 * P, 6.85 * P, 0.52 * P, 2.6 * P, '#26477d');
        SEMUA_INDRA.forEach((i, n) => {
          const y = (1.42 + n * BARIS) * P;
          g.globalAlpha = pakai[n] ? 0.13 : 0.05;
          g.fillStyle = INDRA[i].warna;
          g.beginPath();
          g.roundRect(3.45 * P, y + 0.05 * P, W - 3.92 * P, (BARIS - 0.1) * P, 0.16 * P);
          g.fill();
          g.globalAlpha = 1;
          tulis(g, INDRA[i].tanya, 4.38 * P, y + 0.27 * P, 0.33 * P, 4 * P, pakai[n] ? '#31302d' : '#8b8880', 'left', HURUF.biasa);
          if (!pakai[n]) return tulis(g, 'tidak dipakai di sini', 4.38 * P, y + 0.8 * P, 0.36 * P, 4 * P, '#a5a299', 'left');
          if (isi.includes(i)) return;
          g.setLineDash([0.1 * P, 0.09 * P]);
          g.lineWidth = 0.03 * P;
          g.strokeStyle = INDRA[i].warna;
          g.beginPath();
          g.roundRect(4.42 * P, y + 0.56 * P, SW * P, 0.62 * P, 0.07 * P);
          g.stroke();
          g.setLineDash([]);
        });
      }} />
      <Pita x={-KW / 2 + 0.1} z={-KD / 2 + 0.1} y={0.08} putar={0.72} /><Pita x={KW / 2 - 0.1} z={-KD / 2 + 0.1} y={0.08} putar={-0.72} />
    </group>
  );
};
const Isi: React.FC = () => {
  const s = kartuStore.use((v) => v);
  const jam = useJam();
  const st = useMemo(() => stiker(s.subjek), [s.subjek]);
  const baki = (i: number): V3 => [BX, 0.2, KZ - KD / 2 + 1.85 + i * 0.95];
  const tempat = useMemo<Tempat[]>(() => [...SEMUA_INDRA.map((i, n) => ({ id: i, p: [X_SLOT + 0.9, -0.4, zBaris(n)] as V3 })), ...[0, 2, 4].map((i) => ({ id: 'baki', p: [baki(i)[0], -0.4, baki(i)[2]] as V3 }))], []);
  const b = useBawa(tempat, [0, 0.4, 0], (id) => tempelkan(id), (id, ke, p) => tempelkan(id, ke ? ke !== 'baki' : p.x < KX + KW / 2), 74, 0.4);
  // tall things stand lower on the card, so that the title stays free
  const tinggi = ['hujan', 'taman', 'gitar', 'lonceng', 'melati'].includes(s.subjek);
  const g = useRef<THREE.Group>(null);
  const muncul = useLuncur(1, 5);
  useFrame(() => { g.current!.rotation.y = 0.32 * Math.sin(jam.current * 0.6); g.current!.rotation.x = -0.22; g.current!.scale.setScalar((tinggi ? 1.02 : 1.2) * muncul.current); });
  const akhir = st.find((x) => x.id === s.akhir);
  const pa = akhir ? slot(akhir, s.tempel, st) : [0, 0, 0] as V3;
  return (
    <>
      <Hidupkan />
      <Kartu />
      <Diam n="k4-alas" b={alasBulat} position={[KX - KW / 2 + 1.89, 0.07, KZ + (tinggi ? 0.35 : -0.35)]} scale={0.95} />
      <group ref={g} position={[KX - KW / 2 + 1.89, 0.15, KZ + (tinggi ? 0.55 : -0.15)]}><Subjek key={s.subjek} id={s.subjek} /></group>
      {SEMUA_INDRA.map((i, n) => <group key={i} position={[X_IKON, 0.42, zBaris(n) + 0.12]} rotation={[-0.95, 0, 0]} scale={cocok(SUBJEK[s.subjek].amat[i]) ? 0.36 : 0.27}><Organ id={i as IndraId} /></group>)}
      {!s.presentasi && <Kertas x={BX} z={KZ} w={BW} d={KD} judul="Stiker" />}
      {st.map((x, i) => {
        const ada = s.tempel.includes(x.id);
        if (!ada && s.presentasi) return null;
        return <Benda key={x.id} id={x.id} b={b} ke={ada ? slot(x, s.tempel, st) : baki(i)} dari={baki(i)} s={ada ? 1 : 1.06} kotak={[SW + 0.1, 0.16, 0.94]} tinggi={0}><StikerK st={x} /></Benda>;
      })}
      {!st.length && <Tanda at={[BX, 1, KZ]}>Pilih benda</Tanda>}
      <Kilau at={[pa[0], 0.5, pa[2]]} no={akhir ? s.no : 0} r={1.2} s={0.13} />
      <group position={[s.presentasi ? -2.9 : 0, 0, 0]}><Papan key={String(s.presentasi)} z={5.1} w={s.presentasi ? 8.4 : 12.4} {...kalimatKartu(s)} /></group>
    </>
  );
};
export const KartuScene: React.FC = () => {
  const pentas = kartuStore.use((s) => s.presentasi);
  return <Ruang bingkai={pentas ? PENTAS : BINGKAI}><Isi /></Ruang>;
};
