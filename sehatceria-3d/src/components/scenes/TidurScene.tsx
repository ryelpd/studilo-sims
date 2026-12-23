import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, Tanda, ketukan, useKanvas } from '../three/kertas';
import { Diam, sinar } from '../three/alat';
import { Hidupkan, Kilau, mantul } from '../three/efek';
import { Kegiatan } from '../three/kegiatan';
import { Jendela } from '../three/jendela';
import { DOF, G, HALUS, batang, bola, gradasi, kotak, papan, part, putar, silinder, type Geo, type V3 } from '../three/model';
import { kalimatTidur, pilihJam, tidurStore } from '../../store/labStore';
import { JAM_BANGUN, JAM_TIDUR, KEADAAN, jamDua, keadaan, lamaTidur } from '../../math/sehat';

/* Module 3B: the evening on the left, the morning after on the right, and every hour of the night in between. */

const LAYAR: Bingkai = { w: 14.8, h: 10, at: [0, 0.95, -0.1], iso: [0, 7.4, 13] };
const jamDinding = (warna: string) => (): Geo => [
  part(putar([[0, -0.14], [0.86, -0.14], [0.94, -0.06], [0.94, 0.08], [0.86, 0.14], [0.8, 0.1], [0, 0.08]], 60), (v) => (Math.hypot(v.x, v.z) > 0.79 ? warna : '#ffffff'), { r: [Math.PI / 2, 0, 0], p: [0, 1.22, 0], flat: true }),
  ...[-1, 1].flatMap((s) => [...batang([s * 0.45, 0.5, 0], [s * 0.62, 0.04, 0.05], 0.07, '#c08a53'), part(bola(24, 14), gradasi(warna, '#ffffff', 0.2), { p: [s * 0.52, 2.12, 0], r: [0, 0, -s * 0.5], s: [0.3, 0.2, 0.2] })]), ...batang([0, 2.1, 0], [0, 2.34, 0], 0.045, '#c08a53'), part(bola(14, 10), '#c08a53', { p: [0, 2.36, 0], s: 0.09 }),
];
const jarum = (l: number, w: number, c: string) => (): Geo => [part(kotak(w, l, 0.035, 0.016), c, { p: [0, l / 2 - 0.06, 0] })];
const Jam: React.FC<{ at: V3; jam: number; warna: string }> = ({ at, jam, warna }) => {
  const [p, d] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const o = useRef(jam);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [jam, invalidate]);
  const tex = useKanvas(420, 420, (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 420, 420);
    g.translate(210, 210);
    for (let i = 0; i < 60; i++) { g.save(); g.rotate((i * Math.PI) / 30); g.fillStyle = '#8b8f96'; g.fillRect(-1.5, -200, i % 5 ? 2 : 5, i % 5 ? 8 : 16); g.restore(); }
    g.fillStyle = '#222120';
    g.font = '700 58px "Google Sans", Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) { const a = (i * Math.PI) / 6; g.fillText(String(i), Math.sin(a) * 152, -Math.cos(a) * 152 + 4); }
  }, []);
  useFrame((_, raw) => {
    const x = jam - o.current;
    if (Math.abs(x) < 0.001) o.current = jam;
    else { o.current += x * (1 - Math.exp(-Math.min(raw, 0.05) * 5)); invalidate(); }
    p.current!.rotation.z = -(o.current / 12) * Math.PI * 2;
    d.current!.rotation.z = -o.current * Math.PI * 2;
  });
  return (
    <group position={at}>
      <Diam n={`td-jam-${warna}`} b={jamDinding(warna)} />
      <mesh position={[0, 1.22, 0.12]}><circleGeometry args={[0.79, 60]} /><meshStandardMaterial map={tex} roughness={0.8} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.12} /></mesh>
      <group ref={p} position={[0, 1.22, 0.16]}><Diam n="td-pendek" b={jarum(0.44, 0.085, '#26477d')} /></group>
      <group ref={d} position={[0, 1.22, 0.2]}><Diam n="td-panjang" b={jarum(0.68, 0.055, '#e8654f')} /></group>
      <mesh position={[0, 1.22, 0.22]} geometry={G('td-paku', () => [part(silinder(0.07, 0.07, 0.05, 20), '#222120', { r: [Math.PI / 2, 0, 0] })])} material={HALUS} />
    </group>
  );
};
const X = (i: number) => -5.31 + i * 1.18;
const Z = 2.35;
const sel = (tidur: boolean) => (): Geo => [part(kotak(1.08, 0.2, 0.94, 0.08), tidur ? '#5b57b0' : '#ffe3a0', { p: [0, 0.1, 0] }), part(kotak(0.94, 0.04, 0.8, 0.02), tidur ? '#7672ca' : '#fff1cc', { p: [0, 0.2, 0] })];
const bulan = (): Geo => { const p: Array<[number, number]> = []; for (let i = 0; i <= 16; i++) { const a = -Math.PI / 2 + (i / 16) * Math.PI; p.push([Math.cos(a) * 0.32 - 0.12, Math.sin(a) * 0.32]); } for (let i = 1; i < 16; i++) { const a = Math.PI / 2 - (i / 16) * Math.PI; p.push([Math.cos(a) * 0.12 - 0.12, Math.sin(a) * 0.32]); } return [papan(p, 0.12, 0.03, '#ffe08a', {}, true)]; };
const lampu = (): Geo => [part(putar([[0, 0], [0.13, 0], [0.14, 0.03], [0.04, 0.06], [0.03, 0.26], [0, 0.26]], 24), '#c08a53', { p: [0, -0.32, 0] }), part(new THREE.CylinderGeometry(0.12, 0.24, 0.26, 28, 1), '#ffb84a', { p: [0, 0.06, 0] })];
/** One hour of the night: a lamp while awake, a moon while asleep. */
const SatuJam: React.FC<{ i: number; tidur: boolean; pilih: boolean; bisa: boolean }> = ({ i, tidur, pilih, bisa }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(9);
  const lama = useRef(tidur);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => { if (lama.current !== tidur) t.current = -Math.abs(i - 2) * 0.03; lama.current = tidur; invalidate(); }, [tidur, i, invalidate]);
  useFrame((_, dt) => { if (t.current > 1.3) return; t.current += Math.min(dt, 0.05); g.current!.scale.setScalar(Math.max(0.001, t.current > 1.3 ? 1 : mantul(t.current))); invalidate(); });
  const jam = 19 + i;
  return (
    <group position={[X(i), 0.04, Z]} {...(bisa ? ketukan(() => pilihJam(jam)) : {})}>
      <Diam n={`td-sel-${tidur}`} b={sel(tidur)} m={DOF} />
      <group position={[0, 0.58, 0]} rotation={[-0.32, 0, 0]}><group ref={g}>{tidur ? <Diam n="td-bulan" b={bulan} /> : <Diam n="td-lampu" b={lampu} />}</group></group>
      <mesh position={[0, 0.5, 0]}><boxGeometry args={[1.16, 1.1, 1.05]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} /></mesh>
      <Tanda at={[0, 0.1, 0.66]} kecil={!pilih} kuat={pilih}>{String(((jam - 1) % 12) + 1)}</Tanda>
    </group>
  );
};
const hurufZ = (): Geo => [papan([[-0.5, 0.5], [0.5, 0.5], [0.5, 0.28], [-0.12, -0.28], [0.5, -0.28], [0.5, -0.5], [-0.5, -0.5], [-0.5, -0.28], [0.12, 0.28], [-0.5, 0.28]], 0.2, 0.05, '#ffffff', {}, true)];
const Zzz: React.FC<{ at: V3 }> = ({ at }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame((_, dt) => { t.current += Math.min(dt, 0.05); g.current!.children.forEach((c, i) => { const u = (t.current / 3.6 + i / 3) % 1; c.position.set(0.25 * Math.sin(u * 5 + i) + u * 0.5, u * 1.3, 0); c.scale.setScalar(0.001 + (0.12 + 0.2 * u) * Math.sin(Math.min(1, u * 1.05) * Math.PI) ** 0.5); c.rotation.z = 0.15 * Math.sin(u * 7); }); });
  return <group ref={g} position={at}>{[0, 1, 2].map((i) => <mesh key={i} geometry={G('td-z', hurufZ)} material={sinar('#7f7ad0', 1.05)} />)}</group>;
};
const Isi: React.FC = () => {
  const { jam, no } = tidurStore.use((s) => s);
  const k = keadaan(jam);
  const n = lamaTidur(jam);
  return (
    <>
      <Kertas w={14.7} d={7.7} z={0.1} pita="tanpa" />
      {([[-1, 'malam', 'tidur'], [1, 'pagi', k === 'segar' ? 'bangun' : 'lesu']] as const).map(([s, w, d]) => (
        <React.Fragment key={s}>
          <group position={[s * 5.0, 0.05, -3.0]} scale={1.05}><Jendela w={w} /></group>
          <group position={[s * 4.25, 0.04, -0.75]} scale={1.5}><Kegiatan key={d} id={d} hidup /></group>
        </React.Fragment>
      ))}
      <Jam at={[-1.25, 0.05, -1.7]} jam={jam - 12} warna="#7672ca" />
      <Jam at={[1.25, 0.05, -1.7]} jam={JAM_BANGUN} warna="#f0a92e" />
      <Zzz at={[-5.3, 2.0, -0.2]} />
      <Tanda at={[-1.25, 0.1, -0.75]} kecil>{`Tidur ${jamDua(jam)}`}</Tanda>
      <Tanda at={[1.25, 0.1, -0.75]} kecil>{`Bangun ${jamDua(JAM_BANGUN)}`}</Tanda>
      <Tanda at={[0, 0.1, 0.35]} kuat>{`Tidur ${n} jam`}</Tanda>
      <Tanda at={[4.25, 3.45, -0.5]} kuat>{KEADAAN[k].nama}</Tanda>
      {Array.from({ length: 10 }, (_, i) => <SatuJam key={i} i={i} tidur={19 + i >= jam} pilih={19 + i === jam} bisa={JAM_TIDUR.includes(19 + i)} />)}
      <Kilau at={[4.25, 2.2, 0.6]} no={no} r={2.2} s={0.22} />
      <Papan z={5.15} w={13} {...kalimatTidur()} />
      <Hidupkan />
    </>
  );
};
export const TidurScene: React.FC = () => <Ruang bingkai={LAYAR}><Isi /></Ruang>;
