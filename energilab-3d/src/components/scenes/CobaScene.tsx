import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { ENERGI, KARET, putarKincir, putarSpiral } from '../../math/energi';
import { angin, apiLilin, karet, petik, spiral } from '../../store/labStore';
import { Benda, Diam, Lilin, Putar } from '../three/alat';
import { CipEnergi, Panah } from '../three/bahan';
import { Ruas, Teks, type Pt, type Ruasan } from '../three/dasar';
import { Kertas, Tanda, ketukan } from '../three/kertas';
import { DOF, batang, bola, kotak, part, silinder } from '../three/model';
import { Aliran, Gelombang, Pancar, useDaya, useMenuju } from '../three/partikel';
import { Ruang } from '../three/Ruang';
import { MobilScene } from './MobilScene';

/* ============================================================================
 * Modul 3. Four experiments that can be repeated with simple things at home.
 * ========================================================================== */

/* ------------------------------------------------- 1. paper spiral */
const API_Y = 2.45;
const TINGGI_LILIN = 1.35;
const yCm = (cm: number) => API_Y + cm * 0.105;
let pita: THREE.BufferGeometry | null = null;
/** Ribbon of paper cut as a snail and pulled down: 3 turns, 1.9 high. */
function geoSpiral() {
  if (pita) return pita;
  const v: number[] = [];
  const idx: number[] = [];
  const n = 150;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = t * Math.PI * 6;
    const r = 0.12 + 1.05 * t;
    const y = 1.9 * (1 - t);
    for (const [q, dy] of [[-0.15, 0.03], [0.15, -0.03]]) v.push(Math.cos(a) * (r + q), y + dy, Math.sin(a) * (r + q));
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  pita = new THREE.BufferGeometry();
  pita.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  pita.setIndex(idx);
  pita.computeVertexNormals();
  return pita;
}
const Spiral: React.FC<{ nyala: boolean; jarak: number }> = ({ nyala, jarak }) => {
  const g = useRef<THREE.Group>(null);
  const laju = useMenuju(putarSpiral(nyala, jarak), 1.4);
  const y = useMenuju(yCm(jarak), 9);
  const tali = useRef<THREE.Mesh>(null);
  const atas = 7.75;
  useFrame((_, dt) => {
    g.current!.rotation.y += Math.min(dt, 0.05) * laju.current * Math.PI * 2;
    g.current!.position.y = y.current;
    const p = atas - (y.current + 1.9);
    tali.current!.scale.y = p;
    tali.current!.position.y = atas - p / 2;
  });
  return (
    <>
      <group ref={g} position-y={yCm(jarak)}>
        <mesh geometry={geoSpiral()} castShadow><meshStandardMaterial color="#f08a3c" roughness={0.85} side={THREE.DoubleSide} /></mesh>
      </group>
      <mesh ref={tali}><cylinderGeometry args={[0.018, 0.018, 1, 6]} /><meshStandardMaterial color="#8c8577" /></mesh>
    </>
  );
};
const LilinDaya: React.FC<{ on: boolean; tinggi: number }> = ({ on, tinggi }) => <Lilin k={useDaya(on)} tinggi={tinggi} />;
export const SpiralScene: React.FC = () => {
  const { nyala, jarak } = spiral.use((s) => s);
  const y = yCm(jarak);
  const n = nyala ? 14 : 0;
  return (
    <Ruang bingkai={{ w: 15, h: 9.8, at: [0.2, 3.5, 0], iso: [0, 5.2, 18], tepat: [0, 3, 18] }}>
      <Kertas w={13.6} d={8.4} z={0.3} bawah judul="Spiral di Atas Lilin" catatan="Panas → Gerak" />
      <Diam n="tiang-spiral" b={() => [part(kotak(5.6, 0.24, 2.2, 0.08), '#c69a63', { p: [-0.9, 0.16, 0] }), ...batang([-3.2, 0.2, 0], [-3.2, 8, 0], 0.12, '#d9b483'), ...batang([-3.4, 7.8, 0], [0.4, 7.8, 0], 0.1, '#d9b483'), part(bola(12, 8), '#26477d', { p: [0, 7.72, 0], s: 0.1 })]} />
      <group position={[0, 0.28, 0]} {...ketukan(apiLilin)}>
        <mesh position={[0, 1.3, 0]} visible={false}><boxGeometry args={[2, 2.8, 2]} /></mesh>
        <LilinDaya on={nyala} tinggi={TINGGI_LILIN} />
      </group>
      <Spiral nyala={nyala} jarak={jarak} />
      {/* warm air rises, and turns the paper */}
      {[-0.42, 0, 0.42].map((x, i) => <Aliran key={x} jalur={[[x * 0.5, API_Y + 0.4, 0.1], [x, (API_Y + y) / 2 + 0.3, 0.15], [x * 1.6, y + 0.5, 0.3]]} jenis="panas" on={nyala} tunda={0.4 + i * 0.2} lama={1.5} n={8} r={0.1} />)}
      <Pancar at={[0, y + 0.8, 0]} jenis="gerak" on={nyala} tunda={1.4} arah={[0, 0, 1]} sebar={1} jauh={2} mulai={0.6} n={n || 14} lama={2.2} r={0.1} />
      {/* ruler from the flame to the paper */}
      <group position={[2.3, 0, 0]}>
        <Diam n="mistar-spiral" b={() => [part(kotak(1.3, 0.2, 1, 0.06), '#c69a63', { p: [0, 0.14, 0] }), part(kotak(0.62, 6, 0.09, 0.02), '#f6e3b6', { p: [0, 3.1, 0] })]} />
        <group position={[0, API_Y, 0.056]} rotation-x={Math.PI / 2}>
          <Ruas r={Array.from({ length: 31 }, (_, c): [Pt, Pt] => [[-0.3, c * 0.105], [c % 5 ? -0.12 : 0.05, c * 0.105]])} warna="#5b4a2a" w={0.02} y={0.01} tumpul />
          {[0, 10, 20, 30].map((c) => <Teks key={c} at={[0.18, c * 0.105]} s={0.2} y={0.012}>{c}</Teks>)}
        </group>
        <mesh position={[-0.62, y, 0.1]} rotation-z={-Math.PI / 2}><coneGeometry args={[0.13, 0.34, 4]} /><meshStandardMaterial color="#d9483f" /></mesh>
      </group>
      <Tanda at={[4.05, y, 0]} kuat>{`${jarak} cm`}</Tanda>
      {nyala && <Tanda at={[-1.75, (API_Y + y) / 2 + 0.2, 0.3]} kecil>udara hangat naik</Tanda>}
      {!nyala && <Tanda at={[0, API_Y + 0.55, 0]} kecil>ketuk lilinnya</Tanda>}
      <CipEnergi at={[-4.9, -2.1]} jenis="panas" w={2.4} />
      <Panah a={[-3.5, -2.1]} b={[-2.3, -2.1]} warna={ENERGI.gerak.warna} />
      <CipEnergi at={[-1, -2.1]} jenis="gerak" w={2.4} />
    </Ruang>
  );
};

/* ------------------------------------------------- 2. rubber bands */
const [KW, KT] = [8.4, 1.5];
const SEG = 48;
const Karet: React.FC<{ i: number }> = ({ i }) => {
  const k = KARET[i];
  const p = karet.use((s) => s.petik);
  const t = useRef(9);
  const kuat = useRef(1);
  const m = useRef<THREE.Mesh>(null);
  const invalidate = useThree((s) => s.invalidate);
  const kendur = [0.2, 0.07, 0][i];
  const g = useMemo(() => new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(-KW / 2 + 0.12, 0, 0), new THREE.Vector3(KW / 2 - 0.12, 0, 0)), SEG, k.tebal, 8), [k.tebal]);
  const asli = useMemo(() => g.attributes.position.array.slice(), [g]);
  useEffect(() => () => g.dispose(), [g]);
  useEffect(() => {
    if (p?.i !== i) return;
    t.current = 0;
    kuat.current = p.kuat;
    invalidate();
  }, [p, i, invalidate]);
  useFrame((_, dt) => {
    if (t.current > 4) {
      if (g.userData.diam) return;
      g.userData.diam = true;
    } else {
      g.userData.diam = false;
      invalidate();
    }
    t.current += Math.min(dt, 0.05);
    const a = t.current > 4 ? 0 : 0.2 * kuat.current * [1.25, 1, 0.75][i] * Math.exp(-t.current * 1.15) * Math.cos(t.current * k.lihat * Math.PI * 2);
    const pos = g.attributes.position;
    for (let n = 0; n < pos.count; n++) {
      const x = asli[n * 3];
      const s = Math.sin(((x + KW / 2) / KW) * Math.PI);
      pos.setY(n, asli[n * 3 + 1] + (a - kendur) * s);
    }
    pos.needsUpdate = true;
  });
  const z = (i - 1) * 1.35;
  return (
    <group position={[0, KT + 0.14, z]} {...ketukan(() => petik(i))}>
      <mesh visible={false}><boxGeometry args={[KW, 0.7, 1.2]} /></mesh>
      <mesh ref={m} geometry={g} castShadow><meshPhysicalMaterial color={k.warna} roughness={0.5} clearcoat={0.3} /></mesh>
      {/* the band goes on over the edge and down the side */}
      {[-1, 1].map((s) => <mesh key={s} position={[s * (KW / 2 + 0.03), -0.42, 0]}><cylinderGeometry args={[k.tebal, k.tebal, 0.9, 8]} /><meshPhysicalMaterial color={k.warna} roughness={0.5} /></mesh>)}
      <mesh position={[KW / 2 + 0.03, -0.45, 0]}><boxGeometry args={[0.14, [0.1, 0.2, 0.34][i], 0.3]} /><meshStandardMaterial color="#7a5a34" /></mesh>
      <Tanda at={[-KW / 2 - 1, 0.1, 0]} kecil kuat={false}>{k.nama}</Tanda>
      <Gelombang at={[0, 0.2, 0]} on={p?.i === i} key={p?.i === i ? p.no : 'x'} putar={[-Math.PI / 2, 0, 0]} geser={[0, 0, 1.7]} R={0.9 + 0.55 * (p?.kuat ?? 1)} n={7} lama={[1.9, 1.35, 0.95][i]} />
    </group>
  );
};
export const KaretScene: React.FC = () => {
  const p = karet.use((s) => s.petik);
  const k = p && KARET[p.i];
  const ombak: Ruasan = [];
  if (k) {
    const f = [3, 5, 8][p.i];
    const di = (t: number): Pt => [-1.6 + 6.6 * t, -3.35 + 0.17 * p.kuat * Math.sin(t * f * Math.PI * 2)];
    for (let i = 0; i < 160; i++) ombak.push([di(i / 160), di((i + 1) / 160)]);
  }
  const kardus = '#c99a63';
  return (
    <Ruang bingkai={{ w: 15, h: 8.6, at: [0, 0.8, 0.7], iso: [0, 10, 13.5], tepat: [0, 16, 0.2] }}>
      <Kertas w={14} d={9.6} z={0.9} bawah judul="Kotak Karet Gelang" catatan="Gerak → Bunyi" />
      <Diam n="kotak-karet" m={DOF} b={() => [part(kotak(KW, 0.12, 4.6, 0.02), kardus, { p: [0, 0.1, 0] }), ...[-1, 1].flatMap((s) => [part(kotak(0.14, KT, 4.6, 0.02), kardus, { p: [s * (KW / 2 - 0.05), KT / 2 + 0.04, 0] }), part(kotak(KW, KT - 0.1, 0.14, 0.02), '#b98a55', { p: [0, KT / 2, s * 2.25] })])]} />
      {KARET.map((_, i) => <Karet key={i} i={i} />)}
      <Teks at={[-6.2, -3.35]} s={0.36} rata="kiri" warna="#5b5854">{k ? `Getaran karet ${k.nama.toLowerCase()}:` : 'Ketuk satu karet untuk memetiknya.'}</Teks>
      <Ruas r={ombak} warna={ENERGI.bunyi.warna} w={0.07} />
    </Ruang>
  );
};

/* ------------------------------------------------- 4. wind and rubber car */
const Kincir: React.FC<{ tiup: number }> = ({ tiup }) => {
  const k = useMenuju(putarKincir(tiup), 1.2);
  const daun = ['#f0b429', '#2f9a94', '#e2453c', '#f08a3c'];
  return (
    <group>
      <Diam n="kincir-tiang" b={() => [part(silinder(0.85, 0.95, 0.24, 40), '#c69a63', { p: [0, 0.12, 0] }), ...batang([0, 0.2, 0], [0, 4.1, 0], 0.085, '#d9b483')]} />
      <Putar k={k} laju={Math.PI * 2} at={[0, 4.05, 0.28]}>
        <Diam n="kincir-daun" m={KERTAS2} b={() => daun.flatMap((c, i) => {
          const g = new THREE.BufferGeometry();
          // a square corner folded to the middle: outer triangle flat, inner one lifted
          g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1.75, 0.35, 0.02, 1.2, 1.2, 0.2, 0, 0, 0, 1.2, 1.2, 0.2, 0.55, 1.05, 0.55, 0, 0, 0.12, 1.75, 0.35, 0.02, 1.2, 1.2, 0.2], 3));
          g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(18).fill(0), 2));
          g.setIndex([0, 1, 2, 3, 4, 5]);
          g.computeVertexNormals();
          return [part(g, c, { r: [0, 0, (i * Math.PI) / 2] })];
        })} />
        <Diam n="kincir-pin" b={() => [part(bola(16, 12), '#26477d', { p: [0, 0, 0.3], s: 0.15 })]} />
      </Putar>
    </group>
  );
};
const KERTAS2 = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });

export const AnginScene: React.FC = () => {
  const { alat, tiup } = angin.use((s) => s);
  if (alat === 'mobil') return <MobilScene />;
  return (
    <Ruang key="kincir" bingkai={{ w: 15.4, h: 8.6, at: [0, 2.4, 0], iso: [0, 5.6, 17], tepat: [0, 3, 18] }}>
      <Kertas w={14.6} d={8.6} z={0.4} bawah judul="Kincir Angin Kertas" catatan="Gerak angin → gerak kincir" />
      <group position={[-4.6, 0.04, 0.9]} rotation-y={0.16} scale={1.5}><Benda id="angin" on={tiup > 0} /></group>
      <group position={[3, 0.04, -0.6]} rotation-y={-0.62}><Kincir tiup={tiup} /></group>
      {[0.5, 0, -0.5].map((d, i) => <Aliran key={d} jalur={[[-2.7, 3 + d, 0.9], [0, 3.6 + d * 1.6, 0.8], [2.4, 4.1 + d * 2, 0.4], [5.2, 4.4 + d * 2.6, -0.8]]} jenis="gerak" on={tiup > 0} tunda={i * 0.15} lama={[3, 3, 2.4, 1.9, 1.5, 1.2][tiup]} n={5 + tiup * 2} r={0.11} />)}
      <Tanda at={[-4.6, 5.1, 0.9]} kecil>{['tidak ada angin', 'angin sepoi', 'angin pelan', 'angin sedang', 'angin kencang', 'angin sangat kencang'][tiup]}</Tanda>
    </Ruang>
  );
};
