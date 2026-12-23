import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { Faktor, UsiaId } from '../../math/napas';
import { Diam, sinar } from './alat';
import { Tokoh, type Jam, type Tempatan } from './adegan';
import { bola, cincin, gradasi, kotak, lekuk, part, putar, silinder, type Geo } from './model';
import { jalan, rangkaBaru, type Pose } from './orang';
import { G_ORANG, kedip, santai, ukuran, type OrangId } from './tokoh';
import { duduk, lari } from './laku';
import { kursi, ranjang } from './perabot';
import { pohonMini } from './pohon';
import { Butir, CO2, O2 } from './patung';

/* Module 2: somebody of the chosen age who does what was chosen, where it was chosen. */

export const SIAPA: Record<UsiaId, OrangId> = { anak: 'raka', dewasa: 'ayah2', lansia: 'kakek' };
const treadmill = (): Geo => [
  part(kotak(1.3, 0.2, 2.5, 0.08), '#3d4756', { p: [0, 0.1, 0] }), part(kotak(0.98, 0.03, 2.3, 0.012), '#5a6577', { p: [0, 0.205, 0] }),
  ...[-1, 1].flatMap((k) => lekuk([[k * 0.58, 0.15, 1.0], [k * 0.58, 1.1, 1.16], [k * 0.5, 1.42, 1.18], [0, 1.45, 1.2]], 0.05, '#c5ccd1', 22)), part(kotak(0.52, 0.3, 0.07, 0.03), '#26477d', { p: [0, 1.56, 1.2], r: [-0.3, 0, 0] }),
];
const garisSabuk = new THREE.BoxGeometry(0.94, 0.006, 0.06);
const M_SABUK = new THREE.MeshStandardMaterial({ color: '#8794a8', roughness: 0.8 });
const selimut = (): Geo => [part(kotak(1.36, 0.36, 1.12, 0.16), (v) => (Math.sin(v.x * 16) > 0.2 ? '#6fa8dc' : '#8bbce8'), { p: [0.32, 0.74, 0] }), part(kotak(0.16, 0.38, 1.13, 0.07), '#ffffff', { p: [-0.34, 0.75, 0] })];
const matahari = (): Geo => [part(bola(28, 20), '#ffd23f', { s: 0.42 }), ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return part(kotak(0.09, 0.26, 0.07, 0.03), '#ffb52e', { p: [Math.sin(a) * 0.64, Math.cos(a) * 0.64, 0], r: [0, 0, -a] }); })];
export const awan = (): Geo => [[0, 0, 0.3], [0.32, -0.04, 0.24], [-0.32, -0.05, 0.23], [0.13, 0.15, 0.22]].map(([x, y, r]) => part(bola(20, 14), '#ffffff', { p: [x, y, 0], s: [r, r * 0.85, r * 0.6] }));
const gunung = (w: number, h: number): Geo => [part(putar([[w, 0], [w * 0.72, h * 0.26], [w * 0.42, h * 0.58], [w * 0.14, h * 0.92], [0, h]], 9), (v) => (v.y > h * (0.62 + 0.06 * Math.sin(Math.atan2(v.z, v.x) * 5)) ? '#ffffff' : gradasi('#6f8f6a', '#8c97a8', v.y / (h * 0.6))), { flat: true })];
const termometer = (): Geo => [part(kotak(0.36, 2.5, 0.24, 0.17), '#ffffff', { p: [0, 1.6, 0] }), part(bola(26, 18), '#e2483d', { p: [0, 0.42, 0.04], s: [0.32, 0.32, 0.2] }), part(kotak(0.12, 1.75, 0.1, 0.05), '#e2483d', { p: [0, 1.3, 0.1] }), part(kotak(0.12, 0.4, 0.09, 0.04), '#e6ebf0', { p: [0, 2.42, 0.1] }), ...Array.from({ length: 6 }, (_, i) => part(kotak(0.1, 0.025, 0.02, 0.008), '#475569', { p: [0.12, 1.1 + i * 0.26, 0.125] }))];
const kompres = (): Geo => [part(kotak(0.42, 0.14, 0.05, 0.022), '#9fd4f2', { p: [0, 0.2, 0.44], r: [-0.3, 0, 0] })];
const alas = (a: string, b: string) => (): Geo => [part(kotak(5.0, 0.3, 3.7, 0.14), b, { p: [0, 0.15, 0] }), part(kotak(4.8, 0.06, 3.5, 0.03), a, { p: [0, 0.29, 0] })];
const layar = (a: string, b: string) => (): Geo => [part(kotak(5.0, 4.7, 0.12, 0.05), (v) => gradasi(a, b, v.y / 4.7 + 0.5), { p: [0, 2.5, -1.8] })];
export const ALAS_Y = 0.32;
const K = 1.5;
const [V, X] = [new THREE.Vector3(), new THREE.Matrix4()];
const ambil = (q: Pose, v: number): Pose => ({ ...q, condong: (q.condong ?? 0) - 0.035 * v });

export const Panggung: React.FC<{ f: Faktor; jam: Jam; v: () => number; u: () => number }> = ({ f, jam, v, u }) => {
  const o = SIAPA[f.usia];
  const gaya = G_ORANG[o];
  const s = ukuran(o);
  const r = useMemo(() => rangkaBaru(gaya), [gaya]);
  const demam = f.kondisi === 'demam';
  const gerak = f.aktivitas === 'jalan' || f.aktivitas === 'lari';
  const B = s / 0.6;
  const langkah = useRef(0);
  useFrame((_, dt) => void (langkah.current += Math.min(dt, 0.05) * (f.aktivitas === 'lari' ? 2.3 : 1.0)));
  const pose = (): Tempatan => {
    const t = jam.current;
    const sedih = demam ? ({ raut: 'sedih' } as const) : {};
    if (f.posisi === 'baring') return { x: 0, z: 0, p: [0, 1.17 + 0.012 * v(), 0], rebah: true, tangan: [[0.38, 1.12, 0.1], [-0.38, 1.12, 0.1]], tunduk: 0.2, toleh: -0.5, mata: f.aktivitas === 'tidur' ? 0 : kedip(t), raut: demam ? 'sedih' : 'biasa' };
    if (f.aktivitas === 'jalan') return { x: 0, z: 0, ...ambil(jalan(t, 5.6), v()), raut: 'senang', mata: kedip(t), ...sedih };
    if (f.aktivitas === 'lari') return { x: 0, z: 0, ...lari(t, 10.5), mata: kedip(t), raut: demam ? 'sedih' : 'kuat' };
    if (f.posisi === 'duduk') return { x: 0, z: 0, ...ambil(duduk(0.36 / 0.74 + 0.14)(t), v()), ...sedih };
    return { x: 0, z: 0, ...ambil(santai(t), v()), ...sedih };
  };
  const putarnya = f.posisi === 'baring' ? Math.PI / 2 : gerak ? 0.85 : 0.35;
  const y = gerak ? 0.215 : 0;
  // the breath in front of the mouth
  const embus = (biru: boolean) => (i: number, q: THREE.Object3D) => {
    const w = u();
    const pas = biru ? w < 0.42 : w >= 0.42;
    if (!pas) return;
    const a = biru ? 1 - w / 0.42 : (w - 0.42) / 0.58;
    const k = a * 0.75 + ((i * 0.37) % 1) * 0.28;
    V.set(0.3 * Math.sin(i * 2.4) * (0.15 + k), -0.1 + 0.3 * Math.cos(i * 1.7) * (0.15 + k), 0.56 + k * 1.0).applyMatrix4(X.copy(r.kepala)).multiplyScalar(s);
    q.position.copy(V);
    q.position.y += y;
    q.scale.setScalar(0.026 * Math.sin(Math.min(1, a) * Math.PI) ** 0.5);
  };
  const [ltr, dsr]: [[string, string], [string, string]] = f.kondisi === 'normal' ? [['#dff3ff', '#8fd0f2'], ['#93cb6e', '#5f9a45']] : demam ? [['#ffe9d6', '#f7b48c'], ['#e9c79c', '#b9854f']] : [['#eef5fb', '#8fb4dc'], ['#a9b89a', '#76856f']];
  return (
    <group>
      <Diam n={`pg-alas-${f.kondisi}`} b={alas(...dsr)} />
      <Diam n={`pg-layar-${f.kondisi}`} b={layar(...ltr)} />
      {f.kondisi === 'normal' && <><Diam n="pg-pohon" b={() => pohonMini(0.95)} position={[-1.75, ALAS_Y, -1.15]} /><Diam n="pg-matahari" b={matahari} position={[1.75, 4.05, -1.6]} /><Diam n="pg-awan" b={awan} position={[0.1, 4.2, -1.65]} /></>}
      {demam && <Diam n="pg-termometer" b={termometer} position={[1.95, ALAS_Y, -1.25]} scale={1.2} />}
      {f.kondisi === 'tinggi' && <><Diam n="pg-gunung1" b={() => gunung(1.5, 3.1)} position={[-1.2, ALAS_Y, -1.35]} scale={[1, 1, 0.24]} /><Diam n="pg-gunung2" b={() => gunung(1.25, 2.4)} position={[1.2, ALAS_Y, -1.4]} scale={[1, 1, 0.2]} />{[[-1.9, 2.1], [1.7, 1.7], [0.2, 3.9]].map(([a, b], i) => <Diam key={i} n="pg-awan" b={awan} position={[a, b, -0.95 - i * 0.3]} scale={0.8} />)}</>}
      <group position={[0, ALAS_Y, 0.15]} rotation={[0, f.posisi === 'baring' ? 0 : putarnya, 0]} scale={K}>
        {f.posisi === 'baring' && <group scale={B * 0.98}><Diam n="pg-ranjang" b={() => ranjang(true)} />{f.aktivitas === 'tidur' && <Diam n="pg-selimut" b={selimut} />}</group>}
        {f.posisi === 'duduk' && <Diam n="pg-kursi" b={() => kursi('#e2653f')} scale={s / 0.74 * 1.12} position={[0, 0, -0.06]} />}
        {gerak && <><Diam n="pg-treadmill" b={treadmill} scale={[1, 1, 0.9]} /><Butir n={9} g={garisSabuk} m={M_SABUK} di={(i, q) => { const w = (i / 9 + langkah.current * 0.5) % 1; q.position.set(0, 0.222, 0.98 - w * 1.96); q.scale.setScalar(1); }} /></>}
        <group rotation={[0, f.posisi === 'baring' ? Math.PI / 2 : 0, 0]} position={[f.posisi === 'baring' ? 0.14 * B : 0, 0, 0]}>
          <Tokoh key={o} gaya={gaya} s={s} r={r} y={y} gerak={pose} />
          {demam && <Kompres r={r} s={s} y={y} />}
          <Butir n={14} m={sinar(O2, 1.15)} di={embus(true)} />
          <Butir n={14} m={sinar(CO2, 1.1)} di={embus(false)} />
        </group>
      </group>
    </group>
  );
};
const Kompres: React.FC<{ r: ReturnType<typeof rangkaBaru>; s: number; y: number }> = ({ r, s, y }) => {
  const g = useRef<THREE.Group>(null);
  useFrame(() => { g.current!.matrix.makeScale(s, s, s).setPosition(0, y, 0).multiply(r.kepala); g.current!.matrixWorldNeedsUpdate = true; });
  return <group ref={g} matrixAutoUpdate={false}><Diam n="pg-kompres" b={kompres} /></group>;
};
export const tiang = (h: number, w = '#3f7fd0') => (): Geo => [part(silinder(0.34, 0.34, h, 40), w, { p: [0, h / 2, 0] }), part(cincin(0.34, 0.03, 40), '#ffffff', { p: [0, h, 0], r: [Math.PI / 2, 0, 0] }), part(silinder(0.33, 0.33, 0.03, 40), '#dbe9fb', { p: [0, h, 0] })];
