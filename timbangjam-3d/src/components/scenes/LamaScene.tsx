import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, Tanda } from '../three/kertas';
import { Bidang, Ruas, Teks, type Ruasan } from '../three/dasar';
import { Jam, JamPasir, PASIR_T } from '../three/waktu';
import { Kegiatan } from '../three/kegiatan';
import { NAMPAN_Y, Nampan } from '../three/barang';
import { Benda, useBawa } from '../three/bawa';
import type { V3 } from '../three/model';
import { KEGIATAN, URUT_LAMA, digital, lamaTayang, lamanya, menitTayang, type KegiatanId } from '../../math/jam';
import { nada, pop } from '../../math/sfx';
import { kalimatLamanya, kalimatUrutLama, ketukUrutLama, pindahUrutLama, selesaiLama, selesaiUrutLama, useLama, useUrutLama, type Fase } from '../../store/labStore';
import { DEPAN, HOME_X, Undakan, anakTangga } from './BeratScene';

/* Modul 4: every activity has its own hourglass and clock. All of them start together, so the sand
   that runs longest belongs to the activity that takes longest, whenever the day it begins. */

export const WARNA = ['#ef8a34', '#3f7fd0', '#46a35c'];
const BALIK = 0.75;

/** One time-lapse for all: turns the hourglasses over, then runs `maks` minutes. */
function useTayang(fase: Fase, maks: number, lama: number[], selesai: () => void) {
  const u = useRef({ s: 0, menit: fase === 'selesai' ? maks : 0, balik: 0, fase });
  const invalidate = useThree((v) => v.invalidate);
  useFrame((_, raw) => {
    const o = u.current;
    if (o.fase !== fase) {
      o.fase = fase;
      o.s = 0;
      o.balik = 0;
      if (fase === 'jalan') o.menit = 0;
    }
    if (fase === 'siap' && o.menit > 0) {
      // the ribbons roll back
      o.menit = o.menit < 0.4 ? 0 : o.menit * Math.exp(-Math.min(raw, 0.04) * 9);
      return invalidate();
    }
    if (fase !== 'jalan') return;
    const dulu = o.menit;
    o.s += Math.min(raw, 0.05);
    const b = Math.min(1, o.s / BALIK);
    o.balik = b < 1 ? b * b * (3 - 2 * b) : 0;
    o.menit = menitTayang(o.s - BALIK, maks);
    if (Math.floor(o.menit / 30) > Math.floor(dulu / 30)) nada(Math.floor(o.menit / 30) - 1);
    if (lama.some((l) => l < maks && dulu < l && o.menit >= l)) pop();
    if (o.s >= BALIK + lamaTayang(maks)) {
      o.menit = maks;
      selesai();
    }
    invalidate();
  });
  return u;
}
type Tayang = ReturnType<typeof useTayang>;
const Pasir: React.FC<{ u: Tayang; lama: number; warna: string }> = ({ u, lama, warna }) => (
  <JamPasir
    warna={warna}
    k={() => {
      const o = u.current;
      // before and while it is turned over the sand still lies at the end where it was
      return o.fase !== 'jalan' || o.balik > 0 ? 1 : Math.min(1, o.menit / lama);
    }}
    putaran={() => (u.current.fase === 'jalan' ? u.current.balik : 0)}
  />
);
const JamKecil: React.FC<{ u: Tayang; id: KegiatanId; warna: string }> = ({ u, id, warna }) => {
  const { mulai, lama } = KEGIATAN[id];
  const t = useRef(mulai);
  useFrame(() => void (t.current = mulai + Math.min(lama, u.current.menit)));
  return <Jam t={t} lama={{ dari: mulai, sampai: () => mulai + Math.min(lama, u.current.menit), warna }} />;
};

/* --- comparing two ------------------------------------------------------------- */
const bingkai: Bingkai = { w: 15.8, h: 9.4, at: [0, 1.5, 0.1], iso: [0, 0.66, 1], samping: { w: 12.4, at: [0, 2, 0] } };
const [PITA_X, PITA_W] = [-3.1, 9.7];
const PITA_Z = [2.0, 2.95];
/** Ribbon that grows with the time: its length is the duration. */
const Pita: React.FC<{ u: Tayang; lama: number; skala: number; z: number; warna: string }> = ({ u, lama, skala, z, warna }) => {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    const w = (Math.min(lama, u.current.menit) / skala) * PITA_W;
    g.current!.visible = w > 0.01;
    g.current!.scale.x = Math.max(0.001, w);
  });
  return (
    <group ref={g} position={[PITA_X, 0.075, z]}>
      <mesh position={[0.5, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[1, 0.07, 0.56]} />
        <meshPhysicalMaterial color={warna} roughness={0.5} sheen={0.6} sheenColor="#ffffff" />
      </mesh>
    </group>
  );
};
const Penggaris: React.FC<{ skala: number }> = ({ skala }) => {
  const x = (m: number) => PITA_X + (m / skala) * PITA_W;
  const tiap = skala <= 60 ? 15 : 30;
  const n = skala / tiap;
  const [a, b] = [-(PITA_Z[1] + 0.42), -(PITA_Z[0] - 0.42)];
  const garis = (jam: boolean): Ruasan => Array.from({ length: n + 1 }, (_, i) => i).filter((i) => ((i * tiap) % 60 === 0) === jam).map((i) => [[x(i * tiap), a], [x(i * tiap), b]]);
  return (
    <>
      {PITA_Z.map((z) => <Bidang key={z} x={PITA_X + PITA_W / 2} y={-z} w={PITA_W} h={0.62} warna="#f0efec" />)}
      <Ruas r={garis(false)} warna="#d3d0ca" w={0.03} y={0.048} />
      <Ruas r={garis(true)} warna="#8f8b84" w={0.05} y={0.048} />
      {Array.from({ length: n + 1 }, (_, i) => i * tiap).filter((m) => m % 60 === 0 || skala <= 60).map((m) => <Teks key={m} at={[x(m), -(PITA_Z[0] - 0.68)]} s={0.33} warna="#5b5854">{m === 0 ? '0' : m % 60 === 0 ? `${m / 60} jam` : String(m)}</Teks>)}
    </>
  );
};
const Stasiun: React.FC<{ x: number; id: KegiatanId; warna: string; u: Tayang; selesai: boolean }> = ({ x, id, warna, u, selesai }) => {
  const k = KEGIATAN[id];
  return (
    <group position={[x, 0.04, 0]}>
      <group position={[-1.95, 0, -2.9]} scale={0.56}><JamKecil key={id} u={u} id={id} warna={warna} /></group>
      <group position={[0.35, 0.04, -1.1]} scale={1.02}><Kegiatan id={id} /></group>
      <group position={[2.3, PASIR_T * 1.04, -2.6]} scale={1.04}><Pasir u={u} lama={k.lama} warna={warna} /></group>
      <Tanda at={[0.35, 3.2, -2.7]} warna={warna} kecil>{`${digital(k.mulai)}–${digital(k.mulai + k.lama)}`}</Tanda>
      {selesai && <Tanda at={[2.3, 3.2, -2.3]} warna={warna} kuat>{lamanya(k.lama)}</Tanda>}
    </group>
  );
};
const IsiBanding: React.FC = () => {
  const s = useLama((v) => v);
  const dua = [s.a, s.b];
  const lama = dua.map((k) => KEGIATAN[k].lama);
  const maks = Math.max(...lama);
  const u = useTayang(s.fase, maks, lama, selesaiLama);
  const skala = Math.max(60, Math.ceil(maks / 60) * 60);
  return (
    <>
      <Kertas z={-0.5} w={15.6} d={10.4} />
      <Papan z={5.85} w={12.4} judul={kalimatLamanya(s).judul} />
      <Penggaris skala={skala} />
      {dua.map((k, i) => (
        <React.Fragment key={i}>
          <Stasiun x={i ? 3.75 : -3.55} id={k} warna={WARNA[i]} u={u} selesai={s.fase === 'selesai'} />
          <Teks at={[-7.0, -PITA_Z[i]]} s={0.42} rata="kiri" warna={['#b85c12', '#26477d'][i]} maxW={3.7}>{KEGIATAN[k].nama}</Teks>
          <Pita u={u} lama={lama[i]} skala={skala} z={PITA_Z[i]} warna={WARNA[i]} />
        </React.Fragment>
      ))}
    </>
  );
};
export const BandingLamaScene: React.FC = () => <Ruang bingkai={bingkai}><IsiBanding /></Ruang>;

/* --- three in a row ----------------------------------------------------------------- */
const bingkaiUrut: Bingkai = { w: 16, h: 9.4, at: [0, 1.5, 0.1], iso: [0, 0.6, 1], samping: { w: 12.4, at: [0, 2, 0] } };
const IsiUrutLama: React.FC = () => {
  const s = useUrutLama((v) => v);
  const isi = URUT_LAMA[s.set].isi;
  const lama = isi.map((k) => KEGIATAN[k].lama);
  const u = useTayang(s.fase, Math.max(...lama), lama, selesaiUrutLama);
  const k = kalimatUrutLama(s);
  const b = useBawa([0, 1, 2].map((i) => ({ id: `t${i}`, p: anakTangga(i) })), [0, 1, 1.5], ketukUrutLama, pindahUrutLama, 120);
  return (
    <>
      <Kertas z={-0.5} w={15.6} d={10.4} />
      <Papan z={5.85} w={12.4} judul={k.judul} />
      {isi.map((id, i) => {
        const x = (i - 1) * 4.9;
        return (
          <group key={id} position={[x, 0.04, -2.9]}>
            <group position={[-1.05, 0, -0.5]} scale={0.46}><JamKecil u={u} id={id} warna={WARNA[i]} /></group>
            <group position={[1.15, PASIR_T * 0.98, 0]} scale={0.98}><Pasir u={u} lama={KEGIATAN[id].lama} warna={WARNA[i]} /></group>
            <Tanda at={[0, 0.02, 1.45]} warna={WARNA[i]} kuat={s.fase === 'selesai'}>{s.fase === 'selesai' ? `${KEGIATAN[id].nama}: ${lamanya(KEGIATAN[id].lama)}` : KEGIATAN[id].nama}</Tanda>
          </group>
        );
      })}
      <group position={[HOME_X, 0, DEPAN]}><Nampan w={6.7} d={2.3} /></group>
      <Undakan awal="tersebentar" akhir="terlama" benar={k.benar === true} />
      {isi.map((id, i) => {
        const di = s.letak[id];
        const ke: V3 = di ? anakTangga(+di[1]) : [HOME_X + (i - 1) * 2.1, NAMPAN_Y, DEPAN];
        return (
          <Benda key={id} id={id} ke={ke} b={b} s={0.78} jari={1.25} tinggi={0.7}><Kegiatan id={id} /></Benda>
        );
      })}
    </>
  );
};
export const UrutLamaScene: React.FC = () => {
  const set = useUrutLama((s) => s.set);
  return <Ruang bingkai={bingkaiUrut}><IsiUrutLama key={set} /></Ruang>;
};
