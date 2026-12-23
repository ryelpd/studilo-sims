import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Tanda, ketukan } from '../three/kertas';
import { Hidupkan } from '../three/efek';
import { Diam } from '../three/alat';
import { Sentuh } from '../three/adegan';
import { batang, bola, kotak, part, silinder, type Geo } from '../three/model';
import { kakiStasiun } from '../three/alatlab';
import { desak } from '../three/jantung';
import { Jantung, type Detak } from '../three/jantungHidup';
import { Kapiler, Pipa } from '../three/pembuluhHidup';
import { BPM_LAMBAT, anatomiStore, kalimatAnatomi, pilihBagian, pilihPembuluh, setFase } from '../../store/labStore';
import { useUi } from '../../store/uiStore';
import { BAGIAN, PEMBULUH, SEMUA_BAGIAN, SEMUA_PEMBULUH, tekanBilik, tekanSerambi, type BagianId, type PembuluhId } from '../../math/darah';
import { Kalimat, useDetak } from './bersama';

/* Module 1: the opened heart beats on its stand; next to it hang the three kinds of blood vessels, cut open. */

const S = 0.8;
export const HATI: [number, number, number] = [-2.75, 2.62, -0.45];
/** Label [x, y] and the place it points to, in the space of the heart. */
const LABEL: Record<BagianId, [number, number, number, number]> = {
  venaKava: [-3.55, 3.55, -1.75, 3.2], serambiKanan: [-3.75, 1.5, -1.75, 1.2], katup: [-3.6, 0.35, -1.3, 0.28], bilikKanan: [-3.6, -1.35, -0.75, -0.85],
  aorta: [2.3, 4.05, 0.9, 3.35], arteriParu: [4.0, 3.35, 2.2, 2.66], venaParu: [4.3, 0.72, 2.85, 1.1], serambiKiri: [4.35, 2.45, 1.6, 1.5], bilikKiri: [3.6, -1.2, 1.1, -1.1],
};
const garis = (): Geo => [part(silinder(0.018, 0.018, 1, 8), '#26477d', { p: [0, 0.5, 0] })];
const titik = (): Geo => [part(bola(14, 10), '#26477d')];
const [V, W, D, Y] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
const Label: React.FC<{ b: BagianId; detak: Detak; kuat: boolean }> = ({ b, detak, kuat }) => {
  const [x, y, px, py] = LABEL[b];
  const [g, t] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  useFrame(() => {
    // the point stays on its part while the heart beats
    const u = detak.current - Math.floor(detak.current);
    V.set(px, py, -0.2);
    D.set(0, 0, 0);
    D.addScaledVector(desak(px, py, -0.2, true, W), tekanSerambi(u)).addScaledVector(desak(px, py, -0.2, false, W), tekanBilik(u));
    V.add(D).setZ(0.62);
    t.current!.position.copy(V);
    W.set(x, y, 0.62).sub(V);
    g.current!.position.copy(V);
    g.current!.scale.set(1, W.length(), 1);
    g.current!.quaternion.setFromUnitVectors(Y, W.normalize());
  });
  return (
    <>
      <group ref={g}><Diam n="lb-garis" b={garis} bayang={false} /></group>
      <group ref={t}><Diam n="lb-titik" b={titik} scale={kuat ? 0.1 : 0.065} bayang={false} /></group>
      <Tanda at={[x, y, 0.62]} kuat={kuat} onKetuk={() => pilihBagian(b)}>{b === 'katup' ? 'Katup' : BAGIAN[b].nama}</Tanda>
    </>
  );
};
/** The rack with the three vessels. */
const RAK: [number, number, number] = [4.2, 0, -0.7];
const TINGGI: Record<PembuluhId, number> = { arteri: 5.25, vena: 3.45, kapiler: 1.5 };
const SP = 0.84;
const [RW, RH] = [4.5, 6.35];
const rak = (): Geo => [
  part(kotak(RW + 0.2, RH + 0.2, 0.16, 0.08), '#26477d', { p: [0, RH / 2 + 0.2, 0] }), part(kotak(RW, RH, 0.18, 0.04), '#ffffff', { p: [0, RH / 2 + 0.2, 0.01] }),
  ...[4.3, 2.55].map((y) => part(kotak(RW - 0.3, 0.02, 0.02, 0.008), '#d5dbe4', { p: [0, y, 0.11] })),
  ...[-1, 1].flatMap((k) => [part(kotak(0.34, 0.16, 1.7, 0.06), '#a8743f', { p: [k * 1.7, 0.08, 0.1] }), ...batang([k * 1.7, 0.1, -0.12], [k * 1.7, 2.4, -0.12], 0.08, '#8a5a2c')]),
];
const Rak: React.FC<{ detak: Detak; pilih: PembuluhId | null; label: boolean }> = ({ detak, pilih, label }) => (
  <group position={RAK}>
    <Diam n="rk-rak" b={rak} />
    {SEMUA_PEMBULUH.map((p) => {
      const y = TINGGI[p];
      const kuat = pilih === p;
      return (
        <group key={p} position={[0.02, y, 0.95]}>
          <group scale={SP} rotation={[0.06, 0.22, 0]}>{p === 'kapiler' ? <Kapiler detak={detak} /> : <Pipa p={p} detak={detak} />}</group>
          <Sentuh w={4.0} h={1.6} d={0.2} position={[0, 0, 0.75]} {...ketukan(() => pilihPembuluh(p))} />
          {(label && !pilih || kuat) && <Tanda at={[-1.35, p === 'kapiler' ? 1.02 : 0.88, 0.1]} kuat={kuat} onKetuk={() => pilihPembuluh(p)}>{PEMBULUH[p].nama}</Tanda>}
          {kuat && p !== 'kapiler' && <Tanda at={[0.75, 0.88, 0.1]} kecil warna={p === 'arteri' ? '#c2302b' : '#1d5fc4'}>{p === 'arteri' ? 'dari jantung →' : '← menuju jantung'}</Tanda>}
          {kuat && p === 'arteri' && <Tanda at={[0.5, -0.82, 0.3]} kecil>Dinding tebal dan elastis</Tanda>}
          {kuat && p === 'vena' && <Tanda at={[0.35, -0.72, 0.3]} kecil>Katup mencegah darah berbalik</Tanda>}
          {kuat && p === 'kapiler' && <><Tanda at={[0.12, 1.02, 0.1]} kecil warna="#c2302b">● O₂</Tanda><Tanda at={[0.78, 1.02, 0.1]} kecil warna="#1d5fc4">● CO₂</Tanda><Tanda at={[1.62, 1.02, 0.1]} kecil warna="#8a6200">● Zat makanan</Tanda><Tanda at={[-1.3, -1.0, 0.3]} kecil>Sel tubuh</Tanda></>}
        </group>
      );
    })}
  </group>
);
const Isi: React.FC = () => {
  const s = anatomiStore.use((q) => q);
  const label = useUi((q) => q.label);
  const detak = useDetak(() => BPM_LAMBAT);
  useFrame(() => { const u = detak.current - Math.floor(detak.current); setFase(tekanBilik(u) > 0.25 ? 1 : tekanSerambi(u) > 0.2 ? 0 : 2); });
  return (
    <>
      <Hidupkan />
      <Kertas x={-2.6} z={-0.1} w={7.4} d={4.9} pita="sudut" />
      <Kertas x={4.2} z={-0.1} w={4.9} d={4.9} pita="sudut" />
      <group position={[HATI[0], 0.04, HATI[2] - 0.75]}><Diam n="st-kaki" b={() => kakiStasiun(4.4, HATI[1] + 0.6)} /></group>
      <group position={HATI} scale={S}>
        <Jantung detak={detak} sorot={s.bagian} onBagian={pilihBagian} />
        {!s.pembuluh && SEMUA_BAGIAN.filter((b) => (label && !s.bagian) || b === s.bagian).map((b) => <Label key={b} b={b} detak={detak} kuat={b === s.bagian} />)}
      </group>
      <Rak detak={detak} pilih={s.pembuluh} label={label && !s.bagian} />
      {!s.bagian && !s.pembuluh && <><Tanda at={[-4.0, 0.08, 2.65]} kecil warna="#c2302b">● Darah kaya O₂</Tanda><Tanda at={[-1.6, 0.08, 2.65]} kecil warna="#1d5fc4">● Darah kaya CO₂</Tanda></>}
      <Kalimat judul={kalimatAnatomi(s)} dekat={s.pembuluh ? (s.pembuluh === 'kapiler' ? [RAK[0], 0, 2.1] : [RAK[0], TINGGI[s.pembuluh] - 1.98, 1.1]) : s.bagian ? [HATI[0] + 0.1, 0, 2.9] : undefined} s={s.pembuluh ? 0.4 : 0.56} />
    </>
  );
};
const SEMUA: Bingkai = { w: 13.3, h: 9.4, at: [0.05, 2.85, 0.6], iso: [0, 3.75, 13] };
export const AnatomiScene: React.FC = () => {
  const { bagian, pembuluh } = anatomiStore.use((q) => q);
  const b: Bingkai = pembuluh ? { w: 5.2, h: 5.0, at: [RAK[0], TINGGI[pembuluh] - 0.75, 0], iso: [0, 2.4, 13] } : bagian ? { w: 7.6, h: 8.6, at: [HATI[0] + 0.15, 2.95, 0], iso: [0, 3.75, 13] } : SEMUA;
  return <Ruang bingkai={b}><Isi /></Ruang>;
};
