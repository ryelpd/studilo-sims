import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { KebiasaanId } from '../../math/napas';
import { Diam, sinar } from './alat';
import type { Jam } from './adegan';
import { batang, bola, cincin, gradasi, kotak, lekuk, part, pindah, putar, silinder, type Geo, type V3 } from './model';
import { Pentas, type Lakon } from './panggung';
import { Butir } from './patung';
import { berlari, dengar, duduk, lelah, santai, tahan, type Laku } from './laku';
import { daunJendela, kaca, kusen, pemandangan, potTanah } from './ruangan';
import { mobilBesar, gawai, kursiKayu } from './alatan';
import { ayam, gelas, meja, nasi, piring, sayur } from './perabot';
import { pohonMini } from './pohon';

/* Six small stages, each with a risky and a healthy way (k = 0 → 1). */

export const LEBAR_KIOS = 3.4;
const alas = (c: string, d: string) => (): Geo => [part(kotak(LEBAR_KIOS, 0.26, 2.5, 0.12), d, { p: [0, -0.15, 0] }), part(kotak(LEBAR_KIOS - 0.16, 0.05, 2.34, 0.024), c, { p: [0, -0.02, 0] })];
const layar = (a: string, b: string) => (): Geo => [part(kotak(LEBAR_KIOS, 2.7, 0.1, 0.04), (v) => gradasi(a, b, v.y / 2.7 + 0.5), { p: [0, 1.3, -1.18] })];
const masker = (): Geo => [part(bola(26, 18), '#e8f4fb', { p: [0, 0, 0], s: [0.25, 0.17, 0.16] }), ...[-0.05, 0, 0.05].map((y) => part(kotak(0.36, 0.008, 0.01, 0.003), '#a9cfe4', { p: [0, y, 0.152] })), ...[-1, 1].flatMap((k) => [0.07, -0.07].flatMap((y) => lekuk([[k * 0.22, y, 0.03], [k * 0.36, y * 0.8, -0.14], [k * 0.44, y * 0.3, -0.34]], 0.01, '#ffffff', 12)))];
const lintasan = (): Geo => [part(kotak(3.1, 0.02, 1.3, 0.008), '#d9694a', { p: [0, 0.012, 0.25] }), ...[-0.35, 0.25, 0.85].map((z) => part(kotak(3.1, 0.024, 0.04, 0.006), '#ffffff', { p: [0, 0.014, z] }))];
const jalanAspal = (): Geo => [part(kotak(3.2, 0.02, 1.0, 0.008), '#6b7280', { p: [0, 0.012, -0.55] }), ...[-1.1, 0, 1.1].map((x) => part(kotak(0.5, 0.024, 0.06, 0.006), '#ffffff', { p: [x, 0.014, -0.55] }))];
const tungku = (): Geo => [part(putar([[0, 0], [0.4, 0], [0.42, 0.7], [0.45, 0.72], [0.38, 0.72], [0.36, 0.5], [0, 0.5]], 32), (v) => (v.y > 0.48 && Math.hypot(v.x, v.z) < 0.37 ? '#3a2a22' : Math.abs(v.y - 0.35) < 0.05 ? '#5f6875' : '#7a8594')), ...Array.from({ length: 7 }, (_, i) => part(kotak(0.24, 0.05, 0.2, 0.02), ['#e9dcc0', '#8a5a2c', '#d8cfc0'][i % 3], { p: [Math.cos(i * 2.4) * 0.18, 0.58 + (i % 3) * 0.04, Math.sin(i * 2.4) * 0.18], r: [i, i * 2, 0.3] }))];
const api = (): Geo => [0, 1, 2, 3, 4].map((i) => part(putar([[0, 0], [0.1, 0.05], [0.09, 0.18], [0.03, 0.36], [0, 0.44]], 12), i % 2 ? '#ffd23f' : '#ff8a2c', { p: [Math.cos(i * 1.3) * 0.14, 0.6, Math.sin(i * 1.3) * 0.14], s: 0.8 + 0.1 * (i % 3) }));
const larangan = (): Geo => [...batang([0, 0, 0], [0, 1.7, 0], 0.04, '#a8733c'), part(silinder(0.4, 0.4, 0.05, 44), '#ffffff', { p: [0, 1.75, 0.03], r: [Math.PI / 2, 0, 0] }), part(cincin(0.38, 0.05, 44), '#e2483d', { p: [0, 1.75, 0.06] }), part(kotak(0.4, 0.09, 0.04, 0.015), '#ffffff', { p: [0.03, 1.75, 0.08] }), part(kotak(0.4, 0.075, 0.05, 0.015), (v) => (v.x < -0.1 ? '#e8a04a' : '#e6ebf0'), { p: [0, 1.75, 0.08] }), part(kotak(0.72, 0.07, 0.03, 0.01), '#e2483d', { p: [0, 1.75, 0.12], r: [0, 0, -Math.PI / 4] })];
const [JW, JH] = [1.5, 1.35];
const tanaman = (): Geo => [...potTanah(), ...pindah(pohonMini(0.5), { p: [0, 0.44, 0] })];
const keripik = (): Geo => [part(kotak(0.3, 0.44, 0.13, 0.05), (v) => (v.y > 0.12 ? '#ffd23f' : '#e2483d'), { p: [0, 0.22, 0], r: [-0.12, 0, 0.05] }), ...[0, 1, 2].map((i) => part(silinder(0.07, 0.07, 0.014, 16), '#f3c04a', { p: [0.24 + i * 0.1, 0.02 + i * 0.008, 0.12 - (i % 2) * 0.1], r: [0.12, 0, 0.1] }))];
const buah = (): Geo => [part(putar([[0, 0], [0.16, 0], [0.32, 0.13], [0.34, 0.15], [0.3, 0.15], [0.14, 0.03], [0, 0.03]], 34), '#c98a52'), ...[['#e2483d', -0.12, 0.17, 0.05], ['#f28b30', 0.1, 0.18, 0.08], ['#8fc768', 0.0, 0.2, -0.1], ['#e2483d', 0.14, 0.2, -0.08], ['#f28b30', -0.02, 0.29, 0.02]].map(([c, x, y, z]) => part(bola(20, 14), c as string, { p: [x, y, z] as V3, s: 0.105 })), ...lekuk([[-0.22, 0.24, 0.02], [-0.1, 0.33, 0.12], [0.08, 0.33, 0.17], [0.2, 0.24, 0.15]], 0.045, '#ffd23f', 18)];
const isiPiring = (): Geo => [...piring(0.36), ...pindah(nasi(0.13), { p: [-0.14, 0.05, 0.02] }), ...pindah(ayam(), { p: [0.13, 0.05, 0.09] }), ...pindah(sayur(), { p: [0.08, 0.05, -0.12] })];
const wastafel = (): Geo => [
  part(putar([[0, 0], [0.16, 0], [0.09, 0.1], [0.08, 0.46], [0.14, 0.52]], 28), '#f4f8fa'), part(putar([[0.1, 0.5], [0.3, 0.56], [0.36, 0.68], [0.37, 0.7], [0.33, 0.69], [0.26, 0.6], [0, 0.57]], 40), (v) => (v.y < 0.61 && Math.hypot(v.x, v.z) < 0.26 ? '#cfeaf4' : '#ffffff')),
  ...lekuk([[0, 0.68, -0.31], [0, 0.9, -0.31], [0, 0.93, -0.2], [0, 0.86, -0.13]], 0.026, '#c5ccd1'), part(silinder(0.016, 0.02, 0.24, 10), '#8fd4f0', { p: [0, 0.73, -0.12] }),
];
const { sin } = Math;
/** 0…1: how strong the cough is at this moment. */
const batuk = (t: number) => Math.max(0, sin((t % 2.4) * 5.2)) * (t % 2.4 < 1.2 ? 1 : 0);
const batukBebas: Laku = (t, f = 0) => ({ ...santai(t, f), condong: 0.1 + 0.2 * batuk(t), tangan: [[0.42, 1.04, 0.12], [-0.42, 1.04, 0.12]], raut: batuk(t) > 0.1 ? 'kuat' : 'sedih', mata: batuk(t) > 0.1 ? 0.15 : 1 });
const batukTutup: Laku = (t, f = 0) => ({ ...santai(t, f), condong: 0.1 + 0.16 * batuk(t), tunduk: 0.18, tangan: [[0.42, 1.04, 0.12], [0.2, 1.84 - 0.03 * batuk(t), 0.42]], siku: [[0.5, -0.6, -0.5], [-0.9, 0.1, 0.6]], mata: batuk(t) > 0.1 ? 0.15 : 1 });
const cuciTangan: Laku = (t, f = 0) => ({ ...santai(t, f), condong: 0.18, tangan: [[0.06 + 0.03 * sin(t * 7), 1.16, 0.6], [-0.06 - 0.03 * sin(t * 7), 1.19, 0.6]], siku: [[0.8, -0.4, -0.2], [-0.8, -0.4, -0.2]], tunduk: 0.24, raut: 'senang' });
const hirup: Laku = (t, f = 0) => ({ ...santai(t, f), condong: -0.05 - 0.03 * sin(t * 1.7), tangan: [[0.62, 1.28 + 0.06 * sin(t * 1.7), 0.05], [-0.62, 1.28 + 0.06 * sin(t * 1.7), 0.05]], raut: 'senang' });
const makan: Laku = (t, f = 0) => ({ ...santai(t, f), tangan: [[0.36, 1.12, 0.42], [-0.2, 1.3 + 0.22 * Math.max(0, sin(t * 1.8)), 0.46]], raut: 'senang' });
const lesu: Laku = (t, f = 0) => ({ ...dengar(t, f), raut: 'sedih', tunduk: 0.2 });

const LAKON: Record<KebiasaanId, Lakon> = {
  olahraga: { orang: [{ siapa: 'nisa', a: { x: 0, z: -0.25, yaw: 0.25, laku: duduk(0.72, { tangan: [[0.13, 1.06, 0.42], [-0.13, 1.06, 0.42]], tunduk: 0.24 }) }, b: { x: 0, z: 0.3, yaw: 0.9, laku: berlari }, pegang: [{ n: 'kb-gawai', b: gawai, cara: 'dua', di: 'a', s: 0.8 }] }], barang: [{ n: 'kb-kursi', b: () => kursiKayu('#5aa9a5'), a: { p: [0, 0, -0.35], r: [0, 0.25, 0] }, b2: { p: [-1.1, 0, -0.7], r: [0, 0.5, 0] } }] },
  masker: { orang: [{ siapa: 'raka', a: { x: 0.45, z: 0.62, yaw: -0.2, laku: lelah }, b: { x: 0.45, z: 0.62, yaw: 0, laku: santai }, pegang: [{ n: 'kb-masker', b: masker, cara: 'kepala', p: [0, -0.14, 0.31], di: 'b' }] }], barang: [{ n: 'kb-mobil', b: mobilBesar('#e2653f'), a: { p: [-0.35, 0.02, -0.55], s: 0.72 } }] },
  asap: { orang: [{ siapa: 'nisa', a: { x: -0.1, z: 0.35, yaw: -0.5, laku: tahan }, b: { x: 1.05, z: 0.45, yaw: 0.1, laku: hirup } }], barang: [{ n: 'kb-tungku', b: tungku, a: { p: [-1.0, 0, -0.1] } }, { n: 'kb-api', b: api, a: { p: [-1.0, 0, -0.1] }, gerak: (t, _k, o) => o.scale.set(1, 1 + 0.16 * sin(t * 9), 1) }, { n: 'kb-larangan', b: larangan, a: null, b2: { p: [0.2, 0, -0.75] } }] },
  ventilasi: { orang: [{ siapa: 'raka', a: { x: 0.72, z: 0.45, yaw: -0.3, laku: lelah }, b: { x: 0.72, z: 0.45, yaw: -0.15, laku: hirup } }], barang: [{ n: 'kb-tanaman', b: tanaman, a: null, b2: { p: [-1.2, 0, 0.35], s: 0.95 } }] },
  gizi: { orang: [{ siapa: 'nisa', a: { x: 0, z: -0.45, laku: lesu }, b: { x: 0, z: -0.45, laku: makan } }], barang: [{ n: 'kb-meja', b: () => meja(2.4, 0.95, 0.66), a: { p: [0, 0, 0.35] } }, { n: 'kb-keripik', b: keripik, a: { p: [-0.1, 0.67, 0.4] }, b2: null }, { n: 'kb-piring', b: isiPiring, a: null, b2: { p: [0, 0.67, 0.42], s: 1.1 } }, { n: 'kb-buah', b: buah, a: null, b2: { p: [-0.78, 0.67, 0.32], s: 0.95 } }, { n: 'kb-air', b: () => gelas('#9ad8f2'), a: null, b2: { p: [0.72, 0.67, 0.45], s: 1.4 } }] },
  cuci: { orang: [{ siapa: 'raka', a: { x: -0.85, z: 0.35, yaw: 0.75, laku: batukBebas }, b: { x: -0.85, z: 0.35, yaw: 0.45, laku: batukTutup } }, { siapa: 'nisa', f: 1.3, a: { x: 0.8, z: 0.2, yaw: -0.8, laku: lesu }, b: { x: 0.75, z: -0.2, yaw: 0.35, laku: cuciTangan } }], barang: [{ n: 'kb-wastafel', b: wastafel, a: null, b2: { p: [0.94, 0, 0.32], r: [0, 0.35 + Math.PI, 0], s: 1.05 } }] },
};
const DASAR: Record<KebiasaanId, [[string, string], [string, string]]> = {
  olahraga: [['#e3f5ff', '#9ad3f0'], ['#93cb6e', '#5f9a45']], masker: [['#efe9df', '#c9c3b8'], ['#cfcac0', '#9a958b']], asap: [['#e8f3ea', '#b5d6bd'], ['#93cb6e', '#5f9a45']],
  ventilasi: [['#fdf0da', '#f3d9b0'], ['#d9a765', '#a8743f']], gizi: [['#fdeee6', '#f5cdb8'], ['#e8c79a', '#b9854f']], cuci: [['#e6f5f7', '#b3dce2'], ['#dfe9ee', '#9fb4bf']],
};
const ASAP = new THREE.MeshStandardMaterial({ color: '#8b8680', roughness: 1, transparent: true, opacity: 0.36, depthWrite: false });
const DEBU = new THREE.MeshStandardMaterial({ color: '#8a7a66', roughness: 1 });
const acak = (i: number) => { const v = Math.sin(i * 47.13 + 1) * 9731.31; return v - Math.floor(v); };
/** What floats in the air of a stage. */
const Melayang: React.FC<{ id: KebiasaanId; k: React.RefObject<number>; jam: Jam }> = ({ id, k, jam }) => {
  if (id === 'masker') return <Butir n={18} m={ASAP} di={(i, o) => { const u = (acak(i) + jam.current * 0.16) % 1; o.position.set(-1.1 + u * 2.6, 0.35 + u * 1.2 + 0.2 * sin(i + u * 6), -0.35 + u * 0.9 * acak(i + 3)); o.scale.setScalar((0.1 + 0.2 * u) * sin(u * Math.PI)); }} />;
  if (id === 'asap') return <Butir n={22} m={ASAP} di={(i, o) => { const u = (acak(i) + jam.current * 0.2) % 1; o.position.set(-1.0 + u * (1.3 - 1.0 * k.current) + 0.12 * sin(i * 2 + u * 7), 0.8 + u * 1.5, -0.1 + 0.3 * u * (acak(i + 5) - 0.2)); o.scale.setScalar((0.1 + 0.2 * u) * sin(u * Math.PI)); }} />;
  if (id === 'ventilasi') return <><Butir n={34} m={DEBU} di={(i, o) => { const t = jam.current * 0.22; o.position.set((acak(i) - 0.5) * 2.9 + 0.12 * sin(t + i), 0.4 + acak(i + 9) * 1.9 + 0.1 * sin(t * 1.7 + i * 2), -0.8 + acak(i + 4) * 1.7); o.scale.setScalar((0.018 + 0.018 * acak(i + 2)) * (1 - k.current)); }} /><Butir n={16} m={sinar('#58b7f0', 1.1, 0.8)} di={(i, o) => { const u = (acak(i) + jam.current * 0.3) % 1; o.position.set(-0.55 + 0.9 * (acak(i + 6) - 0.5) + u * 1.0, 1.75 - 0.35 * u + 0.08 * sin(u * 9 + i), -1.0 + u * 1.7); o.scale.set(0.035, 0.035, 0.035).multiplyScalar(k.current * sin(u * Math.PI)); }} /></>;
  if (id === 'cuci') return <Butir n={22} m={sinar('#8a63c9', 1.05)} di={(i, o) => { const t = jam.current - (i % 3) * 0.06; const u = ((t % 2.4) / 1.5) * (0.7 + 0.3 * acak(i)); if (u > 1) return; o.position.set(-0.62 + u * 1.35, 1.42 - 0.35 * u * u + (acak(i + 1) - 0.5) * 0.7 * u, 0.62 - 0.25 * u + (acak(i + 2) - 0.5) * 0.5 * u); o.scale.setScalar(0.032 * (1 - k.current) * Math.min(1, u * 8, (1 - u) * 5)); }} />;
  return null;
};
/** Window whose wings swing open. */
const Jendela: React.FC<{ k: React.RefObject<number> }> = ({ k }) => {
  const [a, b] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  useFrame(() => { a.current!.rotation.y = -1.9 * k.current; b.current!.rotation.y = 1.9 * k.current; });
  return (
    <group position={[-0.55, 1.62, -1.08]}>
      <Diam n="kb-luar" b={() => pemandangan(JW, JH)} position={[0, 0, -0.03]} /><Diam n="kb-kusen" b={() => kusen(JW, JH)} />
      <group ref={a} position={[-JW / 2, 0, 0.06]}><Diam n="kb-daun1" b={() => [...daunJendela(JW / 2, JH, 1), ...kaca(JW / 2, JH, 1)]} /></group>
      <group ref={b} position={[JW / 2, 0, 0.06]}><Diam n="kb-daun2" b={() => [...daunJendela(JW / 2, JH, -1), ...kaca(JW / 2, JH, -1)]} /></group>
    </group>
  );
};
export const Kios: React.FC<{ id: KebiasaanId; aktif: boolean; jam: Jam }> = ({ id, aktif, jam }) => {
  const k = useRef(aktif ? 1 : 0);
  useFrame((_, dt) => { const d = Math.min(dt, 0.05) / 0.9; k.current = aktif ? Math.min(1, k.current + d) : Math.max(0, k.current - d); });
  const [l, a] = DASAR[id];
  return (
    <group>
      <Diam n={`kb-alas-${id}`} b={alas(...a)} /><Diam n={`kb-layar-${id}`} b={layar(...l)} />
      {id === 'olahraga' && <><Diam n="kb-lintasan" b={lintasan} /><Diam n="kb-pohon" b={() => pohonMini(0.62)} position={[1.2, 0, -0.8]} /></>}
      {id === 'masker' && <Diam n="kb-aspal" b={jalanAspal} />}
      {id === 'asap' && <Diam n="kb-pohon" b={() => pohonMini(0.62)} position={[1.3, 0, -0.8]} />}
      {id === 'ventilasi' && <Jendela k={k} />}
      <Pentas lakon={LAKON[id]} jam={jam} k={k} />
      <Melayang id={id} k={k} jam={jam} />
    </group>
  );
};
