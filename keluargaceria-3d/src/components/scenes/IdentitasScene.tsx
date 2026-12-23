import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Papan, Tanda, ketukan } from '../three/kertas';
import { Diam, sinar } from '../three/alat';
import { Hidupkan, Kilau } from '../three/efek';
import { Cetak, HURUF, Sentuh, Tokoh, tulis, useJam, useLuncur, type Jam } from '../three/adegan';
import { alas, api, gelembung, kue, lilin, papanJalan, papanTulis, rapor, rumahMini, rumput } from '../three/benda';
import { AVATAR_G, antara, campur, melambai, santai } from '../three/tokoh';
import { G, HALUS, part, pindah, putar, type V3 } from '../three/model';
import type { Pose } from '../three/orang';
import { jalan } from '../three/orang';
import { kalimatKenal, kenalStore, ketukBagian, pilihTeman } from '../../store/labStore';
import { BAGIAN, SEMUA_BAGIAN, TEMAN, type BagianId, type Identitas, type TemanId } from '../../math/keluarga';

/* Module 1: Budi and Siti on a small stage; four things around them tell who they are. */

const LAYAR: Bingkai = { w: 14.2, h: 10.8, at: [0, 1.5, 0], iso: [0, 6.8, 13] };
const DI: Record<BagianId, V3> = { lengkap: [-5, 1.5, -3.3], panggilan: [-4.95, 0, 1.15], umur: [5, 1.5, -3.3], alamat: [4.95, 0, 1.15] };
const BELAKANG = (b: BagianId) => b === 'lengkap' || b === 'umur';
const PANGGUNG = 0.26;

const Lilin: React.FC<{ n: number; jam: Jam }> = ({ n, jam }) => {
  const g = useRef<THREE.Group>(null);
  useFrame(() => g.current?.children.forEach((c, i) => c.scale.set(1 + 0.12 * Math.sin(jam.current * 11 + i * 2), 1 + 0.2 * Math.sin(jam.current * 9 + i * 1.7) + 0.1 * Math.sin(jam.current * 23 + i), 1)));
  const p = Array.from({ length: n }, (_, i): V3 => { const a = (i / n) * Math.PI * 2 + 0.5; return [Math.cos(a) * 0.5, 1.13, Math.sin(a) * 0.5]; });
  return (
    <>
      {p.map((q, i) => <Diam key={i} n={`lilin-${i % 3}`} b={() => lilin(i)} position={q} />)}
      <group ref={g}>{p.map((q, i) => <mesh key={i} geometry={G('api', api)} material={sinar('#ffb63d', 1.7)} position={[q[0], 1.62, q[2]]} />)}</group>
    </>
  );
};
const Isi: React.FC<{ b: BagianId; d: Identitas; jam: Jam }> = ({ b, d, jam }) => {
  if (b === 'lengkap')
    return (
      <>
        <Diam n="rapor" b={rapor} />
        <Cetak w={2.04} h={1.4} position={[0.03, 1.075, 0.098]} rotation={[-0.16, 0, 0]} p={240} deps={[d.lengkap]} gambar={(g, W, H, P) => {
          g.fillStyle = '#fffdf6';
          g.fillRect(0, 0, W, H);
          tulis(g, 'RAPOR', W / 2, 0.24 * P, 0.24 * P, W, '#c8413c', 'center', HURUF.biasa);
          tulis(g, 'Nama Lengkap', W / 2, 0.56 * P, 0.15 * P, W, '#6b6862', 'center', HURUF.biasa);
          tulis(g, d.lengkap, W / 2, 0.88 * P, 0.36 * P, W - 0.2 * P, '#26477d');
          g.strokeStyle = '#c9d4e4';
          g.lineWidth = 0.02 * P;
          for (const y of [1.08, 1.24]) { g.beginPath(); g.moveTo(0.2 * P, y * P); g.lineTo(W - 0.2 * P, y * P); g.stroke(); }
        }} />
      </>
    );
  if (b === 'panggilan') return <><Diam n="gelembung" b={gelembung} /><Cetak w={2.3} h={1.2} position={[0, 1.67, 0.175]} p={240} bening deps={[d.panggilan]} gambar={(g, W, H, P) => tulis(g, `${d.panggilan}!`, W / 2, H * 0.54, 0.84 * P, W - 0.2 * P, '#26477d')} /></>;
  if (b === 'umur') return <><Diam n="kue" b={kue} /><Lilin key={d.umur} n={d.umur} jam={jam} /></>;
  return (
    <>
      <Diam n="alamat" b={() => [...rumput(1.18), ...pindah(rumahMini(), { p: [-0.32, 0.2, -0.3], s: 1.05 }), ...pindah(papanJalan(), { p: [0.42, 0.2, 0.62], s: 0.92 })]} />
      <Cetak w={1.52} h={0.34} position={[0.42, 1.322, 0.718]} p={300} bening deps={[d.alamat]} gambar={(g, W, H, P) => tulis(g, d.alamat, W / 2, H * 0.55, 0.24 * P, W - 0.06 * P, '#ffffff', 'center', HURUF.biasa)} />
    </>
  );
};
const Lencana: React.FC<{ b: BagianId; jam: Jam }> = ({ b, jam }) => {
  const { teman, bagian, no } = kenalStore.use((s) => s);
  const pilih = bagian === b;
  const g = useRef<THREE.Group>(null);
  const k = useLuncur(pilih ? 1 : 0, 6);
  useFrame(() => {
    const l = k.current;
    g.current!.position.y = l * (0.26 + 0.05 * Math.sin(jam.current * 3));
    g.current!.rotation.y = l * 0.16 * Math.sin(jam.current * 1.8);
    g.current!.scale.setScalar(1 + 0.1 * l);
  });
  return (
    <group position={DI[b]} {...ketukan(() => ketukBagian(b))}>
      {BELAKANG(b) && <Diam n="tiang" b={() => [part(putar([[0, 0], [1.2, 0], [1.22, 0.08], [1.02, 0.2], [0.98, 1.3], [1.16, 1.42], [1.16, 1.5], [0, 1.5]], 48), (v) => (v.y > 0.55 && v.y < 0.75 ? '#93b1cc' : '#ffffff'))]} position={[0, -1.5, 0]} />}
      <Diam n={pilih ? 'alas-nyala' : 'alas'} b={() => alas(1.32, pilih ? '#ffcf4a' : '#c08a53')} />
      <group ref={g}><Isi b={b} d={TEMAN[teman]} jam={jam} /></group>
      <Sentuh w={2.7} h={2.6} d={2.4} position={[0, 1.2, 0]} />
      <Tanda at={BELAKANG(b) ? [0, -0.42, 1.2] : [0, 0.1, 1.55]} kuat={pilih}>{BAGIAN[b].nama}</Tanda>
      <Kilau at={[0, 1.4, 0.6]} no={pilih ? no : 0} r={1.5} s={0.16} />
    </group>
  );
};

/** Points at a thing on the table: left things with the right hand. */
const menunjuk = (t: number, b: BagianId): Pose => {
  const kiri = DI[b][0] < 0;
  const s = kiri ? -1 : 1;
  const y = BELAKANG(b) ? 2.0 : 1.6;
  const jauh: V3 = [s * 0.98, y + 0.02 * Math.sin(t * 3), BELAKANG(b) ? 0.05 : 0.42];
  const diam: V3 = [-s * 0.42, 1.02, 0.08];
  return { ...santai(t), putar: s * 0.12, toleh: s * 0.32, tangan: kiri ? [diam, jauh] : [jauh, diam], siku: kiri ? [[0.5, -0.3, -1], [-0.3, -1, 0]] : [[0.3, -1, 0], [-0.5, -0.3, -1]], raut: 'senang' };
};
const Teman: React.FC<{ id: TemanId; jam: Jam }> = ({ id, jam }) => {
  const { teman, bagian, baca } = kenalStore.use((s) => s);
  const depan = teman === id;
  const s = id === 'budi' ? -1 : 1;
  const k = useLuncur(depan ? 1 : 0, 3.4);
  const [tunjuk, lambai, bicara] = [useLuncur(depan && bagian ? 1 : 0, 6), useLuncur(depan && !bagian ? 1 : 0, 6), depan && !!baca];
  const akhir = useRef<BagianId>('lengkap');
  if (bagian) akhir.current = bagian;
  return (
    <group {...ketukan(() => pilihTeman(id))}>
      <Tokoh gaya={AVATAR_G[id]} s={1.12} y={PANGGUNG} gerak={() => {
        const t = jam.current;
        const u = k.current;
        let o = antara(santai(t, s), melambai(t), lambai.current);
        o = antara(o, menunjuk(t, akhir.current), tunjuk.current);
        // steps forward and back, eyes to the front
        const geser = Math.min(1, 4 * u * (1 - u));
        if (geser > 0.02) o = antara(o, { ...jalan(t, 9), raut: 'senang' }, Math.min(1, geser * 1.4));
        if (bicara) o = { ...o, raut: Math.sin(t * 15) + Math.sin(t * 23) > 0 ? 'senang' : 'biasa', teleng: 0.05 * Math.sin(t * 2.4) };
        return { ...o, x: campur(s * 1.75, 0, u), z: campur(-1.55, 0.5, u), yaw: campur(-s * 0.16, 0, u) };
      }} />
      <group position={depan ? [0, PANGGUNG, 0.5] : [s * 1.75, PANGGUNG, -1.55]}><Sentuh w={1.5} h={3.2} d={1.2} position={[0, 1.6, 0]} /></group>
      <Tanda at={depan ? [0, 0.3, 1.62] : [s * 1.9, 0.42, -0.6]} kuat={depan} kecil={!depan} onKetuk={() => pilihTeman(id)}>{TEMAN[id].panggilan}</Tanda>
    </group>
  );
};
const Panggung: React.FC = () => {
  const s = kenalStore.use((x) => x);
  const jam = useJam();
  const invalidate = useThree((v) => v.invalidate);
  useEffect(() => invalidate(), [s, invalidate]);
  const k = kalimatKenal(s);
  return (
    <>
      <Hidupkan />
      <group position={[0, 0, -4.1]}>
        <Diam n="papantulis" b={() => papanTulis(6.2, 3.3)} />
        <Cetak w={6} h={3.1} position={[0, 2.4, 0.09]} bening deps={[]} gambar={(g, W, _, P) => tulis(g, 'Ayo Berkenalan!', W / 2, 0.56 * P, 0.78 * P, W - P, '#ffffff')} />
      </group>
      <Diam n="panggung" b={() => pindah(alas(3.1, '#d9a765'), { p: [0, 0.06, -0.35] })} m={HALUS} />
      {(['budi', 'siti'] as TemanId[]).map((t) => <Teman key={t} id={t} jam={jam} />)}
      {SEMUA_BAGIAN.map((b) => <Lencana key={b} b={b} jam={jam} />)}
      <Papan z={4.95} w={12.8} judul={k.judul} sorot={k.sorot} />
    </>
  );
};
export const IdentitasScene: React.FC = () => <Ruang bingkai={LAYAR}><Panggung /></Ruang>;
