import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { CAHAYA, ENERGI, fotosintesis } from '../../math/energi';
import { catatFoto, foto, setFoto } from '../../store/labStore';
import { gelembung } from '../../math/sfx';
import { Awan, Diam, MatahariGantung } from '../three/alat';
import { Berdiri } from '../three/bahan';
import { Kertas, Pita, Tanda, ketukan } from '../three/kertas';
import { DOF, KACA, batang, bola, gradasi, kotak, lekuk, part, pipa, putar, silinder, type V3 } from '../three/model';
import { Aliran, useDaya } from '../three/partikel';
import { Ruang } from '../three/Ruang';
import { PH, PW, gambarPoster, siapPoster } from './laporan';

/* ============================================================================
 * Modul 4. A tomato plant in a glass pot, cut open to show its roots, and a
 * glass of water with a leaf that gives off bubbles of oxygen.
 * ========================================================================== */

export const ZAT = { air: '#2f8fe0', co2: '#8b95a1', o2: '#35c4bb', glukosa: ENERGI.kimia.warna };
const DAUN_MAT = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, clearcoat: 0.25, side: THREE.DoubleSide, emissive: '#b8e04a', emissiveIntensity: 0 });
const SEGAR = new THREE.Color('#ffffff');
const LAYU = new THREE.Color('#d9b861');

const geoDaun = () => {
  const hijau = (q: { x: number; z: number }) => gradasi('#2f8443', '#6bb650', 0.35 + Math.abs(q.z) * 1.1 + q.x * 0.16);
  const anak = (x: number, z: number, a: number, s: number) => [part(bola(20, 8), hijau, { p: [x, 0, z], r: [0, a, 0], s: [0.46 * s, 0.035, 0.24 * s] }), part(silinder(0.012, 0.018, 0.8 * s, 6), '#a9d27a', { p: [x, 0.035, z], r: [0, a, Math.PI / 2] })];
  return [...pipa([[0, 0, 0], [0.5, 0.05, 0], [1.05, 0, 0]], () => 0.035, () => '#5da345', 12, 8), ...anak(1.42, 0, 0, 1.15), ...anak(0.92, 0.33, -0.95, 0.85), ...anak(0.92, -0.33, 0.95, 0.85), ...anak(0.5, 0.27, -1.1, 0.65), ...anak(0.5, -0.27, 1.1, 0.65)];
};
const DAUN: Array<{ y: number; a: number; s: number; t: number }> = [
  { y: 2.7, a: 2.7, s: 0.95, t: 0.15 },
  { y: 3.15, a: 0.45, s: 1.05, t: 0.12 },
  { y: 3.7, a: 3.6, s: 1.1, t: 0.2 },
  { y: 4.15, a: -0.55, s: 1.08, t: 0.22 },
  { y: 4.75, a: 2.6, s: 1, t: 0.35 },
  { y: 5.15, a: 0.3, s: 0.95, t: 0.42 },
  { y: 5.6, a: 4.4, s: 0.75, t: 0.6 },
  { y: 5.7, a: 1.3, s: 0.7, t: 0.7 },
];
const BUAH: V3[] = [[0.62, 3.3, 0.62], [-0.55, 4.1, 0.6], [0.5, 4.75, 0.5]];
const Tanaman: React.FC<{ laju: number; layu: boolean }> = ({ laju, layu }) => {
  const k = useDaya(layu, 0.3, 0.9);
  const s = useDaya(laju > 0, 0.6, 1.4);
  const daun = useRef<Array<THREE.Group | null>>([]);
  const tubuh = useRef<THREE.Group>(null);
  const buah = useRef<Array<THREE.Mesh | null>>([]);
  const matang = useRef(0.15);
  const mats = useMemo(() => BUAH.map(() => new THREE.MeshPhysicalMaterial({ roughness: 0.25, clearcoat: 0.8 })), []);
  const warna = useMemo(() => [new THREE.Color('#8fbf4a'), new THREE.Color('#f0a02c'), new THREE.Color('#e2392e')], []);
  const invalidate = useThree((v) => v.invalidate);
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats]);
  useFrame(({ clock }, dt) => {
    // when the water returns the plant recovers: keep drawing until it stands up again
    if (k.current > 0) invalidate();
    daun.current.forEach((g, i) => g && (g.rotation.z = DAUN[i].t - k.current * (1.15 + (i % 3) * 0.12)));
    tubuh.current!.rotation.z = -0.07 * k.current;
    DAUN_MAT.color.lerpColors(SEGAR, LAYU, k.current * 0.85);
    DAUN_MAT.emissiveIntensity = s.current * (laju / 6) * (0.13 + 0.05 * Math.sin(clock.elapsedTime * 3));
    matang.current = Math.min(1, matang.current + (Math.min(dt, 0.05) * laju) / 6 / 14);
    buah.current.forEach((b, i) => {
      const m = Math.max(0, Math.min(1, matang.current * 1.5 - i * 0.22));
      mats[i].color.lerpColors(m < 0.5 ? warna[0] : warna[1], m < 0.5 ? warna[1] : warna[2], (m % 0.5) * 2 || (m === 1 ? 1 : 0));
      b!.scale.setScalar(0.23 + 0.12 * m);
    });
  });
  return (
    <group position={[0, 0, 0]}>
      <group ref={tubuh}>
        <Diam n="batang" b={() => [...pipa([[0, 1.55, 0], [0.09, 2.6, 0], [-0.06, 3.8, 0], [0.06, 4.9, 0], [0, 5.85, 0]], (t) => 0.13 - 0.07 * t, () => '#5da345', 40, 12), ...BUAH.flatMap(([x, y, z]) => lekuk([[0, y + 0.45, 0], [x * 0.6, y + 0.55, z * 0.6], [x, y + 0.26, z]], 0.03, '#5da345', 12)), ...BUAH.map(([x, y, z]) => part(new THREE.ConeGeometry(0.2, 0.1, 5), '#3f8f43', { p: [x, y + 0.27, z] })), ...([[-0.75, 5, 0.35], [0.7, 5.75, 0.3]] as V3[]).flatMap(([x, y, z]) => [...lekuk([[0, y - 0.2, 0], [x * 0.6, y, z * 0.6], [x, y, z]], 0.022, '#5da345', 10), ...[0, 1, 2, 3, 4].map((i) => part(bola(10, 6), '#f7d13f', { p: [x + Math.cos(i * 1.257) * 0.11, y + Math.sin(i * 1.257) * 0.11, z + 0.04], r: [0, 0, i * 1.257], s: [0.1, 0.05, 0.03] })), part(bola(10, 6), '#e08a1c', { p: [x, y, z + 0.06], s: 0.05 })])]} />
        {DAUN.map((d, i) => (
          <group key={i} position={[0, d.y, 0]} rotation-y={d.a}>
            <group ref={(g) => void (daun.current[i] = g)} scale={d.s}><Diam n="daun-tomat" m={DAUN_MAT} b={geoDaun} /></group>
          </group>
        ))}
        {BUAH.map((p, i) => <mesh key={i} ref={(b) => void (buah.current[i] = b)} position={p} material={mats[i]} castShadow><sphereGeometry args={[1, 24, 18]} /></mesh>)}
      </group>
    </group>
  );
};
const AKAR: V3[][] = [
  [[0, 1.6, 0.05], [0.02, 1.1, 0.06], [-0.04, 0.45, 0.05]],
  [[0, 1.45, 0.05], [-0.4, 1.15, 0.06], [-0.85, 0.95, 0.05]],
  [[0, 1.4, 0.05], [0.42, 1.18, 0.06], [0.9, 1.02, 0.05]],
  [[0, 1.15, 0.05], [-0.3, 0.8, 0.06], [-0.6, 0.45, 0.05]],
  [[0, 1.1, 0.05], [0.34, 0.75, 0.06], [0.64, 0.42, 0.05]],
];
/** Glass pot, with the front half of the soil taken away. */
const Pot: React.FC<{ air: boolean }> = ({ air }) => {
  const k = useDaya(air, 0, 1.5);
  const m = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.95 }), []);
  const c = useMemo(() => [new THREE.Color('#b8946a'), new THREE.Color('#5c3b22')], []);
  useEffect(() => () => m.dispose(), [m]);
  useFrame(() => void m.color.lerpColors(c[0], c[1], k.current));
  return (
    <group>
      <Diam n="tatakan" b={() => [part(putar([[0, 0], [1.7, 0], [1.8, 0.12], [1.62, 0.08], [0, 0.06]], 48), '#c69a63')]} />
      <mesh material={m} position={[0, 0.85, 0]} castShadow receiveShadow><cylinderGeometry args={[1.32, 1.08, 1.5, 40, 1, false, Math.PI / 2, Math.PI]} /></mesh>
      <mesh material={m} position={[0, 0.85, 0]} receiveShadow><shapeGeometry args={[BELAH]} /></mesh>
      <Diam n="akar" b={() => [...AKAR.flatMap((p) => pipa(p, (t) => 0.055 - 0.04 * t, () => '#f0dfc0', 16, 8)), ...AKAR.slice(1).flatMap(([, b]) => pipa([b, [b[0] + (b[0] < 0 ? -0.1 : 0.1), b[1] - 0.24, 0.05]], () => 0.016, () => '#f0dfc0', 6, 6))]} />
      <mesh material={KACA} position={[0, 0.98, 0]} renderOrder={4}><cylinderGeometry args={[1.45, 1.15, 1.84, 48, 1, true]} /></mesh>
      <mesh position={[0, 1.9, 0]} rotation-x={Math.PI / 2} renderOrder={5}><torusGeometry args={[1.45, 0.035, 10, 56]} /><meshPhysicalMaterial color="#dcecf3" roughness={0.1} clearcoat={1} /></mesh>
    </group>
  );
};
const BELAH = new THREE.Shape([[-1.08, -0.75], [1.08, -0.75], [1.32, 0.75], [-1.32, 0.75]].map(([x, y]) => new THREE.Vector2(x, y)));

const BUTIR = new THREE.SphereGeometry(1, 14, 10);
const O = new THREE.Object3D();
const [GR, GT, GA] = [1.22, 3.1, 2.55];
/** Oxygen bubbles on the submerged leaf: exactly `laju` new ones per second. */
const Gelembung: React.FC<{ laju: number }> = ({ laju }) => {
  const N = 16;
  const m = useRef<THREE.InstancedMesh>(null);
  const u = useMemo(() => new Float32Array(N).fill(-1), []);
  const st = useRef({ tunggu: 0.6, i: 0 });
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#ffffff', emissive: ZAT.o2, emissiveIntensity: 0.35, roughness: 0.1, clearcoat: 1 }), []);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => () => mat.dispose(), [mat]);
  useEffect(() => invalidate(), [laju, invalidate]);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    let ada = laju > 0;
    if (laju) {
      st.current.tunggu -= dt;
      if (st.current.tunggu <= 0) {
        st.current.tunggu += 1 / laju;
        u[st.current.i] = 0;
        st.current.i = (st.current.i + 1) % N;
        if (st.current.i % 2) gelembung();
      }
    } else st.current.tunggu = 0.6;
    for (let i = 0; i < N; i++) {
      if (u[i] >= 0) {
        u[i] += dt / 1.9;
        ada = true;
        if (u[i] >= 1) u[i] = -1;
      }
      const a = Math.max(0, u[i]);
      const x = -0.55 + ((i * 0.618) % 1) * 1.05;
      const y0 = 0.95 + (x + 0.55) * 0.75;
      const naik = a < 0.25 ? 0 : (a - 0.25) / 0.75; // it first grows on the leaf, then lets go
      O.position.set(x + Math.sin(naik * 9 + i) * 0.06, y0 + naik * (GA - y0), 0.16 + ((i * 0.37) % 1) * 0.25);
      O.scale.setScalar(u[i] < 0 ? 0 : 0.05 + 0.07 * Math.min(1, a * 4));
      O.updateMatrix();
      m.current!.setMatrixAt(i, O.matrix);
    }
    m.current!.instanceMatrix.needsUpdate = true;
    if (ada) invalidate();
  });
  return <instancedMesh ref={m} args={[BUTIR, mat, N]} frustumCulled={false} />;
};
const Gelas: React.FC<{ laju: number }> = ({ laju }) => (
  <group>
    <group position={[-0.72, 0.85, 0.12]} rotation={[0.75, 0, 0.62]} scale={0.98}><Diam n="daun-gelas" m={DAUN_MAT} b={() => [part(bola(28, 10), (q) => gradasi('#2f8443', '#6bb650', 0.4 + Math.abs(q.z) * 0.9), { p: [0.85, 0, 0], s: [0.86, 0.045, 0.42] }), ...batang([-0.25, 0, 0], [1.6, 0.05, 0], 0.022, '#b5dc88'), ...[0.35, 0.7, 1.05].flatMap((x) => [-1, 1].flatMap((s) => batang([x, 0.045, 0], [x + 0.26, 0.035, s * 0.28], 0.011, '#b5dc88')))]} /></group>
    <Gelembung laju={laju} />
    <mesh position={[0, GA / 2 + 0.08, 0]} renderOrder={1}><cylinderGeometry args={[GR - 0.07, GR - 0.16, GA, 44]} /><meshPhysicalMaterial color="#a9dcf4" roughness={0.05} transparent opacity={0.34} depthWrite={false} /></mesh>
    <mesh position={[0, GA + 0.081, 0]} rotation-x={-Math.PI / 2} renderOrder={2}><circleGeometry args={[GR - 0.07, 44]} /><meshPhysicalMaterial color="#d8f1fb" roughness={0.05} transparent opacity={0.6} depthWrite={false} /></mesh>
    <mesh material={KACA} position={[0, GT / 2, 0]} renderOrder={4}><cylinderGeometry args={[GR, GR - 0.12, GT, 48, 1, true]} /></mesh>
    <mesh position={[0, GT, 0]} rotation-x={Math.PI / 2} renderOrder={5}><torusGeometry args={[GR, 0.03, 10, 56]} /><meshPhysicalMaterial color="#dcecf3" roughness={0.1} clearcoat={1} /></mesh>
    <mesh position={[0, 0.05, 0]}><cylinderGeometry args={[GR - 0.12, GR - 0.12, 0.09, 44]} /><meshPhysicalMaterial color="#dcecf3" roughness={0.1} clearcoat={1} transparent opacity={0.75} /></mesh>
  </group>
);

const [KX0, KX1, KT] = [-3.2, 7.1, 7.2];
/** Cardboard box lowered over everything; its front is drawn as a window so that we can look inside. */
const Kardus: React.FC<{ on: boolean }> = ({ on }) => {
  const k = useDaya(on, 0, 5);
  const g = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  useFrame(() => {
    g.current!.visible = k.current > 0.01;
    g.current!.position.y = (1 - k.current) * 7;
    if (!on && k.current > 0) invalidate();
  });
  const [w, cx] = [KX1 - KX0, (KX0 + KX1) / 2];
  return (
    <group ref={g} visible={false}>
      <Diam n="kardus" m={DOF} b={() => [part(kotak(w, KT, 0.1, 0.02), '#a97a48', { p: [cx, KT / 2 + 0.05, -2.3] }), ...[KX0, KX1].map((x) => part(kotak(0.12, KT, 4.6, 0.02), '#b98a55', { p: [x, KT / 2 + 0.05, 0] })), part(kotak(w + 0.12, 0.12, 4.7, 0.02), '#c99a63', { p: [cx, KT + 0.05, 0] }), part(kotak(1.1, 0.02, 4.72, 0.005), '#e8d3a8', { p: [cx, KT + 0.12, 0] })]} />
      <mesh position={[cx, KT / 2 + 0.05, 2.3]} renderOrder={8}><planeGeometry args={[w, KT]} /><meshBasicMaterial color="#1f160d" transparent opacity={0.46} depthWrite={false} /></mesh>
      <Diam n="kardus-bingkai" m={DOF} b={() => [...[KX0 + 0.22, KX1 - 0.22].map((x) => part(kotak(0.5, KT, 0.1, 0.02), '#c99a63', { p: [x, KT / 2 + 0.05, 2.34] })), ...[0.2, KT - 0.12].map((y) => part(kotak(w, 0.42, 0.1, 0.02), '#c99a63', { p: [cx, y, 2.34] }))]} />
    </group>
  );
};
const Mendung: React.FC<{ on: boolean }> = ({ on }) => {
  const k = useDaya(on, 0, 3);
  const g = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  useFrame(() => {
    g.current!.position.x = -6.3 - (1 - k.current) * 6;
    g.current!.visible = k.current > 0.02;
    if (!on && k.current > 0) invalidate();
  });
  return <group ref={g} position={[-12, 5.9, 0.9]} visible={false}><Awan s={1.9} /></group>;
};
/** Watering can: tap to give water. */
const Gembor: React.FC = () => (
  <Diam n="gembor" b={() => [part(putar([[0, 0], [0.8, 0], [0.86, 0.1], [0.78, 1.25], [0.62, 1.4], [0.56, 1.36], [0, 1.3]], 40), '#3f8fd8'), ...pipa([[0.6, 0.35, 0], [1.25, 0.8, 0], [1.6, 1.5, 0]], (t) => 0.15 - 0.06 * t, () => '#3f8fd8', 18, 12), part(silinder(0.28, 0.14, 0.22, 24), '#2f6fb8', { p: [1.68, 1.62, 0], r: [0, 0, -0.45] }), ...lekuk([[-0.7, 1.2, 0], [-1.3, 1.25, 0], [-1.25, 0.45, 0], [-0.78, 0.3, 0]], 0.08, '#2f6fb8'), ...lekuk([[-0.5, 1.4, 0], [-0.1, 1.95, 0], [0.45, 1.4, 0]], 0.07, '#2f6fb8')]} />
);

export const FotoScene: React.FC = () => {
  const { cahaya, air } = foto.use((s) => s);
  const f = fotosintesis(cahaya, air);
  useEffect(() => {
    const t = setTimeout(catatFoto, 2600);
    return () => clearTimeout(t);
  }, [cahaya, air]);
  const terang = cahaya === 'terang';
  const n = terang ? 14 : 5;
  const jalan = f.laju > 0;
  const next = () => setFoto({ cahaya: CAHAYA[(CAHAYA.indexOf(cahaya) + 1) % 3] });
  const tetes = jalan ? 1 : 0.6;
  return (
    <Ruang bingkai={{ w: 18.6, h: 9.6, at: [-0.4, 3.35, 0], iso: [0, 4.6, 18], tepat: [0, 3, 18] }}>
      <Kertas w={18} d={9} x={-0.3} z={0.4} bawah judul="Fotosintesis" catatan="air + karbon dioksida → glukosa + oksigen" />
      <group position={[-7, 6, -0.4]} scale={1.15} {...ketukan(next)}><group position-y={-0.75}><MatahariGantung on={terang} /></group></group>
      <Mendung on={cahaya === 'redup'} />
      <group position={[0, 0.04, 0]}>
        <Pot air={air} />
        <Tanaman laju={f.laju} layu={f.layu} />
      </group>
      <group position={[5, 0.04, 0.2]}><Gelas laju={f.laju} /></group>
      <group position={[-5.6, 0.04, 1.2]} {...ketukan(() => setFoto({ air: !air }))}><mesh position={[0.2, 0.9, 0]} visible={false}><boxGeometry args={[3, 2, 1.8]} /></mesh><Gembor /></group>
      <Kardus on={cahaya === 'gelap'} />
      {/* light: reaches the leaves, or stops at the box */}
      {(cahaya === 'gelap' ? ([[[-6.2, 5.6, 0], [-4.8, 5.1, 0.1], [-3.4, 4.7, 0.1]], [[-6.2, 5.2, 0], [-4.8, 4.4, 0.1], [-3.4, 3.7, 0.1]]] as V3[][]) : ([[[-6.1, 5.9, 0], [-3.6, 5.8, 0.2], [-0.9, 5.4, 0.2]], [[-6.1, 5.4, 0], [-3.6, 4.9, 0.3], [-1.1, 4.2, 0.3]], [[-6.1, 6.3, 0], [-1, 6.9, 0.4], [4.7, 2.4, 0.5]]] as V3[][])).map((j, i) => <Aliran key={`${cahaya}${i}`} jalur={j} jenis="cahaya" on lama={i === 2 ? 2 : 1.5} n={cahaya === 'gelap' ? 6 : n} r={0.12} />)}
      {/* water: from the soil through roots and stem into the leaves */}
      {([[[-1, 1, 0.12], [-0.4, 1.15, 0.14], [0, 1.5, 0.14], [0.05, 3, 0.2], [-0.8, 3.95, 0.35]], [[1, 1.05, 0.12], [0.4, 1.18, 0.14], [0, 1.5, 0.14], [0.05, 3.6, 0.2], [0.9, 4.5, 0.4]]] as V3[][]).map((j, i) => <Aliran key={i} jalur={j} warna={ZAT.air} on={air} lama={2.8 / tetes} n={12} r={0.085} lebar={0.04} />)}
      {/* carbon dioxide from the air around, oxygen back into it, glucose to the fruit */}
      {([[[2.6, 6.6, 0.4], [1.9, 5.9, 0.4], [1, 5.3, 0.3]], [[3, 4.6, 0.6], [2.2, 4.4, 0.5], [1.2, 4.3, 0.4]]] as V3[][]).map((j, i) => <Aliran key={i} jalur={j} warna={ZAT.co2} on={jalan} tunda={0.3} lama={2.2} n={terang ? 9 : 4} r={0.11} />)}
      {([[[-1.1, 3.9, 0.5], [-2, 4.2, 0.9], [-2.7, 5.2, 1]], [[1.1, 3.4, 0.6], [2.1, 3.4, 1], [2.6, 2.7, 1.1]]] as V3[][]).map((j, i) => <Aliran key={i} jalur={j} warna={ZAT.o2} on={jalan} tunda={0.9} lama={2.2} n={terang ? 9 : 3} r={0.12} />)}
      <Aliran jalur={[[-0.6, 4.6, 0.5], [0, 4.2, 0.4], [0.05, 3.7, 0.4], [0.6, 3.5, 0.75]]} warna={ZAT.glukosa} on={jalan} tunda={1.2} lama={2} n={terang ? 10 : 4} r={0.1} lebar={0.05} />
      <Tanda at={[-7, 7.8, 0]} kecil>{{ gelap: 'cahaya tertahan kardus', redup: 'cahaya redup', terang: 'cahaya terang' }[cahaya]}</Tanda>
      <Tanda at={[2.6, 0.8, 0.6]} kecil>{air ? 'air dari akar' : 'tanah kering'}</Tanda>
      {jalan && <Tanda at={[3.15, 5.7, 0.4]} kecil>karbon dioksida masuk</Tanda>}
      {jalan && <Tanda at={[-2.75, 3.5, 1]} kecil>oksigen keluar</Tanda>}
      {jalan && <Tanda at={[1.95, 2.8, 0.9]} kecil>glukosa untuk buah</Tanda>}
      <Tanda at={[5, 3.75, 0.2]} kecil kuat>{jalan ? `${f.laju} gelembung tiap detik` : 'tidak ada gelembung'}</Tanda>
      <Tanda at={[-5.6, 2.45, 1.2]} kecil>{air ? 'ketuk: hentikan air' : 'ketuk: siram'}</Tanda>
    </Ruang>
  );
};

/* ------------------------------------------------- presentation card */
export const KartuScene: React.FC = () => {
  const { kartu, catat, kering } = foto.use((s) => s);
  const [im, setIm] = useState<HTMLImageElement[] | null>(null);
  useEffect(() => {
    let ada = true;
    void siapPoster().then((x) => ada && setIm(x));
    return () => void (ada = false);
  }, []);
  const [w, d] = [14.4, (14.4 * PH) / PW];
  return (
    <Ruang bingkai={{ w: 16, h: 11.2, at: [0, 5.2, 0], iso: [0, 1.6, 18], tepat: [0, 0.4, 18] }}>
      <Berdiri z={-0.6} w={w} d={d}>
        {im && <Poster im={im} w={w} d={d} isi={[kartu, catat, kering]} />}
        <Pita x={-w / 2 + 0.15} z={-d / 2 + 0.15} putar={0.72} y={0.07} />
        <Pita x={w / 2 - 0.15} z={-d / 2 + 0.15} putar={-0.72} y={0.07} />
      </Berdiri>
    </Ruang>
  );
};
const Poster: React.FC<{ im: HTMLImageElement[]; w: number; d: number; isi: [Parameters<typeof gambarPoster>[2], Parameters<typeof gambarPoster>[3], boolean] }> = ({ im, w, d, isi }) => {
  const invalidate = useThree((s) => s.invalidate);
  const t = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = PW;
    c.height = PH;
    const x = new THREE.CanvasTexture(c);
    x.colorSpace = THREE.SRGBColorSpace;
    x.anisotropy = 16;
    return x;
  }, []);
  useEffect(() => () => t.dispose(), [t]);
  useEffect(() => {
    gambarPoster((t.image as HTMLCanvasElement).getContext('2d')!, im, ...isi);
    t.needsUpdate = true;
    invalidate();
  }, [t, im, ...isi, invalidate]); // eslint-disable-line
  return <mesh position={[0, 0.02, 0]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[w, d]} /><meshStandardMaterial map={t} emissive="#fff6ea" emissiveMap={t} emissiveIntensity={0.2} roughness={0.95} envMapIntensity={0.55} /></mesh>;
};
