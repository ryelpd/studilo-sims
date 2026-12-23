import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, Tanda, ketukan } from '../three/kertas';
import { Diam, sinar } from '../three/alat';
import { Hidupkan, Kilau, mantul } from '../three/efek';
import { Sentuh, Tokoh, useJam, useLuncur, type Jam } from '../three/adegan';
import { Aliran, Pijar, titikIndra, type Jenis } from '../three/arus';
import { Organ } from '../three/indra5';
import { TINGGI, alas } from '../three/organ';
import { pakai } from '../three/gaya';
import { rangkaBaru, type Pose } from '../three/orang';
import { AVATAR_G, antara, melambai, kedip } from '../three/tokoh';
import { kotak, part, putar, type Geo, type V3 } from '../three/model';
import { kalimatKenal, kenali, kenalStore } from '../../store/labStore';
import { INDRA, SEMUA_INDRA, type IndraId } from '../../math/indra';

/* Module 1: a child on a stage, and next to it the five senses as large models on a stepped cabinet. */

const BINGKAI: Bingkai = { w: 14.8, h: 9.6, at: [0, 2.35, 0], iso: [0, 4.6, 13] };
const [S, X0, Z0, Y0] = [1.62, -5.1, -0.2, 0.42];
/** Foot of every model. */
const DI: Record<IndraId, V3> = { mata: [-1.35, 1.62, -1.9], telinga: [2.2, 1.62, -1.9], hidung: [5.75, 1.62, -1.9], lidah: [0.45, 0.42, 1.25], kulit: [4.0, 0.42, 1.25] };
const RASA: Record<IndraId, Jenis[]> = { mata: ['cahaya'], telinga: ['bunyi'], hidung: ['aroma'], lidah: ['manis', 'asin', 'asam', 'pahit'], kulit: ['lembut', 'kasar', 'dingin', 'hangat'] };
/** From where it comes, seen from the middle of the model. */
const ASAL: Record<IndraId, V3> = { mata: [-1.9, 0.75, 1.7], telinga: [-2.0, 0.5, 1.3], hidung: [-0.6, -1.0, 2.0], lidah: [-1.5, 0.2, 1.7], kulit: [-1.7, 0.4, 1.4] };
const TUJU: Record<IndraId, V3> = { mata: [0, -0.12, 0.42], telinga: [-0.05, 0, 0.35], hidung: [0, -0.5, 0.6], lidah: [0, -0.3, 0.85], kulit: [0, 0.1, 0.25] };

const tangga = (): Geo => [
  part(kotak(10.6, 1.56, 2.3, 0.1), '#e9c48c', { p: [2.2, 0.8, -1.95] }), part(kotak(10.8, 0.12, 2.5, 0.05), '#fff6e6', { p: [2.2, 1.56, -1.95] }),
  part(kotak(7.6, 0.36, 2.5, 0.08), '#e9c48c', { p: [2.2, 0.2, 1.25] }), part(kotak(7.8, 0.1, 2.7, 0.04), '#fff6e6', { p: [2.2, 0.37, 1.25] }),
  ...[-1.35, 2.2, 5.75].map((x) => part(kotak(2.9, 1.0, 0.06, 0.03), '#dcb074', { p: [x, 0.78, -0.79] })),
];
const panggung = (): Geo => [part(putar([[0, 0], [1.75, 0], [1.85, 0.05], [1.85, 0.3], [1.78, 0.4], [0, 0.42]], 72), (v) => (v.y > 0.09 && v.y < 0.27 ? '#7fb0de' : '#fff6e6'))];

const V = new THREE.Vector3();
/** Threads of light from the child's own eye, ear… to the large model. */
const Benang: React.FC<{ dari: (o: THREE.Vector3) => void; ke: V3; jam: Jam; k: () => number }> = ({ dari, ke, jam, k }) => {
  const g = useRef<THREE.Group>(null);
  const [a, c, b] = useMemo(() => [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], []);
  useFrame(() => {
    dari(a);
    b.set(...ke);
    c.copy(a).lerp(b, 0.5).setY(Math.max(a.y, b.y) + 0.7);
    const q = k();
    g.current!.children.forEach((o, i) => {
      const u = (i + ((jam.current * 1.6) % 1)) / 26;
      o.position.copy(a).multiplyScalar((1 - u) ** 2).addScaledVector(c, 2 * u * (1 - u)).addScaledVector(b, u * u);
      o.scale.setScalar(Math.max(0.0001, 0.045 * q * Math.min(1, u * 8) * Math.min(1, (1 - u) * 6)));
    });
  });
  return <group ref={g}>{Array.from({ length: 26 }, (_, i) => <mesh key={i} material={sinar('#ffc02e', 1.2)}><sphereGeometry args={[1, 10, 8]} /></mesh>)}</group>;
};
const Model: React.FC<{ id: IndraId; f: number; jam: Jam }> = ({ id, f, jam }) => {
  const { pilih, no } = kenalStore.use((s) => s);
  const aktif = pilih === id;
  const k = useLuncur(aktif ? 1 : 0, 5);
  const redup = useLuncur(pilih && !aktif ? 1 : 0, 5);
  const g = useRef<THREE.Group>(null);
  const sejak = useRef(0);
  const p = DI[id];
  useFrame(() => {
    if (!aktif) sejak.current = jam.current;
    const m = aktif ? mantul(jam.current - sejak.current) : k.current;
    g.current!.scale.setScalar(0.97 + 0.2 * m - 0.08 * redup.current);
    g.current!.position.y = TINGGI + 0.1 + 0.28 * m;
    g.current!.position.z = 0.5 * k.current;
    g.current!.rotation.y = 0.09 * Math.sin(jam.current * 0.7 + f) * (1 - k.current);
  });
  const tengah = (o: V3): V3 => [o[0], TINGGI + 0.4 + o[1], o[2] + 0.5];
  return (
    <group position={p}>
      <Diam n={`or-alas-${id}`} b={alas(INDRA[id].warna)} />
      <group ref={g} position={[0, TINGGI, 0]}><Organ id={id} k={() => k.current} /></group>
      <Aliran jenis={RASA[id]} dari={() => tengah(ASAL[id])} ke={() => tengah(TUJU[id])} k={() => k.current} n={id === 'telinga' ? 5 : 8} s={1.05} />
      <Sentuh w={2.5} h={3.1} d={1.6} position={[0, 1.35, 0.1]} {...ketukan(() => kenali(id))} />
      <Tanda at={[0, 0.12, 1.18]} kuat={aktif} warna={aktif ? INDRA[id].warna : undefined}>{INDRA[id].nama}</Tanda>
      <Kilau at={[0, TINGGI + 0.3, 1.0]} no={aktif ? no : 0} r={1.5} s={0.15} />
    </group>
  );
};
const Isi: React.FC = () => {
  const s = kenalStore.use((v) => v);
  const jam = useJam();
  const r = useMemo(() => rangkaBaru(AVATAR_G.budi), []);
  // from one gesture to the next in a movement
  const kini = useRef<{ i: IndraId | null; k: number; lama: Pose }>({ i: null, k: 1, lama: {} });
  const akhir = useRef<Pose>({});
  const ada = useLuncur(s.pilih ? 1 : 0, 5);
  const gerak = () => {
    const o = kini.current;
    if (o.i !== s.pilih) [o.i, o.k, o.lama] = [s.pilih, 0, akhir.current];
    o.k = Math.min(1, o.k + 0.045);
    const t = jam.current;
    const mau = s.pilih ? pakai(s.pilih, t, [0.5, 1.7, 0.6]) : Math.sin(t * 0.8) > 0.2 ? melambai(t) : { ...pakai(null, t), raut: 'senang' as const, mata: kedip(t) };
    const e = o.k * o.k * (3 - 2 * o.k);
    akhir.current = o.k < 1 ? antara(o.lama, mau, e) : s.pilih ? mau : antara(akhir.current, mau, 0.16);
    return { ...akhir.current, x: X0, z: Z0, yaw: 0.22 };
  };
  const titik = (i: IndraId) => (o: THREE.Vector3) => void titikIndra(r, i, S, Y0, 0, o);
  return (
    <>
      <Hidupkan />
      <Kertas x={-5.1} z={0.1} w={4.4} d={5.0} pita="tanpa" />
      <Diam n="i1-panggung" b={panggung} position={[X0, 0.04, Z0]} />
      <Diam n="i1-tangga" b={tangga} />
      <Tokoh gaya={AVATAR_G.budi} s={S} y={Y0 + 0.02} r={r} gerak={gerak} />
      {SEMUA_INDRA.map((i, n) => <Model key={i} id={i} f={n * 1.7} jam={jam} />)}
      {SEMUA_INDRA.map((i) => (
        <group key={i}>
          <Pijar di={titik(i)} k={() => (s.pilih === i ? 1 : s.pilih ? 0.0 : 0.72)} warna={INDRA[i].warna} r={(s.pilih === i ? 0.2 : 0.085) * (i === 'mata' ? 1.1 : i === 'kulit' ? 1.7 : i === 'telinga' ? 1.4 : 1)} />
          <TitikSentuh di={titik(i)} onKetuk={() => kenali(i)} r={i === 'kulit' ? 0.42 : i === 'telinga' ? 0.3 : 0.2} />
        </group>
      ))}
      {s.pilih && <Benang key={s.pilih} dari={titik(s.pilih)} ke={[DI[s.pilih][0] - 0.6, DI[s.pilih][1] + TINGGI + 1.0, DI[s.pilih][2] + 0.4]} jam={jam} k={() => ada.current} />}
      <Papan z={4.85} w={12.4} judul={kalimatKenal(s).judul} />
    </>
  );
};
const TitikSentuh: React.FC<{ di: (o: THREE.Vector3) => void; onKetuk: () => void; r: number }> = ({ di, onKetuk, r }) => {
  const m = useRef<THREE.Mesh>(null);
  useFrame(() => { di(V); m.current!.position.copy(V); });
  return <mesh ref={m} {...ketukan(onKetuk)}><sphereGeometry args={[r, 12, 10]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} /></mesh>;
};
export const IndraScene: React.FC = () => <Ruang bingkai={BINGKAI}><Isi /></Ruang>;
