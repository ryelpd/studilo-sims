import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { LOKASI, SEMUA_LOKASI, notasi, type LokasiId, type Petak } from '../../math/peta';
import * as S from '../../store/labStore';
import { MODULE, useUi } from '../../store/uiStore';
import { Diam } from '../three/alat';
import { arsitek, lapangan, pasar, perpustakaan, puskesmas, rumahku, sekolah, taman } from '../three/bangunan';
import { Hidupkan, Kilau } from '../three/efek';
import { Tanda } from '../three/kertas';
import type { Geo } from '../three/model';
import { BINGKAI_PETA, C, JX, JZ, LembarPeta, tengahPetak, useSeret, type Seret } from '../three/petak';
import { Ruang } from '../three/Ruang';

/* Module 3: read squares, move places, and walk a route square by square. */

export const TEMPAT: Record<LokasiId, { b: () => Geo; s: number; h: number }> = {
  rumah: { b: rumahku, s: 0.48, h: 1.05 }, sekolah: { b: sekolah, s: 0.41, h: 1.05 }, perpustakaan: { b: perpustakaan, s: 0.46, h: 1.15 }, taman: { b: taman, s: 0.45, h: 0.75 }, puskesmas: { b: puskesmas, s: 0.45, h: 1.0 }, pasar: { b: pasar, s: 0.42, h: 0.75 }, lapangan: { b: lapangan, s: 0.39, h: 0.45 },
};
/** Lifts, glides over the map and lands with a soft bounce. */
export const Berpindah: React.FC<{ id: string; ke: [number, number]; seret: Seret; tinggi: number; children: React.ReactNode }> = ({ id, ke, seret, tinggi, children }) => {
  const g = useRef<THREE.Group>(null);
  const o = useRef({ x: ke[0], z: ke[1], y: 0, dari: ke, ke, t: 9, v: 0 });
  const invalidate = useThree((v) => v.invalidate);
  useEffect(() => invalidate(), [ke[0], ke[1], invalidate]); // eslint-disable-line
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.04);
    const q = o.current;
    const w = seret.s.current;
    let gepeng = 0;
    if (w?.id === id) {
      const e = 1 - Math.exp(-dt * 16);
      q.x += (w.p.x - q.x) * e; q.z += (w.p.z - q.z) * e; q.y += (0.55 - q.y) * e;
      q.ke = [NaN, NaN];
      invalidate();
    } else {
      if (q.ke[0] !== ke[0] || q.ke[1] !== ke[1]) { q.dari = [q.x, q.z]; q.ke = ke; q.t = 0; q.v = q.y; }
      if (q.t < 9) {
        q.t += dt;
        const l = Math.hypot(ke[0] - q.dari[0], ke[1] - q.dari[1]);
        const lama = 0.24 + Math.min(0.5, l * 0.07);
        const u = Math.min(1, q.t / lama);
        const e = u * u * (3 - 2 * u);
        q.x = q.dari[0] + (ke[0] - q.dari[0]) * e; q.z = q.dari[1] + (ke[1] - q.dari[1]) * e;
        q.y = q.v * (1 - u * u) + Math.sin(Math.PI * u) * Math.min(1.3, l * 0.3);
        const s = q.t - lama;
        if (s > 0) gepeng = Math.exp(-s * 10) * Math.sin(s * 24) * 0.14;
        if (s > 0.6) { q.t = 9; gepeng = 0; }
        invalidate();
      }
    }
    g.current!.position.set(q.x, 0.05 + q.y, q.z);
    g.current!.scale.set(1 + gepeng * 0.5, 1 - gepeng, 1 + gepeng * 0.5);
  });
  return (
    <group ref={g} position={[ke[0], 0.05, ke[1]]}>
      {children}
      <mesh position={[0, tinggi / 2, 0]} onPointerDown={(e) => seret.mulai(e, id)} onClick={(e) => e.stopPropagation()} onPointerOver={() => (document.body.style.cursor = 'pointer')} onPointerOut={() => (document.body.style.cursor = '')}>
        <boxGeometry args={[C * 0.86, tinggi, C * 0.8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
    </group>
  );
};
/** Walks the route, one hop per square, and turns towards where it goes. */
const LANGKAH = 0.52;
const Penjelajah: React.FC<{ jalur: Petak[]; no: number }> = ({ jalur, no }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef({ t: 0, n: 0, no, hadap: 0 });
  const invalidate = useThree((v) => v.invalidate);
  useEffect(() => invalidate(), [no, jalur, invalidate]);
  useFrame((_, raw) => {
    const q = t.current;
    if (q.no !== no) Object.assign(q, { t: 0, n: 0, no });
    const jalan = S.petaStore.get().langkah >= 0;
    const akhir = jalur.length - 1;
    if (jalan && q.n < akhir) {
      q.t += Math.min(raw, 0.05) / LANGKAH;
      if (q.t >= 1) { q.t = 0; q.n++; S.setLangkah(q.n); if (q.n === akhir) S.sampai(); }
      invalidate();
    }
    if (!jalan) Object.assign(q, { t: 0, n: 0 });
    const [a, b] = [jalur[Math.min(q.n, akhir)], jalur[Math.min(q.n + 1, akhir)]];
    const [[ax, az], [bx, bz]] = [tengahPetak(a), tengahPetak(b)];
    const u = q.t * q.t * (3 - 2 * q.t);
    g.current!.position.set(ax + (bx - ax) * u + JX, 0.06 + Math.sin(Math.PI * q.t) * 0.3, az + (bz - az) * u + JZ);
    const mau = q.n < akhir && jalan ? Math.atan2(bx - ax, bz - az) : 0;
    const d = Math.atan2(Math.sin(mau - q.hadap), Math.cos(mau - q.hadap));
    if (Math.abs(d) > 0.005) { q.hadap += d * (1 - Math.exp(-raw * 12)); invalidate(); }
    g.current!.rotation.y = q.hadap;
    const k = 1 - 0.1 * Math.cos(q.t * Math.PI * 2) + 0.1;
    g.current!.scale.set(0.82 / Math.sqrt(k), 0.82 * k, 0.82 / Math.sqrt(k));
  });
  return <group ref={g}><Diam n="kb-arsitek" b={arsitek} /></group>;
};
const Isi: React.FC = () => {
  const s = S.petaStore.use((q) => q);
  const warna = MODULE[useUi((q) => q.activeModule)].tape;
  const rute = s.mode === 'rute';
  const seret = useSeret(!rute, (id) => S.ketukPetak(S.petaStore.get().tata[id as LokasiId]), (id, p) => S.pindahLokasi(id as LokasiId, p));
  const r = rute ? S.ruteKini(s) : null;
  const tuju = s.ke ? tengahPetak(s.tata[s.ke]) : [0, 0];
  return (
    <>
      <LembarPeta warna={warna} petak={seret.di ?? (rute ? null : s.petak)} kuat={rute ? [s.dari, s.ke].flatMap((l) => (l ? [s.tata[l]] : [])) : []} jalur={r?.titik} ajak={s.pindah && !rute} onKetuk={S.ketukPetak} />
      {SEMUA_LOKASI.map((l) => {
        const [x, z] = tengahPetak(s.tata[l]);
        const on = rute ? l === s.dari || l === s.ke : l === s.lokasi;
        return (
          <Berpindah key={l} id={l} ke={[x, z]} seret={seret} tinggi={TEMPAT[l].h}>
            <group position={[-0.08, 0, -0.14]} scale={TEMPAT[l].s}><Diam n={`kb-${l}`} b={TEMPAT[l].b} /></group>
            <Tanda at={[0, TEMPAT[l].h + (on ? 0.5 : 0.3), -0.14]} kecil={!on} kuat={on}>{on ? `${LOKASI[l].nama} ${notasi(seret.s.current?.id === l && seret.di ? seret.di : s.tata[l])}` : LOKASI[l].nama}</Tanda>
          </Berpindah>
        );
      })}
      {r && <Penjelajah jalur={r.titik} no={s.no} />}
      <Kilau at={[tuju[0] + JX, 0.9, tuju[1] + JZ]} no={r && s.langkah === r.langkah ? s.no : 0} />
      <Hidupkan />
    </>
  );
};
export const PetaScene: React.FC = () => <Ruang bingkai={BINGKAI_PETA}><Isi /></Ruang>;
