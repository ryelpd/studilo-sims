import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, Tanda, ketukan } from '../three/kertas';
import { Benda, useBawa } from '../three/bawa';
import { Kilau } from '../three/efek';
import { Kegiatan } from '../three/kegiatan';
import { Jendela, JENDELA } from '../three/jendela';
import type { V3 } from '../three/model';
import { janjiStore, kalimatJanji, ketukJanji, ketukJendela, taruhJanji } from '../../store/labStore';
import { KEBIASAAN, SEMUA_KEBIASAAN, SEMUA_WAKTU, WAKTU, cocok, isiWaktu, type KebiasaanId, type Waktu } from '../../math/sehat';

/* Module 4: ten healthy habits on the table, four windows of the day behind them. */

const LAYAR: Bingkai = { w: 15.7, h: 11.6, at: [0, 0.4, -0.55], iso: [0, 9.2, 13] };
const X: Record<Waktu, number> = { pagi: -5.55, siang: -1.85, sore: 1.85, malam: 5.55 };
const [LANTAI_Z, LANTAI_D, LEBAR] = [-4.15, 2.9, 3.4];
const RAK_S = 0.66;
/** The order on the table is mixed, so that it gives nothing away. */
const ACAK: KebiasaanId[] = ['olahraga', 'tidur', 'cucitangan', 'mandi', 'gigipagi', 'makansehat', 'gigimalam', 'sampah', 'sarapan', 'minum'];
const rak = (k: KebiasaanId): V3 => { const i = ACAK.indexOf(k); return [-5.8 + (i % 5) * 2.9, 0.05, i < 5 ? -1.2 : 2.05]; };
/** Up to four large, more of them smaller. */
const tempat = (w: Waktu, i: number, n: number): { p: V3; s: number } =>
  n <= 4 ? { p: [X[w] + (i % 2 ? 0.8 : -0.8), 0.13, LANTAI_Z + (i < 2 ? -0.66 : 0.74)], s: 0.54 } : { p: [X[w] + ((i % 3) - 1) * 1.1, 0.13, LANTAI_Z + (i < 3 ? -0.6 : 0.74)], s: 0.41 };

const Lantai: React.FC<{ w: Waktu; nyala: boolean; ajak: boolean }> = ({ w, nyala, ajak }) => {
  const m = useRef<THREE.MeshStandardMaterial>(null);
  const t = useRef(0);
  const invalidate = useThree((s) => s.invalidate);
  const [dasar, putih] = useMemo(() => [new THREE.Color(WAKTU[w].warna), new THREE.Color('#ffffff')], [w]);
  useEffect(() => invalidate(), [nyala, ajak, invalidate]);
  useFrame((_, dt) => {
    t.current = ajak ? t.current + Math.min(dt, 0.05) : 0;
    m.current!.color.copy(dasar).lerp(putih, nyala ? 0.55 : ajak ? 0.28 - 0.28 * Math.cos(t.current * 4) : 0);
    if (ajak) invalidate();
  });
  return (
    <group position={[X[w], 0, 0]} {...ketukan(() => ketukJendela(w))}>
      <mesh position={[0, 0.06, LANTAI_Z]} castShadow receiveShadow><boxGeometry args={[LEBAR, 0.12, LANTAI_D]} /><meshStandardMaterial ref={m} color={WAKTU[w].warna} roughness={0.85} envMapIntensity={0.6} /></mesh>
      <group position={[0, 0.1, LANTAI_Z - LANTAI_D / 2 - 0.02]}><Jendela w={w} /></group>
      <Tanda at={[0, JENDELA.h + 0.42, LANTAI_Z - LANTAI_D / 2]} kuat>{WAKTU[w].nama}</Tanda>
    </group>
  );
};
const Isi: React.FC = () => {
  const s = janjiStore.use((x) => x);
  const jendela = useMemo(() => SEMUA_WAKTU.flatMap((w) => [-0.75, 0.6].map((z) => ({ id: w, p: [X[w], 0.13, LANTAI_Z + z] as V3 }))), []);
  const b = useBawa(jendela, [0, 0.8, 0], (k) => ketukJanji(k as KebiasaanId), (k, w) => taruhJanji(k as KebiasaanId, w as Waktu | null), 108);
  const invalidate = useThree((v) => v.invalidate);
  useEffect(() => invalidate(), [s, invalidate]);
  const angkat = b.bawa.current?.id as KebiasaanId | undefined;
  return (
    <>
      <Kertas w={14.9} d={5.6} z={0.65} pita="tanpa" />
      {SEMUA_WAKTU.map((w) => <Lantai key={w} w={w} nyala={b.dekat === w || (s.main >= 0 && !!s.akhir && s.di[s.akhir] === w)} ajak={!!s.saran && cocok(s.saran.k, w)} />)}
      {SEMUA_KEBIASAAN.map((k) => {
        const w = s.di[k];
        const isi = w ? isiWaktu(s.di, w) : [];
        const t = w ? tempat(w, isi.indexOf(k), isi.length) : { p: rak(k), s: RAK_S };
        return (
          <Benda key={k} id={k} ke={t.p} b={b} s={t.s} pilih={s.pilih === k} jari={1.3} tinggi={0.95}>
            <Kegiatan id={KEBIASAAN[k].gambar} hidup={s.akhir === k || s.pilih === k || angkat === k} />
          </Benda>
        );
      })}
      {SEMUA_KEBIASAAN.filter((k) => !s.di[k]).map((k) => { const p = rak(k); return <Tanda key={k} at={[p[0], 0.1, p[2] + 0.9]} kecil>{KEBIASAAN[k].nama}</Tanda>; })}
      {SEMUA_WAKTU.map((w) => <Kilau key={w} at={[X[w], 1.4, LANTAI_Z + 0.2]} no={s.akhir && s.di[s.akhir] === w ? s.no : 0} r={2} s={0.2} />)}
      <Papan z={4.85} w={13.4} {...kalimatJanji(s)} />
    </>
  );
};
export const DisiplinScene: React.FC = () => <Ruang bingkai={LAYAR}><Isi /></Ruang>;
