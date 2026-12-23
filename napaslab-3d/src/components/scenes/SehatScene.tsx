import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Tanda, ketukan } from '../three/kertas';
import { Hidupkan, Kilau } from '../three/efek';
import { Diam } from '../three/alat';
import { Cetak, HURUF, Sentuh, tulis, useJam } from '../three/adegan';
import { KACA, batang, cincin, kotak, part, silinder, type Geo } from '../three/model';
import { Butir, DARI_TRAKEA, ParuSaja, Udara } from '../three/patung';
import { JALUR } from '../three/anatomi';
import { Kios } from '../three/kebiasaan';
import { gantiKebiasaan, kalimatSehat, sehatStore } from '../../store/labStore';
import { KEBIASAAN, SEMUA_KEBIASAAN, kesegaran, sebutan } from '../../math/napas';
import { Kalimat, useNapasLaju } from './bersama';

/* Module 4: every habit on the table changes the lungs behind it at once. */

const SP = 0.98;
export const PARU_AT: [number, number, number] = [0, 2.35, -2.1];
const kakiParu = (): Geo => [part(silinder(1.7, 1.8, 0.24, 64), '#a8743f', { p: [0, 0.12, 0] }), part(silinder(1.62, 1.62, 0.05, 64), '#c4925a', { p: [0, 0.25, 0] }), ...batang([0, 0.2, -0.5], [0, 6.7, -0.5], 0.1, '#8a5a2c'), ...[3.7, 5.7].flatMap((y) => batang([-1.6, y, -0.5], [1.6, y, -0.5], 0.06, '#8a5a2c'))];
const [KOTOR, BERSIH] = [new THREE.Color('#a08a80'), new THREE.Color('#fffaf8')];
const JELAGA = new THREE.MeshStandardMaterial({ color: '#3b302c', roughness: 0.9 });
const acak = (i: number) => { const v = Math.sin(i * 63.7 + 4) * 7531.7; return v - Math.floor(v); };
const T = 3.5;
const tabungUkur = (): Geo => [part(silinder(0.52, 0.58, 0.24, 44), '#a8743f', { p: [0, 0.12, 0] }), part(cincin(0.3, 0.04, 40), '#26477d', { p: [0, 0.26, 0], r: [Math.PI / 2, 0, 0] }), part(cincin(0.3, 0.04, 40), '#26477d', { p: [0, 0.26 + T, 0], r: [Math.PI / 2, 0, 0] }), ...[0.25, 0.5, 0.75].map((k) => part(kotak(0.2, 0.03, 0.03, 0.01), '#26477d', { p: [0.38, 0.26 + T * k, 0] }))];
const Alat: React.FC<{ n: number; halus: React.RefObject<number> }> = ({ n, halus }) => {
  const isi = useRef<THREE.Mesh>(null);
  const g = useMemo(() => new THREE.CylinderGeometry(0.25, 0.25, 1, 40).translate(0, 0.5, 0), []);
  const m = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#2f8fef', roughness: 0.25, clearcoat: 0.6 }), []);
  const kaca = useMemo(() => new THREE.CylinderGeometry(0.3, 0.3, T, 40).translate(0, T / 2, 0), []);
  useFrame(() => isi.current!.scale.setY((T * halus.current!) / 100));
  return (
    <group position={[4.35, 0.68, -1.9]}>
      <Diam n="sh-umpak" b={() => [part(kotak(1.5, 0.66, 1.3, 0.06), '#c4925a', { p: [0, -0.32, 0] })]} />
      <Diam n="sh-ukur" b={tabungUkur} />
      <mesh ref={isi} geometry={g} material={m} position={[0, 0.27, 0]} castShadow />
      <mesh geometry={kaca} material={KACA} position={[0, 0.26, 0]} raycast={() => null} />
      <Tanda at={[0, T + 0.72, 0]} kuat>{`Kesegaran ${n}%`}</Tanda>
    </group>
  );
};
const papanNama = (): Geo => [part(kotak(3.1, 2.1, 0.12, 0.05), '#26477d', { p: [0, 2.6, 0] }), part(kotak(2.94, 1.94, 0.14, 0.03), '#ffffff', { p: [0, 2.6, 0] }), ...[-1, 1].flatMap((k) => batang([k * 1.1, 0, -0.1], [k * 1.1, 1.8, -0.05], 0.07, '#8a5a2c'))];
const X = (i: number) => -5.72 + i * 2.29;
const Isi: React.FC = () => {
  const s = sehatStore.use((q) => q);
  const jam = useJam();
  const napas = useNapasLaju(() => 16);
  const n = kesegaran(s.aktif);
  const halus = useRef(n);
  const w = useMemo(() => new THREE.Color(), []);
  useFrame((_, dt) => void (halus.current += (n - halus.current) * (1 - Math.exp(-Math.min(dt, 0.05) * 2.6))));
  const segar = () => (halus.current - 40) / 60;
  // fresh lungs open wider
  const gerak = () => { const { d, p } = napas.current.g; const k = 0.45 + 0.75 * segar(); return { d: d * k, p: p * k }; };
  const noda = useMemo(() => Array.from({ length: 64 }, (_, i) => { const p = JALUR[i % JALUR.length].getPointAt(0.74 + 0.2 * acak(i)); p.x += (acak(i + 1) - 0.5) * 0.45; p.y += (acak(i + 2) - 0.5) * 0.45; p.z = 0.5; return p; }), []);
  return (
    <>
      <Hidupkan />
      <group position={[PARU_AT[0], 0.03, PARU_AT[2]]}><Diam n="sh-kaki" b={kakiParu} /></group>
      <group position={PARU_AT} scale={SP}>
        <group position={[0, -1.1, 0]}>
          <ParuSaja gerak={gerak} warna={() => w.copy(KOTOR).lerp(BERSIH, segar())} />
          <Udara v={() => napas.current.v} masuk={() => napas.current.masuk} gerak={gerak} n={70} dari={DARI_TRAKEA} kotor={() => 1 - segar()} />
          <Butir n={64} m={JELAGA} di={(i, o) => { o.position.copy(noda[i]); o.scale.set(1, 1, 0.4).multiplyScalar((0.045 + 0.05 * acak(i + 7)) * THREE.MathUtils.clamp((1 - segar()) * 1.7 - (i / 64) * 0.7, 0, 1)); }} />
        </group>
        <Kilau at={[0, 2.4, 1]} no={s.no} r={3} s={0.22} />
      </group>
      <group position={[-4.8, 0.03, -2.0]}>
        <Diam n="sh-papan" b={papanNama} />
        <Cetak w={2.9} h={1.9} position={[0, 2.6, 0.085]} deps={[n, s.aktif.length]} gambar={(g, W, H, P) => {
          g.fillStyle = '#ffffff';
          g.fillRect(0, 0, W, H);
          tulis(g, 'Paru-Paruku', W / 2, 0.36 * P, 0.44 * P, W - 0.2 * P, '#222120');
          tulis(g, sebutan(n).replace('Paru-paru ', ''), W / 2, 0.96 * P, 0.3 * P, W - 0.2 * P, '#26477d', 'center', HURUF.biasa);
          tulis(g, `${s.aktif.length} dari 6 kebiasaan sehat`, W / 2, 1.48 * P, 0.24 * P, W - 0.2 * P, '#5b5852', 'center', HURUF.biasa);
        }} />
      </group>
      <Alat n={n} halus={halus} />
      {SEMUA_KEBIASAAN.map((k, i) => {
        const on = s.aktif.includes(k);
        return (
          <group key={k} position={[X(i), 0.2, 1.95]} scale={0.62}>
            <Kios id={k} aktif={on} jam={jam} />
            <Sentuh w={3.4} h={2.9} d={2.4} position={[0, 1.2, 0.05]} {...ketukan(() => gantiKebiasaan(k))} />
            <Tanda at={[0, 0.02, 1.4]} kuat={s.pilih === k} warna={on ? '#2f7d4f' : '#475569'} onKetuk={() => gantiKebiasaan(k)}>{`${on ? '✓ ' : ''}${KEBIASAAN[k].pendek}`}</Tanda>
          </group>
        );
      })}
      <Kalimat judul={kalimatSehat(s)} />
    </>
  );
};
const LAYAR: Bingkai = { w: 14.0, h: 9.2, at: [0, 3.0, 0.6], iso: [0, 3.9, 13] };
export const SehatScene: React.FC = () => <Ruang bingkai={LAYAR}><Isi /></Ruang>;
