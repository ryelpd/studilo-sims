import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { AlatId, GangguanId } from '../../math/darah';
import { Diam } from './alat';
import { Tokoh, type Jam } from './adegan';
import { G, HALUS, kotak, lekuk, part, putar, type Geo } from './model';
import { rangkaBaru, type Gaya, type Pose } from './orang';
import { duduk } from './laku';
import { kursi } from './perabot';
import { mejaKayu } from './alatan';

/* The five patients, sitting; the arm with the cuff rests on a small table. */

const DEWASA = { dewasa: true, panjang: true } as const;
export const RUPA: Record<GangguanId, { gaya: Gaya; s: number; pose: Partial<Pose>; kursi: string }> = {
  anemia: { s: 0.66, kursi: '#5aa9a5', gaya: { baju: '#9a7fc4', garis: '#e4d9f5', celana: '#4a4f6a', sepatu: '#f2f2f2', rambut: 'panjang', kulit: '#f6d9bd', panjang: true }, pose: { tangan: [[0.6, 1.0, 0.34], [-0.36, 1.86, 0.34]], siku: [[1, -0.4, -0.2], [-1, -0.5, 0.2]], tunduk: 0.2, teleng: -0.12, mata: 0.62, raut: 'sedih' } },
  hipertensi: { s: 0.76, kursi: '#4a86c5', gaya: { ...DEWASA, baju: '#4f9a6b', garis: '#4f9a6b', celana: '#4a4f5a', sepatu: '#6b4a34', kumis: true, kerah: true, rambut: 'pendek', kulit: '#d59a78' }, pose: { tangan: [[0.6, 1.0, 0.34], [-0.34, 1.74, -0.16]], siku: [[1, -0.4, -0.2], [-1, 0.1, 0.1]], tunduk: 0.1, teleng: 0.1, raut: 'sedih' } },
  hipotensi: { s: 0.72, kursi: '#e2653f', gaya: { ...DEWASA, baju: '#f0a35e', garis: '#fff1df', celana: '#5b4a3c', sepatu: '#f07fa8', rambut: 'hijab', ikat: '#f7d9b8', kulit: '#e2b591' }, pose: { tangan: [[0.6, 1.0, 0.34], [-0.36, 1.88, 0.34]], siku: [[1, -0.4, -0.2], [-1, -0.5, 0.2]], tunduk: 0.26, mata: 0.45, raut: 'sedih' } },
  aterosklerosis: { s: 0.74, kursi: '#8a6a9c', gaya: { ...DEWASA, baju: '#b9c7dd', garis: '#8fa3c4', celana: '#5b5346', sepatu: '#3a3a40', kerah: true, rambut: 'tipis', uban: ['#a8a39c', '#e2dfd8'], kacamata: '#3a3a3a', kulit: '#d6a07a' }, pose: { tangan: [[0.6, 1.0, 0.34], [0.03, 1.42, 0.36]], siku: [[1, -0.4, -0.2], [-1, -0.5, 0.1]], tunduk: 0.16, raut: 'sedih' } },
  varises: { s: 0.72, kursi: '#4fa3a0', gaya: { dewasa: true, baju: '#e27d95', garis: '#ffffff', celana: '#6b4a5c', sepatu: '#c9577a', rambut: 'sanggul', kulit: '#e0b08c' }, pose: { tangan: [[0.6, 1.0, 0.34], [-0.22, 0.7, 0.56]], siku: [[1, -0.4, -0.2], [-1, -0.4, 0]], tunduk: 0.3, condong: 0.16, raut: 'sedih' } },
};
/** Cuff around the upper arm, in the space of that arm. */
const manset = (): Geo => [part(putar([[0.118, -0.4], [0.134, -0.39], [0.142, -0.3], [0.142, -0.22], [0.132, -0.15], [0.118, -0.14]], 32), '#2f4f86'), part(kotak(0.09, 0.2, 0.03, 0.012), '#8fa9d6', { p: [0.0, -0.27, 0.142] })];
/** Swollen veins on the calf. */
const urat = (): Geo => [
  ...lekuk([[0.04, -0.06, 0.062], [0.075, -0.13, 0.05], [0.045, -0.19, 0.075], [0.08, -0.25, 0.045], [0.05, -0.32, 0.06], [0.055, -0.4, 0.045]], 0.0125, '#6a63c0', 40),
  ...lekuk([[0.05, -0.17, 0.075], [0.0, -0.21, 0.085], [-0.035, -0.27, 0.074], [0.0, -0.33, 0.072]], 0.01, '#7a70cc', 28),
];
export type Titik = Record<AlatId, THREE.Vector3>;
export const titikBaru = (): Titik => ({ tensi: new THREE.Vector3(), darah: new THREE.Vector3(), pembuluh: new THREE.Vector3() });
const Y0 = 0.36 / 0.74 + 0.14;
export const Pasien: React.FC<{ id: GangguanId; jam: Jam; /** swelling of the cuff 0…1 */ pompa: () => number; titik?: Titik }> = ({ id, jam, pompa, titik }) => {
  const { gaya, s, pose, kursi: warna } = RUPA[id];
  const r = useMemo(() => rangkaBaru(gaya), [gaya]);
  const laku = useMemo(() => duduk(Y0, pose), [pose]);
  const [g, m, v] = [useRef<THREE.Group>(null), useRef<THREE.Mesh>(null), useRef<THREE.Group>(null)];
  useFrame(() => {
    const k = 1 + 0.16 * pompa();
    m.current!.matrix.copy(r.m.lengan0).scale(new THREE.Vector3(k, 1, k));
    m.current!.matrixWorldNeedsUpdate = true;
    v.current?.children.forEach((o, i) => { o.matrix.copy(i ? r.m.betis1 : r.m.betis0); o.matrixWorldNeedsUpdate = true; });
    if (!titik || !g.current) return;
    const w = g.current.matrixWorld;
    titik.tensi.set(0.1, -0.27, 0.08).applyMatrix4(r.m.lengan0).applyMatrix4(w);
    titik.darah.copy(r.tangan[0]).applyMatrix4(w);
    if (id === 'varises') titik.pembuluh.set(0.06, -0.22, 0.09).applyMatrix4(r.m.betis0).applyMatrix4(w);
    else titik.pembuluh.set(0.1, Y0 + 0.5, 0.22).applyMatrix4(w);
  });
  return (
    <group>
      <Diam n={`ps-kursi-${warna}`} b={() => kursi(warna)} scale={(s / 0.74) * 1.12} position={[0, 0, -0.06]} />
      <Diam n="ps-meja" b={() => mejaKayu(0.56, 0.62, 0.62)} position={[0.62 * s + 0.12, 0, 0.27]} scale={[1, (0.92 * s) / 0.62, 1]} />
      <group ref={g} scale={s}>
        <mesh ref={m} geometry={G('ps-manset', manset)} material={HALUS} matrixAutoUpdate={false} castShadow />
        {id === 'varises' && <group ref={v}>{[0, 1].map((i) => <mesh key={i} geometry={G('ps-urat', urat)} material={HALUS} matrixAutoUpdate={false} scale={[i ? -1 : 1, 1, 1]} />)}</group>}
      </group>
      <Tokoh key={id} gaya={gaya} s={s} r={r} gerak={() => ({ x: 0, z: 0, ...laku(jam.current), ...(pose.mata === undefined ? {} : { mata: pose.mata * (laku(jam.current).mata ?? 1) }) })} />
    </group>
  );
};
