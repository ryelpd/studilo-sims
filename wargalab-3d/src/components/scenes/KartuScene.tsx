import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { ketukan } from '../three/kertas';
import { Hidupkan, Kilau, mantul } from '../three/efek';
import { Cetak, HURUF, Sentuh, tulis, tulisMuat, useJam, useLuncur, type Jam } from '../three/adegan';
import { Diam } from '../three/alat';
import { cincin, kotak, part, type Geo, type V3 } from '../three/model';
import { Pentas, type Lakon } from '../three/panggung';
import { kalimatKartu, kartuStore, pilihSlot, wargaStore } from '../../store/labStore';
import { BARIS, LINGKUNGAN, SEMUA_LINGKUNGAN, SEMUA_SLOT, bagiSlot, slotDi, teksSlot, type LingkunganId, type SlotId } from '../../math/warga';
import { Kalimat, sasaran } from './bersama';
import { LAKON_AKSI, LAKON_TULIS } from './lakonAksi';
import { TATAKAN_Y, tatakan } from './TigaPeran';

/* Module 4: a board with six stands — a duty and a good deed for each of the three settings. */

const BINGKAI: Bingkai = { w: 14.4, h: 9.8, at: [0, 1.75, 0.45], iso: [0, 7.4, 12.5] };
const UNDAK = 1.55;
/** Size of the scenes on the step and in front of it: the front row must not hide the labels behind. */
const [S_ATAS, S_DEPAN] = [0.8, 0.7];
/** For the photo every stand is put on the step, alone. */
export const kelompok = new Map<SlotId | 'kalimat', THREE.Group>();
export const DI_FOTO: V3 = [0, UNDAK, -1.95];
export const slotAt = (s: SlotId): V3 => { const [di, b] = bagiSlot(s); return [(SEMUA_LINGKUNGAN.indexOf(di) - 1) * 4.55, b === 'peran' ? UNDAK : 0, b === 'peran' ? -1.95 : 2.35]; };
const WARNA: Record<LingkunganId, [string, string]> = { rumah: ['#d9774f', '#f9e3cc'], sekolah: ['#3f8f76', '#e3f1ea'], masyarakat: ['#5f9a45', '#bfe2a1'] };
const papanAksi = (): Geo => [
  part(kotak(13.9, UNDAK, 3.3, 0.08), '#fffdf8', { p: [0, UNDAK / 2, -2.0] }), part(kotak(13.9, 0.08, 7.95, 0.03), '#f4efe6', { p: [0, 0.04, 0.32] }),
  part(kotak(13.9, 5.5, 0.14, 0.05), '#fffdf8', { p: [0, 2.75, -3.72] }), ...SEMUA_LINGKUNGAN.map((l, i) => part(kotak(4.35, 3.0, 0.05, 0.04), WARNA[l][1], { p: [(i - 1) * 4.55, 3.0, -3.64] })),
];
const sorot = (): Geo => [part(cincin(1.62, 0.07, 80), '#ffb52e', { r: [Math.PI / 2, 0, 0] })];
const tambah = (): Geo => [part(kotak(0.24, 0.95, 0.2, 0.08), '#b9c4d4', { p: [0, 0.72, 0] }), part(kotak(0.95, 0.24, 0.2, 0.08), '#b9c4d4', { p: [0, 0.72, 0] })];
/** Jumps up on its stand. */
const Muncul: React.FC<{ s: number; children: React.ReactNode }> = ({ s, children }) => {
  const g = useRef<THREE.Group>(null);
  const u = useRef(0);
  useFrame((_, dt) => { if (u.current >= 1) return; u.current = Math.min(1, u.current + Math.min(dt, 0.05) * 2.2); g.current!.scale.setScalar(Math.max(0.001, mantul(u.current)) * s); });
  return <group ref={g} scale={0.001}>{children}</group>;
};
const Dudukan: React.FC<{ s: SlotId; jam: Jam }> = ({ s, jam }) => {
  const [di, b] = bagiSlot(s);
  const { isi, slot, no } = kartuStore.use((x) => x);
  const q = isi[s];
  const on = slot === s;
  const teks = teksSlot(q);
  const k = useLuncur(on ? 1 : 0, 7);
  const c = useRef<THREE.Group>(null);
  useFrame(() => c.current!.scale.setScalar(Math.max(0.001, k.current * (1 + 0.02 * Math.sin(jam.current * 4)))));
  const lakon: Lakon | null = q.tulis.trim() ? LAKON_TULIS : q.aksi ? LAKON_AKSI[q.aksi] : null;
  const jadi = q.tulis.trim() ? 'tulis' : q.aksi;
  return (
    <group position={slotAt(s)} ref={(g) => { if (g) kelompok.set(s, g); else kelompok.delete(s); }}>
      <Diam n={`tatakan-kartu-${di}`} b={tatakan(1.42, WARNA[di])} />
      <group ref={c} name="cincin" position={[0, 0.08, 0]}><Diam n="sorotslot" b={sorot} bayang={false} /></group>
      <group position={[0, TATAKAN_Y, 0]}>{lakon ? <Muncul key={jadi} s={b === 'peran' ? S_ATAS : S_DEPAN}><Pentas lakon={lakon} jam={jam} di={di} /></Muncul> : <Diam n="tambah" b={tambah} />}</group>
      <Kilau at={[0, 1.4, 0.8]} no={on ? no : 0} r={1.4} s={0.13} />
      <group name="label">
      <Cetak bening w={4.1} h={0.86} p={190} deps={[teks, on, b]} position={b === 'peran' ? [0, -0.52, 1.62] : [0, 0.34, 1.62]} rotation={b === 'peran' ? [0, 0, 0] : [-0.75, 0, 0]} gambar={(g, W, H) => {
        g.clearRect(0, 0, W, H);
        g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(3, 3, W - 6, H - 6, 16); g.fill();
        g.lineWidth = on ? 9 : 4; g.strokeStyle = on ? '#ffb52e' : '#cdd6e2'; g.stroke();
        tulis(g, BARIS[b].nama, W / 2, H * 0.2, H * 0.2, W * 0.9, '#64748b', 'center', HURUF.biasa);
        tulisMuat(g, teks || 'Pilih stiker untuk tempat ini', W / 2, H * 0.62, W * 0.92, H * 0.62, H * 0.36, teks ? '#26477d' : '#8b97a8');
      }} />
      </group>
      <Sentuh w={4.2} h={2.6} d={2.8} position={[0, 1.0, 0.3]} {...ketukan(() => pilihSlot(s))} />
    </group>
  );
};
const Isi: React.FC = () => {
  const s = kartuStore.use((x) => x);
  const aku = wargaStore.use((x) => x.aku);
  const jam = useJam();
  const { camera, gl } = useThree();
  // the open place belongs to the setting the child comes from
  useEffect(() => { const { di } = wargaStore.get(); kartuStore.set((x) => { const [l, b] = bagiSlot(x.slot); return l === di ? {} : { slot: slotDi(di, b) }; }); }, []);
  useEffect(() => {
    sasaran.cari = (x, y) => {
      const r = gl.domElement.getBoundingClientRect();
      const jarak = SEMUA_SLOT.map((q): [number, SlotId] => { const v = new THREE.Vector3(...slotAt(q)).add(new THREE.Vector3(0, 0.9, 0)).project(camera); return [Math.hypot(((v.x + 1) / 2) * r.width + r.left - x, ((1 - v.y) / 2) * r.height + r.top - y), q]; }).sort((a, b) => a[0] - b[0])[0];
      return jarak[0] < r.width * 0.12 ? jarak[1] : null;
    };
    return () => void (sasaran.cari = null);
  }, [camera, gl]);
  return (
    <>
      <Hidupkan />
      <Diam n="papanaksi" b={papanAksi} />
      {SEMUA_LINGKUNGAN.map((l, i) => <Cetak key={l} w={4.1} h={0.72} p={180} deps={[l]} position={[(i - 1) * 4.55, 4.98, -3.6]} gambar={(g, W, H) => { g.fillStyle = WARNA[l][0]; g.beginPath(); g.roundRect(0, 0, W, H, 18); g.fill(); tulis(g, LINGKUNGAN[l].nama, W / 2, H * 0.56, H * 0.66, W * 0.9, '#ffffff'); }} bening />)}
      <group key={aku}>{SEMUA_SLOT.map((q) => <Dudukan key={q} s={q} jam={jam} />)}</group>
      <group ref={(g) => { if (g) kelompok.set('kalimat', g); else kelompok.delete('kalimat'); }}><Kalimat judul={kalimatKartu(s)} x={null} z={6.05} /></group>
    </>
  );
};
export const KartuScene: React.FC = () => <Ruang bingkai={BINGKAI}><Isi /></Ruang>;
