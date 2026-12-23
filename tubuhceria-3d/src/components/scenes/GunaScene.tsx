import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, Tanda } from '../three/kertas';
import { Diam, sinar } from '../three/alat';
import { Hidupkan, Kilau } from '../three/efek';
import { Benda, useBawa, type Tempat } from '../three/bawa';
import { Tokoh, useJam, type Jam } from '../three/adegan';
import { AKSI, LAMA_B, berdiri, bingung } from '../three/gerak';
import { Barang, Dipakai, MENDARAT, tasDipakai } from '../three/benda';
import { rangkaBaru, type Pose } from '../three/orang';
import { ANAK_G } from '../three/tokoh';
import type { V3 } from '../three/model';
import { TERBANG, beri, gunaStore, kalimatGuna, pakaiBenda, simpanBenda } from '../../store/labStore';
import { useUi } from '../../store/uiStore';
import { BENDA, SEMUA_BENDA, TERMASUK, type BendaId, type ZonaId } from '../../math/tubuh';
import * as sfx from '../../math/sfx';
import { PANGGUNG_Y, panggung, undak, useGerak } from './panggung';

/* Module 2: eight things on two shelves. Given to the child, they are used, and the part of the body that works shines. */

const BINGKAI: Bingkai = { w: 16.4, h: 9.5, at: [0, 2.35, 0], iso: [0, 4.3, 13] };
const [S, Y0] = [1.6, PANGGUNG_Y + 0.03];
const [XR, HR, HD] = [6.05, 1.75, 0.3];
const LETAK: Record<BendaId, V3> = Object.fromEntries((['pensil', 'buku', 'lonceng', 'bunga', 'apel', 'tas', 'bola', 'tali'] as BendaId[]).map((b, i) => {
  const [kanan, baris, kolom] = [i > 3, Math.floor((i % 4) / 2), i % 2];
  return [b, [(kanan ? 1 : -1) * XR + (kolom ? 0.78 : -0.78), baris ? HD : HR, baris ? 1.25 : -0.95] as V3];
})) as Record<BendaId, V3>;
/** Middle of the places on the child that take a thing. */
const ZONA_DI: Array<[ZonaId, V3]> = [['wajah', [0, 2.5, 0.2]], ['bahu', [0.42, 1.85, 0]], ['bahu', [-0.42, 1.85, 0]], ['tangan', [0.68, 1.15, 0.2]], ['tangan', [-0.68, 1.15, 0.2]], ['kaki', [0, 0.35, 0.2]]];
const dunia = ([x, y, z]: V3): V3 => [x * S, y * S + Y0, z * S];
const TEMPAT: Tempat[] = ZONA_DI.map(([id, p]) => { const q = dunia(p); return { id, p: [q[0], q[1] - 0.55, q[2] + 0.5] }; });

/** A ring around the place where the thing would be given. */
const Lingkar: React.FC<{ z: ZonaId | null; jam: Jam }> = ({ z, jam }) => (
  <>{ZONA_DI.map(([id, p], i) => <Cincin key={i} on={z === id} at={dunia(p)} jam={jam} r={id === 'wajah' ? 0.85 : id === 'kaki' ? 0.62 : 0.4} />)}</>
);
const Cincin: React.FC<{ on: boolean; at: V3; jam: Jam; r: number }> = ({ on, at, jam, r }) => {
  const g = useRef<THREE.Mesh>(null);
  const k = useRef(0);
  useFrame(({ camera }) => {
    k.current += ((on ? 1 : 0) - k.current) * 0.2;
    g.current!.visible = k.current > 0.02;
    g.current!.quaternion.copy(camera.quaternion);
    g.current!.scale.setScalar(r * k.current * (1 + 0.06 * Math.sin(jam.current * 8)));
  });
  return <mesh ref={g} position={[at[0], at[1], at[2] + 0.8]} material={sinar('#ffc22e', 1.15)} visible={false}><torusGeometry args={[1, 0.06, 10, 48]} /></mesh>;
};
/** The thing that landed in a funny place wobbles there. */
const Goyang: React.FC<{ on: boolean; jam: Jam; children: React.ReactNode }> = ({ on, jam, children }) => {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    const k = on ? 1 : 0;
    g.current!.rotation.z += (k * 0.2 * Math.sin(jam.current * 7) - g.current!.rotation.z) * 0.25;
  });
  return <group ref={g}>{children}</group>;
};
const Isi: React.FC = () => {
  const s = gunaStore.use((v) => v);
  const anak = useUi((v) => v.anak);
  const jam = useJam();
  const r = useMemo(() => rangkaBaru(), []);
  const mulai = useRef({ no: 0, t: 0, kena: 0 });
  const b = useBawa(TEMPAT, [0, 2.4, 0.8], (id) => pakaiBenda(id as BendaId), (id, ke) => (ke ? beri(id as BendaId, ke as ZonaId) : simpanBenda()), 92);
  const pakai = s.benda && s.ya ? s.benda : null;
  const [sampai, setSampai] = React.useState(0);
  // things in use appear when the thing from the shelf has arrived
  const siap = sampai === s.no;
  const w = () => jam.current - mulai.current.t - TERBANG;
  useFrame(() => {
    if (mulai.current.no !== s.no) mulai.current = { no: s.no, t: jam.current, kena: 0 };
    if (!siap && s.benda && w() >= 0) setSampai(s.no);
    if (pakai === 'bola') { const n = Math.floor((w() - 0.62) / LAMA_B); if (n > mulai.current.kena) { mulai.current.kena = n; sfx.tendang(); } }
  }, -2);
  const mau = (): Pose => (!s.benda || w() < -0.25 ? berdiri(jam.current) : pakai ? AKSI[pakai](Math.max(0, w())) : bingung(Math.max(0, w()), s.zona!));
  const gerak = useGerak(mau, () => (!s.benda || w() < -0.25 ? 'diam' : `${s.benda}${s.no}`), 3.6);
  const terang = pakai && siap ? Object.fromEntries(BENDA[pakai].bagian.flatMap((x) => TERMASUK[x]).map((x) => [x, 1])) : {};
  return (
    <>
      <Hidupkan />
      <Kertas x={0} z={0.1} w={7.4} d={5.6} />
      <Diam n="k2-panggung" b={panggung(1.95)} position={[0, 0.03, 0]} />
      {[-1, 1].map((k) => <group key={k} position={[k * XR, 0, 0]}><Diam n="k2-atas" b={undak(3.3, HR, 1.5)} position={[0, 0, -0.95]} /><Diam n="k2-bawah" b={undak(3.3, HD, 1.7)} position={[0, 0, 1.15]} /></group>)}
      <Tokoh gaya={ANAK_G[anak]} s={S} y={Y0} r={r} gerak={() => ({ ...gerak(), x: 0, z: 0 })} nyala={() => terang} pakai={pakai === 'tas' && siap ? { n: 'k2-tas', b: tasDipakai } : undefined}>
        {pakai && siap && <Dipakai key={s.no} id={pakai} w={() => Math.max(0, w())} r={r} />}
      </Tokoh>
      <Lingkar z={b.dekat as ZonaId | null} jam={jam} />
      {SEMUA_BENDA.map((id) => {
        const on = s.benda === id;
        const ke: V3 = !on ? LETAK[id] : s.ya ? dunia([0.1, id === 'bola' ? 0.2 : 1.3, 0.6]) : dunia(MENDARAT[s.zona!]);
        return (
          <React.Fragment key={id}>
            <Benda id={id} b={b} ke={ke} dari={LETAK[id]} s={on ? (s.ya ? (siap ? 0.001 : 0.5) : 0.62) : 1} jari={0.78} tinggi={0.6}><Goyang on={on && !s.ya} jam={jam}><Barang id={id} /></Goyang></Benda>
            <Tanda at={[LETAK[id][0], LETAK[id][1] - 0.12, LETAK[id][2] + 0.72]} kuat={on}>{BENDA[id].nama}</Tanda>
          </React.Fragment>
        );
      })}
      <Kilau at={[0, 3.2, 1.4]} no={pakai && siap ? s.no : 0} r={2.3} s={0.16} />
      <Papan z={4.85} w={12.4} {...kalimatGuna(s)} />
    </>
  );
};
export const GunaScene: React.FC = () => <Ruang bingkai={BINGKAI}><Isi /></Ruang>;
