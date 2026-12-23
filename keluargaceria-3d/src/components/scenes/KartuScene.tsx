import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, Tanda, ketukan } from '../three/kertas';
import { Benda, useBawa } from '../three/bawa';
import { Diam } from '../three/alat';
import { Hidupkan, Kilau, mantul } from '../three/efek';
import { Cetak, HURUF, Sentuh, Tokoh, tulis, useJam } from '../three/adegan';
import { STIKER_B } from '../three/benda';
import { AVATAR_G, melambai } from '../three/tokoh';
import { G, HALUS, batang, kotak, part, type V3 } from '../three/model';
import { kalimatKartu, kartuStore, ketukStiker, taruhStiker, tulisDi } from '../../store/labStore';
import { BINGKAI, SEMUA_BAGIAN, SEMUA_STIKER, STIKER, type BagianId, type Identitas, type StikerId } from '../../math/keluarga';

/* Module 2: a large identity card on the table, with the child of today standing in its picture. */

const LAYAR: Bingkai = { w: 12.7, h: 11, at: [0, 1.75, -0.2], iso: [0, 6, 13] };
const [W, H, MIRING] = [9.4, 5.3, -0.12];
const KARTU: V3 = [0, 0.28, -2.6];
/** Place on the card (x from the middle, y from its lower edge) in the scene. */
const pada = (x: number, y: number, z = 0.12): V3 => [KARTU[0] + x, KARTU[1] + y * Math.cos(MIRING) - z * Math.sin(MIRING), KARTU[2] + y * Math.sin(MIRING) + z * Math.cos(MIRING)];
const TEMPAT = [3.25, 1.95, 0.65].map((y, i) => ({ id: String(i), y }));
const BARIS: Record<BagianId, number> = { lengkap: 3.72, panggilan: 2.76, umur: 1.8, alamat: 0.84 };
const LABEL: Record<BagianId, string> = { lengkap: 'Nama Lengkap', panggilan: 'Nama Panggilan', umur: 'Umur', alamat: 'Alamat' };
const isiBaris = (d: Identitas, b: BagianId) => (b === 'umur' ? `${d.umur} tahun` : d[b].trim());

const Muka: React.FC = () => {
  const s = kartuStore.use((x) => x);
  const w = BINGKAI[s.bingkai];
  return (
    <Cetak w={W - 0.3} h={H - 0.3} p={200} position={[0, H / 2, 0.09]} deps={[s.lengkap, s.panggilan, s.umur, s.alamat, s.bingkai]} gambar={(g, C, D, P) => {
      const y = (v: number) => D - (v - 0.15) * P;
      const x = (v: number) => C / 2 + v * P;
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, C, D);
      g.fillStyle = w.muda;
      for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(((i * 0.618) % 1) * C, ((i * 0.37 + 0.1) % 1) * D, (0.08 + (i % 4) * 0.05) * P, 0, 7); g.fill(); }
      g.fillStyle = w.warna;
      g.fillRect(0, 0, C, 0.72 * P);
      tulis(g, 'KARTU PENGENALKU', C / 2, 0.39 * P, 0.46 * P, C - P, '#ffffff', 'center', HURUF.biasa);
      // the picture
      g.fillStyle = w.muda;
      g.strokeStyle = w.warna;
      g.lineWidth = 0.06 * P;
      g.beginPath();
      g.roundRect(x(-4.3), y(4.2), 2.75 * P, 3.75 * P, 0.16 * P);
      g.fill();
      g.stroke();
      for (const b of SEMUA_BAGIAN) {
        const isi = isiBaris(s, b);
        tulis(g, LABEL[b], x(-1.2), y(BARIS[b] + 0.36), 0.23 * P, 4 * P, w.tua, 'left', HURUF.biasa);
        if (isi) tulis(g, isi, x(-1.2), y(BARIS[b] - 0.1), 0.44 * P, 4.15 * P, '#222120', 'left');
        else tulis(g, 'ketuk untuk menulis', x(-1.2), y(BARIS[b] - 0.08), 0.3 * P, 4 * P, '#9aa0a8', 'left', HURUF.biasa);
        g.strokeStyle = `${w.warna}88`;
        g.lineWidth = 0.025 * P;
        g.setLineDash(isi ? [] : [0.08 * P, 0.08 * P]);
        g.beginPath();
        g.moveTo(x(-1.2), y(BARIS[b] - 0.36));
        g.lineTo(x(3), y(BARIS[b] - 0.36));
        g.stroke();
        g.setLineDash([]);
      }
      // three places for stickers
      for (const t of TEMPAT) {
        g.fillStyle = w.muda;
        g.beginPath();
        g.arc(x(3.82), y(t.y + 0.42), 0.56 * P, 0, 7);
        g.fill();
        g.strokeStyle = w.warna;
        g.lineWidth = 0.035 * P;
        g.setLineDash([0.12 * P, 0.1 * P]);
        g.stroke();
        g.setLineDash([]);
      }
    }} />
  );
};
const Bodi: React.FC = () => {
  const w = BINGKAI[kartuStore.use((s) => s.bingkai)];
  return (
    <>
      <mesh position={[0, H / 2, 0]} castShadow receiveShadow geometry={G('kartu', () => [part(kotak(W, H, 0.16, 0.08), '#ffffff')])}><meshPhysicalMaterial color={w.warna} roughness={0.35} clearcoat={0.6} clearcoatRoughness={0.25} /></mesh>
      <Diam n="kaki-kartu" b={() => [part(kotak(W * 0.9, 0.24, 1.1, 0.08), '#c08a53', { p: [0, -0.14, 0.12] }), part(kotak(W * 0.9, 0.12, 0.14, 0.05), '#a86f3d', { p: [0, 0.02, 0.6] }), ...[-3, 3].flatMap((x) => batang([x, -0.1, -1.5], [x, 3.6, -0.1], 0.08, '#a86f3d'))]} />
    </>
  );
};
const Avatar: React.FC = () => {
  const { avatar, no, baca } = kartuStore.use((s) => s);
  const jam = useJam();
  const g = useRef<THREE.Group>(null);
  const mulai = useRef(-9);
  const lama = useRef(avatar);
  if (lama.current !== avatar) {
    lama.current = avatar;
    mulai.current = jam.current;
  }
  useFrame(() => {
    const t = jam.current - mulai.current;
    const k = t < 1.4 ? mantul(t) : 1;
    g.current!.scale.setScalar(0.6 + 0.4 * k);
    g.current!.rotation.y = t < 1.4 ? (1 - Math.min(1, t / 0.6)) ** 2 * -2.2 : 0;
  });
  const p = pada(-2.92, 0.42, 0.62);
  return (
    <>
      <group position={p}>
        <Diam n="pijakan" b={() => [part(kotak(2.4, 0.12, 1.0, 0.05), '#ffffff')]} m={HALUS} position={[0, -0.06, 0]} />
        <group ref={g}><Tokoh gaya={AVATAR_G[avatar]} s={1.17} gerak={() => { const t = jam.current; return { ...melambai(t), x: 0, z: 0, raut: baca && Math.sin(t * 15) + Math.sin(t * 23) < 0 ? 'biasa' : 'senang' }; }} /></group>
      </group>
      <Kilau at={[p[0], p[1] + 1.8, p[2] + 0.5]} no={no} r={1.7} s={0.16} />
    </>
  );
};
const rak = (i: number): V3 => [-4 + i * 2, 0.06, 2.15];
const Meja: React.FC = () => {
  const s = kartuStore.use((x) => x);
  const tempat = useMemo(() => TEMPAT.map((t) => ({ id: t.id, p: pada(3.82, t.y, 0.28) })), []);
  const b = useBawa(tempat, [0, 1.5, -0.5], (k) => ketukStiker(k as StikerId), (k, ke) => taruhStiker(k as StikerId, ke), 70);
  const invalidate = useThree((v) => v.invalidate);
  useEffect(() => invalidate(), [s, invalidate]);
  const k = kalimatKartu(s);
  return (
    <>
      <Hidupkan />
      <group position={KARTU} rotation={[MIRING, 0, 0]}>
        <Bodi />
        <Muka />
        {SEMUA_BAGIAN.map((q) => <group key={q} position={[0.9, BARIS[q], 0.12]} {...ketukan(() => tulisDi(q))}><Sentuh w={4.3} h={0.94} d={0.1} /></group>)}
      </group>
      <Avatar />
      <Kertas w={11.2} d={2.7} z={2.35} pita="sudut" />
      {SEMUA_STIKER.map((k2, i) => {
        const j = s.stiker.indexOf(k2);
        return <Benda key={k2} id={k2} ke={j >= 0 ? tempat[j].p : rak(i)} b={b} s={j >= 0 ? 0.86 : 1.18} jari={0.66} tinggi={0.5}><Diam n={`stiker-${k2}`} b={STIKER_B[k2]} /></Benda>;
      })}
      {SEMUA_STIKER.map((k2, i) => (s.stiker.includes(k2) ? null : <Tanda key={k2} at={[rak(i)[0], 0.1, 3.25]} kecil>{STIKER[k2].nama}</Tanda>))}
      <Papan z={5.35} w={12} judul={k.judul} sorot={k.sorot} />
    </>
  );
};
export const KartuScene: React.FC = () => <Ruang bingkai={LAYAR}><Meja /></Ruang>;
