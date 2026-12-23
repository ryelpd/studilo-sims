import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { AktivitasId } from '../../math/darah';
import { getUi } from '../../store/uiStore';
import { Diam } from './alat';
import { Tokoh, type Jam, type Tempatan } from './adegan';
import { bola, gradasi, kotak, lekuk, part, type Geo } from './model';
import { jalan, rangkaBaru } from './orang';
import { G_ORANG, kedip, ukuran } from './tokoh';
import { duduk, lari } from './laku';
import { kursi, ranjang } from './perabot';
import { pohonMini } from './pohon';
import { Butir } from './alatlab';

/* Module 2: a child who sleeps, sits, walks or runs; the heart answers. */

const treadmill = (): Geo => [
  part(kotak(1.3, 0.2, 2.5, 0.08), '#3d4756', { p: [0, 0.1, 0] }), part(kotak(0.98, 0.03, 2.3, 0.012), '#5a6577', { p: [0, 0.205, 0] }),
  ...[-1, 1].flatMap((k) => lekuk([[k * 0.58, 0.15, 1.0], [k * 0.58, 1.1, 1.16], [k * 0.5, 1.42, 1.18], [0, 1.45, 1.2]], 0.05, '#c5ccd1', 22)), part(kotak(0.52, 0.3, 0.07, 0.03), '#26477d', { p: [0, 1.56, 1.2], r: [-0.3, 0, 0] }),
];
const garisSabuk = new THREE.BoxGeometry(0.94, 0.006, 0.06);
const M_SABUK = new THREE.MeshStandardMaterial({ color: '#8794a8', roughness: 0.8 });
const selimut = (): Geo => [part(kotak(1.36, 0.36, 1.12, 0.16), (v) => (Math.sin(v.x * 16) > 0.2 ? '#6fa8dc' : '#8bbce8'), { p: [0.32, 0.74, 0] }), part(kotak(0.16, 0.38, 1.13, 0.07), '#ffffff', { p: [-0.34, 0.75, 0] })];
const matahari = (): Geo => [part(bola(28, 20), '#ffd23f', { s: 0.42 }), ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return part(kotak(0.09, 0.26, 0.07, 0.03), '#ffb52e', { p: [Math.sin(a) * 0.64, Math.cos(a) * 0.64, 0], r: [0, 0, -a] }); })];
export const awan = (): Geo => [[0, 0, 0.3], [0.32, -0.04, 0.24], [-0.32, -0.05, 0.23], [0.13, 0.15, 0.22]].map(([x, y, r]) => part(bola(20, 14), '#ffffff', { p: [x, y, 0], s: [r, r * 0.85, r * 0.6] }));
const bulan = (): Geo => [part(bola(28, 20), '#ffe9a8', { s: 0.4 })];
const bintang = (): Geo => [[-1.7, 3.9], [-0.7, 4.3], [0.4, 3.75], [1.0, 4.35], [-1.2, 3.2], [2.0, 3.3]].map(([x, y]) => part(bola(10, 8), '#fff3c4', { p: [x, y, -1.7], s: 0.05 }));
const alas = (a: string, b: string) => (): Geo => [part(kotak(5.0, 0.3, 3.7, 0.14), b, { p: [0, 0.15, 0] }), part(kotak(4.8, 0.06, 3.5, 0.03), a, { p: [0, 0.29, 0] })];
const layar = (a: string, b: string) => (): Geo => [part(kotak(5.0, 4.7, 0.12, 0.05), (v) => gradasi(a, b, v.y / 4.7 + 0.5), { p: [0, 2.5, -1.8] })];
const ALAS_Y = 0.32;
const K = 1.5;
export const Panggung: React.FC<{ a: AktivitasId; jam: Jam }> = ({ a, jam }) => {
  const o = 'raka';
  const gaya = G_ORANG[o];
  const s = ukuran(o);
  const r = useMemo(() => rangkaBaru(gaya), [gaya]);
  const [malam, gerak] = [a === 'tidur', a === 'jalan' || a === 'lari'];
  const B = s / 0.6;
  const langkah = useRef(0);
  useFrame((_, dt) => { if (getUi().jalan) langkah.current += Math.min(dt, 0.05) * (a === 'lari' ? 2.3 : 1.0); });
  const pose = (): Tempatan => {
    const t = jam.current;
    if (malam) return { x: 0, z: 0, p: [0, 1.17 + 0.012 * Math.sin(t * 1.6), 0], rebah: true, tangan: [[0.38, 1.12, 0.1], [-0.38, 1.12, 0.1]], tunduk: 0.2, toleh: -0.5, mata: 0, raut: 'biasa' };
    if (a === 'jalan') return { x: 0, z: 0, ...jalan(t, 5.6), raut: 'senang', mata: kedip(t) };
    if (a === 'lari') return { x: 0, z: 0, ...lari(t, 10.5), mata: kedip(t), raut: 'kuat' };
    return { x: 0, z: 0, ...duduk(0.36 / 0.74 + 0.14)(t) };
  };
  const n = malam ? 'malam' : 'siang';
  return (
    <group>
      <Diam n={`pg-alas-${n}`} b={malam ? alas('#8d7bb8', '#5d4c88') : alas('#93cb6e', '#5f9a45')} />
      <Diam n={`pg-layar-${n}`} b={malam ? layar('#5a6fb0', '#26306b') : layar('#dff3ff', '#8fd0f2')} />
      {malam ? <><Diam n="pg-bulan" b={bulan} position={[1.7, 4.0, -1.6]} /><Diam n="pg-bintang" b={bintang} /></> : <><Diam n="pg-pohon" b={() => pohonMini(0.95)} position={[-1.75, ALAS_Y, -1.15]} /><Diam n="pg-matahari" b={matahari} position={[1.75, 4.05, -1.6]} /><Diam n="pg-awan" b={awan} position={[0.1, 4.2, -1.65]} /></>}
      <group position={[0, ALAS_Y, 0.15]} rotation={[0, malam ? 0 : gerak ? 0.85 : 0.35, 0]} scale={K}>
        {malam && <group scale={B * 0.98}><Diam n="pg-ranjang" b={() => ranjang(true)} /><Diam n="pg-selimut" b={selimut} /></group>}
        {a === 'duduk' && <Diam n="pg-kursi" b={() => kursi('#e2653f')} scale={(s / 0.74) * 1.12} position={[0, 0, -0.06]} />}
        {gerak && <><Diam n="pg-treadmill" b={treadmill} scale={[1, 1, 0.9]} /><Butir n={9} g={garisSabuk} m={M_SABUK} di={(i, q) => { const w = (i / 9 + langkah.current * 0.5) % 1; q.position.set(0, 0.222, 0.98 - w * 1.96); q.scale.setScalar(1); }} /></>}
        <group rotation={[0, malam ? Math.PI / 2 : 0, 0]} position={[malam ? 0.14 * B : 0, 0, 0]}><Tokoh gaya={gaya} s={s} r={r} y={gerak ? 0.215 : 0} gerak={pose} /></group>
      </group>
    </group>
  );
};
