import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { KebiasaanId } from '../../math/darah';
import { Diam } from './alat';
import { Tokoh, type Jam } from './adegan';
import { batang, bola, gradasi, kotak, lekuk, part, pindah, putar, silinder, type Geo, type V3 } from './model';
import { Pentas, type Lakon } from './panggung';
import { Butir } from './alatlab';
import { berlari, dengar, duduk, santai, tahan, type Laku } from './laku';
import { rangkaBaru } from './orang';
import { G_ORANG, kedip } from './tokoh';
import { gawai } from './alatan';
import { ayam, gelas, meja, nasi, piring, ranjang, sayur } from './perabot';
import { sofa } from './ruangan';
import { pohonMini } from './pohon';

/* Seven small stages; k = 0 → 1 carries each from "not now" to the habit itself. */

export const LEBAR_KIOS = 3.4;
const alas = (c: string, d: string) => (): Geo => [part(kotak(LEBAR_KIOS, 0.26, 2.5, 0.12), d, { p: [0, -0.15, 0] }), part(kotak(LEBAR_KIOS - 0.16, 0.05, 2.34, 0.024), c, { p: [0, -0.02, 0] })];
const layar = (a: string, b: string) => (): Geo => [part(kotak(LEBAR_KIOS, 2.7, 0.1, 0.04), (v) => gradasi(a, b, v.y / 2.7 + 0.5), { p: [0, 1.3, -1.18] })];
const lintasan = (): Geo => [part(kotak(3.1, 0.02, 1.3, 0.008), '#d9694a', { p: [0, 0.012, 0.25] }), ...[-0.35, 0.25, 0.85].map((z) => part(kotak(3.1, 0.024, 0.04, 0.006), '#ffffff', { p: [0, 0.014, z] }))];
const buah = (): Geo => [part(putar([[0, 0], [0.16, 0], [0.32, 0.13], [0.34, 0.15], [0.3, 0.15], [0.14, 0.03], [0, 0.03]], 34), '#c98a52'), ...[['#e2483d', -0.12, 0.17, 0.05], ['#f28b30', 0.1, 0.18, 0.08], ['#8fc768', 0.0, 0.2, -0.1], ['#e2483d', 0.14, 0.2, -0.08], ['#f28b30', -0.02, 0.29, 0.02]].map(([c, x, y, z]) => part(bola(20, 14), c as string, { p: [x, y, z] as V3, s: 0.105 })), ...lekuk([[-0.22, 0.24, 0.02], [-0.1, 0.33, 0.12], [0.08, 0.33, 0.17], [0.2, 0.24, 0.15]], 0.045, '#ffd23f', 18)];
const isiPiring = (): Geo => [...piring(0.36), ...pindah(nasi(0.13), { p: [-0.14, 0.05, 0.02] }), ...pindah(ayam(), { p: [0.13, 0.05, 0.09] }), ...pindah(sayur(), { p: [0.08, 0.05, -0.12] })];
const burger = (): Geo => [part(putar([[0, 0], [0.19, 0], [0.21, 0.04], [0.2, 0.07], [0, 0.07]], 30), '#e0a052'), part(putar([[0, 0.07], [0.23, 0.07], [0.235, 0.09], [0.2, 0.1], [0, 0.1]], 30), '#7fbf4d'), part(silinder(0.205, 0.205, 0.05, 30), '#6b3b22', { p: [0, 0.12, 0] }), part(kotak(0.34, 0.016, 0.34, 0.006), '#ffcf4a', { p: [0, 0.152, 0], r: [0, 0.6, 0] }), part(putar([[0, 0.16], [0.215, 0.16], [0.215, 0.2], [0.16, 0.28], [0.07, 0.315], [0, 0.32]], 30), '#dd9641'), ...Array.from({ length: 9 }, (_, i) => part(bola(8, 6), '#fff0cf', { p: [Math.cos(i * 2.4) * (0.04 + 0.013 * i), 0.312 - 0.0062 * i, Math.sin(i * 2.4) * (0.04 + 0.013 * i)], s: [0.014, 0.008, 0.01] }))];
const kentang = (): Geo => [part(new THREE.CylinderGeometry(0.15, 0.11, 0.24, 4), '#e2483d', { p: [0, 0.12, 0], r: [0, Math.PI / 4, 0], s: [1, 1, 0.6] }), ...Array.from({ length: 10 }, (_, i) => part(kotak(0.03, 0.26, 0.03, 0.008), i % 2 ? '#ffd45c' : '#f3bd3a', { p: [-0.09 + (i % 5) * 0.045, 0.27 + 0.03 * Math.sin(i * 2.1), i < 5 ? 0.025 : -0.025], r: [0, 0, 0.14 * Math.sin(i * 1.7)] }))];
const garam = (): Geo => [part(putar([[0, 0], [0.075, 0], [0.08, 0.03], [0.06, 0.18], [0.058, 0.2], [0, 0.2]], 24), '#f4f8fb'), part(putar([[0.06, 0.19], [0.066, 0.2], [0.06, 0.25], [0.03, 0.275], [0, 0.28]], 24), '#9aa6b4')];
const teko = (): Geo => [part(putar([[0, 0], [0.17, 0], [0.2, 0.05], [0.17, 0.3], [0.13, 0.42], [0.15, 0.5], [0.13, 0.5], [0.11, 0.42], [0, 0.4]], 32), (v) => (v.y < 0.34 ? '#8fd4f0' : '#dff1f8')), ...lekuk([[0.16, 0.42, 0], [0.31, 0.38, 0], [0.31, 0.2, 0], [0.19, 0.12, 0]], 0.02, '#cfe6f0', 20)];
const asbak = (): Geo => [...pindah([...batang([0, 0, 0], [0, 0.6, 0], 0.05, '#8a5a2c'), part(silinder(0.36, 0.36, 0.05, 36), '#a8743f', { p: [0, 0.62, 0] }), part(silinder(0.22, 0.24, 0.04, 30), '#8a5a2c', { p: [0, 0.02, 0] })], {}), part(putar([[0, 0.65], [0.17, 0.65], [0.2, 0.73], [0.17, 0.73], [0.14, 0.68], [0, 0.68]], 30), '#7d8896'), part(silinder(0.02, 0.02, 0.2, 14), (v) => (v.y > 0.092 ? '#ff6a2c' : v.y < -0.03 ? '#e8a04a' : '#ffffff'), { p: [0.12, 0.76, 0.02], r: [0, 0, 1.15] })];
const selimut = (): Geo => [part(kotak(1.36, 0.36, 1.12, 0.16), (v) => (Math.sin(v.x * 16) > 0.2 ? '#6fa8dc' : '#8bbce8'), { p: [0.32, 0.74, 0] }), part(kotak(0.16, 0.38, 1.13, 0.07), '#ffffff', { p: [-0.34, 0.75, 0] })];
const bulan = (): Geo => [part(bola(26, 18), '#ffe9a8', { s: 0.24 }), ...[[-0.9, 0.2], [-0.5, -0.2], [0.55, 0.25], [-1.4, -0.1]].map(([x, y]) => part(bola(8, 6), '#fff3c4', { p: [x, y, 0], s: 0.035 }))];
const { sin } = Math;
const makan: Laku = (t, f = 0) => ({ ...santai(t, f), tangan: [[0.36, 1.12, 0.42], [-0.2, 1.3 + 0.22 * Math.max(0, sin(t * 1.8)), 0.46]], raut: 'senang' });
const lesu: Laku = (t, f = 0) => ({ ...dengar(t, f), raut: 'biasa', tunduk: 0.12 });
const minum: Laku = (t, f = 0) => { const k = Math.max(0, sin(t * 1.5)); return { ...santai(t, f), tangan: [[0.42, 1.04, 0.1], [-0.1 - 0.12 * (1 - k), 1.44 + 0.26 * k, 0.46]], siku: [[0.5, -0.3, -1], [-1, -0.4, 0]], jari: ['buka', 'kepal'], tunduk: -0.1 * k, raut: 'senang' }; };
const hirup: Laku = (t, f = 0) => ({ ...santai(t, f), condong: -0.05 - 0.03 * sin(t * 1.7), tangan: [[0.62, 1.28 + 0.06 * sin(t * 1.7), 0.05], [-0.62, 1.28 + 0.06 * sin(t * 1.7), 0.05]], raut: 'senang' });
const MEJA = { n: 'kb-meja', b: () => meja(2.4, 0.95, 0.66), a: { p: [0, 0, 0.35] as V3 } };
const LAKON: Record<Exclude<KebiasaanId, 'tidur'>, Lakon> = {
  olahraga: { orang: [{ siapa: 'raka', a: { x: -0.3, z: 0.3, yaw: 0.2, laku: santai }, b: { x: 0, z: 0.3, yaw: 0.9, laku: berlari } }] },
  sayur: { orang: [{ siapa: 'nisa', a: { x: 0, z: -0.45, laku: lesu }, b: { x: 0, z: -0.45, laku: makan } }], barang: [MEJA, { n: 'kb-piring', b: isiPiring, a: null, b2: { p: [0, 0.67, 0.42], s: 1.15 } }, { n: 'kb-buah', b: buah, a: null, b2: { p: [-0.78, 0.67, 0.32], s: 1.05 } }, { n: 'kb-air', b: () => gelas('#9ad8f2'), a: null, b2: { p: [0.72, 0.67, 0.45], s: 1.4 } }] },
  air: { orang: [{ siapa: 'raka', a: { x: -0.35, z: 0.35, yaw: 0.2, laku: santai }, b: { x: -0.35, z: 0.35, yaw: 0.3, laku: minum }, pegang: [{ n: 'kb-minum', b: () => gelas('#8fd4f0'), cara: 'satu', tangan: 1, p: [0, -0.08, 0.05], di: 'b', s: 1.3 }] }], barang: [{ n: 'kb-meja-air', b: () => meja(0.9, 0.7, 0.62), a: { p: [0.95, 0, 0.1] } }, { n: 'kb-teko', b: teko, a: null, b2: { p: [0.9, 0.63, 0.1], s: 1.2 } }] },
  lemak: { orang: [{ siapa: 'raka', a: { x: 0, z: -0.45, laku: lesu }, b: { x: 0, z: -0.45, laku: makan } }], barang: [MEJA, { n: 'kb-burger', b: burger, a: null, b2: { p: [-0.12, 0.67, 0.45], s: 1.3 } }, { n: 'kb-kentang', b: kentang, a: null, b2: { p: [-0.8, 0.67, 0.35], s: 1.25 } }, { n: 'kb-garam', b: garam, a: null, b2: { p: [0.72, 0.67, 0.42], s: 1.35 } }] },
  malas: { orang: [{ siapa: 'nisa', a: { x: -0.95, z: 0.65, yaw: 0.3, laku: santai }, b: { x: 0.1, z: -0.12, yaw: 0, laku: duduk(0.72, { tangan: [[0.13, 1.06, 0.42], [-0.13, 1.06, 0.42]], tunduk: 0.3, raut: 'biasa' }) }, pegang: [{ n: 'kb-gawai', b: gawai, cara: 'dua', di: 'b', s: 0.8 }] }], barang: [{ n: 'kb-sofa', b: () => sofa(1.9, '#8a7bb8'), a: { p: [0.1, 0, -0.42] } }] },
  asap: { orang: [{ siapa: 'nisa', a: { x: 0.55, z: 0.45, yaw: 0, laku: hirup }, b: { x: 0.55, z: 0.45, yaw: -0.5, laku: tahan } }], barang: [{ n: 'kb-asbak', b: asbak, a: null, b2: { p: [-0.85, 0, 0.2], s: 1.1 } }] },
};
const DASAR: Record<KebiasaanId, [[string, string], [string, string]]> = {
  olahraga: [['#e3f5ff', '#9ad3f0'], ['#93cb6e', '#5f9a45']], sayur: [['#eef8e6', '#c2e0ae'], ['#e8c79a', '#b9854f']], air: [['#e6f5fb', '#b0dcef'], ['#dfe9ee', '#9fb4bf']], tidur: [['#6f84c4', '#2f3a78'], ['#8d7bb8', '#5d4c88']],
  lemak: [['#fdeee6', '#f5cdb8'], ['#e8c79a', '#b9854f']], malas: [['#f3eef8', '#d6c9e8'], ['#d9a765', '#a8743f']], asap: [['#eceae6', '#c9c4bb'], ['#cfcac0', '#9a958b']],
};
const ASAP = new THREE.MeshStandardMaterial({ color: '#8b8680', roughness: 1, transparent: true, opacity: 0.36, depthWrite: false });
const acak = (i: number) => { const v = Math.sin(i * 47.13 + 1) * 9731.31; return v - Math.floor(v); };
/** Awake in bed, or asleep under the blanket. */
const Tidur: React.FC<{ k: React.RefObject<number>; jam: Jam }> = ({ k, jam }) => {
  const r = useMemo(() => rangkaBaru(G_ORANG.nisa), []);
  const [s, b] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  useFrame(() => { const e = k.current * k.current * (3 - 2 * k.current); s.current!.scale.set(1, 1, 1).multiplyScalar(Math.max(0.001, e)); s.current!.position.set(0.9 * (1 - e), 0.4 * (1 - e), 0); b.current!.scale.setScalar(Math.max(0.001, e)); });
  return (
    <group position={[0, 0, 0.15]} scale={1.25}>
      <Diam n="kb-ranjang" b={() => ranjang(true)} />
      <group ref={s}><Diam n="kb-selimut" b={selimut} /></group>
      <group rotation={[0, Math.PI / 2, 0]} position={[0.14, 0, 0]}><Tokoh gaya={G_ORANG.nisa} s={0.6} r={r} gerak={() => ({ x: 0, z: 0, p: [0, 1.17 + 0.012 * sin(jam.current * 1.6), 0], rebah: true, tangan: [[0.38, 1.12, 0.1], [-0.38, 1.12, 0.1]], tunduk: 0.2, toleh: -0.5, mata: k.current > 0.5 ? 0 : kedip(jam.current), raut: 'biasa' })} /></group>
      <group ref={b} position={[0.75, 1.62, -0.95]}><Diam n="kb-bulan" b={bulan} /></group>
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
      {id === 'tidur' ? <Tidur k={k} jam={jam} /> : <Pentas lakon={LAKON[id]} jam={jam} k={k} />}
      {id === 'asap' && <Butir n={24} m={ASAP} di={(i, o) => { const u = (acak(i) + jam.current * 0.18) % 1; o.position.set(-0.75 + u * 1.5 + 0.12 * sin(i * 2 + u * 7), 0.95 + u * 1.2, 0.2 + 0.3 * u * (acak(i + 5) - 0.3)); o.scale.setScalar((0.08 + 0.2 * u) * sin(u * Math.PI) * k.current); }} />}
    </group>
  );
};
