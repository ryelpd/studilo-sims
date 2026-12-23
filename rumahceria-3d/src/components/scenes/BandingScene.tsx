import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Papan, Tanda, ketukan } from '../three/kertas';
import { Diam, sinar } from '../three/alat';
import { Hidupkan, Kilau } from '../three/efek';
import { Sentuh, Tokoh, useJam, useLuncur, type Jam } from '../three/adegan';
import { Angin, Cahaya, Cincin, Jendela, Kupu, Lalat, Tanaman, nyamuk } from '../three/hidup';
import { balokMain, bolaMain, daunKering, debu, genangan, isiRak, kamar, karpet, lubangRak, mobilMain, rak, sarang, sofa } from '../three/ruangan';
import { genting } from '../three/bangunan';
import { boneka } from '../three/perabot';
import { SAMPAH_GEO, lahan, tong, tutupTong } from '../three/taman';
import { AVATAR_G, kedip, melambai, murung } from '../three/tokoh';
import { HALUS, papan, pindah, type Geo, type V3 } from '../three/model';
import { bandingStore, kalimatBanding, ketukTitik } from '../../store/labStore';
import { SEMUA_TITIK, type TitikId } from '../../math/rumah';

/* Module 1: the same house twice, cut open. On the left it is cared for, on the right it is not. */

const BINGKAI: Bingkai = { w: 14.6, h: 10.2, at: [0, 1.75, 0.2], iso: [0, 5.2, 13] };
const [W, D, H] = [6.3, 3.9, 3.1];
const X = 3.55;
const Z = -1.35;
/** Everything in the untidy house has lost its glow. */
const KUSAM = HALUS.clone();
KUSAM.color.set('#a9aeb6');
KUSAM.clearcoat = 0;
KUSAM.roughness = 0.95;
const JD: V3 = [-1.35, 1.95, -D / 2 + 0.02];
const RAK_P: V3 = [1.62, 0, -D / 2 + 0.46];
/** Where every subject is found in both houses: centre of the ring, its size, upright or on the ground. */
const DI: Record<TitikId, { sehat: [V3, [number, number], boolean]; tidak: [V3, [number, number], boolean] }> = {
  jendela: { sehat: [[JD[0], JD[1], -D / 2 + 0.5], [1.15, 0.98], true], tidak: [[JD[0], JD[1], -D / 2 + 0.5], [1.15, 0.98], true] },
  lantai: { sehat: [[-0.75, 0.07, 0.72], [1.15, 0.62], false], tidak: [[-0.75, 0.07, 0.86], [1.25, 0.72], false] },
  sampah: { sehat: [[2.45, 0.07, 0.95], [0.72, 0.6], false], tidak: [[2.2, 0.07, 1.0], [0.98, 0.72], false] },
  mainan: { sehat: [[RAK_P[0], 0.9, -D / 2 + 0.95], [1.42, 1.02], true], tidak: [[1.15, 0.07, -0.42], [1.35, 0.66], false] },
  tanaman: { sehat: [[-1.75, 0.13, 2.95], [1.15, 0.55], false], tidak: [[-1.75, 0.13, 2.95], [1.15, 0.55], false] },
};
const atap = (warna: string) => (): Geo => [
  ...pindah(genting(W + 0.7, 0.86, 1.5, warna), { p: [0, H + 0.04, -D / 2] }),
];
const jalanSetapak = (): Geo => Array.from({ length: 3 }, (_, i) => papan([[-0.42, -0.22], [0.38, -0.25], [0.46, 0.18], [-0.3, 0.26]], 0.06, 0.02, i % 2 ? '#d8cfbf' : '#cbc1b0', { r: [-Math.PI / 2, 0, i * 0.5], p: [0.75 + (i % 2) * 0.16, 0.12, 2.35 + i * 0.52] }));

/** A dot that beckons at everything that has not been looked at. */
const Titik: React.FC<{ at: V3; jam: Jam; f: number }> = ({ at, jam, f }) => {
  const g = useRef<THREE.Group>(null);
  useFrame(() => { const u = 0.5 + 0.5 * Math.sin(jam.current * 3 + f); g.current!.position.y = at[1] + 0.05 * u; g.current!.children[1].scale.setScalar(1 + 0.55 * u); });
  return <group ref={g} position={at}><mesh material={sinar('#ffb52e', 1.2)}><sphereGeometry args={[0.095, 16, 12]} /></mesh><mesh material={sinar('#fff3c9', 1.1, 0.38)}><sphereGeometry args={[0.13, 16, 12]} /></mesh></group>;
};
const Nyamuk: React.FC<{ jam: Jam; at: V3 }> = ({ jam, at }) => {
  const g = useRef<THREE.Group>(null);
  useFrame(() => g.current!.children.forEach((c, i) => { const t = jam.current * (1.1 + i * 0.3) + i * 2; c.position.set(at[0] + Math.sin(t) * 0.7, at[1] + 0.55 + 0.2 * Math.sin(t * 2.3) + i * 0.16, at[2] + Math.cos(t * 0.8) * 0.4); c.rotation.set(0, t + Math.PI / 2, 0); }));
  return <group ref={g}>{[0, 1, 2].map((i) => <group key={i} scale={1.35}><Diam n="nyamuk" b={nyamuk} bayang={false} /></group>)}</group>;
};
const Sampah: React.FC<{ j: keyof typeof SAMPAH_GEO; p: V3; r?: V3 }> = ({ j, p, r }) => <Diam n={`sp-${j}`} b={SAMPAH_GEO[j]} m={KUSAM} position={p} rotation={r} scale={1.05} />;

const Rumah: React.FC<{ sehat: boolean; jam: Jam }> = ({ sehat, jam }) => {
  const { titik, dilihat, no } = bandingStore.use((s) => s);
  const m = sehat ? HALUS : KUSAM;
  const buka = useLuncur(sehat ? 1 : 0);
  const k = sehat ? 'sehat' : 'tidak';
  const kini = titik && DI[titik][k];
  return (
    <group position={[sehat ? -X : X, 0.2, Z]}>
      <Diam n="bd-lahan" b={() => pindah(lahan(W + 0.55, 1.95)(), { p: [0, -0.2, 2.95] })} m={sehat ? HALUS : KUSAM} />
      <Diam n={`bd-kamar-${sehat}`} b={() => kamar(W, D, H, sehat ? { dinding: '#fff0d3', lantai: '#e3b67c', lis: '#ffffff' } : { dinding: '#e3d9c4', lantai: '#c9a57a', lis: '#e8e2d6' }, JD[0], JD[1], 1.7, 1.4)} m={m} />
      <Diam n={`bd-atap-${sehat}`} b={atap(sehat ? '#d9553b' : '#a8654f')} m={m} />
      <Diam n="bd-setapak" b={jalanSetapak} m={m} />
      <Jendela at={JD} w={1.7} h={1.4} buka={buka} warna={sehat ? '#7cc0a8' : '#8f8a80'} jam={jam} gelap={!sehat} m={m} />
      <Diam n={`bd-sofa-${sehat}`} b={() => sofa(1.9, sehat ? '#4fa3a0' : '#7f9a94')} m={m} position={[JD[0], 0, -D / 2 + 0.62]} />
      <group position={RAK_P}>
        <Diam n="rak" b={rak} m={m} /><Diam n="rak-isi" b={isiRak} m={m} />
      </group>
      {sehat ? (
        <>
          <Cahaya dari={[JD[0], JD[1], JD[2] + 0.1]} w={1.5} h={1.25} ke={[-0.55, 0.03, 0.55]} k={buka} />
          <Angin dari={[JD[0], JD[1], JD[2] + 0.2]} k={buka} jam={jam} />
          <Diam n="bd-karpet" b={() => karpet(1.35, 0.62)} position={[0.9, 0, -0.05]} />
          <group position={RAK_P}>{([[bolaMain, 0, 'bola'], [boneka, 2, 'boneka'], [mobilMain, 3, 'mobil'], [() => balokMain(true), 5, 'balok']] as const).map(([b, i, n]) => <Diam key={n} n={`mn-${n}-rapi`} b={b as () => Geo} position={lubangRak(i)} scale={n === 'boneka' ? 1.6 : n === 'bola' ? 0.9 : 0.88} />)}</group>
          <group position={[2.45, 0, 0.95]} scale={0.78}><Diam n="tong" b={tong} /><Diam n="tong-tutup" b={tutupTong} position={[0, 1.47, -0.8]} /></group>
          <Tokoh gaya={AVATAR_G.budi} s={0.64} gerak={() => { const t = jam.current; const l = Math.sin(t * 0.9) > 0.1; return { ...(l ? melambai(t) : melambai(0)), x: 0.55, z: 0.42, yaw: -0.1, raut: 'senang', mata: kedip(t) }; }} />
          <Kupu ada at={[-1.0, 1.0, 3.0]} lebar={1.6} dalam={0.4} />
        </>
      ) : (
        <>
          <Diam n="genangan" b={genangan} m={BASAH} position={[-0.75, 0.01, 0.86]} />
          <Diam n="sarang" b={sarang} m={KUSAM} position={[-W / 2 + 0.08, H - 0.02, -D / 2 + 0.1]} bayang={false} />
          <group position={[2.72, 0.42, 0.42]} rotation={[0, 0.5, 1.45]} scale={0.7}><Diam n="tong" b={tong} m={KUSAM} /></group>
          <Sampah j="kertas" p={[1.95, 0, 1.2]} /><Sampah j="pisang" p={[2.45, 0, 1.42]} r={[0, 1.2, 0]} /><Sampah j="botol" p={[1.6, 0, 0.82]} r={[0, 0.6, 0]} /><Sampah j="kantong" p={[0.7, 0, 1.5]} />
          {([[bolaMain, [1.95, 0, -0.35], 0.95, 'bola', 0], [boneka, [0.55, 0.2, -0.2], 1.7, 'boneka', 1.35], [mobilMain, [1.35, 0.1, 0.02], 0.95, 'mobil', 0], [() => balokMain(), [1.15, 0, -0.75], 1, 'balok', 0]] as const).map(([b, p, s, n, r]) => <Diam key={n} n={`mn-${n}`} b={b as () => Geo} m={KUSAM} position={p as unknown as V3} rotation={[n === 'mobil' ? 0.35 : 0, 0.5, r]} scale={s} />)}
          <Diam n="debu" b={debu} m={KUSAM} position={[-2.35, 0, 0.25]} /><Diam n="debu" b={debu} m={KUSAM} position={[-2.0, 0, 1.45]} rotation={[0, 2, 0]} />
          {[[-0.4, 2.7], [0.1, 3.35], [2.2, 3.1], [1.9, 2.6]].map(([x, z], i) => <Diam key={i} n={`daun-${i % 3}`} b={() => daunKering(i % 3)} m={KUSAM} position={[x, 0.02, z]} rotation={[0, i, 0]} />)}
          <Lalat di={[[2.2, 0.1, 1.1], [2.6, 0.5, 0.7]]} ada={() => true} s={0.85} />
          <Nyamuk jam={jam} at={[-0.75, 0.1, 0.86]} />
          {/* pinches the nose and waves the smell away */}
          <Tokoh gaya={AVATAR_G.dimas} s={0.64} gerak={() => { const t = jam.current; return { ...murung(t), p: [0, 1.08, 0], condong: 0.02, tangan: [[0.06, 1.86, 0.46], [-0.56, 1.62 + 0.05 * Math.sin(t * 9), 0.4 + 0.12 * Math.sin(t * 9)]], siku: [[1, -0.7, 0.1], [-1, -0.6, 0]], tunduk: 0.06, toleh: 0.3 * Math.sin(t * 0.9), x: 0.32, z: 0.62, yaw: 0.25 }; }} />
        </>
      )}
      {([[-2.35, '#ef5a4f'], [-1.6, '#ffc93c'], [-0.85, '#ef7fb0']] as const).map(([x, w], i) => <Tanaman key={i} at={[x, 0.0, 2.95]} k={() => (sehat ? 1 : 0)} s={0.92} pot={['#e8734f', '#4a90e2', '#5aa469'][i]} warna={w} jam={jam} f={i * 1.7} />)}
      {SEMUA_TITIK.map((t, i) => {
        const [p, r, tegak] = DI[t][k];
        return (
          <React.Fragment key={t}>
            <Sentuh w={r[0] * 2} h={tegak ? r[1] * 2 : 0.9} d={tegak ? 0.3 : r[1] * 2} position={[p[0], tegak ? p[1] : p[1] + 0.35, p[2]]} {...ketukan(() => ketukTitik(t, sehat))} />
            {!dilihat.includes(t) && titik !== t && <Titik at={[p[0] + (tegak ? 0 : r[0] * 0.55), p[1] + (tegak ? r[1] * 0.8 : t === 'tanaman' ? 1.45 : t === 'sampah' && sehat ? 1.5 : 0.7), p[2] + 0.1]} jam={jam} f={i} />}
          </React.Fragment>
        );
      })}
      {kini && <Cincin key={titik} at={kini[0]} r={kini[1]} tegak={kini[2]} warna={sehat ? '#46b86a' : '#ffb02e'} jam={jam} />}
      <Kilau at={kini ? [kini[0][0], kini[0][1] + 0.4, kini[0][2] + 0.2] : [0, 1, 0]} no={sehat ? no : 0} r={1.1} />
      <Tanda at={[0, H + 1.2, -D / 2]} kuat warna={sehat ? '#24733f' : '#a3521c'}>{sehat ? '✓ Rumah Sehat' : 'Rumah Tidak Sehat'}</Tanda>
    </group>
  );
};
const BASAH = new THREE.MeshPhysicalMaterial({ color: '#8fb4c4', roughness: 0.05, transparent: true, opacity: 0.72, clearcoat: 1, envMapIntensity: 1.6 });

export const BandingScene: React.FC = () => {
  const s = bandingStore.use((v) => v);
  return <Ruang bingkai={BINGKAI}><Isi kalimat={kalimatBanding(s)} /></Ruang>;
};
const Isi: React.FC<{ kalimat: ReturnType<typeof kalimatBanding> }> = ({ kalimat }) => {
  const jam = useJam();
  return (
    <>
      <Hidupkan />
      <Rumah sehat jam={jam} />
      <Rumah sehat={false} jam={jam} />
      <Papan z={4.75} w={12.6} judul={kalimat.judul} baris={kalimat.baris} />
    </>
  );
};
