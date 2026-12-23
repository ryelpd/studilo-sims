import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ruang } from '../three/Ruang';
import { Kalimat, PENUH, dekat } from './bersama';
import { Tanda, ketukan } from '../three/kertas';
import { Hidupkan, Kilau } from '../three/efek';
import { Sentuh, useJam, useLuncur } from '../three/adegan';
import { Diam } from '../three/alat';
import { cincin, papan as papanG, part, type Geo } from '../three/model';
import { bintang } from '../three/efek';
import { Pentas } from '../three/panggung';
import { LY, Latar } from '../three/latar';
import { kalimatPeran, peranStore, pilihTokoh, wargaStore } from '../../store/labStore';
import { AKU, PERAN, akuDi, type LingkunganId } from '../../math/warga';
import { DI, LAKON, TINGGI, TOKOH, Tulisan } from './lakonPeran';
import { TigaPeran } from './TigaPeran';

/* Module 1: three settings full of people. A tap brings one of them near; the spotlight follows the child through all three. */

const bintangKecil = (): Geo => [papanG(bintang(5, 0.26, 0.12), 0.1, 0.03, '#ffc93c', {}, true)];
const lingkar = (): Geo => [part(cincin(0.72, 0.045, 64), '#ffb52e', { r: [Math.PI / 2, 0, 0] })];
/** The child wears a star, wherever it goes. */
const Penanda: React.FC<{ at: [number, number, number]; jam: React.RefObject<number>; kuat: boolean }> = ({ at, jam, kuat }) => {
  const [g, c] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const k = useLuncur(kuat ? 1 : 0, 6);
  useFrame(() => {
    g.current!.position.y = at[1] + 0.07 * Math.sin(jam.current * 2.4);
    g.current!.rotation.y = jam.current * 1.4;
    c.current!.scale.setScalar(Math.max(0.001, k.current * (1 + 0.05 * Math.sin(jam.current * 4))));
  });
  return (
    <>
      <group ref={g} position={at}><Diam n="bintangaku" b={bintangKecil} /></group>
      <group ref={c} position={[at[0], 0.03, at[2]]}><Diam n="lingkaraku" b={lingkar} bayang={false} /></group>
    </>
  );
};
const Lampu: React.FC<{ at: [number, number, number]; on: boolean }> = ({ at, on }) => {
  const k = useLuncur(on ? 1 : 0, 5);
  const l = useRef<THREE.SpotLight>(null);
  const m = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(() => { l.current!.intensity = 130 * k.current; m.current!.opacity = 0.13 * k.current; });
  useEffect(() => { l.current!.target.position.set(at[0], 0, at[2]); l.current!.target.updateMatrixWorld(); });
  return (
    <>
      <spotLight ref={l} position={[at[0], 7, at[2] + 2]} angle={0.22} penumbra={0.6} color="#ffe9a8" intensity={0} />
      <mesh position={[at[0], 2.6, at[2]]}><coneGeometry args={[1.15, 5.2, 40, 1, true]} /><meshBasicMaterial ref={m} color="#fff0b0" transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} /></mesh>
    </>
  );
};
const Diorama: React.FC<{ di: LingkunganId }> = ({ di }) => {
  const s = peranStore.use((x) => x);
  const aku = wargaStore.use((x) => x.aku);
  const jam = useJam();
  const a = akuDi(di);
  return (
    <group position={[0, LY, 0]}>
      <Latar di={di} />
      <Tulisan di={di} />
      <Pentas lakon={LAKON[di]} jam={jam} di={di} />
      {TOKOH[di].map((t) => {
        const [x, , z] = DI[t];
        const h = TINGGI[t] ?? 2.75;
        return (
          <group key={t} position={[x, 0, z]}>
            <Sentuh w={t === 'ibu' || t === 'adik' ? 1.1 : 1.7} h={h} d={0.9} position={[0, h / 2, 0.1]} {...ketukan(() => pilihTokoh(t))} />
            {(!s.pilih || s.pilih === t) && <Tanda at={[0, h + (t === a ? 0.62 : 0.24), 0]} kuat={s.pilih === t} onKetuk={() => pilihTokoh(t)}>{t === a ? `Aku (${AKU[aku]})` : PERAN[t].nama}</Tanda>}
            <Kilau at={[0, h * 0.7, 0.4]} no={s.pilih === t ? s.no : 0} r={1.1} s={0.12} />
          </group>
        );
      })}
      <Penanda at={[DI[a][0], (TINGGI[a] ?? 2.75) + 0.12, DI[a][2]]} jam={jam} kuat={!!s.sorot || s.pilih === a} />
      <Lampu at={DI[a]} on={!!s.sorot} />
    </group>
  );
};
const Isi: React.FC = () => {
  const s = peranStore.use((x) => x);
  const di = wargaStore.use((x) => x.di);
  return (
    <>
      <Hidupkan />
      {s.sorot === 'usai' ? <TigaPeran /> : <Diorama key={di} di={di} />}
      <Kalimat judul={kalimatPeran(s, di)} x={s.pilih && s.sorot !== 'usai' ? DI[s.pilih][0] : null} />
    </>
  );
};
export const PeranScene: React.FC = () => {
  const { pilih, sorot } = peranStore.use((x) => x);
  return <Ruang bingkai={sorot === 'usai' || !pilih ? PENUH : dekat(DI[pilih][0])}><Isi /></Ruang>;
};
