import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Papan, Tanda, ketukan } from '../three/kertas';
import { Diam } from '../three/alat';
import { Hidupkan, Kilau } from '../three/efek';
import { PapanDi, Pegang, Sentuh, Tokoh, tanganDi, useJam, useLuncur, type Jam, type Tempatan } from '../three/adegan';
import { DAUN, KAMAR, awan, bolaMain, bukuBuka, cangkangRumah, daun, hp, isiRuang, kompres, mangkuk, sapu, selimut } from '../three/rumah';
import { kursi, ransel } from '../three/perabot';
import { hati, lahan, LAHAN_Y } from '../three/taman';
import { AVATAR_G, KELUARGA_G, UKURAN, antara, bersedekap, campur, kedip, lihatHp, murung, santai } from '../three/tokoh';
import { HALUS, type Geo, type V3 } from '../three/model';
import { ORANG_M, jalan, rangkaBaru, type Gaya, type Pose, type Rangka } from '../three/orang';
import { kalimatRumah, pilihRuang, rumahStore } from '../../store/labStore';
import { RUANG, SEMUA_RUANG, type RuangId } from '../../math/keluarga';

/* Module 3: one family in four rooms. The switch turns love into quarrel: people walk, faces, light and colours change. */

const PENUH: Bingkai = { w: 14.9, h: 11.2, at: [-0.1, 2.35, -0.8], iso: [0, 4.4, 13] };
const DEKAT: Record<RuangId, Bingkai> = Object.fromEntries(SEMUA_RUANG.map((r) => {
  const k = KAMAR[r];
  return [r, { w: k.w + 1.5, h: 5.1, at: [k.x, k.y + 0.62, k.z + 0.4], iso: [0, r === 'halaman' ? 4.6 : 3.8, 13] } satisfies Bingkai];
})) as Record<RuangId, Bingkai>;

/** Own copies of the materials, so that the mood colours only this house. */
const RUMAH_M = HALUS.clone();
const PUTIH = new THREE.Color('#ffffff');
const DINGIN = new THREE.Color('#97a3bd');
const PUCAT = new THREE.Color('#b9c1d2');
type Peran = (t: number) => Tempatan;
const KELAS = { ...KELUARGA_G, aku: AVATAR_G.budi };
const Pemain: React.FC<{ siapa: keyof typeof KELAS; jam: Jam; k: React.RefObject<number>; sayang: Peran; acuh: Peran; r?: Rangka; gaya?: Gaya; pakai?: { n: string; b: () => Geo } }> = ({ siapa, jam, k, sayang, acuh, r, gaya, pakai }) => (
  <Tokoh gaya={gaya ?? KELAS[siapa]} s={UKURAN[siapa]} r={r} pakai={pakai} gerak={() => {
    const t = jam.current;
    const u = k.current;
    const [a, b] = [sayang(t), acuh(t)];
    const jauh = Math.hypot(a.x - b.x, a.z - b.z);
    let o: Pose = antara(a, b, u);
    // whoever has to go somewhere walks there
    const di = Math.min(1, 5 * u * (1 - u)) * Math.min(1, jauh * 1.6);
    if (di > 0.03 && !a.duduk && !b.duduk) o = { ...antara(o, jalan(t, 8), di), raut: o.raut };
    return { ...o, x: campur(a.x, b.x, u), z: campur(a.z, b.z, u), yaw: campur(a.yaw ?? 0, b.yaw ?? 0, u) };
  }} />
);
const duduk = (t: number, y: number, o: Partial<Pose> = {}): Pose => ({ p: [0, y, 0], duduk: true, condong: 0.04, kaki: [[0.15, 0.14, 0.48], [-0.15, 0.14, 0.48]], tangan: [[0.24, y + 0.18, 0.44], [-0.24, y + 0.18, 0.44]], mata: kedip(t), ...o });
/** Kneels and holds the child in front in both arms. */
export const berlututPeluk = (t: number, f = 0): Pose => ({ p: [0, 0.72 + 0.006 * Math.sin(t * 1.8 + f), 0], condong: 0.16, miring: 0.035 * Math.sin(t * 1.5), kaki: [[0.2, 0.14, 0.36], [-0.18, 0.14, -0.44]], jinjit: [0, 0.9], tangan: [[0.24, 1.42, 0.66], [-0.24, 1.2, 0.66]], siku: [[1, -0.35, 0.1], [-1, -0.35, 0.1]], tunduk: 0.05, teleng: 0.1, raut: 'senang', mata: kedip(t + f) });
const makan = (t: number, f: number, y: number, o: Partial<Pose> = {}): Pose => {
  const u = (((t + f) % 2.8) + 2.8) % 2.8 / 2.8;
  const k = THREE.MathUtils.smoothstep(u, 0.08, 0.34) * (1 - THREE.MathUtils.smoothstep(u, 0.6, 0.86));
  return duduk(t + f, y, { condong: 0.1, tangan: [[0.3, y + 0.44, 0.5], [campur(-0.22, -0.2, k), campur(y + 0.48, y + 1.02, k), campur(0.72, 0.46, k)]], siku: [[1, -0.5, -0.1], [-1, -0.45, 0]], raut: 'senang', ...o });
};
const HP_DI = (r: Rangka, s: number) => (o: THREE.Object3D, k: number) => {
  tanganDi(r, 0, s, 0, A).add(tanganDi(r, 1, s, 0, B)).multiplyScalar(0.5);
  o.position.copy(A).add(B.set(0, 0.1, 0));
  o.scale.setScalar(Math.max(0.001, k));
};
const [A, B] = [new THREE.Vector3(), new THREE.Vector3()];
type Isi = React.FC<{ jam: Jam; k: React.RefObject<number> }>;
const useRangka = (n: number) => useMemo(() => Array.from({ length: n }, () => rangkaBaru()), [n]);

const Tamu: Isi = ({ jam, k }) => {
  const [r] = useRangka(1);
  return (
    <>
      <Pemain siapa="aku" jam={jam} k={k} pakai={{ n: 'ransel', b: ransel }} sayang={(t) => ({ ...santai(t), x: 0.1, z: 0.55, miring: 0.04 * Math.sin(t * 1.5), tangan: [[0.62, 1.5, 0.16], [-0.62, 1.5, 0.16]], siku: [[0.6, -1, 0.2], [-0.6, -1, 0.2]], raut: 'senang', mata: kedip(t) * 0.75 })} acuh={(t) => ({ ...murung(t), x: 0.35, z: 0.7 })} />
      <Pemain siapa="ayah" r={r} jam={jam} k={k} sayang={(t) => ({ ...berlututPeluk(t), x: -0.6, z: 0.4, yaw: 1.05 })} acuh={(t) => ({ ...duduk(t, 0.74, { condong: -0.04, tangan: lihatHp(t).tangan!.map((p) => [p[0], p[1] - 0.36, p[2]] as V3) as [V3, V3], siku: [[1, -0.7, 0], [-1, -0.7, 0]], tunduk: 0.36, mata: 0.7 }), x: -1.02, z: -0.88, yaw: 0.1 })} />
      <Pemain siapa="ibu" jam={jam} k={k} sayang={(t) => ({ ...berlututPeluk(t, 1), x: 0.8, z: 0.4, yaw: -1.05 })} acuh={(t) => ({ ...bersedekap(t, 1, 0.45), x: 1.5, z: -0.15, yaw: 0.75 })} />
      <Pegang n="hp" b={hp} di={(o) => { HP_DI(r, UKURAN.ayah)(o, THREE.MathUtils.smoothstep(k.current, 0.6, 1)); o.rotation.set(-0.5, 0.1, 0); }} />
    </>
  );
};
const Makan: Isi = ({ jam, k }) => {
  const [r, i] = useRangka(2);
  return (
    <>
      <Pemain siapa="ayah" r={r} jam={jam} k={k} sayang={(t) => ({ ...makan(t, 0, 0.66, { toleh: 0.3 }), x: -1.3, z: -0.6, yaw: 0 })} acuh={(t) => ({ ...duduk(t, 0.66, { tangan: [[0.13, 1.3, 0.42], [-0.13, 1.3 + 0.012 * Math.sin(t * 7), 0.42]], siku: [[1, -0.7, 0], [-1, -0.7, 0]], tunduk: 0.32, mata: 0.7 }), x: -1.3, z: -0.6, yaw: -0.45 })} />
      <Pemain siapa="aku" jam={jam} k={k} sayang={(t) => ({ ...makan(t, 1.1, 0.88), x: -0.25, z: -0.58, yaw: 0 })} acuh={(t) => ({ ...duduk(t, 0.86, { tangan: [[0.24, 1.32, 0.5], [-0.24, 1.32, 0.5]], siku: [[1, -0.6, 0], [-1, -0.6, 0]], tunduk: 0.36, raut: 'sedih', mata: kedip(t) * 0.7 }), x: -0.25, z: -0.58, yaw: 0 })} />
      <Pemain siapa="kakak" jam={jam} k={k} sayang={(t) => ({ ...makan(t, 2, 0.76, { toleh: -0.35 }), x: 0.8, z: -0.6, yaw: 0 })} acuh={(t) => ({ ...duduk(t, 0.76, { tangan: [[-0.12, 1.18, 0.36], [0.12, 1.1, 0.4]], siku: [[1, -0.35, 0.1], [-1, -0.35, 0.1]], toleh: 0.55, raut: 'marah', mata: 0.8 }), x: 0.8, z: -0.6, yaw: 0.3 })} />
      <Pemain siapa="ibu" r={i} jam={jam} k={k} sayang={(t) => ({ ...santai(t, 1), condong: 0.14 + 0.03 * Math.sin(t * 1.4), tangan: [[0.24, 1.3, 0.62], [-0.24, 1.3, 0.62]], siku: [[1, -0.7, -0.2], [-1, -0.7, -0.2]], tunduk: 0.1, raut: 'senang', x: 1.72, z: 0.42, yaw: -1.15 })} acuh={(t) => ({ ...bersedekap(t, 2, 0.3), x: 1.75, z: 0.3, yaw: 0.95 })} />
      <Pegang n="hp" b={hp} di={(o) => { HP_DI(r, UKURAN.ayah)(o, THREE.MathUtils.smoothstep(k.current, 0.6, 1)); o.rotation.set(-0.5, -0.4, 0); }} />
      <Pegang n="mangkuk" b={mangkuk} di={(o) => { tanganDi(i, 0, UKURAN.ibu, 0, A).add(tanganDi(i, 1, UKURAN.ibu, 0, B)).multiplyScalar(0.5); o.position.copy(A).add(B.set(0, -0.06, 0)).lerp(B.set(0.28, 0.65, 0.12), THREE.MathUtils.smoothstep(k.current, 0.02, 0.35)); }} />
    </>
  );
};
const Tidur: Isi = ({ jam, k }) => {
  const [r, i] = useRangka(2);
  const s = 0.56;
  return (
    <>
      {/* the bed is 1.12 larger than the one it was made after */}
      <group position={[-1.05, 0, -0.35]} scale={1.12}>
        <group position={[0.02, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <Tokoh gaya={{ ...KELUARGA_G.adik, baju: '#8fc7ea', garis: '#ffffff' }} s={s} r={r} gerak={() => { const t = jam.current; const u = k.current; return { x: 0, z: 0, p: [0, 1.24 + 0.012 * Math.sin(t * 1.7), 0], rebah: true, tangan: [[0.36, 1.1, -0.04], [-0.36, 1.1, -0.04]], tunduk: 0.3, toleh: campur(-0.85, -0.45, u), mata: u < 0.5 ? kedip(t) * 0.8 : 0.45 + 0.1 * Math.sin(t), raut: u < 0.5 ? 'senang' : 'sedih' }; }} />
        </group>
        <Pegang n="selimut" b={selimut} di={(o) => { o.position.set(0.04, 0.46, 0); o.scale.set(1, 1 + 0.05 * Math.sin(jam.current * 1.7), 1); }} />
        <Pegang n="kompres" b={kompres} di={(o) => { A.set(0, 0.24, 0.36).applyMatrix4(r.kepala).multiplyScalar(s); o.position.set(A.z + 0.02, A.y, -A.x); o.quaternion.setFromRotationMatrix(M.makeRotationY(Math.PI / 2).multiply(r.kepala)).multiply(Q.setFromAxisAngle(SX, 0.95)); o.scale.setScalar(Math.max(0.001, 1 - THREE.MathUtils.smoothstep(k.current, 0.1, 0.5))); }} />
      </group>
      <Pemain siapa="ibu" r={i} jam={jam} k={k} sayang={(t) => ({ ...duduk(t, 0.78, { condong: 0.1, tangan: [[0.17, 1.28, 0.52], [-0.17, 1.28, 0.52]], siku: [[1, -0.6, 0], [-1, -0.6, 0]], tunduk: 0.12 + 0.1 * Math.sin(t * 0.8), raut: Math.sin(t * 9) + Math.sin(t * 13) > -0.4 ? 'senang' : 'biasa' }), x: 0.42, z: 0.28, yaw: -0.85 })} acuh={(t) => ({ ...lihatHp(t, 1), x: 1.95, z: 0.3, yaw: 0.8 })} />
      <Pemain siapa="aku" jam={jam} k={k} sayang={(t) => ({ ...santai(t, 2), condong: 0.12, tangan: [[0.3, 1.46, 0.55], [-0.24, 1.34 + 0.04 * Math.sin(t * 2.2), 0.62]], siku: [[1, -0.6, -0.1], [-1, -0.6, -0.1]], tunduk: 0.12, raut: 'senang', x: -1.35, z: 0.72, yaw: 2.6 })} acuh={(t) => ({ ...bersedekap(t, 3, -0.3), x: 1.05, z: 0.85, yaw: 0.35 })} />
      <Pegang n="bukubuka" b={bukuBuka} di={(o) => { const u = THREE.MathUtils.smoothstep(k.current, 0.1, 0.5); tanganDi(i, 0, UKURAN.ibu, 0, A).add(tanganDi(i, 1, UKURAN.ibu, 0, B)).multiplyScalar(0.5); o.position.copy(A).add(B.set(0, 0.1, 0)); o.rotation.set(-0.5, Math.PI - 0.85, 0, 'YXZ'); o.scale.setScalar(Math.max(0.001, 1 - u)); }} />
      <Pegang n="hp" b={hp} di={(o) => { HP_DI(i, UKURAN.ibu)(o, THREE.MathUtils.smoothstep(k.current, 0.6, 1)); o.rotation.set(-0.5, 0.8, 0, 'YXZ'); }} />
      <Pegang n="kursibelajar" b={() => isiKursi} di={(o) => o.position.set(0.42, 0, 0.3)} />
    </>
  );
};
const isiKursi = kursi('#ffd86b').map((g) => g.rotateY(-0.85));
const [M, Q, SX] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(1, 0, 0)];
const LEMPAR = 1.5;
/** 0 … 1 and who throws. */
const lempar = (t: number) => { const u = (((t % (2 * LEMPAR)) + 2 * LEMPAR) % (2 * LEMPAR)) / LEMPAR; return { siapa: u < 1 ? 0 : 1, u: u % 1 }; };
export const tangkap = (t: number, saya: 0 | 1): Pose => {
  const { siapa, u } = lempar(t);
  // throws at the start of the own turn, catches at the end of the other's
  const a = siapa === saya ? Math.max(0, 1 - Math.abs(u - 0.12) / 0.2) : 0;
  const b = siapa === saya ? Math.max(0, 1 - u * 3) : THREE.MathUtils.smoothstep(u, 0.55, 0.9);
  const y = 1.3 + 0.16 * b + 0.42 * a;
  return { ...santai(t, saya), p: [0, 1.05 + 0.05 * a, 0], condong: 0.08, kaki: [[0.19, 0.14, 0.1], [-0.19, 0.14, -0.1]], tangan: [[0.24, y, 0.5 + 0.14 * a], [-0.24, y, 0.5 + 0.14 * a]], siku: [[1, -0.6, -0.1], [-1, -0.6, -0.1]], raut: 'senang' };
};
export const bolaDi = (t: number, a: THREE.Vector3, b: THREE.Vector3, out: THREE.Vector3, tinggi = 0.75) => {
  const { siapa, u } = lempar(t);
  const v = THREE.MathUtils.clamp((u - 0.12) / 0.74, 0, 1);
  out.copy(siapa ? b : a).lerp(siapa ? a : b, v);
  out.y += Math.sin(v * Math.PI) * tinggi;
  return out;
};
const C = new THREE.Vector3();
const Halaman: Isi = ({ jam, k }) => {
  const [ka, ad, ak] = useRangka(3);
  const g = useRef<THREE.Group>(null);
  useFrame(() => g.current?.children.forEach((c, i) => {
    // loved leaves lie on one heap, the others all over the grass
    const [x, z, r] = DAUN[i];
    const u = THREE.MathUtils.smoothstep(k.current, 0.2, 0.9);
    c.position.set(campur(-1.62 + ((i * 0.37) % 1) * 0.34, x * 1.1 + (i % 3) * 0.85, u), 0.02 + (1 - u) * (i % 4) * 0.03, campur(1.18 + ((i * 0.61) % 1) * 0.3, z, u));
    c.rotation.y = r;
  }));
  return (
    <>
      <Pemain siapa="kakak" r={ka} jam={jam} k={k} sayang={(t) => ({ ...tangkap(t, 0), x: -0.35, z: -0.35, yaw: 1.3 })} acuh={(t) => ({ ...santai(t), p: [0, 1.0, 0], condong: -0.14 + 0.09 * Math.sin(t * 4.2), kaki: [[0.2, 0.14, 0.22], [-0.2, 0.14, -0.22]], tangan: [[0.2, 1.3, 0.6], [-0.2, 1.3, 0.6]], siku: [[1, -0.5, -0.2], [-1, -0.5, -0.2]], raut: 'marah', x: 0.42 + 0.06 * Math.sin(t * 4.2), z: 0.25, yaw: Math.PI / 2 - 0.35 })} />
      <Pemain siapa="adik" r={ad} jam={jam} k={k} sayang={(t) => ({ ...tangkap(t, 1), x: 1.75, z: 0.35, yaw: -1.3 })} acuh={(t) => ({ ...santai(t, 1), p: [0, 1.0, 0], condong: -0.2 + 0.09 * Math.sin(t * 4.2 + Math.PI), kaki: [[0.2, 0.14, 0.24], [-0.2, 0.14, -0.2]], tangan: [[0.2, 1.62, 0.6], [-0.2, 1.62, 0.6]], siku: [[1, -0.5, -0.2], [-1, -0.5, -0.2]], raut: 'marah', x: 1.38 + 0.06 * Math.sin(t * 4.2), z: 0.25, yaw: -Math.PI / 2 + 0.35 })} />
      <Pemain siapa="aku" r={ak} jam={jam} k={k} sayang={(t) => { const a = Math.sin(t * 2.6); return { ...santai(t, 2), condong: 0.14, putar: 0.12 * a, tangan: [[0.12 + 0.12 * a, 1.52, 0.42], [-0.06 + 0.16 * a, 1.16, 0.5]], siku: [[1, -0.4, 0], [-1, -0.4, 0]], tunduk: 0.14, raut: 'senang', x: -1.55, z: 0.35, yaw: 0.3 }; }} acuh={(t) => ({ ...murung(t, 2), x: -1.35, z: 0.6, yaw: 0.35 })} />
      <Pegang n="sapu" b={sapu} di={(o) => {
        const u = THREE.MathUtils.smoothstep(k.current, 0.1, 0.45);
        tanganDi(ak, 0, UKURAN.aku, 0, A);
        tanganDi(ak, 1, UKURAN.aku, 0, B);
        o.quaternion.setFromUnitVectors(C.set(0, 1, 0), A.clone().sub(B).normalize());
        o.position.copy(A).lerp(B, 0.5);
        // put down on the grass
        o.position.lerp(C.set(-1.95, 0.06, 1.35), u);
        o.quaternion.slerp(Q.setFromEuler(LETAK), u);
      }} />
      <group ref={g}>{DAUN.map((_, i) => <Diam key={i} n={`daun-${i % 3}`} b={() => daun(i)} />)}</group>
      <Pegang n="bolamain" b={bolaMain} di={(o) => {
        const u = THREE.MathUtils.smoothstep(k.current, 0.2, 0.8);
        const di = (r: Rangka, s: number, out: THREE.Vector3) => { tanganDi(r, 0, s, 0, out).add(tanganDi(r, 1, s, 0, C)).multiplyScalar(0.5); out.y += 0.12; return out; };
        di(ka, UKURAN.kakak, A);
        di(ad, UKURAN.adik, B);
        const tengah = A.clone().add(B).multiplyScalar(0.5);
        bolaDi(jam.current, A, B, o.position).lerp(tengah, u);
        o.rotation.x = jam.current * 3 * (1 - u);
      }} />
    </>
  );
};
const LETAK = new THREE.Euler(Math.PI / 2, 0, 1.1);
const ISI: Record<RuangId, Isi> = { tamu: Tamu, makan: Makan, tidur: Tidur, halaman: Halaman };
const DI_HATI: Record<RuangId, V3> = { tamu: [0.1, 1.5, 0.6], makan: [-0.25, 1.6, 0.1], tidur: [-0.3, 1.3, 0.5], halaman: [0.7, 1.6, 0.1] };
/** Hearts that rise while there is love, a grey cloud when there is none. */
export const Hati: React.FC<{ at: V3; jam: Jam; k?: React.RefObject<number>; n?: number; s?: number }> = ({ at, jam, k, n = 3, s = 0.17 }) => {
  const g = useRef<THREE.Group>(null);
  useFrame(() => g.current?.children.forEach((c, i) => {
    const u = (((jam.current / 3.4 + i / n) % 1) + 1) % 1;
    c.position.set(at[0] + Math.sin(i * 2.4 + u * 4) * 0.3 + (i - (n - 1) / 2) * 0.32, at[1] + u * 0.85, at[2]);
    c.scale.setScalar(Math.max(0.001, s * Math.sin(u * Math.PI) ** 0.6 * (1 - (k?.current ?? 0))));
    c.rotation.y = Math.sin(jam.current * 2 + i) * 0.4;
  }));
  return <group ref={g}>{Array.from({ length: n }, (_, i) => <Diam key={i} n={`hati-${i % 2}`} b={() => hati(i % 2 ? '#f27a9b' : '#e8453c')} bayang={false} />)}</group>;
};
const Kamarnya: React.FC<{ r: RuangId; jam: Jam; k: React.RefObject<number> }> = ({ r, jam, k }) => {
  const { ruang, no } = rumahStore.use((s) => s);
  const q = KAMAR[r];
  const Orangnya = ISI[r];
  return (
    <group position={[q.x, q.y, q.z]} {...ketukan(() => pilihRuang(r))}>
      <Diam n={`isi-${r}`} b={isiRuang[r]} m={RUMAH_M} />
      <Orangnya jam={jam} k={k} />
      <Hati at={DI_HATI[r]} jam={jam} k={k} />
      <Pegang n="awan" b={awan} bayang={false} di={(o) => { o.position.set(DI_HATI[r][0] + 0.08 * Math.sin(jam.current * 0.8), DI_HATI[r][1] + 0.62 + 0.04 * Math.sin(jam.current * 1.3), DI_HATI[r][2] - 0.3); o.scale.setScalar(Math.max(0.001, 0.62 * k.current)); }} />
      <Sentuh w={q.w} h={q.h} d={q.d} position={[0, q.h / 2, 0]} />
      {(!ruang || ruang === r) && <Tanda at={r === 'halaman' ? [0, 0.02, q.d / 2 + 0.12] : [0, -0.13, q.d / 2 + 0.14]} kuat={ruang === r} onKetuk={() => pilihRuang(r)}>{RUANG[r].nama}</Tanda>}
      <Kilau at={DI_HATI[r]} no={ruang === r ? no : 0} r={1.2} s={0.12} />
    </group>
  );
};
const Rumahnya: React.FC = () => {
  const s = rumahStore.use((x) => x);
  const jam = useJam();
  const k = useLuncur(s.acuh ? 1 : 0, 2.2);
  const invalidate = useThree((v) => v.invalidate);
  useEffect(() => invalidate(), [s, invalidate]);
  useFrame(() => {
    RUMAH_M.color.copy(PUTIH).lerp(DINGIN, k.current);
    ORANG_M.color.copy(PUTIH).lerp(PUCAT, k.current);
  });
  useEffect(() => () => void ORANG_M.color.set('#ffffff'), []);
  const t = kalimatRumah(s);
  return (
    <>
      <Hidupkan />
      <Diam n="cangkang" b={cangkangRumah} m={RUMAH_M} />
      <group position={[KAMAR.halaman.x, KAMAR.halaman.y - LAHAN_Y, KAMAR.halaman.z]}><Diam n="lahan" b={lahan(KAMAR.halaman.w, KAMAR.halaman.d)} m={RUMAH_M} /></group>
      {SEMUA_RUANG.map((r) => <Kamarnya key={r} r={r} jam={jam} k={k} />)}
      {s.ruang ? (
        // near the room that fills the screen; for the bedroom it hangs in front of the floor below
        <PapanDi {...(s.ruang === 'tidur' ? { at: [KAMAR.tidur.x, 2.2, 0.55] as V3, tegak: 0.35 } : { at: [KAMAR[s.ruang].x, 0.02, KAMAR[s.ruang].z + KAMAR[s.ruang].d / 2 + (s.ruang === 'halaman' ? 1.55 : 1.75)] as V3 })} s={0.56} w={10} judul={t.judul} />
      ) : (
        <Papan z={4.3} w={13} judul={t.judul} />
      )}
    </>
  );
};
export const RumahScene: React.FC = () => {
  const ruang = rumahStore.use((s) => s.ruang);
  return <Ruang bingkai={ruang ? DEKAT[ruang] : PENUH}><Rumahnya /></Ruang>;
};
