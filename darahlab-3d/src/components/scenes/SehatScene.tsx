import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Tanda, ketukan } from '../three/kertas';
import { Hidupkan, Kilau } from '../three/efek';
import { Diam } from '../three/alat';
import { Cetak, HURUF, Sentuh, tulis, useJam } from '../three/adegan';
import { KACA, batang, cincin, kotak, part, silinder, type Geo } from '../three/model';
import { kakiStasiun } from '../three/alatlab';
import { Jantung } from '../three/jantungHidup';
import { Pipa } from '../three/pembuluhHidup';
import { Kios } from '../three/kebiasaan';
import { gantiKebiasaan, kalimatSehat, sehatStore } from '../../store/labStore';
import { KEBIASAAN, SEMUA_KEBIASAAN, kesehatan, plakDi, sebutan } from '../../math/darah';
import { Kalimat, useDetak } from './bersama';

/* Module 4: every habit on the table changes the artery and the heart behind it at once. */

export const HATI_AT: [number, number, number] = [-4.75, 4.05, -1.9];
export const ARTERI_AT: [number, number, number] = [0.6, 4.05, -1.7];
const T = 3.5;
const tabungUkur = (): Geo => [part(silinder(0.52, 0.58, 0.24, 44), '#a8743f', { p: [0, 0.12, 0] }), part(cincin(0.3, 0.04, 40), '#26477d', { p: [0, 0.26, 0], r: [Math.PI / 2, 0, 0] }), part(cincin(0.3, 0.04, 40), '#26477d', { p: [0, 0.26 + T, 0], r: [Math.PI / 2, 0, 0] }), ...[0.25, 0.5, 0.75].map((k) => part(kotak(0.2, 0.03, 0.03, 0.01), '#26477d', { p: [0.38, 0.26 + T * k, 0] }))];
const Alat: React.FC<{ n: number; halus: React.RefObject<number> }> = ({ n, halus }) => {
  const isi = useRef<THREE.Mesh>(null);
  const g = useMemo(() => new THREE.CylinderGeometry(0.25, 0.25, 1, 40).translate(0, 0.5, 0), []);
  const m = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#ef4444', roughness: 0.25, clearcoat: 0.6 }), []);
  const kaca = useMemo(() => new THREE.CylinderGeometry(0.3, 0.3, T, 40).translate(0, T / 2, 0), []);
  useFrame(() => isi.current!.scale.setY((T * halus.current!) / 100));
  return (
    <group position={[5.45, 0.68, -1.75]}>
      <Diam n="sh-umpak" b={() => [part(kotak(1.5, 0.66, 1.3, 0.06), '#c4925a', { p: [0, -0.32, 0] })]} />
      <Diam n="sh-ukur" b={tabungUkur} />
      <mesh ref={isi} geometry={g} material={m} position={[0, 0.27, 0]} castShadow />
      <mesh geometry={kaca} material={KACA} position={[0, 0.26, 0]} raycast={() => null} />
      <Tanda at={[0, T + 0.72, 0]} kuat>{`Kesehatan ${n}%`}</Tanda>
    </group>
  );
};
const [PW, PH] = [6.1, 4.0];
const papan = (): Geo => [part(kotak(PW + 0.2, PH + 0.2, 0.16, 0.08), '#26477d'), part(kotak(PW, PH, 0.18, 0.04), '#ffffff', { p: [0, 0, 0.01] }), ...[-1, 1].flatMap((k) => batang([k * 2.4, -PH / 2, -0.12], [k * 2.4, -4.0, -0.12], 0.09, '#8a5a2c'))];
const X = (i: number) => -5.94 + i * 1.98;
const [PUCAT, PUTIH] = [new THREE.Color('#b9a49c'), new THREE.Color('#ffffff')];
const Isi: React.FC = () => {
  const s = sehatStore.use((q) => q);
  const jam = useJam();
  const n = kesehatan(s.aktif);
  // a tired heart has to beat faster
  const detak = useDetak(() => 68 + (100 - kesehatan(sehatStore.get().aktif)) * 0.3);
  const halus = useRef(n);
  const w = useMemo(() => new THREE.Color(), []);
  useFrame((_, dt) => void (halus.current += (n - halus.current) * (1 - Math.exp(-Math.min(dt, 0.05) * 2.6))));
  return (
    <>
      <Hidupkan />
      <group position={[HATI_AT[0], 0.03, HATI_AT[2] - 0.35]}><Diam n="sh-kaki" b={() => kakiStasiun(3.6, 4.0)} /></group>
      <group position={HATI_AT} scale={0.56}><Jantung detak={detak} sel={66} warna={() => w.copy(PUCAT).lerp(PUTIH, Math.min(1, halus.current / 80))} /></group>
      <group position={ARTERI_AT}>
        <Diam n="sh-papan" b={papan} />
        <Cetak w={PW - 0.1} h={PH - 0.1} position={[0, 0, 0.105]} deps={[n]} gambar={(g, W, H, P) => {
          g.fillStyle = '#ffffff';
          g.fillRect(0, 0, W, H);
          tulis(g, sebutan(n), W / 2, 0.45 * P, 0.44 * P, W - 0.6 * P, '#26477d');
          tulis(g, plakDi(n) > 0.02 ? 'Plak lemak (kuning) menyempitkan aliran' : 'Tidak ada plak, darah mengalir lancar', W / 2, H - 0.34 * P, 0.27 * P, W - 0.5 * P, '#5b5852', 'center', HURUF.biasa);
        }} />
        <group position={[0, -0.06, 1.05]} rotation={[0.05, 0.18, 0]} scale={1.24}><Pipa p="arteri" detak={detak} sumbat={() => plakDi(halus.current)} /></group>
        <Kilau at={[0, 0, 1.6]} no={s.no} r={2.6} s={0.2} />
      </group>
      <Alat n={n} halus={halus} />
      {SEMUA_KEBIASAAN.map((k, i) => {
        const on = s.aktif.includes(k);
        const { sehat, pendek } = KEBIASAAN[k];
        return (
          <group key={k} position={[X(i), 0.2, 1.95]} scale={0.54}>
            <Kios id={k} aktif={on} jam={jam} />
            <Sentuh w={3.4} h={2.9} d={2.4} position={[0, 1.2, 0.05]} {...ketukan(() => gantiKebiasaan(k))} />
            <Tanda at={[0, 0.02, 1.4]} warna={on ? (sehat ? '#2f7d4f' : '#a34a12') : '#475569'} onKetuk={() => gantiKebiasaan(k)}>{`${on ? '✓ ' : ''}${pendek}`}</Tanda>
          </group>
        );
      })}
      <Kalimat judul={kalimatSehat(s)} />
    </>
  );
};
const LAYAR: Bingkai = { w: 14.2, h: 9.2, at: [0, 3.0, 0.6], iso: [0, 3.9, 13] };
export const SehatScene: React.FC = () => <Ruang bingkai={LAYAR}><Isi /></Ruang>;
