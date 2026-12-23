import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { SUMBER, SUMBER_ID, indeks, type Pilih, type SumberId } from '../../math/iklim';
import { gantiSumber, kota } from '../../store/labStore';
import { Api, Diam, Putar } from '../three/alat';
import * as A from '../three/alam';
import { Baki, Termometer, Timbul } from '../three/alas';
import { ASAP, ASAP_MUDA, Butir, CO2, hembus, masuk, naik } from '../three/gas';
import { useDaya } from '../three/gerak';
import { Kertas, Tanda, ketukan } from '../three/kertas';
import { DOF, batang, bola, gradasi, kotak, part, silinder, type V3 } from '../three/model';
import { Ruang } from '../three/Ruang';

/* Modul 4A: a village and a town. Six places can burn something or use a clean way. */

const [W, D] = [22.4, 9.2];
const JZ = 3.2;
const TEMPAT: Record<SumberId, { at: [number, number]; w: number; d: number; tanda: V3 }> = {
  hutan: { at: [-8.3, -2.2], w: 5, d: 3.6, tanda: [-9.2, 0.4, -0.25] },
  sampah: { at: [-7.6, 1.2], w: 3, d: 1.8, tanda: [-7.4, 0.35, 2.15] },
  listrik: { at: [-3.4, -1.1], w: 3.6, d: 3.4, tanda: [-3.4, 0.35, 1.15] },
  pabrik: { at: [2.7, -1.1], w: 4.4, d: 3.6, tanda: [2.7, 0.35, 1.15] },
  pltu: { at: [8, -1.4], w: 5, d: 4.4, tanda: [8, 0.35, 1.45] },
  kendaraan: { at: [0, JZ], w: 21.6, d: 1.8, tanda: [2.7, 0.3, 4.55] },
};
const Asap: React.FC<{ at: V3; n?: number; r?: number; t?: number }> = ({ at, n = 24, r = 0.42, t = 3 }) => (
  <>
    <Butir n={n * 2} m={ASAP} r={r * 1.5} lama={3.6} on kembang jalur={naik(at, t, 0.1, 1.1, 0.55)} />
    <Butir n={n} m={CO2} r={0.095} lama={3.4} on jalur={naik(at, t * 0.95, 0.14, 1.2, 0.75)} />
  </>
);

/* ------------------------------------------------- places */
const HT: Array<[number, number, number]> = [[-1.7, -0.9, 1.05], [-0.4, -1.1, 1.15], [1, -0.85, 1.05], [-1.2, 0.45, 0.95], [0.3, 0.4, 1], [1.7, 0.35, 0.9]];
const Hutan: React.FC<{ p: Pilih }> = ({ p }) => {
  const k = useDaya(true, 0.3);
  if (p === 'cemar') return (
    <>
      <Diam n="hutan-bakar" m={DOF} b={() => [part(kotak(4.7, 0.04, 3.2, 0.02), '#5b4a3c', { p: [0, 0.03, 0] }), ...HT.flatMap(([x, z, s], i) => A.geser(i % 2 ? A.arang() : A.cemara(), [x, 0.03, z], s * 1.1, i))]} />
      {HT.map(([x, z, s], i) => <Api key={i} k={k} at={[x + 0.12, 0.05, z + 0.28]} s={1.25 * s + (i % 3) * 0.2} />)}
      <Asap at={[-0.9, 1.5, -0.4]} n={26} r={0.55} /><Asap at={[0.9, 1.5, -0.3]} n={24} r={0.5} />
    </>
  );
  if (p === 'bersih') return (
    <>
      <Diam n="hutan-tanam" m={DOF} b={() => [part(kotak(4.7, 0.04, 3.2, 0.02), '#6fae4c', { p: [0, 0.03, 0] }), ...HT.flatMap(([x, z, s], i) => (i % 3 === 2 ? [] : A.geser(A.pohon(), [x, 0.03, z], s * 0.86, i))), ...HT.map(([x, z]) => part(bola(14, 8), '#7a5434', { p: [x + 0.5, 0.05, z + 0.42], s: [0.24, 0.09, 0.2] }))]} />
      <Diam n="hutan-bibit" m={A.DUASISI} b={() => HT.flatMap(([x, z], i) => A.geser(A.bibit(), [x + 0.5, 0.08, z + 0.42], 1.05, i))} />
      <Butir n={26} m={CO2} r={0.08} lama={3.6} on jalur={masuk([-0.2, 1.5, -0.4], 2.6, 1.3)} />
    </>
  );
  return <Diam n="hutan-kosong" m={DOF} b={() => [part(kotak(4.7, 0.04, 3.2, 0.02), '#b99a6a', { p: [0, 0.03, 0] }), ...HT.flatMap(([x, z, s]) => [part(silinder(0.17 * s, 0.22 * s, 0.24, 18), '#8a5d38', { p: [x, 0.15, z] }), part(silinder(0.165 * s, 0.165 * s, 0.02, 18), '#dcb887', { p: [x, 0.275, z] })]), ...A.geser(A.semak(), [2, 0.03, -0.9], 0.55)]} />;
};
const Sampah: React.FC<{ p: Pilih }> = ({ p }) => {
  const k = useDaya(true, 0.3);
  return (
    <>
      <Diam n="sampah-alas" m={DOF} b={() => [part(kotak(2.8, 0.04, 1.6, 0.02), '#b99a6a', { p: [0, 0.03, 0] })]} />
      {p === 'cemar' && <><Diam n="sampah" m={DOF} b={A.tumpukSampah} /><Api k={k} at={[0, 0.4, 0]} s={1.05} /><Api k={k} at={[-0.35, 0.25, 0.12]} s={0.7} /><Api k={k} at={[0.38, 0.25, 0.08]} s={0.75} /><Asap at={[0, 1, 0]} n={20} r={0.36} t={2.6} /></>}
      {p === 'bersih' && <Diam n="kompos" m={DOF} b={() => [...A.geser(A.kompos(), [-0.6, 0.04, 0], 1), ...([['#3f9b4f', 0.45], ['#e8b33a', 1.05]] as const).flatMap(([c, x]) => [part(silinder(0.24, 0.19, 0.6, 22), c, { p: [x, 0.35, 0.05] }), part(silinder(0.26, 0.26, 0.06, 22), '#3c4148', { p: [x, 0.68, 0.05] }), part(bola(10, 8), '#ffffff', { p: [x, 0.4, 0.26], s: [0.09, 0.09, 0.02] })])]} />}
    </>
  );
};
const Listrik: React.FC<{ p: Pilih }> = ({ p }) => {
  const kaca = p === 'cemar' ? '#ffd44d' : p === 'bersih' ? '#bfe3f4' : '#8fb4c9';
  return (
    <>
      <group scale={1.25}><Diam n={`rumah${kaca}`} m={DOF} b={() => [...A.rumah('#f6ecd9', '#c8573a', kaca), ...(p === 'bersih' ? [-1, 1].flatMap((s) => [-0.3, 0.3].map((q) => part(kotak(0.24, 0.42, 0.03, 0.01), '#4f8f6b', { p: [s * 0.66 + q * 1.05, 0.68, 0.86], r: [0, q > 0 ? 0.9 : -0.9, 0] }))) : [])]} /></group>
      {p !== 'kosong' && <group position={[1.36, 0.95, 0.35]} rotation-y={Math.PI / 2} scale={1.25}><Diam n="ac" b={A.ac} /></group>}
      {p === 'cemar' && <>{[-0.82, 0.82].map((x) => <pointLight key={x} position={[x, 0.95, 1.5]} color="#ffcf4d" intensity={2.4} distance={3} />)}<Butir n={14} m={CO2} r={0.08} lama={3} on jalur={hembus([1.6, 1, 0.35], [0.7, 0.4, 0.3], 0.9, 1.2, 0.4)} /></>}
      <Diam n="rumah-kebun" m={DOF} b={() => [...A.geser(A.pohon(), [-1.55, 0, -0.95], 0.85), ...A.geser(A.semak(), [1.35, 0, 1.15], 0.7), ...A.geser(A.semak(), [-1.4, 0, 1.1], 0.8)]} />
    </>
  );
};
const Pabrik: React.FC<{ p: Pilih }> = ({ p }) =>
  p === 'kosong' ? <Lahan w={3.8} d={2.6} /> : (
    <>
      <Diam n="pabrik" m={DOF} b={() => [...A.geser(A.pabrikBadan(), [0, 0, 0.1], 1.12), ...A.geser(A.cerobong(2.9), [-1.15, 0, -1.25], 1), ...A.geser(A.cerobong(2.5), [-0.35, 0, -1.25], 1)]} />
      {p === 'cemar' ? <><Asap at={[-1.15, 2.95, -1.25]} /><Asap at={[-0.35, 2.55, -1.25]} n={20} /></> : <Diam n="pabrik-surya" b={() => [[-1.15, 0], [0.02, 0], [1.18, 0]].flatMap(([x]) => { const g = A.panelSurya(1.05, 1.5); g.forEach((q) => q.applyMatrix4(new THREE.Matrix4().makeRotationZ(0.45).setPosition(x, 1.86, 0.1))); return g; })} />}
    </>
  );
const Pltu: React.FC<{ p: Pilih }> = ({ p }) => {
  const k = useDaya(true, 0.4);
  if (p === 'kosong') return <Lahan w={4.4} d={3.4} />;
  if (p === 'cemar') return (
    <>
      <Diam n="pltu" m={DOF} b={() => [...A.geser(A.menaraDingin(), [-1.25, 0, -0.75], 1.25), part(kotak(1.9, 1.15, 1.4, 0.04), '#9aa5ad', { p: [0.75, 0.58, -0.3] }), part(kotak(1.98, 0.1, 1.48, 0.03), '#6d7880', { p: [0.75, 1.18, -0.3] }), ...[-0.5, 0, 0.5].map((x) => part(kotak(0.3, 0.34, 0.05, 0.01), '#d4e7f1', { p: [0.75 + x, 0.7, 0.41] })), ...A.geser(A.cerobong(3.5, 0.24), [1.25, 0, -1.4]), ...A.geser(A.batuBara(), [-0.6, 0, 1.15], 1.15), ...A.geser(A.batuBara(), [0.35, 0, 1.3], 0.8, 1), ...batang([-0.3, 0.45, 1], [0.55, 1.05, 0.3], 0.07, '#5d666e')]} />
      <Asap at={[1.25, 3.55, -1.4]} n={30} r={0.5} />
      <Butir n={30} m={ASAP_MUDA} r={0.8} lama={3.6} on kembang jalur={naik([-1.25, 2.6, -0.75], 2.1, 0.4, 0.7, 0.3)} />
    </>
  );
  return (
    <>
      {([[-1.3, -1, 2.9], [0.9, -1.35, 3.2]] as const).map(([x, z, h], i) => <group key={i} position={[x, 0, z]}><Diam n={`kincir${h}`} b={() => A.tiangKincir(h)} /><group position={[0, h, 0.24]} scale={1.05}><Putar k={k} laju={1.5 + i * 0.3}><Diam n="baling" b={A.balingKincir} /></Putar></group></group>)}
      {[[-1.45, 0.75], [0.1, 0.75], [1.65, 0.75]].map(([x, z], i) => <group key={i} position={[x, 0, z]}><Diam n="kaki-panel" b={A.kakiPanel} /><group position={[0, 0.48, 0]} rotation-x={0.7}><Diam n="panel" b={() => A.panelSurya(1.4, 0.95)} /></group></group>)}
    </>
  );
};
const Lahan: React.FC<{ w: number; d: number }> = ({ w, d }) => <Diam n={`lahan${w}`} m={DOF} b={() => [part(kotak(w, 0.04, d, 0.02), (v) => gradasi('#a9cf7f', '#c6dd9f', 0.5 + 0.5 * Math.sin(v.x * 3) * Math.cos(v.z * 4)), { p: [0, 0.03, 0] }), ...[-1, 1].flatMap((a) => [-1, 1].flatMap((b) => batang([(a * w) / 2, 0, (b * d) / 2], [(a * w) / 2, 0.42, (b * d) / 2], 0.04, '#c99760')))]} />;

/** Drives along the road and comes back at the other end. */
const Jalan: React.FC<{ x0: number; z: number; v: number; children: React.ReactNode }> = ({ x0, z, v, children }) => {
  const g = useRef<THREE.Group>(null);
  const x = useRef(x0);
  const w = useRef(0);
  useFrame((_, dt) => {
    const t = Math.min(dt, 0.05);
    w.current += t;
    x.current += v * t;
    const U = W / 2 - 1.1;
    if (Math.abs(x.current) > U) x.current = -Math.sign(v) * U;
    const s = Math.min(1, (U - Math.abs(x.current)) * 1.6 + 0.001);
    g.current!.position.set(x.current, 0.06 + 0.008 * Math.sin(w.current * 21), z);
    g.current!.scale.setScalar(Math.max(0.001, s));
  });
  return <group ref={g} rotation-y={v < 0 ? Math.PI : 0}>{children}</group>;
};
const Kendaraan: React.FC<{ p: Pilih }> = ({ p }) => {
  if (p === 'kosong') return null;
  if (p === 'bersih') return (
    <>
      <Jalan x0={-6} z={0.38} v={1.2}><Diam n="bus" b={A.bus} /></Jalan>
      {[-1, 1.6, 6.5].map((x, i) => <Jalan key={x} x0={x} z={i === 1 ? -0.42 : 0.42} v={i === 1 ? -1 : 1.2}><Pesepeda c={['#2f6fd0', '#e2453c', '#8757b8'][i]} /></Jalan>)}
    </>
  );
  const knalpot = (x: number, y: number, z: number) => <><Butir n={28} m={ASAP} r={0.34} lama={1.9} on kembang jalur={hembus([x, y, z], [-1, 0.25, 0], 1.5, 0.8)} /><Butir n={14} m={CO2} r={0.08} lama={2} on jalur={hembus([x, y, z], [-1, 0.3, 0], 1.6, 1.1, 0.4)} /></>;
  return (
    <>
      <Jalan x0={-7} z={0.4} v={1.5}><Diam n="truk" b={A.truk} /><Butir n={34} m={ASAP} r={0.42} lama={2.2} on kembang jalur={naik([0.46, 1.5, 0.33], 1.4, 0.05, -1.2, 0.3)} /><Butir n={18} m={CO2} r={0.085} lama={2.2} on jalur={naik([0.46, 1.5, 0.33], 1.5, 0.08, -1.3, 0.5)} /></Jalan>
      {([['#d9483f', 0.5, 0.4, 1.5], ['#3b78c9', 5, -0.42, -1.9], ['#e8e4da', -3, -0.42, -1.9], ['#5a8f57', 7.6, 0.4, 1.5]] as const).map(([c, x, z, v]) => <Jalan key={c} x0={x} z={z} v={v}><Diam n={`mobil${c}`} b={() => A.mobilKecil(c)} />{knalpot(-0.78, 0.2, 0.18)}</Jalan>)}
    </>
  );
};
const Pesepeda: React.FC<{ c: string }> = ({ c }) => <group scale={1.15}><Diam n={`sepeda${c}`} b={() => [...A.sepeda(c), part(bola(16, 12), '#f3a23c', { p: [-0.04, 0.88, 0], s: [0.13, 0.22, 0.12], r: [0, 0, -0.3] }), part(bola(18, 14), '#c98e62', { p: [0.08, 1.19, 0], s: 0.115 }), part(bola(18, 10), '#ffffff', { p: [0.07, 1.25, 0], s: [0.135, 0.085, 0.125] }), ...[-1, 1].flatMap((k) => [...batang([0.03, 0.98, k * 0.12], [0.21, 0.73, k * 0.14], 0.03, '#c98e62'), ...batang([-0.12, 0.68, k * 0.06], [0.08, 0.52, k * 0.08], 0.05, '#34507a'), ...batang([0.08, 0.52, k * 0.08], [-0.03, 0.24 + k * 0.06, k * 0.08], 0.04, '#34507a')])]} /></group>;

const ISI: Record<SumberId, React.FC<{ p: Pilih }>> = { hutan: Hutan, sampah: Sampah, listrik: Listrik, pabrik: Pabrik, pltu: Pltu, kendaraan: Kendaraan };
export const KotaScene: React.FC = () => {
  const { pilih, isi } = kota.use((s) => s);
  const n = indeks(isi);
  return (
    <Ruang bingkai={{ w: 24.8, h: 10.2, at: [0, 1.9, 0.2], iso: [0, 9.6, 18], tepat: [0, 3, 18] }}>
      <Kertas w={23.8} d={10.9} z={0.5} bawah judul="Desa dan Kota" catatan="Ketuk satu tempat untuk mengganti pilihannya" />
      <Baki w={W + 0.4} d={D + 0.4} />
      <group position={[0, 0.3, 0]}>
        <Diam n="kota-tanah" m={DOF} b={() => [part(kotak(W, 0.1, D, 0.04), '#86bf5b', { p: [0, -0.02, 0] }), part(kotak(W / 2 - 0.25, 0.1, D, 0.04), '#c9ccc0', { p: [W / 4 + 0.12, -0.015, 0] }), part(kotak(W, 0.12, 1.7, 0.02), '#6a7078', { p: [0, -0.01, JZ] }), ...[-1, 1].map((k) => part(kotak(W, 0.14, 0.12, 0.02), '#d9d5cc', { p: [0, 0.01, JZ + k * 0.88] })), ...Array.from({ length: 15 }, (_, i) => part(kotak(0.75, 0.01, 0.08, 0.003), '#ffffff', { p: [-10.4 + i * 1.485, 0.055, JZ] })), ...[-5.6, 5.4, 10.6].flatMap((x, i) => A.geser(A.pohon(), [x, 0.03, i ? 1.7 : -3.7], 0.62, i)), ...[-10.4, -5.2, 0.3].flatMap((x) => A.geser(A.semak(), [x, 0.03, 1.6], 0.6))]} />
        {SUMBER_ID.map((id) => {
          const t = TEMPAT[id];
          const Isi = ISI[id];
          return (
            <group key={id} position={[t.at[0], 0.03, t.at[1]]}>
              <Timbul key={isi[id]}><Isi p={isi[id]} /></Timbul>
              <mesh position={[0, id === 'kendaraan' ? 0.4 : 1, 0]} visible={false} {...ketukan(() => gantiSumber(id))}><boxGeometry args={[t.w, id === 'kendaraan' ? 0.8 : 2, t.d]} /></mesh>
            </group>
          );
        })}
        <group position={[-0.45, 0.03, -3.4]}><Termometer h={4.6} ungu isi={() => n / 100} tanda={[[0, '0'], [0.25, ''], [0.5, '50'], [0.75, ''], [1, '100']]} /></group>
        {/* CO₂ that stays above the town */}
        <Butir n={90} isi={Math.min(1, Math.max(0, (n - 24) / 74))} m={CO2} r={0.1} lama={8} on={n > 26} jalur={(a, b, c, u, o) => void o.set((a - 0.5) * 20 + 1.4 * u, 4.7 + 1.1 * b + 0.15 * Math.sin(u * 9 + a * 6), -3 + 3 * c)} />
      </group>
      <Tanda at={[-0.45, 5.6, -3.3]} kuat>{`Indeks CO₂: ${n}`}</Tanda>
      {SUMBER_ID.map((id) => <Tanda key={id} at={TEMPAT[id].tanda} kecil kuat={pilih === id}>{isi[id] === 'kosong' ? SUMBER[id].nama : isi[id] === 'cemar' ? SUMBER[id].cemar : SUMBER[id].bersih}</Tanda>)}
    </Ruang>
  );
};
