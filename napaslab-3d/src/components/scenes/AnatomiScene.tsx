import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Tanda, ketukan } from '../three/kertas';
import { Hidupkan } from '../three/efek';
import { Diam, sinar } from '../three/alat';
import { Sentuh } from '../three/adegan';
import { bola, part, silinder, type Geo } from '../three/model';
import { Dudukan, Patung, TAPAK, Udara, kakiStasiun, lensa } from '../three/patung';
import { hembus } from '../three/anatomi';
import { TukarGas } from '../three/tukar';
import { anatomiStore, gantiZoom, kalimatAnatomi, pilihOrgan } from '../../store/labStore';
import { useUi } from '../../store/uiStore';
import { ORGAN, SEMUA_ORGAN, type OrganId } from '../../math/napas';
import { Kalimat, useNapasAnatomi, type Napasnya } from './bersama';

/* Module 1: the bust breathes with the finger or by itself; the round station shows one alveolus, much enlarged. */

const S = 0.74;
export const BUST: [number, number, number] = [-2.35, TAPAK * S, -0.6];
const ZOOM: [number, number, number] = [3.55, 3.05, -0.2];
const R_LENSA = 2.02;
/** Label [x, y] and the place on the organ it points to, in the space of the bust. */
const LABEL: Record<OrganId, [number, number, number, number]> = {
  hidung: [-3.5, 7.85, -1.0, 7.3], faring: [2.5, 7.35, -0.14, 6.85], laring: [2.9, 6.62, -0.1, 6.1], trakea: [3.35, 5.86, 0.0, 5.25],
  bronkus: [4.35, 4.5, 0.42, 4.12], bronkiolus: [-4.25, 4.3, -1.3, 3.36], paru: [-4.3, 2.75, -2.0, 2.45], diafragma: [4.35, 1.5, 1.6, 1.72],
};
const garis = (): Geo => [part(silinder(0.018, 0.018, 1, 8), '#26477d', { p: [0, 0.5, 0] })];
const titik = (): Geo => [part(bola(14, 10), '#26477d')];
const [V, W, Y] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
const Label: React.FC<{ o: OrganId; n: React.RefObject<Napasnya>; kuat: boolean }> = ({ o, n, kuat }) => {
  const [x, y, a, b] = LABEL[o];
  const [g, t] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  useFrame(() => {
    // the line keeps touching its organ while everything breathes
    V.set(a, b, 0.3);
    W.copy(V);
    const { d, p } = n.current.g;
    V.add(hembus(W.clone(), d, 0).sub(W)).add(hembus(W.clone(), 0, p).sub(W)).setZ(1.05);
    t.current!.position.copy(V);
    W.set(x, y, 1.05).sub(V);
    g.current!.position.copy(V);
    g.current!.quaternion.setFromUnitVectors(Y, W.clone().normalize());
    g.current!.scale.set(1, W.length(), 1);
  });
  return (
    <>
      <group ref={g}><Diam n="lb-garis" b={garis} bayang={false} /></group>
      <group ref={t}><Diam n="lb-titik" b={titik} scale={kuat ? 0.09 : 0.06} bayang={false} /></group>
      <Tanda at={[x, y, 1.05]} kuat={kuat} onKetuk={() => pilihOrgan(o)}>{o === 'paru' ? 'Paru-Paru' : ORGAN[o].nama}</Tanda>
    </>
  );
};
/** Two lines from the lung to the station: this small place, enlarged. */
const Sorotan: React.FC = () => {
  const [ax, ay, az] = [BUST[0] + 1.9 * S, BUST[1] + 2.5 * S, BUST[2] + 0.75];
  return <>{[1, -1].map((k) => { V.set(ax, ay + k * 0.16, az); W.set(ZOOM[0] - R_LENSA * 0.62, ZOOM[1] + k * R_LENSA * 0.78, ZOOM[2]).sub(V); const q = new THREE.Quaternion().setFromUnitVectors(Y, W.clone().normalize()); return <mesh key={k} position={V.clone().addScaledVector(W, 0.5)} quaternion={q} material={sinar('#26477d', 1, 0.5)}><cylinderGeometry args={[0.018, 0.018, W.length(), 8]} /></mesh>; })}<mesh position={[ax, ay, az]} material={sinar('#26477d', 1)}><torusGeometry args={[0.17, 0.022, 10, 36]} /></mesh></>;
};
const Isi: React.FC = () => {
  const s = anatomiStore.use((q) => q);
  const label = useUi((q) => q.label);
  const n = useNapasAnatomi();
  return (
    <>
      <Hidupkan />
      <Kertas x={-2.35} z={-0.1} w={7.2} d={4.9} pita="sudut" />
      <Kertas x={3.75} z={-0.1} w={4.6} d={4.9} pita="sudut" />
      <group position={[BUST[0], 0.04, BUST[2]]} scale={S}><Dudukan /></group>
      <group position={BUST} scale={S}>
        <Patung gerak={() => n.current.g} sorot={s.organ} kerja={() => n.current.kerja} onOrgan={pilihOrgan} />
        <Udara v={() => n.current.v} masuk={() => n.current.masuk} gerak={() => n.current.g} />
        {SEMUA_ORGAN.filter((o) => (label && !s.zoom && !s.organ) || o === s.organ).map((o) => <Label key={o} o={o} n={n} kuat={o === s.organ} />)}
      </group>
      <Sorotan />
      <group position={[ZOOM[0], 0.04, ZOOM[2] - 0.35]}><Diam n="st-kaki" b={() => kakiStasiun(4.2, ZOOM[1] - R_LENSA)} /></group>
      <group position={ZOOM}>
        <Diam n="st-lensa" b={() => lensa(R_LENSA, false)} />
        <mesh position={[0, 0, -0.75]} receiveShadow><circleGeometry args={[R_LENSA, 72]} /><meshStandardMaterial color="#fdf7f2" roughness={0.95} /></mesh>
        <group scale={0.72} position={[0, -0.28, 0.12]}><TukarGas masuk={() => n.current.masuk} v={() => n.current.v} /></group>
        <Sentuh w={3.8} h={3.8} d={0.3} position={[0, 0, 0.7]} {...ketukan(gantiZoom)} />
        {label && <Tanda at={[0, R_LENSA + 0.3, 0]} kuat={s.zoom} onKetuk={gantiZoom}>{s.zoom ? 'Alveolus' : 'Zoom Alveolus'}</Tanda>}
        {s.zoom && label && <><Tanda at={[-0.55, 0.3, 0.6]} warna="#1d6fc4">O₂</Tanda><Tanda at={[0.62, 0.1, 0.6]} warna="#b04a77">CO₂</Tanda><Tanda at={[-1.5, -1.62, 0.5]} kecil>Kapiler darah</Tanda><Tanda at={[1.5, 1.05, 0.5]} kecil>Darah kaya oksigen</Tanda></>}
      </group>
      {!s.organ && !s.zoom && <><Tanda at={[1.75, 0.08, 2.6]} kecil warna="#1d6fc4">{'● Oksigen (O₂)'}</Tanda>
      <Tanda at={[4.75, 0.08, 2.6]} kecil warna="#b04a77">{'● Karbon dioksida (CO₂)'}</Tanda></>}
      <Kalimat judul={kalimatAnatomi(s)} dekat={s.zoom ? [ZOOM[0], 0, 2.4] : s.organ ? [BUST[0], 0, 3.0] : undefined} s={s.zoom ? 0.42 : 0.56} />
    </>
  );
};
const SEMUA: Bingkai = { w: 12.9, h: 9.4, at: [0.05, 2.85, 0.6], iso: [0, 3.75, 13] };
export const AnatomiScene: React.FC = () => {
  const zoom = anatomiStore.use((q) => q.zoom);
  const organ = anatomiStore.use((q) => q.organ);
  const b: Bingkai = zoom ? { w: 5.4, h: 6.5, at: [ZOOM[0], 2.3, 0], iso: [0, 3.75, 13] } : organ ? { w: 7.4, h: 8.5, at: [BUST[0], 2.95, 0], iso: [0, 3.75, 13] } : SEMUA;
  return <Ruang bingkai={b}><Isi /></Ruang>;
};
