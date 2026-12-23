import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, Tanda, ketukan } from '../three/kertas';
import { Teks } from '../three/dasar';
import { Diam } from '../three/alat';
import { CAT } from '../three/mainan';
import { kotak, part, silinder } from '../three/model';
import { Drum, RobotBalok, Xilofon } from '../three/RobotBalok';
import { AKSI, BILAH, BPM, DIAM, JENDELA, KULIT, SEMUA_AKSI, pose, type Aksi, type Pose } from '../../math/robot';
import { bunyikan, gerakStore, ketukPad, useGerak } from '../../store/labStore';
import { notify } from '../../store/uiStore';

/* Modul 4: the block robot acts out eight beats while the floor pads light up. First round: watch.
   Second round, after two beats of rest: join in. */

const BINGKAI: Bingkai = { w: 17.4, h: 11, at: [0, 2.0, 0.2], iso: [0, 0.5, 1], samping: { w: 14, at: [0, 2.2, 0] } };
const DX = 2.08;
const ANCANG = 0.9;
const JEDA = 2;
export const gambarAksi = (a: Aksi) => `${import.meta.env.BASE_URL}assets/layers/aksi/${a}.webp`;

const alas = () => [
  part(silinder(1.0, 1.0, 1, 72), '#efc48a', { p: [0, 0.16, 0], s: [4.0, 0.28, 2.75] }),
  part(silinder(1.0, 1.0, 1, 72), '#f3a79b', { p: [0, 0.31, 0], s: [3.7, 0.03, 2.5] }),
  part(silinder(1.0, 1.0, 1, 72), '#fbe3d3', { p: [0, 0.325, 0], s: [2.6, 0.03, 1.75] }),
];
const pad = () => [part(kotak(1.98, 0.24, 2.05, 0.1), '#ffffff', { p: [0, 0, 0] })];
const kaki = () => [part(kotak(1.7, 0.62, 0.3, 0.06), '#dfa966', { p: [0, 0.31, -0.62] }), part(kotak(1.7, 0.2, 0.3, 0.06), '#dfa966', { p: [0, 0.1, 0.6] })];

const Pad: React.FC<{ i: number; aksi: Aksi | null; tex: THREE.Texture | null; nyala: boolean; pilih: boolean }> = ({ i, aksi, tex, nyala, pilih }) => {
  const g = useRef<THREE.Group>(null);
  const k = useRef(0);
  const invalidate = useThree((s) => s.invalidate);
  const bahan = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.5, clearcoat: 0.3 }), []);
  useEffect(() => () => bahan.dispose(), [bahan]);
  const terang = useMemo(() => new THREE.Color(aksi ? AKSI[aksi].warna : '#b9c2cc'), [aksi]);
  useEffect(() => invalidate(), [nyala, pilih, aksi, invalidate]);
  useFrame((_, dt) => {
    const ke = nyala ? 1 : 0;
    k.current += (ke - k.current) * (1 - Math.exp(-Math.min(dt, 0.05) * (nyala ? 45 : 9)));
    if (Math.abs(ke - k.current) < 0.004) k.current = ke;
    else invalidate();
    bahan.color.set(pilih ? '#dbe8fa' : '#ffffff').lerp(terang, k.current * 0.62);
    bahan.emissive.copy(terang);
    bahan.emissiveIntensity = k.current * 0.4;
    g.current!.position.y = 0.62 - k.current * 0.09;
  });
  return (
    <group position={[(i - 3.5) * DX, 0.04, 2.6]}>
      <Diam n="kaki-pad" b={kaki} m={CAT} />
      <group ref={g} position={[0, 0.62, 0]} rotation={[0.42, 0, 0]} {...ketukan(() => ketukPad(i))}>
        <Diam n="pad" b={pad} m={bahan} />
        {aksi && tex && (
          <mesh position={[0, 0.125, -0.2]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.5, 1.5]} />
            <meshBasicMaterial map={tex} transparent toneMapped={false} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
          </mesh>
        )}
        <Teks at={[0, -0.75]} s={aksi ? 0.34 : 0.3} y={0.135} maxW={1.7} warna={aksi ? '#31302d' : '#78756f'}>{aksi ? AKSI[aksi].nama : `ketuk ${i + 1}`}</Teks>
        {!aksi && <Teks at={[0, 0.2]} s={0.95} y={0.135} warna={pilih ? '#26477d' : '#a3a09a'}>?</Teks>}
        {pilih && (
          <mesh position={[0, 0.02, 0]}><boxGeometry args={[2.1, 0.1, 2.17]} /><meshStandardMaterial color="#26477d" roughness={0.5} /></mesh>
        )}
      </group>
    </group>
  );
};

const Isi: React.FC = () => {
  const s = useGerak((v) => v);
  const tex = useTexture(SEMUA_AKSI.map(gambarAksi));
  const T = useMemo(() => Object.fromEntries(SEMUA_AKSI.map((a, i) => {
    tex[i].colorSpace = THREE.SRGBColorSpace;
    tex[i].anisotropy = 8;
    return [a, tex[i]];
  })) as Record<Aksi, THREE.Texture>, [tex]);
  const invalidate = useThree((v) => v.invalidate);
  const kini = useRef<Pose>(DIAM);
  const [drum, xilo, antena, kedip, denyutR, kunciR] = [useRef(0), useRef(0), useRef(0), useRef(0), useRef(0), useRef(0)];
  const jam = useRef<{ t: number; jenis: 'main' | 'contoh' | null; bunyi: number }>({ t: 0, jenis: null, bunyi: -1 });
  const [pd, setPd] = useState(-1);
  const [babak, setBabak] = useState<0 | 1 | 2 | 3>(0);
  const [kata, setKata] = useState<Aksi | null>(null);

  useEffect(() => {
    if (s.main) jam.current = { t: -ANCANG, jenis: 'main', bunyi: -1 };
    else if (jam.current.jenis === 'main') jam.current.jenis = null;
    if (!s.main) {
      setPd(-1);
      setBabak(0);
      setKata(null);
    }
    invalidate();
  }, [s.main, invalidate]);
  useEffect(() => {
    if (!s.contoh) return;
    jam.current = { t: -JENDELA, jenis: 'contoh', bunyi: -1 };
    invalidate();
  }, [s.contoh, invalidate]);

  // The clock follows real time (not the number of frames), so that the sounds, which are placed on the audio clock a little ahead, and the picture stay together.
  const lalu = useRef(0);
  useFrame(() => {
    const now = performance.now() / 1000;
    const dt = Math.min(0.25, now - lalu.current);
    lalu.current = now;
    const j = jam.current;
    let getar: Aksi | null = null;
    let u = 9;
    if (j.jenis) {
      const v = gerakStore.get();
      j.t += dt;
      const urut: Array<Aksi | null> = j.jenis === 'contoh' ? [v.contoh?.aksi ?? null] : [...v.ketuk, ...Array<null>(JEDA).fill(null), ...v.ketuk];
      const L = 60 / BPM[v.tempo];
      const next = j.bunyi + 1;
      if (next < urut.length && j.t > next * L - 0.12) {
        j.bunyi = next;
        const a = urut[next];
        if (a) bunyikan(a, next * L - j.t);
      }
      const ke = Math.max(0, Math.round(j.t / L));
      u = j.t - ke * L;
      const a = urut[ke] ?? null;
      kini.current = pose(a, u);
      getar = a;
      if (j.jenis === 'main') {
        const kena = Math.floor(j.t / L + 0.04);
        const di = kena < 0 || kena >= urut.length ? -1 : kena < 8 ? kena : kena < 8 + JEDA ? -1 : kena - 8 - JEDA;
        setPd(di);
        setKata(di >= 0 ? v.ketuk[di] : null);
        setBabak(kena < 8 ? 1 : kena < 8 + JEDA ? 2 : 3);
        if (j.t > urut.length * L) {
          j.jenis = null;
          gerakStore.set({ main: false });
          notify('Hebat! Kalian sudah menirukan polanya.');
        }
      } else if (j.t > JENDELA + 0.2) j.jenis = null;
      invalidate();
    } else kini.current = DIAM;
    const denyut = u >= 0 && u < 1 ? Math.exp(-u * 9) : 0;
    denyutR.current = getar ? denyut : 0;
    if (j.jenis === 'main') kunciR.current += dt * 2.4;
    drum.current = getar === 'drum' ? denyut : 0;
    xilo.current = getar === 'lonceng' ? denyut : 0;
    antena.current = getar ? Math.sin(u * 24) * 0.35 * Math.exp(-Math.abs(u) * 6) : 0;
    kedip.current = getar && u > 0.08 && u < 0.2 ? 1 : 0;
  }, -1);

  const judul = babak === 1 ? 'Lihat dan dengarkan dulu…' : babak === 2 ? 'Siap-siap… berdiri!' : babak === 3 ? 'Sekarang tirukan bersama!' : s.ketuk.includes(null) ? 'Lanjutkan polanya di kotak kosong.' : 'Tekan Putar, lalu tirukan robotnya!';
  const R = 1.22;
  return (
    <>
      <Kertas z={-1.7} w={17.2} d={8.2} />
      <Papan z={5.75} w={13} judul={judul} />
      <group position={[0, 0.04, -2.2]}>
        <Diam n="alas-robot" b={alas} m={CAT} />
        <group position={[0, 0.34, -0.55]} scale={R}>
          <RobotBalok ambil={() => kini.current} kedip={kedip} antena={antena} denyut={denyutR} kunciPutar={kunciR} />
          <group position={[KULIT[0] - 0.05, 0, KULIT[2] + 0.25]}><Drum getar={drum} /></group>
          <group position={[BILAH[0], 0, BILAH[2] + 0.28]}><Xilofon getar={xilo} /></group>
        </group>
      </group>
      {kata && <Tanda at={[3.1, 5.0, -2.6]} kuat warna={AKSI[kata].warna}>{AKSI[kata].bunyi}</Tanda>}
      {s.ketuk.map((a, i) => <Pad key={i} i={i} aksi={a} tex={a && T[a]} nyala={pd === i} pilih={!s.main && s.kursor === i} />)}
    </>
  );
};
export const GerakScene: React.FC = () => <Ruang bingkai={BINGKAI}><Isi /></Ruang>;
