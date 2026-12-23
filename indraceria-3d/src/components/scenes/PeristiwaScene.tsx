import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Papan, Tanda, ketukan } from '../three/kertas';
import { Diam, sinar } from '../three/alat';
import { Hidupkan, Kilau } from '../three/efek';
import { Pegang, Sentuh, Tokoh, tanganDi, useJam, useLuncur, type Jam } from '../three/adegan';
import { Cincin, Kupu, Tanaman } from '../three/hidup';
import { Aliran, Nada, Pijar, arus, titikIndra } from '../three/arus';
import { Organ } from '../three/indra5';
import { Uap } from '../three/benda';
import { pakai } from '../three/gaya';
import { PULAU, awanGelap, bangku, burung, isiSup, kompor, kuah, lemari, lidahApi, mangkuk, matahari, panci, paruh, payung, pulau, sendok, sendokSayur, sinarMatahari, talenan, tanahBasah } from '../three/kejadian';
import { genangan, kamar, kusen, pemandangan } from '../three/ruangan';
import { rumahku } from '../three/bangunan';
import { LAHAN_Y, bunga, lahan, pagar } from '../three/taman';
import { HIJAU, HIJAU_MUDA, Rimbun, atasDahan, dahanBurung, daunBurung, daunPohon, kayuPohon, semak } from '../three/pohon';
import { rangkaBaru, type Gaya, type Pose, type Rangka } from '../three/orang';
import { AVATAR_G, KELUARGA_G, antara, kedip, santai } from '../three/tokoh';
import { pindah, type V3 } from '../three/model';
import { kalimatKejadian, kejadianStore, nyalakan } from '../../store/labStore';
import { INDRA, PERISTIWA, cocok, jawab, type IndraId, type PeristiwaId } from '../../math/indra';
import { useUi } from '../../store/uiStore';

/* Module 3: three events, each seen through five lenses. A lens rings what this sense notices. */

const BINGKAI: Bingkai = { w: 14.6, h: 9.4, at: [0, 2.45, 0], iso: [0, 4.6, 13] };
/** One place for every word of an observation: ring, and where the tag hangs. */
interface Tempat { at: V3; r: [number, number]; datar?: boolean; tanda?: V3 }
type Sorot = Partial<Record<IndraId, Tempat[]>>;
const Y = LAHAN_Y;

/* ------------------------------------------------- what all events share */
const Lensa: React.FC<{ p: PeristiwaId; sorot: Sorot; jam: Jam; r: Rangka; s: number; y: number; sisi: 0 | 1; token: V3 }> = ({ p, sorot, jam, r, s, y, sisi, token }) => {
  const { lensa, no } = kejadianStore.use((v) => v);
  const ya = !!lensa && jawab(p, lensa).ya;
  const k = useLuncur(ya ? 1 : 0, 5);
  const ada = useLuncur(lensa ? 1 : 0, 6);
  const V = useMemo(() => new THREE.Vector3(), []);
  const g = useRef<THREE.Group>(null);
  useFrame(() => { g.current!.scale.setScalar(Math.max(0.0001, 0.5 * ada.current)); g.current!.position.y = token[1] + 0.07 * Math.sin(jam.current * 2); });
  const t = lensa ? sorot[lensa] ?? [] : [];
  const a = lensa ? PERISTIWA[p].amat[lensa] : null;
  const w = lensa ? INDRA[lensa].warna : '#ffc42e';
  return (
    <>
      {t.map((q, i) => (
        <React.Fragment key={`${lensa}${i}`}>
          <Cincin at={q.at} r={q.r} tegak={!q.datar} warna={w} jam={jam} tebal={0.06} />
          {a && cocok(a) && <Tanda at={q.tanda ?? [q.at[0], q.at[1] + (q.datar ? 0.75 : q.r[1] + 0.32), q.at[2]]} kuat warna={w}>{a.kata[i]}</Tanda>}
          <Aliran jenis={lensa ? arus(p, lensa).slice(i % Math.max(1, arus(p, lensa).length), (i % Math.max(1, arus(p, lensa).length)) + 1) : ['cahaya']} dari={() => q.at} ke={() => titikIndra(r, lensa ?? 'mata', s, y, sisi, V)} k={() => k.current} n={lensa === 'telinga' ? 5 : 7} s={0.95} lengkung={0.9} lama={2.7} />
          <Kilau at={[q.at[0], q.at[1], q.at[2] + 0.4]} no={no} r={1.2} s={0.13} />
        </React.Fragment>
      ))}
      <Pijar di={(o) => void titikIndra(r, lensa ?? 'mata', s, y, sisi, o)} k={() => k.current} warna={w} r={0.17} />
      <group ref={g} position={token}>{lensa && <Organ key={lensa} id={lensa} k={() => k.current} />}</group>
      {lensa && <Tanda at={[token[0], token[1] - 0.86, token[2] + 0.2]} kuat warna={w}>{INDRA[lensa].nama}</Tanda>}
    </>
  );
};
/** The child of the scene: from one gesture into the next. */
const Anak: React.FC<{ p: PeristiwaId; gaya: Gaya; r: Rangka; s: number; y: number; di: [number, number]; yaw: number; pada: V3; jam: Jam; ubah?: (q: Pose, i: IndraId | null, t: number) => Pose }> = ({ p, gaya, r, s, y, di, yaw, pada, jam, ubah = (q) => q }) => {
  const lensa = kejadianStore.use((v) => v.lensa);
  const o = useRef<{ i: IndraId | null; k: number; lama: Pose; kini: Pose }>({ i: null, k: 1, lama: {}, kini: {} });
  return (
    <Tokoh gaya={gaya} s={s} y={y} r={r} gerak={() => {
      const c = o.current;
      if (c.i !== lensa) [c.i, c.k, c.lama] = [lensa, 0, c.kini];
      c.k = Math.min(1, c.k + 0.045);
      const mau = ubah({ ...pakai(lensa, jam.current, pada, !lensa || jawab(p, lensa).ya), ...(lensa ? {} : { raut: 'senang' as const }) }, lensa, jam.current);
      c.kini = antara(c.lama, mau, c.k * c.k * (3 - 2 * c.k));
      return { ...c.kini, x: di[0], z: di[1], yaw };
    }} />
  );
};
/** Tapping the thing itself also asks the sense that notices it best. */
const Ketuk: React.FC<{ at: V3; u: V3; i: IndraId }> = ({ at, u, i }) => <Sentuh w={u[0]} h={u[1]} d={u[2]} position={at} {...ketukan(() => kejadianStore.get().lensa !== i && nyalakan(i))} />;

/* ------------------------------------------------- 1. rain */
const [HS, HX, HZ] = [1.42, 3.0, 0.75];
const TETES = new THREE.MeshBasicMaterial({ color: '#7fb4d8', transparent: true, opacity: 0.72, depthWrite: false });
const RIAK = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false });
const BASAH = new THREE.MeshPhysicalMaterial({ color: '#8fb4c4', roughness: 0.05, transparent: true, opacity: 0.75, clearcoat: 1, envMapIntensity: 1.6 });
const TANAH = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.25 });
const acak = (i: number, k = 1) => { const x = Math.sin(i * 12.9898 * k + k * 78.233) * 43758.5453; return x - Math.floor(x); };
const N = 300;
const Hujan: React.FC<{ jam: Jam; payungDi: THREE.Vector3 }> = ({ jam, payungDi }) => {
  const [a, b] = [useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null)];
  const M = useMemo(() => new THREE.Matrix4(), []);
  const [q, S1, P1] = useMemo(() => [new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()], []);
  const datar = useMemo(() => new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), []);
  useLayoutEffect(() => { for (const m of [a, b]) m.current!.frustumCulled = false; }, []);
  useFrame(() => {
    const t = jam.current;
    for (let i = 0; i < N; i++) {
      const lama = 0.62 + acak(i, 5) * 0.2;
      const c = t / lama + acak(i);
      const n = Math.floor(c);
      const u = c - n;
      const x = -6.1 + 12.2 * acak(i + n * 7, 2);
      const z = -2.9 + 6.0 * acak(i + n * 7, 3);
      const d = Math.hypot(x - payungDi.x, z - payungDi.z) / 1.58;
      const bawah = d < 1 ? payungDi.y + 0.62 * Math.sqrt(1 - d * d) : Y + 0.02;
      const y = 5.2 + (bawah - 5.2) * Math.min(1, u / 0.72);
      const jatuh = u < 0.72;
      M.compose(P1.set(x, y + 0.16, z), q, S1.set(jatuh ? 1 : 0, jatuh ? 1 : 0, 1));
      a.current!.setMatrixAt(i, M);
      const e = jatuh ? 0 : (u - 0.72) / 0.28;
      const w = d < 1 ? 0.35 : 1;
      M.compose(P1.set(x, bawah + 0.02, z), datar, S1.setScalar(e > 0 ? (0.06 + 0.2 * e) * w : 0));
      b.current!.setMatrixAt(i, M);
    }
    a.current!.instanceMatrix.needsUpdate = b.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh ref={a} args={[undefined, TETES, N]}><cylinderGeometry args={[0.013, 0.02, 0.34, 6]} /></instancedMesh>
      <instancedMesh ref={b} args={[undefined, RIAK, N]}><ringGeometry args={[0.8, 1, 20]} /></instancedMesh>
    </>
  );
};
const AWAN: Array<[number, number, number, number]> = [[-4.4, 5.35, -1.5, 1.3], [-1.4, 5.75, -1.9, 1.5], [1.7, 5.45, -1.5, 1.35], [4.6, 5.65, -1.8, 1.3]];
const HUJAN_S: Sorot = {
  mata: [{ at: [-0.7, 2.75, 1.4], r: [1.0, 0.95] }, { at: [-1.35, 5.7, -0.6], r: [2.35, 0.95], tanda: [-1.35, 4.35, 0.2] }],
  telinga: [{ at: [-1.0, Y + 0.1, 1.95], r: [1.25, 0.72], datar: true }, { at: [1.75, 5.5, -0.4], r: [2.1, 0.95], tanda: [1.0, 4.2, 0.2] }],
  hidung: [{ at: [0.7, Y + 0.1, 2.35], r: [1.75, 0.92], datar: true, tanda: [0.7, Y + 1.0, 2.35] }],
  kulit: [{ at: [4.85, 2.2, 0.9], r: [0.72, 0.65], tanda: [4.85, 1.2, 1.3] }, { at: [1.55, 2.65, 1.5], r: [0.62, 0.62] }],
};
const AdeganHujan: React.FC<{ jam: Jam }> = ({ jam }) => {
  const r = useMemo(() => rangkaBaru(AVATAR_G.budi), []);
  const lensa = kejadianStore.use((v) => v.lensa);
  const gemuruh = useLuncur(lensa === 'telinga' ? 1 : 0, 3);
  const aw = useRef<THREE.Group>(null);
  const payungDi = useMemo(() => new THREE.Vector3(HX, 4.2, HZ), []);
  const T = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => aw.current!.children.forEach((c, i) => { c.position.x = AWAN[i][0] + 0.16 * Math.sin(jam.current * 0.35 + i * 1.7) + gemuruh.current * 0.05 * Math.sin(jam.current * 31 + i); }));
  return (
    <>
      <Diam n="h-lahan" b={lahan(12.9, 6.3)} />
      <group position={[-4.4, Y, -1.35]} scale={1.95}><Diam n="h-rumah" b={rumahku} /></group>
      <Rimbun n="ph-hujan" kayu={kayuPohon(1.42)} daun={daunPohon(1.42, HIJAU)} position={[-1.3, Y, -1.9]} />
      <Rimbun n="smk-a" daun={semak(1.55, HIJAU)} position={[5.5, Y, -1.9]} />
      <group position={[-1.0, Y + 0.01, 1.95]} scale={[1.12, 1, 0.78]}><Diam n="genangan" b={genangan} m={BASAH} /></group>
      <group position={[4.9, Y + 0.01, 2.2]} scale={[0.8, 1, 0.55]}><Diam n="genangan" b={genangan} m={BASAH} /></group>
      <Diam n="h-tanah" b={tanahBasah} m={TANAH} position={[0.75, Y, 2.35]} scale={[0.95, 1, 0.8]} />
      <group position={[-3.0, Y, 1.9]}>{['#ef5a4f', '#ffd23f', '#f08cc6'].map((w, i) => <Diam key={w} n={`h-bunga-${i}`} b={() => bunga(w, 1.6)} position={[-0.8 + i * 0.5, 0, (i % 2) * 0.2]} rotation={[0, 0, 0.12]} />)}</group>
      <group ref={aw}>{AWAN.map((p, i) => <group key={i} position={[p[0], p[1], p[2]]} scale={p[3]}><Diam n={`h-awan-${i}`} b={awanGelap(i)} /></group>)}</group>
      <Hujan jam={jam} payungDi={payungDi} />
      <Anak p="hujan" gaya={AVATAR_G.budi} r={r} s={HS} y={Y} di={[HX, HZ]} yaw={-0.42} pada={[-0.75, 1.72, 0.55]} jam={jam} ubah={(q, i, t) => {
        // the left hand always holds the umbrella; the right one catches drops
        const [, kanan] = q.tangan!;
        return { ...q, condong: (q.condong ?? 0) * 0.5, tangan: [[0.3, 1.66 + 0.01 * Math.sin(t * 2), 0.42], i === 'kulit' ? [-0.86, 1.8 + 0.03 * Math.sin(t * 2.4), 0.42] : i === 'telinga' ? [-0.6, 2.06, 0.12] : kanan], siku: [[1, -0.8, 0], i === 'telinga' ? [-1, -0.4, 0] : i === 'mata' ? [-1, 0.1, 0.1] : [-0.6, -0.7, -0.2]], teleng: i === 'telinga' ? 0.12 : q.teleng };
      }} />
      <Pegang n="payung" b={payung} di={(o) => { tanganDi(r, 0, HS, Y, T); o.position.copy(T); o.rotation.set(-0.06, 0, 0.1); o.scale.setScalar(1.42); payungDi.set(T.x - 0.12, T.y + 1.42, T.z - 0.05); }} />
      <Lensa p="hujan" sorot={HUJAN_S} jam={jam} r={r} s={HS} y={Y} sisi={1} token={[5.75, 3.95, 0.9]} />
      <Ketuk at={[0, 5.5, -1.5]} u={[11, 1.7, 1.5]} i="mata" /><Ketuk at={[-1.0, 0.5, 1.95]} u={[2.5, 0.7, 1.4]} i="telinga" /><Ketuk at={[0.9, 0.5, 2.5]} u={[2.6, 0.7, 1.2]} i="hidung" /><Ketuk at={[HX, 1.7, HZ]} u={[1.7, 3, 1.2]} i="kulit" />
    </>
  );
};

/* ------------------------------------------------- 2. kitchen */
const [IBU, IS, CS] = [[-1.8, 0.05] as [number, number], 1.4, 1.2];
const PULAU_P: V3 = [-0.75, 0.06, 1.05];
const PANCI_P: V3 = [-1.05, PULAU_P[1] + PULAU.h + 0.24, 1.05];
const DAPUR_S: Sorot = {
  mata: [{ at: [PANCI_P[0], PANCI_P[1] + 1.5, 1.4], r: [0.85, 0.72] }, { at: [1.0, 1.95, 1.55], r: [1.2, 0.62] }],
  telinga: [{ at: [PANCI_P[0], PANCI_P[1] + 0.5, 1.8], r: [1.1, 0.72], tanda: [PANCI_P[0] - 0.2, PANCI_P[1] - 0.55, 2.0] }],
  hidung: [{ at: [PANCI_P[0] + 0.1, PANCI_P[1] + 1.35, 1.4], r: [0.95, 0.85] }],
  lidah: [{ at: [3.55, 2.15, 1.75], r: [0.62, 0.5], tanda: [3.3, 1.2, 2.2] }],
};
const Gelembung: React.FC<{ jam: Jam }> = ({ jam }) => {
  const g = useRef<THREE.Group>(null);
  useFrame(() => g.current!.children.forEach((c, i) => { const u = (jam.current * (0.9 + acak(i) * 0.6) + acak(i, 2)) % 1; const a = i * 2.4 + Math.floor(jam.current * (0.9 + acak(i) * 0.6) + acak(i, 2)); const R = 0.15 + 0.42 * acak(i, 3); c.position.set(Math.cos(a) * R, 0.6 + 0.04 * u, Math.sin(a) * R); c.scale.setScalar(u < 0.9 ? 0.03 + 0.07 * u : 0.0001); }));
  return <group ref={g}>{Array.from({ length: 14 }, (_, i) => <mesh key={i} material={BUIH}><sphereGeometry args={[1, 12, 8]} /></mesh>)}</group>;
};
const BUIH = new THREE.MeshPhysicalMaterial({ color: '#ffe3a3', roughness: 0.08, transparent: true, opacity: 0.78, clearcoat: 1 });
const AdeganDapur: React.FC<{ jam: Jam }> = ({ jam }) => {
  const [r, ri] = useMemo(() => [rangkaBaru(AVATAR_G.lala), rangkaBaru(KELUARGA_G.ibu)], []);
  const lensa = kejadianStore.use((v) => v.lensa);
  const isi = useRef<THREE.Group>(null);
  const T = useMemo(() => new THREE.Vector3(), []);
  const aduk = () => { const a = jam.current * 1.9; return [Math.cos(a) * 0.26, Math.sin(a) * 0.2] as const; };
  const cicip = useLuncur(lensa === 'lidah' ? 1 : 0, 4);
  useFrame(() => { isi.current!.rotation.y = -jam.current * 0.5; isi.current!.children.forEach((c, i) => (c.position.y = 0.62 + 0.02 * Math.sin(jam.current * 5 + i * 2))); });
  const [CX, CZ] = [3.95, 0.9];
  return (
    <>
      <Diam n="d-kamar" b={() => kamar(12.9, 4.9, 4.7, { dinding: '#fff0d3', lantai: '#e9c79a', lis: '#ffffff' }, -1.15, 2.95, 1.9, 1.5, 1.6)} position={[0, 0.03, 0.1]} />
      <group position={[-1.15, 2.98, -2.33]}><Diam n="d-luar" b={() => pemandangan(2.0, 1.6)} position={[0, 0, -0.12]} /><Diam n="d-kusen" b={() => kusen(1.9, 1.5)} /></group>
      <Diam n="d-lemari" b={lemari} position={[0, 0.06, -1.8]} />
      <Diam n="d-pulau" b={pulau} position={PULAU_P} />
      <group position={[PANCI_P[0], PULAU_P[1] + PULAU.h, PANCI_P[2]]}><Diam n="kompor" b={kompor} /><Diam n="api-kompor" b={lidahApi} m={sinar('#5aa8ff', 1.3)} bayang={false} /></group>
      <group position={PANCI_P}>
        <Diam n="panci" b={panci} /><Diam n="kuah" b={kuah} />
        <group ref={isi}>{Array.from({ length: 11 }, (_, i) => <Diam key={i} n={`sup-${i % 5}`} b={isiSup[i % 5]} position={[Math.cos(i * 2.4) * (0.16 + 0.4 * Math.sqrt(i / 11)), 0.62, Math.sin(i * 2.4) * (0.16 + 0.4 * Math.sqrt(i / 11))]} />)}</group>
        <Gelembung jam={jam} />
        <Uap at={[0, 0.7, 0]} s={1.7} n={5} />
      </group>
      <Diam n="d-talenan" b={talenan} position={[1.05, PULAU_P[1] + PULAU.h, 1.15]} scale={1.02} />
      <Tokoh gaya={{ ...KELUARGA_G.ibu, celemek: '#ffd76a' }} s={IS} y={0.06} r={ri} gerak={() => {
        const t = jam.current;
        const [x, z] = aduk();
        return { ...santai(t), condong: 0.1, tunduk: 0.2 + 0.04 * Math.sin(t * 0.8), toleh: 0.12 * Math.sin(t * 0.5) + (Math.sin(t * 0.4) > 0.3 ? 0.35 : 0), tangan: [[(PANCI_P[0] + x * 0.6 - IBU[0]) / IS, 2.02, (PANCI_P[2] + z * 0.6 - 0.12 - IBU[1]) / IS], [-0.36, 1.36, 0.5]], siku: [[1, -0.5, -0.3], [-1, -0.5, -0.3]], raut: 'senang', mata: kedip(t + 1), x: IBU[0], z: IBU[1], yaw: 0 };
      }} />
      <Pegang n="sendok-sayur" b={sendokSayur} di={(o) => { tanganDi(ri, 0, IS, 0.06, T); const [x, z] = aduk(); const b = new THREE.Vector3(PANCI_P[0] + x, PANCI_P[1] + 0.42, PANCI_P[2] + z); o.position.copy(b); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), T.sub(b).normalize()); o.scale.setScalar(0.95); }} />
      <Anak p="dapur" gaya={AVATAR_G.lala} r={r} s={CS} y={0.06} di={[CX, CZ]} yaw={-0.5} pada={[-1.2, 1.9, 0.7]} jam={jam} ubah={(q, i, t) => {
        if (i && i !== 'lidah' && i !== 'hidung') return q;
        // holds the bowl; tastes with the spoon
        const u = i === 'lidah' ? cicip.current * (0.5 + 0.5 * Math.sin(t * 2.2)) : 0;
        return { ...q, condong: i === 'hidung' ? 0.16 : 0.05, tunduk: i === 'hidung' ? 0.16 : 0.08, tangan: [[0.2, 1.4, 0.5], [-0.12 + 0.02 * u, 1.62 + 0.33 * u, 0.56 + 0.02 * u]], siku: [[1, -0.6, -0.2], [-1, -0.5, 0]] };
      }} />
      <Pegang n="mangkuk" b={() => mangkuk()} di={(o) => { tanganDi(r, 0, CS, 0.06, T); o.position.set(T.x - 0.2, T.y - 0.18, T.z + 0.22); o.scale.setScalar(!lensa || lensa === 'lidah' || lensa === 'hidung' ? 0.85 : 0.0001); }} />
      <Pegang n="sendok" b={sendok} di={(o) => { tanganDi(r, 1, CS, 0.06, T); o.position.copy(T); o.rotation.set(0, 1.2, 0); o.scale.setScalar(!lensa || lensa === 'lidah' || lensa === 'hidung' ? 1.1 : 0.0001); }} />
      <Lensa p="dapur" sorot={DAPUR_S} jam={jam} r={r} s={CS} y={0.06} sisi={1} token={[5.6, 3.2, 1.6]} />
      <Ketuk at={[PANCI_P[0], 2.4, 1.3]} u={[2, 1.4, 1.4]} i="telinga" /><Ketuk at={[1.05, 2.0, 1.4]} u={[2.1, 1.0, 1.3]} i="mata" /><Ketuk at={[PANCI_P[0], 3.7, 1.3]} u={[1.6, 1.1, 0.8]} i="hidung" /><Ketuk at={[CX, 1.7, CZ + 0.4]} u={[1.5, 3, 1.2]} i="lidah" />
    </>
  );
};

/* ------------------------------------------------- 3. morning in the park */
const [TS, TX, TZ] = [1.32, 2.9, 0.75];
const DAHAN: V3 = [-5.0, Y, -1.5];
const duduk = (x: number): V3 => { const [a, b, c] = atasDahan(x); return [DAHAN[0] + a, DAHAN[1] + b + 0.02, DAHAN[2] + c]; };
const BURUNG: Array<{ p: V3; w: string; b: string; hadap: number }> = [{ p: duduk(2.35), w: '#3f8fe0', b: '#fff0c4', hadap: 0 }, { p: duduk(3.3), w: '#e8653c', b: '#ffe6b8', hadap: Math.PI }];
const KEBUN: Array<[string, number, number]> = [['#ef5a4f', -1.7, 1.85], ['#ffd23f', -0.75, 2.2], ['#f08cc6', 0.15, 1.8], ['#ffffff', 1.0, 2.25]];
const TAMAN_S: Sorot = {
  mata: [{ at: [-0.35, Y + 0.7, 2.6], r: [1.95, 0.72], tanda: [-1.6, Y + 1.7, 2.4] }, { at: [0.35, 2.75, 1.4], r: [1.5, 0.75] }],
  telinga: [{ at: [-2.15, Y + 2.85, 0.25], r: [1.1, 0.7] }],
  hidung: [{ at: [0.7, Y + 0.75, 2.6], r: [0.95, 0.75], tanda: [0.4, Y + 1.85, 2.5] }],
  kulit: [{ at: [4.7, 5.35, -1.2], r: [1.6, 1.35], tanda: [4.1, 3.75, 0] }],
};
const Burung: React.FC<{ q: (typeof BURUNG)[number]; i: number; jam: Jam; k: React.RefObject<number> }> = ({ q, i, jam, k }) => {
  const [g, a, b] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  useFrame(() => {
    const t = jam.current * (1 + k.current * 0.5) + i * 1.3;
    const c = Math.max(0, Math.sin(t * 9)) * (Math.sin(t * 1.4) > -0.2 ? 1 : 0) * (0.35 + 0.65 * k.current);
    a.current!.rotation.z = 0.35 * c;
    b.current!.rotation.z = -0.4 * c;
    g.current!.position.y = q.p[1] + 0.06 * k.current * Math.abs(Math.sin(t * 4.5));
    g.current!.rotation.z = 0.06 * Math.sin(t * 2.1);
  });
  return <group ref={g} position={q.p} rotation={[0, q.hadap ? -2.45 : -0.55, 0]} scale={1.15}><Diam n={`burung-${i}`} b={burung(q.w, q.b)} /><group ref={a} position={[0.39, 0.51, 0]}><Diam n="paruh-a" b={paruh(true)} /></group><group ref={b} position={[0.38, 0.475, 0]}><Diam n="paruh-b" b={paruh(false)} /></group></group>;
};
const SINAR_M = new THREE.MeshBasicMaterial({ color: '#ffe39a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
const AdeganTaman: React.FC<{ jam: Jam }> = ({ jam }) => {
  const r = useMemo(() => rangkaBaru(AVATAR_G.rani), []);
  const lensa = kejadianStore.use((v) => v.lensa);
  const [nyanyi, hangat] = [useLuncur(lensa === 'telinga' ? 1 : 0, 4), useLuncur(lensa === 'kulit' ? 1 : 0, 4)];
  const m = useRef<THREE.Group>(null);
  const T = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => { m.current!.rotation.z = jam.current * 0.12; SINAR_M.opacity = 0.16 * hangat.current; });
  return (
    <>
      <Diam n="h-lahan" b={lahan(12.9, 6.3)} />
      <Diam n="t-pagar" b={pagar(12.0)} position={[0, Y - 0.02, -2.75]} scale={[1, 1.15, 1]} />
      <Rimbun n="ph-taman" kayu={kayuPohon(1.92)} daun={daunPohon(1.92, HIJAU, 0.13)} position={DAHAN} />
      <Rimbun n="ph-dahan" kayu={dahanBurung} daun={daunBurung} position={DAHAN} />
      <Rimbun n="smk-a" daun={semak(1.55, HIJAU)} position={[1.15, Y, -2.1]} /><Rimbun n="smk-b" daun={semak(1.85, HIJAU_MUDA)} position={[2.45, Y, -2.05]} />
      <Diam n="t-bangku" b={bangku} position={[-1.2, Y, -0.95]} />
      {BURUNG.map((q, i) => <Burung key={i} q={q} i={i} jam={jam} k={nyanyi} />)}
      <Nada at={[-2.2, Y + 3.3, 0]} k={() => nyanyi.current} s={1.25} n={5} />
      {KEBUN.map(([w, x, z], i) => <Tanaman key={w} at={[x, Y, z]} k={() => 1} s={0.92} pot={null} warna={w} jam={jam} f={i * 1.4} />)}
      <group position={[4.75, 5.35, -1.6]}><Diam n="matahari" b={matahari} /><group ref={m}><Diam n="sinar-m" b={sinarMatahari} /></group></group>
      <mesh position={[3.95, 3.35, -0.35]} rotation={[0.42, 0, -0.32]} material={SINAR_M} renderOrder={3}><coneGeometry args={[2.0, 4.6, 40, 1, true]} /></mesh>
      <Kupu ada at={[0.3, 2.3, 1.5]} lebar={1.5} dalam={0.6} />
      <Anak p="taman" gaya={AVATAR_G.rani} r={r} s={TS} y={Y} di={[TX, TZ]} yaw={-0.5} pada={[-0.5, 1.5, 0.8]} jam={jam} ubah={(q, i, t) => (i === 'kulit' ? { ...q, condong: -0.05, tangan: [[0.78, 1.95, 0.3], [-0.78, 1.95 + 0.02 * Math.sin(t * 2), 0.3]], siku: [[0.6, -0.8, -0.3], [-0.6, -0.8, -0.3]], tunduk: -0.22, toleh: 0.2, mata: 0.05 } : i === 'hidung' || !i ? { ...q, tangan: [[0.36, 1.05, 0.1], i ? [-0.1, 1.83, 0.52] : [-0.2, 1.45, 0.45]], siku: [[0.5, -0.3, -1], [-1, -0.7, 0]] } : q)} />
      <Pegang n="t-tangkai" b={() => pindah(bunga('#f08cc6', 1.15), { p: [0, -0.2, 0] })} di={(o) => { tanganDi(r, 1, TS, Y, T); o.position.copy(T); o.rotation.set(0.15, 0, 0.1); o.scale.setScalar(!lensa || lensa === 'hidung' ? 1.1 : 0.0001); }} />
      <Lensa p="taman" sorot={TAMAN_S} jam={jam} r={r} s={TS} y={Y} sisi={1} token={[5.6, 2.75, 1.5]} />
      <Ketuk at={[-0.35, 0.8, 2.0]} u={[4.2, 1.2, 1.2]} i="hidung" /><Ketuk at={[0.3, 2.3, 1.5]} u={[3, 1.2, 1]} i="mata" /><Ketuk at={[-2.6, 3.1, 0]} u={[3.4, 1.5, 1]} i="telinga" /><Ketuk at={[4.75, 5.35, -1.5]} u={[3, 2.8, 1]} i="kulit" />
    </>
  );
};

const ADEGAN: Record<PeristiwaId, React.FC<{ jam: Jam }>> = { hujan: AdeganHujan, dapur: AdeganDapur, taman: AdeganTaman };
const Isi: React.FC<{ p: PeristiwaId }> = ({ p }) => {
  const s = kejadianStore.use((v) => v);
  const jam = useJam();
  const A = ADEGAN[p];
  return (
    <>
      <Hidupkan />
      <A jam={jam} />
      <Papan z={4.85} w={12.6} {...kalimatKejadian(s, p)} />
    </>
  );
};
export const PeristiwaScene: React.FC = () => {
  const p = useUi((s) => s.sub.peristiwa) as PeristiwaId;
  return <Ruang bingkai={BINGKAI}><Isi key={p} p={p} /></Ruang>;
};
