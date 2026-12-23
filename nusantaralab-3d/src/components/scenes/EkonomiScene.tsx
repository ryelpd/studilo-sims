import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { ACAK, BENTANG, KOMODITAS, TAHAP, TAHAP_ID, USAHA, type BentangId, type KomoditasId, type Tahap } from '../../math/nusantara';
import { bentang, langkahRantai, pasang, pegang, pilihTempat, rantai, rantaiSelesai } from '../../store/labStore';
import { Diam } from '../three/alat';
import * as A from '../three/alam';
import { Baki, Piring, Timbul } from '../three/alas';
import { ASAP_MUDA, Butir, naik } from '../three/gas';
import { Detak, dekat, halus, useLaju } from '../three/gerak';
import { Angka, Kertas, Tanda, ketukan, useSeret } from '../three/kertas';
import { DOF, HALUS, batang, gradasi, kotak, part, silinder, type V3 } from '../three/model';
import { Ruang } from '../three/Ruang';
import * as S from '../three/satwa';
import * as U from '../three/usaha';
import { Ayun, Hidup } from './bersama';

/* Modul 4: four landscapes with their work, and the journey of four products. */

const [W, D] = [20.6, 8.8];
const Orang: React.FC<{ n: string; o: U.Baju; at: V3; ry?: number; s?: number; fase?: number; a?: number }> = ({ n, o, at, ry = 0, s = 1.05, fase = 0, a = 0.035 }) => <Ayun at={at} ry={ry} s={s} a={a} v={2.4} fase={fase}><Diam n={`orang-${n}`} b={() => U.sosok(o)} m={DOF} /></Ayun>;
const Jalan: React.FC<{ x0: number; z: number; v: number; children: React.ReactNode }> = ({ x0, z, v, children }) => {
  const g = useRef<THREE.Group>(null);
  const x = useRef(x0);
  useFrame((_, dt) => {
    const u = W / 2 - 1.1;
    x.current += v * Math.min(dt, 0.05);
    if (Math.abs(x.current) > u) x.current = -Math.sign(v) * u;
    g.current!.position.set(x.current, 0.06, z);
    g.current!.scale.setScalar(Math.max(0.001, Math.min(1, (u - Math.abs(x.current)) * 1.6 + 0.001)));
  });
  return <group ref={g} rotation-y={v < 0 ? Math.PI : 0}>{children}</group>;
};
const hampar = (c1: string, c2: string, w = W, d = D, p: V3 = [0, -0.02, 0], h = 0.1) => part(kotak(w, h, d, 0.04), (v) => gradasi(c1, c2, 0.5 + 0.3 * Math.sin(v.x * 1.7) * Math.cos(v.z * 2.1)), { p });
const jalanAspal = (z: number) => [part(kotak(W, 0.12, 1.5, 0.02), '#6a7078', { p: [0, -0.01, z] }), ...Array.from({ length: 14 }, (_, i) => part(kotak(0.7, 0.125, 0.06, 0.01), '#f4f1e8', { p: [-W / 2 + 0.8 + i * 1.46, -0.01, z] }))];
/** Mountain built from one displaced cone. */
const gunung = (r: number, h: number, a: string, b: string, puncak = '#a39c8f') => {
  const g = new THREE.ConeGeometry(r, h, 40, 14, true);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const f = Math.atan2(p.getZ(i), p.getX(i));
    const k = 1 + 0.11 * Math.sin(f * 5 + p.getY(i) * 1.1) + 0.06 * Math.sin(f * 11 - p.getY(i) * 2);
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return part(g, (v) => (v.y > h * 0.36 ? puncak : gradasi(a, b, v.y / h + 0.5)), { p: [0, h / 2, 0] });
};

/** One rough step of the stone quarry. */
const tebing = (r: number, h: number, y: number, z: number, n: number) => {
  const g = new THREE.CylinderGeometry(r - 0.14, r, h, 64, 4);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const f = Math.atan2(p.getZ(i), p.getX(i));
    const k = 1 + 0.07 * Math.sin(f * 7 + n * 2) + 0.045 * Math.sin(f * 17 + p.getY(i) * 9 + n) + 0.02 * Math.sin(f * 41);
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return part(g, (v) => (v.y > h / 2 - 0.01 ? '#cbc1b0' : gradasi('#8b8378', '#b5aa98', 0.5 + 0.5 * Math.sin(v.y * 22 + v.x * 3))), { p: [4.1, y, z], flat: true });
};

/* Where the four places of a landscape are: centre, size of the tap area, tag. */
const LETAK: Record<BentangId, Record<string, { at: [number, number]; w: number; d: number; tanda: V3 }>> = {
  pantai: { nelayan: { at: [-5.4, -2.4], w: 4.6, d: 2.6, tanda: [-5.4, 2.2, -2.6] }, asin: { at: [-7.2, 1.9], w: 4.4, d: 3, tanda: [-7.2, 0.4, 3.9] }, lapak: { at: [-0.6, 1.7], w: 4, d: 3, tanda: [-0.6, 0.4, 3.9] }, wisata: { at: [6.2, 0.6], w: 5.6, d: 5.4, tanda: [6.2, 0.4, 3.9] } },
  rendah: { sawah: { at: [-6.4, -0.9], w: 6.6, d: 5, tanda: [-6.4, 0.4, 1.75] }, ayam: { at: [-0.9, -0.9], w: 4, d: 4.4, tanda: [-0.9, 0.4, 1.75] }, giling: { at: [3.6, -1.2], w: 4.2, d: 4, tanda: [3.6, 0.4, 1.75] }, pasar: { at: [8, -0.9], w: 4, d: 4, tanda: [8, 0.4, 1.75] } },
  tinggi: { teh: { at: [-6.9, 0.4], w: 6, d: 5.6, tanda: [-6.9, 0.4, 3.9] }, sapi: { at: [-1.2, 1.3], w: 4.6, d: 4, tanda: [-1.2, 0.4, 3.9] }, tambang: { at: [3.9, 0.2], w: 4.4, d: 5, tanda: [3.9, 0.4, 3.9] }, pemandu: { at: [8.3, 1.4], w: 3.8, d: 4, tanda: [8.3, 0.4, 3.9] } },
  kota: { toko: { at: [-7.7, -0.6], w: 4, d: 3.6, tanda: [-7.7, 0.4, 1.7] }, sekolah: { at: [-2.7, -0.6], w: 5, d: 3.6, tanda: [-2.7, 0.4, 1.7] }, sakit: { at: [2.7, -0.6], w: 4.2, d: 3.6, tanda: [2.7, 0.4, 1.7] }, pabrik: { at: [7.6, -0.6], w: 4.6, d: 3.6, tanda: [7.6, 0.4, 1.7] } },
};
const Pantai: React.FC = () => (
  <>
    <Diam n="pantai" m={DOF} b={() => [hampar('#eed9a4', '#f8ecca'), part(kotak(W - 0.1, 0.1, 3.5, 0.04), '#58b0d8', { p: [0, 0.012, -2.62] }), part(kotak(W - 0.1, 0.1, 0.32, 0.05), '#ffffff', { p: [0, 0.005, -0.8] }), part(kotak(5.2, 0.1, 1.9, 0.04), '#58b0d8', { p: [7.6, 0.012, -0.3] }), ...A.geser(A.batangPalem(2.4, 0.3), [-9.4, 0.03, 0.6], 1.05), ...A.geser(A.batangPalem(2.2, -0.3), [2.4, 0.03, 0.5], 1), ...A.geser(A.batangPalem(2.3, 0.25), [9.4, 0.03, 2.6], 1), ...([[-3.4, 3.4, 0.2], [2.9, 3.2, 0.26], [3.3, 2.9, 0.16]] as const).map(([x, z, s]) => A.batu(s).translate(x, 0.05, z))]} />
    <Diam n="pantai-daun" m={A.DUASISI} b={() => [...A.geser(A.daunPalem(2.4, 0.3), [-9.4, 0.03, 0.6], 1.05), ...A.geser(A.daunPalem(2.2, -0.3), [2.4, 0.03, 0.5], 1), ...A.geser(A.daunPalem(2.3, 0.25), [9.4, 0.03, 2.6], 1)]} />
    <Ayun at={[-5.4, 0.16, -2.5]} s={1.55} a={0.05} v={1.5} naik={0.03}><Diam n="jukung1" b={() => U.jukung()} /><group position={[-0.28, 0.12, 0]} scale={0.72} rotation-y={0.4}><Diam n="orang-nelayan" m={DOF} b={() => U.sosok({ baju: '#d98324', celana: '#4a5a6a', topi: 'caping', tangan: [[-0.12, 0.85, 0.3], [0.2, 0.9, 0.3]] })} /><Diam n="joran" b={() => batang([0.05, 0.75, 0.25], [0.35, 1.5, 1.25], 0.014, '#8b6a45')} /></group></Ayun>
    <Ayun at={[1.8, 0.14, -3.1]} s={0.95} a={0.06} v={1.7} naik={0.03} fase={2}><Diam n="jukung2" b={() => U.jukung('#c9452f', '#ffffff')} /></Ayun>
    <group position={[-7.4, 0.04, 1.9]} scale={1.15}><Diam n="jemuran" b={U.jemuranIkan} m={DOF} /></group><Orang n="asin" o={{ baju: '#5f8fb8', celana: '#4a4f58', topi: 'jilbab', warnaTopi: '#f0cfa0', rok: true, tangan: [[-0.2, 0.72, 0.22], [0.2, 0.72, 0.22]] }} at={[-5.7, 0.04, 2.3]} ry={-0.9} s={1.15} />
    <group position={[-0.6, 0.04, 1.8]} scale={1.15}><Diam n="lapak-ikan" b={() => U.lapak('#3f78c2', 'ikan')} m={DOF} /></group><Orang n="penjual" o={{ baju: '#f2b52d', celana: '#4a4f58', celemek: '#ffffff' }} at={[-0.6, 0.04, 1.15]} s={1.15} fase={1} />
    <Orang n="pembeli" o={{ baju: '#c86ba0', celana: '#5a4a6a', rok: true }} at={[1.0, 0.04, 2.9]} ry={-2.5} s={1.05} fase={3} />
    <group position={[4.6, 0.04, 2.1]} scale={1.2}><Diam n="payung" b={U.payungPantai} m={DOF} /></group><Ayun at={[7.6, 0.16, -0.4]} s={1.35} a={0.05} v={1.4} naik={0.03} fase={1}><Diam n="jukung-wisata" b={() => U.jukung('#2f9468', '#ffffff', '#e4482f')} /></Ayun>
    <Orang n="pemandu" o={{ baju: '#2f9468', celana: '#e6d3a8', topi: 'topi', warnaTopi: '#d9483f', tangan: [[-0.25, 0.5, 0.07], [0.36, 1.2, 0.1]] }} at={[7.2, 0.04, 2.3]} s={1.15} a={0.06} />
  </>
);
const Rendah: React.FC = () => (
  <>
    <Diam n="rendah" m={DOF} b={() => [hampar('#8cc25c', '#a8d37a'), ...jalanAspal(3.0), ...([[-9.8, -3.7, 1], [0.9, -3.6, 1.1], [5.9, -3.7, 1], [9.8, -3.6, 0.95]] as const).flatMap(([x, z, s], i) => A.geser(A.pohon(), [x, 0.03, z], s, i))]} />
    <Diam n="sawah" m={A.DUASISI} b={() => ([[-8, -2.45], [-4.9, -2.45], [-8, 0], [-4.9, 0]] as const).flatMap(([x, z]) => A.geser(U.petakSawah(2.95, 2.3, 6, 4, 0.75), [x, 0.03, z]))} />
    <Orang n="tani1" o={{ baju: '#3f78c2', celana: '#5a4a3a', topi: 'caping', tangan: [[-0.12, 0.45, 0.32], [0.14, 0.45, 0.32]] }} at={[-6.45, 0.06, 0.2]} ry={0.5} s={1.15} a={0.07} /><Orang n="tani2" o={{ baju: '#c9452f', celana: '#4a4f58', topi: 'caping', tangan: [[-0.12, 0.45, 0.32], [0.14, 0.45, 0.32]] }} at={[-6.5, 0.06, -2.1]} ry={-0.6} s={1.1} a={0.07} fase={2} />
    <group position={[-0.9, 0.04, -1.9]} scale={1.15}><Diam n="kandang" b={U.kandangAyam} m={DOF} /></group><group position={[-0.9, 0.04, -0.7]}><Diam n="pagar-ayam" b={() => U.pagar(3.6, 3.6)} m={DOF} /></group>
    {([[-1.7, 0.2, 0], [-0.2, 0.5, 2], [0.3, -0.4, 4]] as const).map(([x, z, f], i) => <Ayun key={i} at={[x, 0.04, z]} ry={f} a={0.1} v={4} fase={f}><Diam n="ayam3" b={S.kelompokAyam} m={DOF} /></Ayun>)}<Orang n="ternak" o={{ baju: '#8a4fa3', celana: '#4a4f58', topi: 'topi', warnaTopi: '#f3c233', tangan: [[-0.2, 0.7, 0.24], [0.25, 0.5, 0.07]] }} at={[-2.1, 0.04, -0.7]} ry={0.8} s={1.1} />
    <group position={[3.6, 0.04, -1.6]} scale={1.25}><Diam n="giling" b={U.penggilingan} m={DOF} /></group><Orang n="giling" o={{ baju: '#f08a1f', celana: '#26477d', topi: 'topi', warnaTopi: '#ffffff', tangan: [[-0.16, 0.7, 0.26], [0.16, 0.7, 0.26]] }} at={[3.9, 0.04, 0.6]} ry={-1.2} s={1.1} fase={1} />
    <group position={[8, 0.04, -1.1]} scale={1.3}><Diam n="lapak-sayur" b={() => U.lapak('#e4482f', 'sayur')} m={DOF} /></group><Orang n="pasar" o={{ baju: '#2f9468', celana: '#4a4f58', topi: 'jilbab', warnaTopi: '#bfe0c9', rok: true }} at={[8, 0.04, -1.8]} s={1.15} fase={2} /><Orang n="belanja" o={{ baju: '#3f78c2', celana: '#33383e', tangan: [[-0.25, 0.5, 0.07], [0.16, 0.7, 0.26]] }} at={[9.3, 0.04, 0.6]} ry={-2.6} s={1.05} />
    <Jalan x0={-6} z={3.3} v={1.3}><Diam n="truk-bak" b={U.trukBak} /><group position={[-0.28, 0.35, 0]} scale={0.8}><Diam n="muatan" m={DOF} b={() => [[-0.5, 0], [-0.05, 0.1], [0.4, -0.05]].flatMap(([x, z]) => A.geser(U.karung(), [x, 0, z], 1))} /></group></Jalan><Jalan x0={5} z={2.7} v={-1}><Diam n="sepeda-r" b={() => A.sepeda('#d9483f')} /></Jalan>
  </>
);
const Tinggi: React.FC = () => (
  <>
    <Diam n="tinggi" m={DOF} b={() => [hampar('#7fb257', '#9ccb6e'), ...A.geser([gunung(3.2, 4.4, '#5b8f4a', '#8d9a8a')], [-3.4, 0, -2.9]), ...A.geser([gunung(2.6, 3.3, '#6a9a52', '#93a08e')], [1.2, 0, -3.1]), ...A.geser([gunung(2.4, 2.9, '#6a9a52', '#93a08e')], [8.3, 0, -3.1]), ...[0, 1, 2, 3].map((i) => part(kotak(5.8, 0.34 + i * 0.42, 1.25, 0.08), '#8a6a45', { p: [-7.2, 0.17 + i * 0.21, 2.6 - i * 1.2] })), ...[0, 1, 2, 3].map((i) => part(kotak(5.8, 0.06, 1.25, 0.03), '#7fb257', { p: [-7.2, 0.35 + i * 0.42, 2.6 - i * 1.2] })), ...([[5.9, 2.9, 0.75], [6.3, -1.4, 1.1], [9.7, -0.6, 1], [1.2, -0.9, 0.95], [9.8, 3.1, 0.7]] as const).flatMap(([x, z, s]) => A.geser(A.cemara(), [x, 0.03, z], s))]} />
    <Diam n="teh" m={DOF} b={() => [0, 1, 2, 3].flatMap((i) => A.geser(U.barisTeh(5.2, 2, 0.55, 0), [-7.2, 0.36 + i * 0.42, 2.95 - i * 1.2]))} />
    <Orang n="teh1" o={{ baju: '#d9483f', celana: '#4a4f58', topi: 'caping', rok: true, tangan: [[-0.14, 0.62, 0.28], [0.14, 0.62, 0.28]] }} at={[-8.2, 0.38, 2.62]} ry={0.3} s={1.05} /><Orang n="teh2" o={{ baju: '#f2b52d', celana: '#6a4a5a', topi: 'caping', rok: true, tangan: [[-0.14, 0.62, 0.28], [0.14, 0.62, 0.28]] }} at={[-6.1, 0.8, 1.42]} ry={-0.3} s={1.05} fase={2} />
    <group position={[-1.2, 0.04, 1.4]}><Diam n="pagar-sapi" b={() => U.pagar(4.2, 3.6)} m={DOF} /></group><Ayun at={[-1.9, 0.04, 0.8]} ry={0.35} s={1.05} a={0.012}><Diam n="sapi" b={() => S.sapi()} m={DOF} /></Ayun><Ayun at={[-0.3, 0.04, 1.9]} ry={2.7} s={0.95} a={0.012} fase={2}><Diam n="sapi" b={() => S.sapi()} m={DOF} /></Ayun><Orang n="perah" o={{ baju: '#3f8fe0', celana: '#33383e', topi: 'topi', warnaTopi: '#e6d3a8' }} at={[-2.6, 0.04, 2.5]} ry={0.5} />
    <Diam n="galian" m={DOF} b={() => [...[0, 1, 2, 3].map((i) => tebing(2.45 - i * 0.5, 0.52, 0.28 + i * 0.5, -1.75 - i * 0.42, i)), part(kotak(4.0, 0.05, 3.6, 0.02), '#c9b79c', { p: [3.9, 0.05, 1.1] }), ...([[2.5, 2.4, 0.26], [2.9, 2.6, 0.18], [2.6, 0.2, 0.22], [5.2, 0.1, 0.3], [5.4, 0.5, 0.18]] as const).map(([x, z, s]) => A.batu(s).translate(x, 0.1, z))]} />
    <Ayun at={[3.9, 0.07, 0.9]} ry={-0.35} s={1.2} a={0.008} v={8}><Diam n="eskavator" b={U.eskavator} /></Ayun><Orang n="tambang" o={{ baju: '#f08a1f', celana: '#26477d', topi: 'helm', tangan: [[-0.25, 0.5, 0.07], [0.36, 1.1, 0.12]] }} at={[4.0, 0.06, 2.5]} />
    <group position={[8.3, 0.04, 0.7]} scale={1.15}><Diam n="tenda" b={U.tendaKemah} m={A.DUASISI} /></group><Orang n="gunung" o={{ baju: '#2f9468', celana: '#6a5a44', topi: 'topi', warnaTopi: '#2f9468', tangan: [[-0.36, 1.15, 0.1], [0.25, 0.5, 0.07]] }} at={[7.6, 0.04, 2.5]} a={0.06} /><Orang n="kemah" o={{ baju: '#d9483f', celana: '#33383e' }} at={[8.6, 0.04, 2.7]} ry={-0.5} s={0.95} fase={2} />
  </>
);
const Kota: React.FC = () => (
  <>
    <Diam n="kota" m={DOF} b={() => [hampar('#cfd2c8', '#dcded6'), ...jalanAspal(3.0), part(kotak(W, 0.12, 0.5, 0.02), '#e6e2d8', { p: [0, 0.0, 1.95] }), ...([[-9.6, 1.5, 3.9, '#b9c7d2'], [-7.7, 1.7, 3.0, '#d8c4a8'], [-5.4, 1.4, 4.5, '#a9bccb'], [-0.2, 1.5, 4.1, '#c3cbd1'], [1.7, 1.7, 3.3, '#dcc7b0'], [4.6, 1.5, 4.8, '#b4c4cf'], [9.5, 1.4, 3.6, '#cfd6da']] as const).flatMap(([x, w, h, c]) => A.geser(U.gedung(w, h, c), [x, 0.03, -3.4])), ...[-5.3, 0.1, 5.1, 10].flatMap((x) => A.geser(A.pohon(), [x - 0.15, 0.03, 0.6], 0.72))]} />
    <group position={[-7.7, 0.04, -0.9]} scale={1.2}><Diam n="toko" b={U.toko} m={DOF} /></group><Orang n="toko" o={{ baju: '#f2b52d', celana: '#4a4f58', celemek: '#2f9468' }} at={[-6.7, 0.04, 0.9]} />
    <group position={[-2.7, 0.04, -0.9]} scale={1.15}><Diam n="sekolah" b={U.sekolah} m={DOF} /></group><group position={[-4.4, 0.04, 0.8]} scale={1.05}><Diam n="bendera" b={() => U.bendera()} m={A.DUASISI} /></group>
    <Orang n="guru" o={{ baju: '#6b2f1f', celana: '#33383e', motif: U.motifBatik(), tangan: [[-0.25, 0.5, 0.07], [0.34, 1.05, 0.14]] }} at={[-3.2, 0.04, 0.9]} s={1.1} /><Orang n="murid1" o={{ baju: '#ffffff', celana: '#c9252b' }} at={[-2.1, 0.04, 1.1]} ry={-0.5} s={0.8} fase={1} /><Orang n="murid2" o={{ baju: '#ffffff', celana: '#c9252b', rok: true }} at={[-1.4, 0.04, 1.0]} ry={-0.6} s={0.78} fase={2} />
    <group position={[2.7, 0.04, -0.9]} scale={1.2}><Diam n="klinik" b={U.klinik} m={DOF} /></group><Orang n="dokter" o={{ baju: '#5fb6a6', celana: '#33383e', jas: true, topi: 'jilbab', warnaTopi: '#8fcfc3' }} at={[2.0, 0.04, 1.0]} /><Orang n="pasien" o={{ baju: '#d98324', celana: '#4a4f58' }} at={[3.3, 0.04, 1.1]} ry={-0.9} s={0.85} fase={2} />
    <group position={[7.6, 0.04, -0.9]} scale={1.05}><Diam n="pabrik" b={A.pabrikBadan} m={DOF} /></group><group position={[9.0, 0.04, -1.9]}><Diam n="cerobong" b={() => A.cerobong(2.9)} m={DOF} /><Butir n={12} m={ASAP_MUDA} r={0.32} lama={3} on kembang jalur={naik([0, 2.95, 0], 1.1, 0.08, 0.4, 0.3)} /></group><Orang n="pabrik" o={{ baju: '#3f78c2', celana: '#26304a', topi: 'helm', tangan: [[-0.14, 0.72, 0.26], [0.14, 0.72, 0.26]] }} at={[7.0, 0.04, 1.0]} /><group position={[8.2, 0.04, 1.0]} scale={1.1}><Diam n="baju-pabrik" b={U.bajuBatik} m={DOF} /></group>
    <Jalan x0={-7} z={3.32} v={1.5}><Diam n="bus" b={A.bus} /></Jalan><Jalan x0={1} z={3.32} v={1.5}><Diam n="mobil-k" b={() => A.mobilKecil('#d9483f')} /></Jalan><Jalan x0={6} z={2.68} v={-1.8}><Diam n="mobil-k2" b={() => A.mobilKecil('#3b78c9')} /></Jalan><Jalan x0={-4} z={2.68} v={-1.8}><Diam n="antar" b={U.mobilAntar} /></Jalan>
  </>
);
const ISI: Record<BentangId, React.FC> = { pantai: Pantai, rendah: Rendah, tinggi: Tinggi, kota: Kota };
export const BentangScene: React.FC = () => {
  const { id, pilih } = bentang.use((s) => s);
  const Isi = ISI[id];
  return (
    <Ruang bingkai={{ w: 23.6, h: 9.9, at: [0, 1.6, 0.3], iso: [0, 9.2, 17], tepat: [0, 2.6, 18] }}>
      <Hidup />
      <Kertas w={22.4} d={10.9} z={0.55} bawah judul={BENTANG[id].nama} catatan="Ketuk satu tempat untuk mengenal pekerjaannya" />
      <Baki w={W + 0.4} d={D + 0.4} />
      <group position={[0, 0.3, 0]}>
        <Timbul key={id}><Isi /></Timbul>
        {BENTANG[id].isi.map((t) => {
          const l = LETAK[id][t.id];
          const on = pilih === t.id;
          return (
            <group key={`${id}${t.id}`}>
              {on && <mesh position={[l.at[0], 0.07, l.at[1]]} rotation-x={-Math.PI / 2} renderOrder={1}><planeGeometry args={[l.w, l.d]} /><meshBasicMaterial color="#ffd766" transparent opacity={0.32} depthWrite={false} toneMapped={false} /></mesh>}
              <mesh position={[l.at[0], 0.8, l.at[1]]} visible={false} {...ketukan(() => pilihTempat(t.id))}><boxGeometry args={[l.w, 1.6, l.d]} /></mesh>
              <Tanda at={l.tanda} kecil={!on} kuat={on}>{on ? `${t.siapa}: ${USAHA[t.usaha].nama}` : t.nama}</Tanda>
            </group>
          );
        })}
      </group>
    </Ruang>
  );
};

/* ------------------------------------------------- production → distribution → consumption */
const SX: Record<Tahap, number> = { produksi: -7, distribusi: 0, konsumsi: 7 };
const SZ = -1.9;
const ROAD = 1.75;
const BARANG: Record<KomoditasId, { b: () => THREE.BufferGeometry[]; s: number }> = { beras: { b: U.karung, s: 1.1 }, ikan: { b: U.keranjangIkan, s: 1.35 }, teh: { b: () => U.peti(), s: 1.15 }, batik: { b: U.bajuBatik, s: 0.95 } };
const KENDARAAN: Record<KomoditasId, { b: () => THREE.BufferGeometry[]; s: number; bak: V3; terbuka?: boolean }> = { beras: { b: U.trukBak, s: 1.25, bak: [-0.35, 0.44, 0], terbuka: true }, ikan: { b: U.trukEs, s: 1.25, bak: [-0.35, 0.95, 0] }, teh: { b: U.kapalBarang, s: 0.95, bak: [0, 0.75, 0] }, batik: { b: U.mobilAntar, s: 1.25, bak: [-0.3, 0.8, 0] } };
const Hasil: React.FC<{ k: KomoditasId }> = ({ k }) =>
  k === 'beras' ? <><Diam n="r-sawah" m={A.DUASISI} b={() => A.geser(U.petakSawah(3.3, 1.8, 6, 3, 0.85), [0, 0.02, -0.75])} /><Orang n="r-tani" o={{ baju: '#3f8a4c', celana: '#5a4a3a', topi: 'caping', tangan: [[-0.14, 0.62, 0.28], [0.14, 0.62, 0.28]] }} at={[-1.45, 0.03, 0.6]} ry={0.4} s={1.2} /></>
  : k === 'ikan' ? <><Diam n="r-laut" m={DOF} b={() => [part(silinder(2.35, 2.35, 0.06, 60), (v) => (v.z > 0.55 ? '#f0dfb2' : '#58b0d8'), { p: [0, 0.02, 0] }), part(kotak(3.9, 0.09, 0.14, 0.04), '#ffffff', { p: [0, 0.03, 0.42] })]} /><Ayun at={[0, 0.12, -0.75]} s={1.3} a={0.05} v={1.5} naik={0.03}><Diam n="jukung1" b={() => U.jukung()} /><group position={[-0.25, 0.12, 0]} scale={0.8}><Diam n="orang-r-nel" m={DOF} b={() => U.sosok({ baju: '#d98324', celana: '#4a5a6a', topi: 'caping', tangan: [[-0.3, 1.15, 0.12], [0.3, 1.15, 0.12]] })} /></group></Ayun></>
  : k === 'teh' ? <><Diam n="r-teh" m={DOF} b={() => [part(kotak(3.4, 0.3, 1.3, 0.06), '#8a6a45', { p: [0, 0.14, -0.95] }), ...A.geser(U.barisTeh(3.2, 2, 0.55, 0), [0, 0.28, -0.65]), ...A.geser(U.barisTeh(2.2, 1, 0.5, 0), [0.6, 0, 0.05])]} /><Orang n="r-petik" o={{ baju: '#c86ba0', celana: '#4a4f58', topi: 'caping', rok: true, tangan: [[-0.14, 0.62, 0.28], [0.14, 0.62, 0.28]] }} at={[-1.4, 0.03, 0.5]} ry={1.1} s={1.2} /></>
  : <><group position={[0.35, 0.03, -0.75]} scale={1.6}><Diam n="r-kain" b={U.gawangan} m={A.DUASISI} /></group><group position={[1.55, 0.03, 0.15]} scale={1.3}><Diam n="r-kompor" b={U.kompor} m={DOF} /></group><Orang n="r-batik" o={{ baju: '#6b2f1f', celana: '#26304a', topi: 'jilbab', warnaTopi: '#e6b55a', rok: true, motif: U.motifBatik(), tangan: [[-0.2, 0.7, 0.24], [0.12, 0.9, 0.3]] }} at={[-1.25, 0.03, 0.15]} ry={2.2} s={1.2} /></>;
const Pakai: React.FC<{ k: KomoditasId; girang: boolean }> = ({ k, girang }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05);
    g.current!.children.forEach((c, i) => void (c.position.y = girang ? 0.26 * Math.abs(Math.sin(t.current * 5.2 + i * 0.7)) : 0));
  });
  const batik = k === 'batik' ? U.motifBatik() : undefined;
  const baju = (c: string) => (batik ? { baju: '#6b2f1f', motif: batik } : { baju: c });
  return (
    <>
      <group position={[0, 0.03, -0.35]} scale={1.15}><Diam n={`meja-${k}`} m={DOF} b={() => U.mejaMakan(k === 'beras' ? 'nasi' : k)} /></group>
      <group ref={g}>
        <group><Orang n={`ayah${k}`} o={{ ...baju('#3f78c2'), celana: '#33383e' }} at={[-1.05, 0.03, -1.1]} ry={0.6} s={1.25} /></group>
        <group><Orang n={`ibu${k}`} o={{ ...baju('#c86ba0'), celana: '#5a4a6a', topi: 'jilbab', warnaTopi: '#f0cfdf', rok: true }} at={[1.05, 0.03, -1.1]} ry={-0.6} s={1.2} fase={1} /></group>
        <group><Orang n={`anak${k}`} o={{ ...baju('#f2b52d'), celana: '#c9452f' }} at={[1.35, 0.03, 0.45]} ry={-0.9} s={0.88} fase={2} /></group>
      </group>
    </>
  );
};
const Keping: React.FC<{ t: Tahap; k: KomoditasId; at: V3; pegangan: boolean }> = ({ t, k, at, pegangan }) => {
  const g = useRef<THREE.Group>(null);
  const p = useRef({ x: at[0], y: at[1], z: at[2] });
  const seret = useSeret(0.6, (x, z, geser) => {
    if (!geser) return pegang(t);
    if (z > 1.4) return;
    pasang(t, x < -3.5 ? 'produksi' : x > 3.5 ? 'konsumsi' : 'distribusi');
  });
  useLaju((dt) => {
    const q = p.current;
    const ke = seret.pos ? [seret.pos.x, 0.6, seret.pos.z] : [at[0], at[1] + (pegangan ? 0.35 : 0), at[2]];
    const v = seret.pos ? 30 : 9;
    q.x = dekat(q.x, ke[0], dt, v);
    q.y = dekat(q.y, ke[1], dt, 11);
    q.z = dekat(q.z, ke[2], dt, v);
    g.current!.position.set(q.x, q.y, q.z);
    return q.x !== ke[0] || q.y !== ke[1] || q.z !== ke[2];
  }, [...at, pegangan, seret.pos?.x, seret.pos?.z]);
  const kd = KENDARAAN[k];
  return (
    <group ref={g} position={at}>
      <mesh position={[0, 0.05, 0]} castShadow receiveShadow><cylinderGeometry args={[1.05, 1.08, 0.1, 48]} /><meshStandardMaterial color={pegangan ? '#fff3c4' : '#ffffff'} roughness={0.85} /></mesh>
      <group position={[0, 0.1, 0]}>
        {t === 'distribusi' ? <group scale={kd.s * (k === 'teh' ? 0.6 : 0.72)} rotation-y={0.35} position={[0, k === 'teh' ? 0.1 : 0, 0]}><Diam n={`kendaraan-${k}`} b={kd.b} m={HALUS} /></group> : <group scale={0.4} position={[0, 0, 0.05]}>{t === 'produksi' ? <Hasil k={k} /> : <Pakai k={k} girang={false} />}</group>}
      </group>
      <mesh position={[0, 0.5, 0]} visible={false} onPointerDown={(e) => seret.mulai(e as never)} onPointerOver={() => void (document.body.style.cursor = 'pointer')} onPointerOut={() => void (document.body.style.cursor = '')}><cylinderGeometry args={[1.15, 1.15, 1.1, 20]} /></mesh>
      {!seret.pos && <Tanda at={[0, 0, 1.3]} kecil kuat={pegangan}>{KOMODITAS[k].tahap[t].siapa}</Tanda>}
    </group>
  );
};
/* the journey, in seconds: vehicle to the start, loading, driving, unloading, back home */
const T = { ambil: 1.3, muat: 3.2, jalan: 6.6, bongkar: 8.6, pulang: 9.8 };
const lompat = (a: V3, b: V3, u: number, h: number, o: THREE.Vector3) => { const e = halus(u); return o.set(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e + h * Math.sin(Math.PI * e), a[2] + (b[2] - a[2]) * e); };
const V = new THREE.Vector3();
export const RantaiScene: React.FC = () => {
  const { id, isi, kini, jalan, langkah, selesai } = rantai.use((s) => s);
  const ada = isi[id];
  const w = useRef(-1);
  const mobil = useRef<THREE.Group>(null);
  const barang = useRef<Array<THREE.Group | null>>([]);
  const k = KENDARAAN[id];
  const sampai = selesai.includes(id);
  const rumah: V3 = [0, 0.36 + (id === 'teh' ? 0.12 : 0), SZ];
  const [awal, akhir]: V3[] = [[SX.produksi + 0.4, 0.09 + (id === 'teh' ? 0.12 : 0), ROAD], [SX.konsumsi - 0.4, 0.09 + (id === 'teh' ? 0.12 : 0), ROAD]];
  const detak = (dt: number) => {
    w.current = jalan ? Math.max(0, w.current) + dt : -1;
    const t = w.current;
    const m = mobil.current;
    if (m) {
      if (t < 0) V.set(...rumah);
      else if (t < T.ambil) lompat(rumah, awal, t / T.ambil, 1.7, V);
      else if (t < T.muat) V.set(...awal);
      else if (t < T.jalan) { const u = halus((t - T.muat) / (T.jalan - T.muat)); V.set(awal[0] + (akhir[0] - awal[0]) * u, awal[1] + (id === 'teh' ? 0.05 * Math.sin(t * 4) : 0.012 * Math.sin(t * 40)), ROAD); }
      else if (t < T.bongkar) V.set(...akhir);
      else lompat(akhir, rumah, (t - T.bongkar) / (T.pulang - T.bongkar), 1.7, V);
      m.position.copy(V);
      m.rotation.z = id === 'teh' && t > T.muat && t < T.jalan ? 0.04 * Math.sin(t * 3) : 0;
    }
    barang.current.forEach((g, i) => {
      if (!g) return;
      const a: V3 = [SX.produksi + (i - 1) * 0.72 + 0.35, 0.37, SZ + 1.55 - Math.abs(i - 1) * 0.12];
      const b: V3 = [SX.konsumsi + (i - 1) * 0.72 - 0.35, 0.37, SZ + 1.72 - Math.abs(i - 1) * 0.12];
      const kv = m?.position ?? V;
      const c: V3 = [kv.x + (k.bak[0] + (i - 1) * 0.42) * k.s, kv.y + k.bak[1] * k.s, kv.z + k.bak[2]];
      const [t0, t1] = [T.ambil + 0.15 + i * 0.42, T.jalan + 0.15 + i * 0.42];
      let s = 1;
      if (t < 0) V.set(...(sampai ? b : a));
      else if (t < t0) V.set(...a);
      else if (t < t0 + 0.75) { const u = (t - t0) / 0.75; lompat(a, c, u, 1.3, V); if (!k.terbuka) s = 1 - halus((u - 0.6) / 0.4); }
      else if (t < t1) { V.set(...c); if (!k.terbuka) s = 0; }
      else { const u = Math.min(1, (t - t1) / 0.75); lompat(c, b, u, 1.3, V); if (!k.terbuka) s = halus(u / 0.35); }
      g.position.copy(V);
      g.scale.setScalar(Math.max(0.001, s) * BARANG[id].s);
    });
    if (jalan) {
      langkahRantai(t < T.muat ? 1 : t < T.jalan ? 2 : 3);
      if (t > T.pulang) rantaiSelesai();
    }
    return jalan;
  };
  return (
    <Ruang bingkai={{ w: 23, h: 10.4, at: [0, 1.4, 0.8], iso: [0, 9.6, 15.6], tepat: [0, 3, 18] }}>
      <Hidup />
      <Detak f={detak} d={[id, jalan, sampai, ada.length]} />
      <Kertas w={21.8} d={11.3} z={0.95} bawah judul={`Perjalanan ${KOMODITAS[id].nama}`} catatan={ada.length < 3 ? 'Seret tiap keping ke piring yang cocok' : 'Tekan Jalankan untuk melihat perjalanannya'} />
      <Diam key={id === 'teh' ? 'air' : 'aspal'} n={id === 'teh' ? 'jalur-laut' : 'jalur-jalan'} m={DOF} b={() => id === 'teh' ? [part(kotak(19.4, 0.05, 1.5, 0.02), (v) => gradasi('#4ba4d2', '#7cc4e6', 0.5 + 0.5 * Math.sin(v.x * 5)), { p: [0, 0.06, ROAD] })] : [part(kotak(19.4, 0.05, 1.5, 0.02), '#6a7078', { p: [0, 0.06, ROAD] }), ...Array.from({ length: 13 }, (_, i) => part(kotak(0.7, 0.055, 0.06, 0.01), '#f4f1e8', { p: [-8.8 + i * 1.47, 0.06, ROAD + 0.55] }))]} />
      {TAHAP_ID.map((t, i) => {
        const on = ada.includes(t);
        const nyala = langkah === i + 1;
        return (
          <group key={t} position={[SX[t], 0.04, SZ]}>
            <group {...ketukan(() => { const q = rantai.get().kini; if (q) pasang(q, t); })}>
              <Piring r={2.55} />
              <mesh position={[0, 0.305, 0]} receiveShadow><cylinderGeometry args={[2.38, 2.38, 0.02, 60]} /><meshStandardMaterial color={on ? '#dcebc6' : '#fbfaf6'} emissive={TAHAP[t].warna} emissiveIntensity={nyala ? 0.28 : kini && !on ? 0.12 : 0} roughness={0.95} /></mesh>
              {!on && <Angka n={i + 1} x={0} y={0.33} z={0} s={1.5} />}
            </group>
            <group position={[0, 0.31, 0]}>{on && t !== 'distribusi' && <Timbul key={id}>{t === 'produksi' ? <Hasil k={id} /> : <Pakai k={id} girang={(jalan && langkah === 3) || (sampai && !jalan)} />}</Timbul>}</group>
            {i < 2 && <Diam n="panah-rantai" b={() => [part(kotak(0.75, 0.05, 0.16, 0.02), '#8b949c', { p: [3.35, 0.03, 0] }), part(new THREE.ConeGeometry(0.24, 0.42, 3), '#8b949c', { p: [3.86, 0.03, 0], r: [0, 0, -Math.PI / 2], s: [1, 1, 0.2] })]} />}
            <Tanda at={[0, 3.1, -1.4]} kuat={nyala} warna={nyala ? undefined : TAHAP[t].tinta}>{nyala || !on ? `${TAHAP[t].nama}: ${TAHAP[t].arti}` : TAHAP[t].nama}</Tanda>
          </group>
        );
      })}
      {ada.includes('distribusi') && <group key={`k${id}`} ref={mobil} position={rumah}><Timbul><group scale={k.s}><Diam n={`kendaraan-${id}`} b={k.b} m={HALUS} /></group></Timbul></group>}
      {ada.includes('produksi') && [0, 1, 2].map((i) => <group key={`${id}${i}`} ref={(g) => void (barang.current[i] = g)}><Diam n={`barang-${id}`} b={BARANG[id].b} m={DOF} /></group>)}
      {ACAK[id].filter((t) => !ada.includes(t)).map((t, i, a) => <Keping key={`${id}${t}`} t={t} k={id} at={[(i - (a.length - 1) / 2) * 3.6, 0.05, 3.75]} pegangan={kini === t} />)}
    </Ruang>
  );
};
