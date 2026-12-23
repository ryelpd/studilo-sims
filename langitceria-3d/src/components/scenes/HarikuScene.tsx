import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, Tanda, ketukan } from '../three/kertas';
import { Diam } from '../three/alat';
import { Hidupkan, Kilau, mantul } from '../three/efek';
import { Kegiatan } from '../three/kegiatan';
import { Panggung } from '../three/panggung';
import { DOF, gradasi, part, putar, silinder, type Geo } from '../three/model';
import { gantiHariku, harikuStore, kalimatHariku } from '../../store/labStore';
import { KEGIATAN, SEMUA_WAKTU, WAKTU, putar24, type KegiatanId, type Waktu } from '../../math/langit';

/* Module 4: one favourite activity for every part of the day; the sky and the podium play them in a row. */

const LAYAR: Bingkai = { w: 15.4, h: 10.6, at: [0, 1.1, -0.1], iso: [0, 7, 13] };
const X: Record<Waktu, number> = { pagi: -5.5, siang: -1.85, sore: 1.85, malam: 5.5 };
const [Z, S] = [1.5, 0.84];
const PODIUM: [number, number, number] = [4.35, 0.04, -2.5];
const cakram = (warna: string) => (): Geo => [part(silinder(1.52, 1.52, 0.08, 64), warna, { p: [0, 0.04, 0] }), part(silinder(1.3, 1.3, 0.02, 64), gradasi(warna, '#ffffff', 0.45), { p: [0, 0.085, 0] })];
const podium = (): Geo => [part(putar([[0, 0], [2.42, 0], [2.48, 0.05], [2.46, 0.2], [2.36, 0.26], [0, 0.28]], 80), '#ffffff'), part(putar([[0, 0.26], [2.12, 0.26], [2.16, 0.3], [2.14, 0.44], [2.06, 0.5], [0, 0.52]], 80), '#c08a53')];

/** Something that pops up on its stand and settles. */
const Muncul: React.FC<{ s: number; children: React.ReactNode }> = ({ s, children }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  const invalidate = useThree((v) => v.invalidate);
  useFrame((_, dt) => {
    if (t.current > 1.4) return;
    t.current += Math.min(dt, 0.04);
    const k = t.current > 1.4 ? 1 : mantul(t.current);
    g.current!.scale.setScalar(Math.max(0.001, s * k));
    g.current!.rotation.y = (1 - Math.min(1, t.current / 0.7)) ** 2 * -1.3;
    invalidate();
  });
  return <group ref={g} scale={0.001}>{children}</group>;
};
const Isi: React.FC = () => {
  const s = harikuStore.use((x) => x);
  const invalidate = useThree((v) => v.invalidate);
  const jam = useRef(WAKTU[s.akhir ?? 'pagi'].jam);
  const [tuju, v] = [useRef(jam.current), useRef(0)];
  useEffect(() => {
    if (s.akhir) tuju.current += putar24(WAKTU[s.akhir].jam - tuju.current);
    invalidate();
  }, [s.akhir, s.no, invalidate]);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const x = jam.current - tuju.current;
    if (!x) return;
    const w = 2.6;
    const a = (v.current + w * x) * dt;
    const e = Math.exp(-w * dt);
    jam.current = Math.abs(x) < 0.002 ? tuju.current : tuju.current + (x + a) * e;
    v.current = (v.current - w * a) * e;
    invalidate();
  }, -3);
  const utama: KegiatanId | undefined = s.akhir ? s.pilih[s.akhir] : undefined;
  return (
    <>
      <group position={[-3.55, 0.04, -2.75]} scale={0.72}><Panggung jam={jam} /></group>
      <group position={PODIUM}>
        <Diam n="hr-podium" b={podium} m={DOF} />
        <group position={[0, 0.5, 0]}>{utama && <Muncul key={`${s.akhir}${utama}`} s={1.62}><Kegiatan id={utama} hidup /></Muncul>}</group>
        {!utama && <Tanda at={[0, 1.3, 0]}>Hariku</Tanda>}
        <Kilau at={[0, 2.2, 0.4]} no={utama ? s.no : 0} r={2.6} s={0.22} />
      </group>
      <Kertas w={14.9} d={3.9} z={Z + 0.1} pita="tanpa" />
      {SEMUA_WAKTU.map((w, i) => {
        const k = s.pilih[w];
        const aktif = s.main === i;
        return (
          <group key={w} position={[X[w], 0.04, Z - 0.05]} {...ketukan(() => gantiHariku(w))}>
            <Diam n={`hr-cakram-${w}`} b={cakram(WAKTU[w].warna)} m={DOF} />
            <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[1.45, 1.45, 1.9, 20]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} /></mesh>
            {k ? <group position={[0, 0.09, 0]}><Muncul key={k} s={S}><Kegiatan id={k} /></Muncul></group> : <Tanda at={[0, 0.55, 0]} kuat>?</Tanda>}
            <Tanda at={[0, 0.1, 1.42]} kuat={aktif || !k} kecil={!!k && !aktif}>{k ? `${WAKTU[w].nama}: ${KEGIATAN[k].nama}` : WAKTU[w].nama}</Tanda>
          </group>
        );
      })}
      <Papan z={5.1} w={13.2} {...kalimatHariku(s)} />
      <Hidupkan />
    </>
  );
};
export const HarikuScene: React.FC = () => <Ruang bingkai={LAYAR}><Isi /></Ruang>;
